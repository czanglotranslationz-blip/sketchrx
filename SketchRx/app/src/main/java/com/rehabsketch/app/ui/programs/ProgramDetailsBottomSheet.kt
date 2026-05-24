package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.fragment.app.setFragmentResult
import androidx.lifecycle.lifecycleScope
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.BottomSheetProgramDetailsBinding
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import com.rehabsketch.app.ui.sheets.EditNotesBottomSheet
import kotlinx.coroutines.launch

class ProgramDetailsBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.program_details

    private var binding: BottomSheetProgramDetailsBinding? = null
    private var programNotes: String = ""

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetProgramDetailsBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val programId = requireArguments().getString(ARG_PROGRAM_ID).orEmpty()

        val pdfStyles =
            arrayOf("(default)", "clinical_clean", "sketch_notebook", "patient_friendly", "minimal_monochrome")
        b.pdfStyleSpinner.adapter =
            ArrayAdapter(requireContext(), android.R.layout.simple_spinner_dropdown_item, pdfStyles)

        b.programTitleInput.setText(requireArguments().getString(ARG_TITLE).orEmpty())
        b.focusInput.setText(requireArguments().getString(ARG_FOCUS).orEmpty())
        b.phaseInput.setText(requireArguments().getString(ARG_PHASE).orEmpty())
        programNotes = requireArguments().getString(ARG_NOTES).orEmpty()
        b.pdfStyleSpinner.setSelection(requireArguments().getInt(ARG_PDF_STYLE_INDEX))

        val shareEnabled = requireArguments().getBoolean(ARG_SHARE_ENABLED)
        val hasToken = requireArguments().getBoolean(ARG_HAS_TOKEN)

        lifecycleScope.launch {
            val clinic = ClinicRepository.getClinicSettings(uid)
            val shareAllowed = ClinicRepository.getTierLimits(clinic.tier).shareLinksEnabled
            if (!shareAllowed) {
                b.copyLinkButton.isVisible = false
                b.enableShareButton.isVisible = false
                b.disableShareButton.isVisible = false
            } else {
                b.copyLinkButton.isVisible = shareEnabled && hasToken
                b.enableShareButton.isVisible = !shareEnabled
                b.disableShareButton.isVisible = shareEnabled
            }
        }

        b.editProgramNotesButton.setOnClickListener {
            EditNotesBottomSheet.show(childFragmentManager, programNotes)
        }

        childFragmentManager.setFragmentResultListener(EditNotesBottomSheet.REQUEST_KEY, viewLifecycleOwner) { _, bundle ->
            programNotes = bundle.getString(EditNotesBottomSheet.RESULT_NOTES).orEmpty()
        }

        b.enableShareButton.setOnClickListener {
            lifecycleScope.launch {
                ProgramRepository.createProgramShare(
                    uid,
                    programId,
                    ProgramRepository.generateShareToken(),
                    null,
                    b.programTitleInput.text?.toString(),
                )
                dismiss()
            }
        }

        b.disableShareButton.setOnClickListener {
            val token = requireArguments().getString(ARG_SHARE_TOKEN).orEmpty()
            if (token.isNotBlank()) {
                lifecycleScope.launch {
                    ProgramRepository.disableProgramShare(uid, programId, token)
                    dismiss()
                }
            }
        }

        b.copyLinkButton.setOnClickListener {
            setFragmentResult(REQUEST_KEY, bundleOf(RESULT_ACTION to ACTION_COPY_LINK))
            dismiss()
        }

        b.saveDetailsButton.setOnClickListener {
            val pdfIx = b.pdfStyleSpinner.selectedItemPosition.coerceAtMost(pdfStyles.lastIndex)
            val chosen = pdfStyles[pdfIx]
            val pdfStored = if (chosen == "(default)") null else chosen
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(
                    RESULT_ACTION to ACTION_SAVE,
                    RESULT_TITLE to b.programTitleInput.text?.toString()?.trim().orEmpty(),
                    RESULT_FOCUS to b.focusInput.text?.toString()?.trim().orEmpty(),
                    RESULT_PHASE to b.phaseInput.text?.toString()?.trim().orEmpty(),
                    RESULT_NOTES to programNotes,
                    RESULT_PDF_STYLE to pdfStored,
                ),
            )
            dismiss()
        }
    }

    companion object {
        const val TAG = "ProgramDetailsBottomSheet"
        const val REQUEST_KEY = "program_details_result"
        const val RESULT_ACTION = "action"
        const val ACTION_SAVE = "save"
        const val ACTION_COPY_LINK = "copy_link"
        const val RESULT_TITLE = "title"
        const val RESULT_FOCUS = "focus"
        const val RESULT_PHASE = "phase"
        const val RESULT_NOTES = "notes"
        const val RESULT_PDF_STYLE = "pdf_style"

        private const val ARG_PROGRAM_ID = "program_id"
        private const val ARG_TITLE = "title"
        private const val ARG_FOCUS = "focus"
        private const val ARG_PHASE = "phase"
        private const val ARG_NOTES = "notes"
        private const val ARG_PDF_STYLE_INDEX = "pdf_style_index"
        private const val ARG_SHARE_ENABLED = "share_enabled"
        private const val ARG_HAS_TOKEN = "has_token"
        private const val ARG_SHARE_TOKEN = "share_token"

        fun show(
            fm: androidx.fragment.app.FragmentManager,
            programId: String,
            title: String,
            focus: String?,
            phase: String?,
            notes: String?,
            pdfStyleIndex: Int,
            shareEnabled: Boolean,
            shareToken: String?,
        ) {
            if (fm.findFragmentByTag(TAG) != null) return
            ProgramDetailsBottomSheet()
                .apply {
                    arguments =
                        bundleOf(
                            ARG_PROGRAM_ID to programId,
                            ARG_TITLE to title,
                            ARG_FOCUS to focus.orEmpty(),
                            ARG_PHASE to phase.orEmpty(),
                            ARG_NOTES to notes.orEmpty(),
                            ARG_PDF_STYLE_INDEX to pdfStyleIndex,
                            ARG_SHARE_ENABLED to shareEnabled,
                            ARG_HAS_TOKEN to !shareToken.isNullOrBlank(),
                            ARG_SHARE_TOKEN to shareToken.orEmpty(),
                        )
                }.show(fm, TAG)
        }
    }
}
