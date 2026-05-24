package com.rehabsketch.app.ui.programs

import android.view.View
import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentManager
import androidx.lifecycle.lifecycleScope
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ActiveProgramStore
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.model.Exercise
import kotlinx.coroutines.launch

object QuickAddCoordinator {

    fun handleQuickAdd(
        fragment: Fragment,
        fm: FragmentManager,
        exercise: Exercise,
        snackbarAnchor: View,
        onAdded: (() -> Unit)? = null,
    ) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val programId = ActiveProgramStore.getLastActiveProgramId(fragment.requireContext())
        if (programId == null) {
            AddToProgramBottomSheet.show(fm, exercise)
            return
        }

        fragment.lifecycleScope.launch {
            val program = runCatching { ProgramRepository.getProgram(uid, programId) }.getOrNull()
            if (program == null) {
                AddToProgramBottomSheet.show(fm, exercise)
                return@launch
            }
            when (val result = ProgramExerciseActions.addExerciseToProgramOrNotify(uid, programId, exercise)) {
                AddExerciseResult.Added -> {
                    ActiveProgramStore.setLastActiveProgram(fragment.requireContext(), programId)
                    Snackbar.make(snackbarAnchor, R.string.added_to_program, Snackbar.LENGTH_SHORT).show()
                    onAdded?.invoke()
                }
                AddExerciseResult.AlreadyInProgram -> {
                    Snackbar.make(snackbarAnchor, R.string.already_in_program, Snackbar.LENGTH_SHORT).show()
                }
                is AddExerciseResult.ProgramFull -> {
                    Snackbar.make(
                        snackbarAnchor,
                        fragment.getString(R.string.program_exercise_limit, result.maxExercises),
                        Snackbar.LENGTH_LONG,
                    ).show()
                }
                is AddExerciseResult.Error -> {
                    Snackbar.make(snackbarAnchor, result.message, Snackbar.LENGTH_LONG).show()
                }
            }
        }
    }
}
