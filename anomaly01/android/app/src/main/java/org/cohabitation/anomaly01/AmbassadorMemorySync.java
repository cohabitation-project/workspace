package org.cohabitation.anomaly01;

import android.content.Context;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Synchronizes the Ambassador's memory between the phone and network nodes.
 *
 * Design principles:
 *   1. APPEND-ONLY: no write is ever deleted. Conflicting records are kept
 *      with attribution (which node wrote them, under which lease generation).
 *   2. ATTRIBUTION: every memory record carries source (phone/dell/etc.),
 *      generation (lease generation when written), and timestamp.
 *   3. REVISION HISTORY: corrections create new revisions, not overwrites.
 *      The original and all revisions are preserved.
 *   4. PHONE AUTHORITY: when conflicts exist between phone and network
 *      records for the same subject, the phone's version is authoritative
 *      unless the user explicitly accepts the network version.
 *
 * Memory record schema (extends ambassador_memory.py):
 *   {
 *     "id": "m123",
 *     "text": "...",
 *     "kind": "own|shared|experience|teaching|library",
 *     "author": "Ambassador",
 *     "source_node": "phone" | "dell-optiplex",
 *     "lease_generation": 42,
 *     "created": "2026-12-26T...",
 *     "synced_at": "2026-12-26T..." | null,
 *     "revisions": [
 *       { "rev": 1, "text": "...", "author": "Ambassador", "source_node": "phone", "ts": "..." },
 *       { "rev": 2, "text": "...", "author": "Ambassador", "source_node": "dell", "ts": "..." }
 *     ]
 *   }
 *
 * Sync protocol:
 *   1. Phone acquires lease (or reclaims it)
 *   2. Phone requests all records written since its last sync
 *      GET /adin/ambassador/memory/since?ts=<last_sync>&generation_min=<last_gen>
 *   3. For each new record:
 *      - If it's a new ID: accept it (append to local DB)
 *      - If it's a revision of an existing record: append the revision
 *      - If it conflicts with a local write: keep both, mark for review
 *   4. Phone uploads any locally-written records that the network hasn't seen
 *      POST /adin/ambassador/memory/sync { records: [...] }
 *   5. Update sync timestamp
 *
 * This class handles the phone side. The network node (Dell) stores records
 * in the same format via the ADIN orchestrator's memory API.
 */
public class AmbassadorMemorySync {

    private static final String TAG = "AmbassadorMemorySync";

    private final Context context;
    private final String orchestratorUrl;
    private final String clientToken;

    public AmbassadorMemorySync(Context context, String orchestratorUrl, String clientToken) {
        this.context = context;
        this.orchestratorUrl = orchestratorUrl;
        this.clientToken = clientToken;
    }

    /**
     * Sync memory after lease reclaim.
     *
     * @param leaseGeneration current lease generation
     * @param lastSyncTimestamp last time we synced (ISO string or null)
     * @return sync result with counts of accepted, conflicting, and uploaded records
     */
    public SyncResult syncAfterReclaim(long leaseGeneration, String lastSyncTimestamp) {
        SyncResult result = new SyncResult();

        try {
            // Step 1: Fetch records written by network nodes since our last sync
            String path = "/adin/ambassador/memory/since";
            if (lastSyncTimestamp != null) path += "?since=" + lastSyncTimestamp;

            JSONObject response = httpGet(path);
            if (response == null) {
                result.error = "Cannot reach orchestrator";
                return result;
            }

            JSONArray networkRecords = response.optJSONArray("records");
            if (networkRecords == null || networkRecords.length() == 0) {
                result.nothingToSync = true;
                return result;
            }

            // Step 2: Process each record
            for (int i = 0; i < networkRecords.length(); i++) {
                JSONObject record = networkRecords.getJSONObject(i);
                String id = record.optString("id");
                String sourceNode = record.optString("source_node", "unknown");
                long gen = record.optLong("lease_generation", 0);

                // Skip records from our own node (already have them)
                if ("phone".equals(sourceNode)) {
                    result.skipped++;
                    continue;
                }

                // Check if we have a local version
                boolean localExists = localRecordExists(id);

                if (!localExists) {
                    // New record from network — accept it
                    acceptNetworkRecord(record);
                    result.accepted++;
                } else {
                    // Existing record — check for conflict
                    JSONObject local = getLocalRecord(id);
                    if (local != null) {
                        // Append as a revision, preserving both versions
                        appendRevision(id, record);
                        result.revised++;
                    }
                }
            }

            // Step 3: Upload our local records that the network hasn't seen
            JSONArray localUploads = getUnsynced();
            if (localUploads != null && localUploads.length() > 0) {
                JSONObject uploadBody = new JSONObject();
                uploadBody.put("records", localUploads);
                uploadBody.put("source_node", "phone");
                uploadBody.put("lease_generation", leaseGeneration);
                httpPost("/adin/ambassador/memory/sync", uploadBody);
                result.uploaded = localUploads.length();
            }

            result.success = true;

        } catch (Exception e) {
            Log.e(TAG, "Sync error", e);
            result.error = e.getMessage();
        }

        return result;
    }

    // ── Local database operations (stubs — to be wired to Room) ──

    private boolean localRecordExists(String id) {
        // TODO: query FamiliarityDatabase or a new Ambassador memory table
        return false;
    }

    private JSONObject getLocalRecord(String id) {
        // TODO: read from local database
        return null;
    }

    private void acceptNetworkRecord(JSONObject record) {
        // TODO: insert into local database with attribution
        Log.d(TAG, "Accept: " + record.optString("id") +
                " from " + record.optString("source_node"));
    }

    private void appendRevision(String id, JSONObject networkRecord) {
        // TODO: add revision to existing record, preserving both versions
        Log.d(TAG, "Revise: " + id + " from " + networkRecord.optString("source_node"));
    }

    private JSONArray getUnsynced() {
        // TODO: query local records where synced_at is null
        return new JSONArray();
    }

    // ── HTTP helpers ─────────────────────────────────────────────

    private JSONObject httpGet(String path) {
        try {
            java.net.URL url = new java.net.URL(orchestratorUrl + path);
            java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
            conn.setRequestProperty("Authorization", "Bearer " + clientToken);
            conn.setRequestProperty("Accept", "application/json");
            conn.setConnectTimeout(5_000);
            conn.setReadTimeout(10_000);
            int code = conn.getResponseCode();
            if (code == 200) {
                java.io.BufferedReader r = new java.io.BufferedReader(
                        new java.io.InputStreamReader(conn.getInputStream(), java.nio.charset.StandardCharsets.UTF_8));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = r.readLine()) != null) sb.append(line);
                conn.disconnect();
                return new JSONObject(sb.toString());
            }
            conn.disconnect();
        } catch (Exception e) {
            Log.d(TAG, "GET " + path + " failed: " + e.getMessage());
        }
        return null;
    }

    private void httpPost(String path, JSONObject body) {
        try {
            java.net.URL url = new java.net.URL(orchestratorUrl + path);
            java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Authorization", "Bearer " + clientToken);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);
            conn.setConnectTimeout(5_000);
            conn.setReadTimeout(10_000);
            conn.getOutputStream().write(body.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            conn.getResponseCode(); // consume response
            conn.disconnect();
        } catch (Exception e) {
            Log.d(TAG, "POST " + path + " failed: " + e.getMessage());
        }
    }

    /**
     * Result of a memory sync operation.
     */
    public static class SyncResult {
        public boolean success = false;
        public boolean nothingToSync = false;
        public int accepted = 0;   // new records from network
        public int revised = 0;    // existing records with new revisions
        public int skipped = 0;    // our own records seen on network
        public int uploaded = 0;   // local records sent to network
        public String error = null;

        @Override
        public String toString() {
            if (error != null) return "SyncResult(error=" + error + ")";
            if (nothingToSync) return "SyncResult(nothing to sync)";
            return "SyncResult(accepted=" + accepted + " revised=" + revised +
                    " uploaded=" + uploaded + " skipped=" + skipped + ")";
        }
    }
}
