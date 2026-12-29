package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.ForeignKey;
import androidx.room.Index;
import androidx.room.PrimaryKey;

/**
 * A single parsed instruction within a session.
 * Dependencies reference other Objectives by UUID, not array offset.
 */
@Entity(tableName = "objectives",
        foreignKeys = @ForeignKey(
                entity = ObjectiveSession.class,
                parentColumns = "id", childColumns = "sessionId",
                onDelete = ForeignKey.CASCADE),
        indices = {@Index("sessionId"), @Index("status")})
public class Objective {
    @PrimaryKey @NonNull
    public String id;              // UUID

    @NonNull
    public String sessionId;       // FK → objective_sessions.id

    public int sequenceIndex;      // order within session (0-based)

    @NonNull
    public String description;

    @NonNull
    public String type;            // execute, inform, delegate

    @NonNull
    public String status;          // pending, executing, completed, dispatched,
                                   // failed, skipped, cancelled, unsupported,
                                   // waiting_human

    public String dependsOnId;     // nullable UUID → another Objective
    public String error;
    public String errorClass;      // retryable, permanent, duplicate, unknown
    public String informResult;    // stored answer for dependent objectives
    public String informSource;
    public long createdAt;
    public long updatedAt;
}
