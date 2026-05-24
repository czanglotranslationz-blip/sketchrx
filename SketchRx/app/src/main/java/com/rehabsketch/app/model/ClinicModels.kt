package com.rehabsketch.app.model

data class TierLimits(
    val generationLimit: Int,
    val programLimit: Int,
    val shareLinksEnabled: Boolean,
    val maxExercisesPerProgram: Int = 12,
)

data class ClinicSettings(
    val userId: String,
    val clinicName: String,
    val clinicianName: String,
    val logoUrl: String?,
    val defaultDisclaimer: String,
    val tier: UserTier,
    val brandColor: String?,
    val pdfFooter: String?,
    val defaultSets: String?,
    val defaultReps: String?,
    val defaultFrequency: String?,
    val defaultPdfStyle: PdfStyle?,
    val sketchDetail: SketchDetail?,
    val textDetail: TextDetail?,
    val conservativeMode: Boolean?,
    val defaultShareExpiryDays: Int? = 30,
    val omitHandoutLabelOnShare: Boolean? = false,
)

const val DEFAULT_DISCLAIMER =
    "Move Sketch is an exercise illustration and documentation aid. All exercises must be reviewed " +
        "and approved by the qualified professional before being given to a client."
