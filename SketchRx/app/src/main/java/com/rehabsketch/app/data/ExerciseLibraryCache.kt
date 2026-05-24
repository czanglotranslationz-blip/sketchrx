package com.rehabsketch.app.data

import com.rehabsketch.app.model.Exercise

/**
 * In-memory library snapshot for instant Exercises tab open (stale-while-revalidate).
 */
object ExerciseLibraryCache {

    const val TTL_MS = 5 * 60 * 1000L

    data class BrowseIndex(
        val searchKeyByExerciseId: Map<String, String>,
    )

    data class Snapshot(
        val exercises: List<Exercise>,
        val favoriteIds: Set<String>,
        val index: BrowseIndex,
        val isStale: Boolean,
    )

    private data class ExercisesEntry(
        val userId: String,
        val exercises: List<Exercise>,
        val index: BrowseIndex,
        val fetchedAtMs: Long,
    )

    private data class FavoritesEntry(
        val userId: String,
        val ids: Set<String>,
        val fetchedAtMs: Long,
    )

    @Volatile
    private var exercisesEntry: ExercisesEntry? = null

    @Volatile
    private var favoritesEntry: FavoritesEntry? = null

    fun snapshot(userId: String): Snapshot? =
        synchronized(this) {
            val ex = exercisesEntry?.takeIf { it.userId == userId } ?: return null
            val fav = favoritesEntry?.takeIf { it.userId == userId }
            val now = System.currentTimeMillis()
            Snapshot(
                exercises = ex.exercises,
                favoriteIds = fav?.ids ?: emptySet(),
                index = ex.index,
                isStale = now - ex.fetchedAtMs > TTL_MS ||
                    (fav != null && now - fav.fetchedAtMs > TTL_MS),
            )
        }

    fun peekExercises(userId: String): List<Exercise>? =
        synchronized(this) {
            exercisesEntry?.takeIf { it.userId == userId }?.exercises
        }

    fun peekFavorites(userId: String): Set<String>? =
        synchronized(this) {
            favoritesEntry?.takeIf { it.userId == userId }?.ids
        }

    fun isExercisesStale(userId: String): Boolean =
        synchronized(this) {
            val entry = exercisesEntry?.takeIf { it.userId == userId } ?: return true
            System.currentTimeMillis() - entry.fetchedAtMs > TTL_MS
        }

    fun putExercises(userId: String, exercises: List<Exercise>) {
        val index = buildBrowseIndex(exercises)
        synchronized(this) {
            exercisesEntry =
                ExercisesEntry(
                    userId = userId,
                    exercises = exercises,
                    index = index,
                    fetchedAtMs = System.currentTimeMillis(),
                )
        }
    }

    fun putFavorites(userId: String, ids: Set<String>) {
        synchronized(this) {
            favoritesEntry =
                FavoritesEntry(
                    userId = userId,
                    ids = ids,
                    fetchedAtMs = System.currentTimeMillis(),
                )
        }
    }

    fun updateFavorite(userId: String, exerciseId: String, isFavorite: Boolean) {
        synchronized(this) {
            val entry = favoritesEntry?.takeIf { it.userId == userId } ?: return
            favoritesEntry =
                entry.copy(
                    ids =
                        if (isFavorite) {
                            entry.ids + exerciseId
                        } else {
                            entry.ids - exerciseId
                        },
                    fetchedAtMs = entry.fetchedAtMs,
                )
        }
    }

    fun invalidate() {
        synchronized(this) {
            exercisesEntry = null
            favoritesEntry = null
        }
    }

    fun invalidateFavorites() {
        synchronized(this) {
            favoritesEntry = null
        }
    }

    fun buildBrowseIndex(exercises: List<Exercise>): BrowseIndex {
        val searchKeyByExerciseId = HashMap<String, String>(exercises.size)
        for (ex in exercises) {
            val nameLower = ex.name.lowercase()
            val normLower = ex.normalizedName.lowercase()
            searchKeyByExerciseId[ex.id] =
                if (normLower.isNotBlank() && normLower != nameLower) {
                    "$nameLower $normLower"
                } else {
                    nameLower
                }
        }
        return BrowseIndex(searchKeyByExerciseId)
    }
}
