package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.PrimaryKey;

/**
 * Durable record of an executed objective.
 *
 * Tracks the full lifecycle: submitted → sent → delivered → failed.
 * Prevents duplicates by messageId. Preserves the exact recipient,
 * body, and carrier status for audit and retry.
 */
@Entity(tableName = "execution_records")
public class ExecutionRecord {

    @PrimaryKey
    @NonNull
    public String messageId;    // UUID-based, globally unique

    @NonNull
    public String objectiveId;  // UUID of the objective

    @NonNull
    public String action;       // "sms", "commons_message", "app_launch"

    public String recipient;    // who it was sent to
    public String body;         // message content
    public String channel;      // "sms", "cohabitation", "app"
    public String resolvedId;   // phone number, member ID, package name

    @NonNull
    public String status;       // "submitted", "sent", "delivered", "failed"

    public String failureReason; // null or specific reason

    public long createdAt;
    public long updatedAt;
}
