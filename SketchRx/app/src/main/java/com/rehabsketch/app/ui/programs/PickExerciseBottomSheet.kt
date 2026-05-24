package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.widget.doAfterTextChanged
import androidx.fragment.app.setFragmentResult
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.SimpleItemAnimator
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.ExerciseAdapter
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.databinding.DialogPickExerciseBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.ui.library.ExerciseDetailBottomSheet
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import kotlinx.coroutines.launch

class PickExerciseBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.add_exercise

    private var binding: DialogPickExerciseBinding? = null
    private var usable: List<Exercise> = emptyList()
    private lateinit var adapter: ExerciseAdapter

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        DialogPickExerciseBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val programId = requireArguments().getString(ARG_PROGRAM_ID).orEmpty()
        val replaceItemId = requireArguments().getString(ARG_REPLACE_ITEM_ID)
        val addedIds = requireArguments().getStringArrayList(ARG_ADDED_IDS)?.toSet().orEmpty()

        adapter =
            ExerciseAdapter(
                onPress = { exercise ->
                    ExerciseDetailBottomSheet.show(
                        childFragmentManager,
                        exercise.id,
                        exercise.storage,
                        programId,
                    )
                },
                onQuickAdd = { exercise ->
                    lifecycleScope.launch { onPickExercise(uid, programId, exercise, replaceItemId, b) }
                },
                isAdded = { exercise -> addedIds.contains(exercise.id) },
                showQuickAdd = true,
            )

        b.pickExerciseList.layoutManager = LinearLayoutManager(requireContext())
        b.pickExerciseList.adapter = adapter
        b.pickExerciseList.setHasFixedSize(true)
        (b.pickExerciseList.itemAnimator as? SimpleItemAnimator)?.supportsChangeAnimations = false

        b.searchPick.doAfterTextChanged { q ->
            val needle = q?.toString()?.trim()?.lowercase().orEmpty()
            val next =
                if (needle.isBlank()) usable else usable.filter { x -> x.name.lowercase().contains(needle) }
            adapter.submitExercises(next)
        }

        childFragmentManager.setFragmentResultListener(
            ExerciseDetailBottomSheet.REQUEST_QUICK_ADD,
            viewLifecycleOwner,
        ) { _, bundle ->
            val exerciseId = bundle.getString(ExerciseDetailBottomSheet.RESULT_EXERCISE_ID) ?: return@setFragmentResultListener
            val ex = usable.find { it.id == exerciseId } ?: return@setFragmentResultListener
            lifecycleScope.launch { onPickExercise(uid, programId, ex, replaceItemId, b) }
        }

        lifecycleScope.launch {
            try {
                val all = ExerciseRepository.getAllExercises(uid)
                usable = all.filter { (it.approved || it.status == "approved") && !it.isArchived }
                adapter.submitExercises(usable)
            } catch (e: Exception) {
                Snackbar.make(b.root, e.localizedMessage ?: getString(R.string.load_failed), Snackbar.LENGTH_LONG).show()
            }
        }
    }

    private suspend fun onPickExercise(
        uid: String,
        programId: String,
        exercise: Exercise,
        replaceItemId: String?,
        b: DialogPickExerciseBinding,
    ) {
        val result =
            if (replaceItemId.isNullOrBlank()) {
                ProgramExerciseActions.addExerciseToProgramOrNotify(uid, programId, exercise)
            } else {
                ProgramExerciseActions.replaceProgramExercise(uid, programId, replaceItemId, exercise)
            }

        when (result) {
            AddExerciseResult.Added -> {
                val message =
                    if (replaceItemId.isNullOrBlank()) R.string.added_to_program else R.string.save
                Snackbar.make(b.root, message, Snackbar.LENGTH_SHORT).show()
                setFragmentResult(
                    REQUEST_KEY,
                    bundleOf(RESULT_EXERCISE_ID to exercise.id),
                )
                dismiss()
            }
            AddExerciseResult.AlreadyInProgram -> {
                Snackbar.make(b.root, R.string.already_in_program, Snackbar.LENGTH_SHORT).show()
            }
            is AddExerciseResult.ProgramFull -> {
                Snackbar.make(
                    b.root,
                    getString(R.string.program_exercise_limit, result.maxExercises),
                    Snackbar.LENGTH_LONG,
                ).show()
            }
            is AddExerciseResult.Error -> {
                Snackbar.make(b.root, result.message, Snackbar.LENGTH_LONG).show()
            }
        }
    }

    companion object {
        const val TAG = "PickExerciseBottomSheet"
        const val REQUEST_KEY = "pick_exercise_added"
        const val RESULT_EXERCISE_ID = "exercise_id"

        private const val ARG_PROGRAM_ID = "program_id"
        private const val ARG_ADDED_IDS = "added_ids"
        private const val ARG_REPLACE_ITEM_ID = "replace_item_id"

        fun show(
            fm: androidx.fragment.app.FragmentManager,
            programId: String,
            addedExerciseIds: Set<String>,
            replaceItemId: String? = null,
        ) {
            if (fm.findFragmentByTag(TAG) != null) return
            PickExerciseBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_PROGRAM_ID to programId,
                            ARG_ADDED_IDS to ArrayList(addedExerciseIds),
                            ARG_REPLACE_ITEM_ID to replaceItemId,
                        )
                }.show(fm, TAG)
        }
    }
}
