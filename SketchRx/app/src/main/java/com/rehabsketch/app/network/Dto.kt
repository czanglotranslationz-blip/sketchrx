package com.rehabsketch.app.network

import com.google.gson.annotations.SerializedName

data class AiOptionsDto(
    @SerializedName("instructions") val instructions: Boolean?,
    @SerializedName("keyPoints") val keyPoints: Boolean?,
    @SerializedName("progressions") val progressions: Boolean?,
    @SerializedName("dosage") val dosage: Boolean?,
)

data class GenerateExerciseRequestDto(
    @SerializedName("exerciseName") val exerciseName: String,
    @SerializedName("notes") val notes: String?,
    @SerializedName("bodyArea") val bodyArea: String,
    @SerializedName("equipment") val equipment: String,
    @SerializedName("style") val style: String,
    @SerializedName("userId") val userId: String?,
    @SerializedName("idToken") val idToken: String?,
    @SerializedName("aiOptions") val aiOptions: AiOptionsDto?,
    @SerializedName("sketchDetail") val sketchDetail: String?,
    @SerializedName("textDetail") val textDetail: String?,
    @SerializedName("conservativeMode") val conservativeMode: Boolean?,
)

data class RecordPdfExportRequestDto(
    @SerializedName("idToken") val idToken: String,
)

data class GenerateExerciseResponseDto(
    @SerializedName("imageBase64") val imageBase64: String?,
    @SerializedName("prompt") val prompt: String?,
    @SerializedName("suggestedInstructions") val suggestedInstructions: List<String>?,
    @SerializedName("suggestedKeyPoints") val suggestedKeyPoints: List<String>?,
    @SerializedName("suggestedSets") val suggestedSets: String?,
    @SerializedName("suggestedReps") val suggestedReps: String?,
    @SerializedName("suggestedFrequency") val suggestedFrequency: String?,
    @SerializedName("suggestedProgressions") val suggestedProgressions: List<String>?,
    @SerializedName("suggestedRegressions") val suggestedRegressions: List<String>?,
    @SerializedName("model") val model: String?,
    @SerializedName("error") val error: String?,
    @SerializedName("detail") val detail: String?,
    @SerializedName("code") val code: String?,
    @SerializedName("monthlyCount") val monthlyCount: Int?,
    @SerializedName("monthlyLimit") val monthlyLimit: Int?,
)

data class ShareAttachDto(
    @SerializedName("id") val id: String?,
    @SerializedName("label") val label: String?,
    @SerializedName("url") val url: String?,
    @SerializedName("type") val type: String?,
    @SerializedName("clinicianApproved") val clinicianApproved: Boolean?,
)

data class ShareItemDto(
    @SerializedName("id") val id: String?,
    @SerializedName("exerciseId") val exerciseId: String?,
    @SerializedName("name") val name: String?,
    @SerializedName("imageUrl") val imageUrl: String?,
    @SerializedName("bodyArea") val bodyArea: String?,
    @SerializedName("equipment") val equipment: String?,
    @SerializedName("instructions") val instructions: List<String>?,
    @SerializedName("sets") val sets: String?,
    @SerializedName("reps") val reps: String?,
    @SerializedName("frequency") val frequency: String?,
    @SerializedName("notes") val notes: String?,
    @SerializedName("attachments") val attachments: List<ShareAttachDto>?,
    @SerializedName("order") val order: Int?,
)

data class ShareProgramDto(
    @SerializedName("id") val id: String?,
    @SerializedName("title") val title: String?,
    @SerializedName("patientLabel") val patientLabel: String?,
    @SerializedName("items") val items: List<ShareItemDto>?,
)

data class ShareEnvelopeDto(
    @SerializedName("program") val program: ShareProgramDto?,
    @SerializedName("clinicName") val clinicName: String?,
    @SerializedName("clinicianName") val clinicianName: String?,
    @SerializedName("logoUrl") val logoUrl: String?,
    @SerializedName("disclaimer") val disclaimer: String?,
    @SerializedName("error") val error: String?,
)
