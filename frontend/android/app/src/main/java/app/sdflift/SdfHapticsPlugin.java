package app.sdflift;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Haptic feedback with an explicit strength and duration (set in the app
 * settings), instead of the fixed presets of @capacitor/haptics whose
 * "light" impact is too weak to be felt on many phones.
 */
@CapacitorPlugin(name = "SdfHaptics")
public class SdfHapticsPlugin extends Plugin {

    private static final long MIN_PULSE_MS = 30;

    private Vibrator vibrator;

    @Override
    public void load() {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = manager != null ? manager.getDefaultVibrator() : null;
        } else {
            vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        }
    }

    /**
     * pattern: durations in ms, alternating vibration / pause, starting with a vibration.
     * amplitude: 1..255.
     */
    @PluginMethod
    public void play(PluginCall call) {
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.resolve();
            return;
        }
        JSArray pattern = call.getArray("pattern", new JSArray());
        int amplitude = Math.max(1, Math.min(255, call.getInt("amplitude", 180)));
        boolean amplitudeControl = vibrator.hasAmplitudeControl();
        // Without amplitude control the motor always runs at full power:
        // shorten the pulses so a lower strength still feels lighter.
        double durationScale = amplitudeControl ? 1.0 : 0.4 + 0.6 * (amplitude / 255.0);

        int count = pattern.length();
        if (count == 0) {
            call.resolve();
            return;
        }
        int onAmplitude = amplitudeControl ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE;
        try {
            // Very short pulses (and multi-segment tricks) are silently dropped by
            // some vibrators (seen on Samsung Galaxy S): keep plain segments of at
            // least MIN_PULSE_MS.
            if (count == 1) {
                long on = Math.max(MIN_PULSE_MS, Math.round(Math.min(1000, pattern.getLong(0)) * durationScale));
                vibrator.vibrate(VibrationEffect.createOneShot(on, onAmplitude));
                call.resolve();
                return;
            }
            long[] timings = new long[count + 1];
            int[] amplitudes = new int[count + 1];
            timings[0] = 0;
            amplitudes[0] = 0;
            for (int i = 0; i < count; i++) {
                long ms = Math.max(1, Math.min(1000, pattern.getLong(i)));
                boolean on = i % 2 == 0;
                timings[i + 1] = on ? Math.max(MIN_PULSE_MS, Math.round(ms * durationScale)) : ms;
                amplitudes[i + 1] = on ? onAmplitude : 0;
            }
            vibrator.vibrate(VibrationEffect.createWaveform(timings, amplitudes, -1));
            call.resolve();
        } catch (Exception e) {
            call.reject("Vibration failed", e);
        }
    }
}
