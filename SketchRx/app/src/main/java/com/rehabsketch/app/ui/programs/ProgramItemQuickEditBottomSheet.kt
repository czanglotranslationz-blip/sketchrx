package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.fragment.app.setFragmentResult
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetProgramItemActionsBinding
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.programs.dosageSummary
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import com.rehabsketch.app.ui.sheets.EditDosageBottomSheet
import com.rehabsketch.app.ui.sheets.EditNotesBottomSheet

class ProgramItemQuickEditBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.program_item_actions

    private var binding: BottomSheetProgramItemActionsBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetProgramItemActionsBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val args = requireArguments()

        b.itemActionTitle.text = args.getString(ARG_NAME).orEmpty()
        b.itemActionSubtitle.text = args.getString(ARG_DOSAGE_SUMMARY).orEmpty()

        b.editDosageAction.setOnClickListener {
            EditDosageBottomSheet.show(
                childFragmentManager,
                args.getString(ARG_SETS).orEmpty(),
                args.getString(ARG_REPS).orEmpty(),
                args.getString(ARG_TIME),
                args.getString(ARG_FREQUENCY).orEmpty(),
                args.getString(ARG_NOTES).orEmpty(),
            )
        }

        b.editNoteAction.setOnClickListener {
            EditNotesBottomSheet.show(childFragmentManager, args.getString(ARG_NOTES).orEmpty())
        }

        b.replaceExerciseAction.setOnClickListener {
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(RESULT_ACTION to ACTION_REPLACE, ARG_ITEM_ID to args.getString(ARG_ITEM_ID)),
            )
            dismiss()
        }

        b.removeExerciseAction.setOnClickListener {
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(RESULT_ACTION to ACTION_REMOVE, ARG_ITEM_ID to args.getString(ARG_ITEM_ID)),
            )
            dismiss()
        }

        childFragmentManager.setFragmentResultListener(EditDosageBottomSheet.REQUEST_KEY, viewLifecycleOwner) { _, bundle ->
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(
                    RESULT_ACTION to ACTION_DOSAGE_SAVED,
                    ARG_ITEM_ID to args.getString(ARG_ITEM_ID),
                    EditDosageBottomSheet.RESULT_SETS to bundle.getString(EditDosageBottomSheet.RESULT_SETS),
                    EditDosageBottomSheet.RESULT_REPS to bundle.getString(EditDosageBottomSheet.RESULT_REPS),
                    EditDosageBottomSheet.RESULT_TIME to bundle.getString(EditDosageBottomSheet.RESULT_TIME),
                    EditDosageBottomSheet.RESULT_FREQUENCY to bundle.getString(EditDosageBottomSheet.RESULT_FREQUENCY),
                    EditDosageBottomSheet.RESULT_NOTES to bundle.getString(EditDosageBottomSheet.RESULT_NOTES),
                ),
            )
            dismiss()
        }

        childFragmentManager.setFragmentResultListener(EditNotesBottomSheet.REQUEST_KEY, viewLifecycleOwner) { _, bundle ->
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(
                    RESULT_ACTION to ACTION_NOTES_SAVED,
                    ARG_ITEM_ID to args.getString(ARG_ITEM_ID),
                    EditNotesBottomSheet.RESULT_NOTES to bundle.getString(EditNotesBottomSheet.RESULT_NOTES),
                ),
            )
            dismiss()
        }
    }

    companion object {
        const val TAG = "ProgramItemQuickEditBottomSheet"
        const val REQUEST_KEY = "program_item_quick_edit"
        const val RESULT_ACTION = "action"

        const val ACTION_REPLACE = "replace"
        const val ACTION_REMOVE = "remove"
        const val ACTION_DOSAGE_SAVED = "dosage_saved"
        const val ACTION_NOTES_SAVED = "notes_saved"

        const val ARG_ITEM_ID = "item_id"
        private const val ARG_NAME = "name"
        private const val ARG_DOSAGE_SUMMARY = "dosage_summary"
        private const val ARG_SETS = "sets"
        private const val ARG_REPS = "reps"
        private const val ARG_TIME = "time"
        private const val ARG_FREQUENCY = "frequency"
        private const val ARG_NOTES = "notes"

        fun show(fm: androidx.fragment.app.FragmentManager, item: ProgramExerciseItem) {
            if (fm.findFragmentByTag(TAG) != null) return
            ProgramItemQuickEditBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_ITEM_ID to item.id,
                            ARG_NAME to item.name,
                            ARG_DOSAGE_SUMMARY to dosageSummary(item),
                            ARG_SETS to item.sets,
                            ARG_REPS to item.reps,
                            ARG_TIME to item.time,
                            ARG_FREQUENCY to item.frequency,
                            ARG_NOTES to item.notes,
                        )
                }.show(fm, TAG)
        }
    }
}
