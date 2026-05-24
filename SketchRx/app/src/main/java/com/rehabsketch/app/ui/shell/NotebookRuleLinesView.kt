package com.rehabsketch.app.ui.shell

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import com.rehabsketch.app.R

/**
 * Horizontal ruled lines for notebook paper surfaces (main content shell, login card).
 * Drawable XML cannot tile a vector/layer-list via &lt;bitmap&gt;, so lines are painted here.
 */
class NotebookRuleLinesView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    private val linePaint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = ContextCompat.getColor(context, R.color.rule_line)
            strokeWidth = 0.75f * resources.displayMetrics.density
        }
    private val spacingPx = resources.getDimension(R.dimen.rule_spacing)

    init {
        setWillNotDraw(false)
        isClickable = false
        isFocusable = false
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    override fun onDraw(canvas: Canvas) {
        var y = spacingPx
        while (y < height) {
            canvas.drawLine(0f, y, width.toFloat(), y, linePaint)
            y += spacingPx
        }
    }
}
