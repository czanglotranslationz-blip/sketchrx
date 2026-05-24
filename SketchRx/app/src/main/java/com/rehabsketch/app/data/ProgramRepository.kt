package com.rehabsketch.app.data

import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.PdfStyle
import com.rehabsketch.app.model.ProgramExerciseItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.Date

object ProgramRepository {

    private val db get() = FirebaseFirestore.getInstance()

    private fun progCol(userId: String) =
        db.collection("clinics").document(userId).collection("programs")

    suspend fun createProgram(
        userId: String,
        title: String,
        patientLabel: String?,
        pdfStyle: PdfStyle?,
    ): ExerciseProgram =
        withContext(Dispatchers.IO) {
            val payload = mutableMapOf<String, Any?>(
                "title" to title,
                "items" to emptyList<Map<String, Any?>>(),
                "status" to "draft",
                "shareEnabled" to false,
                "createdBy" to userId,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            patientLabel?.let { payload["patientLabel"] = it }
            pdfStyle?.let { payload["pdfStyle"] = it }
            val ref = progCol(userId).document()
            ref.set(stripUndefined(payload)).await()
            val now = Date()
            ExerciseProgram(
                id = ref.id,
                title = title,
                patientLabel = patientLabel,
                metadata = null,
                items = emptyList(),
                status = "draft",
                pdfStyle = pdfStyle,
                shareEnabled = false,
                shareToken = null,
                shareExpiresAt = null,
                exportedAt = null,
                reviewedAt = null,
                createdBy = userId,
                createdAt = now,
                updatedAt = now,
            )
        }

    suspend fun getProgram(userId: String, programId: String): ExerciseProgram? =
        withContext(Dispatchers.IO) {
            val snap = progCol(userId).document(programId).get().await()
            if (!snap.exists()) return@withContext null
            val d = snap.data?.mapValues { it.value } ?: return@withContext null
            toProgram(snap.id, d)
        }

    suspend fun updateProgram(userId: String, programId: String, updates: Map<String, Any?>): Unit =
        withContext(Dispatchers.IO) {
            val merged = updates.toMutableMap()
            merged["updatedAt"] = FieldValue.serverTimestamp()
            progCol(userId).document(programId).update(stripUndefined(merged)).await()
        }

    suspend fun deleteProgram(userId: String, programId: String): Unit =
        withContext(Dispatchers.IO) {
            progCol(userId).document(programId).delete().await()
        }

    suspend fun archiveProgram(userId: String, programId: String): Unit =
        updateProgram(userId, programId, mapOf("status" to "archived"))

    suspend fun duplicateProgram(userId: String, programId: String): ExerciseProgram =
        withContext(Dispatchers.IO) {
            val source = getProgram(userId, programId) ?: error("Program not found.")
            val copy =
                createProgram(
                    userId,
                    "${source.title.ifBlank { "Program" }} (copy)",
                    source.patientLabel,
                    source.pdfStyle,
                )
            val copiedItems =
                source.items.sortedBy { it.order }.mapIndexed { index, item ->
                    item.copy(id = java.util.UUID.randomUUID().toString(), order = index)
                }
            val metaMap =
                source.metadata?.let { m ->
                    mapOf(
                        "clientInitials" to m.clientInitials,
                        "focus" to m.focus,
                        "phase" to m.phase,
                        "notes" to m.notes,
                    ).filterValues { it != null }
                }
            val updates = mutableMapOf<String, Any?>(
                "items" to
                    copiedItems.map { item ->
                        @Suppress("UNCHECKED_CAST")
                        stripUndefined(item.toFirestoreMap()) as Map<String, Any>
                    },
            )
            if (metaMap != null && metaMap.isNotEmpty()) {
                updates["metadata"] = metaMap
            }
            updateProgram(userId, copy.id, updates)
            getProgram(userId, copy.id) ?: copy.copy(items = copiedItems)
        }

    suspend fun listPrograms(userId: String): List<ExerciseProgram> =
        withContext(Dispatchers.IO) {
            progCol(userId)
                .orderBy("updatedAt", Query.Direction.DESCENDING)
                .limit(100)
                .get().await().documents.mapNotNull { doc ->
                    val d = doc.data?.mapValues { it.value } ?: return@mapNotNull null
                    toProgram(doc.id, d)
                }
        }

    suspend fun addExerciseToProgram(userId: String, programId: String, item: ProgramExerciseItem): Unit =
        withContext(Dispatchers.IO) {
            progCol(userId).document(programId).update(
                stripUndefined(
                    hashMapOf(
                        "items" to FieldValue.arrayUnion(item.toFirestoreMap()),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    ).toMutableMap(),
                ),
            ).await()
        }

    suspend fun removeExerciseFromProgram(userId: String, programId: String, item: ProgramExerciseItem): Unit =
        withContext(Dispatchers.IO) {
            progCol(userId).document(programId).update(
                stripUndefined(
                    hashMapOf(
                        "items" to FieldValue.arrayRemove(item.toFirestoreMap()),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    ).toMutableMap(),
                ),
            ).await()
        }

    suspend fun reorderProgramItems(
        userId: String,
        programId: String,
        orderedItems: List<ProgramExerciseItem>,
    ): Unit =
        withContext(Dispatchers.IO) {
            val serialized: List<Map<String, Any>> = orderedItems.map { item ->
                @Suppress("UNCHECKED_CAST")
                stripUndefined(item.toFirestoreMap()) as Map<String, Any>
            }
            updateProgram(userId, programId, mapOf("items" to serialized))
        }

    suspend fun updateProgramItem(
        userId: String,
        programId: String,
        itemId: String,
        updates: Map<String, Any?>,
    ): Unit =
        withContext(Dispatchers.IO) {
            val program = getProgram(userId, programId) ?: error("Program not found.")
            val next = program.items.map { item ->
                if (item.id == itemId) mergeProgramItem(item, updates) else item
            }
            reorderProgramItems(userId, programId, next)
        }

    suspend fun createProgramShare(
        userId: String,
        programId: String,
        shareToken: String,
        expiresAt: Date?,
        programTitle: String?,
    ): Unit =
        withContext(Dispatchers.IO) {
            val sharePayload = mutableMapOf<String, Any?>(
                "token" to shareToken,
                "clinicUserId" to userId,
                "programId" to programId,
                "enabled" to true,
                "expiresAt" to (expiresAt?.let { Timestamp(it) }),
                "createdAt" to FieldValue.serverTimestamp(),
            )
            db.collection("programShares").document(shareToken)
                .set(stripUndefined(sharePayload)).await()

            updateProgram(
                userId,
                programId,
                hashMapOf(
                    "shareEnabled" to true,
                    "shareToken" to shareToken,
                    "shareExpiresAt" to (expiresAt?.let { Timestamp(it) }),
                    "status" to "shared",
                ),
            )
            if (programTitle != null) {
                DashboardRepository.logActivity(userId, "program_shared", programTitle)
            }
        }

    suspend fun disableProgramShare(userId: String, programId: String, shareToken: String): Unit =
        withContext(Dispatchers.IO) {
            db.collection("programShares").document(shareToken).update(mapOf("enabled" to false)).await()
            updateProgram(
                userId,
                programId,
                mapOf("shareEnabled" to false, "status" to "approved"),
            )
        }

    suspend fun markProgramReviewed(userId: String, programId: String): Unit =
        withContext(Dispatchers.IO) {
            updateProgram(
                userId,
                programId,
                mapOf(
                    "status" to "approved",
                    "reviewedAt" to FieldValue.serverTimestamp(),
                ),
            )
        }

    fun generateShareToken(): String {
        val arr = ByteArray(18)
        java.security.SecureRandom().nextBytes(arr)
        return arr.joinToString("") { b -> "%02x".format((b.toInt() and 0xff)) }
    }
}

private fun mergeProgramItem(item: ProgramExerciseItem, updates: Map<String, Any?>): ProgramExerciseItem =
    ProgramExerciseItem(
        id = item.id,
        exerciseId = item.exerciseId,
        name = updates["name"]?.toString() ?: item.name,
        imageUrl = updates["imageUrl"]?.toString() ?: item.imageUrl,
        bodyArea = updates["bodyArea"]?.toString() ?: item.bodyArea,
        equipment = updates["equipment"]?.toString() ?: item.equipment,
        instructions = (updates["instructions"] as? List<*>)?.mapNotNull { it as? String } ?: item.instructions,
        keyPoints = (updates["keyPoints"] as? List<*>)?.mapNotNull { it as? String } ?: item.keyPoints,
        sets = updates["sets"]?.toString() ?: item.sets,
        reps = updates["reps"]?.toString() ?: item.reps,
        time = updates["time"]?.toString() ?: item.time,
        frequency = updates["frequency"]?.toString() ?: item.frequency,
        progressions = (updates["progressions"] as? List<*>)?.mapNotNull { it as? String }
            ?: item.progressions,
        regressions = (updates["regressions"] as? List<*>)?.mapNotNull { it as? String }
            ?: item.regressions,
        notes = updates["notes"]?.toString() ?: item.notes,
        attachments = item.attachments,
        order = (updates["order"] as? Number)?.toInt() ?: item.order,
        section = updates["section"]?.toString() ?: item.section,
    )
