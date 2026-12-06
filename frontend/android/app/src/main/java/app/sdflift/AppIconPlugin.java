package app.sdflift;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Home screen icon chosen in Settings > App icon. Each icon is an
 * activity-alias of MainActivity (see AndroidManifest.xml); exactly one is
 * enabled at a time.
 *
 * Switching aliases can make some launchers close the app, so the change is
 * applied when the app goes to the background, not while it is being used.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    /** Ids shared with src/lib/appIcon.ts, in the same order as the aliases. */
    private static final String[] IDS = { "original", "midnight", "blue", "mono", "summit", "legacy" };
    private static final String[] ALIASES = {
        ".LauncherOriginal",
        ".LauncherMidnight",
        ".LauncherBlue",
        ".LauncherMono",
        ".LauncherSummit",
        ".LauncherLegacy",
    };

    private String pendingId;

    @PluginMethod
    public void set(PluginCall call) {
        String id = call.getString("id", "original");
        if (indexOf(id) < 0) {
            call.reject("Unknown app icon: " + id);
            return;
        }
        pendingId = id.equals(currentId()) ? null : id;
        call.resolve();
    }

    @PluginMethod
    public void get(PluginCall call) {
        JSObject result = new JSObject();
        result.put("id", currentId());
        call.resolve(result);
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        if (pendingId != null) {
            apply(pendingId);
            pendingId = null;
        }
    }

    private void apply(String id) {
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        int target = indexOf(id);
        // Enable the new entry first so there is always a launcher icon.
        setEnabled(pm, context, ALIASES[target], true);
        for (int i = 0; i < ALIASES.length; i++) {
            if (i != target) setEnabled(pm, context, ALIASES[i], false);
        }
    }

    private String currentId() {
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        for (int i = 0; i < ALIASES.length; i++) {
            int state = pm.getComponentEnabledSetting(component(context, ALIASES[i]));
            boolean enabled = state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                || (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && i == 0);
            if (enabled) return IDS[i];
        }
        return IDS[0];
    }

    private static void setEnabled(PackageManager pm, Context context, String alias, boolean enabled) {
        pm.setComponentEnabledSetting(
            component(context, alias),
            enabled ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        );
    }

    private static ComponentName component(Context context, String alias) {
        // Alias class names live in the manifest namespace, which may differ from the applicationId.
        return new ComponentName(context.getPackageName(), MainActivity.class.getPackage().getName() + alias);
    }

    private static int indexOf(String id) {
        for (int i = 0; i < IDS.length; i++) {
            if (IDS[i].equals(id)) return i;
        }
        return -1;
    }
}
