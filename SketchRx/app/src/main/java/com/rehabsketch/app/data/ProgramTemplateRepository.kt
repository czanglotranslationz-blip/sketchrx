package com.rehabsketch.app.data

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.model.ProgramTemplate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.Date
import java.util.UUID

object ProgramTemplateRepository {

    private fun col(userId: String) =
        FirebaseFirestore.getInstance()
            .collection("clinics")
            .document(userId)
            .collection("programTemplates")

    suspend fun list(userId: String): List<ProgramTemplate> =
        withContext(Dispatchers.IO) {
            col(userId)
                .orderBy("updatedAt", Query.Direction.DESCENDING)
                .limit(50)
                .get()
                .await()
                .documents
                .mapNotNull { doc ->
                    val d = doc.data ?: return@mapNotNull null
                    @Suppress("UNCHECKED_CAST")
                    val items = (d["items"] as? List<Map<String, Any?>>)?.mapNotNull { raw ->
                        parseProgramItemMap(raw)
                    } ?: emptyList()
                    ProgramTemplate(
                        id = doc.id,
                        name = d["name"] as? String ?: "",
                        description = d["description"] as? String,
                        pdfStyle = d["pdfStyle"] as? String,
                        items = items,
                        tags = (d["tags"] as? List<*>)?.mapNotNull { it as? String },
                        createdAt = toDate(d["createdAt"]),
                        updatedAt = toDate(d["updatedAt"]),
                    )
                }
        }

    suspend fun saveFromProgram(userId: String, program: ExerciseProgram, name: String): String =
        withContext(Dispatchers.IO) {
            val items =
                program.items.sortedBy { it.order }.mapIndexed { index, item ->
                    item.copy(id = UUID.randomUUID().toString(), order = index)
                }
            val payload =
                mapOf(
                    "name" to name.trim().ifBlank { program.title },
                    "pdfStyle" to program.pdfStyle,
                    "items" to items.map { stripUndefined(it.toFirestoreMap()) },
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            val ref = col(userId).add(payload).await()
            ref.id
        }

    suspend fun createProgramFromTemplate(userId: String, template: ProgramTemplate): ExerciseProgram =
        withContext(Dispatchers.IO) {
            val items =
                template.items.mapIndexed { index, item ->
                    item.copy(id = UUID.randomUUID().toString(), order = index)
                }
            val program =
                ProgramRepository.createProgram(
                    userId,
                    template.name,
                    patientLabel = null,
                    pdfStyle = template.pdfStyle,
                )
            ProgramRepository.updateProgram(
                userId,
                program.id,
                mapOf("items" to items.map { stripUndefined(it.toFirestoreMap()) }),
            )
            ProgramRepository.getProgram(userId, program.id) ?: program.copy(items = items)
        }

    private fun parseProgramItemMap(raw: Map<String, Any?>): ProgramExerciseItem? {
        return try {
            ProgramExerciseItem(
                id = raw["id"] as? String ?: UUID.randomUUID().toString(),
                exerciseId = raw["exerciseId"] as? String ?: "",
                name = raw["name"] as? String ?: "",
                imageUrl = raw["imageUrl"] as? String ?: "",
                bodyArea = raw["bodyArea"] as? String ?: "",
                equipment = raw["equipment"] as? String ?: "",
                instructions = (raw["instructions"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
                keyPoints = (raw["keyPoints"] as? List<*>)?.mapNotNull { it as? String },
                sets = raw["sets"] as? String ?: "",
                reps = raw["reps"] as? String ?: "",
                time = raw["time"] as? String,
                frequency = raw["frequency"] as? String ?: "",
                progressions = (raw["progressions"] as? List<*>)?.mapNotNull { it as? String },
                regressions = (raw["regressions"] as? List<*>)?.mapNotNull { it as? String },
                notes = raw["notes"] as? String ?: "",
                attachments = null,
                order = (raw["order"] as? Number)?.toInt() ?: 0,
                section = raw["section"] as? String,
            )
        } catch (_: Exception) {
            null
        }
    }
}
