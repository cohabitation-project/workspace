package org.cohabitation.anomaly01;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.Assert.*;

/**
 * Runs the in-page voice + queue lifecycle regression tests
 * (window.runVoiceRegressionTests) against the actual launched interface
 * running on the emulator.
 *
 * Tests 1–7 cover:
 *   1. Accumulation without execution (onVoiceResult only buffers)
 *   2. Queue persists each utterance via Room enqueue, assigns _stableId
 *   3. Late callback cannot duplicate or modify queued objectives
 *   4. Individual cancellation by stable ID
 *   5. Cancel All
 *   6. Multiple sessions coexist (the core regression)
 *   7. Cancel middle preserves first and last
 *
 * The test suite lives in anomaly-interface.html as
 * window.runVoiceRegressionTests().  It is async (uses await queueUtterance)
 * so the native bridge must be established before we fire it.
 * We allow 8 s for page + bridge warmup, then poll for the result flag
 * (window._voiceRegressionResult) for up to 60 more seconds.
 */
@RunWith(AndroidJUnit4.class)
public class JsRegressionTest {

    private static final int BRIDGE_WARMUP_MS  = 8_000;
    private static final int POLL_INTERVAL_MS  = 1_000;
    private static final int POLL_MAX_ROUNDS   = 60;

    @Test
    public void allSevenVoiceRegressionTests() throws Exception {
        try (ActivityScenario<LauncherActivity> scenario =
                     ActivityScenario.launch(LauncherActivity.class)) {

            // Give the WebView, asset loader, and bridge port handshake time
            // to fully complete before we touch the JS environment.
            Thread.sleep(BRIDGE_WARMUP_MS);

            // Clear any stale result from a prior run, then fire the suite.
            runJs(scenario, "window._voiceRegressionResult = null;", null);
            runJs(scenario,
                    "runVoiceRegressionTests().catch(function(e){ "
                            + "window._voiceRegressionResult = "
                            + "  {passed:0, failed:1, error:String(e)}; });",
                    null);

            // Poll until the async suite posts window._voiceRegressionResult.
            String resultJson = null;
            for (int i = 0; i < POLL_MAX_ROUNDS; i++) {
                Thread.sleep(POLL_INTERVAL_MS);

                CountDownLatch pollLatch = new CountDownLatch(1);
                final String[] poll = {null};
                runJs(scenario,
                        "window._voiceRegressionResult "
                                + "? JSON.stringify(window._voiceRegressionResult) "
                                + ": 'null'",
                        value -> { poll[0] = value; pollLatch.countDown(); });
                pollLatch.await(5, TimeUnit.SECONDS);

                String v = poll[0];
                if (v != null && !v.equals("null") && !v.equals("\"null\"")) {
                    resultJson = v;
                    break;
                }
            }

            assertNotNull(
                    "Voice regression suite did not complete within "
                            + (POLL_MAX_ROUNDS * POLL_INTERVAL_MS / 1000) + " s",
                    resultJson);

            // evaluateJavascript wraps the string return value in extra quotes —
            // strip them and unescape internal quotes.
            String raw = resultJson.trim();
            if (raw.startsWith("\"") && raw.endsWith("\"")) {
                raw = raw.substring(1, raw.length() - 1)
                        .replace("\\\"", "\"")
                        .replace("\\\\", "\\");
            }

            JSONObject result = new JSONObject(raw);
            int failed = result.getInt("failed");
            int passed = result.getInt("passed");
            assertEquals(
                    "JS regression failures — passed=" + passed + " failed=" + failed
                            + " raw=" + raw,
                    0, failed);
            assertTrue("Expected ≥7 passed, got " + passed, passed >= 7);
        }
    }

    // ── Helper ──────────────────────────────────────────────────────────────

    /**
     * Posts JS to the WebView on the main thread via LauncherActivity.evaluateJs.
     * Returns immediately; the callback (if any) fires later on the main thread.
     */
    private void runJs(ActivityScenario<LauncherActivity> scenario,
                       String js,
                       android.webkit.ValueCallback<String> callback) {
        scenario.onActivity(activity -> activity.evaluateJs(js, callback));
    }
}
