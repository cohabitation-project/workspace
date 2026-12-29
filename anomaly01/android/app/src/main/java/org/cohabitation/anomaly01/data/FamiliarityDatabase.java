package org.cohabitation.anomaly01.data;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.room.Database;
import androidx.room.Room;
import androidx.room.RoomDatabase;
import androidx.room.migration.Migration;
import androidx.sqlite.db.SupportSQLiteDatabase;

/**
 * Persistent familiarity, execution records, and objective queue.
 *
 * v1: familiarity (entities, relationships, execution records)
 * v2: adds durable objective queue (sessions, objectives, operations)
 */
@Database(entities = {
        FamiliarEntity.class,
        ExecutionRecord.class,
        EntityRelationship.class,
        ObjectiveSession.class,
        Objective.class,
        Operation.class
}, version = 2, exportSchema = false)
public abstract class FamiliarityDatabase extends RoomDatabase {

    public abstract FamiliarEntityDao familiarEntityDao();
    public abstract ExecutionRecordDao executionRecordDao();
    public abstract EntityRelationshipDao entityRelationshipDao();
    public abstract ObjectiveQueueDao objectiveQueueDao();

    private static volatile FamiliarityDatabase INSTANCE;

    static final Migration MIGRATION_1_2 = new Migration(1, 2) {
        @Override
        public void migrate(@NonNull SupportSQLiteDatabase db) {
            db.execSQL("CREATE TABLE IF NOT EXISTS objective_sessions ("
                    + "id TEXT NOT NULL PRIMARY KEY, "
                    + "status TEXT NOT NULL, "
                    + "originalTranscript TEXT, "
                    + "createdAt INTEGER NOT NULL DEFAULT 0, "
                    + "updatedAt INTEGER NOT NULL DEFAULT 0)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_objective_sessions_status "
                    + "ON objective_sessions(status)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_objective_sessions_createdAt "
                    + "ON objective_sessions(createdAt)");

            db.execSQL("CREATE TABLE IF NOT EXISTS objectives ("
                    + "id TEXT NOT NULL PRIMARY KEY, "
                    + "sessionId TEXT NOT NULL, "
                    + "sequenceIndex INTEGER NOT NULL DEFAULT 0, "
                    + "description TEXT NOT NULL, "
                    + "type TEXT NOT NULL, "
                    + "status TEXT NOT NULL, "
                    + "dependsOnId TEXT, "
                    + "error TEXT, "
                    + "errorClass TEXT, "
                    + "informResult TEXT, "
                    + "informSource TEXT, "
                    + "createdAt INTEGER NOT NULL DEFAULT 0, "
                    + "updatedAt INTEGER NOT NULL DEFAULT 0, "
                    + "FOREIGN KEY(sessionId) REFERENCES objective_sessions(id) ON DELETE CASCADE)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_objectives_sessionId "
                    + "ON objectives(sessionId)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_objectives_status "
                    + "ON objectives(status)");

            db.execSQL("CREATE TABLE IF NOT EXISTS operations ("
                    + "id TEXT NOT NULL PRIMARY KEY, "
                    + "objectiveId TEXT NOT NULL, "
                    + "sequenceIndex INTEGER NOT NULL DEFAULT 0, "
                    + "description TEXT, "
                    + "capability TEXT, "
                    + "argsJson TEXT, "
                    + "type TEXT NOT NULL, "
                    + "requiresHuman INTEGER NOT NULL DEFAULT 0, "
                    + "requiresAuth INTEGER NOT NULL DEFAULT 0, "
                    + "status TEXT NOT NULL, "
                    + "resultJson TEXT, "
                    + "error TEXT, "
                    + "errorClass TEXT, "
                    + "executionMessageId TEXT, "
                    + "createdAt INTEGER NOT NULL DEFAULT 0, "
                    + "updatedAt INTEGER NOT NULL DEFAULT 0, "
                    + "FOREIGN KEY(objectiveId) REFERENCES objectives(id) ON DELETE CASCADE)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_operations_objectiveId "
                    + "ON operations(objectiveId)");
            db.execSQL("CREATE INDEX IF NOT EXISTS index_operations_status "
                    + "ON operations(status)");
        }
    };

    public static FamiliarityDatabase getInstance(Context context) {
        if (INSTANCE == null) {
            synchronized (FamiliarityDatabase.class) {
                if (INSTANCE == null) {
                    INSTANCE = Room.databaseBuilder(
                                    context.getApplicationContext(),
                                    FamiliarityDatabase.class,
                                    "anomaly_familiarity.db")
                            .addMigrations(MIGRATION_1_2)
                            .allowMainThreadQueries()
                            .build();
                }
            }
        }
        return INSTANCE;
    }

    /** Reset singleton for testing. */
    public static void resetInstance() {
        synchronized (FamiliarityDatabase.class) {
            if (INSTANCE != null) {
                INSTANCE.close();
                INSTANCE = null;
            }
        }
    }
}
