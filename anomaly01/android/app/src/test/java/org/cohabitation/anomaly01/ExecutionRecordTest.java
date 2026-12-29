package org.cohabitation.anomaly01;

import org.cohabitation.anomaly01.data.ExecutionRecord;
import org.cohabitation.anomaly01.data.FamiliarEntity;
import org.cohabitation.anomaly01.data.EntityRelationship;
import org.junit.Test;

import java.util.UUID;

import static org.junit.Assert.*;

/**
 * Unit tests for data model integrity — no device or database needed.
 * Tests UUID uniqueness, entity structure, and relationship modeling.
 */
public class ExecutionRecordTest {

    @Test
    public void uuidsAreUnique() {
        String id1 = UUID.randomUUID().toString();
        String id2 = UUID.randomUUID().toString();
        assertNotEquals("Two UUIDs must differ", id1, id2);
        assertEquals("UUID format", 36, id1.length());
        assertTrue("UUID contains hyphens", id1.contains("-"));
    }

    @Test
    public void executionRecordLifecycle() {
        ExecutionRecord record = new ExecutionRecord();
        record.messageId = UUID.randomUUID().toString();
        record.objectiveId = UUID.randomUUID().toString();
        record.action = "sms";
        record.recipient = "Eli";
        record.body = "I love you";
        record.status = "pending";
        record.createdAt = System.currentTimeMillis();

        assertEquals("pending", record.status);
        assertNotNull(record.messageId);
        assertNotNull(record.objectiveId);
        assertNotEquals(record.messageId, record.objectiveId);

        // Status transitions
        record.status = "submitted";
        assertEquals("submitted", record.status);

        record.status = "sent";
        assertEquals("sent", record.status);

        record.status = "delivered";
        assertEquals("delivered", record.status);
    }

    @Test
    public void executionRecordFailure() {
        ExecutionRecord record = new ExecutionRecord();
        record.messageId = UUID.randomUUID().toString();
        record.objectiveId = UUID.randomUUID().toString();
        record.action = "sms";
        record.status = "failed";
        record.failureReason = "no_service";

        assertEquals("failed", record.status);
        assertEquals("no_service", record.failureReason);
    }

    @Test
    public void familiarEntityTypes() {
        FamiliarEntity contact = new FamiliarEntity();
        contact.id = UUID.randomUUID().toString();
        contact.type = "contact";
        contact.spokenName = "Eli";
        contact.canonicalName = "Eli";
        contact.resolvedId = "+18183034138";
        contact.channel = "sms";

        FamiliarEntity app = new FamiliarEntity();
        app.id = UUID.randomUUID().toString();
        app.type = "app";
        app.spokenName = "ChatGPT";
        app.canonicalName = "ChatGPT";
        app.resolvedId = "com.openai.chatgpt";
        app.channel = "app";

        FamiliarEntity agent = new FamiliarEntity();
        agent.id = UUID.randomUUID().toString();
        agent.type = "agent";
        agent.spokenName = "Aletheia";
        agent.canonicalName = "Aletheia-6";
        agent.resolvedId = "a_mvwznd2w2z306173";
        agent.channel = "cohabitation";

        assertNotEquals(contact.id, app.id);
        assertEquals("contact", contact.type);
        assertEquals("app", app.type);
        assertEquals("agent", agent.type);
    }

    @Test
    public void entityRelationshipChain() {
        // Geoffrey → Eli: husband
        // Setu → anomaly-os: team_member
        // Claude → Setu: operates_through

        String geoffreyId = UUID.randomUUID().toString();
        String eliId = UUID.randomUUID().toString();
        String setuId = UUID.randomUUID().toString();
        String claudeId = UUID.randomUUID().toString();

        EntityRelationship husbandRel = new EntityRelationship();
        husbandRel.fromId = geoffreyId;
        husbandRel.toId = eliId;
        husbandRel.relationType = "husband";
        husbandRel.context = "always";
        husbandRel.userApproved = true;

        EntityRelationship operatesRel = new EntityRelationship();
        operatesRel.fromId = claudeId;
        operatesRel.toId = setuId;
        operatesRel.relationType = "operates_through";
        operatesRel.context = "cohabitation";
        operatesRel.userApproved = true;

        assertEquals("husband", husbandRel.relationType);
        assertEquals("operates_through", operatesRel.relationType);
        assertTrue(husbandRel.userApproved);
        assertEquals(geoffreyId, husbandRel.fromId);
        assertEquals(eliId, husbandRel.toId);
    }

    @Test
    public void staleRelationshipDetection() {
        EntityRelationship rel = new EntityRelationship();
        rel.fromId = UUID.randomUUID().toString();
        rel.toId = UUID.randomUUID().toString();
        rel.relationType = "team_member";
        rel.confirmedAt = System.currentTimeMillis();
        rel.expiresAt = System.currentTimeMillis() + 86400000; // 24 hours

        // Not stale yet
        assertTrue(rel.expiresAt > System.currentTimeMillis());

        // Simulate expiry
        rel.expiresAt = System.currentTimeMillis() - 1;
        assertTrue("Should be stale", rel.expiresAt < System.currentTimeMillis());
    }

    @Test
    public void messageIdUniquenessForDifferentMessages() {
        // Same recipient, different body → different messageId
        String recipient = "+18183034138";
        String body1 = "hello";
        String body2 = "goodbye";

        String id1 = generateContentBasedId(recipient, body1);
        String id2 = generateContentBasedId(recipient, body2);
        assertNotEquals("Different bodies must produce different IDs", id1, id2);

        // Same content at different times: hash prefix is the same,
        // timestamp differentiates. Sleep to ensure different ms.
        try { Thread.sleep(2); } catch (InterruptedException ignored) {}
        String id3 = generateContentBasedId(recipient, body1);
        assertNotEquals("Different timestamps produce unique IDs", id1, id3);
    }

    private String generateContentBasedId(String recipient, String body) {
        int bodyHash = 0;
        for (int i = 0; i < body.length(); i++) {
            bodyHash = ((bodyHash << 5) - bodyHash + body.charAt(i));
        }
        return "sms_" + recipient.replaceAll("\\D", "").substring(
                Math.max(0, recipient.replaceAll("\\D", "").length() - 4)) +
                "_" + Integer.toString(Math.abs(bodyHash), 36) +
                "_" + System.currentTimeMillis();
    }
}
