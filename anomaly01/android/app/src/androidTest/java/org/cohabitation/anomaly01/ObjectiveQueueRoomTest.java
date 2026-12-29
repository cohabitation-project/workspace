package org.cohabitation.anomaly01;

import android.content.Context;

import androidx.room.Room;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.cohabitation.anomaly01.data.*;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.List;
import java.util.UUID;

import static org.junit.Assert.*;

/**
 * Instrumented Room tests for the durable objective queue.
 * Runs on a real Android device/emulator with an in-memory database.
 */
@RunWith(AndroidJUnit4.class)
public class ObjectiveQueueRoomTest {

    private FamiliarityDatabase db;
    private ObjectiveQueueDao dao;

    @Before
    public void setUp() {
        Context ctx = ApplicationProvider.getApplicationContext();
        db = Room.inMemoryDatabaseBuilder(ctx, FamiliarityDatabase.class)
                .allowMainThreadQueries()
                .build();
        dao = db.objectiveQueueDao();
    }

    @After
    public void tearDown() {
        db.close();
    }

    // ── Helper ──

    private ObjectiveSession makeSession(String status) {
        ObjectiveSession s = new ObjectiveSession();
        s.id = UUID.randomUUID().toString();
        s.status = status;
        s.originalTranscript = "test transcript";
        s.createdAt = System.currentTimeMillis();
        s.updatedAt = s.createdAt;
        return s;
    }

    private Objective makeObjective(String sessionId, int seq, String desc) {
        Objective o = new Objective();
        o.id = UUID.randomUUID().toString();
        o.sessionId = sessionId;
        o.sequenceIndex = seq;
        o.description = desc;
        o.type = "execute";
        o.status = "pending";
        o.createdAt = System.currentTimeMillis();
        o.updatedAt = o.createdAt;
        return o;
    }

    private Operation makeOperation(String objectiveId, int seq, String cap) {
        Operation op = new Operation();
        op.id = UUID.randomUUID().toString();
        op.objectiveId = objectiveId;
        op.sequenceIndex = seq;
        op.description = "test op";
        op.capability = cap;
        op.argsJson = "{}";
        op.type = "capability";
        op.status = "pending";
        op.createdAt = System.currentTimeMillis();
        op.updatedAt = op.createdAt;
        return op;
    }

    // ── Tests ──

    @Test
    public void insertAndReadSessionWithObjectivesAndOperations() {
        ObjectiveSession s = makeSession("planning");
        Objective o1 = makeObjective(s.id, 0, "open the markets");
        Objective o2 = makeObjective(s.id, 1, "check my messages");
        Operation op1 = makeOperation(o1.id, 0, "navigate.page");
        Operation op2 = makeOperation(o2.id, 0, "commons.message");

        db.runInTransaction(() -> {
            dao.insertSession(s);
            dao.insertObjective(o1);
            dao.insertObjective(o2);
            dao.insertOperation(op1);
            dao.insertOperation(op2);
        });

        ObjectiveSession read = dao.getSession(s.id);
        assertNotNull(read);
        assertEquals("planning", read.status);

        List<Objective> objs = dao.getObjectivesBySession(s.id);
        assertEquals(2, objs.size());
        assertEquals("open the markets", objs.get(0).description);
        assertEquals("check my messages", objs.get(1).description);

        List<Operation> ops1 = dao.getOperationsByObjective(o1.id);
        assertEquals(1, ops1.size());
        assertEquals("navigate.page", ops1.get(0).capability);
    }

    @Test
    public void threeSessionsCoexist() {
        // The core bug fix: three sessions must all persist
        ObjectiveSession a = makeSession("planning");
        a.originalTranscript = "open the markets";
        ObjectiveSession b = makeSession("planning");
        b.originalTranscript = "check my messages";
        ObjectiveSession c = makeSession("planning");
        c.originalTranscript = "what time is it";

        dao.insertSession(a);
        dao.insertSession(b);
        dao.insertSession(c);

        List<ObjectiveSession> active = dao.getActiveSessions();
        assertEquals(3, active.size());
        // Verify all three transcripts survive
        assertTrue(active.stream().anyMatch(s -> "open the markets".equals(s.originalTranscript)));
        assertTrue(active.stream().anyMatch(s -> "check my messages".equals(s.originalTranscript)));
        assertTrue(active.stream().anyMatch(s -> "what time is it".equals(s.originalTranscript)));
    }

    @Test
    public void cancelObjectiveById() {
        ObjectiveSession s = makeSession("planning");
        Objective o = makeObjective(s.id, 0, "test");
        Operation op1 = makeOperation(o.id, 0, "app.launch");
        Operation op2 = makeOperation(o.id, 1, "sms.compose");

        dao.insertSession(s);
        dao.insertObjective(o);
        dao.insertOperation(op1);
        dao.insertOperation(op2);

        long now = System.currentTimeMillis();
        db.runInTransaction(() -> {
            dao.cancelObjective(o.id, now);
            dao.cancelOperationsByObjective(o.id, now);
        });

        Objective cancelled = dao.getObjective(o.id);
        assertEquals("cancelled", cancelled.status);

        List<Operation> ops = dao.getOperationsByObjective(o.id);
        for (Operation op : ops) {
            assertEquals("cancelled", op.status);
        }
    }

    @Test
    public void cancelPreservesCompletedOperations() {
        ObjectiveSession s = makeSession("executing");
        Objective o = makeObjective(s.id, 0, "test");
        o.status = "executing";
        Operation op1 = makeOperation(o.id, 0, "app.launch");
        op1.status = "completed"; // already done
        Operation op2 = makeOperation(o.id, 1, "sms.compose");
        op2.status = "pending"; // not yet done

        dao.insertSession(s);
        dao.insertObjective(o);
        dao.insertOperation(op1);
        dao.insertOperation(op2);

        long now = System.currentTimeMillis();
        dao.cancelOperationsByObjective(o.id, now);

        List<Operation> ops = dao.getOperationsByObjective(o.id);
        // completed op preserved, pending op cancelled
        Operation readOp1 = ops.stream().filter(op -> op.id.equals(op1.id)).findFirst().orElse(null);
        Operation readOp2 = ops.stream().filter(op -> op.id.equals(op2.id)).findFirst().orElse(null);
        assertNotNull(readOp1);
        assertNotNull(readOp2);
        assertEquals("completed", readOp1.status); // NOT cancelled
        assertEquals("cancelled", readOp2.status);
    }

    @Test
    public void cancelAllInSession() {
        ObjectiveSession s = makeSession("executing");
        Objective o1 = makeObjective(s.id, 0, "first");
        Objective o2 = makeObjective(s.id, 1, "second");
        Objective o3 = makeObjective(s.id, 2, "third");
        o1.status = "completed"; // already done
        o2.status = "pending";
        o3.status = "executing";

        dao.insertSession(s);
        dao.insertObjective(o1);
        dao.insertObjective(o2);
        dao.insertObjective(o3);

        long now = System.currentTimeMillis();
        int cancelled = dao.cancelAllObjectivesInSession(s.id, now);
        assertEquals(2, cancelled); // o2 and o3, not o1

        // o1 preserved as completed
        assertEquals("completed", dao.getObjective(o1.id).status);
        assertEquals("cancelled", dao.getObjective(o2.id).status);
        assertEquals("cancelled", dao.getObjective(o3.id).status);
    }

    @Test
    public void cancelMiddlePreservesFirstAndLast() {
        ObjectiveSession s = makeSession("planning");
        Objective o1 = makeObjective(s.id, 0, "first");
        Objective o2 = makeObjective(s.id, 1, "middle");
        Objective o3 = makeObjective(s.id, 2, "last");

        dao.insertSession(s);
        dao.insertObjective(o1);
        dao.insertObjective(o2);
        dao.insertObjective(o3);

        long now = System.currentTimeMillis();
        dao.cancelObjective(o2.id, now);

        assertEquals("pending", dao.getObjective(o1.id).status);
        assertEquals("cancelled", dao.getObjective(o2.id).status);
        assertEquals("pending", dao.getObjective(o3.id).status);
    }

    @Test
    public void getActiveSessionsExcludesTerminal() {
        ObjectiveSession active = makeSession("planning");
        ObjectiveSession complete = makeSession("complete");
        ObjectiveSession cancelled = makeSession("cancelled");

        dao.insertSession(active);
        dao.insertSession(complete);
        dao.insertSession(cancelled);

        List<ObjectiveSession> result = dao.getActiveSessions();
        assertEquals(1, result.size());
        assertEquals(active.id, result.get(0).id);
    }

    @Test
    public void foreignKeyCascadeDeletesObjectivesAndOperations() {
        ObjectiveSession s = makeSession("planning");
        Objective o = makeObjective(s.id, 0, "test");
        Operation op = makeOperation(o.id, 0, "app.launch");

        dao.insertSession(s);
        dao.insertObjective(o);
        dao.insertOperation(op);

        // Verify everything exists
        assertNotNull(dao.getSession(s.id));
        assertEquals(1, dao.getObjectivesBySession(s.id).size());
        assertEquals(1, dao.getOperationsByObjective(o.id).size());

        // Delete session — should cascade
        dao.updateSessionStatus(s.id, "complete", System.currentTimeMillis());
        dao.purgeOldSessions(System.currentTimeMillis() + 1000);

        assertNull(dao.getSession(s.id));
        assertEquals(0, dao.getObjectivesBySession(s.id).size());
        assertEquals(0, dao.getOperationsByObjective(o.id).size());
    }

    @Test
    public void updateOperationStatus() {
        ObjectiveSession s = makeSession("executing");
        Objective o = makeObjective(s.id, 0, "test");
        Operation op = makeOperation(o.id, 0, "app.launch");

        dao.insertSession(s);
        dao.insertObjective(o);
        dao.insertOperation(op);

        long now = System.currentTimeMillis();
        dao.updateOperationStatus(op.id, "completed", null, null,
                "{\"success\":true}", null, now);

        Operation read = dao.getOperation(op.id);
        assertEquals("completed", read.status);
        assertEquals("{\"success\":true}", read.resultJson);
    }

    @Test
    public void objectiveDependencyByUUID() {
        ObjectiveSession s = makeSession("planning");
        Objective o1 = makeObjective(s.id, 0, "open ChatGPT");
        Objective o2 = makeObjective(s.id, 1, "tell Aletheia");
        o2.dependsOnId = o1.id; // UUID, not integer

        dao.insertSession(s);
        dao.insertObjective(o1);
        dao.insertObjective(o2);

        Objective read = dao.getObjective(o2.id);
        assertEquals(o1.id, read.dependsOnId);
        // Verify it's a valid UUID
        UUID.fromString(read.dependsOnId);
    }

    @Test
    public void operationExecutionMessageIdLink() {
        ObjectiveSession s = makeSession("executing");
        Objective o = makeObjective(s.id, 0, "send message");
        Operation op = makeOperation(o.id, 0, "sms.compose");

        dao.insertSession(s);
        dao.insertObjective(o);
        dao.insertOperation(op);

        String msgId = UUID.randomUUID().toString();
        dao.updateOperationStatus(op.id, "completed", null, null, null, msgId,
                System.currentTimeMillis());

        Operation read = dao.getOperation(op.id);
        assertEquals(msgId, read.executionMessageId);
    }
}
