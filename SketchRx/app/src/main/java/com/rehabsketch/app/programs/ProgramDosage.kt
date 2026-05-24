package com.rehabsketch.app.programs

import com.rehabsketch.app.model.ProgramExerciseItem

fun dosageSummary(item: ProgramExerciseItem): String {
    val parts = mutableListOf<String>()
    val setsReps = listOf(item.sets, item.reps).filter { it.isNotBlank() }.joinToString(" × ")
    if (setsReps.isNotBlank()) parts.add(setsReps)
    item.time?.takeIf { it.isNotBlank() }?.let { parts.add(it) }
    if (item.frequency.isNotBlank()) parts.add(item.frequency)
    return parts.joinToString(" · ").ifBlank { "—" }
}
