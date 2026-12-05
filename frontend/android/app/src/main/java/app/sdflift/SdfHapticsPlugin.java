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

    private static final long KICK_MS = 6;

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
        // Each pulse may become two segments (spin-up kick + body): at most 2 per entry.
        long[] timings = new long[count * 2 + 1];
        int[] amplitudes = new int[count * 2 + 1];
        int n = 0;
        timings[n] = 0;
        amplitudes[n++] = 0;
        try {
            for (int i = 0; i < count; i++) {
                long ms = Math.max(1, Math.min(1000, pattern.getLong(i)));
                if (i % 2 == 1) {
                    timings[n] = ms;
                    amplitudes[n++] = 0;
                    continue;
                }
                long on = Math.max(1, Math.round(ms * durationScale));
                if (!amplitudeControl) {
                    timings[n] = on;
                    amplitudes[n++] = VibrationEffect.DEFAULT_AMPLITUDE;
                } else if (on >= 12) {
                    // Short pulses are often lost while the motor spins up:
                    // start with a brief stronger kick, then the chosen strength.
                    timings[n] = KICK_MS;
                    amplitudes[n++] = Math.min(255, amplitude + 80);
                    timings[n] = on - KICK_MS;
                    amplitudes[n++] = amplitude;
                } else {
                    timings[n] = on;
                    amplitudes[n++] = amplitude;
                }
            }
            vibrator.vibrate(
                VibrationEffect.createWaveform(
                    java.util.Arrays.copyOf(timings, n),
                    java.util.Arrays.copyOf(amplitudes, n),
                    -1
                )
            );
            call.resolve();
        } catch (Exception e) {
            call.reject("Vibration failed", e);
        }
    }
}
