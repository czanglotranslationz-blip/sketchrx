package com.rehabsketch.app.ui.library

import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.core.widget.doAfterTextChanged
import androidx.core.os.bundleOf
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.rehabsketch.app.MainNavActivity
import com.rehabsketch.app.ui.dashboard.ExerciseCarouselAdapter
import com.rehabsketch.app.ui.shell.navigateOverlay
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.SimpleItemAnimator
import com.google.android.material.chip.Chip
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.ExerciseAdapter
import com.rehabsketch.app.ExerciseListItem
import com.rehabsketch.app.R
import com.google.android.material.snackbar.Snackbar
import com.rehabsketch.app.data.ExerciseLibraryCache
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.FavoriteRepository
import com.rehabsketch.app.databinding.FragmentLibraryBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.ui.programs.AddToProgramBottomSheet
import com.rehabsketch.app.ui.programs.ProgramBuilderFragment
import com.rehabsketch.app.ui.programs.QuickAddCoordinator
import com.rehabsketch.app.ui.widgets.SwipeableRowTouchHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class LibraryFragment : Fragment() {

    private var binding: FragmentLibraryBinding? = null

    private val bottomInsetListener: (Int) -> Unit = listener@{ insetPx ->
        val list = binding?.exerciseList ?: return@listener
        val fallback = resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        list.updatePadding(bottom = if (insetPx > 0) insetPx else fallback)
    }

    private var allExercises: List<Exercise> = emptyList()
    private lateinit var adapter: ExerciseAdapter
    private lateinit var recentAdapter: ExerciseCarouselAdapter

    private var filters: LibraryFilters = LibraryFilters.DEFAULT
    private var isLoading = false
    private var favoriteIds: Set<String> = emptySet()
    private var browseIndex: ExerciseLibraryCache.BrowseIndex? = null

    private var applyFilterJob: Job? = null
    private var refreshJob: Job? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentLibraryBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        applyFilterJob?.cancel()
        refreshJob?.cancel()
        (activity as? MainNavActivity)?.removeTabContentBottomInsetListener(bottomInsetListener)
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return

        (activity as? MainNavActivity)?.addTabContentBottomInsetListener(bottomInsetListener)

        FirebaseAuth.getInstance().currentUser ?: return

        recentAdapter =
            ExerciseCarouselAdapter { ex ->
                ExerciseDetailBottomSheet.show(
                    parentFragmentManager,
                    ex.id,
                    ex.storage,
                )
            }
        b.recentExerciseList.layoutManager =
            LinearLayoutManager(requireContext(), LinearLayoutManager.HORIZONTAL, false)
        b.recentExerciseList.adapter = recentAdapter
        b.recentExerciseList.setHasFixedSize(true)

        adapter =
            ExerciseAdapter(
                onPress = { ex ->
                    ExerciseDetailBottomSheet.show(
                        parentFragmentManager,
                        ex.id,
                        ex.storage,
                    )
                },
                onQuickAdd = { ex ->
                    QuickAddCoordinator.handleQuickAdd(
                        fragment = this,
                        fm = parentFragmentManager,
                        exercise = ex,
                        snackbarAnchor = b.root,
                        onAdded = { requestApplyFilter(b) },
                    )
                },
                showQuickAdd = true,
                onToggleFavorite = { ex -> toggleFavorite(ex, b) },
                isFavorite = { ex -> favoriteIds.contains(ex.id) },
            )

        b.exerciseList.layoutManager = LinearLayoutManager(requireContext())
        b.exerciseList.adapter = adapter
        b.exerciseList.setHasFixedSize(true)
        (b.exerciseList.itemAnimator as? SimpleItemAnimator)?.supportsChangeAnimations = false

        SwipeableRowTouchHelper(
            canSwipe = { true },
            onSwipeLeft = { vh ->
                val row = adapter.currentList.getOrNull(vh.bindingAdapterPosition) as? ExerciseListItem.ExerciseRow
                val exercise = row?.exercise ?: return@SwipeableRowTouchHelper
                QuickAddCoordinator.handleQuickAdd(
                    fragment = this,
                    fm = parentFragmentManager,
                    exercise = exercise,
                    snackbarAnchor = b.root,
                    onAdded = { requestApplyFilter(b) },
                )
                adapter.notifyItemChanged(vh.bindingAdapterPosition)
            },
            onSwipeRight = { vh ->
                val row = adapter.currentList.getOrNull(vh.bindingAdapterPosition) as? ExerciseListItem.ExerciseRow
                val exercise = row?.exercise ?: return@SwipeableRowTouchHelper
                toggleFavorite(exercise, b)
                adapter.notifyItemChanged(vh.bindingAdapterPosition)
            },
            leftLabel = getString(R.string.swipe_add_program),
            rightLabel = getString(R.string.swipe_favorite),
        ).attach(b.exerciseList)

        parentFragmentManager.setFragmentResultListener(
            AddToProgramBottomSheet.REQUEST_KEY,
            viewLifecycleOwner,
        ) { _, bundle ->
            requestApplyFilter(b)
            if (bundle.getBoolean(AddToProgramBottomSheet.RESULT_OPEN_BUILDER, false)) {
                val programId = bundle.getString(AddToProgramBottomSheet.RESULT_PROGRAM_ID) ?: return@setFragmentResultListener
                navigateOverlay(
                    R.id.programBuilderFragment,
                    bundleOf(
                        "programId" to programId,
                        ProgramBuilderFragment.ARG_AUTO_FOCUS_SEARCH to true,
                    ),
                )
            }
        }

        parentFragmentManager.setFragmentResultListener(
            ExerciseFilterBottomSheet.REQUEST_KEY,
            viewLifecycleOwner,
        ) { _, bundle ->
            filters = LibraryFilters.fromBundle(bundle.getBundle(ExerciseFilterBottomSheet.RESULT_FILTERS) ?: Bundle())
            applyFilterNow(b)
        }

        b.filterButton.setOnClickListener {
            it.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            ExerciseFilterBottomSheet.show(parentFragmentManager, filters)
        }

        b.seeAllRecent.setOnClickListener {
            it.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            b.exerciseList.smoothScrollToPosition(0)
        }

        b.searchInput.doAfterTextChanged { requestApplyFilter(b) }
    }

    override fun onResume() {
        super.onResume()
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val b = binding ?: return
        if (!::adapter.isInitialized) return

        (activity as? MainNavActivity)?.consumePendingLibraryArgs()?.let { args ->
            if (args.getBoolean("focusSearch", false)) {
                b.searchInput.requestFocus()
            }
        }

        ExerciseLibraryCache.snapshot(uid)?.let { snap ->
            bindLibraryData(snap.exercises, snap.favoriteIds, snap.index)
            applyFilterNow(b)
        }

        scheduleLibraryRefresh(
            b,
            force = ExerciseLibraryCache.peekExercises(uid) == null,
        )
    }

    private fun scheduleLibraryRefresh(b: FragmentLibraryBinding, force: Boolean) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        if (!force) {
            val snap = ExerciseLibraryCache.snapshot(uid)
            if (snap != null && !snap.isStale) return
        }
        refreshJob?.cancel()
        refreshJob =
            lifecycleScope.launch {
                val hasCache = ExerciseLibraryCache.peekExercises(uid) != null
                if (!hasCache) {
                    isLoading = true
                    b.errorText.isVisible = false
                    b.emptyState.isVisible = false
                    adapter.submitSkeletons()
                } else if (!force && ExerciseLibraryCache.isExercisesStale(uid)) {
                    b.loadingBar.isVisible = true
                }

                try {
                    val exercises =
                        ExerciseRepository.getAllExercises(
                            uid,
                            forceRefresh = force || ExerciseLibraryCache.isExercisesStale(uid),
                        )
                    favoriteIds =
                        try {
                            FavoriteRepository.listFavoriteExerciseIds(
                                uid,
                                forceRefresh = force || ExerciseLibraryCache.isExercisesStale(uid),
                            )
                        } catch (_: Exception) {
                            favoriteIds
                        }
                    val index = ExerciseLibraryCache.buildBrowseIndex(exercises)
                    bindLibraryData(exercises, favoriteIds, index)
                    applyFilterNow(b)
                    b.errorText.isVisible = false
                } catch (e: Exception) {
                    if (!hasCache) {
                        allExercises = emptyList()
                        browseIndex = null
                        adapter.submitExercises(emptyList())
                        recentAdapter.submitList(emptyList())
                        b.countText.text = ""
                        val msg = e.localizedMessage.orEmpty()
                        b.errorText.text =
                            if (msg.contains("PERMISSION_DENIED", ignoreCase = true)) {
                                getString(R.string.load_exercises_permission_denied)
                            } else {
                                msg.ifBlank { getString(R.string.load_exercises_failed) }
                            }
                        b.errorText.isVisible = true
                        b.emptyState.isVisible = false
                        b.recentSection.isVisible = false
                    }
                } finally {
                    isLoading = false
                    b.loadingBar.isVisible = false
                }
            }
    }

    private fun bindLibraryData(
        exercises: List<Exercise>,
        favorites: Set<String>,
        index: ExerciseLibraryCache.BrowseIndex,
    ) {
        allExercises = exercises
        favoriteIds = favorites
        browseIndex = index
    }

    private fun requestApplyFilter(b: FragmentLibraryBinding) {
        applyFilterJob?.cancel()
        applyFilterJob =
            lifecycleScope.launch {
                delay(SEARCH_DEBOUNCE_MS)
                if (!isActive) return@launch
                applyFilterNow(b)
            }
    }

    private fun applyFilterNow(b: FragmentLibraryBinding) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val searchLower = b.searchInput.text?.toString()?.trim()?.lowercase().orEmpty()
        val index = browseIndex
        val keys = index?.searchKeyByExerciseId
        val activeFilters = filters

        applyFilterJob?.cancel()
        applyFilterJob =
            lifecycleScope.launch {
                val result =
                    withContext(Dispatchers.Default) {
                        activeFilters.filterExercises(
                            uid = uid,
                            source = allExercises,
                            searchQueryLower = searchLower,
                            searchKeys = keys,
                        )
                    }
                if (!isActive) return@launch
                publishFilterResult(b, result, searchLower)
            }
    }

    private fun publishFilterResult(
        b: FragmentLibraryBinding,
        result: LibraryFilters.FilterResult,
        searchLower: String,
    ) {
        adapter.submitExercises(result.rows)

        val shown = result.rows.size
        val hasSearchOrFilters = searchLower.isNotBlank() || filters.hasActiveFilters()
        b.countText.text =
            if (hasSearchOrFilters) {
                getString(
                    R.string.exercise_count,
                    shown,
                    result.countBeforeSearch.coerceAtLeast(shown),
                )
            } else {
                getString(R.string.program_exercise_count, shown)
            }

        val showEmpty = shown == 0 && !isLoading
        b.emptyState.isVisible = showEmpty

        val recentForRail =
            if (hasSearchOrFilters) {
                emptyList()
            } else {
                result.rows
                    .asSequence()
                    .filterNot { it.isArchived }
                    .sortedByDescending { it.updatedAt }
                    .take(8)
                    .toList()
            }
        bindRecentRail(b, recentForRail, hasSearchOrFilters)
        renderActiveFilterChips(b)
    }

    private fun bindRecentRail(
        b: FragmentLibraryBinding,
        recent: List<Exercise>,
        hideRecent: Boolean,
    ) {
        if (hideRecent || recent.isEmpty()) {
            b.recentSection.isVisible = false
            recentAdapter.submitList(emptyList())
            return
        }
        b.recentSection.isVisible = true
        recentAdapter.submitList(recent)
    }

    private fun renderActiveFilterChips(b: FragmentLibraryBinding) {
        b.activeFiltersChipGroup.removeAllViews()
        if (!filters.hasActiveFilters()) {
            b.activeFiltersScroll.isVisible = false
            return
        }

        val chips = mutableListOf<Pair<String, () -> LibraryFilters>>()

        if (filters.owner == OwnerFilter.MINE) {
            chips.add(getString(R.string.filter_owner_mine) to { filters.copy(owner = OwnerFilter.ALL) })
        }
        filters.area?.let { area ->
            chips.add(area to { filters.copy(area = null) })
        }
        filters.equipment?.let { equipment ->
            chips.add(equipment to { filters.copy(equipment = null) })
        }
        when (filters.status) {
            StatusFilter.APPROVED ->
                chips.add(getString(R.string.filter_status_approved) to { filters.copy(status = StatusFilter.DEFAULT_EXCLUDE_ARCHIVED) })
            StatusFilter.DRAFT ->
                chips.add(getString(R.string.filter_status_draft) to { filters.copy(status = StatusFilter.DEFAULT_EXCLUDE_ARCHIVED) })
            StatusFilter.ARCHIVED ->
                chips.add(getString(R.string.filter_status_archived) to { filters.copy(status = StatusFilter.DEFAULT_EXCLUDE_ARCHIVED) })
            StatusFilter.ALL ->
                chips.add(getString(R.string.filter_status_all) to { filters.copy(status = StatusFilter.DEFAULT_EXCLUDE_ARCHIVED) })
            StatusFilter.DEFAULT_EXCLUDE_ARCHIVED -> {}
        }
        filters.tag?.let { tag ->
            chips.add(tag to { filters.copy(tag = null) })
        }

        chips.forEach { (label, clear) ->
            val chip = layoutInflater.inflate(R.layout.chip_filter_choice, b.activeFiltersChipGroup, false) as Chip
            chip.text = label
            chip.isCloseIconVisible = true
            chip.setOnCloseIconClickListener {
                filters = clear()
                applyFilterNow(b)
            }
            b.activeFiltersChipGroup.addView(chip)
        }

        b.activeFiltersScroll.isVisible = chips.isNotEmpty()
    }

    private fun toggleFavorite(exercise: Exercise, b: FragmentLibraryBinding) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        lifecycleScope.launch {
            val nowFavorite = FavoriteRepository.toggleFavorite(uid, exercise.id)
            favoriteIds =
                if (nowFavorite) {
                    favoriteIds + exercise.id
                } else {
                    favoriteIds - exercise.id
                }
            refreshFavoriteRow(exercise.id)
            Snackbar.make(
                b.root,
                if (nowFavorite) R.string.favorite_added else R.string.favorite_removed,
                Snackbar.LENGTH_SHORT,
            ).show()
        }
    }

    private fun refreshFavoriteRow(exerciseId: String) {
        val pos =
            adapter.currentList.indexOfFirst { item ->
                item is ExerciseListItem.ExerciseRow && item.exercise.id == exerciseId
            }
        if (pos >= 0) {
            adapter.notifyItemChanged(pos)
        }
    }

    companion object {
        private const val SEARCH_DEBOUNCE_MS = 200L
    }
}
