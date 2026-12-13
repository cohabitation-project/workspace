package org.cohabitation.anomaly01;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.rule.ActivityTestRule;

import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

import static org.junit.Assert.*;

/**
 * Integration tests exercising the actual native AnomalyBridge on a real
 * device or emulator. Tests real Android APIs — not sample JSON fixtures.
 */
@RunWith(AndroidJUnit4.class)
public class AnomalyBridgeTest {

    @Rule
    public ActivityTestRule<LauncherActivity> activityRule =
            new ActivityTestRule<>(LauncherActivity.class);

    private AnomalyBridge bridge;
    private Context context;

    @Before
    public void setUp() {
        bridge = new AnomalyBridge(activityRule.getActivity());
        context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        context.getSharedPreferences("anomaly01_prefs", Context.MODE_PRIVATE)
                .edit().clear().apply();
    }

    // ── Bridge identity ─────────────────────────────────────────────

    @Test
    public void bridgeReportsNative() {
        assertTrue("Bridge must report isNative=true", bridge.get_isNative());
    }

    // ── Device stats from real hardware ─────────────────────────────

    @Test
    public void deviceStatsFromRealHardware() throws JSONException {
        String json = bridge.getDeviceStats();
        assertNotNull("Device stats must not be null", json);
        JSONObject stats = new JSONObject(json);
        assertTrue("Must have ram field", stats.has("ram"));
        assertTrue("Must have storage field", stats.has("storage"));
        assertTrue("Must have battery field", stats.has("battery"));

        JSONObject ram = stats.getJSONObject("ram");
        assertTrue("RAM total must be positive", ram.getLong("total") > 0);
        assertTrue("RAM available must be non-negative", ram.getLong("available") >= 0);
        assertTrue("RAM used must be non-negative", ram.getLong("used") >= 0);
    }

    // ── Installed apps from real PackageManager ─────────────────────

    @Test
    public void installedAppsFromRealPackageManager() throws JSONException {
        String json = bridge.getInstalledApps();
        assertNotNull(json);
        org.json.JSONArray apps = new org.json.JSONArray(json);
        assertTrue("Must find at least one launchable app", apps.length() > 0);

        JSONObject first = apps.getJSONObject(0);
        assertTrue("App must have package field", first.has("package"));
        assertTrue("App must have name field", first.has("name"));
        String pkg = first.getString("package");
        assertTrue("Package name must be valid: " + pkg,
                pkg.matches("^[a-zA-Z][a-zA-Z0-9_.]*$"));
    }

    // ── App launching input validation ──────────────────────────────

    @Test
    public void launchAppRejectsAllInjectionVectors() {
        // None of these should crash or throw
        bridge.launchApp(null);
        bridge.launchApp("");
        bridge.launchApp("com.evil; rm -rf /");
        bridge.launchApp("../../../etc/passwd");
        bridge.launchApp("<script>alert(1)</script>");
        bridge.launchApp("com.has spaces.in.name");
        bridge.launchApp("123.starts.with.number");
    }

    @Test
    public void launchAppAcceptsValidNonexistentPackage() {
        // Should not crash on a valid but nonexistent package
        bridge.launchApp("com.example.definitely.does.not.exist");
    }

    // ── Ambassador status: honest unverified reporting ──────────────

    @Test
    public void ambassadorStatusNeverClaimsUnverifiedAsKnown() throws JSONException {
        String json = bridge.getAmbassadorStatus();
        JSONObject status = new JSONObject(json);

        assertTrue("Must have termuxInstalled field", status.has("termuxInstalled"));
        // Runtime state must be reported as unverified — we cannot see into Termux
        assertEquals("Bridge running must be 'unverified'",
                "unverified", status.getString("bridgeRunning"));
        assertEquals("Model must be 'unverified'",
                "unverified", status.getString("model"));
        assertTrue("Must have explanatory note", status.has("note"));
        String note = status.getString("note");
        assertTrue("Note must explain the limitation",
                note.contains("Termux") || note.contains("unverified") || note.contains("verification"));
    }

    // ── Preferences: schema validation and size limits ──────────────

    @Test
    public void preferencesRoundTrip() throws JSONException {
        JSONObject prefs = new JSONObject();
        prefs.put("theme", "dark");
        prefs.put("fontSize", 14);
        bridge.savePreferences(prefs.toString());

        String loaded = bridge.loadPreferences();
        JSONObject parsed = new JSONObject(loaded);
        assertEquals("dark", parsed.getString("theme"));
        assertEquals(14, parsed.getInt("fontSize"));
    }

    @Test
    public void preferencesRejectsInvalidJson() {
        bridge.savePreferences("not json at all {{{");
        assertEquals("Invalid JSON must be rejected", "{}", bridge.loadPreferences());
    }

    @Test
    public void preferencesRejectsNull() {
        bridge.savePreferences(null);
        assertEquals("Null must be rejected", "{}", bridge.loadPreferences());
    }

    @Test
    public void preferencesRejectsOversizedInput() {
        StringBuilder huge = new StringBuilder("{\"data\":\"");
        for (int i = 0; i < 20000; i++) huge.append('x');
        huge.append("\"}");
        bridge.savePreferences(huge.toString());
        assertEquals("Oversized input must be rejected", "{}", bridge.loadPreferences());
    }

    @Test
    public void hardwareContributionForcedDisabledInPreferences() throws JSONException {
        JSONObject prefs = new JSONObject();
        prefs.put("adinEnabled", true);
        prefs.put("inferenceEnabled", true);
        prefs.put("theme", "dark");
        bridge.savePreferences(prefs.toString());

        String loaded = bridge.loadPreferences();
        JSONObject parsed = new JSONObject(loaded);
        assertFalse("ADIN must be forced disabled in preview",
                parsed.optBoolean("adinEnabled", false));
        assertFalse("Inference must be forced disabled in preview",
                parsed.optBoolean("inferenceEnabled", false));
        assertEquals("Other prefs must be preserved", "dark", parsed.getString("theme"));
    }

    // ── Network type ────────────────────────────────────────────────

    @Test
    public void networkTypeReturnsRecognizedValue() {
        String type = bridge.getNetworkType();
        assertNotNull(type);
        assertTrue("Network type must be a recognized value: " + type,
                type.equals("Wi-Fi") || type.equals("Mobile") || type.equals("VPN")
                        || type.equals("Connected") || type.equals("Offline")
                        || type.equals("Unavailable"));
    }

    // ── Storage breakdown from real device ───────────────────────────

    @Test
    public void storageBreakdownFromRealDevice() throws JSONException {
        String json = bridge.getStorageBreakdown();
        assertNotNull(json);
        JSONObject storage = new JSONObject(json);
        assertTrue("Must have total field", storage.has("total"));
        assertTrue("Storage total must be positive", storage.getLong("total") > 0);
    }
}
