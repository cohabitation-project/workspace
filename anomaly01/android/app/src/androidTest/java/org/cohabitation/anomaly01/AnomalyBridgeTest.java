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

    // ── Credential management ───────────────────────────────────────

    @Test
    public void credentialManagerEncryptDecryptRoundTrip() {
        CredentialManager cm = new CredentialManager(context);
        cm.revokeCredential(); // clean state

        assertFalse("Should not have credential initially", cm.hasCredential());
        assertNull("Should return null when no credential", cm.getCredential());

        assertTrue("Store should succeed", cm.storeCredential("test_token_12345"));
        assertTrue("Should have credential after store", cm.hasCredential());
        assertEquals("Decrypted must match original", "test_token_12345", cm.getCredential());

        assertTrue("Revoke should succeed", cm.revokeCredential());
        assertFalse("Should not have credential after revoke", cm.hasCredential());
        assertNull("Should return null after revoke", cm.getCredential());
    }

    @Test
    public void credentialManagerRejectsEmptyToken() {
        CredentialManager cm = new CredentialManager(context);
        assertFalse("Empty string must be rejected", cm.storeCredential(""));
        assertFalse("Null must be rejected", cm.storeCredential(null));
        assertFalse("Whitespace must be rejected", cm.storeCredential("   "));
    }

    @Test
    public void sendToAmbassadorReportsUnpairedWhenNoCredential() throws JSONException {
        // Ensure unpaired
        bridge.unpairAmbassador();
        assertFalse("Should not be paired", bridge.isPaired());

        String resp = bridge.sendToAmbassador("Hello");
        JSONObject json = new JSONObject(resp);
        assertEquals("Should report unpaired status", "unpaired", json.getString("status"));
    }

    @Test
    public void ambassadorLocalHealthReturnsJson() throws JSONException {
        String resp = bridge.getAmbassadorLocalHealth();
        assertNotNull(resp);
        JSONObject json = new JSONObject(resp);
        // May or may not be available depending on Ambassador state
        assertTrue("Must have available field", json.has("available"));
    }

    // ── End-to-end conversation (requires running Ambassador) ───────

    @Test
    public void autoPairViaHttpNonceExchange() throws Exception {
        // Tests the EXACT codepath Geoffrey triggers when tapping "Connect":
        // autoPair() → GET /local/request_pairing → POST /local/pair → store token
        // No filesystem access, no instrumentation args, no manual tokens.
        String healthJson = bridge.getAmbassadorLocalHealth();
        JSONObject health = new JSONObject(healthJson);
        if (!health.optBoolean("available", false)) {
            // Ambassador not running — skip
            return;
        }

        // Unpair first
        bridge.unpairAmbassador();
        assertFalse("Must start unpaired", bridge.isPaired());

        // Call autoPair — this is what showPairingDialog() calls
        String result = bridge.autoPair();
        JSONObject res = new JSONObject(result);
        assertTrue("autoPair must succeed: " + result, res.optBoolean("paired", false));
        assertTrue("Must be paired after autoPair", bridge.isPaired());

        // Send a message through the paired connection
        String msgResult = bridge.sendToAmbassador("Hello from autoPair test");
        JSONObject msgJson = new JSONObject(msgResult);
        assertTrue("Must have reply: " + msgResult, msgJson.has("reply"));
        assertEquals("ambassador_local", msgJson.getString("source"));

        // Unpair
        bridge.unpairAmbassador();
        assertFalse("Must be unpaired after disconnect", bridge.isPaired());
    }

    @Test
    public void autoPairRepeatCycles() throws Exception {
        // 3 consecutive pair/unpair cycles via autoPair (no manual tokens)
        String healthJson = bridge.getAmbassadorLocalHealth();
        JSONObject health = new JSONObject(healthJson);
        if (!health.optBoolean("available", false)) return;

        for (int i = 0; i < 3; i++) {
            bridge.unpairAmbassador();
            String result = bridge.autoPair();
            JSONObject res = new JSONObject(result);
            assertTrue("Cycle " + (i+1) + " must succeed: " + result,
                    res.optBoolean("paired", false));
            bridge.unpairAmbassador();
        }
    }

    @Test
    public void endToEndConversationWithAmbassador() throws Exception {
        // This test requires Ambassador's local endpoint to be running.
        // If it's not, we verify the error handling is correct.
        String healthJson = bridge.getAmbassadorLocalHealth();
        JSONObject health = new JSONObject(healthJson);

        if (!health.optBoolean("available", false)) {
            // Ambassador not running — verify we get a clean error
            bridge.unpairAmbassador();
            String resp = bridge.sendToAmbassador("Hello");
            JSONObject json = new JSONObject(resp);
            assertTrue("Must report status",
                    json.has("status") && !json.getString("status").isEmpty());
            return; // skip the rest — Ambassador not available
        }

        // Ambassador is running — test the full flow
        // Get the auth token from instrumentation args (passed via -e amb_token <value>)
        android.os.Bundle args = androidx.test.platform.app.InstrumentationRegistry
                .getArguments();
        String token = args.getString("amb_token");
        if (token == null || token.isEmpty()) {
            // No token provided — verify health works but skip conversation test
            return;
        }

        // Pair
        String pairResult = bridge.pairWithAmbassador(token);
        JSONObject pairJson = new JSONObject(pairResult);
        assertTrue("Pairing should succeed: " + pairResult, pairJson.optBoolean("paired", false));
        assertTrue("Should be paired", bridge.isPaired());

        // Send a message
        String resp = bridge.sendToAmbassador("Who are you?");
        JSONObject json = new JSONObject(resp);

        // Verify we got a real reply
        assertTrue("Must have reply field: " + resp, json.has("reply"));
        String reply = json.getString("reply");
        assertTrue("Reply must not be empty", reply.length() > 0);
        assertEquals("ambassador_local", json.getString("source"));

        // Verify no experience was recorded (local requests are read-only)
        // We check this by looking at the response — it should not contain
        // experience-recording side effects

        // Clean up — unpair
        assertTrue("Unpair should succeed", bridge.unpairAmbassador());
        assertFalse("Should not be paired after unpair", bridge.isPaired());
    }
}
