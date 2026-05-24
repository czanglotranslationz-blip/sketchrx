package com.rehabsketch.app.ui.dashboard

import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import coil.load
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.MainNavActivity
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.FragmentDashboardBinding
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.ui.library.ExerciseDetailBottomSheet
import com.rehabsketch.app.ui.programs.ProgramActions
import com.rehabsketch.app.ui.shell.MainNavHost
import com.rehabsketch.app.ui.shell.navigateOverlay
import com.rehabsketch.app.util.RelativeTime
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import java.util.Calendar

class DashboardFragment : Fragment() {

    private var binding: FragmentDashboardBinding? = null

    private lateinit var programAdapter: ProgramCarouselAdapter
    private lateinit var exerciseAdapter: ExerciseCarouselAdapter
    private var continueDraftProgram: ExerciseProgram? = null

    private val bottomInsetListener: (Int) -> Unit = listener@{ insetPx ->
        val scroll = binding?.dashboardScroll ?: return@listener
        val fallback = resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        scroll.updatePadding(bottom = if (insetPx > 0) insetPx else fallback)
    }

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentDashboardBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        (activity as? MainNavActivity)?.removeTabContentBottomInsetListener(bottomInsetListener)
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return

        (activity as? MainNavActivity)?.addTabContentBottomInsetListener(bottomInsetListener)
        val scrollBottom =
            (activity as? MainNavHost)?.tabContentBottomInsetPx()?.takeIf { it > 0 }
                ?: resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        b.dashboardScroll.updatePadding(bottom = scrollBottom)

        programAdapter =
            ProgramCarouselAdapter(
                onOpen = { navigateBuilder(it) },
                onLongPress = { showProgramQuickActions(it) },
            )
        exerciseAdapter =
            ExerciseCarouselAdapter { ex ->
                ExerciseDetailBottomSheet.show(
                    parentFragmentManager,
                    ex.id,
                    ex.storage,
                )
            }

        b.recentProgramList.layoutManager =
            androidx.recyclerview.widget.LinearLayoutManager(requireContext(), androidx.recyclerview.widget.LinearLayoutManager.HORIZONTAL, false)
        b.recentProgramList.adapter = programAdapter
        b.recentProgramList.setHasFixedSize(true)

        b.recentExerciseList.layoutManager =
            androidx.recyclerview.widget.LinearLayoutManager(requireContext(), androidx.recyclerview.widget.LinearLayoutManager.HORIZONTAL, false)
        b.recentExerciseList.adapter = exerciseAdapter
        b.recentExerciseList.setHasFixedSize(true)

        val searchTap: (View) -> Unit = {
            it.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            (activity as? MainNavHost)?.selectTab(
                MainNavHost.Tab.EXERCISES,
                bundleOf("focusSearch" to true),
            )
        }
        b.searchBarLayout.setOnClickListener(searchTap)
        b.searchBarInput.setOnClickListener(searchTap)

        b.seeAllPrograms.setOnClickListener {
            it.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            (activity as? MainNavHost)?.selectTab(MainNavHost.Tab.PROGRAMS)
        }
        b.seeAllExercises.setOnClickListener {
            it.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            (activity as? MainNavHost)?.selectTab(MainNavHost.Tab.EXERCISES)
        }

        val openContinueDraft: (View) -> Unit = { view ->
            view.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            continueDraftProgram?.let { navigateBuilder(it) }
        }
        b.continueDraftInclude.continueDraftCard.setOnClickListener(openContinueDraft)
        b.continueDraftInclude.continueDraftResume.setOnClickListener(openContinueDraft)
    }

    override fun onResume() {
        super.onResume()
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val ui = binding ?: return
        if (!::programAdapter.isInitialized) return

        lifecycleScope.launch {
            setRailsLoading(ui, loading = true)
            ui.errorText.isVisible = false
            try {
                coroutineScope {
                    val clinicDeferred = async { ClinicRepository.getClinicSettings(uid) }
                    val programsDeferred = async { ProgramRepository.listPrograms(uid) }
                    val exercisesDeferred = async { ExerciseRepository.getAllExercises(uid) }

                    val clinic = clinicDeferred.await()
                    val allPrograms = programsDeferred.await()
                    val programs = allPrograms.take(8)
                    val exercises =
                        exercisesDeferred
                            .await()
                            .filterNot { it.isArchived }
                            .sortedByDescending { it.updatedAt }
                            .take(12)

                    bindGreeting(clinic.clinicianName)
                    bindContinueDraft(ui, allPrograms)
                    programAdapter.submitList(programs)
                    exerciseAdapter.submitList(exercises)

                    val programsEmpty = programs.isEmpty()
                    ui.emptyProgramsCard.isVisible = programsEmpty
                    ui.recentProgramList.isVisible = !programsEmpty

                    val exercisesEmpty = exercises.isEmpty()
                    ui.emptyExercisesCard.isVisible = exercisesEmpty
                    ui.recentExerciseList.isVisible = !exercisesEmpty
                }
            } catch (e: Exception) {
                ui.errorText.isVisible = true
                ui.errorText.text = e.localizedMessage ?: getString(R.string.load_failed)
            } finally {
                setRailsLoading(ui, loading = false)
            }
        }
    }

    private fun setRailsLoading(ui: FragmentDashboardBinding, loading: Boolean) {
        ui.exerciseSkeletonRail.root.isVisible = loading
        ui.programSkeletonRail.root.isVisible = loading
        if (!loading) return
        ui.recentExerciseList.isVisible = false
        ui.recentProgramList.isVisible = false
        ui.emptyExercisesCard.isVisible = false
        ui.emptyProgramsCard.isVisible = false
    }

    private fun bindContinueDraft(ui: FragmentDashboardBinding, programs: List<ExerciseProgram>) {
        val draft =
            programs
                .filter { it.status != "archived" }
                .maxByOrNull { it.updatedAt.time }
        continueDraftProgram = draft
        val hero = ui.continueDraftInclude
        if (draft == null) {
            hero.continueDraftCard.isVisible = false
            return
        }
        hero.continueDraftCard.isVisible = true
        hero.continueDraftTitle.text =
            draft.title.ifBlank { getString(R.string.draft_program_title) }
        hero.continueDraftMeta.text =
            getString(
                R.string.continue_draft_meta,
                draft.items.size,
                RelativeTime.format(draft.updatedAt),
            )

        val thumbUrl = draft.items.firstOrNull()?.imageUrl?.takeIf { it.isNotBlank() }
        hero.continueDraftThumb.load(thumbUrl) {
            crossfade(true)
            placeholder(R.drawable.ic_exercise_placeholder)
            error(R.drawable.ic_exercise_placeholder)
        }
    }

    private fun bindGreeting(clinicianName: String) {
        val b = binding ?: return
        val auth = FirebaseAuth.getInstance().currentUser
        val name =
            clinicianName.trim().takeIf { it.isNotBlank() }
                ?: auth?.displayName?.trim()?.takeIf { it.isNotBlank() }
                ?: auth?.email?.substringBefore("@")?.takeIf { it.isNotBlank() }
                ?: "there"

        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        val greetingRes =
            when (hour) {
                in 5..11 -> R.string.greeting_morning
                in 12..16 -> R.string.greeting_afternoon
                in 17..23 -> R.string.greeting_evening
                else -> R.string.greeting_fallback
            }
        b.greetingInclude.greetingSalutation.text = getString(greetingRes)
        b.greetingInclude.greetingName.text = firstName(name)
    }

    private fun firstName(fullName: String): String =
        fullName
            .trim()
            .substringBefore(",")
            .substringBefore(" ")
            .ifBlank { fullName.trim() }

    private fun navigateBuilder(program: ExerciseProgram) {
        navigateOverlay(
            R.id.programBuilderFragment,
            bundleOf("programId" to program.id),
        )
    }

    private fun showProgramQuickActions(program: ExerciseProgram) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val options =
            arrayOf(
                getString(R.string.action_export_pdf),
                getString(R.string.action_share_program),
                getString(R.string.action_delete_program),
            )
        MaterialAlertDialogBuilder(requireContext())
            .setTitle(R.string.program_quick_actions)
            .setItems(options) { _, which ->
                when (which) {
                    0 ->
                        lifecycleScope.launch {
                            try {
                                ProgramActions.exportProgramPdf(requireContext(), uid, program)
                            } catch (e: Exception) {
                                showError(e)
                            }
                        }
                    1 ->
                        lifecycleScope.launch {
                            try {
                                ProgramActions.shareProgram(uid, program)
                            } catch (e: Exception) {
                                showError(e)
                            }
                        }
                    2 -> confirmDeleteProgram(uid, program)
                }
            }
            .show()
    }

    private fun confirmDeleteProgram(uid: String, program: ExerciseProgram) {
        MaterialAlertDialogBuilder(requireContext())
            .setMessage(R.string.delete_program)
            .setPositiveButton(android.R.string.ok) { _, _ ->
                lifecycleScope.launch {
                    try {
                        ProgramRepository.deleteProgram(uid, program.id)
                        onResume()
                    } catch (e: Exception) {
                        showError(e)
                    }
                }
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun showError(e: Exception) {
        binding?.errorText?.apply {
            isVisible = true
            text = e.localizedMessage ?: getString(R.string.load_failed)
        }
    }
}
