package com.rehabsketch.app.ui.library

import android.os.Bundle
import android.view.LayoutInflater
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import androidx.navigation.fragment.findNavController
import coil.load
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.databinding.FragmentExerciseDetailBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseStorage
import com.rehabsketch.app.pdf.ExercisePdfShare
import kotlinx.coroutines.launch

class ExerciseDetailFragment : Fragment() {

    private var binding: FragmentExerciseDetailBinding? = null

    private lateinit var exerciseIdArg: String
    private var storageArg: ExerciseStorage? = null

    private var loaded: Exercise? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        exerciseIdArg = requireArguments().getString("exerciseId") ?: ""
        storageArg =
            when (requireArguments().getString("storage")?.lowercase()) {
                "legacy" -> ExerciseStorage.LEGACY
                else -> null
            }
    }

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentExerciseDetailBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return

        b.toolbar.setNavigationOnClickListener { findNavController().popBackStack() }

        b.toolbar.inflateMenu(R.menu.menu_exercise_detail)
        b.toolbar.setOnMenuItemClickListener(::onMenu)

        b.saveButton.setOnClickListener {
            lifecycleScope.launch {
                persist(uid)
            }
        }

        lifecycleScope.launch { refresh(uid) }
    }

    private suspend fun refresh(uid: String) {
        val ui = binding ?: return
        ui.loadingBar.visibility = View.VISIBLE
        ui.errorText.visibility = View.GONE
        try {
            val exercise =
                ExerciseRepository.getExerciseForUser(uid, exerciseIdArg, storageArg) ?: run {
                    ui.errorText.visibility = View.VISIBLE
                    ui.errorText.text = getString(R.string.load_failed)
                    return
                }
            populate(uid, exercise)
        } finally {
            binding?.loadingBar?.visibility = View.GONE
        }
    }

    private fun populate(uid: String, exercise: Exercise) {
        loaded = exercise
        val ui = binding ?: return

        ui.exerciseImage.load(exercise.imageUrl.takeIf { it.isNotBlank() }) {
            error(R.mipmap.ic_launcher)
            placeholder(R.mipmap.ic_launcher)
        }

        val mine =
            exercise.createdBy == uid ||
                (exercise.storage == ExerciseStorage.LEGACY && exercise.createdBy.isBlank())

        val locked = exercise.status == "archived" || exercise.isArchived

        val canEditFields = mine && !locked

        ui.nameInput.isEnabled = canEditFields
        ui.bodyInput.isEnabled = canEditFields
        ui.equipmentInput.isEnabled = canEditFields
        ui.setsInput.isEnabled = canEditFields
        ui.repsInput.isEnabled = canEditFields
        ui.frequencyInput.isEnabled = canEditFields
        ui.instructionsInput.isEnabled = canEditFields
        ui.keyPointsInput.isEnabled = canEditFields
        ui.notesInput.isEnabled = canEditFields

        ui.saveButton.visibility = if (canEditFields) View.VISIBLE else View.GONE
        ui.readOnlyBanner.visibility = if (!mine) View.VISIBLE else View.GONE

        ui.toolbar.title = exercise.name.ifBlank { getString(R.string.exercise_detail) }
        ui.nameInput.setText(exercise.name)
        ui.bodyInput.setText(exercise.bodyArea)
        ui.equipmentInput.setText(exercise.equipment)
        ui.setsInput.setText(exercise.sets)
        ui.repsInput.setText(exercise.reps)
        ui.frequencyInput.setText(exercise.frequency)
        ui.instructionsInput.setText(exercise.instructions.joinToString("\n"))
        ui.keyPointsInput.setText(exercise.keyPoints.orEmpty().joinToString("\n"))
        ui.notesInput.setText(exercise.notes)

        val menu = ui.toolbar.menu

        menu.findItem(R.id.action_approve).isVisible =
            mine &&
                !(exercise.approved || exercise.status == "approved") &&
                !locked

        menu.findItem(R.id.action_draft).isVisible = mine && exercise.status != "draft" && !locked

        menu.findItem(R.id.action_archive).isVisible = mine && exercise.status != "archived"

        menu.findItem(R.id.action_export_pdf).isVisible = mine
    }

    private suspend fun persist(uid: String) {
        val ex = loaded ?: return
        val ui = binding ?: return
        try {
            val instructions =
                ui.instructionsInput.text?.toString().orEmpty().lines()
                    .map { it.trim().trimStart('-', '*').trim() }
                    .filter { it.isNotBlank() }
            val keyPointsLines =
                ui.keyPointsInput.text?.toString().orEmpty().lines()
                    .map { it.trim() }
                    .filter { it.isNotBlank() }

            val fields =
                mutableMapOf<String, Any?>(
                    "name" to ui.nameInput.text?.toString()?.trim(),
                    "bodyArea" to ui.bodyInput.text?.toString()?.trim(),
                    "equipment" to ui.equipmentInput.text?.toString()?.trim(),
                    "sets" to ui.setsInput.text?.toString()?.trim(),
                    "reps" to ui.repsInput.text?.toString()?.trim(),
                    "frequency" to ui.frequencyInput.text?.toString()?.trim(),
                    "instructions" to instructions,
                    "notes" to ui.notesInput.text?.toString()?.trim(),
                )
            fields["keyPoints"] = keyPointsLines.ifEmpty { null }

            ExerciseRepository.updateExercise(uid, ex.id, fields, ex.storage ?: storageArg)
            refresh(uid)
            Snackbar.make(ui.root, R.string.save, Snackbar.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Snackbar.make(ui.root, e.localizedMessage.toString(), Snackbar.LENGTH_SHORT).show()
        }
    }

    private fun onMenu(mi: MenuItem): Boolean =
        when (mi.itemId) {
            R.id.action_export_pdf -> exportPdfNow()
            R.id.action_approve ->
                mutate { pair ->
                    ExerciseRepository.approveExercise(pair.first, pair.second.id, pair.second.storage ?: storageArg)
                }
            R.id.action_draft ->
                mutate { pair ->
                    ExerciseRepository.setExerciseDraft(pair.first, pair.second.id, pair.second.storage ?: storageArg)
                }
            R.id.action_archive ->
                mutate { pair ->
                    ExerciseRepository.archiveExercise(pair.first, pair.second.id, pair.second.storage ?: storageArg)
                }

            else -> false
        }

    private fun mutate(block: suspend (Pair<String, Exercise>) -> Unit): Boolean {
        lifecycleScope.launch {
            val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return@launch
            val exercise = loaded ?: return@launch
            block(Pair(uid, exercise))
            refresh(uid)
        }
        return true
    }

    private fun exportPdfNow(): Boolean {
        val exercise = loaded ?: return false
        ExercisePdfShare.share(this, exercise)
        return true
    }

    companion object {}
}
