package com.rehabsketch.app.ui.shell

import android.graphics.Matrix
import android.widget.ImageView
import androidx.core.view.doOnLayout
import com.rehabsketch.app.R

/**
 * Scales [torn_paper_bottom] to the view width (uniform), bottom-aligned, with slight
 * overscale so the lavender band is tall enough for bottom-nav icons. Transparent
 * pixels above the tear show the notebook shell behind.
 */
object TornPaperBackground {
    /** Portion of display height reserved above nav icons (tear + transparent in asset). */
    private const val TEAR_ZONE_FRACTION = 0.24f

    /** Extra scale so the lavender section clears labeled nav icons. */
    private const val WIDTH_OVERSCALE = 1.14f

    fun install(imageView: ImageView) {
        imageView.scaleType = ImageView.ScaleType.MATRIX
        imageView.adjustViewBounds = false
        imageView.setBackgroundColor(android.graphics.Color.TRANSPARENT)

        val liftPx = imageView.resources.getDimensionPixelSize(R.dimen.torn_nav_paper_lift)

        fun applyMatrix() {
            val drawable = imageView.drawable ?: return
            val viewW = imageView.width
            val viewH = imageView.height
            if (viewW <= 0 || viewH <= 0) return

            val drawableW = drawable.intrinsicWidth.toFloat().coerceAtLeast(1f)
            val drawableH = drawable.intrinsicHeight.toFloat().coerceAtLeast(1f)

            val scale = (viewW / drawableW) * WIDTH_OVERSCALE
            val scaledW = drawableW * scale
            val scaledH = drawableH * scale

            val matrix = Matrix()
            matrix.setScale(scale, scale)
            matrix.postTranslate(
                (viewW - scaledW) / 2f,
                viewH - scaledH - liftPx,
            )
            imageView.imageMatrix = matrix
        }

        imageView.doOnLayout { applyMatrix() }
        imageView.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> applyMatrix() }
    }

    /** [BottomNavigationView] paddingTop — icons sit on the lavender band below the tear. */
    fun tearPaddingPx(imageView: ImageView): Int {
        val h = imageView.height
        if (h <= 0) return 0
        return (h * TEAR_ZONE_FRACTION).toInt()
    }
}
