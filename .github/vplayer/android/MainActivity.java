package tz.massai.video;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.Size;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

// MASSAI VIDEO PLAYER | Edwin Brown Massai (c) 2026. HATERS MAKE US PERFECT
// Kiungo kati ya player na Android: video za simu (MediaStore), kucheza moja kwa moja bila kunakili,
// kufungua video kutoka programu nyingine, mwangaza na sauti halisi, picha za skrini, kucheza nyuma.
public class MainActivity extends BridgeActivity {
    private WebView wv;
    private volatile boolean playing = false;
    private String pendingIntent = null;
    private static final String HOST = "massai.media";
    private static final int REQ_SCAN = 41;

    public class VBridge {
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
                    i.putExtra("title", title == null ? "MASSAI VIDEO PLAYER" : title);
                    try { ContextCompat.startForegroundService(MainActivity.this, i); } catch (Exception e) { }
                } else stopService(i);
            });
        }
        @JavascriptInterface public void fullscreen(boolean on) { runOnUiThread(() -> {
            View v = getWindow().getDecorView();
            if (on) v.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
            else v.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }); }
        @JavascriptInterface public void orient(String m) { runOnUiThread(() -> setRequestedOrientation("land".equals(m) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : "port".equals(m) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_FULL_USER)); }
        @JavascriptInterface public void keepOn(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
        @JavascriptInterface public float getBrightness() {
            float b = getWindow().getAttributes().screenBrightness;
            if (b >= 0) return b;
            try { return Settings.System.getInt(getContentResolver(), Settings.System.SCREEN_BRIGHTNESS) / 255f; } catch (Exception e) { return 0.6f; }
        }
        @JavascriptInterface public void setBrightness(float f) { runOnUiThread(() -> { WindowManager.LayoutParams lp = getWindow().getAttributes(); lp.screenBrightness = Math.max(0.01f, Math.min(1f, f)); getWindow().setAttributes(lp); }); }
        @JavascriptInterface public float getVolume() { AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE); return am.getStreamVolume(AudioManager.STREAM_MUSIC) / (float) am.getStreamMaxVolume(AudioManager.STREAM_MUSIC); }
        @JavascriptInterface public void setVolume(float f) { AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE); int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC); am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(Math.max(0, Math.min(1, f)) * max), 0); }
        @JavascriptInterface public String intentUri() { String s = pendingIntent; pendingIntent = null; return s == null ? "" : s; }
        @JavascriptInterface public void scan() { runOnUiThread(() -> { if (hasMediaPermission()) scanNow(); else ActivityCompat.requestPermissions(MainActivity.this, mediaPermissions(), REQ_SCAN); }); }
        @JavascriptInterface public void saveImage(String b64, String name) { new Thread(() -> saveImageNow(b64, name)).start(); }
    }

    private String[] mediaPermissions() {
        if (Build.VERSION.SDK_INT >= 33) return new String[]{"android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_AUDIO"};
        return new String[]{Manifest.permission.READ_EXTERNAL_STORAGE};
    }
    private boolean hasMediaPermission() {
        String p = Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_VIDEO" : Manifest.permission.READ_EXTERNAL_STORAGE;
        if (Build.VERSION.SDK_INT >= 34 && ContextCompat.checkSelfPermission(this, "android.permission.READ_MEDIA_VISUAL_USER_SELECTED") == PackageManager.PERMISSION_GRANTED) return true;
        return ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED;
    }
    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_SCAN) { if (hasMediaPermission()) scanNow(); else js("window.onMassaiScan&&onMassaiScan(null)"); }
    }

    // every video on the phone, newest first, with its folder
    private void scanNow() {
        new Thread(() -> {
            JSONArray out = new JSONArray();
            Uri base = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
            String[] proj = {MediaStore.Video.Media._ID, MediaStore.Video.Media.DISPLAY_NAME, MediaStore.Video.Media.SIZE, MediaStore.Video.Media.DURATION, MediaStore.Video.Media.BUCKET_DISPLAY_NAME, MediaStore.Video.Media.WIDTH, MediaStore.Video.Media.HEIGHT};
            try (Cursor c = getContentResolver().query(base, proj, null, null, MediaStore.Video.Media.DATE_ADDED + " DESC")) {
                if (c != null) while (c.moveToNext()) {
                    long id = c.getLong(0); JSONObject o = new JSONObject();
                    o.put("id", "v" + id); o.put("uri", ContentUris.withAppendedId(base, id).toString()); o.put("name", c.getString(1)); o.put("size", c.getLong(2)); o.put("dur", c.getLong(3));
                    o.put("folder", c.getString(4) == null ? "" : c.getString(4)); o.put("w", c.getInt(5)); o.put("h", c.getInt(6)); out.put(o);
                }
            } catch (Exception e) { }
            js("window.onMassaiScan&&onMassaiScan(" + JSONObject.quote(out.toString()) + ")");
        }).start();
    }

    private void js(String code) { runOnUiThread(() -> { if (wv != null) wv.evaluateJavascript(code, null); }); }

    // ---------------------------------------------------------------- serving phone videos to the player (with seeking)
    private WebResourceResponse serve(WebResourceRequest req) {
        Uri u = req.getUrl(); String path = u.getPath() == null ? "" : u.getPath();
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*"); h.put("Access-Control-Allow-Headers", "Range"); h.put("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
        if ("OPTIONS".equals(req.getMethod())) return new WebResourceResponse("text/plain", null, 204, "No Content", h, new ByteArrayInputStream(new byte[0]));
        try {
            if (path.startsWith("/c/")) {
                Uri cu = Uri.parse(Uri.decode(path.substring(3)));
                ContentResolver cr = getContentResolver();
                AssetFileDescriptor afd = cr.openAssetFileDescriptor(cu, "r");
                long size = afd.getLength(); if (size < 0) size = afd.getParcelFileDescriptor().getStatSize();
                String mime = cr.getType(cu); if (mime == null || mime.isEmpty()) mime = "video/mp4";
                if (mime.equals("video/x-matroska")) mime = "video/webm";
                long start = 0, end = size - 1; boolean part = false; String range = null;
                for (Map.Entry<String, String> e : req.getRequestHeaders().entrySet()) if (e.getKey().equalsIgnoreCase("Range")) range = e.getValue();
                if (range != null && range.startsWith("bytes=") && size > 0) {
                    String[] r = range.substring(6).split(",")[0].split("-", -1);
                    try { if (!r[0].isEmpty()) start = Long.parseLong(r[0]); else if (r.length > 1 && !r[1].isEmpty()) start = Math.max(0, size - Long.parseLong(r[1]));
                          if (!r[0].isEmpty() && r.length > 1 && !r[1].isEmpty()) end = Math.min(Long.parseLong(r[1]), size - 1); } catch (Exception e) { }
                    part = true;
                }
                if (start > end && size > 0) { h.put("Content-Range", "bytes */" + size); afd.close(); return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
                FileInputStream in = afd.createInputStream();
                if (start > 0) in.getChannel().position(in.getChannel().position() + start);
                long len = size > 0 ? end - start + 1 : -1;
                h.put("Accept-Ranges", "bytes"); if (len >= 0) h.put("Content-Length", String.valueOf(len));
                if (part) h.put("Content-Range", "bytes " + start + "-" + end + "/" + size);
                return new WebResourceResponse(mime, null, part ? 206 : 200, part ? "Partial Content" : "OK", h, new Bounded(in, len, afd));
            }
            if (path.startsWith("/t/")) {
                String id = Uri.decode(path.substring(3)); boolean audio = id.startsWith("a");
                long n = Long.parseLong(id.substring(1));
                Uri cu = ContentUris.withAppendedId(audio ? MediaStore.Audio.Media.EXTERNAL_CONTENT_URI : MediaStore.Video.Media.EXTERNAL_CONTENT_URI, n);
                Bitmap b;
                if (Build.VERSION.SDK_INT >= 29) b = getContentResolver().loadThumbnail(cu, new Size(320, 180), null);
                else b = MediaStore.Video.Thumbnails.getThumbnail(getContentResolver(), n, MediaStore.Video.Thumbnails.MINI_KIND, null);
                if (b == null) throw new IOException("none");
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 78, bo);
                h.put("Cache-Control", "max-age=604800");
                return new WebResourceResponse("image/jpeg", null, 200, "OK", h, new ByteArrayInputStream(bo.toByteArray()));
            }
        } catch (Exception e) { }
        return new WebResourceResponse("text/plain", null, 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }

    static class Bounded extends InputStream {
        final InputStream in; long left; final AssetFileDescriptor afd;
        Bounded(InputStream in, long len, AssetFileDescriptor afd) { this.in = in; this.left = len < 0 ? Long.MAX_VALUE : len; this.afd = afd; }
        @Override public int read() throws IOException { if (left <= 0) return -1; int b = in.read(); if (b >= 0) left--; return b; }
        @Override public int read(byte[] b, int off, int len) throws IOException { if (left <= 0) return -1; int n = in.read(b, off, (int) Math.min(len, left)); if (n > 0) left -= n; return n; }
        @Override public void close() throws IOException { try { in.close(); } finally { try { afd.close(); } catch (Exception e) { } } }
    }

    private void saveImageNow(String b64, String name) {
        try {
            byte[] d = Base64.decode(b64, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name); v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/MASSAI");
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u != null) try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(d); }
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "MASSAI"); dir.mkdirs();
                try (FileOutputStream o = new FileOutputStream(new File(dir, name))) { o.write(d); }
            }
        } catch (Exception e) { }
    }

    // a video opened from a file manager, WhatsApp, the gallery...
    private String describe(Uri u) {
        try {
            JSONObject o = new JSONObject(); o.put("uri", u.toString()); o.put("id", "i" + u.toString().hashCode());
            String name = u.getLastPathSegment(); long size = 0;
            try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                if (c != null && c.moveToFirst()) { if (!c.isNull(0)) name = c.getString(0); if (!c.isNull(1)) size = c.getLong(1); }
            } catch (Exception e) { }
            String t = getContentResolver().getType(u);
            o.put("name", name == null ? "video" : name); o.put("size", size); o.put("audio", t != null && t.startsWith("audio/"));
            return o.toString();
        } catch (Exception e) { return null; }
    }
    private void takeIntent(Intent i, boolean live) {
        if (i == null || !Intent.ACTION_VIEW.equals(i.getAction()) || i.getData() == null) return;
        String d = describe(i.getData()); if (d == null) return;
        if (live && wv != null) js("window.onMassaiIntent&&onMassaiIntent(" + JSONObject.quote(d) + ")"); else pendingIntent = d;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        wv = getBridge().getWebView();
        wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= 26) wv.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        wv.addJavascriptInterface(new VBridge(), "MassaiVideo");
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (HOST.equals(request.getUrl().getHost())) return serve(request);
                return super.shouldInterceptRequest(view, request);
            }
        });
        takeIntent(getIntent(), false);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                wv.evaluateJavascript("(window.massaiBack?massaiBack():'exit')", v -> { if (v == null || v.contains("exit")) finishAndRemoveTask(); });
            }
        });
    }

    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); takeIntent(intent, true); }

    @Override public void onPause() { super.onPause(); if (playing && wv != null) { wv.onResume(); wv.resumeTimers(); } }
    @Override public void onStop() { super.onStop(); if (playing && wv != null) { wv.onResume(); wv.resumeTimers(); } }
    @Override public void onResume() { super.onResume(); if (wv != null) { wv.onResume(); wv.resumeTimers(); } }
    @Override public void onDestroy() { stopService(new Intent(this, MediaService.class)); super.onDestroy(); }
}
