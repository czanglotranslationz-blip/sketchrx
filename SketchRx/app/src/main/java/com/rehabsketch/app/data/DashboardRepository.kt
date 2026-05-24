package com.rehabsketch.app.data

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.Date

enum class DashboardActivityKind {
    exercise_exported,
    program_exported,
    program_shared,
    exercise_generated,
}

data class DashboardActivityItem(
    val id: String,
    val kind: DashboardActivityKind,
    val label: String,
    val createdAt: Date,
)

object DashboardRepository {

    private val db get() = FirebaseFirestore.getInstance()

    private fun activityCol(userId: String) =
        db.collection("clinics").document(userId).collection("activity")

    suspend fun logActivity(userId: String, kind: String, label: String): Unit =
        withContext(Dispatchers.IO) {
            try {
                activityCol(userId).add(
                    stripUndefined(
                        mapOf(
                            "kind" to kind,
                            "label" to label,
                            "createdAt" to FieldValue.serverTimestamp(),
                        ),
                    ),
                ).await()
            } catch (_: Exception) {
            }
        }

    suspend fun listDashboardActivity(userId: String, maxItems: Int): List<DashboardActivityItem> =
        withContext(Dispatchers.IO) {
            activityCol(userId)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(maxItems.toLong())
                .get().await().documents.mapNotNull { doc ->
                    val map = doc.data ?: return@mapNotNull null
                    val kindRaw = map["kind"] as? String ?: return@mapNotNull null
                    val kindEnum =
                        DashboardActivityKind.values().find { it.name == kindRaw } ?: return@mapNotNull null
                    DashboardActivityItem(
                        id = doc.id,
                        kind = kindEnum,
                        label = map["label"] as? String ?: "",
                        createdAt = toDate(map["createdAt"]),
                    )
                }
        }

    suspend fun listRecentGenerationAttempts(userId: String, maxItems: Int): List<DashboardActivityItem> =
        withContext(Dispatchers.IO) {
            db.collection("clinics").document(userId).collection("generationAttempts")
                .whereEqualTo("allowed", true)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(maxItems.toLong())
                .get().await().documents.map { doc ->
                    val map = doc.data ?: emptyMap()
                    DashboardActivityItem(
                        id = doc.id,
                        kind = DashboardActivityKind.exercise_generated,
                        label = map["exerciseName"] as? String ?: "",
                        createdAt = toDate(map["createdAt"]),
                    )
                }
        }
}
