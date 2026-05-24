package com.rehabsketch.app.programs

import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.model.ProgramItemAttachment
import java.util.UUID

fun buildProgramItemFromExercise(exercise: Exercise, order: Int): ProgramExerciseItem {
    val clinicianAttachments = exercise.attachments
        ?.filter { it.clinicianApproved }
        ?.map {
            ProgramItemAttachment(
                id = it.id,
                label = it.label,
                url = it.url,
                type = it.type,
                clinicianApproved = it.clinicianApproved,
            )
        }
        ?.takeIf { it.isNotEmpty() }
    return ProgramExerciseItem(
        id = UUID.randomUUID().toString(),
        exerciseId = exercise.id,
        name = exercise.name,
        imageUrl = exercise.imageUrl,
        bodyArea = exercise.bodyArea,
        equipment = exercise.equipment,
        instructions = exercise.instructions.toList(),
        keyPoints = exercise.keyPoints,
        sets = exercise.sets,
        reps = exercise.reps,
        time = exercise.time,
        frequency = exercise.frequency,
        progressions = exercise.progressions,
        regressions = exercise.regressions,
        notes = exercise.notes,
        attachments = clinicianAttachments,
        order = order,
        section = exercise.folder,
    )
}
