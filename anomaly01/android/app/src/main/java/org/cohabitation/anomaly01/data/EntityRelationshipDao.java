package org.cohabitation.anomaly01.data;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

@Dao
public interface EntityRelationshipDao {

    /** Find all relationships from an entity (e.g. all of Geoffrey's contacts). */
    @Query("SELECT * FROM entity_relationships WHERE fromId = :fromId")
    List<EntityRelationship> findFrom(String fromId);

    /** Find all relationships to an entity (e.g. who knows Setu). */
    @Query("SELECT * FROM entity_relationships WHERE toId = :toId")
    List<EntityRelationship> findTo(String toId);

    /** Find a specific relationship between two entities. */
    @Query("SELECT * FROM entity_relationships WHERE fromId = :fromId AND toId = :toId AND relationType = :type LIMIT 1")
    EntityRelationship findRelationship(String fromId, String toId, String type);

    /** Find relationships of a given type (e.g. all "husband" relationships). */
    @Query("SELECT * FROM entity_relationships WHERE relationType = :type AND userApproved = 1")
    List<EntityRelationship> findByType(String type);

    /** Find stale relationships that need re-verification. */
    @Query("SELECT * FROM entity_relationships WHERE expiresAt > 0 AND expiresAt < :now")
    List<EntityRelationship> findStale(long now);

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    void insert(EntityRelationship relationship);

    /** Forget a relationship (user-initiated deletion). */
    @Query("DELETE FROM entity_relationships WHERE fromId = :fromId AND toId = :toId AND relationType = :type")
    void forget(String fromId, String toId, String type);

    /** Forget all relationships for an entity. */
    @Query("DELETE FROM entity_relationships WHERE fromId = :entityId OR toId = :entityId")
    void forgetAll(String entityId);
}
