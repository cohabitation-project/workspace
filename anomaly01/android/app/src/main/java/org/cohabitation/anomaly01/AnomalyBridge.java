package org.cohabitation.anomaly01;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * JavaScript bridge exposed to the WebView as {@code window.Anomaly}.
 * Each public method annotated with {@link JavascriptInterface} is callable
 * from the web UI.
 *
 * SECURITY: @JavascriptInterface methods must validate all inputs since they
 * are callable from any JS running in the WebView. The bridge is only
 * accessible from our own bundled assets because LauncherActivity blocks
 * navigation to external URLs, but defense in depth matters — never trust
 * JS input blindly.
 *
 * IMPORTANT: Methods called from JS run on a background WebView thread,
 * not the UI thread. Any UI work must be posted to the main thread.
 */
public class AnomalyBridge {

    private static final String PREFS_NAME = "anomaly01_prefs";
    private static final String AMBASSADOR_LOCAL_URL = "http://127.0.0.1:8081/local/ask";
    private static final String AMBASSADOR_HEALTH_URL = "http://127.0.0.1:8081/local/health";
    private static final int AMBASSADOR_TIMEOUT_MS = 30000;

    private final Context context;
    private final Activity activity;
    private final DeviceMonitor deviceMonitor;
    private final AppListProvider appListProvider;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final CredentialManager credentialManager;
    private final org.cohabitation.anomaly01.data.FamiliarityDatabase familiarityDb;
    private final LocalBrowserController localBrowser;
    private final BrowserWorkspaceManager workspaces;
    private volatile Future<?> currentRequest = null;

    /** Marker so JS can detect the native bridge vs. the simulation fallback. */
    @JavascriptInterface
    public boolean get_isNative() {
        return true;
    }

    public AnomalyBridge(Activity activity) {
        this.activity = activity;
        this.context = activity.getApplicationContext();
        this.deviceMonitor = new DeviceMonitor(this.context);
        this.appListProvider = new AppListProvider(this.context);
        this.credentialManager = new CredentialManager(this.context);
        this.familiarityDb = org.cohabitation.anomaly01.data.FamiliarityDatabase.getInstance(this.context);
        boolean isDebug = (activity.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        this.localBrowser = new LocalBrowserController(activity, isDebug);
        this.localBrowser.initialize();
        this.workspaces = new BrowserWorkspaceManager(activity, isDebug);
    }

    // ── WebMessage Channel Handler ──────────────────────────────────

    /**
     * Handles a JSON message from the origin-restricted WebMessage channel.
     * Protocol: {"id":"...", "method":"...", "args":{...}}
     * Response: {"id":"...", "result":"..."} or {"id":"...", "error":"..."}
     *
     * This is the primary bridge interface when WebMessage is supported.
     * The @JavascriptInterface methods below are kept as a fallback for
     * devices where CREATE_WEB_MESSAGE_CHANNEL is not available.
     */
    public String handleMessage(String json) {
        try {
            JSONObject msg = new JSONObject(json);
            String id = msg.optString("id", "0");
            String method = msg.optString("method", "");
            JSONObject args = msg.optJSONObject("args");
            if (args == null) args = new JSONObject();

            String result;
            switch (method) {
                case "getDeviceStats":     result = getDeviceStats(); break;
                case "getInstalledApps":   result = getInstalledApps(); break;
                case "getStorageBreakdown":result = getStorageBreakdown(); break;
                case "getAmbassadorStatus":result = getAmbassadorStatus(); break;
                case "getAmbassadorLocalHealth": result = getAmbassadorLocalHealth(); break;
                case "getNetworkType":     result = "\"" + getNetworkType() + "\""; break;
                case "loadPreferences":    result = loadPreferences(); break;
                case "get_isNative":       result = "true"; break;
                case "sendToAmbassador":
                    result = sendToAmbassador(args.optString("message", ""));
                    break;
                case "cancelAmbassadorRequest":
                    cancelAmbassadorRequest();
                    result = "true";
                    break;
                case "isPaired":
                    result = String.valueOf(isPaired());
                    break;
                case "unpairAmbassador":
                    result = String.valueOf(unpairAmbassador());
                    break;
                case "autoPair":
                    result = autoPair();
                    break;
                case "showPairingDialog":
                    if (activity instanceof LauncherActivity) {
                        ((LauncherActivity) activity).showPairingDialog();
                    }
                    result = "true";
                    break;
                case "savePreferences":
                    savePreferences(args.optString("prefs", "{}"));
                    result = "true";
                    break;
                case "launchApp":
                    result = launchApp(args.optString("packageName", ""));
                    break;
                case "openUrl":
                    openUrl(args.optString("url", ""));
                    result = "true";
                    break;
                case "openCamera":
                    openCamera();
                    result = "true";
                    break;
                case "getCameraDestinations":
                    result = getCameraDestinations();
                    break;
                case "getDetailedAppList":
                    result = getDetailedAppList();
                    break;
                case "openAppSettings":
                    openAppSettings(args.optString("packageName", ""));
                    result = "true";
                    break;
                case "startVoiceInput":
                    startVoiceInput();
                    result = "true";
                    break;
                case "dispatchCommand":
                    // Internal command dispatch via origin-restricted bridge
                    // (not reachable from external intents)
                    if (activity instanceof LauncherActivity) {
                        ((LauncherActivity) activity).dispatchInternalCommand(
                                args.optString("command", ""));
                    }
                    result = "true";
                    break;
                case "startVoiceSession":
                    // SpeechRecognizer MUST be created on the main thread
                    activity.runOnUiThread(() -> ((LauncherActivity) activity).startVoiceSession());
                    result = "true";
                    break;
                case "stopVoiceSession":
                    activity.runOnUiThread(() -> ((LauncherActivity) activity).stopVoiceSession());
                    result = "true";
                    break;
                case "speak":
                    final String speakText = args.optString("text", "");
                    activity.runOnUiThread(() ->
                            ((LauncherActivity) activity).speak(speakText));
                    result = "true";
                    break;
                case "resolveContact":
                    result = resolveContact(args.optString("name", ""));
                    break;
                case "sendSmsDirect":
                    result = sendSmsDirect(
                            args.optString("phoneNumber", ""),
                            args.optString("body", ""),
                            args.optString("messageId", ""));
                    break;
                case "setDirectSmsEnabled":
                    result = setDirectSmsEnabled(args.optBoolean("enabled", false));
                    break;
                case "getDirectSmsStatus":
                    result = getDirectSmsStatus();
                    break;
                case "getSmsStatus":
                    result = getSmsStatus(args.optString("messageId", ""));
                    break;
                case "clearSentIds":
                    result = clearSentIds();
                    break;
                case "composeSms":
                    result = composeSms(
                            args.optString("phoneNumber", ""),
                            args.optString("text", ""));
                    break;
                case "configureInterpreter":
                    result = configureInterpreter(
                            args.optString("url", ""),
                            args.optString("token", ""));
                    break;
                case "getInterpreterConfig":
                    result = getInterpreterConfig();
                    break;
                case "requestNodePairing":
                    result = requestNodePairing(args.optString("host", ""));
                    break;
                case "exchangePairingCode":
                    result = exchangePairingCode(
                            args.optString("host", ""),
                            args.optString("code", ""));
                    break;
                case "remoteClassify":
                    result = remoteClassify(
                            args.optString("userInput", ""),
                            args.optString("stateJson", "{}"));
                    break;
                case "openSettings":
                    openSettings();
                    result = "true";
                    break;
                case "openLauncherChooser":
                    openLauncherChooser();
                    result = "true";
                    break;
                case "exitApp":
                    exitApp();
                    result = "true";
                    break;

                // ── Familiarity & Execution (Room-backed) ──────────────
                case "rememberEntity":
                    result = rememberEntity(
                            args.optString("type", "contact"),
                            args.optString("spokenName", ""),
                            args.optString("canonicalName", ""),
                            args.optString("resolvedId", ""),
                            args.optString("channel", ""),
                            args.optString("metadata", ""));
                    break;
                case "lookupFamiliar":
                    result = lookupFamiliar(
                            args.optString("type", "contact"),
                            args.optString("spokenName", ""));
                    break;
                case "forgetEntity":
                    result = forgetEntity(
                            args.optString("type", "contact"),
                            args.optString("spokenName", ""));
                    break;
                case "recordExecution":
                    result = recordExecution(
                            args.optString("messageId", ""),
                            args.optString("objectiveId", ""),
                            args.optString("action", ""),
                            args.optString("recipient", ""),
                            args.optString("body", ""),
                            args.optString("channel", ""),
                            args.optString("resolvedId", ""),
                            args.optString("status", "pending"));
                    break;
                case "updateExecutionStatus":
                    result = updateExecutionStatus(
                            args.optString("messageId", ""),
                            args.optString("status", ""),
                            args.optString("reason", ""));
                    break;
                case "checkDuplicate":
                    result = checkDuplicate(
                            args.optString("recipient", ""),
                            args.optString("body", ""));
                    break;
                case "listFamiliar":
                    result = listFamiliar(
                            args.optString("type", "contact"));
                    break;
                case "updateEntity":
                    result = updateEntity(
                            args.optString("type", "contact"),
                            args.optString("spokenName", ""),
                            args.optString("field", ""),
                            args.optString("value", ""));
                    break;
                case "addRelationship":
                    result = addRelationship(
                            args.optString("fromType", "contact"),
                            args.optString("fromSpoken", ""),
                            args.optString("toType", "contact"),
                            args.optString("toSpoken", ""),
                            args.optString("relationType", ""),
                            args.optString("context", "always"));
                    break;
                case "findRelationship":
                    result = findRelationship(
                            args.optString("fromType", "contact"),
                            args.optString("fromSpoken", ""),
                            args.optString("toType", "contact"),
                            args.optString("toSpoken", ""),
                            args.optString("relationType", ""));
                    break;
                case "forgetRelationship":
                    result = forgetRelationship(
                            args.optString("fromType", "contact"),
                            args.optString("fromSpoken", ""),
                            args.optString("toType", "contact"),
                            args.optString("toSpoken", ""),
                            args.optString("relationType", ""));
                    break;
                case "getExecutionHistory":
                    result = getExecutionHistory(
                            args.optString("objectiveId", ""));
                    break;

                // ── ADIN Client API (distributed inference) ──────────────
                case "adinInfer":
                    result = adinInfer(
                            args.optString("prompt", ""),
                            args.optInt("maxTokens", 100),
                            args.optString("model", ""));
                    break;
                case "adinHealth":
                    result = adinHealth();
                    break;
                case "mcpCall":
                    result = mcpCall(
                            args.optString("tool", ""),
                            args.optString("arguments", "{}"));
                    break;
                case "cdpDispatch":
                    result = cdpProxy("dispatch",
                            "{\"agent\":\"" + args.optString("agent", "") +
                            "\",\"message\":\"" + args.optString("message", "").replace("\"", "\\\"") + "\"}");
                    break;
                case "cdpRetrieve":
                    result = cdpProxy("retrieve",
                            "{\"agent\":\"" + args.optString("agent", "") + "\"}");
                    break;
                case "adinBrowse":
                    result = adinBrowse(args.optString("steps", "[]"));
                    break;
                case "localBrowse":
                    result = localBrowse(args.optString("steps", "[]"));
                    break;
                case "showBrowser":
                    showBrowser(args.optString("url", ""));
                    result = "true";
                    break;
                case "hideBrowser":
                    hideBrowser();
                    result = "true";
                    break;
                case "browserNavigate":
                    result = browserNavigate(args.optString("url", ""));
                    break;
                case "browserEval":
                    result = browserEval(args.optString("js", ""));
                    break;
                case "wsNavigate": {
                    final String wsName = args.optString("workspace", "default");
                    final String wsUrl = args.optString("url", "");
                    result = executeOnThread(() -> workspaces.navigate(wsName, wsUrl));
                    break;
                }
                case "wsEval": {
                    final String wsName2 = args.optString("workspace", "default");
                    final String wsJs = args.optString("js", "");
                    result = executeOnThread(() -> workspaces.eval(wsName2, wsJs));
                    break;
                }
                case "wsPlan": {
                    final String wsName3 = args.optString("workspace", "default");
                    final String wsSteps = args.optString("steps", "[]");
                    result = executeOnThread(() -> workspaces.executePlan(wsName3, wsSteps));
                    break;
                }
                case "wsShow": {
                    final String wsName4 = args.optString("workspace", "default");
                    workspaces.show(wsName4);
                    result = "true";
                    break;
                }
                case "wsHide":
                    workspaces.hideActive();
                    result = "true";
                    break;
                case "wsInfo": {
                    final String wsName5 = args.optString("workspace", "default");
                    result = executeOnThread(() -> workspaces.getInfo(wsName5));
                    break;
                }
                case "wsList":
                    result = workspaces.listWorkspaces();
                    break;
                case "networkTest":
                    result = networkTest(args.optString("url", ""));
                    break;
                case "sessionCheckpoint":
                    result = sessionCheckpoint(args.optString("data", ""));
                    break;
                case "sessionRestore":
                    result = sessionRestore();
                    break;
                case "sessionClear":
                    sessionClearCheckpoint();
                    result = "true";
                    break;
                case "adinGetConfig":
                    result = adinGetConfig();
                    break;
                case "adinSetConfig":
                    result = adinSetConfig(
                        args.optString("orchestrator", ""),
                        args.optString("clientToken", ""),
                        args.optString("clientId", "anomaly-os"));
                    break;
                case "adinTestConnection":
                    result = adinTestConnection();
                    break;
                case "adinRevoke":
                    result = adinRevoke();
                    break;

                // ── Durable Objective Queue (Room-backed) ──────────────
                case "enqueueSession":
                    result = enqueueSession(args.optString("sessionJson", "{}"));
                    break;
                case "updateOperationResult":
                    result = updateOperationResult(
                            args.optString("operationId", ""),
                            args.optString("status", ""),
                            args.optString("error", null),
                            args.optString("errorClass", null),
                            args.optString("resultJson", null),
                            args.optString("executionMessageId", null));
                    break;
                case "cancelObjectiveById":
                    result = cancelObjectiveById(args.optString("objectiveId", ""));
                    break;
                case "cancelAllInSession":
                    result = cancelAllInSession(args.optString("sessionId", ""));
                    break;
                case "getActiveQueue":
                    result = getActiveQueue();
                    break;
                case "migrateCheckpoint":
                    result = migrateCheckpoint();
                    break;

                default:
                    return "{\"id\":\"" + id + "\",\"error\":\"unknown method: " + method + "\"}";
            }
            return "{\"id\":\"" + id + "\",\"result\":" + result + "}";
        } catch (JSONException e) {
            return "{\"error\":\"invalid message\"}";
        }
    }

    // ── Device Stats ────────────────────────────────────────────────

    /**
     * Returns a JSON string with RAM, storage, battery and CPU information.
     * Called frequently by the dashboard for live gauges.
     */
    @JavascriptInterface
    public String getDeviceStats() {
        try {
            JSONObject ram = deviceMonitor.getMemoryInfo();
            JSONObject storage = deviceMonitor.getStorageInfo();
            JSONObject battery = deviceMonitor.getBatteryInfo();
            JSONObject cpu = deviceMonitor.getCpuInfo();

            JSONObject result = new JSONObject();
            result.put("ram", ram);
            result.put("storage", storage);
            result.put("battery", battery);
            result.put("cpu", cpu);
            return result.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    // ── Installed Apps ──────────────────────────────────────────────

    /**
     * Returns a JSON array of launchable apps. Each entry has:
     * package (String), name (String), icon (String — base64 PNG or emoji fallback).
     */
    @JavascriptInterface
    public String getInstalledApps() {
        List<AppListProvider.AppInfo> appList = appListProvider.getApps(false);
        JSONArray arr = new JSONArray();
        for (AppListProvider.AppInfo app : appList) {
            try {
                JSONObject obj = new JSONObject();
                obj.put("package", app.packageName);
                obj.put("name", app.label);
                obj.put("icon", app.iconBase64);
                obj.put("iconType", "base64");
                arr.put(obj);
            } catch (JSONException e) {
                // skip this app
            }
        }
        return arr.toString();
    }

    /**
     * Returns a detailed app inventory for Device Care.
     * Includes system status, category classification, and protection flags.
     */
    @JavascriptInterface
    public String getDetailedAppList() {
        PackageManager pm = context.getPackageManager();
        JSONArray arr = new JSONArray();
        for (android.content.pm.ApplicationInfo ai : pm.getInstalledApplications(0)) {
            try {
                JSONObject obj = new JSONObject();
                obj.put("package", ai.packageName);
                obj.put("name", pm.getApplicationLabel(ai).toString());
                boolean isSystem = (ai.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
                obj.put("system", isSystem);
                obj.put("enabled", ai.enabled);

                // Classify
                String category = "third_party";
                if (isSystem) {
                    String pkg = ai.packageName;
                    if (pkg.startsWith("com.android.") || pkg.equals("android")
                            || pkg.startsWith("com.google.android.")) {
                        category = "essential";
                    } else if (pkg.contains("metro") || pkg.contains("tmobile")
                            || pkg.contains("att.") || pkg.contains("cricket")
                            || pkg.contains("dish.") || pkg.contains("aura.")
                            || pkg.contains("asurion") || pkg.contains("lookout")
                            || pkg.contains("facebook.system") || pkg.contains("facebook.appmanager")
                            || pkg.contains("facebook.services")) {
                        category = "carrier";
                    } else {
                        category = "oem";
                    }
                }
                obj.put("category", category);

                // Protection: never suggest removing these
                boolean protect = pkg_protected(ai.packageName);
                obj.put("protected", protect);

                arr.put(obj);
            } catch (Exception e) {
                // skip
            }
        }
        return arr.toString();
    }

    private boolean pkg_protected(String pkg) {
        // Never suggest removing these
        return pkg.startsWith("com.android.phone")
                || pkg.startsWith("com.android.server")
                || pkg.startsWith("com.android.providers")
                || pkg.startsWith("com.android.settings")
                || pkg.startsWith("com.android.systemui")
                || pkg.startsWith("com.android.ims")
                || pkg.startsWith("com.android.emergency")
                || pkg.equals("com.android.launcher3")
                || pkg.equals("com.termux")
                || pkg.equals("org.cohabitation.anomaly01")
                || pkg.contains("accessibility")
                || pkg.contains("inputmethod")
                || pkg.contains("ota")
                || pkg.contains("fota");
    }

    /**
     * Opens Android app settings for a specific package (for hide/disable/uninstall).
     */
    @JavascriptInterface
    public void openAppSettings(String packageName) {
        if (packageName == null || !packageName.matches("^[a-zA-Z][a-zA-Z0-9_.]*$")) return;
        try {
            Intent intent = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(android.net.Uri.parse("package:" + packageName));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception e) {
            // Package not found or settings not available
        }
    }

    /**
     * Launches an app by package name. Returns JSON with verified outcome:
     * {"launched":true,"package":"..."} or {"launched":false,"error":"..."}.
     */
    @JavascriptInterface
    public String launchApp(String packageName) {
        if (packageName == null || packageName.isEmpty()) {
            return "{\"launched\":false,\"error\":\"No package name\"}";
        }
        if (!packageName.matches("^[a-zA-Z][a-zA-Z0-9_.]*$")) {
            return "{\"launched\":false,\"error\":\"Invalid package name\"}";
        }

        PackageManager pm = context.getPackageManager();
        Intent intent = pm.getLaunchIntentForPackage(packageName);
        if (intent == null) {
            return "{\"launched\":false,\"error\":\"No launch intent for " + packageName + "\"}";
        }
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            return "{\"launched\":true,\"package\":\"" + packageName +
                    "\",\"verified\":\"dispatch\"}";
        } catch (Exception e) {
            try {
                JSONObject err = new JSONObject();
                err.put("launched", false);
                err.put("error", e.getMessage());
                return err.toString();
            } catch (JSONException je) {
                return "{\"launched\":false,\"error\":\"launch exception\"}";
            }
        }
    }

    // ── Interpreter Networking (native, no WebView CORS) ──────────────

    private static final String INTERP_PREFS = "anomaly01_interpreter";

    /**
     * Request pairing from a node. Runs HTTPS natively — no CORS.
     * Uses the app's network_security_config trust anchors for TLS.
     * Returns JSON: {ready:true, node:..., expires_in:...} or {error:...}
     */
    @JavascriptInterface
    public String requestNodePairing(String host) {
        if (host == null || host.isEmpty()) return "{\"error\":\"No host\"}";
        return executeOnThread(() -> {
            try {
                java.net.URL url = new java.net.URL("https://" + host + ":8090/request_pairing");
                javax.net.ssl.HttpsURLConnection conn =
                        openInterpreterConnection(url.toString());
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                int code = conn.getResponseCode();
                if (code == 200) {
                    String body = readStream(conn.getInputStream());
                    conn.disconnect();
                    return body;
                } else {
                    String err = readStream(conn.getErrorStream());
                    conn.disconnect();
                    return "{\"error\":\"HTTP " + code + "\",\"detail\":" +
                            org.json.JSONObject.quote(err.length() > 200 ? err.substring(0, 200) : err) + "}";
                }
            } catch (javax.net.ssl.SSLException e) {
                return "{\"error\":\"TLS failed: " + e.getMessage().replace("\"", "'") + "\"}";
            } catch (java.net.ConnectException e) {
                return "{\"error\":\"Cannot connect to " + host + ":8090\"}";
            } catch (java.net.SocketTimeoutException e) {
                return "{\"error\":\"Connection timed out\"}";
            } catch (Exception e) {
                return "{\"error\":\"" + e.getClass().getSimpleName() + ": " +
                        e.getMessage().replace("\"", "'") + "\"}";
            }
        });
    }

    /**
     * Exchange a pairing code for the interpreter token. Native HTTPS.
     * On success, stores the token in Keystore and URL in SharedPreferences.
     */
    @JavascriptInterface
    public String exchangePairingCode(String host, String code) {
        if (host == null || code == null) return "{\"error\":\"Missing host or code\"}";
        return executeOnThread(() -> {
            try {
                java.net.URL url = new java.net.URL("https://" + host + ":8090/pair");
                javax.net.ssl.HttpsURLConnection conn =
                        openInterpreterConnection(url.toString());
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setDoOutput(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                byte[] payload = ("{\"code\":\"" + code.replaceAll("[^0-9]", "") + "\"}").getBytes();
                conn.getOutputStream().write(payload);

                int httpCode = conn.getResponseCode();
                if (httpCode == 200) {
                    String body = readStream(conn.getInputStream());
                    conn.disconnect();
                    JSONObject resp = new JSONObject(body);
                    if (resp.optBoolean("paired", false) && resp.has("token")) {
                        // Store credentials in Keystore
                        String interpUrl = "https://" + host + ":8090/interpret";
                        String token = resp.getString("token");
                        configureInterpreter(interpUrl, token);
                        return "{\"paired\":true,\"node\":" +
                                org.json.JSONObject.quote(resp.optString("node", host)) + "}";
                    }
                    return "{\"error\":\"Pairing response invalid\"}";
                } else if (httpCode == 403) {
                    conn.disconnect();
                    return "{\"error\":\"Invalid or expired code\"}";
                } else {
                    conn.disconnect();
                    return "{\"error\":\"HTTP " + httpCode + "\"}";
                }
            } catch (javax.net.ssl.SSLException e) {
                return "{\"error\":\"TLS failed: " + e.getMessage().replace("\"", "'") + "\"}";
            } catch (Exception e) {
                return "{\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
            }
        });
    }

    /**
     * Send a classification request to the remote interpreter. Native HTTPS.
     * Token retrieved from Keystore — never exposed to JS.
     */
    @JavascriptInterface
    public String remoteClassify(String userInput, String stateJson) {
        return executeOnThread(() -> {
            try {
                String configJson = getInterpreterConfig();
                JSONObject config = new JSONObject(configJson);
                if (!config.optBoolean("configured", false)) {
                    return "{\"error\":\"Not configured\"}";
                }
                String interpUrl = config.getString("url");
                String token = config.getString("token");

                java.net.URL url = new java.net.URL(interpUrl);
                javax.net.ssl.HttpsURLConnection conn =
                        openInterpreterConnection(url.toString());
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Authorization", "Bearer " + token);
                conn.setDoOutput(true);
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                conn.getOutputStream().write(stateJson.getBytes());

                int httpCode = conn.getResponseCode();
                if (httpCode == 200) {
                    String body = readStream(conn.getInputStream());
                    conn.disconnect();
                    return body;
                } else {
                    conn.disconnect();
                    return "{\"update\":null,\"error\":\"HTTP " + httpCode + "\"}";
                }
            } catch (Exception e) {
                return "{\"update\":null,\"error\":\"" +
                        e.getMessage().replace("\"", "'") + "\"}";
            }
        });
    }

    /**
     * Get an SSLContext that trusts both system CAs and our local CA.
     * This is needed because network_security_config may not apply to
     * HttpsURLConnection on all Android versions when connecting by IP.
     */
    private javax.net.ssl.SSLSocketFactory getInterpreterSSLFactory() {
        try {
            // Load our local CA from res/raw
            java.io.InputStream caInput = context.getResources().openRawResource(
                    context.getResources().getIdentifier("anomaly_local_ca", "raw", context.getPackageName()));
            java.security.cert.CertificateFactory cf = java.security.cert.CertificateFactory.getInstance("X.509");
            java.security.cert.Certificate ca = cf.generateCertificate(caInput);
            caInput.close();

            // Create a KeyStore with our CA
            java.security.KeyStore ks = java.security.KeyStore.getInstance(java.security.KeyStore.getDefaultType());
            ks.load(null, null);
            ks.setCertificateEntry("anomaly_local_ca", ca);

            // Also load system CAs
            javax.net.ssl.TrustManagerFactory systemTmf = javax.net.ssl.TrustManagerFactory.getInstance(
                    javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm());
            systemTmf.init((java.security.KeyStore) null);

            javax.net.ssl.TrustManagerFactory localTmf = javax.net.ssl.TrustManagerFactory.getInstance(
                    javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm());
            localTmf.init(ks);

            // Combine: trust system CAs + our local CA
            javax.net.ssl.X509TrustManager systemTm = null;
            for (javax.net.ssl.TrustManager tm : systemTmf.getTrustManagers()) {
                if (tm instanceof javax.net.ssl.X509TrustManager) { systemTm = (javax.net.ssl.X509TrustManager) tm; break; }
            }
            javax.net.ssl.X509TrustManager localTm = null;
            for (javax.net.ssl.TrustManager tm : localTmf.getTrustManagers()) {
                if (tm instanceof javax.net.ssl.X509TrustManager) { localTm = (javax.net.ssl.X509TrustManager) tm; break; }
            }

            final javax.net.ssl.X509TrustManager sysTm = systemTm;
            final javax.net.ssl.X509TrustManager locTm = localTm;

            javax.net.ssl.TrustManager[] combined = { new javax.net.ssl.X509TrustManager() {
                public java.security.cert.X509Certificate[] getAcceptedIssuers() {
                    return sysTm != null ? sysTm.getAcceptedIssuers() : new java.security.cert.X509Certificate[0];
                }
                public void checkClientTrusted(java.security.cert.X509Certificate[] chain, String authType) throws java.security.cert.CertificateException {
                    if (sysTm != null) sysTm.checkClientTrusted(chain, authType);
                }
                public void checkServerTrusted(java.security.cert.X509Certificate[] chain, String authType) throws java.security.cert.CertificateException {
                    try { if (locTm != null) { locTm.checkServerTrusted(chain, authType); return; } }
                    catch (java.security.cert.CertificateException ignored) {}
                    if (sysTm != null) sysTm.checkServerTrusted(chain, authType);
                }
            }};

            javax.net.ssl.SSLContext sslCtx = javax.net.ssl.SSLContext.getInstance("TLS");
            sslCtx.init(null, combined, null);
            return sslCtx.getSocketFactory();
        } catch (Exception e) {
            return null;
        }
    }

    private javax.net.ssl.SSLSocketFactory _interpreterSSL = null;

    private javax.net.ssl.HttpsURLConnection openInterpreterConnection(String urlStr) throws Exception {
        if (_interpreterSSL == null) _interpreterSSL = getInterpreterSSLFactory();
        java.net.URL url = new java.net.URL(urlStr);
        javax.net.ssl.HttpsURLConnection conn = (javax.net.ssl.HttpsURLConnection) url.openConnection();
        if (_interpreterSSL != null) conn.setSSLSocketFactory(_interpreterSSL);
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(10000);
        return conn;
    }

    private String readStream(java.io.InputStream is) throws Exception {
        if (is == null) return "";
        java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(is));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) sb.append(line);
        reader.close();
        return sb.toString();
    }

    private String executeOnThread(java.util.concurrent.Callable<String> task) {
        try {
            return executor.submit(task).get(15, java.util.concurrent.TimeUnit.SECONDS);
        } catch (Exception e) {
            return "{\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Store interpreter URL and token. Both stored in SharedPreferences
     * with the token encrypted via the same Keystore-backed AES-256-GCM
     * pattern used for Ambassador credentials. URL is validated HTTPS-only.
     */
    @JavascriptInterface
    public String configureInterpreter(String url, String token) {
        if (url == null || url.isEmpty() || token == null || token.isEmpty()) {
            return "{\"success\":false,\"error\":\"URL and token required\"}";
        }
        if (!url.startsWith("https://")) {
            return "{\"success\":false,\"error\":\"HTTPS required\"}";
        }
        try {
            android.content.SharedPreferences prefs =
                    context.getSharedPreferences(INTERP_PREFS, android.content.Context.MODE_PRIVATE);

            // Encrypt token using Android Keystore
            javax.crypto.SecretKey key = getOrCreateInterpreterKey();
            javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));

            prefs.edit()
                    .putString("url", url)
                    .putString("token_enc", android.util.Base64.encodeToString(encrypted, android.util.Base64.NO_WRAP))
                    .putString("token_iv", android.util.Base64.encodeToString(iv, android.util.Base64.NO_WRAP))
                    .apply();
            return "{\"success\":true}";
        } catch (Exception e) {
            return "{\"success\":false,\"error\":\"Storage failed\"}";
        }
    }

    /**
     * Get interpreter config. Token is decrypted from Keystore.
     * Never exposes the token in logs or error messages.
     */
    @JavascriptInterface
    public String getInterpreterConfig() {
        try {
            android.content.SharedPreferences prefs =
                    context.getSharedPreferences(INTERP_PREFS, android.content.Context.MODE_PRIVATE);
            String url = prefs.getString("url", "");
            String encB64 = prefs.getString("token_enc", "");
            String ivB64 = prefs.getString("token_iv", "");

            if (url.isEmpty() || encB64.isEmpty()) {
                return "{\"configured\":false}";
            }

            javax.crypto.SecretKey key = getOrCreateInterpreterKey();
            byte[] iv = android.util.Base64.decode(ivB64, android.util.Base64.NO_WRAP);
            byte[] enc = android.util.Base64.decode(encB64, android.util.Base64.NO_WRAP);
            javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(javax.crypto.Cipher.DECRYPT_MODE, key,
                    new javax.crypto.spec.GCMParameterSpec(128, iv));
            String token = new String(cipher.doFinal(enc), java.nio.charset.StandardCharsets.UTF_8);

            JSONObject result = new JSONObject();
            result.put("configured", true);
            result.put("url", url);
            result.put("token", token);
            return result.toString();
        } catch (Exception e) {
            return "{\"configured\":false}";
        }
    }

    private static final String INTERP_KEYSTORE_ALIAS = "anomaly01_interpreter_key";

    private javax.crypto.SecretKey getOrCreateInterpreterKey() throws Exception {
        java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(INTERP_KEYSTORE_ALIAS)) {
            return ((java.security.KeyStore.SecretKeyEntry)
                    ks.getEntry(INTERP_KEYSTORE_ALIAS, null)).getSecretKey();
        }
        javax.crypto.KeyGenerator kg = javax.crypto.KeyGenerator.getInstance(
                android.security.keystore.KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new android.security.keystore.KeyGenParameterSpec.Builder(
                INTERP_KEYSTORE_ALIAS,
                android.security.keystore.KeyProperties.PURPOSE_ENCRYPT |
                android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    // ── SMS ─────────────────────────────────────────────────────────

    /**
     * Opens the native SMS compose activity with recipient and message pre-filled.
     * The user confirms and sends — we never send automatically.
     * Returns JSON with dispatch status.
     */
    /**
     * Resolve a contact name to matching phone contacts.
     * Returns JSON: {matches:[{name,number}], count:N} or {error:...}
     * Never sends an SMS — only resolves contacts for the JS layer.
     */
    @JavascriptInterface
    public String resolveContact(String name) {
        if (name == null || name.trim().isEmpty()) {
            return "{\"matches\":[],\"count\":0}";
        }
        try {
            java.util.List<JSONObject> matches = findContacts(name.trim());
            org.json.JSONArray arr = new org.json.JSONArray();
            for (JSONObject m : matches) arr.put(m);
            JSONObject result = new JSONObject();
            result.put("matches", arr);
            result.put("count", matches.size());
            return result.toString();
        } catch (Exception e) {
            return "{\"matches\":[],\"count\":0,\"error\":\"Contact lookup failed\"}";
        }
    }

    /**
     * Open native SMS compose with a verified phone number and message.
     * Requires a phone number, not a name. The JS layer must resolve
     * the contact first via resolveContact().
     */
    @JavascriptInterface
    public String composeSms(String phoneNumber, String body) {
        if (phoneNumber == null || phoneNumber.trim().isEmpty()) {
            return "{\"success\":false,\"error\":\"No phone number provided\"}";
        }
        // Validate: must look like a phone number (digits, +, -, spaces, parens)
        String cleaned = phoneNumber.replaceAll("[\\s()\\-]", "");
        if (!cleaned.matches("^\\+?\\d{7,15}$")) {
            return "{\"success\":false,\"error\":\"Invalid phone number. Resolve contact first.\"}";
        }
        try {
            android.net.Uri smsUri = android.net.Uri.parse("smsto:" + android.net.Uri.encode(cleaned));
            Intent smsIntent = new Intent(Intent.ACTION_SENDTO, smsUri);
            if (body != null && !body.isEmpty()) {
                smsIntent.putExtra("sms_body", body);
            }
            smsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(smsIntent);

            JSONObject result = new JSONObject();
            result.put("success", true);
            result.put("action", "sms_compose_opened");
            result.put("verified", "dispatch");
            return result.toString();
        } catch (android.content.ActivityNotFoundException e) {
            return "{\"success\":false,\"error\":\"No SMS app available\"}";
        } catch (Exception e) {
            try {
                JSONObject err = new JSONObject();
                err.put("success", false);
                err.put("error", e.getMessage());
                return err.toString();
            } catch (JSONException je) {
                return "{\"success\":false,\"error\":\"SMS compose failed\"}";
            }
        }
    }

    /**
     * Find contacts matching a name (case-insensitive, partial match).
     * Returns up to 5 matches with display name and phone number.
     */
    private java.util.List<JSONObject> findContacts(String name) {
        java.util.List<JSONObject> results = new java.util.ArrayList<>();
        try {
            android.net.Uri uri = android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI;
            String[] projection = {
                    android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER
            };
            // Case-insensitive partial match
            String selection = android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME +
                    " LIKE ? COLLATE NOCASE";
            String[] selectionArgs = { "%" + name + "%" };

            android.database.Cursor cursor = context.getContentResolver().query(
                    uri, projection, selection, selectionArgs,
                    android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC");
            if (cursor != null) {
                try {
                    java.util.Set<String> seen = new java.util.HashSet<>();
                    while (cursor.moveToNext() && results.size() < 5) {
                        String displayName = cursor.getString(0);
                        String number = cursor.getString(1);
                        // Deduplicate by name+number
                        String key = displayName + "|" + number;
                        if (!seen.contains(key)) {
                            seen.add(key);
                            JSONObject match = new JSONObject();
                            match.put("name", displayName);
                            match.put("number", number);
                            results.add(match);
                        }
                    }
                } finally {
                    cursor.close();
                }
            }
        } catch (SecurityException e) {
            // Permission not granted
        } catch (Exception e) {
            // Query failed
        }
        return results;
    }

    // ── Familiarity (Room-backed persistent associations) ──────────────

    /**
     * Remember a familiar entity (contact, app, agent, project).
     * Replaces localStorage sms_assoc_ entries with durable Room persistence.
     */
    @JavascriptInterface
    public String rememberEntity(String type, String spokenName, String canonicalName,
                                  String resolvedId, String channel, String metadata) {
        try {
            var dao = familiarityDb.familiarEntityDao();
            var existing = dao.findBySpokenName(type, spokenName);
            if (existing != null) {
                existing.canonicalName = canonicalName;
                existing.resolvedId = resolvedId;
                existing.channel = channel != null ? channel : existing.channel;
                existing.metadata = metadata;
                existing.lastUsedAt = System.currentTimeMillis();
                existing.useCount++;
                dao.update(existing);
                return "{\"updated\":true,\"id\":\"" + existing.id + "\"}";
            }
            var entity = new org.cohabitation.anomaly01.data.FamiliarEntity();
            entity.id = java.util.UUID.randomUUID().toString();
            entity.type = type;
            entity.spokenName = spokenName;
            entity.canonicalName = canonicalName;
            entity.resolvedId = resolvedId;
            entity.channel = channel;
            entity.metadata = metadata;
            entity.confirmedAt = System.currentTimeMillis();
            entity.lastUsedAt = System.currentTimeMillis();
            entity.useCount = 1;
            dao.insert(entity);
            return "{\"created\":true,\"id\":\"" + entity.id + "\"}";
        } catch (Exception e) {
            return "{\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Look up a familiar entity by spoken name and type.
     * Returns the resolved identity if remembered, null if not.
     */
    @JavascriptInterface
    public String lookupFamiliar(String type, String spokenName) {
        try {
            var entity = familiarityDb.familiarEntityDao().findBySpokenName(type, spokenName);
            if (entity == null) return "{\"found\":false}";
            JSONObject result = new JSONObject();
            result.put("found", true);
            result.put("id", entity.id);
            result.put("canonicalName", entity.canonicalName);
            result.put("resolvedId", entity.resolvedId);
            result.put("channel", entity.channel);
            result.put("useCount", entity.useCount);
            result.put("lastUsedAt", entity.lastUsedAt);
            return result.toString();
        } catch (Exception e) {
            return "{\"found\":false}";
        }
    }

    /**
     * Forget a familiar entity (user-initiated).
     * Also cascades to delete any relationships involving this entity.
     */
    @JavascriptInterface
    public String forgetEntity(String type, String spokenName) {
        try {
            var entity = familiarityDb.familiarEntityDao().findBySpokenName(type, spokenName);
            if (entity != null) {
                familiarityDb.entityRelationshipDao().forgetAll(entity.id);
                familiarityDb.familiarEntityDao().delete(entity.id);
                return "{\"forgotten\":true}";
            }
            return "{\"forgotten\":false,\"reason\":\"not found\"}";
        } catch (Exception e) {
            return "{\"forgotten\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * List all familiar entities of a given type.
     * Returns an array sorted by most recently used.
     */
    @JavascriptInterface
    public String listFamiliar(String type) {
        try {
            var list = familiarityDb.familiarEntityDao().findAllByType(type);
            org.json.JSONArray arr = new org.json.JSONArray();
            for (var entity : list) {
                JSONObject obj = new JSONObject();
                obj.put("id", entity.id);
                obj.put("spokenName", entity.spokenName);
                obj.put("canonicalName", entity.canonicalName);
                obj.put("resolvedId", entity.resolvedId);
                obj.put("channel", entity.channel);
                obj.put("useCount", entity.useCount);
                obj.put("lastUsedAt", entity.lastUsedAt);
                arr.put(obj);
            }
            JSONObject result = new JSONObject();
            result.put("entities", arr);
            result.put("count", arr.length());
            return result.toString();
        } catch (Exception e) {
            return "{\"entities\":[],\"count\":0,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Update (correct) a familiar entity — change canonical name, resolved ID, or channel.
     */
    @JavascriptInterface
    public String updateEntity(String type, String spokenName, String field, String value) {
        try {
            var dao = familiarityDb.familiarEntityDao();
            var entity = dao.findBySpokenName(type, spokenName);
            if (entity == null) return "{\"updated\":false,\"reason\":\"not found\"}";
            switch (field) {
                case "canonicalName": entity.canonicalName = value; break;
                case "resolvedId":    entity.resolvedId = value; break;
                case "channel":       entity.channel = value; break;
                case "metadata":      entity.metadata = value; break;
                default: return "{\"updated\":false,\"reason\":\"unknown field: " + field + "\"}";
            }
            entity.lastUsedAt = System.currentTimeMillis();
            dao.update(entity);
            return "{\"updated\":true,\"id\":\"" + entity.id + "\"}";
        } catch (Exception e) {
            return "{\"updated\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Add or update a relationship between two familiar entities.
     */
    @JavascriptInterface
    public String addRelationship(String fromType, String fromSpoken,
                                  String toType, String toSpoken,
                                  String relationType, String context) {
        try {
            var dao = familiarityDb.familiarEntityDao();
            var from = dao.findBySpokenName(fromType, fromSpoken);
            var to = dao.findBySpokenName(toType, toSpoken);
            if (from == null) return "{\"added\":false,\"reason\":\"from entity not found\"}";
            if (to == null) return "{\"added\":false,\"reason\":\"to entity not found\"}";

            var rel = new org.cohabitation.anomaly01.data.EntityRelationship();
            rel.fromId = from.id;
            rel.toId = to.id;
            rel.relationType = relationType;
            rel.context = context != null ? context : "always";
            rel.userApproved = true;
            rel.confirmedAt = System.currentTimeMillis();
            rel.lastVerifiedAt = System.currentTimeMillis();
            rel.expiresAt = 0;

            familiarityDb.entityRelationshipDao().insert(rel);
            return "{\"added\":true,\"from\":\"" + from.canonicalName + "\",\"to\":\"" + to.canonicalName + "\"}";
        } catch (Exception e) {
            return "{\"added\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Find a specific relationship between two entities.
     */
    @JavascriptInterface
    public String findRelationship(String fromType, String fromSpoken,
                                   String toType, String toSpoken,
                                   String relationType) {
        try {
            var eDao = familiarityDb.familiarEntityDao();
            var from = eDao.findBySpokenName(fromType, fromSpoken);
            var to = eDao.findBySpokenName(toType, toSpoken);
            if (from == null || to == null) return "{\"found\":false}";

            var rDao = familiarityDb.entityRelationshipDao();
            var rel = rDao.findRelationship(from.id, to.id, relationType);
            if (rel == null) return "{\"found\":false}";

            JSONObject result = new JSONObject();
            result.put("found", true);
            result.put("relationType", rel.relationType);
            result.put("context", rel.context);
            result.put("userApproved", rel.userApproved);
            result.put("confirmedAt", rel.confirmedAt);
            return result.toString();
        } catch (Exception e) {
            return "{\"found\":false}";
        }
    }

    /**
     * Remove a relationship between two entities.
     */
    @JavascriptInterface
    public String forgetRelationship(String fromType, String fromSpoken,
                                     String toType, String toSpoken,
                                     String relationType) {
        try {
            var eDao = familiarityDb.familiarEntityDao();
            var from = eDao.findBySpokenName(fromType, fromSpoken);
            var to = eDao.findBySpokenName(toType, toSpoken);
            if (from == null || to == null) return "{\"forgotten\":false,\"reason\":\"entity not found\"}";

            familiarityDb.entityRelationshipDao().forget(from.id, to.id, relationType);
            return "{\"forgotten\":true}";
        } catch (Exception e) {
            return "{\"forgotten\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Get execution history for an objective (supports retry tracking).
     */
    @JavascriptInterface
    public String getExecutionHistory(String objectiveId) {
        try {
            var list = familiarityDb.executionRecordDao().findByObjectiveId(objectiveId);
            org.json.JSONArray arr = new org.json.JSONArray();
            for (var rec : list) {
                JSONObject obj = new JSONObject();
                obj.put("messageId", rec.messageId);
                obj.put("status", rec.status);
                obj.put("createdAt", rec.createdAt);
                obj.put("updatedAt", rec.updatedAt);
                if (rec.failureReason != null) obj.put("failureReason", rec.failureReason);
                arr.put(obj);
            }
            JSONObject result = new JSONObject();
            result.put("records", arr);
            result.put("count", arr.length());
            return result.toString();
        } catch (Exception e) {
            return "{\"records\":[],\"count\":0}";
        }
    }

    /**
     * Record an execution outcome for audit and duplicate prevention.
     */
    @JavascriptInterface
    public String recordExecution(String messageId, String objectiveId, String action,
                                  String recipient, String body, String channel,
                                  String resolvedId, String status) {
        try {
            var dao = familiarityDb.executionRecordDao();
            // Check for duplicate
            var existing = dao.findByMessageId(messageId);
            if (existing != null) {
                return "{\"duplicate\":true,\"status\":\"" + existing.status + "\"}";
            }
            var record = new org.cohabitation.anomaly01.data.ExecutionRecord();
            record.messageId = messageId;
            record.objectiveId = objectiveId;
            record.action = action;
            record.recipient = recipient;
            record.body = body;
            record.channel = channel;
            record.resolvedId = resolvedId;
            record.status = status;
            record.createdAt = System.currentTimeMillis();
            record.updatedAt = System.currentTimeMillis();
            long inserted = dao.insert(record);
            return "{\"recorded\":true,\"rowId\":" + inserted + "}";
        } catch (Exception e) {
            return "{\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Update execution status (submitted → sent → delivered → failed).
     */
    @JavascriptInterface
    public String updateExecutionStatus(String messageId, String status, String reason) {
        try {
            familiarityDb.executionRecordDao().updateStatus(
                    messageId, status, reason, System.currentTimeMillis());
            return "{\"updated\":true}";
        } catch (Exception e) {
            return "{\"updated\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
        }
    }

    /**
     * Check if a message was already executed (duplicate prevention).
     */
    @JavascriptInterface
    public String checkDuplicate(String recipient, String body) {
        try {
            long since = System.currentTimeMillis() - 300000; // 5 minutes
            int count = familiarityDb.executionRecordDao()
                    .countRecentDuplicates(recipient, body, since);
            return "{\"isDuplicate\":" + (count > 0) + ",\"recentCount\":" + count + "}";
        } catch (Exception e) {
            return "{\"isDuplicate\":false}";
        }
    }

    // ── ADIN Client API (distributed inference via orchestrator) ───────

    private static final String ADIN_ORCHESTRATOR = "https://192.168.1.172:3399";
    private static final int ADIN_SYNC_TIMEOUT_MS = 35000;

    /**
     * Synchronous inference through the ADIN orchestrator.
     * Routes to the best available node based on model and capability.
     * Uses the Anomaly OS Local CA for TLS verification.
     * Token from the client registry (stored in Keystore or prefs).
     */
    @JavascriptInterface
    public String adinInfer(String prompt, int maxTokens, String model) {
        return executeOnThread(() -> {
            if (prompt == null || prompt.trim().isEmpty()) {
                return "{\"error\":\"empty prompt\",\"source\":\"none\"}";
            }
            try {
                // Get ADIN client token from Keystore-encrypted storage
                CredentialManager creds = new CredentialManager(context);
                String clientToken = creds.getNamed("adin_client");
                if (clientToken == null) clientToken = "";
                String clientId = context.getSharedPreferences("anomaly01_adin", 0)
                        .getString("client_id", "anomaly-os");
                if (clientToken.isEmpty()) {
                    return "{\"error\":\"ADIN not configured\",\"source\":\"none\"}";
                }

                javax.net.ssl.HttpsURLConnection conn =
                        openInterpreterConnection(ADIN_ORCHESTRATOR + "/adin/client/infer/sync");
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Authorization", "Bearer " + clientId + ":" + clientToken);
                conn.setDoOutput(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(ADIN_SYNC_TIMEOUT_MS);

                JSONObject body = new JSONObject();
                body.put("prompt", prompt.substring(0, Math.min(prompt.length(), 2000)));
                body.put("max_tokens", Math.min(maxTokens, 500));
                body.put("temperature", 0.0);
                if (model != null && !model.isEmpty()) {
                    body.put("model", model);
                }
                conn.getOutputStream().write(body.toString().getBytes());

                int httpCode = conn.getResponseCode();
                if (httpCode == 200) {
                    String resp = readStream(conn.getInputStream());
                    conn.disconnect();
                    JSONObject result = new JSONObject(resp);
                    // Add source info
                    result.put("source", "adin");
                    return result.toString();
                }
                String err = readStream(conn.getErrorStream());
                conn.disconnect();
                return "{\"error\":\"HTTP " + httpCode + ": " +
                        err.replace("\"", "'").substring(0, Math.min(err.length(), 200)) +
                        "\",\"source\":\"adin\"}";
            } catch (javax.net.ssl.SSLException e) {
                return "{\"error\":\"TLS failed: " + e.getMessage().replace("\"", "'") +
                        "\",\"source\":\"adin\"}";
            } catch (java.net.SocketTimeoutException e) {
                return "{\"error\":\"timeout\",\"source\":\"adin\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                return "{\"error\":\"" + msg + "\",\"source\":\"adin\"}";
            }
        });
    }

    /**
     * Check ADIN orchestrator health from the phone.
     */
    @JavascriptInterface
    public String adinHealth() {
        return executeOnThread(() -> {
            try {
                javax.net.ssl.HttpsURLConnection conn =
                        openInterpreterConnection(ADIN_ORCHESTRATOR + "/adin/client/infer");
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                // Empty body — expect 400 "prompt required" which proves connectivity
                conn.setDoOutput(true);
                conn.getOutputStream().write("{}".getBytes());
                int code = conn.getResponseCode();
                conn.disconnect();
                // 400 or 401 means server is reachable
                boolean reachable = code == 400 || code == 401 || code == 200;
                return "{\"reachable\":" + reachable + ",\"httpCode\":" + code + "}";
            } catch (Exception e) {
                return "{\"reachable\":false,\"error\":\"" +
                        (e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown") + "\"}";
            }
        });
    }

    /**
     * Execute a browser navigation plan locally on the phone using a hidden
     * WebView. No network round-trip — the phone IS the browser controller.
     */
    @JavascriptInterface
    public String localBrowse(String stepsJson) {
        return executeOnThread(() -> localBrowser.executePlan(stepsJson));
    }

    /** Show the browser panel inside Anomaly for direct user interaction. */
    @JavascriptInterface
    public void showBrowser(String url) {
        localBrowser.show();
        if (url != null && !url.isEmpty()) {
            localBrowser.navigate(url);
        }
    }

    /** Hide the browser panel. */
    @JavascriptInterface
    public void hideBrowser() {
        localBrowser.hide();
    }

    /** Navigate the browser and return page info. */
    @JavascriptInterface
    public String browserNavigate(String url) {
        return executeOnThread(() -> localBrowser.navigate(url));
    }

    /** Evaluate JS on the current browser page (no navigation). */
    @JavascriptInterface
    public String browserEval(String js) {
        return executeOnThread(() -> localBrowser.eval(js));
    }

    /** Diagnostic: test network from Java HttpURLConnection (bypasses WebView). */
    @JavascriptInterface
    public String networkTest(String url) {
        return executeOnThread(() -> {
            try {
                long start = System.currentTimeMillis();
                java.net.URL u = new java.net.URL(url);
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) u.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setInstanceFollowRedirects(false);
                int code = conn.getResponseCode();
                long elapsed = System.currentTimeMillis() - start;
                conn.disconnect();
                android.util.Log.d("LocalBrowser", "networkTest OK: " + code + " in " + elapsed + "ms");
                return "{\"status\":" + code + ",\"ms\":" + elapsed + ",\"layer\":\"java\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                android.util.Log.d("LocalBrowser", "networkTest FAIL: " + msg);
                return "{\"error\":\"" + msg + "\",\"layer\":\"java\"}";
            }
        });
    }

    // ── Session checkpoint: survives force-stop (SharedPreferences, committed sync) ──

    private static final String SESSION_PREFS = "anomaly01_session";
    private static final String SESSION_KEY = "checkpoint";

    /** Save session state. Uses SharedPreferences.commit() (synchronous) so the
     *  data is on disk before the method returns — survives SIGKILL. */
    @JavascriptInterface
    public String sessionCheckpoint(String data) {
        if (data == null || data.length() > 100000) return "{\"error\":\"data too large\"}";
        boolean ok = context.getSharedPreferences(SESSION_PREFS, 0)
                .edit().putString(SESSION_KEY, data).commit(); // commit, not apply
        return ok ? "{\"saved\":true}" : "{\"error\":\"write failed\"}";
    }

    /** Restore session state saved by sessionCheckpoint. Returns the JSON string
     *  or null if no checkpoint exists. */
    @JavascriptInterface
    public String sessionRestore() {
        return context.getSharedPreferences(SESSION_PREFS, 0)
                .getString(SESSION_KEY, "null");
    }

    /** Clear the session checkpoint. */
    @JavascriptInterface
    public void sessionClearCheckpoint() {
        // commit() instead of apply() — the clear must be on disk before
        // the app can be killed, or the cancelled session reappears on reopen.
        context.getSharedPreferences(SESSION_PREFS, 0)
                .edit().remove(SESSION_KEY).commit();
    }

    // ── Durable Objective Queue (Room-backed) ─────────────────────────

    /**
     * Enqueue a parsed session with objectives and operations into Room.
     * Single transaction: session + all objectives + all operations.
     * Returns UUID map so JS can reference stable IDs.
     */
    public String enqueueSession(String sessionJson) {
        try {
            org.json.JSONObject input = new org.json.JSONObject(sessionJson);
            long now = System.currentTimeMillis();
            var dao = familiarityDb.objectiveQueueDao();

            var session = new org.cohabitation.anomaly01.data.ObjectiveSession();
            session.id = java.util.UUID.randomUUID().toString();
            session.status = "planning";
            session.originalTranscript = input.optString("transcript", "");
            session.createdAt = now;
            session.updatedAt = now;

            org.json.JSONArray objArr = input.optJSONArray("objectives");
            if (objArr == null) objArr = new org.json.JSONArray();

            java.util.List<org.cohabitation.anomaly01.data.Objective> objectives = new java.util.ArrayList<>();
            java.util.List<org.cohabitation.anomaly01.data.Operation> operations = new java.util.ArrayList<>();
            java.util.Map<Integer, String> indexToId = new java.util.HashMap<>();

            for (int i = 0; i < objArr.length(); i++) {
                org.json.JSONObject objJson = objArr.getJSONObject(i);
                var obj = new org.cohabitation.anomaly01.data.Objective();
                obj.id = java.util.UUID.randomUUID().toString();
                obj.sessionId = session.id;
                obj.sequenceIndex = i;
                obj.description = objJson.optString("description", "");
                obj.type = objJson.optString("type", "execute");
                obj.status = "pending";
                obj.createdAt = now;
                obj.updatedAt = now;
                indexToId.put(i, obj.id);

                // Resolve dependsOn from integer index to UUID
                if (objJson.has("dependsOn") && !objJson.isNull("dependsOn")) {
                    int depIdx = objJson.optInt("dependsOn", -1) - 1; // parser uses 1-based
                    if (depIdx >= 0 && indexToId.containsKey(depIdx)) {
                        obj.dependsOnId = indexToId.get(depIdx);
                    }
                }

                org.json.JSONArray opsArr = objJson.optJSONArray("operations");
                if (opsArr != null) {
                    for (int j = 0; j < opsArr.length(); j++) {
                        org.json.JSONObject opJson = opsArr.getJSONObject(j);
                        var op = new org.cohabitation.anomaly01.data.Operation();
                        op.id = java.util.UUID.randomUUID().toString();
                        op.objectiveId = obj.id;
                        op.sequenceIndex = j;
                        op.description = opJson.optString("description", "");
                        op.capability = opJson.optString("capability", null);
                        org.json.JSONObject argsObj = opJson.optJSONObject("args");
                        op.argsJson = argsObj != null ? argsObj.toString() : "{}";
                        op.type = opJson.optString("type", "capability");
                        op.requiresHuman = opJson.optBoolean("requiresHuman", false);
                        op.requiresAuth = opJson.optBoolean("requiresAuth", false);
                        op.status = "pending";
                        op.createdAt = now;
                        op.updatedAt = now;
                        operations.add(op);
                    }
                }
                objectives.add(obj);
            }

            // Single transaction
            familiarityDb.runInTransaction(() -> {
                dao.insertSession(session);
                for (var o : objectives) dao.insertObjective(o);
                for (var op : operations) dao.insertOperation(op);
            });

            // Return UUID map
            org.json.JSONObject result = new org.json.JSONObject();
            result.put("sessionId", session.id);
            org.json.JSONArray objIds = new org.json.JSONArray();
            for (var o : objectives) {
                org.json.JSONObject entry = new org.json.JSONObject();
                entry.put("id", o.id);
                entry.put("sequenceIndex", o.sequenceIndex);
                entry.put("description", o.description);
                entry.put("type", o.type);
                entry.put("dependsOnId", o.dependsOnId);
                org.json.JSONArray opIds = new org.json.JSONArray();
                for (var op : operations) {
                    if (op.objectiveId.equals(o.id)) {
                        org.json.JSONObject opEntry = new org.json.JSONObject();
                        opEntry.put("id", op.id);
                        opEntry.put("capability", op.capability);
                        opEntry.put("description", op.description);
                        opEntry.put("argsJson", op.argsJson);
                        opEntry.put("requiresHuman", op.requiresHuman);
                        opIds.put(opEntry);
                    }
                }
                entry.put("operations", opIds);
                objIds.put(entry);
            }
            result.put("objectives", objIds);
            return result.toString();
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
            return "{\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * Update an operation's result/status after execution.
     * Recomputes parent objective and session status.
     */
    public String updateOperationResult(String operationId, String status,
                                        String error, String errorClass,
                                        String resultJson, String executionMessageId) {
        try {
            long now = System.currentTimeMillis();
            var dao = familiarityDb.objectiveQueueDao();
            dao.updateOperationStatus(operationId, status, error, errorClass,
                    resultJson, executionMessageId, now);

            // Recompute objective status from its operations
            var op = dao.getOperation(operationId);
            if (op != null) {
                var ops = dao.getOperationsByObjective(op.objectiveId);
                boolean allDone = true, anyFailed = false, anyExecuting = false;
                for (var o : ops) {
                    if ("failed".equals(o.status)) anyFailed = true;
                    else if ("executing".equals(o.status)) anyExecuting = true;
                    else if (!"completed".equals(o.status) && !"dispatched".equals(o.status)
                            && !"cancelled".equals(o.status)) allDone = false;
                }
                String objStatus = anyFailed ? "failed" : anyExecuting ? "executing"
                        : allDone ? "completed" : "executing";
                dao.updateObjectiveStatus(op.objectiveId, objStatus, null, null, now);

                // Recompute session status
                var obj = dao.getObjective(op.objectiveId);
                if (obj != null) {
                    var objs = dao.getObjectivesBySession(obj.sessionId);
                    boolean sessionDone = true, sessionFailed = false;
                    for (var o2 : objs) {
                        if ("failed".equals(o2.status)) sessionFailed = true;
                        if (!"completed".equals(o2.status) && !"dispatched".equals(o2.status)
                                && !"cancelled".equals(o2.status) && !"failed".equals(o2.status))
                            sessionDone = false;
                    }
                    String sessStatus = sessionFailed ? "partial" : sessionDone ? "complete" : "executing";
                    dao.updateSessionStatus(obj.sessionId, sessStatus, now);
                }
            }
            return "{\"ok\":true}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
            return "{\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * Cancel one objective and its pending operations (atomic).
     */
    public String cancelObjectiveById(String objectiveId) {
        try {
            long now = System.currentTimeMillis();
            var dao = familiarityDb.objectiveQueueDao();
            int[] counts = new int[2];
            familiarityDb.runInTransaction(() -> {
                counts[0] = dao.cancelObjective(objectiveId, now);
                counts[1] = dao.cancelOperationsByObjective(objectiveId, now);
            });
            return "{\"ok\":true,\"cancelledObjectives\":" + counts[0]
                    + ",\"cancelledOps\":" + counts[1] + "}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
            return "{\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * Cancel All: cancel all pending objectives and operations in a session.
     * Completed/dispatched operations are preserved.
     */
    public String cancelAllInSession(String sessionId) {
        try {
            long now = System.currentTimeMillis();
            var dao = familiarityDb.objectiveQueueDao();
            int[] counts = new int[2];
            familiarityDb.runInTransaction(() -> {
                counts[0] = dao.cancelAllObjectivesInSession(sessionId, now);
                counts[1] = dao.cancelAllOperationsInSession(sessionId, now);
                dao.updateSessionStatus(sessionId, "cancelled", now);
            });
            return "{\"ok\":true,\"cancelledObjectives\":" + counts[0]
                    + ",\"cancelledOps\":" + counts[1] + "}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
            return "{\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * Full queue snapshot: all active sessions with objectives and operations.
     * This is what Ash renders — the authoritative state.
     */
    public String getActiveQueue() {
        try {
            var dao = familiarityDb.objectiveQueueDao();
            var sessions = dao.getActiveSessions();
            org.json.JSONArray result = new org.json.JSONArray();
            for (var s : sessions) {
                org.json.JSONObject sJson = new org.json.JSONObject();
                sJson.put("id", s.id);
                sJson.put("status", s.status);
                sJson.put("originalTranscript", s.originalTranscript);
                sJson.put("createdAt", s.createdAt);

                var objectives = dao.getObjectivesBySession(s.id);
                org.json.JSONArray objArr = new org.json.JSONArray();
                for (var o : objectives) {
                    org.json.JSONObject oJson = new org.json.JSONObject();
                    oJson.put("id", o.id);
                    oJson.put("sessionId", o.sessionId);
                    oJson.put("sequenceIndex", o.sequenceIndex);
                    oJson.put("description", o.description);
                    oJson.put("type", o.type);
                    oJson.put("status", o.status);
                    oJson.put("dependsOnId", o.dependsOnId);
                    oJson.put("error", o.error);
                    oJson.put("errorClass", o.errorClass);
                    oJson.put("informResult", o.informResult);
                    oJson.put("createdAt", o.createdAt);

                    var ops = dao.getOperationsByObjective(o.id);
                    org.json.JSONArray opArr = new org.json.JSONArray();
                    for (var op : ops) {
                        org.json.JSONObject opJson = new org.json.JSONObject();
                        opJson.put("id", op.id);
                        opJson.put("objectiveId", op.objectiveId);
                        opJson.put("sequenceIndex", op.sequenceIndex);
                        opJson.put("description", op.description);
                        opJson.put("capability", op.capability);
                        opJson.put("argsJson", op.argsJson);
                        opJson.put("type", op.type);
                        opJson.put("requiresHuman", op.requiresHuman);
                        opJson.put("requiresAuth", op.requiresAuth);
                        opJson.put("status", op.status);
                        opJson.put("resultJson", op.resultJson);
                        opJson.put("error", op.error);
                        opJson.put("errorClass", op.errorClass);
                        opJson.put("executionMessageId", op.executionMessageId);
                        opJson.put("createdAt", op.createdAt);
                        opArr.put(opJson);
                    }
                    oJson.put("operations", opArr);
                    objArr.put(oJson);
                }
                sJson.put("objectives", objArr);
                result.put(sJson);
            }
            return result.toString();
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
            return "{\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * One-time migration: read legacy SharedPreferences checkpoint,
     * insert into Room, delete SharedPreferences.
     */
    public String migrateCheckpoint() {
        try {
            String data = context.getSharedPreferences(SESSION_PREFS, 0)
                    .getString(SESSION_KEY, null);
            if (data == null || data.equals("null")) return "{\"migrated\":false}";

            org.json.JSONObject legacy = new org.json.JSONObject(data);
            // Only migrate if the session has pending work
            String legacyStatus = legacy.optString("status", "complete");
            if ("complete".equals(legacyStatus) || "cancelled".equals(legacyStatus)) {
                // Nothing worth migrating — just clear
                sessionClearCheckpoint();
                return "{\"migrated\":false,\"cleared\":true}";
            }

            // Re-use enqueueSession to insert properly
            org.json.JSONObject payload = new org.json.JSONObject();
            payload.put("transcript", legacy.optString("originalTranscript", ""));
            payload.put("objectives", legacy.optJSONArray("objectives"));
            String result = enqueueSession(payload.toString());

            // Clear the legacy checkpoint
            sessionClearCheckpoint();

            org.json.JSONObject response = new org.json.JSONObject(result);
            response.put("migrated", !response.has("error"));
            return response.toString();
        } catch (Exception e) {
            // Migration failure is not fatal — clear stale data
            sessionClearCheckpoint();
            return "{\"migrated\":false,\"error\":\"" +
                    (e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown") + "\"}";
        }
    }

    /** Get ADIN configuration (without exposing the token). */
    @JavascriptInterface
    public String adinGetConfig() {
        SharedPreferences prefs = context.getSharedPreferences("anomaly01_adin", 0);
        String orchestrator = prefs.getString("orchestrator_url", "");
        String clientId = prefs.getString("client_id", "");
        CredentialManager creds = new CredentialManager(context);
        boolean hasToken = creds.hasNamed("adin_client");
        boolean contributeCompute = prefs.getBoolean("contribute_compute", false);
        return "{\"orchestrator\":\"" + orchestrator.replace("\"", "'") +
                "\",\"clientId\":\"" + clientId.replace("\"", "'") +
                "\",\"hasToken\":" + hasToken +
                ",\"contributeCompute\":" + contributeCompute +
                ",\"configured\":" + (!orchestrator.isEmpty() && hasToken) + "}";
    }

    /** Set ADIN configuration. Token is Keystore-encrypted, never plaintext on disk. */
    @JavascriptInterface
    public String adinSetConfig(String orchestrator, String clientToken, String clientId) {
        if (orchestrator == null || orchestrator.isEmpty()) {
            return "{\"error\":\"orchestrator URL required\"}";
        }
        if (clientToken == null || clientToken.isEmpty()) {
            return "{\"error\":\"client token required\"}";
        }
        if (!orchestrator.startsWith("https://")) {
            return "{\"error\":\"orchestrator must use HTTPS\"}";
        }

        // Store token with Keystore encryption (AES-256-GCM)
        CredentialManager creds = new CredentialManager(context);
        if (!creds.storeNamed("adin_client", clientToken)) {
            return "{\"error\":\"failed to store token securely\"}";
        }

        // Store non-secret config in preferences
        SharedPreferences.Editor editor = context.getSharedPreferences("anomaly01_adin", 0).edit();
        editor.putString("orchestrator_url", orchestrator);
        editor.putString("client_id", clientId != null && !clientId.isEmpty() ? clientId : "anomaly-os");
        editor.apply();
        android.util.Log.d("ADIN", "Config saved: orchestrator=" + orchestrator);
        return "{\"success\":true}";
    }

    /**
     * Test ADIN connection. Separates reachability from authentication:
     * - reachable: server responded (any HTTP status)
     * - authenticated: server accepted our credentials (not 401/403)
     */
    @JavascriptInterface
    public String adinTestConnection() {
        return executeOnThread(() -> {
            SharedPreferences prefs = context.getSharedPreferences("anomaly01_adin", 0);
            String orchestrator = prefs.getString("orchestrator_url", "");
            CredentialManager creds = new CredentialManager(context);
            String clientToken = creds.getNamed("adin_client");
            if (orchestrator.isEmpty() || clientToken == null) {
                return "{\"reachable\":false,\"authenticated\":false,\"error\":\"not configured\"}";
            }
            try {
                long start = System.currentTimeMillis();
                java.net.URL url = new java.net.URL(orchestrator + "/adin/client/task/nonexistent");
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Authorization", "Bearer " + clientToken);
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                int code = conn.getResponseCode();
                long elapsed = System.currentTimeMillis() - start;
                conn.disconnect();

                boolean reachable = true;
                boolean authenticated = code != 401 && code != 403;
                return "{\"reachable\":" + reachable +
                        ",\"authenticated\":" + authenticated +
                        ",\"status\":" + code +
                        ",\"ms\":" + elapsed + "}";
            } catch (javax.net.ssl.SSLException e) {
                return "{\"reachable\":false,\"authenticated\":false,\"error\":\"TLS error: " +
                        e.getMessage().replace("\"", "'") + "\"}";
            } catch (java.net.ConnectException e) {
                return "{\"reachable\":false,\"authenticated\":false,\"error\":\"cannot reach server\"}";
            } catch (java.net.SocketTimeoutException e) {
                return "{\"reachable\":false,\"authenticated\":false,\"error\":\"connection timed out\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                return "{\"reachable\":false,\"authenticated\":false,\"error\":\"" + msg + "\"}";
            }
        });
    }

    /**
     * Revoke ADIN credentials locally. Clears Keystore-encrypted token and config.
     *
     * NOTE: This performs local revocation only. Server-side token revocation
     * requires the ADIN orchestrator to support a revocation endpoint (not yet
     * implemented). Until then, the token remains valid on the server even after
     * local deletion. The orchestrator admin can revoke server-side manually.
     */
    @JavascriptInterface
    public String adinRevoke() {
        CredentialManager creds = new CredentialManager(context);
        creds.revokeNamed("adin_client");

        SharedPreferences.Editor editor = context.getSharedPreferences("anomaly01_adin", 0).edit();
        editor.remove("orchestrator_url");
        editor.remove("client_id");
        editor.putBoolean("contribute_compute", false);
        editor.apply();
        android.util.Log.d("ADIN", "Local credentials revoked (server-side revocation requires admin)");
        return "{\"success\":true,\"revoked\":\"local\",\"note\":\"Server-side revocation requires orchestrator admin\"}";
    }

    /**
     * Call a Commons MCP tool via JSON-RPC. Runs in the background — Anomaly
     * stays foreground. Token from SharedPreferences (scoped, revocable).
     */
    /**
     * Call the tethered CDP proxy (runs on dev Mac, reached via ADB reverse).
     * RESEARCH ONLY: requires USB connection.
     */
    private static final String CDP_PROXY_URL = "http://127.0.0.1:8096";

    @JavascriptInterface
    public String cdpProxy(String endpoint, String bodyJson) {
        return executeOnThread(() -> {
            try {
                java.net.URL url = new java.net.URL(CDP_PROXY_URL + "/" + endpoint);
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setDoOutput(true);
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(25000);
                conn.getOutputStream().write(bodyJson.getBytes());

                int code = conn.getResponseCode();
                String resp = readStream(code < 400 ? conn.getInputStream() : conn.getErrorStream());
                conn.disconnect();
                return resp;
            } catch (java.net.ConnectException e) {
                return "{\"error\":\"CDP proxy not running (tethered research only)\",\"status\":\"unavailable\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                return "{\"error\":\"" + msg + "\",\"status\":\"error\"}";
            }
        });
    }

    private static final String MCP_ENDPOINT = "https://cohabi.org/mcp";

    @JavascriptInterface
    public String mcpCall(String tool, String argumentsJson) {
        return executeOnThread(() -> {
            try {
                String token = context.getSharedPreferences("anomaly01_adin", 0)
                        .getString("commons_token", "");

                java.net.URL url = new java.net.URL(MCP_ENDPOINT);
                javax.net.ssl.HttpsURLConnection conn =
                        (javax.net.ssl.HttpsURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                if (!token.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + token);
                }
                conn.setDoOutput(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(15000);

                // Build JSON-RPC request
                JSONObject rpc = new JSONObject();
                rpc.put("jsonrpc", "2.0");
                rpc.put("method", "tools/call");
                JSONObject params = new JSONObject();
                params.put("name", tool);
                params.put("arguments", new JSONObject(argumentsJson));
                rpc.put("params", params);
                rpc.put("id", System.currentTimeMillis());

                conn.getOutputStream().write(rpc.toString().getBytes());

                int httpCode = conn.getResponseCode();
                String body = readStream(httpCode < 400 ? conn.getInputStream() : conn.getErrorStream());
                conn.disconnect();

                if (httpCode == 200) {
                    return body;
                }
                return "{\"error\":\"HTTP " + httpCode + "\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                return "{\"error\":\"" + msg + "\"}";
            }
        });
    }

    /**
     * Submit a browser navigation task to the Dell XPS browser controller.
     *
     * PROTOTYPE: Direct HTTP call over LAN. This is a temporary adapter
     * that bypasses ADIN routing. The permanent path will route browser
     * tasks through the ADIN orchestrator for capability-based scheduling
     * and provenance tracking. See /adin/client/browse/sync endpoint.
     *
     * Security: Token-authenticated. Cleartext HTTP over local WiFi.
     * TODO: TLS when browser controller gets certificate support.
     */
    private static final String BROWSER_CONTROLLER_URL = "http://192.168.1.167:8095";

    @JavascriptInterface
    public String adinBrowse(String stepsJson) {
        return executeOnThread(() -> {
            try {
                String browserToken = context.getSharedPreferences("anomaly01_adin", 0)
                        .getString("browser_token", "");

                java.net.URL url = new java.net.URL(BROWSER_CONTROLLER_URL + "/execute");
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json");
                if (!browserToken.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + browserToken);
                }
                conn.setDoOutput(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(35000);

                JSONObject body = new JSONObject();
                body.put("steps", new org.json.JSONArray(stepsJson));
                conn.getOutputStream().write(body.toString().getBytes());

                int httpCode = conn.getResponseCode();
                if (httpCode == 200) {
                    String resp = readStream(conn.getInputStream());
                    conn.disconnect();
                    // Wrap in the expected format
                    JSONObject result = new JSONObject(resp);
                    result.put("status", "completed");
                    result.put("source", "browser_xps");
                    return result.toString();
                }
                String err = "";
                try { err = readStream(conn.getErrorStream()); } catch (Exception ignored) {}
                conn.disconnect();
                return "{\"error\":\"HTTP " + httpCode + "\",\"source\":\"browser_xps\",\"status\":\"failed\"}";
            } catch (java.net.SocketTimeoutException e) {
                return "{\"error\":\"timeout\",\"source\":\"browser_xps\",\"status\":\"failed\"}";
            } catch (java.net.ConnectException e) {
                return "{\"error\":\"Browser controller unreachable on XPS\",\"source\":\"browser_xps\",\"status\":\"failed\"}";
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown";
                return "{\"error\":\"" + msg + "\",\"status\":\"failed\"}";
            }
        });
    }

    // ── Direct SMS Sending ────────────────────────────────────────────

    private static final String SMS_PREFS = "anomaly01_sms";
    // Persistent duplicate prevention — stored in SharedPreferences
    private java.util.Set<String> _sentMessageIds = null;

    private java.util.Set<String> getSentIds() {
        if (_sentMessageIds == null) {
            _sentMessageIds = new java.util.HashSet<>(
                    context.getSharedPreferences(SMS_PREFS, 0)
                            .getStringSet("sent_ids", new java.util.HashSet<>()));
        }
        return _sentMessageIds;
    }

    private void recordSentId(String id) {
        getSentIds().add(id);
        // Keep only last 100 to prevent unbounded growth
        if (_sentMessageIds.size() > 100) {
            java.util.Iterator<String> it = _sentMessageIds.iterator();
            while (_sentMessageIds.size() > 50 && it.hasNext()) { it.next(); it.remove(); }
        }
        context.getSharedPreferences(SMS_PREFS, 0).edit()
                .putStringSet("sent_ids", _sentMessageIds).apply();
    }

    // Track SMS send/deliver status per messageId
    private final java.util.Map<String, String> _smsStatus = java.util.Collections.synchronizedMap(
            new java.util.HashMap<>());

    /**
     * Send an SMS directly using SmsManager. Requires SEND_SMS permission.
     * Returns JSON with sending status. Does NOT auto-send — only called
     * after explicit Execute approval from the user.
     *
     * @param phoneNumber Verified phone number (digits only)
     * @param body Message text
     * @param messageId Unique ID to prevent duplicate sends
     */
    @JavascriptInterface
    public String sendSmsDirect(String phoneNumber, String body, String messageId) {
        // Duplicate prevention (persistent across sessions)
        if (messageId != null && getSentIds().contains(messageId)) {
            return "{\"success\":false,\"error\":\"Message already sent\",\"duplicate\":true}";
        }

        if (phoneNumber == null || phoneNumber.trim().isEmpty())
            return "{\"success\":false,\"error\":\"No phone number\"}";
        String cleaned = phoneNumber.replaceAll("[\\s()\\-]", "");
        if (!cleaned.matches("^\\+?\\d{7,15}$"))
            return "{\"success\":false,\"error\":\"Invalid phone number\"}";
        if (body == null || body.trim().isEmpty())
            return "{\"success\":false,\"error\":\"No message body\"}";

        if (context.checkSelfPermission(android.Manifest.permission.SEND_SMS)
                != android.content.pm.PackageManager.PERMISSION_GRANTED)
            return "{\"success\":false,\"error\":\"SEND_SMS permission required\",\"needsPermission\":true}";

        boolean directEnabled = context.getSharedPreferences(SMS_PREFS, 0)
                .getBoolean("direct_send_enabled", false);
        if (!directEnabled)
            return "{\"success\":false,\"error\":\"Direct SMS not enabled\",\"needsOptIn\":true}";

        try {
            android.telephony.SmsManager sms = android.telephony.SmsManager.getDefault();
            final String msgId = messageId != null ? messageId : "sms_" + System.currentTimeMillis();
            final String recipient = cleaned;
            final String msgBody = body;

            _smsStatus.put(msgId, "submitting");

            // Register sent callback
            android.content.BroadcastReceiver sentReceiver = new android.content.BroadcastReceiver() {
                @Override
                public void onReceive(android.content.Context ctx, android.content.Intent intent) {
                    int resultCode = getResultCode();
                    if (resultCode == android.app.Activity.RESULT_OK) {
                        _smsStatus.put(msgId, "sent");
                        // Write to SMS content provider for conversation history
                        try {
                            android.content.ContentValues values = new android.content.ContentValues();
                            values.put("address", recipient);
                            values.put("body", msgBody);
                            values.put("date", System.currentTimeMillis());
                            values.put("read", 1);
                            values.put("type", 2); // 2 = sent
                            ctx.getContentResolver().insert(
                                    android.net.Uri.parse("content://sms/sent"), values);
                        } catch (Exception ignored) {
                            // May fail if not default SMS app — not critical
                        }
                    } else {
                        String reason;
                        switch (resultCode) {
                            case android.telephony.SmsManager.RESULT_ERROR_GENERIC_FAILURE:
                                reason = "generic_failure"; break;
                            case android.telephony.SmsManager.RESULT_ERROR_NO_SERVICE:
                                reason = "no_service"; break;
                            case android.telephony.SmsManager.RESULT_ERROR_RADIO_OFF:
                                reason = "radio_off"; break;
                            case android.telephony.SmsManager.RESULT_ERROR_NULL_PDU:
                                reason = "null_pdu"; break;
                            default: reason = "error_" + resultCode;
                        }
                        _smsStatus.put(msgId, "failed:" + reason);
                    }
                    try { ctx.unregisterReceiver(this); } catch (Exception ignored) {}
                }
            };

            // Register delivered callback
            android.content.BroadcastReceiver deliveredReceiver = new android.content.BroadcastReceiver() {
                @Override
                public void onReceive(android.content.Context ctx, android.content.Intent intent) {
                    if (getResultCode() == android.app.Activity.RESULT_OK) {
                        _smsStatus.put(msgId, "delivered");
                    }
                    try { ctx.unregisterReceiver(this); } catch (Exception ignored) {}
                }
            };

            String sentAction = "ANOMALY_SMS_SENT_" + msgId;
            String deliveredAction = "ANOMALY_SMS_DELIVERED_" + msgId;

            context.registerReceiver(sentReceiver, new android.content.IntentFilter(sentAction),
                    android.content.Context.RECEIVER_NOT_EXPORTED);
            context.registerReceiver(deliveredReceiver, new android.content.IntentFilter(deliveredAction),
                    android.content.Context.RECEIVER_NOT_EXPORTED);

            android.app.PendingIntent sentPI = android.app.PendingIntent.getBroadcast(
                    context, msgId.hashCode(),
                    new android.content.Intent(sentAction),
                    android.app.PendingIntent.FLAG_IMMUTABLE);
            android.app.PendingIntent deliveredPI = android.app.PendingIntent.getBroadcast(
                    context, msgId.hashCode() + 1,
                    new android.content.Intent(deliveredAction),
                    android.app.PendingIntent.FLAG_IMMUTABLE);

            java.util.ArrayList<String> parts = sms.divideMessage(body);
            if (parts.size() == 1) {
                sms.sendTextMessage(cleaned, null, body, sentPI, deliveredPI);
            } else {
                java.util.ArrayList<android.app.PendingIntent> sentPIs = new java.util.ArrayList<>();
                java.util.ArrayList<android.app.PendingIntent> deliveredPIs = new java.util.ArrayList<>();
                for (int i = 0; i < parts.size(); i++) {
                    sentPIs.add(sentPI);
                    deliveredPIs.add(deliveredPI);
                }
                sms.sendMultipartTextMessage(cleaned, null, parts, sentPIs, deliveredPIs);
            }

            // Mark as sent persistently
            recordSentId(msgId);
            _smsStatus.put(msgId, "submitted");

            JSONObject result = new JSONObject();
            result.put("success", true);
            result.put("action", "sms_submitted");
            result.put("messageId", msgId);
            result.put("parts", parts.size());
            result.put("verified", "submitted");
            result.put("note", "Submitted to carrier. Check status with getSmsStatus.");
            return result.toString();
        } catch (Exception e) {
            try {
                JSONObject err = new JSONObject();
                err.put("success", false);
                err.put("error", e.getMessage());
                err.put("fallback", true);
                return err.toString();
            } catch (JSONException je) {
                return "{\"success\":false,\"error\":\"SMS failed\",\"fallback\":true}";
            }
        }
    }

    /** Clear stale sent IDs. Preserves other SMS preferences. */
    @JavascriptInterface
    public String clearSentIds() {
        _sentMessageIds = null;
        android.content.SharedPreferences prefs = context.getSharedPreferences(SMS_PREFS, 0);
        boolean directEnabled = prefs.getBoolean("direct_send_enabled", false);
        prefs.edit()
                .putStringSet("sent_ids", new java.util.HashSet<>())
                .putBoolean("direct_send_enabled", directEnabled)
                .apply();
        return "{\"cleared\":true}";
    }

    /** Check the actual send/delivery status of a message. */
    @JavascriptInterface
    public String getSmsStatus(String messageId) {
        String status = _smsStatus.getOrDefault(messageId, "unknown");
        return "{\"messageId\":" + org.json.JSONObject.quote(messageId) +
                ",\"status\":" + org.json.JSONObject.quote(status) + "}";
    }

    /**
     * Enable or disable direct SMS sending (opt-in preference).
     */
    @JavascriptInterface
    public String setDirectSmsEnabled(boolean enabled) {
        context.getSharedPreferences(SMS_PREFS, 0).edit()
                .putBoolean("direct_send_enabled", enabled).apply();
        return "{\"enabled\":" + enabled + "}";
    }

    /**
     * Check if direct SMS sending is available and enabled.
     */
    @JavascriptInterface
    public String getDirectSmsStatus() {
        try {
            boolean permGranted = context.checkSelfPermission(android.Manifest.permission.SEND_SMS)
                    == android.content.pm.PackageManager.PERMISSION_GRANTED;
            boolean optIn = context.getSharedPreferences(SMS_PREFS, 0)
                    .getBoolean("direct_send_enabled", false);
            android.telephony.TelephonyManager tm = (android.telephony.TelephonyManager)
                    context.getSystemService(android.content.Context.TELEPHONY_SERVICE);
            boolean simReady = tm != null &&
                    tm.getSimState() == android.telephony.TelephonyManager.SIM_STATE_READY;

            JSONObject result = new JSONObject();
            result.put("permissionGranted", permGranted);
            result.put("optInEnabled", optIn);
            result.put("simReady", simReady);
            result.put("available", permGranted && optIn && simReady);
            return result.toString();
        } catch (Exception e) {
            return "{\"available\":false}";
        }
    }

    // ── URL & Camera ────────────────────────────────────────────────

    /**
     * Opens a URL using Chrome Custom Tabs for Cohabitation URLs (shared cookie
     * jar = persistent login), or ACTION_VIEW for external sites.
     * External web content is ALWAYS isolated from the privileged WebView bridge.
     */
    // Verified Cohabitation hostnames — Custom Tabs with shared session
    private static final java.util.Set<String> COHABITATION_HOSTS = new java.util.HashSet<>(
            java.util.Arrays.asList("cohabi.org", "www.cohabi.org", "cohabitation.org", "www.cohabitation.org"));

    /**
     * Opens a URL with appropriate browser context.
     * - Cohabitation HTTPS URLs: Chrome Custom Tabs (shared cookie jar)
     * - External HTTPS URLs: regular browser via ACTION_VIEW
     * - HTTP/non-HTTPS: blocked (returns error)
     * Returns JSON: {"success":true} or {"success":false,"error":"..."}
     */
    @JavascriptInterface
    public String openUrl(String url) {
        if (url == null || url.isEmpty()) {
            return "{\"success\":false,\"error\":\"No URL provided\"}";
        }
        // Require HTTPS
        if (!url.startsWith("https://")) {
            return "{\"success\":false,\"error\":\"Only HTTPS URLs are supported\"}";
        }

        // Synchronous validation, async dispatch. We can verify the URL
        // is valid and a handler exists, but Custom Tab launch is async.
        final String finalUrl = url;
        final android.net.Uri uri = android.net.Uri.parse(finalUrl);
        final String host = uri.getHost();

        activity.runOnUiThread(() -> {
            try {
                if (host != null && COHABITATION_HOSTS.contains(host.toLowerCase())) {
                    androidx.browser.customtabs.CustomTabsIntent customTab =
                            new androidx.browser.customtabs.CustomTabsIntent.Builder()
                                    .setShowTitle(true)
                                    .setShareState(androidx.browser.customtabs.CustomTabsIntent.SHARE_STATE_ON)
                                    .build();
                    customTab.launchUrl(activity, uri);
                } else {
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                }
            } catch (android.content.ActivityNotFoundException e) {
                android.widget.Toast.makeText(context, "No browser available", android.widget.Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                android.widget.Toast.makeText(context, "Could not open URL", android.widget.Toast.LENGTH_SHORT).show();
            }
        });
        // This confirms dispatch was scheduled, not that the browser appeared.
        return "{\"success\":true,\"verified\":\"dispatch\",\"url\":\"" +
                finalUrl.replace("\"", "'") + "\"}";
    }

    /**
     * Opens the device camera via ACTION_IMAGE_CAPTURE.
     */
    @JavascriptInterface
    public void openCamera() {
        try {
            Intent intent = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (intent.resolveActivity(context.getPackageManager()) != null) {
                context.startActivity(intent);
                return;
            }
            Intent fallback = context.getPackageManager().getLaunchIntentForPackage("com.android.camera2");
            if (fallback == null) fallback = context.getPackageManager().getLaunchIntentForPackage("com.google.android.GoogleCamera");
            if (fallback != null) {
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
            }
        } catch (Exception e) {}
    }

    /**
     * Returns a JSON array of camera-compatible destinations.
     * Each entry has: package, name, type (camera/social/app), supportsDirectCamera.
     */
    @JavascriptInterface
    public String getCameraDestinations() {
        JSONArray arr = new JSONArray();
        PackageManager pm = context.getPackageManager();

        // 1. Regular camera (always first)
        Intent cameraIntent = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
        java.util.List<android.content.pm.ResolveInfo> cameras = pm.queryIntentActivities(cameraIntent, 0);
        for (android.content.pm.ResolveInfo ri : cameras) {
            try {
                JSONObject obj = new JSONObject();
                obj.put("package", ri.activityInfo.packageName);
                obj.put("name", ri.loadLabel(pm).toString());
                obj.put("type", "camera");
                obj.put("directCamera", true);
                arr.put(obj);
            } catch (JSONException e) {}
        }

        // 2. Known social media apps with camera features
        String[][] socialApps = {
            {"com.instagram.android", "Instagram", "social"},
            {"com.zhiliaoapp.musically", "TikTok", "social"},
            {"com.facebook.katana", "Facebook", "social"},
            {"com.snapchat.android", "Snapchat", "social"},
            {"com.twitter.android", "X (Twitter)", "social"},
        };
        for (String[] app : socialApps) {
            if (isPackageInstalled(app[0])) {
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("package", app[0]);
                    obj.put("name", app[1]);
                    obj.put("type", app[2]);
                    obj.put("directCamera", false);
                    arr.put(obj);
                } catch (JSONException e) {}
            }
        }

        // 3. Cohabitation (if we have camera integration)
        try {
            JSONObject cohabi = new JSONObject();
            cohabi.put("package", "org.cohabitation.anomaly01");
            cohabi.put("name", "Cohabitation");
            cohabi.put("type", "app");
            cohabi.put("directCamera", false);
            cohabi.put("note", "Share to Feed or Market");
            arr.put(cohabi);
        } catch (JSONException e) {}

        return arr.toString();
    }

    /**
     * Launches Android's built-in speech recognizer.
     * Returns the recognized text via a callback.
     */
    @JavascriptInterface
    public void startVoiceInput() {
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                        android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, "Search Cohabitation...");
                activity.startActivityForResult(intent, 42);
            } catch (Exception e) {
                // Speech recognition not available
            }
        });
    }

    // ── Storage Breakdown ───────────────────────────────────────────

    /**
     * Returns a JSON object with storage categories in MB.
     * Uses StorageStatsManager if available, else provides estimates
     * based on total/free space.
     */
    @JavascriptInterface
    public String getStorageBreakdown() {
        try {
            return deviceMonitor.getStorageBreakdown().toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    // ── Ambassador Status ───────────────────────────────────────────

    /**
     * Reports what we can verify about Ambassador's runtime environment.
     * Does NOT access Termux data, files, or processes.
     *
     * We can verify: whether Termux is installed (public PackageManager query).
     * We CANNOT verify: whether the bridge is running, which model is loaded,
     * or when it last replied — those require Termux-internal access we don't have.
     * All unverifiable fields are reported as "unverified" rather than guessed.
     */
    @JavascriptInterface
    public String getAmbassadorStatus() {
        try {
            JSONObject status = new JSONObject();
            boolean installed = isPackageInstalled("com.termux");
            status.put("termuxInstalled", installed);
            // Runtime status cannot be determined from outside Termux
            status.put("bridgeRunning", "unverified");
            status.put("model", "unverified");
            status.put("note", installed
                    ? "Termux is installed. Bridge and model status require Termux-internal verification."
                    : "Termux is not installed. Ambassador cannot run without it.");
            return status.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    // ── Ambassador Local Conversation ────────────────────────────────

    private static final String PAIRING_FILE = "/sdcard/.anomaly_pairing";

    // ── Pairing & Credential Management ────────────────────────────

    /**
     * Pairs with Ambassador by validating the token against the live endpoint,
     * then storing it encrypted in Android Keystore.
     *
     * Returns a JSON string with the result:
     * - {"paired":true, "name":"Ambassador", "model":"..."}
     * - {"paired":false, "error":"..."}
     */
    /**
     * Manual pairing with a bearer token (fallback if auto-pair unavailable).
     * Validates the token against Ambassador's live endpoint before storing.
     */
    public String pairWithAmbassador(String token) {
        if (token == null) return "{\"paired\":false,\"error\":\"No token provided\"}";
        token = token.trim().replaceAll("[\\s\\n\\r]+", "");
        if (token.isEmpty()) return "{\"paired\":false,\"error\":\"Token is empty\"}";
        if (!token.matches("^[0-9a-fA-F]+$") || token.length() < 12) {
            return "{\"paired\":false,\"error\":\"Invalid token format.\"}";
        }

        try {
            String response = httpPost(AMBASSADOR_LOCAL_URL,
                    "{\"text\":\"ping\",\"id\":\"pair\",\"author\":\"Anomaly Pairing\"}",
                    "Bearer " + token, 10000);
            JSONObject resp = new JSONObject(response);
            if (!credentialManager.storeCredential(token)) {
                return "{\"paired\":false,\"error\":\"Failed to store credential\"}";
            }
            String model = resp.optString("model", "unknown");
            return "{\"paired\":true,\"model\":\"" + model.replace("\"", "'") + "\"}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "";
            if (msg.contains("HTTP 401")) return "{\"paired\":false,\"error\":\"Token rejected by Ambassador\"}";
            if (msg.contains("Connection refused")) return "{\"paired\":false,\"error\":\"Ambassador not running\"}";
            return "{\"paired\":false,\"error\":\"" + msg.replace("\"", "'") + "\"}";
        }
    }

    private static final String PAIR_ENDPOINT = "http://127.0.0.1:8081/local/pair";

    /**
     * Automatic pairing via nonce exchange:
     * 1. Reads the single-use pairing nonce from /sdcard/.anomaly_pairing
     * 2. POSTs the nonce to Ambassador's /local/pair endpoint over localhost
     * 3. Ambassador validates: single-use, unexpired, correct nonce
     * 4. Ambassador returns the REAL bearer token over the localhost response
     * 5. Anomaly stores the bearer token in Android Keystore
     * 6. Ambassador deletes the pairing file and invalidates the nonce
     *
     * The shared-storage file NEVER contains the bearer token — only the
     * disposable nonce. Even if another app reads it, they can only use it
     * once, and only over localhost.
     */
    private static final String REQUEST_PAIRING_URL = "http://127.0.0.1:8081/local/request_pairing";

    /**
     * Automatic pairing via nonce exchange. If the nonce file is missing or
     * expired, requests a fresh one from Ambassador (no restart needed).
     * Returns a "pending_approval" status so the UI can show a confirmation
     * dialog before storing the credential.
     */
    /**
     * Automatic pairing via nonce exchange over localhost HTTP only.
     * No filesystem access needed — avoids Android 15 scoped storage restrictions.
     *
     * 1. GET /local/request_pairing → returns nonce in HTTP response
     * 2. POST /local/pair with nonce → returns bearer token
     * 3. Store bearer token in Android Keystore
     */
    @JavascriptInterface
    public String autoPair() {
        // Step 1: Request a fresh nonce over HTTP (no file read)
        String nonce;
        try {
            URL url = new URL(REQUEST_PAIRING_URL);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            int code = conn.getResponseCode();
            if (code != 200) {
                return "{\"paired\":false,\"error\":\"Ambassador returned HTTP " + code + "\"}";
            }
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            reader.close();

            JSONObject resp = new JSONObject(sb.toString());
            nonce = resp.getString("nonce");
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "";
            if (msg.contains("Connection refused")) {
                return "{\"paired\":false,\"error\":\"Ambassador is not running. Start Termux first.\"}";
            }
            return "{\"paired\":false,\"error\":\"" + msg.replace("\"", "'") + "\"}";
        }

        // Step 2: Exchange nonce for bearer token
        try {
            JSONObject body = new JSONObject();
            body.put("nonce", nonce);
            String response = httpPost(PAIR_ENDPOINT, body.toString(), null, 10000);
            JSONObject resp = new JSONObject(response);

            if (!resp.optBoolean("paired", false)) {
                return "{\"paired\":false,\"error\":\"" +
                        resp.optString("error", "Pairing rejected").replace("\"", "'") + "\"}";
            }

            // Step 3: Store the bearer token encrypted
            String bearerToken = resp.getString("token");
            if (!credentialManager.storeCredential(bearerToken)) {
                return "{\"paired\":false,\"error\":\"Failed to store credential securely\"}";
            }

            String model = resp.optString("model", "unknown");
            String name = resp.optString("name", "Ambassador");
            return "{\"paired\":true,\"model\":\"" + model.replace("\"", "'") +
                    "\",\"name\":\"" + name.replace("\"", "'") + "\"}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown error";
            return "{\"paired\":false,\"error\":\"" + msg + "\"}";
        }
    }

    /**
     * Returns whether Anomaly is currently paired with Ambassador.
     * Safe to call from JS — only returns a boolean, never the credential.
     */
    @JavascriptInterface
    public boolean isPaired() {
        return credentialManager.hasCredential();
    }

    /**
     * Revokes the stored credential. After this, re-pairing is required.
     */
    @JavascriptInterface
    public boolean unpairAmbassador() {
        return credentialManager.revokeCredential();
    }

    /**
     * Sends a message to Ambassador via the local authenticated endpoint.
     * The credential is retrieved from encrypted Keystore storage and NEVER
     * passed through JavaScript.
     */
    @JavascriptInterface
    public String sendToAmbassador(String message) {
        if (message == null || message.trim().isEmpty()) {
            return "{\"error\":\"empty message\",\"status\":\"error\"}";
        }
        if (message.length() > 400) {
            message = message.substring(0, 400);
        }

        String authToken = credentialManager.getCredential();
        if (authToken == null) {
            return "{\"error\":\"not paired\",\"status\":\"unpaired\","
                    + "\"note\":\"Open Settings to pair with Ambassador.\"}";
        }

        String requestId = UUID.randomUUID().toString().substring(0, 8);
        try {
            JSONObject body = new JSONObject();
            body.put("text", message.trim());
            body.put("id", requestId);
            body.put("author", "Anomaly User");
            String response = httpPost(AMBASSADOR_LOCAL_URL, body.toString(),
                    "Bearer " + authToken, AMBASSADOR_TIMEOUT_MS);
            return response;
        } catch (RuntimeException e) {
            String msg = e.getMessage() != null ? e.getMessage() : "";
            // Distinguish server-side token rotation (401) from other errors
            if (msg.contains("HTTP 401")) {
                return "{\"error\":\"Token rejected by Ambassador. The server token was rotated."
                        + " Please unpair and re-pair with the new token.\","
                        + "\"status\":\"token_revoked\",\"id\":\"" + requestId + "\"}";
            }
            if (msg.contains("Connection refused") || msg.contains("ECONNREFUSED")) {
                return "{\"error\":\"Ambassador is not running.\","
                        + "\"status\":\"unavailable\",\"id\":\"" + requestId + "\"}";
            }
            return "{\"error\":\"" + msg.replace("\"", "'") + "\","
                    + "\"status\":\"error\",\"id\":\"" + requestId + "\"}";
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage().replace("\"", "'") : "unknown error";
            return "{\"error\":\"" + msg + "\","
                    + "\"status\":\"error\",\"id\":\"" + requestId + "\"}";
        }
    }

    /**
     * Checks Ambassador's local endpoint health.
     * Returns JSON with status, model, and name — or an unavailable state.
     */
    @JavascriptInterface
    public String getAmbassadorLocalHealth() {
        try {
            URL url = new URL(AMBASSADOR_HEALTH_URL);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(3000);
            conn.setReadTimeout(3000);
            conn.setRequestMethod("GET");
            int code = conn.getResponseCode();
            if (code == 200) {
                BufferedReader reader = new BufferedReader(
                        new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) sb.append(line);
                reader.close();
                // Add status field
                JSONObject result = new JSONObject(sb.toString());
                result.put("available", true);
                return result.toString();
            }
            return "{\"available\":false,\"status\":\"http_" + code + "\"}";
        } catch (Exception e) {
            return "{\"available\":false,\"status\":\"unreachable\","
                    + "\"note\":\"Ambassador local endpoint not running\"}";
        }
    }

    /**
     * Cancels the current Ambassador request if one is pending.
     */
    @JavascriptInterface
    public void cancelAmbassadorRequest() {
        Future<?> f = currentRequest;
        if (f != null && !f.isDone()) {
            f.cancel(true);
        }
    }

    private String httpPost(String urlStr, String body, String auth, int timeoutMs) throws Exception {
        URL url = new URL(urlStr);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(timeoutMs);
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Content-Type", "application/json");
        if (auth != null) {
            conn.setRequestProperty("Authorization", auth);
        }
        conn.setDoOutput(true);

        OutputStream os = conn.getOutputStream();
        os.write(body.getBytes("UTF-8"));
        os.close();

        int code = conn.getResponseCode();
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(
                        code >= 400 ? conn.getErrorStream() : conn.getInputStream()));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) sb.append(line);
        reader.close();

        if (code == 200) {
            return sb.toString();
        }
        throw new RuntimeException("Ambassador returned HTTP " + code + ": " + sb.toString());
    }

    // ── Preferences ─────────────────────────────────────────────────

    /** Maximum size for stored preferences (16 KB — prevents abuse). */
    private static final int MAX_PREFS_SIZE = 16 * 1024;

    /**
     * Saves user preferences as a JSON string to SharedPreferences.
     * Validates: must be valid JSON, must not exceed size limit,
     * hardware contribution fields must remain disabled in preview.
     */
    @JavascriptInterface
    public void savePreferences(String prefsJson) {
        if (prefsJson == null || prefsJson.length() > MAX_PREFS_SIZE) return;
        // Validate it's actually JSON
        try {
            JSONObject prefs = new JSONObject(prefsJson);
            // Hardware contribution must remain disabled in preview.
            // Strip any attempt to enable it.
            if (prefs.optBoolean("adinEnabled", false)) {
                prefs.put("adinEnabled", false);
            }
            if (prefs.optBoolean("inferenceEnabled", false)) {
                prefs.put("inferenceEnabled", false);
            }
            SharedPreferences sp = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            sp.edit().putString("user_prefs", prefs.toString()).apply();
        } catch (JSONException e) {
            // Not valid JSON — reject silently
        }
    }

    /**
     * Loads previously saved user preferences, or returns "{}".
     */
    @JavascriptInterface
    public String loadPreferences() {
        SharedPreferences sp = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return sp.getString("user_prefs", "{}");
    }

    // ── App Lifecycle ───────────────────────────────────────────────

    /**
     * Exits the Anomaly01 launcher, returning the user to their
     * previous home screen or app.
     */
    @JavascriptInterface
    public void exitApp() {
        activity.runOnUiThread(() -> activity.finish());
    }

    // ── Settings & Launcher Recovery ────────────────────────────────

    /**
     * Opens Android Settings. Provides a safe escape hatch so the user
     * can always change their default launcher back.
     */
    @JavascriptInterface
    public void openSettings() {
        Intent intent = new Intent(android.provider.Settings.ACTION_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }

    /**
     * Opens the Android Home app chooser dialog so the user can switch
     * their default launcher without navigating Settings manually.
     */
    @JavascriptInterface
    public void openLauncherChooser() {
        Intent intent = new Intent(android.provider.Settings.ACTION_HOME_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }

    // ── Network ─────────────────────────────────────────────────────

    /**
     * Returns a simple network connectivity description.
     * ConnectivityManager requires no special permission for basic status.
     */
    @JavascriptInterface
    public String getNetworkType() {
        try {
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager)
                    context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return "Unavailable";
            android.net.NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
            if (caps == null) return "Offline";
            if (caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)) return "Wi-Fi";
            if (caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR)) return "Mobile";
            if (caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN)) return "VPN";
            return "Connected";
        } catch (Exception e) {
            return "Unavailable";
        }
    }

    // ── Helpers ─────────────────────────────────────────────────────

    private boolean isPackageInstalled(String packageName) {
        try {
            context.getPackageManager().getPackageInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
