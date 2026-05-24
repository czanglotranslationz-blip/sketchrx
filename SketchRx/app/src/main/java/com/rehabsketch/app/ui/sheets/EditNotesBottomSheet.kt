package com.rehabsketch.app.ui.sheets

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.fragment.app.setFragmentResult
import com.google.android.material.chip.Chip
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetEditNotesBinding

class EditNotesBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.edit_notes_title

    private var binding: BottomSheetEditNotesBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetEditNotesBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        b.noteBodyInput.setText(requireArguments().getString(ARG_INITIAL).orEmpty())

        val presets =
            listOf(
                R.string.note_preset_pain_free,
                R.string.note_preset_stop,
                R.string.note_preset_slow,
                R.string.note_preset_support,
            )
        presets.forEach { resId ->
            val chip = layoutInflater.inflate(R.layout.chip_filter_choice, b.presetChipGroup, false) as Chip
            chip.text = getString(resId)
            chip.isCheckable = false
            chip.setOnClickListener {
                val current = b.noteBodyInput.text?.toString().orEmpty()
                val addition = getString(resId)
                b.noteBodyInput.setText(
                    if (current.isBlank()) addition else "$current\n$addition",
                )
            }
            b.presetChipGroup.addView(chip)
        }

        b.cancelNoteButton.setOnClickListener { dismiss() }
        b.saveNoteButton.setOnClickListener {
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(RESULT_NOTES to b.noteBodyInput.text?.toString()?.trim().orEmpty()),
            )
            dismiss()
        }
    }

    companion object {
        const val TAG = "EditNotesBottomSheet"
        const val REQUEST_KEY = "edit_notes_result"
        const val RESULT_NOTES = "notes"

        private const val ARG_INITIAL = "initial"

        fun show(fm: androidx.fragment.app.FragmentManager, initialNotes: String) {
            if (fm.findFragmentByTag(TAG) != null) return
            EditNotesBottomSheet()
                .apply {
                    arguments = bundleOf(ARG_INITIAL to initialNotes)
                }.show(fm, TAG)
        }
    }
}
