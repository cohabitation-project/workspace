package org.cohabitation.anomaly01;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Local browser controller — executes navigation plans in a hidden
 * WebView on the phone itself.
 *
 * Same step types as the XPS Playwright controller: navigate, click,
 * type, read, wait, info. Runs locally, no network round-trip.
 *
 * The hidden WebView is NOT the main launcher UI. It loads external
 * sites for task execution and reports results back to the bridge.
 *
 * Security: the hidden WebView has JS enabled but no bridge interface
 * exposed to loaded pages. Results are extracted via evaluateJavascript
 * from the native side only.
 */
public class LocalBrowserController {

    private final Activity activity;
    private final Handler mainHandler;
    private WebView taskWebView;
    private boolean ready = false;

    public LocalBrowserController(Activity activity) {
        this.activity = activity;
        this.mainHandler = new Handler(Looper.getMainLooper());
    }

    /** Create the hidden WebView on the main thread. */
    public void initialize() {
        mainHandler.post(() -> {
            taskWebView = new WebView(activity);
            WebSettings settings = taskWebView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setUserAgentString("AnomalyOS/0.6 LocalBrowser/1.0");

            // Allow loading external sites (unlike the main launcher WebView)
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);

            taskWebView.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                }
            });

            ready = true;
        });
    }

    /** Execute a plan of browser steps. Returns JSON result string. */
    public String executePlan(String stepsJson) {
        if (!ready || taskWebView == null) {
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
                            result = executeNavigate(params, i);
                            break;
                        case "click":
                            result = executeClick(params, i);
                            break;
                        case "type":
                            result = executeType(params, i);
                            break;
                        case "read":
                            result = executeRead(params, i);
                            break;
                        case "wait":
                            result = executeWait(params, i);
                            break;
                        case "info":
                            result = executeInfo(i);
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
                    results.put(result);
                    if (!step.optBoolean("continueOnError", false)) break;
                } else {
                    completed++;
                    results.put(result);
                }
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

    // ── Step executors ─────────────────────────────────────────────

    private JSONObject executeNavigate(JSONObject params, int step) throws Exception {
        String url = params.optString("url", "");
        if (url.isEmpty()) throw new Exception("url required");

        CompletableFuture<Boolean> loaded = new CompletableFuture<>();
        mainHandler.post(() -> {
            taskWebView.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView view, String loadedUrl) {
                    loaded.complete(true);
                }

                @Override
                public void onReceivedError(WebView view, WebResourceRequest req,
                                            android.webkit.WebResourceError error) {
                    if (req.isForMainFrame()) loaded.complete(false);
                }
            });
            taskWebView.loadUrl(url);
        });

        boolean ok = loaded.get(15, TimeUnit.SECONDS);
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "navigate");
        if (!ok) {
            result.put("error", "Page load failed");
        } else {
            result.put("url", evaluateJs("window.location.href"));
            result.put("title", evaluateJs("document.title"));
        }
        return result;
    }

    private JSONObject executeClick(JSONObject params, int step) throws Exception {
        String text = params.optString("text", "");
        String selector = params.optString("selector", "");

        String js;
        if (!text.isEmpty()) {
            // Click element containing text
            js = "(function() {" +
                    "var els = document.querySelectorAll('a, button, [role=link], [role=button], [onclick]');" +
                    "for (var i = 0; i < els.length; i++) {" +
                    "  if (els[i].textContent.toLowerCase().includes('" +
                    text.toLowerCase().replace("'", "\\'") + "')) {" +
                    "    els[i].click(); return 'clicked';" +
                    "  }" +
                    "}" +
                    "return 'not found';" +
                    "})()";
        } else if (!selector.isEmpty()) {
            js = "(function() {" +
                    "var el = document.querySelector('" + selector.replace("'", "\\'") + "');" +
                    "if (el) { el.click(); return 'clicked'; }" +
                    "return 'not found';" +
                    "})()";
        } else {
            throw new Exception("text or selector required");
        }

        String clickResult = evaluateJs(js);
        // Wait briefly for navigation
        Thread.sleep(500);

        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "click");
        if ("not found".equals(clickResult)) {
            result.put("error", "Element not found: " + (text.isEmpty() ? selector : text));
        } else {
            result.put("clicked", true);
            result.put("url", evaluateJs("window.location.href"));
        }
        return result;
    }

    private JSONObject executeType(JSONObject params, int step) throws Exception {
        String selector = params.optString("selector", "");
        String label = params.optString("label", "");
        String text = params.optString("text", "");

        String targetSelector;
        if (!label.isEmpty()) {
            // Find input by label
            targetSelector = "document.querySelector('input[aria-label*=\"" +
                    label.replace("\"", "\\\"") + "\"], textarea[aria-label*=\"" +
                    label.replace("\"", "\\\"") + "\"], [placeholder*=\"" +
                    label.replace("\"", "\\\"") + "\"]')";
        } else if (!selector.isEmpty()) {
            targetSelector = "document.querySelector('" + selector.replace("'", "\\'") + "')";
        } else {
            throw new Exception("selector or label required");
        }

        String js = "(function() {" +
                "var el = " + targetSelector + ";" +
                "if (!el) return 'not found';" +
                "el.focus();" +
                "el.value = '" + text.replace("'", "\\'") + "';" +
                "el.dispatchEvent(new Event('input', {bubbles:true}));" +
                "return 'typed';" +
                "})()";

        String typeResult = evaluateJs(js);
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "type");
        if ("not found".equals(typeResult)) {
            result.put("error", "Input not found");
        } else {
            result.put("typed", true);
            result.put("length", text.length());
        }
        return result;
    }

    private JSONObject executeRead(JSONObject params, int step) throws Exception {
        String selector = params.optString("selector", "");
        String findText = params.optString("text", "");
        boolean all = params.optBoolean("all", false);

        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "read");

        if (!selector.isEmpty()) {
            if (all) {
                String js = "(function() {" +
                        "var els = document.querySelectorAll('" + selector.replace("'", "\\'") + "');" +
                        "var texts = [];" +
                        "for (var i = 0; i < els.length; i++) texts.push(els[i].textContent.trim());" +
                        "return JSON.stringify(texts);" +
                        "})()";
                String texts = evaluateJs(js);
                result.put("texts", new JSONArray(texts));
                result.put("count", new JSONArray(texts).length());
            } else {
                String js = "(function() {" +
                        "var el = document.querySelector('" + selector.replace("'", "\\'") + "');" +
                        "return el ? el.textContent.trim() : null;" +
                        "})()";
                String text = evaluateJs(js);
                result.put("text", "null".equals(text) ? null : text);
            }
        } else if (!findText.isEmpty()) {
            String js = "document.body.textContent.toLowerCase().includes('" +
                    findText.toLowerCase().replace("'", "\\'") + "')";
            String found = evaluateJs(js);
            result.put("found", "true".equals(found));
            result.put("search", findText);
        } else {
            result.put("title", evaluateJs("document.title"));
            result.put("url", evaluateJs("window.location.href"));
        }
        return result;
    }

    private JSONObject executeWait(JSONObject params, int step) throws Exception {
        int ms = params.optInt("ms", 0);
        if (ms > 0) {
            Thread.sleep(Math.min(ms, 10000));
        }
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "wait");
        result.put("waited", ms);
        return result;
    }

    private JSONObject executeInfo(int step) throws Exception {
        JSONObject result = new JSONObject();
        result.put("step", step);
        result.put("type", "info");
        result.put("url", evaluateJs("window.location.href"));
        result.put("title", evaluateJs("document.title"));
        return result;
    }

    // ── JS evaluation helper ───────────────────────────────────────

    private String evaluateJs(String js) throws Exception {
        CompletableFuture<String> future = new CompletableFuture<>();
        mainHandler.post(() ->
                taskWebView.evaluateJavascript(js, value -> {
                    // evaluateJavascript returns JSON-encoded strings
                    if (value != null && value.startsWith("\"") && value.endsWith("\"")) {
                        value = value.substring(1, value.length() - 1)
                                .replace("\\\"", "\"")
                                .replace("\\n", "\n");
                    }
                    future.complete(value);
                }));
        return future.get(10, TimeUnit.SECONDS);
    }

    /** Clean up the task WebView. */
    public void destroy() {
        if (taskWebView != null) {
            mainHandler.post(() -> {
                taskWebView.stopLoading();
                taskWebView.destroy();
                taskWebView = null;
                ready = false;
            });
        }
    }
}
