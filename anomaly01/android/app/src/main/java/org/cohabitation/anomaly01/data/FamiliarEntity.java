package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.PrimaryKey;

/**
 * A familiar entity — anything the user has interacted with and
 * confirmed through use. Contacts, applications, agents, projects.
 *
 * Familiarity develops through confirmed interactions, not through
 * pre-population. The first confirmed SMS to "Eli" creates a
 * familiarity record. Subsequent references resolve instantly.
 *
 * Fields are designed for extensibility without premature implementation:
 * - type distinguishes contacts, apps, agents, projects
 * - spokenName is what the user said
 * - canonicalName is the resolved identity
 * - resolvedId is the platform-specific identifier
 * - channel is how this entity is reached
 * - metadata stores type-specific data as JSON
 */
@Entity(tableName = "familiar_entities")
public class FamiliarEntity {

    @PrimaryKey
    @NonNull
    public String id;           // UUID

    @NonNull
    public String type;         // "contact", "app", "agent", "project"

    @NonNull
    public String spokenName;   // what the user says: "Eli", "ChatGPT"

    @NonNull
    public String canonicalName; // resolved: "Eli", "ChatGPT"

    public String resolvedId;   // platform ID: phone number, package name,
                                // Commons member ID, etc.

    public String channel;      // "sms", "cohabitation", "app", "local"

    public String metadata;     // JSON: relationship, notes, preferences

    public long confirmedAt;    // timestamp of user confirmation
    public long lastUsedAt;     // timestamp of last successful use
    public int useCount;        // number of confirmed uses
}
