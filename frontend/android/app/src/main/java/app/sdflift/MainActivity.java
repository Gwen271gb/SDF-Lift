package app.sdflift;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Local plugins must be registered before super.onCreate.
        registerPlugin(SdfHapticsPlugin.class);
        registerPlugin(RestTimerNotificationPlugin.class);
        registerPlugin(AppIconPlugin.class);
        registerPlugin(FriendPrsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
