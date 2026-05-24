package com.rehabsketch.app.model

import java.util.Date

data class ProgramTemplate(
    val id: String,
    val name: String,
    val description: String? = null,
    val pdfStyle: PdfStyle? = null,
    val items: List<ProgramExerciseItem>,
    val tags: List<String>? = null,
    val createdAt: Date,
    val updatedAt: Date,
)
