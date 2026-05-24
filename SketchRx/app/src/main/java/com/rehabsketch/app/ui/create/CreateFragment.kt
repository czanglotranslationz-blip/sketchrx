package com.rehabsketch.app.ui.create

import android.graphics.BitmapFactory
import android.os.Bundle
import android.util.Base64
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.model.BodyAreas
import com.rehabsketch.app.model.EquipmentOptions
import com.rehabsketch.app.model.ExerciseSafety
import com.rehabsketch.app.model.SketchStyles
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.data.ExerciseCreateFields
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.StorageRepository
import com.rehabsketch.app.databinding.FragmentCreateBinding
import com.rehabsketch.app.lib.findSimilarExercises
import com.rehabsketch.app.lib.getCanonicalExerciseKey
import com.rehabsketch.app.lib.normalizeExerciseName
import com.rehabsketch.app.network.AiOptionsDto
import com.rehabsketch.app.network.ApiModule
import com.rehabsketch.app.network.GenerateExerciseRequestDto
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.util.UUID

class CreateFragment : Fragment() {

    private var binding: FragmentCreateBinding? = null

    private var imageBase64: String? = null
    private var suggestedPrompt: String? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        FragmentCreateBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val b = binding ?: return
        FirebaseAuth.getInstance().currentUser ?: return

        ArrayAdapter(requireContext(), android.R.layout.simple_spinner_dropdown_item, BodyAreas.ALL.toList()).also {
            b.bodySpinner.adapter = it
        }
        ArrayAdapter(requireContext(), android.R.layout.simple_spinner_dropdown_item, EquipmentOptions.ALL.toList()).also {
            b.equipmentSpinner.adapter = it
        }
        ArrayAdapter(requireContext(), android.R.layout.simple_spinner_dropdown_item, SketchStyles.ALL.toList()).also {
            b.styleSpinner.adapter = it
        }

        lifecycleScope.launch {
            val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return@launch
            val clinic = ClinicRepository.getClinicSettings(uid)
            b.setsInput.setText(clinic.defaultSets.orEmpty())
            b.repsInput.setText(clinic.defaultReps.orEmpty())
            b.frequencyInput.setText(clinic.defaultFrequency.orEmpty())

            refreshUsageHint(uid)
        }

        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return

        b.checkSimilarButton.setOnClickListener { checkSimilar(uid) }

        b.generateButton.setOnClickListener {
            lifecycleScope.launch {
                generate(uid)
            }
        }

        b.saveButton.setOnClickListener {
            lifecycleScope.launch {
                saveExercise(uid)
            }
        }
    }

    private suspend fun refreshUsageHint(uid: String) {
        val bind = binding ?: return
        try {
            val clinic = ClinicRepository.getClinicSettings(uid)
            val tier = ClinicRepository.getTierLimits(clinic.tier)
            val monthly = com.rehabsketch.app.data.UsageRepository.getMonthlyUsage(uid)
            bind.usageHint.text =
                "Generations: ${monthly.generationCount} / ${tier.generationLimit}"
        } catch (_: Exception) {
            bind.usageHint.text = ""
        }
    }

    private fun checkSimilar(uid: String) {
        lifecycleScope.launch {
            val bind = binding ?: return@launch
            val name = bind.nameInput.text?.toString().orEmpty()
            val areaIdx = bind.bodySpinner.selectedItemPosition.coerceAtLeast(0)
            val equipIdx = bind.equipmentSpinner.selectedItemPosition.coerceAtLeast(0)
            val area = BodyAreas.ALL.getOrElse(areaIdx) { BodyAreas.ALL.first() }
            val equip =
                EquipmentOptions.ALL.getOrElse(equipIdx) { EquipmentOptions.ALL.first() }
            try {
                val all = ExerciseRepository.getAllExercises(uid)
                val similar = findSimilarExercises(all, name, area, equip).take(6)
                bind.similarText.text =
                    similar.joinToString("\n") {
                        "- ${it.exercise.name} (${String.format("%.0f%%", it.score * 100)} ${it.reason})"
                    }.ifBlank { "No strong matches yet." }
            } catch (e: Exception) {
                bind.similarText.text = e.localizedMessage
            }
        }
    }

    private suspend fun generate(uid: String) {
        val bind = binding ?: return

        bind.generateProgress.visibility = View.VISIBLE
        bind.createErrorText.visibility = View.GONE
        imageBase64 = null

        try {
            val name = bind.nameInput.text?.toString()?.trim().orEmpty()
            require(name.isNotBlank())

            val styleIdx = bind.styleSpinner.selectedItemPosition.coerceAtLeast(0)
            val bodyIdx = bind.bodySpinner.selectedItemPosition.coerceAtLeast(0)
            val equipIdx = bind.equipmentSpinner.selectedItemPosition.coerceAtLeast(0)

            val area = BodyAreas.ALL.getOrElse(bodyIdx) { BodyAreas.ALL.first() }
            val equip =
                EquipmentOptions.ALL.getOrElse(equipIdx) { EquipmentOptions.ALL.first() }
            val style = SketchStyles.ALL.getOrElse(styleIdx) { SketchStyles.ALL.first() }

            val clinic = ClinicRepository.getClinicSettings(uid)
            val token =
                FirebaseAuth.getInstance().currentUser!!.getIdToken(false).await().token
                    ?: throw IllegalStateException("Session expired. Sign in again.")

            val body =
                GenerateExerciseRequestDto(
                    exerciseName = name,
                    notes = bind.notesInput.text?.toString(),
                    bodyArea = area,
                    equipment = equip,
                    style = style,
                    userId = null,
                    idToken = token,
                    aiOptions =
                        AiOptionsDto(
                            instructions = bind.optInstructions.isChecked,
                            keyPoints = bind.optKeyPoints.isChecked,
                            progressions = bind.optProgressions.isChecked,
                            dosage = bind.optDosage.isChecked,
                        ),
                    sketchDetail = clinic.sketchDetail,
                    textDetail = clinic.textDetail,
                    conservativeMode = clinic.conservativeMode,
                )

            val rsp = ApiModule.api.generateExercise(body)

            if (!rsp.isSuccessful) {
                bind.createErrorText.text = rsp.errorBody()?.string() ?: rsp.message()
                bind.createErrorText.visibility = View.VISIBLE
                return
            }

            val payload =
                rsp.body()
                    ?: run {
                        bind.createErrorText.text = getString(R.string.load_failed)
                        bind.createErrorText.visibility = View.VISIBLE
                        return
                    }

            if (payload.error != null || payload.code != null) {
                bind.createErrorText.text =
                    listOf(payload.error, payload.detail, payload.code?.let { "(code=${it})" }).filterNotNull()
                        .joinToString("\n")

                bind.createErrorText.visibility = View.VISIBLE
                return
            }

            imageBase64 = payload.imageBase64
            suggestedPrompt = payload.prompt ?: ""
            bind.instructionsDraft.setText(payload.suggestedInstructions?.joinToString("\n").orEmpty())
            bind.setsInput.setText(payload.suggestedSets.orEmpty())
            bind.repsInput.setText(payload.suggestedReps.orEmpty())
            bind.frequencyInput.setText(payload.suggestedFrequency.orEmpty())

            val bytes =
                payload.imageBase64?.takeIf { it.isNotBlank() }?.let { Base64.decode(it, Base64.DEFAULT) }

            bind.previewImage.setImageDrawable(null)
            if (bytes != null && bytes.isNotEmpty()) {
                val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                bind.previewImage.setImageBitmap(bmp)
            }

            refreshUsageHint(uid)
        } catch (e: Exception) {
            bind.createErrorText.text =
                e.localizedMessage ?: getString(R.string.load_failed)
            bind.createErrorText.visibility = View.VISIBLE
        } finally {
            bind.generateProgress.visibility = View.GONE
        }
    }

    private suspend fun saveExercise(uid: String) {
        val bind = binding ?: return
        bind.saveProgress.visibility = View.VISIBLE
        try {
            val styleIdx = bind.styleSpinner.selectedItemPosition.coerceAtLeast(0)
            val bodyIdx = bind.bodySpinner.selectedItemPosition.coerceAtLeast(0)
            val equipIdx = bind.equipmentSpinner.selectedItemPosition.coerceAtLeast(0)

            val name = bind.nameInput.text?.toString()?.trim().orEmpty()
            require(name.isNotBlank())

            val area =
                BodyAreas.ALL.getOrElse(bodyIdx) { BodyAreas.ALL.first() }
            val equip =
                EquipmentOptions.ALL.getOrElse(equipIdx) {
                    EquipmentOptions.ALL.first()
                }
            val style = SketchStyles.ALL.getOrElse(styleIdx) {
                SketchStyles.ALL.first()
            }

            val norm = normalizeExerciseName(name)
            val canon =
                getCanonicalExerciseKey(name, area, equip)

            val instructions =
                bind.instructionsDraft.text?.toString().orEmpty().lines().map {
                    it.trim().trimStart('-', '*').trim()
                }.filter {
                    it.isNotBlank()
                }

            val id = UUID.randomUUID().toString()
            val bytes =
                imageBase64?.takeIf {
                    it.isNotBlank()
                }?.let { Base64.decode(it, Base64.DEFAULT) }

            val imageUrl =
                if (bytes != null && bytes.isNotEmpty()) {
                    StorageRepository.uploadExercisePng(uid, id, bytes)
                } else {
                    ""
                }

            ExerciseRepository.createExercise(
                ExerciseCreateFields(
                    name = name,
                    normalizedName = norm,
                    canonicalKey = canon,
                    bodyArea = area,
                    equipment = equip,
                    style = style,
                    imageUrl = imageUrl,
                    prompt = suggestedPrompt ?: "",
                    instructions =
                        instructions.ifEmpty {
                            emptyList()
                        },
                    keyPoints = null,
                    sets = bind.setsInput.text?.toString()?.trim().orEmpty(),
                    reps =
                        bind.repsInput.text?.toString()?.trim().orEmpty(),
                    time =
                        null,
                    frequency =
                        bind.frequencyInput.text?.toString()?.trim().orEmpty(),
                    progressions =
                        null,
                    regressions =
                        null,
                    notes =
                        bind.notesInput.text?.toString()?.trim().orEmpty(),
                    attachments =
                        null,
                    status =
                        "draft",
                    approved =
                        false,
                    safety =
                        ExerciseSafety(
                            moderationPassed = true,
                            blockedReason = null,
                            reviewedByClinician =
                                false,
                        ),
                    createdBy =
                        uid,
                    tags =
                        null,
                    folder =
                        null,
                ),
                preferredId = id,
            )

            DashboardRepository.logActivity(uid, "exercise_generated", name)

            Toast.makeText(requireContext(), getString(R.string.saving_exercise), Toast.LENGTH_SHORT).show()

            bind.nameInput.text?.clear()
            bind.notesInput.text?.clear()
            bind.instructionsDraft.text?.clear()
            bind.previewImage.setImageDrawable(null)
            refreshUsageHint(uid)
        } catch (e: Exception) {
            bind.createErrorText.text = e.localizedMessage
            bind.createErrorText.visibility = View.VISIBLE
        } finally {
            bind.saveProgress.visibility = View.GONE
        }
    }
}

