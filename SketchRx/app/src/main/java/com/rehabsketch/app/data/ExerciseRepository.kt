package com.rehabsketch.app.data

import com.google.firebase.firestore.DocumentReference
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.Timestamp
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseAttachment
import com.rehabsketch.app.model.ExerciseSafety
import com.rehabsketch.app.model.ExerciseStorage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

object ExerciseRepository {

    private const val PAGE_LIMIT = 200L
    private val db get() = FirebaseFirestore.getInstance()

    private suspend fun resolveUpdateRef(
        userId: String,
        exerciseId: String,
        storage: ExerciseStorage?,
    ): DocumentReference =
        when (storage) {
            ExerciseStorage.LEGACY -> db.collection("clinics").document(userId).collection("exercises").document(exerciseId)
            ExerciseStorage.SHARED -> db.collection("sharedExercises").document(exerciseId)
            null -> {
                val sharedRef = db.collection("sharedExercises").document(exerciseId)
                val legRef = db.collection("clinics").document(userId).collection("exercises").document(exerciseId)
                when {
                    sharedRef.get().await().exists() -> sharedRef
                    legRef.get().await().exists() -> legRef
                    else -> throw IllegalArgumentException("Exercise not found.")
                }
            }
        }

    suspend fun getExerciseById(exerciseId: String): Exercise? = withContext(Dispatchers.IO) {
        val snap = db.collection("sharedExercises").document(exerciseId).get().await()
        if (!snap.exists()) return@withContext null
        toExercise(snap.id, snap.data?.mapValues { it.value }, null)
    }

    /** Resolves shared vs legacy clinic exercise for detail screens. */
    suspend fun getExerciseForUser(userId: String, exerciseId: String, storage: ExerciseStorage?): Exercise? =
        withContext(Dispatchers.IO) {
            when (storage) {
                ExerciseStorage.SHARED -> getExerciseById(exerciseId)
                ExerciseStorage.LEGACY -> {
                    val snap = db.collection("clinics").document(userId).collection("exercises")
                        .document(exerciseId).get().await()
                    if (!snap.exists()) return@withContext null
                    val mapped = snap.data?.mapValues { it.value }
                    val ex = toExercise(snap.id, mapped, ExerciseStorage.LEGACY) ?: return@withContext null
                    if (ex.createdBy.isBlank()) ex.copy(createdBy = userId) else ex
                }
                null -> getExerciseById(exerciseId) ?: run {
                    val snap = db.collection("clinics").document(userId).collection("exercises")
                        .document(exerciseId).get().await()
                    if (!snap.exists()) return@run null
                    val mapped = snap.data?.mapValues { it.value }
                    val ex = toExercise(snap.id, mapped, ExerciseStorage.LEGACY) ?: return@run null
                    if (ex.createdBy.isBlank()) ex.copy(createdBy = userId) else ex
                }
            }
        }

    suspend fun getAllExercises(userId: String, forceRefresh: Boolean = false): List<Exercise> =
        withContext(Dispatchers.IO) {
            if (!forceRefresh) {
                ExerciseLibraryCache.peekExercises(userId)?.let { return@withContext it }
            }
            fetchAllExercisesFromFirestore(userId).also { ExerciseLibraryCache.putExercises(userId, it) }
        }

    private suspend fun fetchAllExercisesFromFirestore(userId: String): List<Exercise> {
        val sharedSnap = db.collection("sharedExercises")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(PAGE_LIMIT)
            .get()
            .await()
        val shared = sharedSnap.documents.mapNotNull { doc ->
            toExercise(doc.id, doc.data?.mapValues { it.value }, null)
        }
        val sharedIds = shared.map { it.id }.toSet()

        val legacy = try {
            db.collection("clinics").document(userId).collection("exercises")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(PAGE_LIMIT)
                .get()
                .await()
                .documents
                .mapNotNull { doc ->
                    val ex = toExercise(doc.id, doc.data?.mapValues { it.value }, ExerciseStorage.LEGACY)
                        ?: return@mapNotNull null
                    if (ex.createdBy.isBlank()) ex.copy(createdBy = userId) else ex
                }
                .filter { it.id !in sharedIds }
        } catch (_: Exception) {
            emptyList()
        }

        return (shared + legacy).sortedByDescending { it.createdAt.time }
    }

    private fun invalidateLibraryCache() {
        ExerciseLibraryCache.invalidate()
    }

    suspend fun findMatchingExercise(normalizedName: String, equipment: String, style: String): Exercise? =
        withContext(Dispatchers.IO) {
            val snap = db.collection("sharedExercises")
                .whereEqualTo("normalizedName", normalizedName)
                .whereEqualTo("equipment", equipment)
                .whereEqualTo("style", style)
                .limit(1)
                .get()
                .await()
            snap.documents.firstOrNull()?.let { toExercise(it.id, it.data?.mapValues { en -> en.value }, null) }
        }

    suspend fun createExercise(
        input: ExerciseCreateFields,
        preferredId: String? = null,
    ): Exercise = withContext(Dispatchers.IO) {
        val ref =
            if (!preferredId.isNullOrBlank()) {
                db.collection("sharedExercises").document(preferredId)
            } else {
                db.collection("sharedExercises").document()
            }
        val id = ref.id
        val fields = buildExerciseWritableMap(input)
        fields["createdAt"] = FieldValue.serverTimestamp()
        fields["updatedAt"] = FieldValue.serverTimestamp()
        val payload = stripUndefined(fields)
        ref.set(payload).await()
        invalidateLibraryCache()
        getExerciseById(id) ?: error("Failed to read created exercise")
    }

    suspend fun updateExercise(
        userId: String,
        exerciseId: String,
        fields: Map<String, Any?>,
        storage: ExerciseStorage?,
    ): Unit = withContext(Dispatchers.IO) {
        val ref = resolveUpdateRef(userId, exerciseId, storage)
        val merged = fields.toMutableMap()
        merged["updatedAt"] = FieldValue.serverTimestamp()
        ref.update(stripUndefined(merged)).await()
        invalidateLibraryCache()
    }

    suspend fun approveExercise(userId: String, exerciseId: String, storage: ExerciseStorage?) {
        updateExercise(
            userId,
            exerciseId,
            mapOf("status" to "approved", "approved" to true),
            storage,
        )
    }

    suspend fun setExerciseDraft(userId: String, exerciseId: String, storage: ExerciseStorage?) {
        updateExercise(
            userId,
            exerciseId,
            mapOf("status" to "draft", "approved" to false),
            storage,
        )
    }

    suspend fun archiveExercise(userId: String, exerciseId: String, storage: ExerciseStorage?) {
        updateExercise(
            userId,
            exerciseId,
            mapOf("status" to "archived", "approved" to false),
            storage,
        )
    }
}

data class ExerciseCreateFields(
    val name: String,
    val normalizedName: String,
    val canonicalKey: String?,
    val bodyArea: String,
    val equipment: String,
    val style: String,
    val imageUrl: String,
    val prompt: String,
    val instructions: List<String>,
    val keyPoints: List<String>?,
    val sets: String,
    val reps: String,
    val time: String?,
    val frequency: String,
    val progressions: List<String>?,
    val regressions: List<String>?,
    val notes: String,
    val attachments: List<ExerciseAttachment>?,
    val status: String,
    val approved: Boolean,
    val safety: ExerciseSafety?,
    val createdBy: String,
    val tags: List<String>?,
    val folder: String?,
)

@Suppress("UNCHECKED_CAST")
private fun buildExerciseWritableMap(f: ExerciseCreateFields): MutableMap<String, Any?> =
    mutableMapOf<String, Any?>(
        "name" to f.name,
        "normalizedName" to f.normalizedName,
        "bodyArea" to f.bodyArea,
        "equipment" to f.equipment,
        "style" to f.style,
        "imageUrl" to f.imageUrl,
        "prompt" to f.prompt,
        "instructions" to f.instructions,
        "sets" to f.sets,
        "reps" to f.reps,
        "frequency" to f.frequency,
        "notes" to f.notes,
        "status" to f.status,
        "approved" to f.approved,
        "createdBy" to f.createdBy,
    ).also { map ->
        f.canonicalKey?.let { map["canonicalKey"] = it }
        f.keyPoints?.let { map["keyPoints"] = it }
        f.time?.let { map["time"] = it }
        f.progressions?.let { map["progressions"] = it }
        f.regressions?.let { map["regressions"] = it }
        f.tags?.let { map["tags"] = it }
        f.folder?.let { map["folder"] = it }
        f.attachments?.let { list ->
            map["attachments"] = list.map { a ->
                mapOf(
                    "id" to a.id,
                    "label" to a.label,
                    "url" to a.url,
                    "type" to a.type,
                    "clinicianApproved" to a.clinicianApproved,
                    "createdAt" to Timestamp(a.createdAt),
                )
            }
        }
        f.safety?.let { s ->
            map["safety"] = hashMapOf(
                "moderationPassed" to s.moderationPassed,
                "blockedReason" to s.blockedReason,
                "reviewedByClinician" to s.reviewedByClinician,
            )
        }
    }
