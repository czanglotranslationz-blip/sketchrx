package com.rehabsketch.app.ui.shell

import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.view.isVisible
import androidx.fragment.app.FragmentManager
import androidx.navigation.fragment.NavHostFragment
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetCreateActionsBinding
import com.rehabsketch.app.databinding.ItemCreateActionRowBinding
import com.rehabsketch.app.ui.programs.ProgramCreateDialog

class CreateActionsBottomSheet : BottomSheetDialogFragment() {

    private var binding: BottomSheetCreateActionsBinding? = null

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View = BottomSheetCreateActionsBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return

        bindRow(
            b.rowCreateProgram,
            R.drawable.ic_workflow_program,
            R.string.workflow_create_program,
            R.string.create_program_subtitle,
        )
        bindRow(
            b.rowGenerateExercise,
            R.drawable.ic_workflow_generate,
            R.string.workflow_generate_exercise,
            R.string.generate_exercise_subtitle,
        )

        b.rowCreateProgram.root.setOnClickListener {
            it.performHapticAndDismiss()
            ProgramCreateDialog.show(this, uid, openBuilder = true)
        }
        b.rowGenerateExercise.root.setOnClickListener {
            it.performHapticAndDismiss()
            navController()?.navigate(R.id.createFragment)
        }
    }

    private fun View.performHapticAndDismiss() {
        performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
        dismiss()
    }

    private fun bindRow(
        row: ItemCreateActionRowBinding,
        iconRes: Int,
        titleRes: Int,
        subtitleRes: Int,
    ) {
        row.actionIcon.setImageResource(iconRes)
        row.actionTitle.setText(titleRes)
        row.actionSubtitle.setText(subtitleRes)
        row.comingSoonBadge.isVisible = false
    }

    private fun navController() =
        (activity?.supportFragmentManager?.findFragmentById(R.id.nav_host_overlay) as? NavHostFragment)
            ?.navController

    companion object {
        const val TAG = "CreateActionsBottomSheet"

        fun show(fragmentManager: FragmentManager) {
            if (fragmentManager.findFragmentByTag(TAG) != null) return
            CreateActionsBottomSheet().show(fragmentManager, TAG)
        }
    }
}
