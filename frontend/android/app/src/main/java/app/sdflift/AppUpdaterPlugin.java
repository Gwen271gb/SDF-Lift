package app.sdflift;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * In-app updates: downloads the APK of a GitHub release and installs it over
 * the running app with the PackageInstaller API, without going through the
 * browser or the file manager.
 *
 * On Android 12+ an app may update itself without a confirmation dialog
 * (USER_ACTION_NOT_REQUIRED), once the user has allowed it to "install unknown
 * apps". Otherwise Android shows its usual "Update?" dialog.
 *
 * `install({ whenHidden: true })` waits until the app goes to the background
 * (and is not held by a running workout) so the update never interrupts.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    static final String PREFS = "app_updater";
    static final String UPDATES_DIR = "updates";
    static final String ACTION_STATUS = "app.sdflift.UPDATE_STATUS";
    /** Lets the status receiver talk to the page while the app is alive. */
    static AppUpdaterPlugin instance;
    static boolean inForeground = false;

    private String pendingVersion;
    private boolean hold = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable pendingCommit;

    @Override
    public void load() {
        instance = this;
        inForeground = true;
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        inForeground = true;
        if (pendingCommit != null) {
            handler.removeCallbacks(pendingCommit);
            pendingCommit = null;
        }
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        inForeground = false;
        if (pendingVersion == null || hold) return;
        final String version = pendingVersion;
        // A short delay lets the WebView write its storage to disk first.
        pendingCommit = () -> {
            pendingCommit = null;
            if (inForeground || hold || pendingVersion == null) return;
            pendingVersion = null;
            new Thread(() -> {
                try {
                    commit(version, true);
                } catch (Exception ignored) {
                    // Will be offered again at the next check.
                }
            }).start();
        };
        handler.postDelayed(pendingCommit, 1500);
    }

    // ------------------------------------------------------------ permission

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", installAllowed());
        call.resolve(result);
    }

    @PluginMethod
    public void requestInstallPermission(PluginCall call) {
        if (installAllowed()) {
            JSObject result = new JSObject();
            result.put("allowed", true);
            call.resolve(result);
            return;
        }
        Intent intent = new Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:" + getContext().getPackageName())
        );
        startActivityForResult(call, intent, "permissionResult");
    }

    @ActivityCallback
    private void permissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        out.put("allowed", installAllowed());
        call.resolve(out);
    }

    private boolean installAllowed() {
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    // ------------------------------------------------------------ download

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version");
        if (url == null || version == null || !url.startsWith("https://")) {
            call.reject("bad-arguments");
            return;
        }
        new Thread(() -> {
            try {
                File apk = apkFile(version);
                if (!isValidUpdate(apk)) {
                    downloadTo(url, apk);
                    if (!isValidUpdate(apk)) {
                        apk.delete();
                        call.reject("invalid-apk");
                        return;
                    }
                }
                JSObject result = new JSObject();
                result.put("version", version);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("download-failed", e);
            }
        }).start();
    }

    private void downloadTo(String url, File target) throws Exception {
        File dir = target.getParentFile();
        if (dir != null) {
            // Only the newest download is kept.
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            dir.mkdirs();
        }
        File part = new File(target.getPath() + ".part");
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(30000);
        conn.setRequestProperty("Accept", "application/octet-stream");
        try {
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) throw new Exception("http-" + code);
            long total = conn.getContentLengthLong();
            long received = 0;
            long lastEmit = 0;
            byte[] buffer = new byte[64 * 1024];
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                int n;
                while ((n = in.read(buffer)) > 0) {
                    out.write(buffer, 0, n);
                    received += n;
                    long now = System.currentTimeMillis();
                    if (now - lastEmit > 200) {
                        lastEmit = now;
                        JSObject progress = new JSObject();
                        progress.put("received", received);
                        progress.put("total", total);
                        notifyListeners("downloadProgress", progress);
                    }
                }
            }
            if (!part.renameTo(target)) throw new Exception("rename-failed");
        } finally {
            conn.disconnect();
        }
    }

    /** Same package and a newer version code than the running app. */
    private boolean isValidUpdate(File apk) {
        if (!apk.exists() || apk.length() == 0) return false;
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo archive = pm.getPackageArchiveInfo(apk.getPath(), 0);
            if (archive == null || !getContext().getPackageName().equals(archive.packageName)) return false;
            PackageInfo installed = pm.getPackageInfo(getContext().getPackageName(), 0);
            return versionCode(archive) > versionCode(installed);
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private static long versionCode(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    private File apkFile(String version) {
        String safe = version.replaceAll("[^0-9A-Za-z._-]", "_");
        return new File(new File(getContext().getCacheDir(), UPDATES_DIR), "Motion-" + safe + ".apk");
    }

    // ------------------------------------------------------------ install

    @PluginMethod
    public void install(PluginCall call) {
        String version = call.getString("version");
        if (version == null || !isValidUpdate(apkFile(version))) {
            call.reject("not-downloaded");
            return;
        }
        if (!installAllowed()) {
            call.reject("permission-required");
            return;
        }
        if (Boolean.TRUE.equals(call.getBoolean("whenHidden", false))) {
            pendingVersion = version;
            call.resolve();
            return;
        }
        pendingVersion = null;
        new Thread(() -> {
            try {
                commit(version, false);
                call.resolve();
            } catch (Exception e) {
                call.reject("install-failed", e);
            }
        }).start();
    }

    /** A running workout holds back the "install when hidden" update. */
    @PluginMethod
    public void setHold(PluginCall call) {
        hold = Boolean.TRUE.equals(call.getBoolean("hold", false));
        call.resolve();
    }

    @PluginMethod
    public void cancelPending(PluginCall call) {
        pendingVersion = null;
        call.resolve();
    }

    private void commit(String version, boolean background) {
        Context ctx = getContext();
        File apk = apkFile(version);
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
            PackageInstaller.SessionParams.MODE_FULL_INSTALL
        );
        params.setAppPackageName(ctx.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        PackageInstaller.Session session = null;
        try {
            int sessionId = installer.createSession(params);
            session = installer.openSession(sessionId);
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("motion.apk", 0, apk.length())) {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
                session.fsync(out);
            }
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            prefs.edit().putString("installingVersion", version).putBoolean("background", background).apply();

            Intent status = new Intent(ctx, UpdateStatusReceiver.class).setAction(ACTION_STATUS);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, sessionId, status, flags);
            session.commit(pi.getIntentSender());
            session.close();
            session = null;
        } catch (Exception e) {
            if (session != null) session.abandon();
            throw new RuntimeException(e);
        }
    }

    /** Called by {@link UpdateStatusReceiver} when an install fails. */
    void emitFailure(String message) {
        JSObject event = new JSObject();
        event.put("message", message != null ? message : "install-failed");
        notifyListeners("installFailed", event);
    }

    static boolean appVisible() {
        return inForeground;
    }

    static Activity currentActivity() {
        return instance != null ? instance.getActivity() : null;
    }
}
