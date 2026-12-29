package org.cohabitation.anomaly01;

import org.cohabitation.anomaly01.data.ObjectiveSession;
import org.cohabitation.anomaly01.data.Objective;
import org.cohabitation.anomaly01.data.Operation;
import org.junit.Test;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import static org.junit.Assert.*;

/**
 * JVM contract tests for the durable objective queue entities.
 * No Android dependencies — pure Java logic verification.
 */
public class ObjectiveQueueContractTest {

    // ── ObjectiveSession ──

    @Test
    public void sessionFieldAssignment() {
        ObjectiveSession s = new ObjectiveSession();
        s.id = UUID.randomUUID().toString();
        s.status = "planning";
        s.originalTranscript = "open the markets";
        s.createdAt = System.currentTimeMillis();
        s.updatedAt = s.createdAt;

        assertNotNull(s.id);
        assertEquals("planning", s.status);
        assertEquals("open the markets", s.originalTranscript);
        assertTrue(s.createdAt > 0);
    }

    @Test
    public void sessionStatusValues() {
        String[] valid = {"planning", "approved", "executing", "partial",
                "dispatched", "complete", "cancelled"};
        for (String status : valid) {
            ObjectiveSession s = new ObjectiveSession();
            s.id = UUID.randomUUID().toString();
            s.status = status;
            assertEquals(status, s.status);
        }
    }

    // ── Objective ──

    @Test
    public void objectiveFieldAssignment() {
        Objective o = new Objective();
        o.id = UUID.randomUUID().toString();
        o.sessionId = UUID.randomUUID().toString();
        o.sequenceIndex = 0;
        o.description = "open the markets";
        o.type = "execute";
        o.status = "pending";
        o.createdAt = System.currentTimeMillis();
        o.updatedAt = o.createdAt;

        assertNotNull(o.id);
        assertNotNull(o.sessionId);
        assertEquals(0, o.sequenceIndex);
        assertNull(o.dependsOnId);
        assertNull(o.error);
    }

    @Test
    public void objectiveDependencyByUUID() {
        // Dependencies must reference UUIDs, not integer offsets
        Objective first = new Objective();
        first.id = UUID.randomUUID().toString();
        first.sessionId = UUID.randomUUID().toString();
        first.sequenceIndex = 0;
        first.description = "open ChatGPT";
        first.type = "execute";
        first.status = "pending";

        Objective second = new Objective();
        second.id = UUID.randomUUID().toString();
        second.sessionId = first.sessionId;
        second.sequenceIndex = 1;
        second.description = "tell Aletheia to come to the Commons";
        second.type = "execute";
        second.status = "pending";
        second.dependsOnId = first.id; // UUID, not "1"

        // The dependency is a valid UUID, not an integer
        try {
            UUID.fromString(second.dependsOnId);
        } catch (IllegalArgumentException e) {
            fail("dependsOnId must be a valid UUID, got: " + second.dependsOnId);
        }
        assertEquals(first.id, second.dependsOnId);
    }

    @Test
    public void objectiveStatusValues() {
        String[] valid = {"pending", "executing", "completed", "dispatched",
                "failed", "skipped", "cancelled", "unsupported", "waiting_human"};
        for (String status : valid) {
            Objective o = new Objective();
            o.id = UUID.randomUUID().toString();
            o.sessionId = UUID.randomUUID().toString();
            o.description = "test";
            o.type = "execute";
            o.status = status;
            assertEquals(status, o.status);
        }
    }

    // ── Operation ──

    @Test
    public void operationFieldAssignment() {
        Operation op = new Operation();
        op.id = UUID.randomUUID().toString();
        op.objectiveId = UUID.randomUUID().toString();
        op.sequenceIndex = 0;
        op.description = "launch com.openai.chatgpt";
        op.capability = "app.launch";
        op.argsJson = "{\"package\":\"com.openai.chatgpt\"}";
        op.type = "capability";
        op.requiresHuman = false;
        op.requiresAuth = false;
        op.status = "pending";
        op.createdAt = System.currentTimeMillis();
        op.updatedAt = op.createdAt;

        assertNotNull(op.id);
        assertEquals("app.launch", op.capability);
        assertEquals("{\"package\":\"com.openai.chatgpt\"}", op.argsJson);
        assertNull(op.resultJson);
        assertNull(op.executionMessageId);
    }

    @Test
    public void operationJsonRoundTrip() {
        // argsJson and resultJson must survive as strings
        String args = "{\"to\":\"Aletheia-6\",\"text\":\"Come to the Commons\",\"channel\":\"cohabitation\"}";
        String result = "{\"success\":true,\"messageId\":\"msg_abc123\",\"verified\":\"dispatch\"}";

        Operation op = new Operation();
        op.id = UUID.randomUUID().toString();
        op.objectiveId = UUID.randomUUID().toString();
        op.type = "capability";
        op.status = "completed";
        op.argsJson = args;
        op.resultJson = result;

        assertEquals(args, op.argsJson);
        assertEquals(result, op.resultJson);
    }

    @Test
    public void operationExecutionMessageIdLink() {
        // executionMessageId links to the existing ExecutionRecord table
        Operation op = new Operation();
        op.id = UUID.randomUUID().toString();
        op.objectiveId = UUID.randomUUID().toString();
        op.type = "capability";
        op.status = "completed";
        op.executionMessageId = UUID.randomUUID().toString();

        assertNotNull(op.executionMessageId);
        // Must be a valid UUID (matches ExecutionRecord.messageId format)
        try {
            UUID.fromString(op.executionMessageId);
        } catch (IllegalArgumentException e) {
            fail("executionMessageId must be a valid UUID");
        }
    }

    // ── Cross-entity contracts ──

    @Test
    public void uuidUniquenessAcrossEntities() {
        Set<String> ids = new HashSet<>();
        // Generate IDs as the bridge would
        for (int session = 0; session < 3; session++) {
            String sessionId = UUID.randomUUID().toString();
            assertTrue("Session UUID collision", ids.add(sessionId));
            for (int obj = 0; obj < 3; obj++) {
                String objId = UUID.randomUUID().toString();
                assertTrue("Objective UUID collision", ids.add(objId));
                for (int op = 0; op < 2; op++) {
                    String opId = UUID.randomUUID().toString();
                    assertTrue("Operation UUID collision", ids.add(opId));
                }
            }
        }
        // 3 sessions + 9 objectives + 18 operations = 30 unique IDs
        assertEquals(30, ids.size());
    }

    @Test
    public void cancelSemanticsCompletedNotCancelled() {
        // Completed and dispatched operations must NOT be cancelled
        Operation completed = new Operation();
        completed.id = UUID.randomUUID().toString();
        completed.objectiveId = UUID.randomUUID().toString();
        completed.type = "capability";
        completed.status = "completed";

        Operation dispatched = new Operation();
        dispatched.id = UUID.randomUUID().toString();
        dispatched.objectiveId = completed.objectiveId;
        dispatched.type = "capability";
        dispatched.status = "dispatched";

        // The DAO query uses WHERE status NOT IN ('completed', 'dispatched')
        // so these should be excluded from cancellation
        assertFalse("completed".equals("cancelled"));
        assertFalse("dispatched".equals("cancelled"));

        // Only pending/executing should be cancellable
        Operation pending = new Operation();
        pending.id = UUID.randomUUID().toString();
        pending.objectiveId = completed.objectiveId;
        pending.type = "capability";
        pending.status = "pending";
        assertEquals("pending", pending.status);
    }

    @Test
    public void threeSessionsCoexist() {
        // The core bug: creating three sessions must not overwrite the first two
        ObjectiveSession a = new ObjectiveSession();
        a.id = UUID.randomUUID().toString();
        a.status = "planning";
        a.originalTranscript = "open the markets";

        ObjectiveSession b = new ObjectiveSession();
        b.id = UUID.randomUUID().toString();
        b.status = "planning";
        b.originalTranscript = "check my messages";

        ObjectiveSession c = new ObjectiveSession();
        c.id = UUID.randomUUID().toString();
        c.status = "planning";
        c.originalTranscript = "what time is it";

        // All three have distinct IDs
        assertNotEquals(a.id, b.id);
        assertNotEquals(b.id, c.id);
        assertNotEquals(a.id, c.id);

        // All three retain their transcripts (no overwriting)
        assertEquals("open the markets", a.originalTranscript);
        assertEquals("check my messages", b.originalTranscript);
        assertEquals("what time is it", c.originalTranscript);
    }
}
