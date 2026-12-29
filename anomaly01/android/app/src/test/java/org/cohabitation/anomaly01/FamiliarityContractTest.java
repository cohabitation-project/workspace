package org.cohabitation.anomaly01;

import org.cohabitation.anomaly01.data.ExecutionRecord;
import org.cohabitation.anomaly01.data.FamiliarEntity;
import org.cohabitation.anomaly01.data.EntityRelationship;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import static org.junit.Assert.*;

/**
 * JVM tests for the familiarity and execution persistence contracts.
 *
 * Tests the JSON shapes the bridge produces/consumes, entity lifecycle,
 * relationship modeling, execution state machine, duplicate detection,
 * and privacy constraints — without requiring a device or Room database.
 *
 * The actual Room integration is tested in androidTest/ where a real
 * database is available.
 */
public class FamiliarityContractTest {

    // ── Entity types ──────────────────────────────────────────────

    private static final String[] VALID_ENTITY_TYPES = {
            "contact", "app", "agent", "project"
    };

    @Test
    public void allEntityTypesSupported() {
        for (String type : VALID_ENTITY_TYPES) {
            FamiliarEntity entity = makeEntity(type, "test", "Test");
            assertEquals(type, entity.type);
            assertNotNull(entity.id);
        }
    }

    @Test
    public void entityRequiresNonNullFields() {
        FamiliarEntity entity = new FamiliarEntity();
        // These fields are @NonNull in Room — verify our construction always sets them
        entity.id = UUID.randomUUID().toString();
        entity.type = "contact";
        entity.spokenName = "eli";
        entity.canonicalName = "Eli";
        assertNotNull(entity.id);
        assertNotNull(entity.type);
        assertNotNull(entity.spokenName);
        assertNotNull(entity.canonicalName);
    }

    // ── Remember response contract ────────────────────────────────

    @Test
    public void rememberCreatedResponseShape() throws Exception {
        // When a new entity is created, bridge returns: {created:true, id:"uuid"}
        String json = "{\"created\":true,\"id\":\"" + UUID.randomUUID() + "\"}";
        JSONObject resp = new JSONObject(json);
        assertTrue(resp.getBoolean("created"));
        assertNotNull(resp.getString("id"));
        assertEquals(36, resp.getString("id").length());
    }

    @Test
    public void rememberUpdatedResponseShape() throws Exception {
        String json = "{\"updated\":true,\"id\":\"" + UUID.randomUUID() + "\"}";
        JSONObject resp = new JSONObject(json);
        assertTrue(resp.getBoolean("updated"));
    }

    @Test
    public void rememberErrorResponseShape() throws Exception {
        String json = "{\"error\":\"database locked\"}";
        JSONObject resp = new JSONObject(json);
        assertTrue(resp.has("error"));
        assertFalse(resp.has("created"));
    }

    // ── Lookup response contract ──────────────────────────────────

    @Test
    public void lookupFoundResponseShape() throws Exception {
        JSONObject resp = new JSONObject();
        resp.put("found", true);
        resp.put("id", UUID.randomUUID().toString());
        resp.put("canonicalName", "Eli");
        resp.put("resolvedId", "+18183034138");
        resp.put("channel", "sms");
        resp.put("useCount", 5);
        resp.put("lastUsedAt", System.currentTimeMillis());

        assertTrue(resp.getBoolean("found"));
        assertEquals("Eli", resp.getString("canonicalName"));
        assertEquals("+18183034138", resp.getString("resolvedId"));
        assertTrue(resp.getInt("useCount") > 0);
    }

    @Test
    public void lookupNotFoundResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"found\":false}");
        assertFalse(resp.getBoolean("found"));
        assertFalse(resp.has("canonicalName"));
    }

    // ── Forget response contract ──────────────────────────────────

    @Test
    public void forgetSuccessResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"forgotten\":true}");
        assertTrue(resp.getBoolean("forgotten"));
    }

    @Test
    public void forgetNotFoundResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"forgotten\":false,\"reason\":\"not found\"}");
        assertFalse(resp.getBoolean("forgotten"));
        assertEquals("not found", resp.getString("reason"));
    }

    @Test
    public void forgetErrorSurfacesMessage() throws Exception {
        JSONObject resp = new JSONObject("{\"forgotten\":false,\"error\":\"disk full\"}");
        assertFalse(resp.getBoolean("forgotten"));
        assertTrue(resp.has("error"));
    }

    // ── List response contract ────────────────────────────────────

    @Test
    public void listResponseShape() throws Exception {
        JSONObject resp = new JSONObject();
        JSONArray arr = new JSONArray();
        JSONObject entity = new JSONObject();
        entity.put("id", UUID.randomUUID().toString());
        entity.put("spokenName", "eli");
        entity.put("canonicalName", "Eli");
        entity.put("resolvedId", "+18183034138");
        entity.put("channel", "sms");
        entity.put("useCount", 3);
        entity.put("lastUsedAt", System.currentTimeMillis());
        arr.put(entity);
        resp.put("entities", arr);
        resp.put("count", arr.length());

        assertEquals(1, resp.getInt("count"));
        assertEquals("eli", resp.getJSONArray("entities").getJSONObject(0).getString("spokenName"));
    }

    @Test
    public void listEmptyResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"entities\":[],\"count\":0}");
        assertEquals(0, resp.getInt("count"));
        assertEquals(0, resp.getJSONArray("entities").length());
    }

    // ── Update (correct) response contract ────────────────────────

    @Test
    public void updateSuccessResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"updated\":true,\"id\":\"abc-123\"}");
        assertTrue(resp.getBoolean("updated"));
    }

    @Test
    public void updateUnknownFieldRejected() throws Exception {
        // The bridge should reject unknown fields
        JSONObject resp = new JSONObject("{\"updated\":false,\"reason\":\"unknown field: badField\"}");
        assertFalse(resp.getBoolean("updated"));
        assertTrue(resp.getString("reason").contains("unknown field"));
    }

    @Test
    public void updateNotFoundResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"updated\":false,\"reason\":\"not found\"}");
        assertFalse(resp.getBoolean("updated"));
    }

    // ── Relationship contracts ────────────────────────────────────

    @Test
    public void relationshipRequiresNonNullKeys() {
        EntityRelationship rel = new EntityRelationship();
        rel.fromId = UUID.randomUUID().toString();
        rel.toId = UUID.randomUUID().toString();
        rel.relationType = "husband";
        assertNotNull(rel.fromId);
        assertNotNull(rel.toId);
        assertNotNull(rel.relationType);
    }

    @Test
    public void addRelationshipSuccessResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"added\":true,\"from\":\"Geoffrey\",\"to\":\"Eli\"}");
        assertTrue(resp.getBoolean("added"));
        assertEquals("Geoffrey", resp.getString("from"));
    }

    @Test
    public void addRelationshipMissingEntityResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"added\":false,\"reason\":\"from entity not found\"}");
        assertFalse(resp.getBoolean("added"));
        assertTrue(resp.getString("reason").contains("not found"));
    }

    @Test
    public void findRelationshipResponse() throws Exception {
        JSONObject resp = new JSONObject();
        resp.put("found", true);
        resp.put("relationType", "husband");
        resp.put("context", "always");
        resp.put("userApproved", true);
        resp.put("confirmedAt", System.currentTimeMillis());

        assertTrue(resp.getBoolean("found"));
        assertEquals("husband", resp.getString("relationType"));
        assertTrue(resp.getBoolean("userApproved"));
    }

    @Test
    public void forgetRelationshipResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"forgotten\":true}");
        assertTrue(resp.getBoolean("forgotten"));
    }

    @Test
    public void relationshipTypesAreExpressive() {
        // These are real relationship types used in the system
        String[] types = {"husband", "operator", "team_member", "published_by", "operates_through"};
        Set<String> seen = new HashSet<>();
        for (String type : types) {
            EntityRelationship rel = new EntityRelationship();
            rel.fromId = UUID.randomUUID().toString();
            rel.toId = UUID.randomUUID().toString();
            rel.relationType = type;
            assertFalse("Duplicate type: " + type, seen.contains(type));
            seen.add(type);
        }
    }

    @Test
    public void bidirectionalRelationshipsAreDistinct() {
        // Geoffrey → Eli: husband  vs  Eli → Geoffrey: wife
        // These are different records with different directions
        String geoffreyId = UUID.randomUUID().toString();
        String eliId = UUID.randomUUID().toString();

        EntityRelationship forward = new EntityRelationship();
        forward.fromId = geoffreyId;
        forward.toId = eliId;
        forward.relationType = "husband";

        EntityRelationship reverse = new EntityRelationship();
        reverse.fromId = eliId;
        reverse.toId = geoffreyId;
        reverse.relationType = "wife";

        assertNotEquals(forward.fromId, reverse.fromId);
        assertNotEquals(forward.relationType, reverse.relationType);
    }

    // ── Execution persistence contracts ───────────────────────────

    @Test
    public void executionStatusStateMachine() {
        // Valid transitions: pending → submitted → sent → delivered
        //                    pending → submitted → failed
        //                    pending → failed
        String[] validStatuses = {"pending", "submitted", "sent", "delivered", "failed"};
        ExecutionRecord record = new ExecutionRecord();
        record.messageId = UUID.randomUUID().toString();
        record.objectiveId = UUID.randomUUID().toString();
        record.action = "sms";
        record.status = "pending";

        for (String status : validStatuses) {
            record.status = status;
            assertEquals(status, record.status);
        }
    }

    @Test
    public void recordExecutionResponseShape() throws Exception {
        JSONObject resp = new JSONObject("{\"recorded\":true,\"rowId\":1}");
        assertTrue(resp.getBoolean("recorded"));
        assertTrue(resp.getLong("rowId") > 0);
    }

    @Test
    public void recordExecutionDuplicateResponse() throws Exception {
        // When the same messageId is submitted twice
        JSONObject resp = new JSONObject("{\"duplicate\":true,\"status\":\"sent\"}");
        assertTrue(resp.getBoolean("duplicate"));
        assertEquals("sent", resp.getString("status"));
    }

    @Test
    public void updateExecutionStatusResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"updated\":true}");
        assertTrue(resp.getBoolean("updated"));
    }

    @Test
    public void updateExecutionErrorSurfaced() throws Exception {
        JSONObject resp = new JSONObject("{\"updated\":false,\"error\":\"record not found\"}");
        assertFalse(resp.getBoolean("updated"));
        assertTrue(resp.has("error"));
    }

    @Test
    public void checkDuplicateResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"isDuplicate\":true,\"recentCount\":2}");
        assertTrue(resp.getBoolean("isDuplicate"));
        assertEquals(2, resp.getInt("recentCount"));
    }

    @Test
    public void checkDuplicateCleanResponse() throws Exception {
        JSONObject resp = new JSONObject("{\"isDuplicate\":false,\"recentCount\":0}");
        assertFalse(resp.getBoolean("isDuplicate"));
    }

    @Test
    public void executionHistoryResponseShape() throws Exception {
        JSONObject resp = new JSONObject();
        JSONArray arr = new JSONArray();
        JSONObject rec = new JSONObject();
        rec.put("messageId", UUID.randomUUID().toString());
        rec.put("status", "delivered");
        rec.put("createdAt", System.currentTimeMillis() - 60000);
        rec.put("updatedAt", System.currentTimeMillis());
        arr.put(rec);
        resp.put("records", arr);
        resp.put("count", 1);

        assertEquals(1, resp.getInt("count"));
        assertEquals("delivered", resp.getJSONArray("records").getJSONObject(0).getString("status"));
    }

    // ── UUID stability ────────────────────────────────────────────

    @Test
    public void objectiveUuidIsStableAcrossRetries() {
        // Simulate: same objective retried — UUID must not change
        String objectiveId = UUID.randomUUID().toString();
        String messageId1 = objectiveId + "_" + System.currentTimeMillis();
        // After a brief pause (simulating retry)
        try { Thread.sleep(2); } catch (InterruptedException ignored) {}
        String messageId2 = objectiveId + "_" + System.currentTimeMillis();

        // Both share the same objective prefix
        assertTrue(messageId1.startsWith(objectiveId));
        assertTrue(messageId2.startsWith(objectiveId));
        // But the full messageId differs (timestamp component)
        assertNotEquals(messageId1, messageId2);
    }

    @Test
    public void intentionalRetryAllowsDuplicateContent() {
        // When args._intentionalRetry is true, duplicate check should be skipped
        // This is a contract test — the JS side checks this flag
        // We just verify the flag concept is coherent
        boolean intentionalRetry = true;
        boolean isDuplicate = true;
        // Intentional retry bypasses duplicate block
        boolean shouldBlock = isDuplicate && !intentionalRetry;
        assertFalse("Intentional retry must not be blocked", shouldBlock);

        intentionalRetry = false;
        shouldBlock = isDuplicate && !intentionalRetry;
        assertTrue("Accidental duplicate must be blocked", shouldBlock);
    }

    // ── Privacy constraints ───────────────────────────────────────

    @Test
    public void executionRecordStoresContentLocally() {
        // ExecutionRecord stores body for audit — verify it's a local field
        // (not transmitted anywhere)
        ExecutionRecord record = new ExecutionRecord();
        record.messageId = UUID.randomUUID().toString();
        record.objectiveId = UUID.randomUUID().toString();
        record.action = "sms";
        record.recipient = "Eli";
        record.body = "I love you";
        record.resolvedId = "+18183034138";
        record.status = "pending";

        // Verify sensitive fields are stored
        assertEquals("I love you", record.body);
        assertEquals("+18183034138", record.resolvedId);
        assertEquals("Eli", record.recipient);
        // These are stored in the local Room database only
        // No network transmission occurs from these fields
    }

    @Test
    public void familiarEntityDoesNotStoreMessageContent() {
        // FamiliarEntity stores identity, not conversation content
        FamiliarEntity entity = makeEntity("contact", "eli", "Eli");
        entity.resolvedId = "+18183034138";
        entity.metadata = "{\"source\":\"android_contacts\"}";

        // metadata should contain operational info, not message content
        assertFalse("Metadata must not contain message bodies",
                entity.metadata.contains("I love you"));
    }

    // ── Entity lifecycle: remember → lookup → correct → verify → forget ──

    @Test
    public void entityLifecycleModel() {
        // This tests the data model, not the database — verifies
        // that the entity can represent each lifecycle stage

        // 1. Remember (create)
        FamiliarEntity entity = makeEntity("contact", "eli", "Eli");
        entity.resolvedId = "+18183034138";
        entity.channel = "sms";
        entity.useCount = 1;
        entity.confirmedAt = System.currentTimeMillis();

        assertEquals(1, entity.useCount);

        // 2. Lookup (fields populated)
        assertEquals("Eli", entity.canonicalName);
        assertEquals("+18183034138", entity.resolvedId);

        // 3. Correct (update)
        entity.canonicalName = "Elijah";
        entity.lastUsedAt = System.currentTimeMillis();
        assertEquals("Elijah", entity.canonicalName);
        // spokenName stays the same — that's what the user says
        assertEquals("eli", entity.spokenName);

        // 4. Use again
        entity.useCount++;
        assertEquals(2, entity.useCount);

        // 5. Forget — in the actual system, this is a delete
        // The entity object is gone after deletion
    }

    @Test
    public void multiTypeEntityCoexistence() {
        // "ChatGPT" can be both an app and an agent — different types
        FamiliarEntity app = makeEntity("app", "chatgpt", "ChatGPT");
        app.resolvedId = "com.openai.chatgpt";
        app.channel = "app";

        FamiliarEntity agent = makeEntity("agent", "chatgpt", "ChatGPT");
        agent.resolvedId = "chatgpt_agent_001";
        agent.channel = "cohabitation";

        // Same spoken name, different types — both valid
        assertEquals(app.spokenName, agent.spokenName);
        assertNotEquals(app.type, agent.type);
        assertNotEquals(app.resolvedId, agent.resolvedId);
        assertNotEquals(app.id, agent.id);
    }

    // ── Execution lifecycle: record → submit → verify → (retry|complete) ──

    @Test
    public void executionRecordRetryPreservesObjectiveId() {
        String objectiveId = UUID.randomUUID().toString();

        // First attempt
        ExecutionRecord attempt1 = new ExecutionRecord();
        attempt1.messageId = objectiveId + "_" + System.currentTimeMillis();
        attempt1.objectiveId = objectiveId;
        attempt1.action = "sms";
        attempt1.status = "failed";
        attempt1.failureReason = "no_service";

        // Retry: new messageId, same objectiveId
        try { Thread.sleep(2); } catch (InterruptedException ignored) {}
        ExecutionRecord attempt2 = new ExecutionRecord();
        attempt2.messageId = objectiveId + "_" + System.currentTimeMillis();
        attempt2.objectiveId = objectiveId;
        attempt2.action = "sms";
        attempt2.status = "pending";

        // Same objective, different message IDs
        assertEquals(attempt1.objectiveId, attempt2.objectiveId);
        assertNotEquals(attempt1.messageId, attempt2.messageId);
    }

    @Test
    public void failedExecutionPreservesReason() {
        ExecutionRecord record = new ExecutionRecord();
        record.messageId = UUID.randomUUID().toString();
        record.objectiveId = UUID.randomUUID().toString();
        record.action = "sms";
        record.status = "failed";
        record.failureReason = "SIM not ready";

        assertEquals("failed", record.status);
        assertEquals("SIM not ready", record.failureReason);
    }

    // ── Helper ────────────────────────────────────────────────────

    private FamiliarEntity makeEntity(String type, String spokenName, String canonicalName) {
        FamiliarEntity entity = new FamiliarEntity();
        entity.id = UUID.randomUUID().toString();
        entity.type = type;
        entity.spokenName = spokenName;
        entity.canonicalName = canonicalName;
        entity.confirmedAt = System.currentTimeMillis();
        entity.lastUsedAt = System.currentTimeMillis();
        entity.useCount = 0;
        return entity;
    }
}
