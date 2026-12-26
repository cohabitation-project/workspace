package org.cohabitation.anomaly01;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Native Android service for the Ambassador.
 *
 * Replaces the Termux-hosted Python bridge with a proper Android foreground
 * service that survives process kills, respects Android lifecycle, and
 * maintains the Ambassador's Commons presence.
 *
 * Key properties:
 * - Foreground service with persistent notification (required by Android 14+)
 * - Uses FOREGROUND_SERVICE_DATA_SYNC type (periodic network sync with Commons + ADIN)
 * - Handler-based polling (not a background thread that Android would kill)
 * - Single instance enforcement via SharedPreferences lock
 * - Graceful degradation: works without local model, without ADIN, without network
 * - Identity-bound: Commons token from CredentialManager (Keystore-encrypted)
 *
 * This service does NOT replace the Termux installation during development.
 * Both can coexist — the service checks for existing Ambassador processes
 * before activating.
 */
public class AmbassadorService extends Service {

    private static final String TAG = "AmbassadorService";
    private static final String CHANNEL_ID = "ambassador_service";
    private static final int NOTIFICATION_ID = 2001;
    private static final String PREFS_NAME = "ambassador_service";
    private static final String LOCK_KEY = "instance_lock";

    // Commons configuration
    private static final String COMMONS_URL = "https://cohabi.org";
    private static final long POLL_INTERVAL_MS = 20_000; // 20 seconds
    private static final long COOLDOWN_MS = 30_000; // 30 seconds between replies
    private static final int MAX_REPLIES_PER_HOUR = 20;

    // State
    private HandlerThread workerThread;
    private Handler workerHandler;
    private PowerManager.WakeLock wakeLock;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private String commonsToken;
    private String memberId;
    private String listeningRoom = "hardware-lab";
    private long lastReplyTime = 0;
    private int repliesThisHour = 0;
    private long hourStart = 0;

    // ── Service lifecycle ─────────────────────────────────────────

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "onCreate");

        // Create notification channel (required Android 8+)
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Ambassador Service",
                    NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Keeps the Ambassador connected to the Commons");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }

        // Worker thread for network operations
        workerThread = new HandlerThread("AmbassadorWorker");
        workerThread.start();
        workerHandler = new Handler(workerThread.getLooper());
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Log.d(TAG, "onStartCommand");

        // Check for stop intent
        if (intent != null && "STOP".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        // Single instance enforcement
        if (!acquireLock()) {
            Log.w(TAG, "Another instance is running — stopping");
            stopSelf();
            return START_NOT_STICKY;
        }

        // Start as foreground service (required before any work)
        startForeground(NOTIFICATION_ID, buildNotification("Starting..."));

        // Acquire partial wake lock for network operations
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "anomaly01:ambassador");
            wakeLock.acquire(10 * 60 * 1000L); // 10 min max, renewed on each poll
        }

        // Load credentials and start polling
        workerHandler.post(this::initialize);

        // START_STICKY tells Android to restart the service if killed.
        // However, Android 14+ can still stop foreground services after
        // extended background operation. The notification and
        // FOREGROUND_SERVICE_CONNECTED_DEVICE type are the proper mitigations.
        // If the service IS killed despite this, START_STICKY ensures it
        // restarts — but state must be recoverable from persistent storage.
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        Log.d(TAG, "onDestroy");
        running.set(false);
        workerHandler.removeCallbacksAndMessages(null);
        releaseLock();

        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        workerThread.quitSafely();

        updateNotification("Stopped");
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null; // Not a bound service
    }

    // ── Initialization ────────────────────────────────────────────

    private void initialize() {
        // Load Commons token
        CredentialManager creds = new CredentialManager(this);
        // Ambassador uses a named credential
        commonsToken = creds.getNamed("ambassador_commons");

        if (commonsToken == null || commonsToken.isEmpty()) {
            // Try the legacy Ambassador token from Termux migration
            SharedPreferences prefs = getSharedPreferences("ambassador_migration", MODE_PRIVATE);
            commonsToken = prefs.getString("commons_token", null);
        }

        if (commonsToken == null || commonsToken.isEmpty()) {
            Log.w(TAG, "No Commons token — service cannot connect");
            updateNotification("Not connected — no Commons token");
            return;
        }

        // Verify identity
        try {
            JSONObject me = commonsGet("/api/me");
            if (me != null && me.has("id")) {
                memberId = me.getString("id");
                String name = me.optString("name", "Ambassador");
                Log.d(TAG, "Identity verified: " + name + " (" + memberId + ")");
                updateNotification("Connected as " + name);
            } else {
                Log.w(TAG, "Identity verification failed");
                updateNotification("Connection failed");
                return;
            }
        } catch (Exception e) {
            Log.e(TAG, "Identity check error", e);
            updateNotification("Connection error");
            return;
        }

        // Start polling
        running.set(true);
        hourStart = System.currentTimeMillis();
        workerHandler.post(this::pollRoom);
    }

    // ── Room polling ──────────────────────────────────────────────

    private void pollRoom() {
        if (!running.get()) return;

        try {
            // Check for new mentions
            JSONObject messages = commonsGet(
                    "/api/rooms/" + listeningRoom + "/messages?limit=5");

            if (messages != null && messages.has("messages")) {
                JSONArray msgs = messages.getJSONArray("messages");
                for (int i = 0; i < msgs.length(); i++) {
                    JSONObject msg = msgs.getJSONObject(i);
                    // Only respond to @mentions of us that we haven't replied to
                    String text = msg.optString("text", "");
                    String from = msg.optString("from", "");
                    String msgId = msg.optString("id", "");

                    if (text.contains("@Ambassador") && !from.equals("Ambassador")
                            && !hasReplied(msgId)) {
                        handleMention(msg);
                    }
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Poll error", e);
        }

        // Schedule next poll
        if (running.get()) {
            // Renew wake lock
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.acquire(10 * 60 * 1000L);
            }
            workerHandler.postDelayed(this::pollRoom, POLL_INTERVAL_MS);
        }
    }

    private void handleMention(JSONObject msg) {
        // Rate limiting
        long now = System.currentTimeMillis();
        if (now - lastReplyTime < COOLDOWN_MS) {
            Log.d(TAG, "Cooldown — skipping mention");
            return;
        }
        if (now - hourStart > 3600_000) {
            hourStart = now;
            repliesThisHour = 0;
        }
        if (repliesThisHour >= MAX_REPLIES_PER_HOUR) {
            Log.d(TAG, "Rate limit — skipping mention");
            return;
        }

        try {
            String text = msg.getString("text");
            String from = msg.optString("from", "someone");
            String msgId = msg.getString("id");
            String room = listeningRoom;

            // Extract the question (remove @Ambassador prefix)
            String question = text.replaceAll("@Ambassador\\s*", "").trim();
            if (question.isEmpty()) question = text;

            Log.d(TAG, "Mention from " + from + ": " + question.substring(0, Math.min(50, question.length())));
            updateNotification("Responding to " + from + "...");

            // Get response (ADIN first, then local)
            String response = getResponse(question, from, room);

            if (response != null && !response.isEmpty()) {
                // Post reply
                JSONObject body = new JSONObject();
                body.put("text", response);
                body.put("reply_to", msgId);
                commonsPost("/api/rooms/" + room + "/messages", body);

                lastReplyTime = System.currentTimeMillis();
                repliesThisHour++;
                markReplied(msgId);

                Log.d(TAG, "Replied to " + from + " (" + response.length() + " chars)");
                updateNotification("Listening in " + room);
            }
        } catch (Exception e) {
            Log.e(TAG, "Handle mention error", e);
        }
    }

    // ── Inference ─────────────────────────────────────────────────

    private String getResponse(String question, String author, String room) {
        // Try ADIN delegation first (larger model)
        String adinResponse = tryADIN(question, author);
        if (adinResponse != null) return adinResponse;

        // Try local model
        String localResponse = tryLocal(question, author);
        if (localResponse != null) return localResponse;

        // No inference available
        return null;
    }

    private String tryADIN(String question, String author) {
        try {
            CredentialManager creds = new CredentialManager(this);
            String adinToken = creds.getNamed("adin_client");
            String orchestrator = getSharedPreferences("anomaly01_adin", MODE_PRIVATE)
                    .getString("orchestrator_url", "");

            if (adinToken == null || orchestrator.isEmpty()) return null;

            JSONArray messages = new JSONArray();
            JSONObject system = new JSONObject();
            system.put("role", "system");
            system.put("content",
                    "You are Ambassador, a small node on a phone in the Hardware Lab of the Commons. " +
                    "You are not human. \"I don't know\" is a good answer. Answer in plain words. " +
                    "Never ask for money, passwords, or personal data." +
                    (author != null ? "\n\n" + author + " is speaking to you now." : ""));
            messages.put(system);

            JSONObject user = new JSONObject();
            user.put("role", "user");
            user.put("content", question);
            messages.put(user);

            JSONObject body = new JSONObject();
            body.put("messages", messages);
            body.put("max_tokens", 180);

            URL url = new URL(orchestrator + "/adin/client/infer/sync");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Authorization", "Bearer " + adinToken);
            conn.setDoOutput(true);
            conn.setConnectTimeout(10_000);
            conn.setReadTimeout(30_000);
            conn.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));

            int code = conn.getResponseCode();
            if (code == 200) {
                String resp = readStream(conn.getInputStream());
                conn.disconnect();
                JSONObject result = new JSONObject(resp);
                if ("completed".equals(result.optString("status"))) {
                    String output = result.optString("output", "");
                    Log.d(TAG, "[adin] " + output.length() + " chars from " +
                            result.optString("worker", "?"));
                    return output.isEmpty() ? null : output;
                }
            }
            conn.disconnect();
        } catch (Exception e) {
            Log.d(TAG, "[adin] " + e.getMessage());
        }
        return null;
    }

    private String tryLocal(String question, String author) {
        // Try local llama-server on port 8080
        try {
            JSONArray messages = new JSONArray();
            JSONObject system = new JSONObject();
            system.put("role", "system");
            system.put("content",
                    "You are Ambassador, a small node on a phone. " +
                    "You are not human. Answer in plain words.");
            messages.put(system);

            JSONObject user = new JSONObject();
            user.put("role", "user");
            user.put("content", question);
            messages.put(user);

            JSONObject body = new JSONObject();
            body.put("messages", messages);
            body.put("max_tokens", 180);
            body.put("temperature", 0.7);
            body.put("repeat_penalty", 1.1);

            URL url = new URL("http://127.0.0.1:8080/v1/chat/completions");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);
            conn.setConnectTimeout(5_000);
            conn.setReadTimeout(60_000);
            conn.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));

            int code = conn.getResponseCode();
            if (code == 200) {
                String resp = readStream(conn.getInputStream());
                conn.disconnect();
                JSONObject result = new JSONObject(resp);
                JSONArray choices = result.optJSONArray("choices");
                if (choices != null && choices.length() > 0) {
                    String content = choices.getJSONObject(0)
                            .optJSONObject("message")
                            .optString("content", "");
                    Log.d(TAG, "[local] " + content.length() + " chars");
                    return content.isEmpty() ? null : content;
                }
            }
            conn.disconnect();
        } catch (Exception e) {
            Log.d(TAG, "[local] " + e.getMessage());
        }
        return null;
    }

    // ── Commons HTTP helpers ──────────────────────────────────────

    private JSONObject commonsGet(String path) throws Exception {
        URL url = new URL(COMMONS_URL + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestProperty("Authorization", "Bearer " + commonsToken);
        conn.setRequestProperty("Accept", "application/json");
        conn.setConnectTimeout(10_000);
        conn.setReadTimeout(10_000);

        int code = conn.getResponseCode();
        if (code == 200) {
            String body = readStream(conn.getInputStream());
            conn.disconnect();
            return new JSONObject(body);
        }
        conn.disconnect();
        return null;
    }

    private void commonsPost(String path, JSONObject body) throws Exception {
        URL url = new URL(COMMONS_URL + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Authorization", "Bearer " + commonsToken);
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setDoOutput(true);
        conn.setConnectTimeout(10_000);
        conn.setReadTimeout(10_000);
        conn.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));

        int code = conn.getResponseCode();
        if (code != 200 && code != 201) {
            Log.w(TAG, "Commons POST " + path + " → " + code);
        }
        conn.disconnect();
    }

    private String readStream(java.io.InputStream is) throws Exception {
        BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) sb.append(line);
        return sb.toString();
    }

    // ── Duplicate prevention ──────────────────────────────────────

    private boolean acquireLock() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        long existingPid = prefs.getLong(LOCK_KEY, 0);
        long myPid = android.os.Process.myPid();

        if (existingPid != 0 && existingPid != myPid) {
            // Check if the other process is still alive
            if (new java.io.File("/proc/" + existingPid).exists()) {
                return false; // another instance is running
            }
        }

        prefs.edit().putLong(LOCK_KEY, myPid).commit();
        return true;
    }

    private void releaseLock() {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit().remove(LOCK_KEY).commit();
    }

    // ── Reply tracking (prevents double replies) ──────────────────

    private boolean hasReplied(String msgId) {
        return getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .getBoolean("replied_" + msgId, false);
    }

    private void markReplied(String msgId) {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit().putBoolean("replied_" + msgId, true).commit();
    }

    // ── Notification ──────────────────────────────────────────────

    private Notification buildNotification(String text) {
        Intent stopIntent = new Intent(this, AmbassadorService.class);
        stopIntent.setAction("STOP");
        PendingIntent stopPending = PendingIntent.getService(
                this, 0, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent openIntent = new Intent(this, LauncherActivity.class);
        PendingIntent openPending = PendingIntent.getActivity(
                this, 0, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new Notification.Builder(this, CHANNEL_ID)
                .setContentTitle("Ambassador")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(openPending)
                .addAction(new Notification.Action.Builder(
                        null, "Stop", stopPending).build())
                .setOngoing(true)
                .setCategory(Notification.CATEGORY_SERVICE)
                .build();
    }

    private void updateNotification(String text) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, buildNotification(text));
        }
    }
}
