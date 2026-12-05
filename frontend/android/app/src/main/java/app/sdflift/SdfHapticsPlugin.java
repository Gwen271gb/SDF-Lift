package app.sdflift;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibrationAttributes;
import android.os.VibratorManager;
import android.view.HapticFeedbackConstants;
import android.view.View;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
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
        long[] timings = new long[count + 1];
        int[] amplitudes = new int[count + 1];
        timings[0] = 0;
        amplitudes[0] = 0;
        try {
            for (int i = 0; i < count; i++) {
                long ms = Math.max(1, Math.min(1000, pattern.getLong(i)));
                boolean on = i % 2 == 0;
                timings[i + 1] = on ? Math.max(1, Math.round(ms * durationScale)) : ms;
                amplitudes[i + 1] = on ? (amplitudeControl ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE) : 0;
            }
            VibrationEffect effect = count == 1
                ? VibrationEffect.createOneShot(timings[1], amplitudes[1])
                : VibrationEffect.createWaveform(timings, amplitudes, -1);
            vibrateAsMedia(effect);
            call.resolve();
        } catch (Exception e) {
            call.reject("Vibration failed", e);
        }
    }

    /**
     * Plays the effect tagged as MEDIA. Without a usage, Android (AOSP
     * VibratorManagerService) turns short simple vibrations that look like
     * haptic feedback into USAGE_TOUCH, which is muted when "Touch feedback"
     * is off in the phone settings; multi-pulse waveforms escaped that rule.
     * MEDIA (and ALARM) vibrations are always played. Diagnostic on a Pixel 9
     * Pro: A1-A4, B1, D*, E1, F1, F2, F4 silent; B2, E2, E3, F3 felt.
     */
    private void vibrateAsMedia(VibrationEffect effect) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
        } else {
            vibrator.vibrate(
                effect,
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
        }
    }

    // ---------------------------------------------------------------------
    // Diagnostic (Settings > Haptic feedback > Diagnostic): find which
    // Android vibration API actually works on a given phone.
    // ---------------------------------------------------------------------

    /** Device and vibrator capabilities. */
    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("manufacturer", Build.MANUFACTURER);
        ret.put("model", Build.MODEL);
        ret.put("sdk", Build.VERSION.SDK_INT);
        ret.put("hasVibrator", vibrator != null && vibrator.hasVibrator());
        ret.put("amplitudeControl", vibrator != null && vibrator.hasAmplitudeControl());
        boolean primitives = false;
        if (vibrator != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            primitives = vibrator.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK);
        }
        ret.put("primitiveClick", primitives);
        call.resolve(ret);
    }

    /** Plays one vibration with the given method (see hapticDiagnostics.ts). */
    @PluginMethod
    public void test(PluginCall call) {
        String method = call.getString("method", "");
        int ms = Math.max(1, Math.min(1000, call.getInt("ms", 40)));
        int amplitude = Math.max(1, Math.min(255, call.getInt("amplitude", 180)));
        if ("view-virtual-key".equals(method) || "view-confirm".equals(method) || "view-long-press".equals(method)) {
            final int constant = "view-confirm".equals(method) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? HapticFeedbackConstants.CONFIRM
                : "view-long-press".equals(method)
                    ? HapticFeedbackConstants.LONG_PRESS
                    : HapticFeedbackConstants.VIRTUAL_KEY;
            getActivity().runOnUiThread(() -> {
                View view = getBridge().getWebView();
                boolean done = view != null && view.performHapticFeedback(constant);
                JSObject ret = new JSObject();
                ret.put("performed", done);
                call.resolve(ret);
            });
            return;
        }
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.reject("No vibrator");
            return;
        }
        try {
            VibrationEffect effect;
            switch (method) {
                case "oneshot":
                    effect = VibrationEffect.createOneShot(ms, amplitude);
                    break;
                case "oneshot-default":
                    effect = VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE);
                    break;
                case "waveform-1":
                    effect = VibrationEffect.createWaveform(new long[] { 0, ms }, new int[] { 0, amplitude }, -1);
                    break;
                case "waveform-2":
                    effect = VibrationEffect.createWaveform(
                        new long[] { 0, ms, 60, Math.round(ms * 1.6) },
                        new int[] { 0, amplitude, 0, amplitude },
                        -1
                    );
                    break;
                case "predefined-click":
                    effect = VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK);
                    break;
                case "predefined-heavy":
                    effect = VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK);
                    break;
                case "primitive-click":
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
                        call.reject("Android 11+ only");
                        return;
                    }
                    effect = VibrationEffect.startComposition()
                        .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, amplitude / 255f)
                        .compose();
                    break;
                case "oneshot-touch":
                case "oneshot-media":
                case "oneshot-alarm":
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                        call.reject("Android 13+ only");
                        return;
                    }
                    int usage = "oneshot-touch".equals(method)
                        ? VibrationAttributes.USAGE_TOUCH
                        : "oneshot-media".equals(method) ? VibrationAttributes.USAGE_MEDIA : VibrationAttributes.USAGE_ALARM;
                    vibrator.vibrate(
                        VibrationEffect.createOneShot(ms, amplitude),
                        VibrationAttributes.createForUsage(usage)
                    );
                    call.resolve();
                    return;
                default:
                    call.reject("Unknown method " + method);
                    return;
            }
            vibrator.vibrate(effect);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getClass().getSimpleName() + ": " + e.getMessage(), e);
        }
    }
}
