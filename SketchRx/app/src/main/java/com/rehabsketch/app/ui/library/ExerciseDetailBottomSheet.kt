package com.rehabsketch.app.ui.library

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.fragment.app.setFragmentResult
import androidx.lifecycle.lifecycleScope
import androidx.navigation.Navigation
import coil.load
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.databinding.BottomSheetExerciseDetailBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseStorage
import com.rehabsketch.app.pdf.ExercisePdfShare
import com.rehabsketch.app.ui.programs.AddToProgramBottomSheet
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import kotlinx.coroutines.launch

class ExerciseDetailBottomSheet : AppBottomSheetFragment() {

    private var binding: BottomSheetExerciseDetailBinding? = null
    private var loaded: Exercise? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetExerciseDetailBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return

        b.addToProgramButton.setOnClickListener {
            val exercise = loaded ?: return@setOnClickListener
            val programId = requireArguments().getString(ARG_PROGRAM_ID)
            if (!programId.isNullOrBlank()) {
                parentFragmentManager.setFragmentResult(
                    REQUEST_QUICK_ADD,
                    bundleOf(
                        RESULT_EXERCISE_ID to exercise.id,
                        RESULT_PROGRAM_ID to programId,
                    ),
                )
                dismiss()
            } else {
                AddToProgramBottomSheet.show(parentFragmentManager, exercise)
                dismiss()
            }
        }

        b.shareExerciseButton.setOnClickListener {
            val exercise = loaded ?: return@setOnClickListener
            ExercisePdfShare.share(this, exercise)
        }

        b.editExerciseButton.setOnClickListener {
            val exercise = loaded ?: return@setOnClickListener
            val storageArg =
                when (exercise.storage) {
                    ExerciseStorage.LEGACY -> ExerciseStorage.LEGACY.value
                    else -> null
                }
            Navigation.findNavController(requireActivity(), R.id.nav_host_overlay).navigate(
                R.id.exerciseDetailFragment,
                bundleOf("exerciseId" to exercise.id, "storage" to storageArg),
            )
            dismiss()
        }

        lifecycleScope.launch { loadExercise(uid) }
    }

    private suspend fun loadExercise(uid: String) {
        val b = binding ?: return
        val exerciseId = requireArguments().getString(ARG_EXERCISE_ID).orEmpty()
        val storage = parseStorage(requireArguments().getString(ARG_STORAGE))

        b.loadingBar.isVisible = true
        b.contentGroup.isVisible = false
        b.errorText.isVisible = false

        try {
            val exercise =
                ExerciseRepository.getExerciseForUser(uid, exerciseId, storage) ?: run {
                    b.errorText.text = getString(R.string.load_failed)
                    b.errorText.isVisible = true
                    return
                }
            loaded = exercise
            populate(uid, exercise)
            b.contentGroup.isVisible = true
        } catch (e: Exception) {
            b.errorText.text = e.localizedMessage ?: getString(R.string.load_failed)
            b.errorText.isVisible = true
        } finally {
            b.loadingBar.isVisible = false
        }
    }

    private fun populate(uid: String, exercise: Exercise) {
        val b = binding ?: return

        b.detailTitle.text = exercise.name
        val equipment = exercise.equipment.ifBlank { "None" }
        b.detailMeta.text = "${exercise.bodyArea} · $equipment"

        if (exercise.imageUrl.isNotBlank()) {
            b.detailImage.load(exercise.imageUrl) {
                crossfade(true)
                placeholder(R.drawable.ic_exercise_placeholder)
                error(R.drawable.ic_exercise_placeholder)
            }
        } else {
            b.detailImage.setImageResource(R.drawable.ic_exercise_placeholder)
        }

        b.detailInstructions.text =
            exercise.instructions
                .mapIndexed { index, line -> "${index + 1}. $line" }
                .joinToString("\n")
                .ifBlank { "—" }

        val dosageParts = mutableListOf<String>()
        val setsReps =
            listOf(exercise.sets, exercise.reps).filter { it.isNotBlank() }.joinToString(" × ")
        if (setsReps.isNotBlank()) dosageParts.add(setsReps)
        exercise.time?.takeIf { it.isNotBlank() }?.let { dosageParts.add(it) }
        if (exercise.frequency.isNotBlank()) dosageParts.add(exercise.frequency)
        b.detailDosage.text =
            dosageParts.joinToString(" · ").ifBlank { getString(R.string.dosage_none) }

        val hasNotes = exercise.notes.isNotBlank()
        b.detailNotesLabel.isVisible = hasNotes
        b.detailNotes.isVisible = hasNotes
        b.detailNotes.text = exercise.notes

        val mine =
            exercise.createdBy == uid ||
                (exercise.storage == ExerciseStorage.LEGACY && exercise.createdBy.isBlank())
        val locked = exercise.isArchived
        b.editExerciseButton.isVisible = mine && !locked
    }

    companion object {
        const val TAG = "ExerciseDetailBottomSheet"
        const val REQUEST_QUICK_ADD = "exercise_detail_quick_add"
        const val RESULT_EXERCISE_ID = "exercise_id"
        const val RESULT_PROGRAM_ID = "program_id"

        private const val ARG_EXERCISE_ID = "exercise_id"
        private const val ARG_STORAGE = "storage"
        private const val ARG_PROGRAM_ID = "program_id"

        fun show(
            fm: androidx.fragment.app.FragmentManager,
            exerciseId: String,
            storage: ExerciseStorage? = null,
            programId: String? = null,
        ) {
            if (fm.findFragmentByTag(TAG) != null) return
            ExerciseDetailBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_EXERCISE_ID to exerciseId,
                            ARG_STORAGE to storage?.value,
                            ARG_PROGRAM_ID to programId,
                        )
                }.show(fm, TAG)
        }

        private fun parseStorage(value: String?): ExerciseStorage? =
            when (value?.lowercase()) {
                "legacy" -> ExerciseStorage.LEGACY
                else -> null
            }
    }
}
