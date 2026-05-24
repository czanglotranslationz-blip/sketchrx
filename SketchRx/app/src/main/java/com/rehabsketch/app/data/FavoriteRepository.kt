package com.rehabsketch.app.data

import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

object FavoriteRepository {

    private val db get() = FirebaseFirestore.getInstance()

    private fun favoritesCol(userId: String) =
        db.collection("clinics").document(userId).collection("exerciseFavorites")

    suspend fun listFavoriteExerciseIds(userId: String, forceRefresh: Boolean = false): Set<String> =
        withContext(Dispatchers.IO) {
            if (!forceRefresh) {
                ExerciseLibraryCache.peekFavorites(userId)?.let { return@withContext it }
            }
            favoritesCol(userId)
                .get()
                .await()
                .documents
                .mapNotNull { doc ->
                    (doc.getString("exerciseId") ?: doc.id).takeIf { it.isNotBlank() }
                }
                .toSet()
                .also { ExerciseLibraryCache.putFavorites(userId, it) }
        }

    suspend fun isFavorite(userId: String, exerciseId: String): Boolean =
        withContext(Dispatchers.IO) {
            favoritesCol(userId).document(exerciseId).get().await().exists()
        }

    suspend fun toggleFavorite(userId: String, exerciseId: String): Boolean =
        withContext(Dispatchers.IO) {
            val ref = favoritesCol(userId).document(exerciseId)
            val exists = ref.get().await().exists()
            if (exists) {
                ref.delete().await()
                false
            } else {
                ref.set(
                    mapOf(
                        "exerciseId" to exerciseId,
                        "createdAt" to FieldValue.serverTimestamp(),
                    ),
                ).await()
                true
            }.also { isFavorite ->
                ExerciseLibraryCache.updateFavorite(userId, exerciseId, isFavorite)
            }
        }
}
