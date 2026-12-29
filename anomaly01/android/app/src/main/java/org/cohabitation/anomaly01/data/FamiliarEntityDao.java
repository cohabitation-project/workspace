package org.cohabitation.anomaly01.data;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface FamiliarEntityDao {

    @Query("SELECT * FROM familiar_entities WHERE type = :type AND spokenName = :spokenName COLLATE NOCASE LIMIT 1")
    FamiliarEntity findBySpokenName(String type, String spokenName);

    @Query("SELECT * FROM familiar_entities WHERE type = :type ORDER BY lastUsedAt DESC")
    List<FamiliarEntity> findAllByType(String type);

    @Query("SELECT * FROM familiar_entities WHERE type = :type AND spokenName LIKE '%' || :query || '%' COLLATE NOCASE ORDER BY useCount DESC LIMIT 10")
    List<FamiliarEntity> search(String type, String query);

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    void insert(FamiliarEntity entity);

    @Update
    void update(FamiliarEntity entity);

    @Query("DELETE FROM familiar_entities WHERE id = :id")
    void delete(String id);
}
