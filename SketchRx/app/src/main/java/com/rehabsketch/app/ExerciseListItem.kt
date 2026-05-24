package com.rehabsketch.app

import com.rehabsketch.app.model.Exercise

sealed class ExerciseListItem {
    data class ExerciseRow(val exercise: Exercise) : ExerciseListItem()
    data object Skeleton : ExerciseListItem()
}
