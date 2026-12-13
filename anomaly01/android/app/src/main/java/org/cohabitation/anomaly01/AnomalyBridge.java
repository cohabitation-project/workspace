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

import java.util.List;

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

    private final Context context;
    private final Activity activity;
    private final DeviceMonitor deviceMonitor;
    private final AppListProvider appListProvider;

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
                case "getNetworkType":     result = "\"" + getNetworkType() + "\""; break;
                case "loadPreferences":    result = loadPreferences(); break;
                case "get_isNative":       result = "true"; break;
                case "savePreferences":
                    savePreferences(args.optString("prefs", "{}"));
                    result = "true";
                    break;
                case "launchApp":
                    launchApp(args.optString("packageName", ""));
                    result = "true";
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
     * Launches an app by package name. Validates the package before launching.
     */
    @JavascriptInterface
    public void launchApp(String packageName) {
        if (packageName == null || packageName.isEmpty()) return;

        // Basic validation: only allow standard package name characters
        if (!packageName.matches("^[a-zA-Z][a-zA-Z0-9_.]*$")) return;

        PackageManager pm = context.getPackageManager();
        Intent intent = pm.getLaunchIntentForPackage(packageName);
        if (intent != null) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        }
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
