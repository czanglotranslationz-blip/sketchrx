package com.rehabsketch.app.ui.programs

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.appcompat.app.AlertDialog
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.rehabsketch.app.ui.shell.navigateOverlay
import androidx.recyclerview.widget.LinearLayoutManager
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import com.google.android.material.textfield.TextInputEditText
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.MainNavActivity
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.FragmentProgramsBinding
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.ui.widgets.SwipeableRowTouchHelper
import kotlinx.coroutines.launch

class ProgramsFragment : Fragment() {

    private var binding: FragmentProgramsBinding? = null
    private lateinit var adapter: ProgramSummaryAdapter

    private val bottomInsetListener: (Int) -> Unit = listener@{ insetPx ->
        val list = binding?.programList ?: return@listener
        val fallback = resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        list.updatePadding(bottom = if (insetPx > 0) insetPx else fallback)
    }

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentProgramsBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        (activity as? MainNavActivity)?.removeTabContentBottomInsetListener(bottomInsetListener)
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        (activity as? MainNavActivity)?.addTabContentBottomInsetListener(bottomInsetListener)
        val userId = FirebaseAuth.getInstance().currentUser?.uid ?: return

        adapter =
            ProgramSummaryAdapter(
                onOpen = { navigateBuilder(it.id) },
                onRename = { prog -> renameDialog(userId, prog) },
                onDelete = { prog -> deleteConfirm(userId, prog) },
            )

        b.programList.layoutManager = LinearLayoutManager(requireContext())
        b.programList.adapter = adapter

        SwipeableRowTouchHelper(
            canSwipe = { true },
            onSwipeLeft = { vh ->
                val program = adapter.getProgramAt(vh.bindingAdapterPosition) ?: return@SwipeableRowTouchHelper
                confirmArchive(userId, program)
                adapter.notifyItemChanged(vh.bindingAdapterPosition)
            },
            onSwipeRight = { vh ->
                val program = adapter.getProgramAt(vh.bindingAdapterPosition) ?: return@SwipeableRowTouchHelper
                lifecycleScope.launch {
                    try {
                        val dup = ProgramRepository.duplicateProgram(userId, program.id)
                        Snackbar.make(b.root, R.string.program_duplicated, Snackbar.LENGTH_SHORT).show()
                        navigateBuilder(dup.id)
                    } catch (e: Exception) {
                        Snackbar.make(b.root, e.localizedMessage ?: getString(R.string.load_failed), Snackbar.LENGTH_LONG).show()
                        binding?.let { reload(userId, it) }
                    }
                }
            },
            leftLabel = getString(R.string.swipe_archive),
            rightLabel = getString(R.string.swipe_duplicate),
            leftColorRes = R.color.ink_muted,
        ).attach(b.programList)
    }

    override fun onResume() {
        super.onResume()
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val b = binding ?: return
        if (!::adapter.isInitialized) return
        lifecycleScope.launch { reload(uid, b) }
    }

    private suspend fun reload(uid: String, ui: FragmentProgramsBinding) {
        ui.errorPrograms.visibility = View.GONE
        try {
            val list = ProgramRepository.listPrograms(uid).filter { it.status != "archived" }
            adapter.submit(list)
            ui.emptyPrograms.isVisible = list.isEmpty()
        } catch (e: Exception) {
            ui.errorPrograms.visibility = View.VISIBLE
            ui.errorPrograms.text = e.localizedMessage
        }
    }

    private fun navigateBuilder(programId: String) {
        navigateOverlay(
            R.id.programBuilderFragment,
            bundleOf("programId" to programId),
        )
    }

    private fun confirmArchive(uid: String, program: ExerciseProgram) {
        val b = binding ?: return
        MaterialAlertDialogBuilder(requireContext())
            .setMessage(R.string.archive_program_confirm)
            .setPositiveButton(android.R.string.ok) { _, _ ->
                lifecycleScope.launch {
                    ProgramRepository.archiveProgram(uid, program.id)
                    Snackbar.make(b.root, R.string.program_archived, Snackbar.LENGTH_SHORT).show()
                    reload(uid, b)
                }
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun renameDialog(userId: String, program: ExerciseProgram) {
        val input = TextInputEditText(requireContext()).apply { setText(program.title) }
        AlertDialog.Builder(requireContext())
            .setTitle(R.string.rename_program)
            .setView(input)
            .setPositiveButton(R.string.save) { _, _ ->
                val title = input.text?.toString()?.trim().orEmpty().ifBlank { program.title }
                lifecycleScope.launch {
                    ProgramRepository.updateProgram(userId, program.id, mapOf("title" to title))
                    binding?.let { reload(userId, it) }
                }
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun deleteConfirm(userId: String, program: ExerciseProgram) {
        MaterialAlertDialogBuilder(requireContext())
            .setMessage(R.string.delete_program)
            .setPositiveButton(android.R.string.ok) { _, _ ->
                lifecycleScope.launch {
                    ProgramRepository.deleteProgram(userId, program.id)
                    binding?.let { reload(userId, it) }
                }
            }.setNegativeButton(android.R.string.cancel, null).show()
    }
}
