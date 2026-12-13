package app.rooted.android;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The whole app: one screen with a web view showing the Rooted app that ships inside the APK
 * (assets/site, built from offline/ by scripts/build-android.mjs).
 *
 * Nothing is loaded from the internet. The app has no INTERNET permission, and every request
 * the page makes is answered from the APK's own files or refused. Pages are served at
 * https://appassets.androidplatform.net, a name reserved for exactly this use, so the page
 * gets a normal secure origin for its on-device storage (IndexedDB).
 *
 * The page gets one addition beyond a normal web page: window.RootedAndroid.saveFile, which
 * asks the person where to save a backup file. It is only honoured while the app's own page
 * is showing.
 */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;
    private static final String HOST = "appassets.androidplatform.net";
    private static final Uri HOME = Uri.parse("https://" + HOST + "/home");
    /** A backup larger than this is refused (the restore side has the same limit). */
    private static final int MAX_SAVE_CHARS = 50 * 1024 * 1024;

    private static final Map<String, String> MIME_TYPES = new HashMap<>();
    static {
        MIME_TYPES.put("html", "text/html");
        MIME_TYPES.put("js", "text/javascript");
        MIME_TYPES.put("mjs", "text/javascript");
        MIME_TYPES.put("css", "text/css");
        MIME_TYPES.put("json", "application/json");
        MIME_TYPES.put("webmanifest", "application/manifest+json");
        MIME_TYPES.put("svg", "image/svg+xml");
        MIME_TYPES.put("png", "image/png");
        MIME_TYPES.put("jpg", "image/jpeg");
        MIME_TYPES.put("jpeg", "image/jpeg");
        MIME_TYPES.put("webp", "image/webp");
        MIME_TYPES.put("ico", "image/x-icon");
        MIME_TYPES.put("woff2", "font/woff2");
        MIME_TYPES.put("woff", "font/woff");
        MIME_TYPES.put("txt", "text/plain");
    }

    private WebView webView;
    private ProgressBar progress;
    private ValueCallback<Uri[]> fileCallback;
    /** Text waiting to be written once the person has picked where to save it. */
    private String pendingSave;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Lets developers inspect pages from a computer, in debug builds only.
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.cream));

        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.cream));
        root.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        progress.setIndeterminateTintList(ColorStateList.valueOf(getColor(R.color.forest)));
        root.addView(progress, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, dp(4), Gravity.TOP));

        setContentView(root);
        fitBetweenSystemBars(root);
        configure(webView);

        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(HOME.toString());
        }
    }

    private void configure(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        // Follow the phone's text size setting, as a browser would.
        settings.setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));
        settings.setUserAgentString(settings.getUserAgentString() + " RootedAndroid/" + BuildConfig.VERSION_NAME);

        view.setWebViewClient(new AppClient());
        view.setWebChromeClient(new ChromeClient());
        view.addJavascriptInterface(new Bridge(), "RootedAndroid");
        view.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) -> openOutside(Uri.parse(url)));
    }

    private static boolean isApp(Uri uri) {
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) && HOST.equalsIgnoreCase(uri.getHost()) && uri.getPort() == -1;
    }

    /** Hands an address the app does not show itself to the phone (browser, mail, phone). */
    private void openOutside(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !scheme.equals("http") && !scheme.equals("mailto") && !scheme.equals("tel")) return;
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    /** Answers a request from the APK's files. Paths without a file extension get the app page. */
    private WebResourceResponse serve(Uri uri) {
        String path = uri.getPath();
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        for (String segment : path.split("/")) {
            if (segment.equals("..") || segment.equals(".")) return refuse(400);
        }
        String last = path.substring(path.lastIndexOf('/') + 1);
        int dot = last.lastIndexOf('.');
        if (dot < 0) {
            path = "/index.html";
            dot = "index.html".lastIndexOf('.');
            last = "index.html";
        }
        String extension = last.substring(dot + 1).toLowerCase(Locale.ROOT);
        String mime = MIME_TYPES.get(extension);
        if (mime == null) mime = "application/octet-stream";
        try {
            InputStream stream = getAssets().open("site" + path);
            Map<String, String> headers = new HashMap<>();
            // Built files have content hashes in their names; the app page itself must always be current.
            headers.put("Cache-Control", path.startsWith("/assets/") ? "max-age=31536000, immutable" : "no-cache");
            headers.put("X-Content-Type-Options", "nosniff");
            boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("+xml");
            return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", headers, stream);
        } catch (FileNotFoundException e) {
            return refuse(404);
        } catch (IOException e) {
            return refuse(500);
        }
    }

    private static WebResourceResponse refuse(int status) {
        String reason = status == 404 ? "Not Found" : status == 400 ? "Bad Request" : status == 403 ? "Forbidden" : "Error";
        return new WebResourceResponse("text/plain", "utf-8", status, reason, new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private final class AppClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            // Nothing ever goes to the network: the app's own files, or nothing.
            return isApp(request.getUrl()) ? serve(request.getUrl()) : refuse(403);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (!request.isForMainFrame() || isApp(request.getUrl())) return false;
            openOutside(request.getUrl());
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            progress.setVisibility(View.VISIBLE);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            progress.setVisibility(View.GONE);
        }
    }

    /** What the page may ask of the phone. Called on a background thread. */
    private final class Bridge {
        @JavascriptInterface
        public void saveFile(String name, String mimeType, String content) {
            if (content == null || content.length() > MAX_SAVE_CHARS) return;
            String safeName = name == null ? "" : name.replaceAll("[^A-Za-z0-9._ -]", "").trim();
            String finalName = safeName.isEmpty() ? "rooted-backup.json" : safeName;
            String type = mimeType != null && mimeType.matches("[a-z]+/[a-z0-9.+-]+") ? mimeType : "application/octet-stream";
            runOnUiThread(() -> {
                if (!isApp(Uri.parse(String.valueOf(webView.getUrl())))) return;
                pendingSave = content;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(type);
                intent.putExtra(Intent.EXTRA_TITLE, finalName);
                try {
                    startActivityForResult(intent, SAVE_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingSave = null;
                    Toast.makeText(MainActivity.this, R.string.no_app_for_save, Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    private final class ChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                Toast.makeText(MainActivity.this, R.string.no_app_for_file, Toast.LENGTH_SHORT).show();
                return false;
            }
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
            return;
        }
        if (requestCode == SAVE_FILE) {
            String content = pendingSave;
            pendingSave = null;
            Uri target = data == null ? null : data.getData();
            if (resultCode != RESULT_OK || target == null || content == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                if (out == null) throw new IOException("No output stream");
                out.write(content.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, R.string.saved, Toast.LENGTH_SHORT).show();
            } catch (IOException | SecurityException e) {
                Toast.makeText(this, R.string.save_failed, Toast.LENGTH_LONG).show();
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /** Back goes to the previous page; on the first page it leaves the app as usual. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    /**
     * Android 15 draws apps under the status and navigation bars. Keep the page between
     * them, and above the keyboard while one is open.
     */
    private void fitBetweenSystemBars(View root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return; // older versions do this themselves
        getWindow().setDecorFitsSystemWindows(false);
        WindowInsetsController controller = getWindow().getInsetsController();
        if (controller != null) {
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            controller.setSystemBarsAppearance(light, light);
        }
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
            return WindowInsets.CONSUMED;
        });
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }
}
