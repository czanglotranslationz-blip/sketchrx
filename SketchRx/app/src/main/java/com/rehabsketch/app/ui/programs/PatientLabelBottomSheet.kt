package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.fragment.app.setFragmentResult
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetPatientLabelBinding
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import com.rehabsketch.app.util.HandoutLabelValidator

class PatientLabelBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.patient_label_sheet_title

    private var binding: BottomSheetPatientLabelBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetPatientLabelBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        b.patientLabelInput.setText(requireArguments().getString(ARG_PATIENT_LABEL).orEmpty())

        b.cancelButton.setOnClickListener { dismiss() }
        b.saveButton.setOnClickListener {
            val raw = b.patientLabelInput.text?.toString().orEmpty()
            val v = HandoutLabelValidator.validate(raw)
            if (!v.ok) {
                b.labelErrorText.text = v.error
                b.labelErrorText.isVisible = true
                return@setOnClickListener
            }
            b.labelErrorText.isVisible = false
            setFragmentResult(
                REQUEST_KEY,
                bundleOf(RESULT_PATIENT_LABEL to v.normalized),
            )
            dismiss()
        }
    }

    companion object {
        const val TAG = "PatientLabelBottomSheet"
        const val REQUEST_KEY = "patient_label_result"
        const val RESULT_PATIENT_LABEL = "patient_label"

        private const val ARG_PATIENT_LABEL = "patient_label"

        fun show(
            fm: androidx.fragment.app.FragmentManager,
            patientLabel: String?,
        ) {
            if (fm.findFragmentByTag(TAG) != null) return
            PatientLabelBottomSheet()
                .apply {
                    arguments = bundleOf(ARG_PATIENT_LABEL to patientLabel.orEmpty())
                }
                .show(fm, TAG)
        }
    }
}
