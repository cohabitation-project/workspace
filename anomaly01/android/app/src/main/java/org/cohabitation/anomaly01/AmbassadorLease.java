package org.cohabitation.anomaly01;

import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Ambassador identity lease — ensures exactly one node acts as the Ambassador
 * at any time across the ADIN network.
 *
 * Protocol:
 *   The lease is a record in the ADIN orchestrator:
 *   {
 *     "holder": "phone" | "dell-optiplex" | ...,
 *     "acquired_at": timestamp,
 *     "expires_at": timestamp,
 *     "generation": monotonic counter,
 *     "last_heartbeat": timestamp
 *   }
 *
 * Rules:
 *   1. The phone is the PREFERRED holder. If the phone acquires the lease,
 *      it holds it indefinitely (renewed by heartbeat).
 *   2. A network node (Dell) can acquire the lease ONLY when it has expired
 *      (phone offline for > TTL).
 *   3. When the phone comes back, it reclaims the lease. The Dell yields
 *      immediately — it does not finish pending work.
 *   4. The generation counter prevents stale writes: any action taken under
 *      an old generation is rejected.
 *   5. Memory writes during a Dell's tenure are tagged with the generation
 *      and source node. The phone reconciles on reclaim.
 *
 * Duplicate prevention:
 *   - Only the lease holder polls for @mentions
 *   - Only the lease holder posts replies
 *   - The generation counter tags every action
 *   - Acquiring a lease atomically invalidates the previous holder
 *
 * Conflict resolution:
 *   - Phone always wins (reclaim is unconditional)
 *   - Memory writes are append-only with attribution
 *   - No write is ever deleted — conflicts are resolved by keeping both
 *     versions with their source and generation
 *
 * This class manages the lease from the phone side. The Dell-side implementation
 * is a separate script that respects the same protocol.
 */
public class AmbassadorLease {

    private static final String TAG = "AmbassadorLease";
    private static final long LEASE_TTL_MS = 90_000; // 90 seconds
    private static final long HEARTBEAT_INTERVAL_MS = 30_000; // 30 seconds
    private static final String HOLDER_PHONE = "phone";

    private final String orchestratorUrl;
    private final String clientToken;

    private long generation = 0;
    private long acquiredAt = 0;
    private long expiresAt = 0;
    private boolean isHolder = false;

    public AmbassadorLease(String orchestratorUrl, String clientToken) {
        this.orchestratorUrl = orchestratorUrl;
        this.clientToken = clientToken;
    }

    /**
     * Acquire or reclaim the lease. The phone always succeeds.
     * Returns true if the lease is now held by this phone.
     */
    public boolean acquire() {
        try {
            JSONObject body = new JSONObject();
            body.put("holder", HOLDER_PHONE);
            body.put("force", true); // phone always reclaims

            JSONObject result = leaseRequest("POST", "/adin/ambassador/lease/acquire", body);
            if (result != null && result.optBoolean("acquired", false)) {
                generation = result.optLong("generation", 0);
                acquiredAt = System.currentTimeMillis();
                expiresAt = acquiredAt + LEASE_TTL_MS;
                isHolder = true;

                String previousHolder = result.optString("previous_holder", "none");
                if (!"none".equals(previousHolder) && !HOLDER_PHONE.equals(previousHolder)) {
                    Log.d(TAG, "Reclaimed lease from " + previousHolder +
                            " (gen " + generation + ")");
                }
                return true;
            }
            return false;
        } catch (Exception e) {
            Log.e(TAG, "Lease acquire failed: " + e.getMessage());
            // If we can't reach the orchestrator, assume we're the holder
            // (phone-preferred, offline operation)
            isHolder = true;
            return true;
        }
    }

    /**
     * Renew the lease. Must be called at HEARTBEAT_INTERVAL_MS.
     * Returns false if the lease was lost.
     */
    public boolean heartbeat() {
        if (!isHolder) return false;

        try {
            JSONObject body = new JSONObject();
            body.put("holder", HOLDER_PHONE);
            body.put("generation", generation);

            JSONObject result = leaseRequest("POST", "/adin/ambassador/lease/heartbeat", body);
            if (result != null && result.optBoolean("renewed", false)) {
                expiresAt = System.currentTimeMillis() + LEASE_TTL_MS;
                return true;
            }
            // Lease was taken by another node (shouldn't happen for phone)
            isHolder = false;
            return false;
        } catch (Exception e) {
            // Network error — keep the lease locally (phone-preferred)
            // The expiry will prevent the Dell from acting if we're just
            // temporarily disconnected
            expiresAt = System.currentTimeMillis() + LEASE_TTL_MS;
            return true;
        }
    }

    /**
     * Release the lease voluntarily (service stopping).
     */
    public void release() {
        if (!isHolder) return;

        try {
            JSONObject body = new JSONObject();
            body.put("holder", HOLDER_PHONE);
            body.put("generation", generation);

            leaseRequest("POST", "/adin/ambassador/lease/release", body);
        } catch (Exception e) {
            Log.d(TAG, "Lease release failed (will expire naturally): " + e.getMessage());
        }
        isHolder = false;
    }

    /**
     * Check the current lease state without modifying it.
     */
    public LeaseState check() {
        try {
            JSONObject result = leaseRequest("GET", "/adin/ambassador/lease", null);
            if (result != null) {
                return new LeaseState(
                        result.optString("holder", "none"),
                        result.optLong("generation", 0),
                        result.optLong("expires_at", 0),
                        result.optString("last_heartbeat", "")
                );
            }
        } catch (Exception e) {
            Log.d(TAG, "Lease check failed: " + e.getMessage());
        }
        return null;
    }

    public boolean isHolder() { return isHolder; }
    public long getGeneration() { return generation; }
    public long getHeartbeatInterval() { return HEARTBEAT_INTERVAL_MS; }

    // ── HTTP helper ──────────────────────────────────────────────

    private JSONObject leaseRequest(String method, String path, JSONObject body) throws Exception {
        URL url = new URL(orchestratorUrl + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("GET".equals(method) ? "GET" : "POST");
        conn.setRequestProperty("Authorization", "Bearer " + clientToken);
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setConnectTimeout(5_000);
        conn.setReadTimeout(5_000);

        if (body != null && !"GET".equals(method)) {
            conn.setDoOutput(true);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
        }

        int code = conn.getResponseCode();
        if (code == 200 || code == 201) {
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            conn.disconnect();
            return new JSONObject(sb.toString());
        }
        conn.disconnect();
        return null;
    }

    /**
     * Immutable snapshot of the current lease state.
     */
    public static class LeaseState {
        public final String holder;
        public final long generation;
        public final long expiresAt;
        public final String lastHeartbeat;

        public LeaseState(String holder, long generation, long expiresAt, String lastHeartbeat) {
            this.holder = holder;
            this.generation = generation;
            this.expiresAt = expiresAt;
            this.lastHeartbeat = lastHeartbeat;
        }

        public boolean isExpired() {
            return System.currentTimeMillis() > expiresAt;
        }
    }
}
