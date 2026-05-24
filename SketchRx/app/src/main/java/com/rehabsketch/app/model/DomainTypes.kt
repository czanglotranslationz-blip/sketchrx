package com.rehabsketch.app.model

typealias BodyArea = String
typealias Equipment = String
typealias SketchStyle = String
typealias ExerciseStatus = String
typealias ProgramStatus = String
typealias PdfStyle = String
typealias SketchDetail = String
typealias TextDetail = String
typealias UserTier = String

enum class ExerciseStorage(val value: String) {
    SHARED("shared"),
    LEGACY("legacy"),
}

object BodyAreas {
    val ALL = listOf(
        "Shoulder",
        "Elbow",
        "Wrist/Hand",
        "Hip",
        "Knee",
        "Ankle/Foot",
        "Spine",
        "General",
    )
}

object EquipmentOptions {
    val ALL = listOf(
        "None",
        "Resistance band",
        "Dumbbell",
        "Chair",
        "Wall",
        "Foam roller",
        "Ball",
    )
}

object SketchStyles {
    val ALL = listOf("Nostalgic sketch", "Clean clinical", "Stick man only")
}

object ClinicalTags {
    val ALL = listOf(
        "Shoulder",
        "Knee",
        "Hip",
        "Ankle",
        "Spine",
        "Neuro",
        "Sports",
        "Post-op",
        "Balance",
        "Strength",
        "Mobility",
        "Tendon",
        "Paediatric",
        "Older adult",
    )
}

object TierOrder {
    val ALL = listOf("free", "starter", "pro", "clinic")
}
