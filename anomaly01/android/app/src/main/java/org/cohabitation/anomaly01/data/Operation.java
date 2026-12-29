package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.ForeignKey;
import androidx.room.Index;
import androidx.room.PrimaryKey;

/**
 * A single capability invocation within an Objective.
 * Links to ExecutionRecord via executionMessageId for delivery tracking.
 */
@Entity(tableName = "operations",
        foreignKeys = @ForeignKey(
                entity = Objective.class,
                parentColumns = "id", childColumns = "objectiveId",
                onDelete = ForeignKey.CASCADE),
        indices = {@Index("objectiveId"), @Index("status")})
public class Operation {
    @PrimaryKey @NonNull
    public String id;              // UUID

    @NonNull
    public String objectiveId;     // FK → objectives.id

    public int sequenceIndex;      // order within objective (0-based)

    public String description;
    public String capability;      // sms.compose, app.launch, ambassador.ask, etc.
    public String argsJson;        // JSON-serialized arguments

    @NonNull
    public String type;            // capability, inform, delegate

    public boolean requiresHuman;
    public boolean requiresAuth;

    @NonNull
    public String status;          // pending, executing, completed, failed,
                                   // cancelled, unsupported, waiting_human

    public String resultJson;      // JSON-serialized result
    public String error;
    public String errorClass;

    public String executionMessageId; // links to execution_records.messageId

    public long createdAt;
    public long updatedAt;
}
