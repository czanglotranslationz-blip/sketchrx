package com.rehabsketch.app.data

import com.google.firebase.Timestamp
import com.rehabsketch.app.model.ClinicSettings
import com.rehabsketch.app.model.DEFAULT_DISCLAIMER
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseAttachment
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.ExerciseSafety
import com.rehabsketch.app.model.ExerciseStorage
import com.rehabsketch.app.model.PdfStyle
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.model.ProgramItemAttachment
import com.rehabsketch.app.model.ProgramMetadata
import com.rehabsketch.app.model.SketchDetail
import com.rehabsketch.app.model.TextDetail
import com.rehabsketch.app.model.TierOrder
import com.rehabsketch.app.model.UserTier
import java.util.Date

internal fun toDate(value: Any?): Date {
    return when (value) {
        is Timestamp -> value.toDate()
        is Date -> value
        else -> Date()
    }
}

@Suppress("UNCHECKED_CAST")
internal fun toExercise(id: String, data: Map<String, Any?>?, storage: ExerciseStorage?): Exercise? {
    if (data == null) return null
    val attachments = (data["attachments"] as? List<*>)?.mapNotNull { a ->
        val m = a as? Map<String, Any?> ?: return@mapNotNull null
        ExerciseAttachment(
            id = (m["id"] as? String) ?: "",
            label = (m["label"] as? String) ?: "",
            url = (m["url"] as? String) ?: "",
            type = (m["type"] as? String) ?: "other",
            clinicianApproved = (m["clinicianApproved"] as? Boolean) ?: false,
            createdAt = toDate(m["createdAt"]),
        )
    }?.takeIf { it.isNotEmpty() }

    val safetyMap = data["safety"] as? Map<String, Any?>
    val safety = safetyMap?.let {
        ExerciseSafety(
            moderationPassed = (it["moderationPassed"] as? Boolean) ?: true,
            blockedReason = it["blockedReason"] as? String,
            reviewedByClinician = (it["reviewedByClinician"] as? Boolean) ?: false,
        )
    }

    val tags = (data["tags"] as? List<*>)?.mapNotNull { it as? String }?.takeIf { it.isNotEmpty() }

    val approvedFlag = (data["approved"] as? Boolean) ?: false
    val rawStatus = data["status"] as? String
    val status = rawStatus ?: if (approvedFlag) "approved" else "draft"

    return Exercise(
        id = id,
        name = (data["name"] as? String) ?: "",
        normalizedName = (data["normalizedName"] as? String) ?: "",
        canonicalKey = data["canonicalKey"] as? String,
        bodyArea = (data["bodyArea"] as? String) ?: "General",
        equipment = (data["equipment"] as? String) ?: "None",
        style = (data["style"] as? String) ?: "Nostalgic sketch",
        imageUrl = (data["imageUrl"] as? String) ?: "",
        prompt = (data["prompt"] as? String) ?: "",
        instructions = (data["instructions"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        keyPoints = (data["keyPoints"] as? List<*>)?.mapNotNull { it as? String }?.takeIf { it.isNotEmpty() },
        sets = (data["sets"] as? String) ?: "",
        reps = (data["reps"] as? String) ?: "",
        time = data["time"] as? String,
        frequency = (data["frequency"] as? String) ?: "",
        progressions = (data["progressions"] as? List<*>)?.mapNotNull { it as? String }?.takeIf { it.isNotEmpty() },
        regressions = (data["regressions"] as? List<*>)?.mapNotNull { it as? String }?.takeIf { it.isNotEmpty() },
        notes = (data["notes"] as? String) ?: "",
        attachments = attachments,
        status = status,
        approved = approvedFlag,
        safety = safety,
        createdBy = (data["createdBy"] as? String) ?: "",
        createdAt = toDate(data["createdAt"]),
        updatedAt = toDate(data["updatedAt"]),
        storage = storage,
        tags = tags,
        folder = data["folder"] as? String,
    )
}

@Suppress("UNCHECKED_CAST")
internal fun toProgram(id: String, data: Map<String, Any?>): ExerciseProgram {
    val rawItems = (data["items"] as? List<*>) ?: emptyList<Any>()
    val items = rawItems.mapNotNull { itemRaw ->
        val item = itemRaw as? Map<String, Any?> ?: return@mapNotNull null
        val attachments = (item["attachments"] as? List<*>)?.mapNotNull { aRaw ->
            val a = aRaw as? Map<String, Any?> ?: return@mapNotNull null
            ProgramItemAttachment(
                id = (a["id"] as? String) ?: "",
                label = (a["label"] as? String) ?: "",
                url = (a["url"] as? String) ?: "",
                type = (a["type"] as? String) ?: "other",
                clinicianApproved = (a["clinicianApproved"] as? Boolean) ?: false,
            )
        }?.takeIf { it.isNotEmpty() }

        ProgramExerciseItem(
            id = (item["id"] as? String) ?: "",
            exerciseId = (item["exerciseId"] as? String) ?: "",
            name = (item["name"] as? String) ?: "",
            imageUrl = (item["imageUrl"] as? String) ?: "",
            bodyArea = (item["bodyArea"] as? String) ?: "",
            equipment = (item["equipment"] as? String) ?: "",
            instructions = (item["instructions"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
            keyPoints = (item["keyPoints"] as? List<*>)?.mapNotNull { it as? String }?.takeIf { it.isNotEmpty() },
            sets = (item["sets"] as? String) ?: "",
            reps = (item["reps"] as? String) ?: "",
            time = item["time"] as? String,
            frequency = (item["frequency"] as? String) ?: "",
            progressions = (item["progressions"] as? List<*>)?.mapNotNull { it as? String }
                ?.takeIf { it.isNotEmpty() },
            regressions = (item["regressions"] as? List<*>)?.mapNotNull { it as? String }
                ?.takeIf { it.isNotEmpty() },
            notes = (item["notes"] as? String) ?: "",
            attachments = attachments,
            order = (item["order"] as? Number)?.toInt() ?: 0,
            section = item["section"] as? String,
        )
    }

    val rawMeta = data["metadata"] as? Map<String, Any?>
    val metadata = rawMeta?.let {
        ProgramMetadata(
            clientInitials = it["clientInitials"] as? String,
            focus = it["focus"] as? String,
            phase = it["phase"] as? String,
            notes = it["notes"] as? String,
        )
    }

    return ExerciseProgram(
        id = id,
        title = (data["title"] as? String) ?: "",
        patientLabel = data["patientLabel"] as? String,
        metadata = metadata,
        items = items,
        status = (data["status"] as? String) ?: "draft",
        pdfStyle = data["pdfStyle"] as? String,
        shareEnabled = (data["shareEnabled"] as? Boolean) ?: false,
        shareToken = data["shareToken"] as? String,
        shareExpiresAt = data["shareExpiresAt"]?.let { toDate(it) },
        exportedAt = data["exportedAt"]?.let { toDate(it) },
        reviewedAt = data["reviewedAt"]?.let { toDate(it) },
        createdBy = (data["createdBy"] as? String) ?: "",
        createdAt = toDate(data["createdAt"]),
        updatedAt = toDate(data["updatedAt"]),
    )
}

private val validPdfStyles = setOf<PdfStyle>(
    "clinical_clean",
    "sketch_notebook",
    "patient_friendly",
    "minimal_monochrome",
    "print_a4",
)
private val validSketchDetail = setOf<SketchDetail>("simple", "standard", "detailed")
private val validTextDetail = setOf<TextDetail>("brief", "standard", "detailed")

internal fun clinicFromSnapshot(userId: String, data: Map<String, Any?>?): ClinicSettings {
    if (data == null) {
        return ClinicSettings(
            userId = userId,
            clinicName = "",
            clinicianName = "",
            logoUrl = null,
            defaultDisclaimer = DEFAULT_DISCLAIMER,
            tier = "free",
            brandColor = null,
            pdfFooter = null,
            defaultSets = null,
            defaultReps = null,
            defaultFrequency = null,
            defaultPdfStyle = null,
            sketchDetail = null,
            textDetail = null,
            conservativeMode = null,
        )
    }
    val rawTier = data["tier"] as? String
    val tier: UserTier = if (TierOrder.ALL.contains(rawTier)) rawTier!! else "free"
    val rawPdf = data["defaultPdfStyle"] as? String
    val sketch = data["sketchDetail"] as? String
    val text = data["textDetail"] as? String
    return ClinicSettings(
        userId = userId,
        clinicName = (data["clinicName"] as? String) ?: "",
        clinicianName = (data["clinicianName"] as? String) ?: "",
        logoUrl = data["logoUrl"] as? String,
        defaultDisclaimer = (data["defaultDisclaimer"] as? String) ?: DEFAULT_DISCLAIMER,
        tier = tier,
        brandColor = data["brandColor"] as? String,
        pdfFooter = data["pdfFooter"] as? String,
        defaultSets = data["defaultSets"] as? String,
        defaultReps = data["defaultReps"] as? String,
        defaultFrequency = data["defaultFrequency"] as? String,
        defaultPdfStyle = rawPdf?.takeIf { it in validPdfStyles },
        sketchDetail = sketch?.takeIf { it in validSketchDetail },
        textDetail = text?.takeIf { it in validTextDetail },
        conservativeMode = data["conservativeMode"] as? Boolean,
        defaultShareExpiryDays = (data["defaultShareExpiryDays"] as? Number)?.toInt(),
        omitHandoutLabelOnShare = data["omitHandoutLabelOnShare"] as? Boolean,
    )
}

fun stripUndefined(fields: Map<String, Any?>): Map<String, Any> {
    return fields.filterValues { it != null }.mapValues { (_, v) -> v!! }
}
