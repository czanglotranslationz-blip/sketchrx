package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.fragment.app.setFragmentResult
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ActiveProgramStore
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.BottomSheetAddToProgramBinding
import com.rehabsketch.app.databinding.ItemProgramPickerRowBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.ExerciseStorage
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import kotlinx.coroutines.launch

class AddToProgramBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.add_to_program

    private var binding: BottomSheetAddToProgramBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetAddToProgramBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val exerciseId = requireArguments().getString(ARG_EXERCISE_ID).orEmpty()
        val storage = parseStorage(requireArguments().getString(ARG_STORAGE))
        val displayName = requireArguments().getString(ARG_EXERCISE_NAME).orEmpty()

        b.pickerTitle.isVisible = false
        b.pickerSubtitle.text = displayName
        b.cancelPickerButton.setOnClickListener { dismiss() }

        b.addToNewProgramButton.setOnClickListener {
            lifecycleScope.launch {
                b.addToNewProgramButton.isEnabled = false
                val exercise = loadExercise(uid, exerciseId, storage) ?: run {
                    b.addToNewProgramButton.isEnabled = true
                    return@launch
                }
                val (result, program) = ProgramExerciseActions.addToNewProgram(uid, exercise)
                b.addToNewProgramButton.isEnabled = true
                handleResult(result, program?.id, openBuilder = true)
            }
        }

        b.currentDraftCard.setOnClickListener {
            lifecycleScope.launch {
                val exercise = loadExercise(uid, exerciseId, storage) ?: return@launch
                val programId = ActiveProgramStore.getLastActiveProgramId(requireContext()) ?: return@launch
                val result = ProgramExerciseActions.addExerciseToProgramOrNotify(uid, programId, exercise)
                handleResult(result, programId)
            }
        }

        lifecycleScope.launch {
            val exercise = loadExercise(uid, exerciseId, storage) ?: return@launch
            configureDraftCard(uid)
            loadPrograms(uid, exercise)
        }
    }

    private suspend fun configureDraftCard(uid: String) {
        val b = binding ?: return
        val programId = ActiveProgramStore.getLastActiveProgramId(requireContext())
        if (programId == null) {
            b.currentDraftCard.isVisible = false
            return
        }
        val program = ProgramRepository.getProgram(uid, programId)
        if (program == null) {
            b.currentDraftCard.isVisible = false
            return
        }
        b.currentDraftCard.isVisible = true
        val title = program.title.ifBlank { getString(R.string.draft_program_title) }
        b.currentDraftSubtitle.text = "$title — ${getString(R.string.add_to_current_draft_subtitle)}"
    }

    private suspend fun loadExercise(uid: String, exerciseId: String, storage: ExerciseStorage?): Exercise? {
        return try {
            ExerciseRepository.getExerciseForUser(uid, exerciseId, storage)
        } catch (e: Exception) {
            val b = binding ?: return null
            Snackbar.make(b.root, e.localizedMessage ?: getString(R.string.load_failed), Snackbar.LENGTH_LONG).show()
            null
        }
    }

    private suspend fun loadPrograms(uid: String, exercise: Exercise) {
        val b = binding ?: return
        b.pickerLoading.isVisible = true
        try {
            val programs = ProgramRepository.listPrograms(uid)
            b.pickerLoading.isVisible = false

            if (programs.isEmpty()) {
                b.chooseExistingLabel.isVisible = false
                b.programPickerList.isVisible = false
                b.addToNewProgramButton.text = getString(R.string.create_first_program)
                return
            }

            b.chooseExistingLabel.isVisible = true
            b.programPickerList.isVisible = true
            b.programPickerList.layoutManager = LinearLayoutManager(requireContext())
            b.programPickerList.adapter =
                ProgramPickerAdapter(programs) { program ->
                    lifecycleScope.launch {
                        val result =
                            ProgramExerciseActions.addExerciseToProgramOrNotify(uid, program.id, exercise)
                        handleResult(result, program.id)
                    }
                }
        } catch (e: Exception) {
            b.pickerLoading.isVisible = false
            Snackbar.make(b.root, e.localizedMessage ?: getString(R.string.load_failed), Snackbar.LENGTH_LONG).show()
        }
    }

    private fun handleResult(result: AddExerciseResult, programId: String?, openBuilder: Boolean = false) {
        val anchor = parentFragment?.view ?: view ?: return
        when (result) {
            AddExerciseResult.Added -> {
                programId?.let { ActiveProgramStore.setLastActiveProgram(requireContext(), it) }
                setFragmentResult(
                    REQUEST_KEY,
                    bundleOf(
                        RESULT_TYPE to RESULT_ADDED,
                        RESULT_PROGRAM_ID to programId,
                        RESULT_EXERCISE_ID to requireArguments().getString(ARG_EXERCISE_ID),
                        RESULT_OPEN_BUILDER to openBuilder,
                    ),
                )
                Snackbar.make(anchor, R.string.added_to_program, Snackbar.LENGTH_SHORT).show()
                dismiss()
            }
            AddExerciseResult.AlreadyInProgram -> {
                Snackbar.make(anchor, R.string.already_in_program, Snackbar.LENGTH_SHORT).show()
            }
            is AddExerciseResult.ProgramFull -> {
                Snackbar.make(
                    anchor,
                    getString(R.string.program_exercise_limit, result.maxExercises),
                    Snackbar.LENGTH_LONG,
                ).show()
            }
            is AddExerciseResult.Error -> {
                Snackbar.make(anchor, result.message, Snackbar.LENGTH_LONG).show()
            }
        }
    }

    private class ProgramPickerAdapter(
        private val programs: List<ExerciseProgram>,
        private val onPick: (ExerciseProgram) -> Unit,
    ) : RecyclerView.Adapter<ProgramPickerAdapter.VH>() {

        inner class VH(val row: ItemProgramPickerRowBinding) : RecyclerView.ViewHolder(row.root)

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
            VH(ItemProgramPickerRowBinding.inflate(LayoutInflater.from(parent.context), parent, false))

        override fun onBindViewHolder(holder: VH, position: Int) {
            val program = programs[position]
            holder.row.programPickerTitle.text = program.title.ifBlank { holder.row.root.context.getString(R.string.program_builder) }
            holder.row.programPickerMeta.text =
                holder.row.root.context.getString(
                    R.string.exercise_count_pattern,
                    program.items.size,
                    program.status.ifBlank { "draft" },
                )
            holder.row.root.setOnClickListener { onPick(program) }
        }

        override fun getItemCount(): Int = programs.size
    }

    companion object {
        const val TAG = "AddToProgramBottomSheet"
        const val REQUEST_KEY = "add_to_program_result"
        const val RESULT_TYPE = "result_type"
        const val RESULT_ADDED = "added"
        const val RESULT_PROGRAM_ID = "program_id"
        const val RESULT_EXERCISE_ID = "exercise_id"
        const val RESULT_OPEN_BUILDER = "open_builder"

        private const val ARG_EXERCISE_ID = "exercise_id"
        private const val ARG_EXERCISE_NAME = "exercise_name"
        private const val ARG_STORAGE = "storage"

        fun show(fm: androidx.fragment.app.FragmentManager, exercise: Exercise) {
            if (fm.findFragmentByTag(TAG) != null) return
            AddToProgramBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_EXERCISE_ID to exercise.id,
                            ARG_EXERCISE_NAME to exercise.name,
                            ARG_STORAGE to exercise.storage?.value,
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
