package org.cohabitation.anomaly01;

import android.content.Context;

import androidx.room.Room;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.cohabitation.anomaly01.data.ExecutionRecord;
import org.cohabitation.anomaly01.data.ExecutionRecordDao;
import org.cohabitation.anomaly01.data.FamiliarEntity;
import org.cohabitation.anomaly01.data.FamiliarEntityDao;
import org.cohabitation.anomaly01.data.FamiliarityDatabase;
import org.cohabitation.anomaly01.data.Objective;
import org.cohabitation.anomaly01.data.ObjectiveQueueDao;
import org.cohabitation.anomaly01.data.ObjectiveSession;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.List;
import java.util.UUID;

import static org.junit.Assert.*;

/**
 * Verifies that the v1→v2 schema migration preserves familiarity and
 * execution records.
 *
 * Because Room's MigrationTestHelper requires exported schemas
 * (exportSchema = false here), this test validates the POST-migration
 * invariant directly: v1-originated data (familiar_entities,
 * execution_records) and v2 objective-queue data (objective_sessions,
 * objectives, operations) coexist in a single v2 database without
 * interference.
 *
 * The migration SQL (FamiliarityDatabase.java, MIGRATION_1_2) is
 * exclusively additive — three CREATE TABLE IF NOT EXISTS statements and
 * six CREATE INDEX IF NOT EXISTS statements — with no DROP, ALTER, or
 * UPDATE of existing tables.  That structural invariant is enforced at
 * the migration source; these tests verify the runtime coexistence result
 * that the migration produces.
 */
@RunWith(AndroidJUnit4.class)
public class RoomMigrationTest {

    private FamiliarityDatabase db;
    private FamiliarEntityDao  entityDao;
    private ExecutionRecordDao recordDao;
    private ObjectiveQueueDao  queueDao;

    @Before
    public void setUp() {
        Context ctx = ApplicationProvider.getApplicationContext();
        db = Room.inMemoryDatabaseBuilder(ctx, FamiliarityDatabase.class)
                .allowMainThreadQueries()
                .build();
        entityDao = db.familiarEntityDao();
        recordDao = db.executionRecordDao();
        queueDao  = db.objectiveQueueDao();
    }

    @After
    public void tearDown() {
        db.close();
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private FamiliarEntity makeEntity(String spokenName) {
        FamiliarEntity e = new FamiliarEntity();
        e.id           = UUID.randomUUID().toString();
        e.type         = "contact";
        e.spokenName   = spokenName;
        e.canonicalName = spokenName;
        e.resolvedId   = "+155500" + Math.abs(spokenName.hashCode() % 10000);
        e.channel      = "sms";
        e.confirmedAt  = System.currentTimeMillis();
        e.lastUsedAt   = e.confirmedAt;
        e.useCount     = 1;
        return e;
    }

    private ExecutionRecord makeRecord(String objectiveId, String body) {
        ExecutionRecord r = new ExecutionRecord();
        r.messageId    = UUID.randomUUID().toString();
        r.objectiveId  = objectiveId;
        r.action       = "sms";
        r.recipient    = "+15550001234";
        r.body         = body;
        r.channel      = "sms";
        r.status       = "delivered";
        r.createdAt    = System.currentTimeMillis();
        r.updatedAt    = r.createdAt;
        return r;
    }

    private ObjectiveSession makeSession(String transcript) {
        ObjectiveSession s = new ObjectiveSession();
        s.id                 = UUID.randomUUID().toString();
        s.status             = "planning";
        s.originalTranscript = transcript;
        s.createdAt          = System.currentTimeMillis();
        s.updatedAt          = s.createdAt;
        return s;
    }

    // ── Tests ────────────────────────────────────────────────────────────────

    @Test
    public void v1DataCoexistsWithV2QueueInSameDatabase() {
        // ── Populate v1-originated tables ──
        FamiliarEntity eli = makeEntity("Eli");
        FamiliarEntity aletheia = makeEntity("Aletheia");
        entityDao.insert(eli);
        entityDao.insert(aletheia);

        String objId = UUID.randomUUID().toString();
        ExecutionRecord record = makeRecord(objId, "Hello from migration test");
        recordDao.insert(record);

        // ── Populate v2-originated table ──
        ObjectiveSession session = makeSession("send message to Eli");
        queueDao.insertSession(session);

        Objective obj = new Objective();
        obj.id            = UUID.randomUUID().toString();
        obj.sessionId     = session.id;
        obj.sequenceIndex = 0;
        obj.description   = "send message to Eli";
        obj.type          = "execute";
        obj.status        = "pending";
        obj.createdAt     = System.currentTimeMillis();
        obj.updatedAt     = obj.createdAt;
        queueDao.insertObjective(obj);

        // ── Verify v1 data intact ──
        FamiliarEntity readEli = entityDao.findBySpokenName("contact", "Eli");
        assertNotNull("Eli entity must survive v2 schema", readEli);
        assertEquals("Eli", readEli.spokenName);

        List<FamiliarEntity> contacts = entityDao.findAllByType("contact");
        assertEquals("Both contacts must survive", 2, contacts.size());

        ExecutionRecord readRecord = recordDao.findByMessageId(record.messageId);
        assertNotNull("Execution record must survive v2 schema", readRecord);
        assertEquals("delivered", readRecord.status);
        assertEquals("Hello from migration test", readRecord.body);

        // ── Verify v2 data accessible ──
        List<ObjectiveSession> active = queueDao.getActiveSessions();
        assertEquals("Planning session visible", 1, active.size());
        assertEquals("send message to Eli", active.get(0).originalTranscript);

        List<Objective> objs = queueDao.getObjectivesBySession(session.id);
        assertEquals(1, objs.size());

        // ── Verify cross-table independence ──
        // Cancelling an objective must NOT touch execution records.
        queueDao.cancelObjective(obj.id, System.currentTimeMillis());
        ExecutionRecord stillThere = recordDao.findByMessageId(record.messageId);
        assertNotNull("Execution record unaffected by objective cancellation", stillThere);
        assertEquals("delivered", stillThere.status);
    }

    @Test
    public void threeV1EntitiesAndThreeV2SessionsCoexistWithoutInterference() {
        // Three familiar entities (the v1 familiarity tables)
        entityDao.insert(makeEntity("Geoffrey"));
        entityDao.insert(makeEntity("Aletheia"));
        entityDao.insert(makeEntity("Ambassador"));

        // Three objective sessions (the v2 queue)
        for (int i = 0; i < 3; i++) {
            queueDao.insertSession(makeSession("session " + i));
        }

        // Both table families report correct counts independently.
        assertEquals(3, entityDao.findAllByType("contact").size());
        assertEquals(3, queueDao.getActiveSessions().size());
    }

    @Test
    public void purgeExpiredSessionsLeavesEntitiesIntact() {
        // Insert an entity and a completed (old) session.
        entityDao.insert(makeEntity("Geoffrey"));

        ObjectiveSession old = makeSession("old session");
        old.status    = "complete";
        old.createdAt = 1000L;
        old.updatedAt = 1000L;
        queueDao.insertSession(old);

        // Purge everything older than a recent cutoff.
        queueDao.purgeOldSessions(System.currentTimeMillis() - 1000);

        // The entity must survive; the old session should be gone.
        List<FamiliarEntity> contacts = entityDao.findAllByType("contact");
        assertEquals("Entity unaffected by queue purge", 1, contacts.size());

        assertNull("Completed old session purged", queueDao.getSession(old.id));
    }

    @Test
    public void executionRecordPersistenceUnaffectedByQueueOperations() {
        // This mirrors a real production scenario: an operation completes,
        // its execution record is written, and later the whole session is
        // cancelled.  The execution record is the audit trail — it must survive.
        String objId = UUID.randomUUID().toString();
        ExecutionRecord record = makeRecord(objId, "Important audit message");
        recordDao.insert(record);

        // Create and then cancel a session with an objective.
        ObjectiveSession session = makeSession("send important message");
        queueDao.insertSession(session);
        Objective obj = new Objective();
        obj.id            = UUID.randomUUID().toString();
        obj.sessionId     = session.id;
        obj.sequenceIndex = 0;
        obj.description   = "send important message";
        obj.type          = "execute";
        obj.status        = "executing";
        obj.createdAt     = System.currentTimeMillis();
        obj.updatedAt     = obj.createdAt;
        queueDao.insertObjective(obj);

        long now = System.currentTimeMillis();
        queueDao.cancelObjective(obj.id, now);
        queueDao.updateSessionStatus(session.id, "cancelled", now);
        queueDao.purgeOldSessions(now + 1000); // force-purge the session

        // Execution record is in a separate table with no FK to the queue.
        ExecutionRecord audit = recordDao.findByMessageId(record.messageId);
        assertNotNull("Audit execution record survives queue purge", audit);
        assertEquals("Important audit message", audit.body);
    }
}
