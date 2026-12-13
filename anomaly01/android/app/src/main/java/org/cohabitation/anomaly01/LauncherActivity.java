package org.cohabitation.anomaly01;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

/**
 * Main launcher activity. Displays the Anomaly01 web UI inside a WebView
 * and exposes device APIs to JavaScript through {@link AnomalyBridge}.
 *
 * Security model (defense in depth):
 * 1. Assets served via WebViewAssetLoader over a single trusted origin.
 * 2. Navigation fail-closed: only the exact trusted origin is allowed.
 * 3. All subresource requests fail-closed: non-asset requests return empty.
 * 4. File and content URI access explicitly disabled.
 * 5. JS bridge only accessible from the trusted origin (WebView enforces
 *    same-origin for @JavascriptInterface when loaded via https://).
 */
public class LauncherActivity extends Activity {

    /** The single trusted origin for all WebView content. */
    static final String TRUSTED_ORIGIN = "https://appassets.androidplatform.net";
    private static final String ASSET_PATH_PREFIX = "/assets/";

    private WebView webView;
    private WebViewAssetLoader assetLoader;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_launcher);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler(ASSET_PATH_PREFIX,
                        new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = findViewById(R.id.webview_launcher);
        configureWebView();

        webView.addJavascriptInterface(new AnomalyBridge(this), "Anomaly");
        webView.loadUrl(TRUSTED_ORIGIN + ASSET_PATH_PREFIX + "index.html");
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        // Explicitly disable all file/content access — defense in depth.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        webView.setWebViewClient(new WebViewClient() {
            /**
             * Fail-closed request interception. Only requests to the trusted
             * origin are served; everything else returns an empty response.
             * This blocks subframes, images, scripts, and any other resource
             * from untrusted origins — even if navigation somehow bypasses
             * shouldOverrideUrlLoading.
             */
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view,
                                                               WebResourceRequest request) {
                Uri uri = request.getUrl();
                String url = uri.toString();

                // Exact origin check: must start with our trusted origin
                if (url.startsWith(TRUSTED_ORIGIN + ASSET_PATH_PREFIX)) {
                    WebResourceResponse assetResponse =
                            assetLoader.shouldInterceptRequest(uri);
                    if (assetResponse != null) {
                        return assetResponse;
                    }
                }

                // Fail closed: block everything else with an empty response.
                // This includes about:blank subresources, data: URIs in
                // subframes, and any other scheme.
                return new WebResourceResponse("text/plain", "UTF-8",
                        new java.io.ByteArrayInputStream(new byte[0]));
            }

            /**
             * Fail-closed navigation. Only the exact trusted origin + asset
             * path is allowed for top-level and subframe navigation.
             */
            @Override
            public boolean shouldOverrideUrlLoading(WebView view,
                                                     WebResourceRequest request) {
                String url = request.getUrl().toString();

                // Allow only our trusted asset URLs
                if (url.startsWith(TRUSTED_ORIGIN + ASSET_PATH_PREFIX)) {
                    return false;
                }

                // Block everything else — including about:blank, data:,
                // javascript:, file://, content://, and external https://
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    Toast.makeText(LauncherActivity.this,
                            "Error loading launcher UI", Toast.LENGTH_SHORT).show();
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                android.util.Log.d("Anomaly01-JS",
                        consoleMessage.message() + " -- line " +
                        consoleMessage.lineNumber() + " of " +
                        consoleMessage.sourceId());
                return true;
            }
        });

        webView.setBackgroundColor(0xFF0A0A0A);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.evaluateJavascript(
                    "if(typeof refreshAll==='function') refreshAll();", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
