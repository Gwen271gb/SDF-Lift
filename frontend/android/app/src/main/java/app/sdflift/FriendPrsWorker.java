package app.sdflift;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Background check of friends' records (GET /api/friends/prs).
 *
 * The first check of an account only marks the records already there as seen.
 * After that, each record not seen yet becomes a notification (a summary when
 * there are many). A 401 (session expired, server key changed) stops the checks
 * until the app is opened and signed in again.
 */
public class FriendPrsWorker extends Worker {

    private static final String CHANNEL = "friend_prs";
    private static final int MAX_SEEN = 300;
    private static final int MAX_SHOWN = 3;
    private static final int ID_SUMMARY = 4200;
    private static final int MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

    public FriendPrsWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences prefs = ctx.getSharedPreferences(FriendPrsPlugin.PREFS, Context.MODE_PRIVATE);
        String baseUrl = prefs.getString("baseUrl", null);
        String token = prefs.getString("token", null);
        if (!prefs.getBoolean("enabled", false) || baseUrl == null || token == null || !isAllowedBaseUrl(baseUrl)) {
            return Result.success();
        }

        boolean firstCheck = !prefs.contains("since");
        long since = prefs.getLong("since", 0);
        JSONObject body;
        HttpURLConnection conn = null;
        try {
            String cleanBase = baseUrl.replaceAll("/+$", "");
            conn = (HttpURLConnection) new URL(cleanBase + "/friends/prs?since=" + since).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15_000);
            conn.setReadTimeout(20_000);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Accept", "application/json");
            int status = conn.getResponseCode();
            if (status == 401 || status == 403) {
                prefs.edit().putBoolean("enabled", false).remove("token").apply();
                return Result.success();
            }
            if (status != 200) return Result.success(); // older server without the route, server down…
            body = new JSONObject(read(conn.getInputStream()));
        } catch (Exception e) {
            return Result.success(); // offline: next period
        } finally {
            if (conn != null) conn.disconnect();
        }

        Set<String> seen = new LinkedHashSet<>();
        JSONArray seenJson = parseArray(prefs.getString("seen", "[]"));
        for (int i = 0; i < seenJson.length(); i++) seen.add(seenJson.optString(i));

        JSONArray items = body.optJSONArray("items");
        List<JSONObject> fresh = new ArrayList<>();
        if (items != null) {
            for (int i = 0; i < items.length(); i++) {
                JSONObject pr = items.optJSONObject(i);
                if (pr == null) continue;
                String key = pr.optString("username") + "|" + pr.optString("workout_id") + "|" + pr.optString("exerciseId");
                if (seen.add(key) && !firstCheck) fresh.add(pr);
            }
        }

        // Keep the newest keys only.
        List<String> keep = new ArrayList<>(seen);
        if (keep.size() > MAX_SEEN) keep = keep.subList(keep.size() - MAX_SEEN, keep.size());
        prefs
            .edit()
            .putLong("since", body.optLong("server_time", since))
            .putString("seen", new JSONArray(keep).toString())
            .apply();

        if (!fresh.isEmpty()) notifyRecords(ctx, prefs, fresh);
        return Result.success();
    }

    private void notifyRecords(Context ctx, SharedPreferences prefs, List<JSONObject> fresh) {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return;
        boolean en = "en".equals(prefs.getString("lang", "fr"));
        JSONObject names = parseObject(prefs.getString("names", "{}"));
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL,
                en ? "Friends' records" : "Records des amis",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            nm.createNotificationChannel(channel);
        }

        if (fresh.size() > MAX_SHOWN) {
            NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle();
            String first = "";
            for (JSONObject pr : fresh) {
                String[] text = describe(pr, en, names);
                String line = text[0].replace("🏆 ", "") + " · " + text[1];
                if (first.isEmpty()) first = line;
                inbox.addLine(line);
            }
            String title = en ? "🏆 " + fresh.size() + " new records from your friends"
                : "🏆 " + fresh.size() + " nouveaux records de tes amis";
            nm.notify(ID_SUMMARY, base(ctx).setContentTitle(title).setContentText(first).setStyle(inbox).build());
            return;
        }
        for (JSONObject pr : fresh) {
            String[] text = describe(pr, en, names);
            String key = pr.optString("username") + "|" + pr.optString("workout_id") + "|" + pr.optString("exerciseId");
            nm.notify(ID_SUMMARY + 1 + (key.hashCode() & 0xffff), base(ctx).setContentTitle(text[0]).setContentText(text[1]).build());
        }
    }

    private NotificationCompat.Builder base(Context ctx) {
        Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (launch == null) launch = new Intent();
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(ctx, 42, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_trophy)
            .setContentIntent(open)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
    }

    /** Same text as describeFriendPr in src/lib/friendPrs.ts: [title, body]. */
    static String[] describe(JSONObject pr, boolean en, JSONObject names) {
        String who = pr.optString("display_name", "");
        if (who.isEmpty() || "null".equals(who)) who = pr.optString("username");
        String exerciseId = pr.optString("exerciseId");
        String exercise = pr.isNull("exerciseName") ? "" : pr.optString("exerciseName", "");
        if (exercise.isEmpty()) exercise = names.optString(exerciseId, exerciseId);
        String load = formatKg(pr.optDouble("weightKg", 0), en) + " kg × " + pr.optInt("reps");
        String detail = "e1rm".equals(pr.optString("kind"))
            ? load + " (" + (en ? "est. 1RM " : "1RM estimé ") + formatKg(pr.optDouble("e1rmKg", 0), en) + " kg)"
            : load;
        String title = en ? "🏆 " + who + " set a new record" : "🏆 " + who + " bat un record";
        return new String[] { title, exercise + " · " + detail };
    }

    static String formatKg(double kg, boolean en) {
        double rounded = Math.round(kg * 10) / 10.0;
        String text = rounded == Math.rint(rounded)
            ? String.valueOf((long) rounded)
            : String.format(Locale.ROOT, "%.1f", rounded);
        return en ? text : text.replace('.', ',');
    }

    /** HTTPS everywhere, or plain HTTP on LAN / private hosts only (matches src/lib/api.ts). */
    static boolean isAllowedBaseUrl(String raw) {
        try {
            URI uri = new URI(raw);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null || uri.getRawUserInfo() != null) return false;
            if ("https".equalsIgnoreCase(scheme)) return true;
            if (!"http".equalsIgnoreCase(scheme)) return false;
            String h = host.toLowerCase(Locale.ROOT).replaceAll("^\\[|\\]$", "");
            if ("localhost".equals(h) || "::1".equals(h)) return true;
            if (h.matches("^[a-z0-9-]+$") || h.matches("^.*\\.(local|lan|home|internal|home\\.arpa)$")) return true;
            String[] parts = h.split("\\.");
            if (parts.length != 4) return false;
            int[] o = new int[4];
            for (int i = 0; i < 4; i++) {
                o[i] = Integer.parseInt(parts[i]);
                if (o[i] < 0 || o[i] > 255) return false;
            }
            int a = o[0], b = o[1];
            return a == 127
                || a == 10
                || (a == 192 && b == 168)
                || (a == 172 && b >= 16 && b <= 31)
                || (a == 100 && b >= 64 && b <= 127);
        } catch (Exception e) {
            return false;
        }
    }

    private static String read(InputStream in) throws IOException {
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            int total = 0;
            while ((n = stream.read(buf)) > 0) {
                total += n;
                if (total > MAX_RESPONSE_BYTES) throw new IOException("response-too-large");
                out.write(buf, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }

    private static JSONArray parseArray(String raw) {
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static JSONObject parseObject(String raw) {
        try {
            return new JSONObject(raw);
        } catch (Exception e) {
            return new JSONObject();
        }
    }
}
