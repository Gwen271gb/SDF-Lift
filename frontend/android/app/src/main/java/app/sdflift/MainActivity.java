package app.sdflift;

import android.app.NotificationManager;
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
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(SecretsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        // The app is open: the "update ready / installed" notification is no longer needed.
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(UpdateStatusReceiver.NOTIFICATION_ID);
    }
}
