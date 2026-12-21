package org.cohabitation.anomaly01.data;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.ForeignKey;
import androidx.room.Index;

/**
 * A relationship between two familiar entities.
 *
 * Examples:
 * - Claude → Setu: "operator" (Claude operates through Setu's platform)
 * - Geoffrey → Eli: "husband" (personal relationship)
 * - Aletheia-6 → anomaly-os room: "team_member"
 * - ChatGPT → OpenAI: "published_by"
 *
 * Relationships are directional: fromId relates to toId.
 * They develop through confirmed interactions and can be
 * corrected, forgotten, or verified as stale.
 */
@Entity(tableName = "entity_relationships",
        primaryKeys = {"fromId", "toId", "relationType"},
        foreignKeys = {
                @ForeignKey(entity = FamiliarEntity.class,
                        parentColumns = "id", childColumns = "fromId",
                        onDelete = ForeignKey.CASCADE),
                @ForeignKey(entity = FamiliarEntity.class,
                        parentColumns = "id", childColumns = "toId",
                        onDelete = ForeignKey.CASCADE)
        },
        indices = {
                @Index("fromId"),
                @Index("toId")
        })
public class EntityRelationship {

    @NonNull
    public String fromId;       // UUID of the source entity

    @NonNull
    public String toId;         // UUID of the target entity

    @NonNull
    public String relationType; // "husband", "operator", "team_member", etc.

    public String context;      // when this relationship applies:
                                // "sms", "cohabitation", "always", etc.

    public boolean userApproved; // explicitly confirmed by the user

    public long confirmedAt;
    public long lastVerifiedAt; // when we last confirmed this is still valid
    public long expiresAt;      // 0 = never expires, >0 = check after this time
}
