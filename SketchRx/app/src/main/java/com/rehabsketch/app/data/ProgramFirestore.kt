package com.rehabsketch.app.data

import com.google.firebase.Timestamp
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.model.ProgramMetadata
import java.util.Date

@Suppress("UNCHECKED_CAST")
fun ProgramExerciseItem.toFirestoreMap(): HashMap<String, Any?> =
    hashMapOf<String, Any?>(
        "id" to id,
        "exerciseId" to exerciseId,
        "name" to name,
        "imageUrl" to imageUrl,
        "bodyArea" to bodyArea,
        "equipment" to equipment,
        "instructions" to instructions,
        "sets" to sets,
        "reps" to reps,
        "frequency" to frequency,
        "notes" to notes,
        "order" to order,
    ).also { map ->
        keyPoints?.let { map["keyPoints"] = it }
        time?.let { map["time"] = it }
        progressions?.let { map["progressions"] = it }
        regressions?.let { map["regressions"] = it }
        attachments?.let { attachmentList ->
            map["attachments"] = attachmentList.map { a ->
                mapOf(
                    "id" to a.id,
                    "label" to a.label,
                    "url" to a.url,
                    "type" to a.type,
                    "clinicianApproved" to a.clinicianApproved,
                )
            }
        }
        section?.let { map["section"] = it }
    }

fun metadataToFirestore(m: ProgramMetadata?): HashMap<String, Any?>? {
    if (m == null) return null
    return hashMapOf<String, Any?>().also {
        m.clientInitials?.let { v -> it["clientInitials"] = v }
        m.focus?.let { v -> it["focus"] = v }
        m.phase?.let { v -> it["phase"] = v }
        m.notes?.let { v -> it["notes"] = v }
    }.takeIf { it.isNotEmpty() }
}

fun dateToFirestore(d: Date?): Any? =
    when (d) {
        null -> null
        else -> Timestamp(d)
    }
