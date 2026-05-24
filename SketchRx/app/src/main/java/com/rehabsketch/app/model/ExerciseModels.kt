package com.rehabsketch.app.model

import java.util.Date

data class ExerciseAttachment(
    val id: String,
    val label: String,
    val url: String,
    val type: String,
    val clinicianApproved: Boolean,
    val createdAt: Date,
)

data class ExerciseSafety(
    val moderationPassed: Boolean,
    val blockedReason: String?,
    val reviewedByClinician: Boolean,
)

data class Exercise(
    val id: String,
    val name: String,
    val normalizedName: String,
    val canonicalKey: String?,
    val bodyArea: BodyArea,
    val equipment: Equipment,
    val style: SketchStyle,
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
    val status: ExerciseStatus,
    val approved: Boolean,
    val safety: ExerciseSafety?,
    val createdBy: String,
    val createdAt: Date,
    val updatedAt: Date,
    val storage: ExerciseStorage?,
    val tags: List<String>?,
    val folder: String?,
) {
    val isArchived: Boolean get() = status == "archived"
    val displaySubtitle get() =
        listOf(bodyArea, equipment).filter { it.isNotBlank() }.joinToString(" · ")
}

data class AiGenerationOptions(
    val instructions: Boolean = true,
    val keyPoints: Boolean = true,
    val progressions: Boolean = false,
    val dosage: Boolean = false,
)

data class SimilarExerciseResult(
    val exercise: Exercise,
    val score: Double,
    val reason: String,
)
