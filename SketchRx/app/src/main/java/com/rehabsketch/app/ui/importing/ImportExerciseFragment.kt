package com.rehabsketch.app.ui.importing

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.widget.doAfterTextChanged
import androidx.core.view.isVisible
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import androidx.navigation.fragment.findNavController
import coil.load
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.data.ExerciseCreateFields
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.StorageRepository
import com.rehabsketch.app.databinding.FragmentImportExerciseBinding
import com.rehabsketch.app.lib.getCanonicalExerciseKey
import com.rehabsketch.app.lib.normalizeExerciseName
import com.rehabsketch.app.model.BodyAreas
import com.rehabsketch.app.model.EquipmentOptions
import com.rehabsketch.app.model.ExerciseSafety
import com.rehabsketch.app.model.SketchStyles
import kotlinx.coroutines.launch
import java.util.UUID

class ImportExerciseFragment : Fragment() {

    private var binding: FragmentImportExerciseBinding? = null
    private var imageBytes: ByteArray? = null

    private val pickImage =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
            uri ?: return@registerForActivityResult
            val b = binding ?: return@registerForActivityResult
            lifecycleScope.launch {
                try {
                    val bytes =
                        requireContext().contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: return@launch
                    imageBytes = bytes
                    b.previewImage.isVisible = true
                    b.previewImage.load(bytes) { crossfade(true) }
                    b.saveButton.isEnabled = b.nameInput.text?.toString()?.trim().orEmpty().isNotBlank()
                    b.errorText.isVisible = false
                } catch (e: Exception) {
                    showError(e)
                }
            }
        }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View = FragmentImportExerciseBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return

        b.toolbar.setNavigationOnClickListener { findNavController().navigateUp() }
        b.pickImageButton.setOnClickListener { pickImage.launch("image/*") }

        b.nameInput.doAfterTextChanged {
            val hasName = it?.toString()?.trim().orEmpty().isNotBlank()
            b.saveButton.isEnabled = hasName && imageBytes != null
        }

        b.saveButton.setOnClickListener {
            val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return@setOnClickListener
            val bytes = imageBytes ?: return@setOnClickListener
            val name = b.nameInput.text?.toString()?.trim().orEmpty()
            if (name.isBlank()) return@setOnClickListener
            lifecycleScope.launch { saveImported(uid, name, bytes) }
        }
    }

    private suspend fun saveImported(uid: String, name: String, bytes: ByteArray) {
        val b = binding ?: return
        b.saveProgress.isVisible = true
        b.errorText.isVisible = false
        try {
            val area = BodyAreas.ALL.first()
            val equip = EquipmentOptions.ALL.first()
            val style = SketchStyles.ALL.first()
            val norm = normalizeExerciseName(name)
            val canon = getCanonicalExerciseKey(name, area, equip)
            val id = UUID.randomUUID().toString()
            val imageUrl = StorageRepository.uploadExercisePng(uid, id, bytes)

            ExerciseRepository.createExercise(
                ExerciseCreateFields(
                    name = name,
                    normalizedName = norm,
                    canonicalKey = canon,
                    bodyArea = area,
                    equipment = equip,
                    style = style,
                    imageUrl = imageUrl,
                    prompt = "",
                    instructions = emptyList(),
                    keyPoints = null,
                    sets = "",
                    reps = "",
                    time = null,
                    frequency = "",
                    progressions = null,
                    regressions = null,
                    notes = "",
                    attachments = null,
                    status = "draft",
                    approved = false,
                    safety =
                        ExerciseSafety(
                            moderationPassed = true,
                            blockedReason = null,
                            reviewedByClinician = false,
                        ),
                    createdBy = uid,
                    tags = null,
                    folder = null,
                ),
                preferredId = id,
            )

            DashboardRepository.logActivity(uid, "exercise_imported", name)
            Toast.makeText(requireContext(), R.string.exercise_imported, Toast.LENGTH_SHORT).show()
            findNavController().navigateUp()
        } catch (e: Exception) {
            showError(e)
        } finally {
            b.saveProgress.isVisible = false
        }
    }

    private fun showError(e: Exception) {
        val b = binding ?: return
        b.errorText.isVisible = true
        b.errorText.text = e.localizedMessage ?: getString(R.string.load_failed)
        Snackbar.make(b.root, b.errorText.text ?: "", Snackbar.LENGTH_LONG).show()
    }
}
