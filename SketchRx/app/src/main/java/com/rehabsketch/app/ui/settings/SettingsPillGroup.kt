package com.rehabsketch.app.ui.settings

import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import com.rehabsketch.app.R

/**
 * Segmented pill selector (auth-segment visual language).
 */
class SettingsPillGroup(
    private val container: LinearLayout,
    private val labels: List<String>,
    private val values: List<String?>,
    private val onChanged: (String?) -> Unit,
) {
    private var selectedIndex = 0
    private val pills = mutableListOf<TextView>()

    init {
        require(labels.size == values.size) { "labels and values must match" }
        val ctx = container.context
        labels.forEachIndexed { index, label ->
            val pill =
                TextView(ctx, null, 0, R.style.Widget_MoveSketch_SettingsPill).apply {
                    text = label
                    setOnClickListener { select(index, notify = true) }
                }
            pills += pill
            container.addView(pill)
        }
        select(0, notify = false)
    }

    fun bind(value: String?) {
        val index = values.indexOf(value).takeIf { it >= 0 } ?: 0
        select(index, notify = false)
    }

    fun selectedValue(): String? = values.getOrNull(selectedIndex)

    private fun select(index: Int, notify: Boolean) {
        selectedIndex = index.coerceIn(0, pills.lastIndex)
        val ctx = container.context
        pills.forEachIndexed { i, pill ->
            val selected = i == selectedIndex
            pill.setBackgroundResource(
                if (selected) R.drawable.bg_auth_segment_selected else R.drawable.bg_auth_segment_unselected,
            )
            pill.setTextColor(
                ContextCompat.getColor(
                    ctx,
                    if (selected) R.color.on_primary else R.color.ink_muted,
                ),
            )
            pill.alpha = if (selected) 1f else 0.92f
            pill.animate().scaleX(if (selected) 1.02f else 1f).scaleY(if (selected) 1.02f else 1f).setDuration(120).start()
        }
        if (notify) onChanged(selectedValue())
    }
}
