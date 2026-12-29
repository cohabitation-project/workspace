package org.cohabitation.anomaly01.data;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

/**
 * DAO for the durable objective queue.
 * All writes go through here — Ash's UI is a projection of this state.
 */
@Dao
public interface ObjectiveQueueDao {

    // ── Sessions ──

    @Insert(onConflict = OnConflictStrategy.ABORT)
    void insertSession(ObjectiveSession session);

    @Query("UPDATE objective_sessions SET status = :status, updatedAt = :now WHERE id = :id")
    void updateSessionStatus(String id, String status, long now);

    @Query("SELECT * FROM objective_sessions WHERE id = :id")
    ObjectiveSession getSession(String id);

    @Query("SELECT * FROM objective_sessions WHERE status NOT IN ('complete', 'cancelled') ORDER BY createdAt ASC")
    List<ObjectiveSession> getActiveSessions();

    // ── Objectives ──

    @Insert(onConflict = OnConflictStrategy.ABORT)
    void insertObjective(Objective objective);

    @Query("SELECT * FROM objectives WHERE sessionId = :sessionId ORDER BY sequenceIndex ASC")
    List<Objective> getObjectivesBySession(String sessionId);

    @Query("SELECT * FROM objectives WHERE id = :id")
    Objective getObjective(String id);

    @Query("UPDATE objectives SET status = :status, error = :error, errorClass = :errorClass, updatedAt = :now WHERE id = :id")
    void updateObjectiveStatus(String id, String status, String error, String errorClass, long now);

    @Query("UPDATE objectives SET informResult = :result, informSource = :source, updatedAt = :now WHERE id = :id")
    void updateObjectiveResult(String id, String result, String source, long now);

    // ── Operations ──

    @Insert(onConflict = OnConflictStrategy.ABORT)
    void insertOperation(Operation operation);

    @Query("SELECT * FROM operations WHERE objectiveId = :objectiveId ORDER BY sequenceIndex ASC")
    List<Operation> getOperationsByObjective(String objectiveId);

    @Query("SELECT * FROM operations WHERE id = :id")
    Operation getOperation(String id);

    @Query("UPDATE operations SET status = :status, error = :error, errorClass = :errorClass, " +
            "resultJson = :resultJson, executionMessageId = :execMsgId, updatedAt = :now WHERE id = :id")
    void updateOperationStatus(String id, String status, String error, String errorClass,
                               String resultJson, String execMsgId, long now);

    // ── Cancel ──

    @Query("UPDATE objectives SET status = 'cancelled', updatedAt = :now " +
            "WHERE id = :id AND status NOT IN ('completed', 'dispatched')")
    int cancelObjective(String id, long now);

    @Query("UPDATE operations SET status = 'cancelled', updatedAt = :now " +
            "WHERE objectiveId = :objectiveId AND status NOT IN ('completed', 'dispatched')")
    int cancelOperationsByObjective(String objectiveId, long now);

    @Query("UPDATE objectives SET status = 'cancelled', updatedAt = :now " +
            "WHERE sessionId = :sessionId AND status NOT IN ('completed', 'dispatched')")
    int cancelAllObjectivesInSession(String sessionId, long now);

    @Query("UPDATE operations SET status = 'cancelled', updatedAt = :now " +
            "WHERE objectiveId IN (SELECT id FROM objectives WHERE sessionId = :sessionId) " +
            "AND status NOT IN ('completed', 'dispatched')")
    int cancelAllOperationsInSession(String sessionId, long now);

    // ── Cleanup ──

    @Query("DELETE FROM objective_sessions WHERE status IN ('complete', 'cancelled') AND updatedAt < :before")
    int purgeOldSessions(long before);
}
