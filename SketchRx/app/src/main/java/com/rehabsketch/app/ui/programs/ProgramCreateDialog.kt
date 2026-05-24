package com.rehabsketch.app.ui.programs

import androidx.appcompat.app.AlertDialog
import androidx.core.os.bundleOf
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.rehabsketch.app.ui.shell.navigateOverlay
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.textfield.TextInputEditText
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.model.ExerciseProgram
import kotlinx.coroutines.launch

object ProgramCreateDialog {

    fun show(
        fragment: Fragment,
        userId: String,
        onCreated: ((ExerciseProgram) -> Unit)? = null,
        openBuilder: Boolean = false,
    ) {
        fragment.lifecycleScope.launch {
            val clinic = ClinicRepository.getClinicSettings(userId)
            val limits = ClinicRepository.getTierLimits(clinic.tier)
            val count = ProgramRepository.listPrograms(userId).size
            if (limits.programLimit >= 0 && count >= limits.programLimit) {
                MaterialAlertDialogBuilder(fragment.requireContext())
                    .setMessage(R.string.programs_limit_reached)
                    .setPositiveButton(android.R.string.ok, null)
                    .show()
                return@launch
            }

            val input =
                TextInputEditText(fragment.requireContext()).apply {
                    hint = fragment.getString(R.string.program_title_hint)
                }
            AlertDialog.Builder(fragment.requireContext())
                .setTitle(R.string.new_program)
                .setView(input)
                .setPositiveButton(R.string.save) { _, _ ->
                    val title = input.text?.toString()?.trim().orEmpty().ifBlank { "New program" }
                    fragment.lifecycleScope.launch {
                        val program = ProgramRepository.createProgram(userId, title, null, null)
                        onCreated?.invoke(program)
                        if (openBuilder) {
                            fragment.navigateOverlay(
                                R.id.programBuilderFragment,
                                bundleOf("programId" to program.id),
                            )
                        }
                    }
                }
                .setNegativeButton(android.R.string.cancel, null)
                .show()
        }
    }

    fun createDraftAndOpen(fragment: Fragment, userId: String) {
        fragment.lifecycleScope.launch {
            val clinic = ClinicRepository.getClinicSettings(userId)
            val limits = ClinicRepository.getTierLimits(clinic.tier)
            val count = ProgramRepository.listPrograms(userId).size
            if (limits.programLimit >= 0 && count >= limits.programLimit) {
                MaterialAlertDialogBuilder(fragment.requireContext())
                    .setMessage(R.string.programs_limit_reached)
                    .setPositiveButton(android.R.string.ok, null)
                    .show()
                return@launch
            }
            val program =
                ProgramRepository.createProgram(
                    userId,
                    fragment.getString(R.string.draft_program_title),
                    null,
                    null,
                )
            fragment.navigateOverlay(
                R.id.programBuilderFragment,
                bundleOf("programId" to program.id),
            )
        }
    }
}
