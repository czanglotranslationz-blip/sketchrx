package com.rehabsketch.app.programs

import com.rehabsketch.app.model.TierLimits
import kotlin.math.min

/** Absolute ceiling enforced in Firestore rules. */
const val ABSOLUTE_MAX_EXERCISES_PER_PROGRAM = 24

/** Legacy default; prefer [effectiveMaxExercises] with tier limits. */
const val MAX_EXERCISES_PER_PROGRAM = 12

fun effectiveMaxExercises(limits: TierLimits): Int {
    if (limits.maxExercisesPerProgram < 0) return ABSOLUTE_MAX_EXERCISES_PER_PROGRAM
    return min(limits.maxExercisesPerProgram, ABSOLUTE_MAX_EXERCISES_PER_PROGRAM)
}

fun programExerciseLimitMessage(max: Int): String =
    "Each program can include at most $max exercises."
