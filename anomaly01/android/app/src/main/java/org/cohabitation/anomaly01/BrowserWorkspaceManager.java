package org.cohabitation.anomaly01;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Manages multiple independent browser workspaces for different platforms.
 *
 * Each workspace is a separate WebView with its own:
 * - Cookie jar (session persistence)
 * - Navigation history
 * - Page state
 * - Authentication
 *
 * Workspaces persist across show/hide cycles and can be restored after
 * the app restarts (cookies survive in WebView's internal database).
 *
 * Key design:
 * - Only ONE workspace is visible at a time (overlaid on Anomaly's interface)
 * - Hidden workspaces keep their WebView alive (1x1 INVISIBLE in the hierarchy)
 * - Navigation and JS evaluation work on hidden workspaces
 * - Each workspace is identified by name ("chatgpt", "claude", "commons", etc.)
 * - Maximum 4 concurrent workspaces (memory limit)
 */
public class BrowserWorkspaceManager {

    private static final String TAG = "BrowserWorkspaces";
    private static final int MAX_WORKSPACES = 4;

    private final Activity activity;
    private final Handler mainHandler;
    private final boolean debuggable;
    private final Map<String, Workspace> workspaces = new LinkedHashMap<>();
    private String activeWorkspace = null; // currently visible workspace

    public BrowserWorkspaceManager(Activity activity, boolean debuggable) {
        this.activity = activity;
        this.mainHandler = new Handler(Looper.getMainLooper());
        this.debuggable = debuggable;
    }

    /**
     * Get or create a named workspace. Each platform gets its own persistent session.
     */
    public synchronized Workspace getOrCreate(String name) {
        Workspace ws = workspaces.get(name);
        if (ws != null) return ws;

        // Enforce limit — evict oldest if full
        if (workspaces.size() >= MAX_WORKSPACES) {
            String oldest = workspaces.keySet().iterator().next();
            if (!oldest.equals(activeWorkspace)) {
                destroy(oldest);
            }
        }

        ws = new Workspace(name);
        workspaces.put(name, ws);
        Log.d(TAG, "Created workspace: " + name + " (total: " + workspaces.size() + ")");
        return ws;
    }

    /**
     * Show a workspace as a visible panel. Hides any previously visible workspace.
     */
    public void show(String name) {
        mainHandler.post(() -> {
            // Hide current
            if (activeWorkspace != null && workspaces.containsKey(activeWorkspace)) {
                workspaces.get(activeWorkspace).setVisible(false);
            }
            // Show requested
            Workspace ws = workspaces.get(name);
            if (ws != null) {
                ws.setVisible(true);
                activeWorkspace = name;
            }
        });
    }

    /**
     * Hide the currently visible workspace (return to Anomaly's interface).
     */
    public void hideActive() {
        mainHandler.post(() -> {
            if (activeWorkspace != null && workspaces.containsKey(activeWorkspace)) {
                workspaces.get(activeWorkspace).setVisible(false);
                activeWorkspace = null;
            }
        });
    }

    /**
     * Navigate a workspace to a URL (works whether visible or hidden).
     */
    public String navigate(String name, String url) {
        Workspace ws = getOrCreate(name);
        return ws.navigate(url);
    }

    /**
     * Evaluate JavaScript in a workspace (no navigation).
     */
    public String eval(String name, String js) {
        Workspace ws = workspaces.get(name);
        if (ws == null) return "null";
        return ws.eval(js);
    }

    /**
     * Execute a multi-step plan in a workspace.
     */
    public String executePlan(String name, String stepsJson) {
        Workspace ws = getOrCreate(name);
        return ws.executePlan(stepsJson);
    }

    /**
     * Get the current URL and title of a workspace.
     */
    public String getInfo(String name) {
        Workspace ws = workspaces.get(name);
        if (ws == null) return "{\"error\":\"workspace not found\"}";
        return ws.getInfo();
    }

    /**
     * List all workspaces with their current state.
     */
    public String listWorkspaces() {
        try {
            JSONArray list = new JSONArray();
            for (Map.Entry<String, Workspace> entry : workspaces.entrySet()) {
                JSONObject info = new JSONObject();
                info.put("name", entry.getKey());
                info.put("active", entry.getKey().equals(activeWorkspace));
                info.put("ready", entry.getValue().isReady());
                // Get URL without blocking
                info.put("url", entry.getValue().getCurrentUrl());
                list.put(info);
            }
            return list.toString();
        } catch (Exception e) {
            return "[]";
        }
    }

    /**
     * Destroy a specific workspace, freeing its WebView.
     */
    public void destroy(String name) {
        mainHandler.post(() -> {
            Workspace ws = workspaces.remove(name);
            if (ws != null) {
                ws.destroy();
                if (name.equals(activeWorkspace)) activeWorkspace = null;
                Log.d(TAG, "Destroyed workspace: " + name);
            }
        });
    }

    /**
     * Destroy all workspaces.
     */
    public void destroyAll() {
        mainHandler.post(() -> {
            for (Workspace ws : workspaces.values()) ws.destroy();
            workspaces.clear();
            activeWorkspace = null;
        });
    }

    // ── Individual Workspace ─────────────────────────────────────

    public class Workspace {
        final String name;
        private WebView webView;
        private boolean ready = false;
        private boolean visible = false;
        private String lastError = null;
        private int lastHttpStatus = 0;
        private boolean pageLoading = false;
        private String currentUrl = "about:blank";

        Workspace(String name) {
            this.name = name;
            mainHandler.post(this::initialize);
        }

        private void initialize() {
            if (debuggable) {
                WebView.setWebContentsDebuggingEnabled(true);
            }

            webView = new WebView(activity);
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setLoadWithOverviewMode(true);
            settings.setUseWideViewPort(true);
            settings.setBuiltInZoomControls(true);
            settings.setDisplayZoomControls(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);

            // Cookies persist for this workspace's sessions
            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);

            webView.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    String url = request.getUrl().toString();
                    // Handle intent:// URLs (OAuth flows)
                    if (url.startsWith("intent://")) {
                        try {
                            android.content.Intent intent = android.content.Intent.parseUri(
                                    url, android.content.Intent.URI_INTENT_SCHEME);
                            String fallback = intent.getStringExtra("browser_fallback_url");
                            if (fallback != null && !fallback.isEmpty()) {
                                view.loadUrl(fallback);
                                return true;
                            }
                            String scheme = intent.getScheme();
                            android.net.Uri data = intent.getData();
                            if (scheme != null && data != null) {
                                view.loadUrl(data.buildUpon().scheme(scheme).build().toString());
                                return true;
                            }
                        } catch (Exception e) {
                            Log.d(TAG, name + " intent:// parse failed");
                        }
                        return true;
                    }
                    if (url.startsWith("https://") || url.startsWith("http://")) return false;
                    return true; // block non-http schemes
                }

                @Override
                public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                    pageLoading = true;
                    lastError = null;
                    lastHttpStatus = 0;
                    currentUrl = url;
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    pageLoading = false;
                    currentUrl = url;
                }

                @Override
                public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse resp) {
                    if (req.isForMainFrame()) lastHttpStatus = resp.getStatusCode();
                }

                @Override
                public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                    if (req.isForMainFrame()) lastError = error.getDescription().toString();
                }
            });

            // Add to layout hierarchy (INVISIBLE, 1x1) for network access
            webView.setVisibility(View.INVISIBLE);
            webView.setLayoutParams(new FrameLayout.LayoutParams(1, 1));
            ViewGroup root = activity.findViewById(android.R.id.content);
            root.addView(webView);

            // Prime the network stack
            webView.loadUrl("about:blank");

            // Warm up the JS engine: briefly resize to full size so Android
            // allocates a real rendering surface. Without this, evaluateJavascript
            // callbacks never fire on INVISIBLE 1x1 WebViews (Android throttles them).
            // The workspace stays behind the main content — not visible to the user.
            webView.setLayoutParams(new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            webView.postDelayed(() -> {
                // After layout pass completes, shrink back to 1x1 INVISIBLE
                if (!visible) {
                    webView.setLayoutParams(new FrameLayout.LayoutParams(1, 1));
                }
            }, 200);

            ready = true;
            Log.d(TAG, name + " initialized (with layout warmup)");
        }

        void setVisible(boolean show) {
            if (webView == null) return;
            if (show) {
                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT);
                params.topMargin = 100;
                params.bottomMargin = 100;
                webView.setLayoutParams(params);
                webView.setVisibility(View.VISIBLE);
                webView.bringToFront();
                visible = true;
            } else {
                webView.setVisibility(View.INVISIBLE);
                webView.setLayoutParams(new FrameLayout.LayoutParams(1, 1));
                visible = false;
            }
        }

        /** Wait for the WebView to be initialized (max 5s). */
        private void awaitReady() {
            for (int i = 0; i < 50 && !ready; i++) {
                try { Thread.sleep(100); } catch (InterruptedException e) { break; }
            }
        }

        String navigate(String url) {
            awaitReady();
            if (!ready || webView == null) return "{\"error\":\"not initialized\"}";
            CompletableFuture<String> result = new CompletableFuture<>();
            final String targetUrl = url;
            mainHandler.post(() -> {
                pageLoading = true;
                lastError = null;
                lastHttpStatus = 0;
                webView.loadUrl(targetUrl);
                // Poll until we see a URL change OR page finished loading
                webView.postDelayed(new Runnable() {
                    int checks = 0;
                    @Override
                    public void run() {
                        checks++;
                        // Wait until: (a) pageLoading is false AND url changed from about:blank,
                        // OR (b) max checks reached
                        boolean urlChanged = !currentUrl.equals("about:blank");
                        if ((!pageLoading && urlChanged) || checks > 30) {
                            try {
                                webView.evaluateJavascript(
                                    "JSON.stringify({title:document.title,url:window.location.href," +
                                    "bodyLen:(document.body?document.body.innerText.length:0)," +
                                    "ready:document.readyState})",
                                    value -> {
                                        String v = value;
                                        if (v != null && v.startsWith("\"")) {
                                            v = v.substring(1, v.length() - 1)
                                                .replace("\\\"", "\"").replace("\\\\", "\\");
                                        }
                                        try {
                                            JSONObject info = new JSONObject(v);
                                            info.put("httpStatus", lastHttpStatus);
                                            info.put("workspace", name);
                                            if (lastError != null) info.put("error", lastError);
                                            result.complete(info.toString());
                                        } catch (Exception e) {
                                            result.complete("{\"error\":\"parse\",\"workspace\":\"" + name + "\"}");
                                        }
                                    });
                            } catch (Exception e) {
                                result.complete("{\"error\":\"" + e.getMessage() + "\"}");
                            }
                        } else {
                            webView.postDelayed(this, 500);
                        }
                    }
                }, 500);
            });
            try {
                return result.get(20, TimeUnit.SECONDS);
            } catch (Exception e) {
                return "{\"error\":\"timeout\",\"workspace\":\"" + name + "\"}";
            }
        }

        String eval(String js) {
            // Don't block with awaitReady() — eval is called from the bridge thread
            // and blocking would deadlock the WebMessage response handler.
            // If the WebView isn't ready yet, return null immediately.
            if (!ready || webView == null) return "null";
            CompletableFuture<String> future = new CompletableFuture<>();
            mainHandler.post(() ->
                webView.evaluateJavascript(js, value -> {
                    if (value != null && value.startsWith("\"") && value.endsWith("\"")) {
                        value = value.substring(1, value.length() - 1)
                                .replace("\\\"", "\"").replace("\\n", "\n");
                    }
                    future.complete(value);
                }));
            try {
                return future.get(10, TimeUnit.SECONDS);
            } catch (Exception e) {
                return "null";
            }
        }

        String executePlan(String stepsJson) {
            if (!ready || webView == null) {
                return "{\"error\":\"not initialized\",\"status\":\"failed\",\"workspace\":\"" + name + "\"}";
            }
            // Delegate to the same plan executor logic
            // For now, execute steps sequentially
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
                            case "eval":
                                String js = params.optString("js", "");
                                if (!js.isEmpty()) {
                                    String evalVal = eval(js);
                                    // Try to parse as JSON for structured results
                                    try {
                                        result.put("value", new JSONObject(evalVal));
                                    } catch (Exception ej) {
                                        result.put("value", evalVal);
                                    }
                                } else {
                                    result.put("error", "js required");
                                }
                                break;
                            case "wait":
                                Thread.sleep(Math.min(params.optInt("ms", 1000), 10000));
                                result.put("waited", params.optInt("ms", 1000));
                                break;
                            case "click":
                                String clickJs;
                                String selector = params.optString("selector", "");
                                String text = params.optString("text", "");
                                // Always return JSON from click handlers for reliable parsing
                                if (!selector.isEmpty()) {
                                    clickJs = "(function(){var el=document.querySelector('" +
                                        selector.replace("'", "\\'") +
                                        "');if(el){el.click();return JSON.stringify({clicked:true});}return JSON.stringify({error:'not found'});})()";
                                } else if (!text.isEmpty()) {
                                    clickJs = "(function(){var els=document.querySelectorAll('a,button,[role=button]');" +
                                        "for(var i=0;i<els.length;i++){if(els[i].textContent.toLowerCase().includes('" +
                                        text.toLowerCase().replace("'", "\\'") + "')){els[i].click();return JSON.stringify({clicked:true});}}" +
                                        "return JSON.stringify({error:'not found'});})()";
                                } else {
                                    result.put("error", "selector or text required");
                                    break;
                                }
                                String clickResult = eval(clickJs);
                                try {
                                    JSONObject clickData = new JSONObject(clickResult);
                                    if (clickData.has("error")) {
                                        result.put("error", clickData.getString("error"));
                                    } else {
                                        result.put("clicked", true);
                                        Thread.sleep(500);
                                    }
                                } catch (Exception ce) {
                                    // Fallback: treat as plain string
                                    if (clickResult != null && clickResult.contains("not found")) {
                                        result.put("error", "Element not found");
                                    } else {
                                        result.put("clicked", true);
                                        Thread.sleep(500);
                                    }
                                }
                                break;
                            default:
                                result.put("error", "Unknown step: " + type);
                        }
                    } catch (Exception e) {
                        result.put("error", e.getMessage() != null ? e.getMessage() : "error");
                    }

                    result.put("ms", System.currentTimeMillis() - stepStart);
                    if (result.has("error")) failed++;
                    else completed++;
                    results.put(result);
                    if (result.has("error") && !step.optBoolean("continueOnError", false)) break;
                }

                JSONObject response = new JSONObject();
                response.put("results", results);
                response.put("receipt", new JSONObject()
                    .put("stepsTotal", steps.length())
                    .put("stepsCompleted", completed)
                    .put("stepsFailed", failed)
                    .put("totalMs", System.currentTimeMillis() - startTime)
                    .put("workspace", name));
                response.put("status", failed == 0 && completed > 0 ? "completed" : "failed");
                response.put("workspace", name);
                return response.toString();
            } catch (Exception e) {
                return "{\"error\":\"plan error\",\"status\":\"failed\",\"workspace\":\"" + name + "\"}";
            }
        }

        String getInfo() {
            if (!ready || webView == null) return "{\"error\":\"not initialized\"}";
            String evalResult = eval("JSON.stringify({url:location.href,title:document.title,ready:document.readyState})");
            try {
                JSONObject info = new JSONObject(evalResult);
                info.put("workspace", name);
                info.put("visible", visible);
                return info.toString();
            } catch (Exception e) {
                return "{\"workspace\":\"" + name + "\",\"url\":\"" + currentUrl + "\"}";
            }
        }

        String getCurrentUrl() { return currentUrl; }
        boolean isReady() { return ready; }
        boolean isVisible() { return visible; }

        void destroy() {
            if (webView != null) {
                mainHandler.post(() -> {
                    webView.setVisibility(View.GONE);
                    ViewGroup parent = (ViewGroup) webView.getParent();
                    if (parent != null) parent.removeView(webView);
                    webView.stopLoading();
                    webView.destroy();
                    webView = null;
                    ready = false;
                });
            }
        }
    }
}
