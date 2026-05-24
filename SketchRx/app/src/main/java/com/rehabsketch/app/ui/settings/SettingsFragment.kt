package com.rehabsketch.app.ui.settings

import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.core.widget.doOnTextChanged
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import coil.load
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.MainActivity
import com.rehabsketch.app.MainNavActivity
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.data.StorageRepository
import com.rehabsketch.app.data.UsageRepository
import com.rehabsketch.app.databinding.FragmentSettingsBinding
import com.rehabsketch.app.databinding.ItemSettingsUsageMeterBinding
import com.rehabsketch.app.model.ClinicDefaults
import com.rehabsketch.app.model.ClinicSettings
import com.rehabsketch.app.model.DEFAULT_DISCLAIMER
import com.rehabsketch.app.util.SettingsAdmin
import kotlinx.coroutines.launch

class SettingsFragment : Fragment() {

    private var binding: FragmentSettingsBinding? = null

    private val auth get() = FirebaseAuth.getInstance()
    private lateinit var credentialManager: CredentialManager

    private lateinit var baseline: ClinicSettings
    private var suppressDirty = false
    private var isAdmin = false
    private var selectedBrandColor: String = ClinicDefaults.BRAND_COLOR
    private var lastNavInsetPx: Int = 0

    private lateinit var pdfPills: SettingsPillGroup

    private val pdfValues =
        listOf(null, "clinical_clean", "sketch_notebook", "patient_friendly", "minimal_monochrome")

    private val brandSwatchViews = mutableListOf<FrameLayout>()

    private val bottomInsetListener: (Int) -> Unit = listener@{ insetPx ->
        lastNavInsetPx = insetPx
        applyScrollBottomPadding()
    }

    private val pickLogo =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
            uri ?: return@registerForActivityResult
            val uid = auth.currentUser?.uid ?: return@registerForActivityResult
            lifecycleScope.launch {
                val b = binding ?: return@launch
                try {
                    val bytes =
                        requireContext().contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: return@launch
                    val type =
                        requireContext().contentResolver.getType(uri) ?: "application/octet-stream"
                    val url = StorageRepository.uploadClinicLogo(uid, bytes, type)
                    baseline = baseline.copy(logoUrl = url)
                    ClinicRepository.saveClinicSettings(baseline)
                    Toast.makeText(requireContext(), getString(R.string.settings_saved), Toast.LENGTH_SHORT).show()
                    reload()
                } catch (e: Exception) {
                    Snackbar.make(b.root, e.localizedMessage.toString(), Snackbar.LENGTH_LONG).show()
                }
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        credentialManager = CredentialManager.create(requireContext())
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View = FragmentSettingsBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        (activity as? MainNavActivity)?.removeTabContentBottomInsetListener(bottomInsetListener)
        super.onDestroyView()
        binding = null
        brandSwatchViews.clear()
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        (activity as? MainNavActivity)?.addTabContentBottomInsetListener(bottomInsetListener)

        isAdmin = SettingsAdmin.isCurrentUserAdmin()

        pdfPills =
            SettingsPillGroup(
                b.pdfStylePills,
                listOf(
                    getString(R.string.pill_default),
                    getString(R.string.pill_pdf_clinical),
                    getString(R.string.pill_pdf_notebook),
                    getString(R.string.pill_pdf_friendly),
                    getString(R.string.pill_pdf_minimal),
                ),
                pdfValues,
            ) { refreshSaveBar() }

        setupBrandColorPresets()
        setupFormWatchers()
        setupActions()
        setupLegalUi()
        animateCardsIn()

        auth.currentUser?.email?.let { email ->
            b.accountEmailText.text = getString(R.string.settings_account_email, email)
        }

        lifecycleScope.launch { reload() }
    }

    private fun setupBrandColorPresets() {
        val b = binding ?: return
        val size = resources.getDimensionPixelSize(R.dimen.min_touch_target) / 2
        val margin = resources.getDimensionPixelSize(R.dimen.settings_field_gap)

        BrandColorPresets.all.forEach { preset ->
            val swatch =
                FrameLayout(requireContext()).apply {
                    layoutParams =
                        ViewGroup.MarginLayoutParams(size, size).apply {
                            marginEnd = margin
                        }
                    foreground = ContextCompat.getDrawable(requireContext(), R.drawable.bg_brand_color_swatch_selected)
                    foregroundGravity = Gravity.CENTER
                    isSelected = false
                    foreground?.alpha = 0

                    val circle =
                        View(context).apply {
                            layoutParams =
                                FrameLayout.LayoutParams(
                                    (size * 0.78f).toInt(),
                                    (size * 0.78f).toInt(),
                                    Gravity.CENTER,
                                )
                            background = GradientDrawable().apply {
                                shape = GradientDrawable.OVAL
                                setColor(Color.parseColor(preset.hex))
                            }
                            contentDescription = getString(preset.labelRes)
                        }
                    addView(circle)

                    setOnClickListener {
                        selectBrandColor(preset.hex)
                    }
                }
            brandSwatchViews += swatch
            b.brandColorPresetsRow.addView(swatch)
        }
    }

    private fun selectBrandColor(hex: String) {
        selectedBrandColor = BrandColorPresets.normalize(hex)
        brandSwatchViews.forEachIndexed { index, view ->
            val presetHex = BrandColorPresets.all[index].hex.uppercase()
            val selected = presetHex == selectedBrandColor
            view.isSelected = selected
            view.foreground?.alpha = if (selected) 255 else 0
        }
        updateBrandingPreview()
        refreshSaveBar()
    }

    private fun setupLegalUi() {
        val b = binding ?: return
        if (isAdmin) {
            b.legalReadonlyHint.isVisible = false
            b.legalFooterDisplay.isVisible = false
            b.legalDisclaimerDisplay.isVisible = false
            b.legalAdminFields.isVisible = true
        } else {
            b.legalReadonlyHint.isVisible = true
            b.legalFooterDisplay.isVisible = true
            b.legalDisclaimerDisplay.isVisible = true
            b.legalAdminFields.isVisible = false
        }
    }

    private fun setupFormWatchers() {
        val b = binding ?: return
        val fields =
            buildList {
                add(b.clinicNameInput)
                add(b.clinicianNameInput)
                add(b.defaultSetsInput)
                add(b.defaultRepsInput)
                add(b.defaultFrequencyInput)
                if (isAdmin) {
                    add(b.footerInput)
                    add(b.disclaimerInput)
                }
            }
        fields.forEach { field ->
            field.doOnTextChanged { _, _, _, _ ->
                updateBrandingPreview()
                refreshSaveBar()
            }
        }
    }

    private fun setupActions() {
        val b = binding ?: return
        b.pickLogoButton.setOnClickListener { pickLogo.launch("image/*") }
        b.settingsSaveBarInclude.saveSettingsButton.setOnClickListener { saveFromForm() }
        b.signOutButton.setOnClickListener { signOut() }
        b.deleteAccountButton.setOnClickListener {
            MaterialAlertDialogBuilder(requireContext())
                .setTitle(R.string.settings_delete_account)
                .setMessage(R.string.settings_delete_account_message)
                .setPositiveButton(android.R.string.ok, null)
                .show()
        }
        b.tierUpgradeButton.setOnClickListener {
            Snackbar.make(b.root, getString(R.string.settings_upgrade_soon), Snackbar.LENGTH_LONG).show()
        }
    }

    private fun animateCardsIn() {
        val b = binding ?: return
        val cards =
            listOf(
                b.cardProfile,
                b.cardDefaults,
                b.cardLegal,
                b.cardUsage,
                b.cardAccount,
            )
        cards.forEachIndexed { index, card ->
            card.alpha = 0f
            card.translationY = 12f
            card.animate()
                .alpha(1f)
                .translationY(0f)
                .setStartDelay((index * 40).toLong())
                .setDuration(220)
                .start()
        }
    }

    private fun updateBrandingPreview() {
        val b = binding ?: return
        val name = b.clinicNameInput.text?.toString()?.trim().orEmpty()
        b.brandingClinicName.text = name.ifBlank { getString(R.string.clinic_name) }
        b.brandingColorHex.text = selectedBrandColor
        b.brandingColorHex.isVisible = true
        b.brandingColorSwatch.isVisible = true
        runCatching {
            val color = Color.parseColor(selectedBrandColor)
            val bg = b.brandingColorSwatch.background
            if (bg is GradientDrawable) {
                bg.setColor(color)
            } else {
                b.brandingColorSwatch.background =
                    GradientDrawable().apply {
                        shape = GradientDrawable.OVAL
                        setColor(color)
                        setStroke(
                            resources.getDimensionPixelSize(R.dimen.settings_field_gap) / 4,
                            ContextCompat.getColor(requireContext(), R.color.border),
                        )
                    }
            }
        }.onFailure {
            b.brandingColorSwatch.setBackgroundResource(R.drawable.bg_settings_color_swatch)
        }
    }

    private fun loadLogo(url: String?) {
        val b = binding ?: return
        if (url.isNullOrBlank()) {
            b.logoPreview.isVisible = false
            b.logoPreviewPlaceholder.isVisible = true
            return
        }
        b.logoPreview.isVisible = true
        b.logoPreviewPlaceholder.isVisible = false
        b.logoPreview.load(url) {
            crossfade(true)
            listener(
                onError = { _, _ ->
                    b.logoPreview.isVisible = false
                    b.logoPreviewPlaceholder.isVisible = true
                },
            )
        }
    }

    private suspend fun reload() {
        val b = binding ?: return
        val uid = auth.currentUser?.uid ?: return
        b.progress.isVisible = true
        b.settingsError.isVisible = false
        try {
            baseline = ClinicRepository.getClinicSettings(uid)
            suppressDirty = true
            b.clinicNameInput.setText(baseline.clinicName)
            b.clinicianNameInput.setText(baseline.clinicianName)
            b.defaultSetsInput.setText(baseline.defaultSets.orEmpty())
            b.defaultRepsInput.setText(baseline.defaultReps.orEmpty())
            b.defaultFrequencyInput.setText(baseline.defaultFrequency.orEmpty())

            val footerText = baseline.pdfFooter?.takeIf { it.isNotBlank() } ?: ClinicDefaults.PDF_FOOTER
            val disclaimerText = baseline.defaultDisclaimer.ifBlank { DEFAULT_DISCLAIMER }
            b.legalFooterDisplay.text = footerText
            b.legalDisclaimerDisplay.text = disclaimerText
            if (isAdmin) {
                b.footerInput.setText(footerText)
                b.disclaimerInput.setText(disclaimerText)
            }

            selectBrandColor(baseline.brandColor ?: ClinicDefaults.BRAND_COLOR)
            pdfPills.bind(baseline.defaultPdfStyle)

            loadLogo(baseline.logoUrl)
            updateBrandingPreview()

            val usage = UsageRepository.getMonthlyUsage(uid)
            val tiers = ClinicRepository.getTierLimits(baseline.tier)
            val programCount = ProgramRepository.listPrograms(uid).size

            bindUsageMeter(
                b.usageGenerationsMeter,
                getString(R.string.generations_label),
                usage.generationCount,
                tiers.generationLimit,
            )
            bindUsageMeter(
                b.usagePdfsMeter,
                getString(R.string.pdf_exports_label),
                usage.pdfExportCount,
                tiers.generationLimit,
            )
            bindUsageMeter(
                b.usageProgramsMeter,
                getString(R.string.programs_count_label),
                programCount,
                tiers.programLimit,
            )

            b.usageMonthText.text = getString(R.string.monthly_usage, usage.monthKey)
            b.tierBadgeText.text =
                if (baseline.tier.equals("free", ignoreCase = true)) {
                    getString(R.string.settings_tier_free)
                } else {
                    getString(R.string.settings_tier_named, baseline.tier.replaceFirstChar { it.uppercase() })
                }
            b.tierUpgradeButton.isVisible =
                !baseline.tier.equals("clinic", ignoreCase = true) &&
                    !baseline.tier.equals("pro", ignoreCase = true)
        } catch (e: Exception) {
            b.settingsError.isVisible = true
            b.settingsError.text = e.localizedMessage
        } finally {
            b.progress.isVisible = false
            suppressDirty = false
            refreshSaveBar()
        }
    }

    private fun bindUsageMeter(
        meterBinding: ItemSettingsUsageMeterBinding,
        label: String,
        count: Int,
        limit: Int,
    ) {
        meterBinding.usageMeterLabel.text = label
        val unlimited = limit < 0
        val percent =
            when {
                unlimited -> 0
                limit == 0 -> if (count > 0) 100 else 0
                else -> ((count.toFloat() / limit.toFloat()) * 100f).toInt().coerceIn(0, 100)
            }
        meterBinding.usageMeterBar.progress = if (unlimited) (count.coerceIn(0, 20) * 5) else percent
        meterBinding.usageMeterPercent.isVisible = !unlimited
        if (!unlimited) {
            meterBinding.usageMeterPercent.text = getString(R.string.settings_usage_percent, percent)
        }
        meterBinding.usageMeterValue.text =
            if (unlimited) {
                getString(R.string.settings_usage_unlimited, count)
            } else {
                getString(R.string.settings_usage_count, count, limit)
            }
    }

    private fun isFormDirty(): Boolean {
        if (suppressDirty || !::baseline.isInitialized) return false
        val b = binding ?: return false

        if (b.clinicNameInput.text?.toString()?.trim().orEmpty() != baseline.clinicName.trim()) return true
        if (b.clinicianNameInput.text?.toString()?.trim().orEmpty() != baseline.clinicianName.trim()) return true
        if (BrandColorPresets.normalize(selectedBrandColor) !=
            BrandColorPresets.normalize(baseline.brandColor ?: ClinicDefaults.BRAND_COLOR)
        ) {
            return true
        }
        if (b.defaultSetsInput.text?.toString()?.trim().orEmpty() != baseline.defaultSets.orEmpty()) return true
        if (b.defaultRepsInput.text?.toString()?.trim().orEmpty() != baseline.defaultReps.orEmpty()) return true
        if (b.defaultFrequencyInput.text?.toString()?.trim().orEmpty() != baseline.defaultFrequency.orEmpty()) {
            return true
        }
        if (pdfPills.selectedValue() != baseline.defaultPdfStyle) return true

        if (isAdmin) {
            val footer = b.footerInput.text?.toString()?.trim().orEmpty()
            val expectedFooter = baseline.pdfFooter?.takeIf { it.isNotBlank() } ?: ClinicDefaults.PDF_FOOTER
            if (footer != expectedFooter) return true

            val disclaimer = b.disclaimerInput.text?.toString()?.trim().orEmpty()
            val expectedDisclaimer = baseline.defaultDisclaimer.ifBlank { DEFAULT_DISCLAIMER }
            if (disclaimer != expectedDisclaimer) return true
        }

        return false
    }

    private fun refreshSaveBar() {
        if (suppressDirty) return
        val b = binding ?: return
        val dirty = isFormDirty()
        b.settingsSaveBarInclude.root.isVisible = dirty
        b.navBottomFade.isVisible = dirty
        if (dirty) {
            b.settingsSaveBarInclude.saveStatusText.text = getString(R.string.settings_save_status_dirty)
            b.settingsSaveBarInclude.saveStatusText.setTextColor(
                ContextCompat.getColor(requireContext(), R.color.accent),
            )
        }
        applyScrollBottomPadding()
    }

    private fun applyScrollBottomPadding() {
        val b = binding ?: return
        val fallback = resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        val navClearance = if (lastNavInsetPx > 0) lastNavInsetPx else fallback
        val saveBarExtra =
            if (b.settingsSaveBarInclude.root.isVisible) {
                resources.getDimensionPixelSize(R.dimen.settings_save_bar_height)
            } else {
                0
            }
        b.settingsScroll.updatePadding(bottom = navClearance + saveBarExtra)
        b.navBottomFade.translationY = -saveBarExtra.toFloat()
        (b.settingsSaveBarInclude.root.layoutParams as? ViewGroup.MarginLayoutParams)?.bottomMargin =
            if (lastNavInsetPx > 0) {
                (lastNavInsetPx - resources.getDimensionPixelSize(R.dimen.torn_nav_tear_height)).coerceAtLeast(0)
            } else {
                0
            }
    }

    private fun saveFromForm() {
        if (!isFormDirty()) return
        lifecycleScope.launch {
            val uid = auth.currentUser?.uid ?: return@launch
            val ui = binding ?: return@launch
            ui.settingsSaveBarInclude.saveStatusText.text = getString(R.string.settings_save_status_saving)
            try {
                val footerText =
                    if (isAdmin) {
                        ui.footerInput.text?.toString()?.trim()?.takeUnless { it.isBlank() }
                            ?: ClinicDefaults.PDF_FOOTER
                    } else {
                        baseline.pdfFooter?.takeIf { it.isNotBlank() } ?: ClinicDefaults.PDF_FOOTER
                    }
                val disclaimerText =
                    if (isAdmin) {
                        ui.disclaimerInput.text?.toString()?.trim()?.takeUnless { it.isBlank() }
                            ?: DEFAULT_DISCLAIMER
                    } else {
                        baseline.defaultDisclaimer.ifBlank { DEFAULT_DISCLAIMER }
                    }

                baseline =
                    ClinicSettings(
                        userId = uid,
                        clinicName = ui.clinicNameInput.text?.toString()?.trim().orEmpty(),
                        clinicianName = ui.clinicianNameInput.text?.toString()?.trim().orEmpty(),
                        logoUrl = baseline.logoUrl,
                        defaultDisclaimer = disclaimerText,
                        tier = baseline.tier,
                        brandColor = selectedBrandColor,
                        pdfFooter = footerText,
                        defaultSets = ui.defaultSetsInput.text?.toString()?.trim()?.takeUnless { it.isBlank() },
                        defaultReps = ui.defaultRepsInput.text?.toString()?.trim()?.takeUnless { it.isBlank() },
                        defaultFrequency =
                            ui.defaultFrequencyInput.text?.toString()?.trim()?.takeUnless { it.isBlank() },
                        defaultPdfStyle = pdfPills.selectedValue(),
                        sketchDetail = baseline.sketchDetail ?: ClinicDefaults.SKETCH_DETAIL,
                        textDetail = baseline.textDetail ?: ClinicDefaults.TEXT_DETAIL,
                        conservativeMode = baseline.conservativeMode ?: ClinicDefaults.CONSERVATIVE_MODE,
                    )

                ClinicRepository.saveClinicSettings(baseline)
                Toast.makeText(requireContext(), getString(R.string.settings_saved), Toast.LENGTH_SHORT).show()
                reload()
            } catch (e: Exception) {
                ui.settingsSaveBarInclude.saveStatusText.text = getString(R.string.settings_save_status_error)
                Snackbar.make(ui.root, e.localizedMessage.toString(), Snackbar.LENGTH_SHORT).show()
                refreshSaveBar()
            }
        }
    }

    private fun signOut() {
        lifecycleScope.launch {
            try {
                credentialManager.clearCredentialState(ClearCredentialStateRequest())
            } catch (_: Exception) {
            }

            auth.signOut()
            startActivity(
                Intent(requireContext(), MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                },
            )
            requireActivity().finish()
        }
    }
}
