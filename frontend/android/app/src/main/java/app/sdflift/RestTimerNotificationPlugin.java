package app.sdflift;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;

/**
 * Rest timer in the notification shade.
 *
 * The web app sends the timer state (running / paused / idle, end time) on
 * every change; the countdown itself is drawn by the system chronometer, and
 * the progress bar is refreshed here once a second, so the notification stays
 * right even when the web view is throttled in the background.
 *
 * Two looks, one per interface:
 * - "material": the theme's primary color, a segmented ProgressStyle and, on
 *   Android 16+, a promoted Live Update (countdown chip in the status bar)
 * - "classic": a plain monochrome notification with a standard progress bar
 *
 * Buttons (+30 s, skip / resume, validate set) are sent back to the web app as
 * "action" events. Between two rests ("ready" state) the notification shows the
 * next set of the workout with a "Validate set" button, usable from the lock
 * screen (broadcast actions do not need the phone to be unlocked).
 * When the rest ends while the app is in the background, a
 * "rest is over" alert replaces the notification. Its sound and vibration follow
 * the app settings (rest sound / "Fin du repos" vibration): one channel per combination,
 * since a channel's sound and vibration cannot change once created.
 */
@CapacitorPlugin(
    name = "RestTimerNotification",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class RestTimerNotificationPlugin extends Plugin {

    private static final String CHANNEL_TIMER = "rest_timer";
    private static final String CHANNEL_DONE = "rest_done";
    private static final String CHANNEL_DONE_NO_VIBRATION = "rest_done_no_vibration";
    private static final String CHANNEL_DONE_NO_SOUND = "rest_done_no_sound";
    private static final String CHANNEL_DONE_SILENT = "rest_done_silent";
    private static final long[] DONE_VIBRATION = { 0, 300, 150, 300 };
    private static final int ID_TIMER = 4101;
    private static final int ID_DONE = 4102;
    private static final String ACTION_PREFIX = "app.sdflift.REST_TIMER.";
    private static final String[] ACTIONS = { "minus", "plus", "plus30", "skip", "toggle", "validate" };

    private final Handler handler = new Handler(Looper.getMainLooper());
    private BroadcastReceiver receiver;
    private boolean foreground = true;

    // Last state sent by the web app.
    private String state = "idle";
    private String variant = "material";
    private boolean countUp = false;
    private long endsAtMs = 0;
    private long startedAtMs = 0;
    private int remainingSeconds = 0;
    private int durationSeconds = 0;
    private Integer accentColor = null;
    private String title = "";
    private String text = "";
    // Next set of the workout ("ready" state and "Validate set" button).
    private String nextTitle = null;
    private String nextText = "";
    private boolean canValidate = false;
    private long workoutStartedAtMs = 0;
    private JSObject labels = new JSObject();
    // App settings: rest sound on / "Fin du repos" vibration on.
    private boolean alertSound = true;
    private boolean alertVibrate = true;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!"running".equals(state)) return;
            if (!countUp && System.currentTimeMillis() >= endsAtMs) {
                finish();
                return;
            }
            post();
            handler.postDelayed(this, 1000);
        }
    };

    @Override
    public void load() {
        createChannels();
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (action == null || !action.startsWith(ACTION_PREFIX)) return;
                String name = action.substring(ACTION_PREFIX.length());
                // The "rest is over" alert has done its job once the set is logged.
                if ("validate".equals(name)) cancelNotification(ID_DONE);
                JSObject data = new JSObject();
                data.put("action", name);
                notifyListeners("action", data, true);
            }
        };
        IntentFilter filter = new IntentFilter();
        for (String a : ACTIONS) filter.addAction(ACTION_PREFIX + a);
        ContextCompat.registerReceiver(getContext(), receiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        handler.removeCallbacks(tick);
        cancelNotification(ID_TIMER);
        if (receiver != null) {
            try {
                getContext().unregisterReceiver(receiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered.
            }
        }
    }

    @Override
    protected void handleOnPause() {
        foreground = false;
    }

    @Override
    protected void handleOnResume() {
        foreground = true;
        cancelNotification(ID_DONE);
    }

    // ---- Permission ----

    private boolean granted() {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) return false;
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject res = new JSObject();
        res.put("granted", granted());
        call.resolve(res);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permissionCallback");
            return;
        }
        checkPermission(call);
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        checkPermission(call);
    }

    // ---- Timer state ----

    @PluginMethod
    public void update(PluginCall call) {
        String previous = state;
        long previousEnd = endsAtMs;
        state = call.getString("state", "idle");
        variant = call.getString("variant", "material");
        countUp = Boolean.TRUE.equals(call.getBoolean("countUp", false));
        endsAtMs = call.getLong("endsAtMs", 0L);
        startedAtMs = call.getLong("startedAtMs", 0L);
        remainingSeconds = call.getInt("remainingSeconds", 0);
        durationSeconds = Math.max(1, call.getInt("durationSeconds", 1));
        alertSound = !Boolean.FALSE.equals(call.getBoolean("alertSound", true));
        alertVibrate = !Boolean.FALSE.equals(call.getBoolean("alertVibrate", true));
        title = call.getString("title", "");
        text = call.getString("text", "");
        nextTitle = call.getString("nextTitle");
        nextText = call.getString("nextText", "");
        canValidate = Boolean.TRUE.equals(call.getBoolean("canValidate", false));
        workoutStartedAtMs = call.getLong("workoutStartedAtMs", 0L);
        JSObject l = call.getObject("labels");
        if (l != null) labels = l;
        accentColor = null;
        String accent = call.getString("accentColor");
        if (accent != null) {
            try {
                accentColor = Color.parseColor(accent);
            } catch (IllegalArgumentException ignored) {
                // Keep the system color.
            }
        }

        handler.removeCallbacks(tick);
        if ("running".equals(state)) {
            cancelNotification(ID_DONE);
            post();
            handler.postDelayed(tick, 1000);
        } else if ("paused".equals(state)) {
            post();
        } else {
            // The web app noticed the end of the rest before our own tick did.
            boolean endedNow = "running".equals(previous) && !countUp
                && System.currentTimeMillis() >= previousEnd - 1500;
            if ("ready".equals(state)) postReady();
            else cancelNotification(ID_TIMER);
            if (endedNow) postDone();
        }
        call.resolve();
    }

    private void finish() {
        if (nextTitle != null) {
            state = "ready";
            postReady();
        } else {
            state = "idle";
            cancelNotification(ID_TIMER);
        }
        postDone();
    }

    // ---- Notifications ----

    private NotificationManager manager() {
        return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private void cancelNotification(int id) {
        NotificationManager nm = manager();
        if (nm != null) nm.cancel(id);
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = manager();
        if (nm == null) return;
        NotificationChannel timer = new NotificationChannel(
            CHANNEL_TIMER,
            "Minuteur de repos",
            NotificationManager.IMPORTANCE_LOW
        );
        timer.setShowBadge(false);
        nm.createNotificationChannel(timer);
        nm.createNotificationChannel(doneChannel(CHANNEL_DONE, "Fin du repos", true, true));
        nm.createNotificationChannel(doneChannel(CHANNEL_DONE_NO_VIBRATION, "Fin du repos (sans vibration)", true, false));
        nm.createNotificationChannel(doneChannel(CHANNEL_DONE_NO_SOUND, "Fin du repos (sans son)", false, true));
        nm.createNotificationChannel(doneChannel(CHANNEL_DONE_SILENT, "Fin du repos (silencieux)", false, false));
    }

    private static NotificationChannel doneChannel(String id, String name, boolean sound, boolean vibrate) {
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        if (!sound) channel.setSound(null, null);
        channel.enableVibration(vibrate);
        if (vibrate) channel.setVibrationPattern(DONE_VIBRATION);
        return channel;
    }

    /** Channel matching the app's rest sound / vibration settings. */
    private String doneChannelId() {
        if (alertSound && alertVibrate) return CHANNEL_DONE;
        if (alertSound) return CHANNEL_DONE_NO_VIBRATION;
        if (alertVibrate) return CHANNEL_DONE_NO_SOUND;
        return CHANNEL_DONE_SILENT;
    }

    private String label(String key, String fallback) {
        String v = labels.getString(key);
        return v == null || v.isEmpty() ? fallback : v;
    }

    private PendingIntent openApp() {
        Context ctx = getContext();
        Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (launch == null) launch = new Intent();
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        return PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent actionIntent(String action, int requestCode) {
        Intent intent = new Intent(ACTION_PREFIX + action).setPackage(getContext().getPackageName());
        return PendingIntent.getBroadcast(
            getContext(),
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void post() {
        if (!granted()) return;
        boolean material = !"classic".equals(variant);
        boolean running = "running".equals(state);
        long now = System.currentTimeMillis();

        NotificationCompat.Builder b = new NotificationCompat.Builder(getContext(), CHANNEL_TIMER)
            .setSmallIcon(R.drawable.ic_stat_rest_timer)
            .setContentTitle(title)
            // Starting duration: small grey header text, next to the live time.
            .setSubText(label("base", formatTime(durationSeconds)))
            .setContentIntent(openApp())
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);

        int progress;
        if (running && countUp) {
            b.setUsesChronometer(true).setWhen(startedAtMs).setShowWhen(true);
            progress = (int) Math.min(durationSeconds, (now - startedAtMs) / 1000);
            b.setContentText(text);
        } else if (running) {
            b.setUsesChronometer(true).setChronometerCountDown(true).setWhen(endsAtMs).setShowWhen(true);
            long left = Math.max(0, (endsAtMs - now + 999) / 1000);
            progress = (int) Math.max(0, durationSeconds - left);
            b.setContentText(text);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(Math.max(1000, endsAtMs - now + 5000));
        } else {
            b.setShowWhen(false);
            progress = countUp ? Math.min(durationSeconds, remainingSeconds) : durationSeconds - remainingSeconds;
            b.setContentText(label("paused", "En pause") + " · " + formatTime(remainingSeconds));
        }
        progress = Math.max(0, Math.min(durationSeconds, progress));

        // At most 3 buttons: "Validate set" (when the next set can be logged)
        // takes the place of -15 s.
        if (countUp) {
            b.addAction(0, label("skip", "Passer"), actionIntent("skip", 3));
            b.addAction(0, running ? label("pause", "Pause") : label("resume", "Reprendre"), actionIntent("toggle", 4));
            if (canValidate) b.addAction(0, label("validate", "Valider la série"), actionIntent("validate", 5));
        } else if (running) {
            if (!canValidate) b.addAction(0, label("minus", "−15 s"), actionIntent("minus", 1));
            b.addAction(0, label("plus30", "+30 s"), actionIntent("plus30", 6));
            b.addAction(0, label("skip", "Passer"), actionIntent("skip", 3));
            if (canValidate) b.addAction(0, label("validate", "Valider la série"), actionIntent("validate", 5));
        } else {
            b.addAction(0, label("resume", "Reprendre"), actionIntent("toggle", 4));
            b.addAction(0, label("skip", "Passer"), actionIntent("skip", 3));
        }

        if (material) {
            if (accentColor != null) b.setColor(accentColor);
            NotificationCompat.ProgressStyle style = new NotificationCompat.ProgressStyle()
                .setProgress(progress)
                .setStyledByProgress(true);
            List<NotificationCompat.ProgressStyle.Segment> segments = new ArrayList<>();
            NotificationCompat.ProgressStyle.Segment segment = new NotificationCompat.ProgressStyle.Segment(durationSeconds);
            if (accentColor != null) segment.setColor(accentColor);
            segments.add(segment);
            style.setProgressSegments(segments);
            b.setStyle(style);
            // Android 16+: Live Update, the countdown also shows as a status bar chip.
            b.setRequestPromotedOngoing(true);
            if (!running) b.setShortCriticalText(formatTime(remainingSeconds));
        } else {
            b.setColor(Color.WHITE);
            b.setProgress(durationSeconds, progress, false);
        }

        NotificationManager nm = manager();
        if (nm != null) nm.notify(ID_TIMER, b.build());
    }

    /** Between two rests: the next set, the workout time and "Validate set". */
    private void postReady() {
        if (!granted() || nextTitle == null) {
            cancelNotification(ID_TIMER);
            return;
        }
        boolean material = !"classic".equals(variant);
        NotificationCompat.Builder b = new NotificationCompat.Builder(getContext(), CHANNEL_TIMER)
            .setSmallIcon(R.drawable.ic_stat_rest_timer)
            .setContentTitle(nextTitle)
            .setContentText(nextText)
            .setSubText(label("next", "Prochaine série"))
            .setContentIntent(openApp())
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        if (workoutStartedAtMs > 0) {
            b.setUsesChronometer(true).setWhen(workoutStartedAtMs).setShowWhen(true);
        } else {
            b.setShowWhen(false);
        }
        if (canValidate) b.addAction(0, label("validate", "Valider la série"), actionIntent("validate", 5));
        if (material && accentColor != null) b.setColor(accentColor);
        if (!material) b.setColor(Color.WHITE);
        NotificationManager nm = manager();
        if (nm != null) nm.notify(ID_TIMER, b.build());
    }

    private void postDone() {
        if (foreground || !granted()) return;
        boolean material = !"classic".equals(variant);
        NotificationCompat.Builder b = new NotificationCompat.Builder(getContext(), doneChannelId())
            .setSmallIcon(R.drawable.ic_stat_rest_timer)
            .setContentTitle(label("done", "Repos terminé"))
            .setContentText(label("doneText", "C'est reparti pour la série suivante"))
            .setContentIntent(openApp())
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setTimeoutAfter(60_000)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true);
        // The channel decides on Android 8+; kept in step with it.
        if (alertSound) b.setDefaults(NotificationCompat.DEFAULT_SOUND);
        if (alertVibrate) b.setVibrate(DONE_VIBRATION);
        if (!alertSound && !alertVibrate) b.setSilent(true);
        if (canValidate) b.addAction(0, label("validate", "Valider la série"), actionIntent("validate", 5));
        if (material && accentColor != null) b.setColor(accentColor);
        if (!material) b.setColor(Color.WHITE);
        NotificationManager nm = manager();
        if (nm != null) nm.notify(ID_DONE, b.build());
    }

    private static String formatTime(int seconds) {
        int s = Math.max(0, seconds);
        return String.format(java.util.Locale.ROOT, "%d:%02d", s / 60, s % 60);
    }
}
