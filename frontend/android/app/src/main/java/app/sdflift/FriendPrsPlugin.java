package app.sdflift;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;

/**
 * Friends' records: the web app hands over the server address, the session
 * token and the exercise names; {@link FriendPrsWorker} then checks the server
 * about every 15 minutes, even with the app closed, and posts a notification
 * for each new record.
 */
@CapacitorPlugin(name = "FriendPrs")
public class FriendPrsPlugin extends Plugin {

    static final String PREFS = "friend_prs";
    static final String PERIODIC_WORK = "friend-prs";
    static final String NOW_WORK = "friend-prs-now";

    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        WorkManager work = WorkManager.getInstance(ctx);
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        String baseUrl = call.getString("baseUrl");
        String token = call.getString("token");
        String account = call.getString("account");

        if (!enabled || baseUrl == null || token == null || account == null || !FriendPrsWorker.isAllowedBaseUrl(baseUrl)) {
            // Signed out, turned off or invalid URL: forget the token, stop the checks.
            prefs.edit().putBoolean("enabled", false).remove("token").apply();
            work.cancelUniqueWork(PERIODIC_WORK);
            work.cancelUniqueWork(NOW_WORK);
            call.resolve();
            return;
        }

        SharedPreferences.Editor edit = prefs.edit();
        // Another account or server: start again (first check only marks what is there as seen).
        String scope = baseUrl + "|" + account;
        if (!scope.equals(prefs.getString("scope", null))) {
            edit.remove("since").remove("seen").putString("scope", scope);
        }
        JSObject names = call.getObject("names");
        edit
            .putBoolean("enabled", true)
            .putString("baseUrl", baseUrl)
            .putString("token", token)
            .putString("lang", call.getString("lang", "fr"))
            .putString("names", names != null ? names.toString() : "{}")
            .apply();

        Constraints online = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest periodic = new PeriodicWorkRequest.Builder(FriendPrsWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(online)
            .build();
        work.enqueueUniquePeriodicWork(PERIODIC_WORK, ExistingPeriodicWorkPolicy.KEEP, periodic);
        // And one check right away (app opened, signed in).
        OneTimeWorkRequest now = new OneTimeWorkRequest.Builder(FriendPrsWorker.class).setConstraints(online).build();
        work.enqueueUniqueWork(NOW_WORK, ExistingWorkPolicy.REPLACE, now);
        call.resolve();
    }
}
