package app.sdflift;

import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.io.File;

/**
 * Result of an in-app update (see {@link AppUpdaterPlugin}):
 * - PackageInstaller status: Android wants a confirmation (shown right away if
 *   the app is on screen, else as a notification) or the install failed;
 * - MY_PACKAGE_REPLACED: the new version is installed. The downloaded APK is
 *   deleted and, when the app was closed by the update while on screen, a
 *   notification lets the user reopen it in one tap.
 */
public class UpdateStatusReceiver extends BroadcastReceiver {

    static final String CHANNEL = "app_updates";
    static final int NOTIFICATION_ID = 4300;

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            onUpdated(ctx);
            return;
        }
        if (!AppUpdaterPlugin.ACTION_STATUS.equals(action)) return;

        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm == null) return;
            confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity activity = AppUpdaterPlugin.currentActivity();
            if (AppUpdaterPlugin.appVisible() && activity != null) {
                activity.startActivity(confirm);
            } else {
                boolean en = isEnglish(ctx);
                PendingIntent pi = PendingIntent.getActivity(
                    ctx, 43, confirm, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                notify(ctx, en ? "Motion update ready" : "Mise à jour de Motion prête",
                    en ? "Tap to install it" : "Touche pour l'installer", pi);
            }
            return;
        }
        if (status != PackageInstaller.STATUS_SUCCESS) {
            ctx.getSharedPreferences(AppUpdaterPlugin.PREFS, Context.MODE_PRIVATE)
                .edit()
                .remove("installingVersion")
                .remove("background")
                .apply();
            String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            AppUpdaterPlugin plugin = AppUpdaterPlugin.instance;
            if (plugin != null) plugin.emitFailure(status + (message != null ? ": " + message : ""));
        }
    }

    private void onUpdated(Context ctx) {
        File dir = new File(ctx.getCacheDir(), AppUpdaterPlugin.UPDATES_DIR);
        File[] files = dir.listFiles();
        if (files != null) for (File f : files) f.delete();

        SharedPreferences prefs = ctx.getSharedPreferences(AppUpdaterPlugin.PREFS, Context.MODE_PRIVATE);
        String version = prefs.getString("installingVersion", null);
        boolean background = prefs.getBoolean("background", true);
        prefs.edit().remove("installingVersion").remove("background").apply();
        // Installed from the browser / file manager, or while the app was hidden: nothing to reopen.
        if (version == null || background) return;

        Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (launch == null) return;
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        boolean en = isEnglish(ctx);
        PendingIntent pi = PendingIntent.getActivity(
            ctx, 44, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        notify(ctx, en ? "Motion " + version + " installed" : "Motion " + version + " installée",
            en ? "Tap to reopen the app" : "Touche pour rouvrir l'app", pi);
        try {
            // Usually allowed right after the app was on screen; else the notification remains.
            ctx.startActivity(launch);
        } catch (Exception ignored) {
            // Background activity start blocked.
        }
    }

    private static boolean isEnglish(Context ctx) {
        if (ctx.getResources().getConfiguration().getLocales().isEmpty()) return false;
        return "en".equals(ctx.getResources().getConfiguration().getLocales().get(0).getLanguage());
    }

    private static void notify(Context ctx, String title, String text, PendingIntent pi) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            boolean en = isEnglish(ctx);
            nm.createNotificationChannel(new NotificationChannel(
                CHANNEL, en ? "App updates" : "Mises à jour de l'app", NotificationManager.IMPORTANCE_DEFAULT
            ));
        }
        nm.notify(NOTIFICATION_ID, new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_update)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build());
    }
}
