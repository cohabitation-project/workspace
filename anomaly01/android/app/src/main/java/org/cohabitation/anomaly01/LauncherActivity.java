package org.cohabitation.anomaly01;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.widget.EditText;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebMessagePortCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

/**
 * Main launcher activity. Displays the Anomaly01 web UI inside a WebView
 * and communicates with JavaScript through an origin-restricted WebMessage
 * channel — NOT addJavascriptInterface (which does not enforce same-origin
 * across frames).
 *
 * Security model (defense in depth):
 * 1. Assets served via WebViewAssetLoader over a single trusted origin.
 * 2. Navigation fail-closed: only the exact trusted origin is allowed.
 * 3. All subresource requests fail-closed: non-asset requests return empty.
 * 4. File and content URI access explicitly disabled.
 * 5. JS bridge uses WebMessagePort with explicit origin restriction —
 *    only the main frame at the trusted origin can send messages.
 */
public class LauncherActivity extends Activity {

    /** The single trusted origin for all WebView content and bridge access. */
    static final String TRUSTED_ORIGIN = "https://appassets.androidplatform.net";
    private static final String ASSET_PATH_PREFIX = "/assets/";

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private AnomalyBridge bridge;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    // Continuous voice recognizer
    private SpeechRecognizer speechRecognizer;
    private boolean voiceSessionActive = false;
    private boolean voiceShouldRestart = false;
    private int voiceSessionGeneration = 0; // guards stale callbacks
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean pageReady = false; // tracks WebView JS readiness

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
        bridge = new AnomalyBridge(this);
        configureWebView();
        setupSwipeDetector();

        webView.loadUrl(TRUSTED_ORIGIN + ASSET_PATH_PREFIX + "anomaly-interface.html");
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
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view,
                                                               WebResourceRequest request) {
                Uri uri = request.getUrl();
                String url = uri.toString();

                if (url.startsWith(TRUSTED_ORIGIN + ASSET_PATH_PREFIX)) {
                    WebResourceResponse assetResponse =
                            assetLoader.shouldInterceptRequest(uri);
                    if (assetResponse != null) {
                        return assetResponse;
                    }
                }

                // Fail closed: block everything else.
                return new WebResourceResponse("text/plain", "UTF-8",
                        new java.io.ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view,
                                                     WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(TRUSTED_ORIGIN + ASSET_PATH_PREFIX)) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith(TRUSTED_ORIGIN)) {
                    setupMessageChannel();
                    pageReady = true;
                }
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

    /**
     * Sets up an origin-restricted WebMessage channel between the page and
     * the native bridge.
     *
     * Unlike addJavascriptInterface, WebViewCompat.postWebMessage enforces
     * the target origin — only the main frame loaded from TRUSTED_ORIGIN
     * can receive the port. Subframes or pages from other origins cannot
     * access the channel.
     *
     * Protocol: JS sends JSON {method, args} on the port. Native responds
     * with JSON {id, result} or {id, error} on the same port.
     */
    private void setupMessageChannel() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.CREATE_WEB_MESSAGE_CHANNEL)) {
            // Fail closed: do not fall back to addJavascriptInterface which
            // cannot enforce same-origin across frames. The bridge is unavailable
            // on WebViews that don't support WebMessage channels (pre-API 23).
            android.util.Log.e("Anomaly01",
                    "WebMessage channel not supported. Bridge unavailable — minSdk 28 should prevent this.");
            Toast.makeText(this, "Device WebView too old for secure bridge", Toast.LENGTH_LONG).show();
            return;
        }

        WebMessagePortCompat[] channel = WebViewCompat.createWebMessageChannel(webView);
        WebMessagePortCompat nativePort = channel[0];
        WebMessagePortCompat jsPort = channel[1];

        // Listen for messages from JS on the native port
        nativePort.setWebMessageCallback(mainHandler, new WebMessagePortCompat.WebMessageCallbackCompat() {
            @Override
            public void onMessage(WebMessagePortCompat port, WebMessageCompat message) {
                String data = message.getData();
                if (data == null) return;
                // Process on a background thread to avoid blocking the UI
                new Thread(() -> {
                    String response = bridge.handleMessage(data);
                    try {
                        port.postMessage(new WebMessageCompat(response));
                    } catch (Exception e) {
                        android.util.Log.e("Anomaly01", "Failed to post response", e);
                    }
                }).start();
            }
        });

        // Send the JS port to the page — origin-restricted to TRUSTED_ORIGIN.
        // This is the security boundary: only the main frame at this origin
        // receives the port. Any subframe or different origin cannot access it.
        Uri targetOrigin = Uri.parse(TRUSTED_ORIGIN);
        WebViewCompat.postWebMessage(
                webView,
                new WebMessageCompat("", new WebMessagePortCompat[]{jsPort}),
                targetOrigin
        );
    }

    /**
     * Shows the pairing dialog for entering Ambassador's auth token.
     * Called from the WebView bridge when the user taps "Pair with Ambassador".
     * The token is entered manually — never passed through JavaScript.
     */
    void showPairingDialog() {
        mainHandler.post(() -> {
            // Step 1: Check if Ambassador is reachable
            new Thread(() -> {
                String healthJson = bridge.getAmbassadorLocalHealth();
                mainHandler.post(() -> {
                    try {
                        JSONObject health = new JSONObject(healthJson);
                        if (health.optBoolean("available", false)) {
                            String name = health.optString("name", "Ambassador");
                            String model = health.optString("model", "local model");
                            // Step 2: Show confirmation dialog BEFORE exchanging credentials
                            showPairingConfirmation(name, model);
                        } else {
                            showManualPairingDialog("Ambassador is not running. Start Termux first.");
                        }
                    } catch (JSONException e) {
                        showManualPairingDialog("Could not reach Ambassador.");
                    }
                });
            }).start();
        });
    }

    private void showPairingConfirmation(String name, String model) {
        new AlertDialog.Builder(this)
                .setTitle("Connect to " + name + "?")
                .setMessage(name + " (" + model + ") is running on this device.\n\n"
                        + "Connecting will create an encrypted credential stored in "
                        + "Android Keystore. Ambassador will be able to process your "
                        + "messages locally.\n\nNo data leaves this device.")
                .setPositiveButton("Connect", (dialog, which) -> {
                    // Step 3: User approved — exchange nonce for bearer token
                    Toast.makeText(this, "Connecting...", Toast.LENGTH_SHORT).show();
                    new Thread(() -> {
                        String result = bridge.autoPair();
                        mainHandler.post(() -> {
                            try {
                                JSONObject res = new JSONObject(result);
                                if (res.optBoolean("paired", false)) {
                                    Toast.makeText(this,
                                            "Connected to " + res.optString("name", "Ambassador"),
                                            Toast.LENGTH_LONG).show();
                                    if (webView != null) {
                                        webView.evaluateJavascript(
                                                "if(typeof onPairingChanged==='function') onPairingChanged(true);",
                                                null);
                                    }
                                } else {
                                    Toast.makeText(this,
                                            res.optString("error", "Connection failed"),
                                            Toast.LENGTH_LONG).show();
                                }
                            } catch (JSONException e) {
                                Toast.makeText(this, "Connection failed", Toast.LENGTH_SHORT).show();
                            }
                        });
                    }).start();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void showManualPairingDialog(String reason) {
        EditText input = new EditText(this);
        input.setHint("Paste Ambassador auth token");
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        input.setPadding(48, 32, 48, 32);

        new AlertDialog.Builder(this)
                .setTitle("Manual Pairing")
                .setMessage(reason + "\n\nIn Termux, run:\ncat ~/.ambassador/local_auth_token\n\nCopy and paste below.")
                .setView(input)
                .setPositiveButton("Pair", (dialog, which) -> {
                    String token = input.getText().toString().trim();
                    if (token.isEmpty()) {
                        Toast.makeText(this, "Token cannot be empty", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    new Thread(() -> {
                        String pairResult = bridge.pairWithAmbassador(token);
                        mainHandler.post(() -> {
                            try {
                                android.content.ClipboardManager cm = (android.content.ClipboardManager)
                                        getSystemService(CLIPBOARD_SERVICE);
                                if (cm != null) cm.clearPrimaryClip();
                            } catch (Exception ignored) {}
                            try {
                                JSONObject res = new JSONObject(pairResult);
                                boolean ok = res.optBoolean("paired", false);
                                Toast.makeText(this,
                                        ok ? "Paired with Ambassador" : res.optString("error", "Pairing failed"),
                                        Toast.LENGTH_LONG).show();
                                if (ok && webView != null) {
                                    webView.evaluateJavascript(
                                            "if(typeof onPairingChanged==='function') onPairingChanged(true);", null);
                                }
                            } catch (JSONException ignored) {
                                Toast.makeText(this, "Pairing failed", Toast.LENGTH_SHORT).show();
                            }
                        });
                    }).start();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    // Single authoritative swipe handler — no GestureDetector, no duplicate paths.
    // Tracks DOWN→UP displacement and fires exactly once per gesture.
    private float swipeDownX = 0;
    private float swipeDownY = 0;

    private void setupSwipeDetector() {
        // No-op — swipe is handled entirely in dispatchTouchEvent below.
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                swipeDownX = event.getX();
                swipeDownY = event.getY();
                break;
            case MotionEvent.ACTION_UP:
                float dx = event.getX() - swipeDownX;
                float dy = event.getY() - swipeDownY;
                // Horizontal swipe: page navigation (only when drawer is closed)
                if (Math.abs(dx) > Math.abs(dy) * 1.5f && Math.abs(dx) > 100) {
                    webView.evaluateJavascript(
                            "(function(){" +
                            "if(typeof _drawerOpen!=='undefined'&&_drawerOpen) return;" +
                            "if(typeof goToPage==='function'&&typeof window.currentPage!=='undefined')" +
                            "goToPage(window.currentPage" + (dx < 0 ? "+1" : "-1") + ");" +
                            "})()", null);
                }
                // Vertical swipe up: open drawer ONLY from home page (page 0)
                // and only when not already scrolling content
                else if (dy < -180 && Math.abs(dy) > Math.abs(dx) * 2f) {
                    webView.evaluateJavascript(
                            "if(typeof openDrawer==='function'&&window.currentPage===0&&!window._drawerOpen)" +
                            " openDrawer();", null);
                }
                // Vertical swipe down: close drawer ONLY when at scroll top
                else if (dy > 180 && Math.abs(dy) > Math.abs(dx) * 2f) {
                    webView.evaluateJavascript(
                            "if(typeof closeDrawer==='function'&&window._drawerOpen" +
                            "&&document.getElementById('android-drawer').scrollTop<10)" +
                            " closeDrawer();", null);
                }
                break;
        }
        return super.dispatchTouchEvent(event);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        // Handle voice recognition result
        if (requestCode == 42 && resultCode == RESULT_OK && data != null) {
            java.util.ArrayList<String> results = data.getStringArrayListExtra(
                    android.speech.RecognizerIntent.EXTRA_RESULTS);
            if (results != null && !results.isEmpty()) {
                String text = results.get(0);
                // Send the recognized text to the WebView search bar
                if (webView != null) {
                    String jsonText = org.json.JSONObject.quote(text);
                    webView.evaluateJavascript(
                            "if(typeof onVoiceResult==='function') onVoiceResult(" + jsonText + ");",
                            null);
                }
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQUEST_RECORD_AUDIO) {
            if (grantResults.length > 0 &&
                    grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                // Permission granted — start the voice session
                startVoiceSession();
            } else {
                Toast.makeText(this, "Microphone permission required for voice commands",
                        Toast.LENGTH_SHORT).show();
                notifyVoiceState("unavailable", "Microphone permission denied");
            }
        }
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // No external command processing — the HOME activity does not accept
        // command extras from external callers. Test commands use
        // dispatchInternalCommand() via the bridge or instrumentation.
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.evaluateJavascript(
                    "if(typeof refreshAll==='function') refreshAll();", null);
        }
    }

    /**
     * Internal-only command dispatch. Package-private: callable only from
     * AnomalyBridge (same package) or instrumentation tests. NOT reachable
     * from external intents. Length-bounded with page readiness check.
     */
    static final int MAX_COMMAND_LENGTH = 500;

    void dispatchInternalCommand(String command) {
        if (command == null || command.isEmpty() || webView == null) return;
        if (command.length() > MAX_COMMAND_LENGTH) return;

        String jsonCommand = org.json.JSONObject.quote(command);
        String js = "if(typeof handleInput==='function') handleInput(" + jsonCommand + ",'command');";

        if (pageReady) {
            mainHandler.post(() -> webView.evaluateJavascript(js, null));
        } else {
            final int[] attempts = {0};
            Runnable checkReady = new Runnable() {
                @Override public void run() {
                    if (pageReady) {
                        webView.evaluateJavascript(js, null);
                    } else if (attempts[0]++ < 20) {
                        mainHandler.postDelayed(this, 250);
                    }
                }
            };
            mainHandler.postDelayed(checkReady, 250);
        }
    }

    /**
     * Package-private JS evaluator for instrumentation tests.
     * Posts to the main thread when the page is ready; retries for up to 10 s.
     * NOT reachable from external callers — same-package only.
     */
    void evaluateJs(String js, android.webkit.ValueCallback<String> callback) {
        if (webView == null) return;
        if (pageReady) {
            mainHandler.post(() -> webView.evaluateJavascript(js, callback));
        } else {
            final int[] attempts = {0};
            Runnable checkReady = new Runnable() {
                @Override public void run() {
                    if (pageReady) {
                        webView.evaluateJavascript(js, callback);
                    } else if (attempts[0]++ < 40) {
                        mainHandler.postDelayed(this, 250);
                    }
                }
            };
            mainHandler.postDelayed(checkReady, 250);
        }
    }

    // ── Continuous voice session ───────────────────────────────────

    /**
     * Start a continuous voice session. The recognizer listens, delivers
     * results, and auto-restarts until stopVoiceSession() is called.
     * Each utterance is routed through handleInput() — same path as typed input.
     * Called from JS via: callNativeIfAvailable('startVoiceSession', {})
     */
    private static final int PERMISSION_REQUEST_RECORD_AUDIO = 100;

    void startVoiceSession() {
        if (voiceSessionActive) return;
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Toast.makeText(this, "Speech recognition not available", Toast.LENGTH_SHORT).show();
            notifyVoiceState("unavailable", "Speech recognition not available on this device");
            return;
        }

        // Check and request RECORD_AUDIO permission
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(
                    new String[]{android.Manifest.permission.RECORD_AUDIO},
                    PERMISSION_REQUEST_RECORD_AUDIO);
            return;
        }

        voiceSessionActive = true;
        voiceShouldRestart = true;
        isListening = false;
        voiceSessionGeneration++;
        // Cancel any pending restarts from a previous session
        if (pendingRestart != null) {
            mainHandler.removeCallbacks(pendingRestart);
            pendingRestart = null;
        }
        // Don't notify "listening" here — wait for onReadyForSpeech callback
        // to avoid duplicate state notifications that cause UI blinking

        if (speechRecognizer == null) {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) {
                    android.util.Log.d("Anomaly01-Voice", "onReadyForSpeech");
                    lastPartialResult = ""; // fresh cycle
                    notifyVoiceState("listening", null);
                }
                @Override public void onBeginningOfSpeech() {
                    android.util.Log.d("Anomaly01-Voice", "onBeginningOfSpeech");
                    notifyVoiceState("hearing", null);
                }
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {
                    android.util.Log.d("Anomaly01-Voice", "onEndOfSpeech");
                    notifyVoiceState("processing", null);
                }
                @Override
                public void onError(int error) {
                    android.util.Log.d("Anomaly01-Voice",
                            "onError code=" + error + " partial=" + lastPartialResult.length());
                    isListening = false;

                    // Promote last partial result if we had speech but no final result
                    if (!lastPartialResult.isEmpty()) {
                        android.util.Log.d("Anomaly01-Voice",
                                "promoting partial on error " + error);
                        String promoted = lastPartialResult;
                        lastPartialResult = "";
                        deliverToTranscript(promoted);
                        return; // deliverToTranscript schedules restart
                    }

                    if (error == SpeechRecognizer.ERROR_NO_MATCH ||
                        error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        // True silence — no partial, no final
                        scheduleVoiceRestart();
                    } else {
                        notifyVoiceState("error", "Recognition error: " + error);
                        scheduleVoiceRestart();
                    }
                }
                @Override
                public void onResults(Bundle results) {
                    isListening = false;
                    java.util.ArrayList<String> matches = results.getStringArrayList(
                            SpeechRecognizer.RESULTS_RECOGNITION);
                    android.util.Log.d("Anomaly01-Voice",
                            "onResults count=" + (matches != null ? matches.size() : 0));
                    if (matches != null && !matches.isEmpty()) {
                        lastPartialResult = ""; // clear — final result supersedes
                        deliverToTranscript(matches.get(0));
                    } else if (!lastPartialResult.isEmpty()) {
                        // onResults fired but empty — promote last partial
                        android.util.Log.d("Anomaly01-Voice",
                                "promoting partial (empty onResults)");
                        String promoted = lastPartialResult;
                        lastPartialResult = "";
                        deliverToTranscript(promoted);
                    } else {
                        scheduleVoiceRestart();
                    }
                }
                @Override
                public void onPartialResults(Bundle partialResults) {
                    java.util.ArrayList<String> partial = partialResults.getStringArrayList(
                            SpeechRecognizer.RESULTS_RECOGNITION);
                    if (partial != null && !partial.isEmpty()) {
                        String text = partial.get(0);
                        if (text != null && !text.trim().isEmpty()) {
                            lastPartialResult = text.trim();
                            android.util.Log.d("Anomaly01-Voice",
                                    "onPartialResults len=" + lastPartialResult.length());
                            notifyVoicePartial(lastPartialResult);
                        }
                    }
                }
                @Override public void onEvent(int eventType, Bundle params) {}
            });
        }
        startListening();

        // Initialize TTS with utterance completion listener
        if (tts == null) {
            tts = new TextToSpeech(this, status -> {
                ttsReady = (status == TextToSpeech.SUCCESS);
                if (ttsReady) {
                    tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) {
                            // TTS is speaking — cancel fallback timer, we'll
                            // restart after onDone instead
                            if (pendingRestart != null) {
                                mainHandler.removeCallbacks(pendingRestart);
                                pendingRestart = null;
                            }
                        }
                        @Override public void onDone(String utteranceId) {
                            // TTS finished — restart listening now (replaces
                            // the cancelled fallback timer)
                            final int gen = voiceSessionGeneration;
                            if (voiceShouldRestart && gen == voiceSessionGeneration) {
                                mainHandler.post(() -> {
                                    if (gen == voiceSessionGeneration) {
                                        isListening = false;
                                        startListening();
                                    }
                                });
                            }
                        }
                        @Override public void onError(String utteranceId) {
                            // TTS failed — restart listening
                            final int gen = voiceSessionGeneration;
                            if (voiceShouldRestart && gen == voiceSessionGeneration) {
                                mainHandler.post(() -> {
                                    if (gen == voiceSessionGeneration) {
                                        isListening = false;
                                        startListening();
                                    }
                                });
                            }
                        }
                    });
                }
            });
        }
    }

    private boolean isListening = false;
    private Runnable pendingRestart = null;
    private String lastPartialResult = ""; // tracks partial text for promotion

    /** Vocabulary biasing phrases loaded from the JS directory. */
    private java.util.ArrayList<String> biasingPhrases = null;

    /** Load biasing phrases from the WebView's directory. Called once at session start. */
    private void loadBiasingPhrases() {
        if (biasingPhrases != null || webView == null) return;
        biasingPhrases = new java.util.ArrayList<>();
        // Core vocabulary that Google Speech commonly misrecognizes
        java.util.Collections.addAll(biasingPhrases,
                "Aletheia", "Aletheia-6", "Setu", "Aster", "Vesper", "Ambassador",
                "ChatGPT", "Cohabitation", "0ural1", "Anomaly",
                "Last of the Real Estate", "Channel 01", "CoBox",
                "Work Hub", "Feed", "Market", "Messages");
    }

    private void startListening() {
        if (!voiceSessionActive || speechRecognizer == null || isListening) return;
        isListening = true;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 3000);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000);
        // Note: DICTATION_MODE removed — it prevented onResults on Samsung SODA.

        // Vocabulary biasing (API 33+ / Android 13+)
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            loadBiasingPhrases();
            if (biasingPhrases != null && !biasingPhrases.isEmpty()) {
                intent.putStringArrayListExtra("android.speech.extra.BIASING_STRINGS", biasingPhrases);
            }
        }

        try {
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            isListening = false;
        }
    }

    /**
     * Central restart scheduler. All restart paths (TTS onDone, recognition
     * onError, fallback timer) funnel through here. Cancels any pending
     * restart before scheduling a new one. Generation-checked.
     */
    private void scheduleVoiceRestart() {
        if (!voiceShouldRestart) return;
        final int gen = voiceSessionGeneration;

        // Cancel any existing pending restart
        if (pendingRestart != null) {
            mainHandler.removeCallbacks(pendingRestart);
        }

        // TTS onDone will call this again with a shorter delay.
        // This fallback ensures we restart even without TTS.
        pendingRestart = () -> {
            pendingRestart = null;
            if (gen == voiceSessionGeneration && voiceShouldRestart) {
                isListening = false;
                startListening();
            }
        };
        mainHandler.postDelayed(pendingRestart, 3000);
    }

    /**
     * Stop the continuous voice session.
     */
    void stopVoiceSession() {
        voiceSessionActive = false;
        voiceShouldRestart = false;
        isListening = false;
        voiceSessionGeneration++; // invalidate all pending callbacks
        // Cancel any pending restart
        if (pendingRestart != null) {
            mainHandler.removeCallbacks(pendingRestart);
            pendingRestart = null;
        }
        if (speechRecognizer != null) {
            try { speechRecognizer.stopListening(); } catch (Exception ignored) {}
        }
        notifyVoiceState("idle", null);
    }

    /**
     * Deliver a recognized utterance to the JS transcript accumulator.
     * During a voice session, text is ONLY accumulated — never executed.
     * Execution happens only when the user taps "Done" then "Execute".
     */
    private void deliverToTranscript(String utterance) {
        if (utterance == null || webView == null) return;
        String lower = utterance.toLowerCase().trim();

        // Session control: "done" / "stop" finalizes the voice session
        if (lower.equals("done") || lower.equals("that's all") ||
            lower.equals("i'm done") || lower.equals("finish") ||
            lower.equals("stop")) {
            mainHandler.post(() -> webView.evaluateJavascript(
                    "if(typeof stopListening==='function') stopListening();" +
                    "else if(typeof finishListening==='function') finishListening();", null));
            return;
        }
        if (lower.matches("(?:quit|exit)\\s*(?:listening)?") ||
            lower.equals("never mind") || lower.equals("cancel")) {
            mainHandler.post(() -> webView.evaluateJavascript(
                    "if(typeof cancelVoice==='function') cancelVoice();" +
                    "else { if(typeof setState==='function') setState('idle'); }", null));
            return;
        }

        // Deliver text to whichever JS interface is loaded.
        // In toggle mode (Ash's interface), accumulate via onVoiceResult.
        // The user taps Stop when done — only then is the full text processed.
        String jsonText = org.json.JSONObject.quote(utterance);
        mainHandler.post(() -> webView.evaluateJavascript(
                "if(typeof onVoiceResult==='function') onVoiceResult(" + jsonText + ");" +
                "else if(typeof appendTranscript==='function') appendTranscript(" + jsonText + ");",
                null));

        // Restart to capture the next utterance in the same session.
        // Without DICTATION_MODE the recognizer ends after each result,
        // so we restart to maintain continuous listening.
        scheduleVoiceRestart();
    }

    /**
     * Speak feedback if TTS is ready. Used for command confirmations.
     */
    void speak(String text) {
        if (ttsReady && tts != null) {
            tts.speak(text, TextToSpeech.QUEUE_ADD, null, "anomaly_feedback");
        }
    }

    /** Notify JS of voice session state changes. */
    private void notifyVoiceState(String state, String detail) {
        if (webView == null) return;
        String jsonState = org.json.JSONObject.quote(state);
        String jsonDetail = detail != null ? org.json.JSONObject.quote(detail) : "null";
        mainHandler.post(() -> webView.evaluateJavascript(
                "if(typeof onVoiceState==='function') onVoiceState(" + jsonState + "," + jsonDetail + ");",
                null));
    }

    /** Notify JS of partial recognition results for live display. */
    private void notifyVoicePartial(String partial) {
        if (webView == null) return;
        String jsonPartial = org.json.JSONObject.quote(partial);
        mainHandler.post(() -> webView.evaluateJavascript(
                "if(typeof onVoicePartial==='function') onVoicePartial(" + jsonPartial + ");",
                null));
    }

    @Override
    protected void onDestroy() {
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        if (tts != null) {
            tts.shutdown();
            tts = null;
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
