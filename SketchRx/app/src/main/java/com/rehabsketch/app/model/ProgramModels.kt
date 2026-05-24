package com.rehabsketch.app.model

import java.util.Date

data class ProgramMetadata(
    val clientInitials: String?,
    val focus: String?,
    val phase: String?,
    val notes: String?,
)

data class ProgramItemAttachment(
    val id: String,
    val label: String,
    val url: String,
    val type: String,
    val clinicianApproved: Boolean,
)

data class ProgramExerciseItem(
    val id: String,
    val exerciseId: String,
    val name: String,
    val imageUrl: String,
    val bodyArea: String,
    val equipment: String,
    val instructions: List<String>,
    val keyPoints: List<String>?,
    val sets: String,
    val reps: String,
    val time: String?,
    val frequency: String,
    val progressions: List<String>?,
    val regressions: List<String>?,
    val notes: String,
    val attachments: List<ProgramItemAttachment>?,
    val order: Int,
    val section: String?,
)

data class ExerciseProgram(
    val id: String,
    val title: String,
    val patientLabel: String?,
    val metadata: ProgramMetadata?,
    val items: List<ProgramExerciseItem>,
    val status: ProgramStatus,
    val pdfStyle: PdfStyle?,
    val shareEnabled: Boolean,
    val shareToken: String?,
    val shareExpiresAt: Date?,
    val exportedAt: Date?,
    val reviewedAt: Date?,
    val createdBy: String,
    val createdAt: Date,
    val updatedAt: Date,
)
