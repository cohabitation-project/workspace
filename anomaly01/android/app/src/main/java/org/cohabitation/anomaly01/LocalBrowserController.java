package org.cohabitation.anomaly01;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Local browser controller — an Anomaly-owned browser workspace.
 *
 * Uses Android WebView with genuine browser settings. No user-agent
 * disguise. Cookies persist for authenticated sessions. Can be shown
 * as a visible panel inside Anomaly or hidden for background operation.
 *
 * Security: the browser WebView has no bridge interface exposed to
 * loaded pages. Results are extracted via evaluateJavascript from
 * the native side only. Isolated from the launcher's trusted origin.
 */
public class LocalBrowserController {

    private final Activity activity;
    private final Handler mainHandler;
    private WebView browserView;
    private boolean ready = false;
    private String lastError = null;
    private int lastHttpStatus = 0;
    private boolean pageLoading = false;

    public LocalBrowserController(Activity activity) {
        this.activity = activity;
        this.mainHandler = new Handler(Looper.getMainLooper());
    }

    /** Create the browser WebView on the main thread. */
    public void initialize() {
        mainHandler.post(() -> {
            browserView = new WebView(activity);
            WebSettings settings = browserView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setLoadWithOverviewMode(true);
            settings.setUseWideViewPort(true);
            settings.setBuiltInZoomControls(true);
            settings.setDisplayZoomControls(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

            // Genuine user agent — do not disguise
            // WebView will send its standard UA which includes the "wv" marker
            // Sites can detect this; that's their right

            // Allow file and content access OFF (defense in depth)
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);

            // Enable cookies for persistent sessions
            android.webkit.CookieManager cookieManager = android.webkit.CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(browserView, true);

            browserView.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                    pageLoading = true;
                    lastError = null;
                    lastHttpStatus = 0;
                    android.util.Log.d("LocalBrowser", "loading: " + url);
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    pageLoading = false;
                    android.util.Log.d("LocalBrowser", "finished: " + url);
                }

                @Override
                public void onReceivedHttpError(WebView view, WebResourceRequest req,
                                                 WebResourceResponse resp) {
                    if (req.isForMainFrame()) {
                        lastHttpStatus = resp.getStatusCode();
                        android.util.Log.d("LocalBrowser", "HTTP " + resp.getStatusCode() + ": " + req.getUrl());
                    }
                }

                @Override
                public void onReceivedError(WebView view, WebResourceRequest req,
                                            WebResourceError error) {
                    if (req.isForMainFrame()) {
                        lastError = error.getDescription().toString();
                        android.util.Log.d("LocalBrowser", "error: " + lastError);
                    }
                }
            });

            // Add to layout but invisible — WebView needs to be in the view
            // hierarchy for full network access on some Android versions
            browserView.setVisibility(View.INVISIBLE);
            browserView.setLayoutParams(new FrameLayout.LayoutParams(1, 1));
            ViewGroup root = activity.findViewById(android.R.id.content);
            root.addView(browserView);

            ready = true;
            android.util.Log.d("LocalBrowser", "initialized (genuine UA, attached to layout)");
        });
    }

    /**
     * Show the browser as a visible panel inside the activity.
     * This lets the user see and interact with the page directly —
     * for authentication, inspection, or manual navigation.
     */
    public void show() {
        mainHandler.post(() -> {
            if (browserView == null) return;
            ViewGroup parent = (ViewGroup) browserView.getParent();
            if (parent != null) parent.removeView(browserView);

            // Add as an overlay covering most of the screen
            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT);
            params.topMargin = 100; // leave room for status bar
            params.bottomMargin = 100; // leave room for nav

            ViewGroup root = activity.findViewById(android.R.id.content);
            root.addView(browserView, params);
            browserView.setVisibility(View.VISIBLE);
            android.util.Log.d("LocalBrowser", "shown");
        });
    }

    /** Hide the browser panel. */
    public void hide() {
        mainHandler.post(() -> {
            if (browserView == null) return;
            browserView.setVisibility(View.GONE);
            ViewGroup parent = (ViewGroup) browserView.getParent();
            if (parent != null) parent.removeView(browserView);
            android.util.Log.d("LocalBrowser", "hidden");
        });
    }

    /** Navigate to a URL. Can be called whether visible or hidden. */
    public String navigate(String url) {
        if (!ready || browserView == null) return "{\"error\":\"not initialized\"}";

        CompletableFuture<String> result = new CompletableFuture<>();
        mainHandler.post(() -> {
            browserView.loadUrl(url);
            // Wait for page to actually finish loading
            browserView.postDelayed(new Runnable() {
                int checks = 0;
                @Override
                public void run() {
                    checks++;
                    if (!pageLoading || checks > 30) { // max 15 seconds
                        try {
                            browserView.evaluateJavascript(
                                "JSON.stringify({title: document.title, url: window.location.href, " +
                                "bodyLen: (document.body ? document.body.innerText.length : 0), " +
                                "ready: document.readyState})",
                                value -> {
                                    String v = value;
                                    if (v != null && v.startsWith("\"")) {
                                        v = v.substring(1, v.length() - 1)
                                            .replace("\\\"", "\"")
                                            .replace("\\\\", "\\");
                                    }
                                    try {
                                        JSONObject info = new JSONObject(v);
                                        info.put("httpStatus", lastHttpStatus);
                                        if (lastError != null) info.put("error", lastError);
                                        result.complete(info.toString());
                                    } catch (Exception e) {
                                        result.complete("{\"raw\":\"" +
                                            (v != null ? v.replace("\"", "'").substring(0, Math.min(v.length(), 200)) : "null") +
                                            "\",\"httpStatus\":" + lastHttpStatus + "}");
                                    }
                                });
                        } catch (Exception e) {
                            result.complete("{\"error\":\"" + e.getMessage() + "\"}");
                        }
                    } else {
                        browserView.postDelayed(this, 500);
                    }
                }
            }, 500);
        });

        try {
            return result.get(20, TimeUnit.SECONDS);
        } catch (Exception e) {
            return "{\"error\":\"timeout\",\"httpStatus\":" + lastHttpStatus + "}";
        }
    }

    /** Execute JavaScript and return the result. */
    public String eval(String js) {
        if (!ready || browserView == null) return "null";
        CompletableFuture<String> future = new CompletableFuture<>();
        mainHandler.post(() ->
                browserView.evaluateJavascript(js, value -> {
                    if (value != null && value.startsWith("\"") && value.endsWith("\"")) {
                        value = value.substring(1, value.length() - 1)
                                .replace("\\\"", "\"")
                                .replace("\\n", "\n");
                    }
                    future.complete(value);
                }));
        try {
            return future.get(10, TimeUnit.SECONDS);
        } catch (Exception e) {
            return "null";
        }
    }

    /** Execute a plan of browser steps. Returns JSON result string. */
    public String executePlan(String stepsJson) {
        if (!ready || browserView == null) {
            return "{\"error\":\"Browser not initialized\",\"status\":\"failed\"}";
        }

        try {
            JSONArray steps = new JSONArray(stepsJson);
            JSONArray results = new JSONArray();
            int completed = 0, failed = 0;
            long startTime = System.currentTimeMillis();

            for (int i = 0; i < steps.length(); i++) {
                JSONObject step = steps.getJSONObject(i);
                String type = step.optString("type", "");
                JSONObject params = step.optJSONObject("params");
                if (params == null) params = new JSONObject();

                long stepStart = System.currentTimeMillis();
                JSONObject result = new JSONObject();
                result.put("step", i);
                result.put("type", type);

                try {
                    switch (type) {
                        case "navigate":
                            String navResult = navigate(params.optString("url", ""));
                            result = new JSONObject(navResult);
                            result.put("step", i);
                            result.put("type", "navigate");
                            break;
                        case "read":
                            result = executeRead(params, i);
                            break;
                        case "info":
                            result.put("url", eval("window.location.href"));
                            result.put("title", eval("document.title"));
                            result.put("readyState", eval("document.readyState"));
                            break;
                        case "click":
                            result = executeClick(params, i);
                            break;
                        case "type":
                            result = executeType(params, i);
                            break;
                        case "wait":
                            Thread.sleep(Math.min(params.optInt("ms", 1000), 10000));
                            result.put("waited", params.optInt("ms", 1000));
                            break;
                        default:
                            result.put("error", "Unknown step type: " + type);
                    }
                } catch (Exception e) {
                    result.put("error", e.getMessage() != null ?
                            e.getMessage().replace("\"", "'") : "unknown error");
                }

                result.put("ms", System.currentTimeMillis() - stepStart);

                if (result.has("error")) {
                    failed++;
                } else {
                    completed++;
                }
                results.put(result);
                if (result.has("error") && !step.optBoolean("continueOnError", false)) break;
            }

            JSONObject receipt = new JSONObject();
            receipt.put("stepsTotal", steps.length());
            receipt.put("stepsCompleted", completed);
            receipt.put("stepsFailed", failed);
            receipt.put("totalMs", System.currentTimeMillis() - startTime);
            receipt.put("executor", "local_webview");

            JSONObject response = new JSONObject();
            response.put("results", results);
            response.put("receipt", receipt);
            response.put("status", failed == 0 && completed > 0 ? "completed" : "failed");
            response.put("source", "local_browser");
            return response.toString();

        } catch (Exception e) {
            return "{\"error\":\"" + (e.getMessage() != null ?
                    e.getMessage().replace("\"", "'") : "plan error") +
                    "\",\"status\":\"failed\"}";
        }
    }

    private JSONObject executeRead(JSONObject params, int step) throws Exception {
        String selector = params.optString("selector", "");
        boolean all = params.optBoolean("all", false);
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "read");

        if (!selector.isEmpty()) {
            if (all) {
                String js = "(function(){var els=document.querySelectorAll('" +
                        selector.replace("'", "\\'") +
                        "');var r=[];for(var i=0;i<els.length;i++)r.push(els[i].textContent.trim());return JSON.stringify(r);})()";
                String texts = eval(js);
                result.put("texts", new JSONArray(texts));
            } else {
                String js = "(function(){var el=document.querySelector('" +
                        selector.replace("'", "\\'") +
                        "');return el?el.textContent.trim():null;})()";
                String text = eval(js);
                result.put("text", "null".equals(text) ? null : text);
            }
        } else {
            result.put("title", eval("document.title"));
            result.put("url", eval("window.location.href"));
        }
        return result;
    }

    private JSONObject executeClick(JSONObject params, int step) throws Exception {
        String text = params.optString("text", "");
        String selector = params.optString("selector", "");
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "click");

        String js;
        if (!text.isEmpty()) {
            js = "(function(){var els=document.querySelectorAll('a,button,[role=link],[role=button],[onclick]');" +
                    "for(var i=0;i<els.length;i++){if(els[i].textContent.toLowerCase().includes('" +
                    text.toLowerCase().replace("'", "\\'") + "')){els[i].click();return 'clicked';}}" +
                    "return 'not found';})()";
        } else if (!selector.isEmpty()) {
            js = "(function(){var el=document.querySelector('" + selector.replace("'", "\\'") +
                    "');if(el){el.click();return 'clicked';}return 'not found';})()";
        } else {
            result.put("error", "text or selector required");
            return result;
        }

        String clickResult = eval(js);
        if ("not found".equals(clickResult)) {
            result.put("error", "Element not found: " + (text.isEmpty() ? selector : text));
        } else {
            result.put("clicked", true);
            Thread.sleep(500);
            result.put("url", eval("window.location.href"));
        }
        return result;
    }

    private JSONObject executeType(JSONObject params, int step) throws Exception {
        String selector = params.optString("selector", "");
        String label = params.optString("label", "");
        String text = params.optString("text", "");
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "type");

        String target;
        if (!label.isEmpty()) {
            target = "document.querySelector('[aria-label*=\"" + label.replace("\"", "\\\"") +
                    "\"],textarea[placeholder*=\"" + label.replace("\"", "\\\"") + "\"]')";
        } else if (!selector.isEmpty()) {
            target = "document.querySelector('" + selector.replace("'", "\\'") + "')";
        } else {
            result.put("error", "selector or label required");
            return result;
        }

        String js = "(function(){var el=" + target + ";if(!el)return 'not found';" +
                "el.focus();el.value='" + text.replace("'", "\\'") + "';" +
                "el.dispatchEvent(new Event('input',{bubbles:true}));return 'typed';})()";
        String typeResult = eval(js);
        if ("not found".equals(typeResult)) {
            result.put("error", "Input not found");
        } else {
            result.put("typed", true);
        }
        return result;
    }

    /** Clean up. */
    public void destroy() {
        if (browserView != null) {
            mainHandler.post(() -> {
                hide();
                browserView.stopLoading();
                browserView.destroy();
                browserView = null;
                ready = false;
            });
        }
    }
}
