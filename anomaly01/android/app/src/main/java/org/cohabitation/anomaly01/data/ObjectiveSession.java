package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

/**
 * A voice interaction batch — one per Stop press.
 * Contains one or more Objectives parsed from accumulated utterances.
 */
@Entity(tableName = "objective_sessions",
        indices = {@Index("status"), @Index("createdAt")})
public class ObjectiveSession {
    @PrimaryKey @NonNull
    public String id;              // UUID

    @NonNull
    public String status;          // planning, approved, executing, partial,
                                   // dispatched, complete, cancelled

    public String originalTranscript; // raw voice text
    public long createdAt;
    public long updatedAt;
}
