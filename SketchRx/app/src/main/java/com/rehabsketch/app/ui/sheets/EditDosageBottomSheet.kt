package com.rehabsketch.app.ui.sheets

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.fragment.app.setFragmentResult
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetEditDosageBinding

class EditDosageBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.edit_dosage_title

    private var binding: BottomSheetEditDosageBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetEditDosageBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val args = requireArguments()

        b.setsInput.setText(args.getString(ARG_SETS).orEmpty())
        b.repsInput.setText(args.getString(ARG_REPS).orEmpty())
        b.timeInput.setText(args.getString(ARG_TIME).orEmpty())
        b.frequencyInput.setText(args.getString(ARG_FREQUENCY).orEmpty())
        b.notesInput.setText(args.getString(ARG_NOTES).orEmpty())

        b.cancelDosageButton.setOnClickListener { dismiss() }
        b.saveDosageButton.setOnClickListener {
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(
                    RESULT_SETS to b.setsInput.text?.toString()?.trim().orEmpty(),
                    RESULT_REPS to b.repsInput.text?.toString()?.trim().orEmpty(),
                    RESULT_TIME to b.timeInput.text?.toString()?.trim().orEmpty(),
                    RESULT_FREQUENCY to b.frequencyInput.text?.toString()?.trim().orEmpty(),
                    RESULT_NOTES to b.notesInput.text?.toString()?.trim().orEmpty(),
                ),
            )
            dismiss()
        }
    }

    companion object {
        const val TAG = "EditDosageBottomSheet"
        const val REQUEST_KEY = "edit_dosage_result"
        const val RESULT_SETS = "sets"
        const val RESULT_REPS = "reps"
        const val RESULT_TIME = "time"
        const val RESULT_FREQUENCY = "frequency"
        const val RESULT_NOTES = "notes"

        private const val ARG_SETS = "sets"
        private const val ARG_REPS = "reps"
        private const val ARG_TIME = "time"
        private const val ARG_FREQUENCY = "frequency"
        private const val ARG_NOTES = "notes"

        fun show(
            fm: androidx.fragment.app.FragmentManager,
            sets: String,
            reps: String,
            time: String?,
            frequency: String,
            notes: String,
        ) {
            if (fm.findFragmentByTag(TAG) != null) return
            EditDosageBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_SETS to sets,
                            ARG_REPS to reps,
                            ARG_TIME to time,
                            ARG_FREQUENCY to frequency,
                            ARG_NOTES to notes,
                        )
                }.show(fm, TAG)
        }
    }
}
