package com.rehabsketch.app.ui.settings

import com.rehabsketch.app.R
import com.rehabsketch.app.model.ClinicDefaults

data class BrandColorPreset(
    val labelRes: Int,
    val hex: String,
)

object BrandColorPresets {
    val all: List<BrandColorPreset> =
        listOf(
            BrandColorPreset(R.string.brand_color_ink, "#111827"),
            BrandColorPreset(R.string.brand_color_slate, "#475569"),
            BrandColorPreset(R.string.brand_color_teal, "#0D9488"),
            BrandColorPreset(R.string.brand_color_sage, "#4D7C5F"),
            BrandColorPreset(R.string.brand_color_navy, "#1E3A5F"),
            BrandColorPreset(R.string.brand_color_rust, "#9A3412"),
        )

    fun normalize(hex: String?): String {
        val raw = hex?.trim().orEmpty()
        if (raw.isEmpty()) return ClinicDefaults.BRAND_COLOR
        return if (raw.startsWith("#")) raw.uppercase() else "#${raw.uppercase()}"
    }
}
