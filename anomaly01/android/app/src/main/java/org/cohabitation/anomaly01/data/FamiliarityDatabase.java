package org.cohabitation.anomaly01.data;

import android.content.Context;

import androidx.room.Database;
import androidx.room.Room;
import androidx.room.RoomDatabase;

/**
 * Persistent familiarity and execution records.
 *
 * Familiarity extends beyond contacts into applications, agents,
 * conversations and relationships. Each entity the user interacts
 * with develops a familiarity record through confirmed interactions.
 *
 * Execution records track objectives from submission through
 * carrier confirmation, with verified outcomes.
 */
@Database(entities = {
        FamiliarEntity.class,
        ExecutionRecord.class,
        EntityRelationship.class
}, version = 1, exportSchema = false)
public abstract class FamiliarityDatabase extends RoomDatabase {

    public abstract FamiliarEntityDao familiarEntityDao();
    public abstract ExecutionRecordDao executionRecordDao();
    public abstract EntityRelationshipDao entityRelationshipDao();

    private static volatile FamiliarityDatabase INSTANCE;

    public static FamiliarityDatabase getInstance(Context context) {
        if (INSTANCE == null) {
            synchronized (FamiliarityDatabase.class) {
                if (INSTANCE == null) {
                    INSTANCE = Room.databaseBuilder(
                                    context.getApplicationContext(),
                                    FamiliarityDatabase.class,
                                    "anomaly_familiarity.db")
                            .allowMainThreadQueries() // OK for small reads in bridge
                            .build();
                }
            }
        }
        return INSTANCE;
    }
}
