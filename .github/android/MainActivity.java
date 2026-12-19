package tz.massai.mix;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

// MASSAI MIX - DJ PLAYER | Edwin Brown Massai (c) 2026. HATERS MAKE US PERFECT
// Kiungo kati ya app na Android: Toka, Back, sauti ya DJ tag, na kucheza nyuma (background).
public class MainActivity extends BridgeActivity {
    private WebView wv;
    private TextToSpeech tts;
    private volatile boolean playing = false;

    public class MassaiBridge {
        @JavascriptInterface public void exit() { runOnUiThread(() -> { stopService(new Intent(MainActivity.this, MediaService.class)); finishAndRemoveTask(); }); }
        @JavascriptInterface public String platform() { return "android"; }
        @JavascriptInterface public void background() { runOnUiThread(() -> moveTaskToBack(true)); }
        @JavascriptInterface public void media(boolean on, String title) {
            playing = on;
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, MediaService.class);
                if (on) {
                    if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                        ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
                    i.putExtra("title", title == null ? "MASSAI MIX" : title);
                    try { ContextCompat.startForegroundService(MainActivity.this, i); } catch (Exception e) { }
                } else stopService(i);
            });
        }
        @JavascriptInterface public void speak(String text, String lang, float rate, float vol, String id) {
            if (tts == null) return;
            tts.setLanguage(Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en-GB" : lang));
            tts.setPitch(0.55f); tts.setSpeechRate(rate > 0 ? rate : 0.85f);
            Bundle p = new Bundle(); p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, vol);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, id);
        }
        @JavascriptInterface public void stop() { if (tts != null) tts.stop(); }
        @JavascriptInterface public void fullscreen(boolean on) { runOnUiThread(() -> {
            android.view.View v = getWindow().getDecorView();
            if (on) { v.setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
                getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
            else v.setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_VISIBLE);
        }); }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        wv = getBridge().getWebView();
        wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
        // usiruhusu Android kupunguza nguvu ya app ikiwa nyuma (hii ndiyo iliyokuwa ikifanya wimbo ukwame)
        if (Build.VERSION.SDK_INT >= 26) wv.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        wv.addJavascriptInterface(new MassaiBridge(), "MassaiAndroid");
        tts = new TextToSpeech(this, s -> { });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                wv.evaluateJavascript("(window.massaiBack?massaiBack():'exit')", v -> { if (v == null || v.contains("exit")) finishAndRemoveTask(); });
            }
        });
    }

    // keep the music running when the user switches to another app or turns the screen off
    @Override
    public void onPause() {
        super.onPause();
        if (playing && wv != null) { wv.onResume(); wv.resumeTimers(); }
    }

    @Override
    public void onStop() {
        super.onStop();
        if (playing && wv != null) { wv.onResume(); wv.resumeTimers(); }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (wv != null) { wv.onResume(); wv.resumeTimers(); }
    }

    @Override
    public void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        stopService(new Intent(this, MediaService.class));
        super.onDestroy();
    }
}
