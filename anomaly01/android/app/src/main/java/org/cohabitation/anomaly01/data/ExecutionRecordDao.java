package org.cohabitation.anomaly01.data;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface ExecutionRecordDao {

    @Query("SELECT * FROM execution_records WHERE messageId = :messageId LIMIT 1")
    ExecutionRecord findByMessageId(String messageId);

    @Query("SELECT * FROM execution_records WHERE objectiveId = :objectiveId ORDER BY createdAt DESC")
    List<ExecutionRecord> findByObjectiveId(String objectiveId);

    /** Check if this exact message was already submitted (duplicate prevention). */
    @Query("SELECT COUNT(*) FROM execution_records WHERE recipient = :recipient AND body = :body AND status != 'failed' AND createdAt > :sinceTimestamp")
    int countRecentDuplicates(String recipient, String body, long sinceTimestamp);

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    long insert(ExecutionRecord record);

    @Query("UPDATE execution_records SET status = :status, failureReason = :reason, updatedAt = :updatedAt WHERE messageId = :messageId")
    void updateStatus(String messageId, String status, String reason, long updatedAt);

    @Query("SELECT * FROM execution_records ORDER BY createdAt DESC LIMIT 50")
    List<ExecutionRecord> getRecent();
}
