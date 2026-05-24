package com.rehabsketch.app.ui.programs

import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.programs.effectiveMaxExercises
import com.rehabsketch.app.programs.buildProgramItemFromExercise

sealed class AddExerciseResult {
    data object Added : AddExerciseResult()
    data object AlreadyInProgram : AddExerciseResult()
    data class ProgramFull(val maxExercises: Int) : AddExerciseResult()
    data class Error(val message: String) : AddExerciseResult()
}

object ProgramExerciseActions {

    suspend fun addExerciseToProgramOrNotify(
        uid: String,
        programId: String,
        exercise: Exercise,
    ): AddExerciseResult {
        return try {
            val program = ProgramRepository.getProgram(uid, programId)
                ?: return AddExerciseResult.Error("Program not found.")
            val clinic = ClinicRepository.getClinicSettings(uid)
            val maxExercises = effectiveMaxExercises(ClinicRepository.getTierLimits(clinic.tier))
            if (program.items.size >= maxExercises) {
                return AddExerciseResult.ProgramFull(maxExercises)
            }
            if (program.items.any { it.exerciseId == exercise.id }) {
                return AddExerciseResult.AlreadyInProgram
            }
            val nextOrder = (program.items.maxOfOrNull { it.order } ?: -1) + 1
            ProgramRepository.addExerciseToProgram(
                uid,
                programId,
                buildProgramItemFromExercise(exercise, nextOrder),
            )
            AddExerciseResult.Added
        } catch (e: Exception) {
            AddExerciseResult.Error(e.localizedMessage ?: "Could not add exercise.")
        }
    }

    suspend fun replaceProgramExercise(
        uid: String,
        programId: String,
        itemId: String,
        exercise: Exercise,
    ): AddExerciseResult {
        return try {
            val program = ProgramRepository.getProgram(uid, programId)
                ?: return AddExerciseResult.Error("Program not found.")
            val existing = program.items.find { it.id == itemId }
                ?: return AddExerciseResult.Error("Exercise not found in program.")
            val replacement =
                buildProgramItemFromExercise(exercise, existing.order).copy(
                    id = existing.id,
                    sets = existing.sets,
                    reps = existing.reps,
                    time = existing.time,
                    frequency = existing.frequency,
                    notes = existing.notes,
                )
            val next = program.items.map { if (it.id == itemId) replacement else it }
            ProgramRepository.reorderProgramItems(uid, programId, next)
            AddExerciseResult.Added
        } catch (e: Exception) {
            AddExerciseResult.Error(e.localizedMessage ?: "Could not replace exercise.")
        }
    }

    suspend fun addToNewProgram(
        uid: String,
        exercise: Exercise,
        title: String? = null,
    ): Pair<AddExerciseResult, ExerciseProgram?> {
        return try {
            val programTitle = title?.takeIf { it.isNotBlank() } ?: exercise.name.ifBlank { "New program" }
            val program = ProgramRepository.createProgram(uid, programTitle, null, null)
            when (val result = addExerciseToProgramOrNotify(uid, program.id, exercise)) {
                is AddExerciseResult.Added -> Pair(result, program)
                else -> Pair(result, null)
            }
        } catch (e: Exception) {
            Pair(AddExerciseResult.Error(e.localizedMessage ?: "Could not create program."), null)
        }
    }
}
