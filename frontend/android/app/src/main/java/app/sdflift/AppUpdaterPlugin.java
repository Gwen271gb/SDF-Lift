package app.sdflift;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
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
import java.net.URI;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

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
    private static final String ALLOWED_REPO_PATH_PREFIX = "/Gwen271gb/SDF-Lift/releases/download/";
    private static final long MAX_APK_BYTES = 100L * 1024 * 1024;
    private static final int MAX_REDIRECTS = 5;
    /** Lets the status receiver talk to the page while the app is alive. */
    static volatile AppUpdaterPlugin instance;
    static volatile boolean inForeground = false;

    private volatile String pendingVersion;
    private volatile boolean hold = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private Runnable pendingCommit;

    @Override
    public void load() {
        instance = this;
        inForeground = true;
    }

    @Override
    protected void handleOnDestroy() {
        handler.removeCallbacksAndMessages(null);
        pendingCommit = null;
        if (instance == this) instance = null;
        ioExecutor.shutdown();
        super.handleOnDestroy();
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
            ioExecutor.execute(() -> {
                try {
                    commit(version, true);
                } catch (Exception ignored) {
                    // Will be offered again at the next check.
                }
            });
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
        if (url == null || version == null || !isAllowedInitialUrl(url)) {
            call.reject("bad-arguments");
            return;
        }
        ioExecutor.execute(() -> {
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
        });
    }

    /** Only accept release download URLs from this app's official GitHub repository. */
    static boolean isAllowedInitialUrl(String raw) {
        try {
            URI uri = new URI(raw);
            if (!"https".equalsIgnoreCase(uri.getScheme())) return false;
            if (uri.getRawUserInfo() != null || uri.getPort() != -1) return false;
            String host = uri.getHost();
            if (host == null || !"github.com".equalsIgnoreCase(host)) return false;
            String path = uri.getPath();
            return path != null
                && path.startsWith(ALLOWED_REPO_PATH_PREFIX)
                && path.toLowerCase(Locale.ROOT).endsWith(".apk")
                && !path.contains("..")
                && !path.contains("\\");
        } catch (Exception e) {
            return false;
        }
    }

    /** Redirect targets from GitHub Releases must stay HTTPS on GitHub-owned hosts. */
    static boolean isAllowedRedirectUrl(String raw) {
        try {
            URI uri = new URI(raw);
            if (!"https".equalsIgnoreCase(uri.getScheme())) return false;
            if (uri.getRawUserInfo() != null || uri.getPort() != -1) return false;
            String host = uri.getHost();
            if (host == null) return false;
            String h = host.toLowerCase(Locale.ROOT);
            return h.equals("github.com")
                || h.equals("objects.githubusercontent.com")
                || h.equals("release-assets.githubusercontent.com");
        } catch (Exception e) {
            return false;
        }
    }

    private void downloadTo(String initialUrl, File target) throws Exception {
        File dir = target.getParentFile();
        if (dir != null) {
            // Only the newest download is kept.
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            dir.mkdirs();
        }
        File part = new File(target.getPath() + ".part");
        String currentUrl = initialUrl;
        HttpURLConnection conn = null;
        try {
            int code = 0;
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("Accept", "application/octet-stream");
                code = conn.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (loc == null) throw new Exception("bad-redirect");
                    String next = new URL(new URL(currentUrl), loc).toString();
                    if (!isAllowedRedirectUrl(next)) throw new Exception("disallowed-redirect");
                    currentUrl = next;
                    continue;
                }
                break;
            }
            if (conn == null || code < 200 || code >= 300) throw new Exception("http-" + code);
            long total = conn.getContentLengthLong();
            if (total > MAX_APK_BYTES) throw new Exception("apk-too-large");
            long received = 0;
            long lastEmit = 0;
            byte[] buffer = new byte[64 * 1024];
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                int n;
                while ((n = in.read(buffer)) > 0) {
                    received += n;
                    if (received > MAX_APK_BYTES) throw new Exception("apk-too-large");
                    out.write(buffer, 0, n);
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
        } catch (Exception e) {
            part.delete();
            throw e;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** Same package, matching signing certificate, and a newer version code than the running app. */
    @SuppressWarnings("deprecation")
    private boolean isValidUpdate(File apk) {
        if (!apk.exists() || apk.length() == 0 || apk.length() > MAX_APK_BYTES) return false;
        try {
            PackageManager pm = getContext().getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28
                ? PackageManager.GET_SIGNING_CERTIFICATES | PackageManager.GET_SIGNATURES
                : PackageManager.GET_SIGNATURES;
            PackageInfo archive = pm.getPackageArchiveInfo(apk.getPath(), flags);
            if (archive == null || !getContext().getPackageName().equals(archive.packageName)) return false;
            PackageInfo installed = pm.getPackageInfo(getContext().getPackageName(), flags);
            if (versionCode(archive) <= versionCode(installed)) return false;
            return signaturesMatch(installed, archive);
        } catch (Exception e) {
            return false;
        }
    }

    private static boolean signaturesMatch(PackageInfo installed, PackageInfo archive) throws Exception {
        Set<String> installedDigests = signerDigests(installed);
        if (installedDigests.isEmpty()) return false;
        Set<String> archiveDigests = signerDigests(archive);
        // Some Android versions do not return the certificates of an APK file. That must not block
        // updates for good: Android itself refuses an APK signed with another key at install time.
        if (archiveDigests.isEmpty()) return true;
        return installedDigests.equals(archiveDigests);
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signerDigests(PackageInfo info) throws Exception {
        Set<String> out = new HashSet<>();
        Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= 28 && info.signingInfo != null) {
            SigningInfo si = info.signingInfo;
            sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
        }
        // On Android 9-12, getPackageArchiveInfo can leave signingInfo null while populating signatures.
        if (sigs == null || sigs.length == 0) {
            sigs = info.signatures;
        }
        if (sigs == null) return out;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature s : sigs) {
            byte[] digest = md.digest(s.toByteArray());
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) sb.append(String.format(Locale.ROOT, "%02x", b & 0xff));
            out.add(sb.toString());
        }
        return out;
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
        ioExecutor.execute(() -> {
            try {
                commit(version, false);
                call.resolve();
            } catch (Exception e) {
                call.reject("install-failed", e);
            }
        });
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
        if (!isValidUpdate(apk)) throw new SecurityException("invalid-apk");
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
