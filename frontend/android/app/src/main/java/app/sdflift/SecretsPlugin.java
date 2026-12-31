package app.sdflift;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Map;

/**
 * Session token and server key, in a private file that Google's backup leaves
 * out (res/xml/backup_rules.xml and data_extraction_rules.xml).
 */
@CapacitorPlugin(name = "Secrets")
public class SecretsPlugin extends Plugin {

    /** Also named in the two backup rule files. */
    private static final String PREFS = "motion_secrets";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void getAll(PluginCall call) {
        JSObject values = new JSObject();
        for (Map.Entry<String, ?> entry : prefs().getAll().entrySet()) {
            if (entry.getValue() instanceof String) values.put(entry.getKey(), (String) entry.getValue());
        }
        JSObject result = new JSObject();
        result.put("values", values);
        call.resolve(result);
    }

    @PluginMethod
    public void set(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (key == null || value == null) {
            call.reject("key and value are required");
            return;
        }
        // commit: the web side deletes its own copy once this call succeeds.
        if (prefs().edit().putString(key, value).commit()) call.resolve();
        else call.reject("write failed");
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String key = call.getString("key");
        if (key == null) {
            call.reject("key is required");
            return;
        }
        if (prefs().edit().remove(key).commit()) call.resolve();
        else call.reject("write failed");
    }
}
