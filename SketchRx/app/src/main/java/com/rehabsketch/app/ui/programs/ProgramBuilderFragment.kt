package com.rehabsketch.app.ui.programs

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.core.widget.doAfterTextChanged
import androidx.fragment.app.Fragment
import androidx.fragment.app.viewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation.fragment.findNavController
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.BuildConfig
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ActiveProgramStore
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.FragmentProgramBuilderBinding
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.pdf.PdfExporter
import com.rehabsketch.app.ui.library.ExerciseFilterBottomSheet
import com.rehabsketch.app.ui.library.LibraryFilters
import com.rehabsketch.app.ui.sheets.EditDosageBottomSheet
import com.rehabsketch.app.ui.widgets.SwipeableRowTouchHelper
import com.rehabsketch.app.util.confirmHaptic
import com.rehabsketch.app.util.lightHaptic
import kotlinx.coroutines.launch

class ProgramBuilderFragment : Fragment() {

    private var binding: FragmentProgramBuilderBinding? = null
    private lateinit var programId: String
    private lateinit var listAdapter: BuilderListAdapter
    private var libraryFilters: LibraryFilters = LibraryFilters.DEFAULT

    private val viewModel: ProgramBuilderViewModel by viewModels {
        val uid = FirebaseAuth.getInstance().currentUser?.uid.orEmpty()
        ProgramBuilderViewModel.Factory(programId, uid)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        programId = requireArguments().getString("programId").orEmpty()
    }

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentProgramBuilderBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return

        ActiveProgramStore.setLastActiveProgram(requireContext(), programId)

        listAdapter =
            BuilderListAdapter(
                onEditDosage = { item -> openEditDosage(item) },
                onQuickAdd = { exercise -> quickAdd(exercise, b) },
                isAdded = { exercise -> viewModel.state.value.addedExerciseIds.contains(exercise.id) },
                onStartDrag = { },
            )

        b.builderList.layoutManager = LinearLayoutManager(requireContext())
        b.builderList.adapter = listAdapter

        val dragCallback =
            object : ItemTouchHelper.Callback() {
                override fun isLongPressDragEnabled(): Boolean = false

                override fun getMovementFlags(
                    recyclerView: RecyclerView,
                    viewHolder: RecyclerView.ViewHolder,
                ): Int {
                    if (viewHolder.itemViewType != BuilderListAdapter.VT_PROGRAM) return 0
                    return makeMovementFlags(ItemTouchHelper.UP or ItemTouchHelper.DOWN, 0)
                }

                override fun onMove(
                    recyclerView: RecyclerView,
                    viewHolder: RecyclerView.ViewHolder,
                    target: RecyclerView.ViewHolder,
                ): Boolean {
                    if (viewHolder.itemViewType != BuilderListAdapter.VT_PROGRAM ||
                        target.itemViewType != BuilderListAdapter.VT_PROGRAM
                    ) {
                        return false
                    }
                    val from = viewHolder.bindingAdapterPosition
                    val to = target.bindingAdapterPosition
                    if (from == RecyclerView.NO_POSITION || to == RecyclerView.NO_POSITION) return false
                    val current = buildRows(viewModel.state.value)
                    val programIndices =
                        current.mapIndexedNotNull { index, row ->
                            if (row is BuilderRow.ProgramItem) index else null
                        }
                    val fromProgram = programIndices.indexOf(from)
                    val toProgram = programIndices.indexOf(to)
                    if (fromProgram < 0 || toProgram < 0) return false
                    val items = viewModel.state.value.programItems.toMutableList()
                    val element = items.removeAt(fromProgram)
                    items.add(toProgram, element)
                    viewModel.reorderExercises(items)
                    b.builderList.confirmHaptic()
                    return true
                }

                override fun onSwiped(viewHolder: RecyclerView.ViewHolder, direction: Int) {}
            }
        val touchHelper = ItemTouchHelper(dragCallback)
        touchHelper.attachToRecyclerView(b.builderList)
        listAdapter.itemTouchHelper = touchHelper

        SwipeableRowTouchHelper(
            canSwipe = { it.itemViewType == BuilderListAdapter.VT_PROGRAM },
            onSwipeLeft = { vh ->
                val pos = vh.bindingAdapterPosition
                val row = listAdapter.currentList.getOrNull(pos) as? BuilderRow.ProgramItem ?: return@SwipeableRowTouchHelper
                viewModel.removeExercise(row.item)
                Snackbar.make(b.root, R.string.removed_from_program, Snackbar.LENGTH_SHORT).show()
                b.root.lightHaptic()
            },
            onSwipeRight = { vh ->
                val pos = vh.bindingAdapterPosition
                val row = listAdapter.currentList.getOrNull(pos) as? BuilderRow.ProgramItem ?: return@SwipeableRowTouchHelper
                viewModel.toggleFavorite(row.item.exerciseId)
                listAdapter.notifyItemChanged(pos)
                b.root.lightHaptic()
            },
            leftLabel = getString(R.string.swipe_remove),
            rightLabel = getString(R.string.swipe_favorite),
        ).attach(b.builderList)

        b.toolbar.setNavigationOnClickListener { findNavController().popBackStack() }
        b.toolbar.setOnMenuItemClickListener { onToolbarMenu(it) }

        b.searchInclude.searchInput.doAfterTextChanged {
            viewModel.setSearchQuery(it?.toString().orEmpty())
        }

        b.searchInclude.filterButton.setOnClickListener {
            ExerciseFilterBottomSheet.show(parentFragmentManager, libraryFilters)
        }

        parentFragmentManager.setFragmentResultListener(
            ExerciseFilterBottomSheet.REQUEST_KEY,
            viewLifecycleOwner,
        ) { _, bundle ->
            libraryFilters = LibraryFilters.fromBundle(bundle.getBundle(ExerciseFilterBottomSheet.RESULT_FILTERS) ?: Bundle())
            viewModel.refreshAll()
        }

        b.bottomBarInclude.previewButton.setOnClickListener {
            it.lightHaptic()
            ProgramPdfPreviewBottomSheet.show(childFragmentManager, programId)
        }

        b.bottomBarInclude.saveDraftButton.setOnClickListener {
            it.lightHaptic()
            viewModel.saveNow(requireContext())
        }

        b.bottomBarInclude.sendButton.setOnClickListener {
            it.lightHaptic()
            lifecycleScope.launch { sendProgram(uid, b) }
        }

        childFragmentManager.setFragmentResultListener(ProgramDetailsBottomSheet.REQUEST_KEY, viewLifecycleOwner) { _, bundle ->
            when (bundle.getString(ProgramDetailsBottomSheet.RESULT_ACTION)) {
                ProgramDetailsBottomSheet.ACTION_COPY_LINK -> copyShareLink(b)
                ProgramDetailsBottomSheet.ACTION_SAVE -> {
                    val existing = viewModel.state.value.program?.metadata
                    val meta =
                        mutableMapOf<String, Any?>(
                            "clientInitials" to existing?.clientInitials,
                            "focus" to bundle.getString(ProgramDetailsBottomSheet.RESULT_FOCUS).takeUnless { it.isNullOrBlank() },
                            "phase" to bundle.getString(ProgramDetailsBottomSheet.RESULT_PHASE).takeUnless { it.isNullOrBlank() },
                            "notes" to bundle.getString(ProgramDetailsBottomSheet.RESULT_NOTES).takeUnless { it.isNullOrBlank() },
                        ).filterValues { it != null }
                    viewModel.scheduleAutosave(
                        mapOf(
                            "title" to bundle.getString(ProgramDetailsBottomSheet.RESULT_TITLE).orEmpty(),
                            "pdfStyle" to bundle.getString(ProgramDetailsBottomSheet.RESULT_PDF_STYLE),
                            "metadata" to meta,
                        ),
                    )
                }
            }
            viewModel.refreshAll()
        }

        childFragmentManager.setFragmentResultListener(EditDosageBottomSheet.REQUEST_KEY, viewLifecycleOwner) { _, bundle ->
            val itemId = pendingDosageItemId ?: return@setFragmentResultListener
            pendingDosageItemId = null
            viewModel.updateDosage(
                itemId,
                mapOf(
                    "sets" to bundle.getString(EditDosageBottomSheet.RESULT_SETS),
                    "reps" to bundle.getString(EditDosageBottomSheet.RESULT_REPS),
                    "time" to bundle.getString(EditDosageBottomSheet.RESULT_TIME),
                    "frequency" to bundle.getString(EditDosageBottomSheet.RESULT_FREQUENCY),
                    "notes" to bundle.getString(EditDosageBottomSheet.RESULT_NOTES),
                ),
            )
            binding?.root?.confirmHaptic()
        }

        if (requireArguments().getBoolean(ARG_AUTO_FOCUS_SEARCH, false)) {
            b.searchInclude.searchInput.requestFocus()
        }

        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.state.collect { state -> bindState(b, state) }
            }
        }
    }

    private var pendingDosageItemId: String? = null

    private fun openEditDosage(item: ProgramExerciseItem) {
        pendingDosageItemId = item.id
        EditDosageBottomSheet.show(
            childFragmentManager,
            item.sets,
            item.reps,
            item.time,
            item.frequency,
            item.notes,
        )
    }

    private fun quickAdd(exercise: com.rehabsketch.app.model.Exercise, b: FragmentProgramBuilderBinding) {
        viewModel.addExercise(exercise) { result ->
            when (result) {
                AddExerciseResult.Added -> {
                    Snackbar.make(b.root, R.string.added_to_program, Snackbar.LENGTH_SHORT).show()
                    b.root.confirmHaptic()
                    ActiveProgramStore.setLastActiveProgram(requireContext(), programId)
                }
                AddExerciseResult.AlreadyInProgram ->
                    Snackbar.make(b.root, R.string.already_in_program, Snackbar.LENGTH_SHORT).show()
                is AddExerciseResult.ProgramFull ->
                    Snackbar.make(
                        b.root,
                        getString(R.string.program_exercise_limit, result.maxExercises),
                        Snackbar.LENGTH_LONG,
                    ).show()
                is AddExerciseResult.Error ->
                    Snackbar.make(b.root, result.message, Snackbar.LENGTH_LONG).show()
            }
        }
    }

    private fun bindState(b: FragmentProgramBuilderBinding, state: BuilderUiState) {
        b.loadingBar.isVisible = state.loading
        val program = state.program

        b.saveStatusText.text =
            when (state.saveStatus) {
                SaveStatus.Saving -> getString(R.string.save_status_saving)
                SaveStatus.Saved -> getString(R.string.save_status_saved)
                SaveStatus.Error -> state.saveError ?: getString(R.string.save_status_error)
                SaveStatus.Idle -> ""
            }

        program?.title?.let { b.toolbar.title = it.ifBlank { getString(R.string.creating_program) } }

        listAdapter.submitList(buildRows(state))
    }

    private fun buildRows(state: BuilderUiState): List<BuilderRow> {
        val rows = mutableListOf<BuilderRow>()
        rows.add(BuilderRow.Section(getString(R.string.builder_section_in_program)))
        if (state.programItems.isEmpty()) {
            rows.add(BuilderRow.EmptyProgram)
        } else {
            state.programItems.forEach { rows.add(BuilderRow.ProgramItem(it)) }
        }
        rows.add(BuilderRow.Section(getString(R.string.builder_section_add)))
        val uid = FirebaseAuth.getInstance().currentUser?.uid.orEmpty()
        val filtered = libraryFilters.apply(uid, state.filteredSearchResults)
        filtered.forEach { rows.add(BuilderRow.SearchResult(it)) }
        return rows
    }

    private fun onToolbarMenu(item: MenuItem): Boolean {
        if (item.itemId != R.id.action_program_details) return false
        val prog = viewModel.state.value.program ?: return true
        ProgramDetailsBottomSheet.show(
            childFragmentManager,
            programId,
            prog.title,
            prog.metadata?.focus,
            prog.metadata?.phase,
            prog.metadata?.notes,
            pdfStyleIndex(prog.pdfStyle),
            prog.shareEnabled,
            prog.shareToken,
        )
        return true
    }

    private fun pdfStyleIndex(style: String?): Int =
        listOf("(default)", "clinical_clean", "sketch_notebook", "patient_friendly", "minimal_monochrome")
            .indexOf(style ?: "(default)").takeIf { it >= 0 } ?: 0

    private fun copyShareLink(b: FragmentProgramBuilderBinding) {
        val token = viewModel.state.value.program?.shareToken.orEmpty()
        if (token.isBlank()) return
        val url = "https://${BuildConfig.SHARE_HOST}/share/$token"
        val cm = requireContext().getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("share_link", url))
        Snackbar.make(b.root, R.string.copy_share_link, Snackbar.LENGTH_SHORT).show()
    }

    private suspend fun sendProgram(uid: String, b: FragmentProgramBuilderBinding) {
        val prog = viewModel.state.value.program ?: ProgramRepository.getProgram(uid, programId) ?: return
        val clinic = ClinicRepository.getClinicSettings(uid)
        val limits = ClinicRepository.getTierLimits(clinic.tier)
        if (limits.shareLinksEnabled && !prog.shareEnabled) {
            try {
                ProgramRepository.createProgramShare(
                    uid,
                    programId,
                    ProgramRepository.generateShareToken(),
                    com.rehabsketch.app.util.ShareExpiryUtil.computeExpiresAt(clinic),
                    prog.title,
                )
                viewModel.refreshAll()
                copyShareLink(b)
                b.root.confirmHaptic()
                return
            } catch (_: Exception) {
                // fall through to export
            }
        }
        if (prog.shareEnabled && !prog.shareToken.isNullOrBlank()) {
            copyShareLink(b)
            b.root.confirmHaptic()
            return
        }
        exportPdf(uid, b)
    }

    private suspend fun exportPdf(uid: String, b: FragmentProgramBuilderBinding) {
        val prog = viewModel.state.value.program ?: ProgramRepository.getProgram(uid, programId) ?: return
        val clinic = ClinicRepository.getClinicSettings(uid)
        val uri = PdfExporter.programPdfUri(requireContext(), uid, clinic, prog)
        DashboardRepository.logActivity(uid, "program_exported", prog.title)
        requireContext().startActivity(
            Intent.createChooser(
                Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    putExtra(Intent.EXTRA_SUBJECT, prog.title)
                },
                getString(R.string.export_program_pdf),
            ),
        )
        b.root.confirmHaptic()
    }

    companion object {
        const val ARG_AUTO_FOCUS_SEARCH = "autoFocusSearch"
    }
}
