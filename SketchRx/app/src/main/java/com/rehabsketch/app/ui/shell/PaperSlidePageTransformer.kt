package com.rehabsketch.app.ui.shell

import android.view.View
import androidx.viewpager2.widget.ViewPager2

/**
 * Subtle direction-aware slide for tab pager (Design System §12–13).
 * ViewPager2 already translates pages; this adds light depth without bounce or zoom.
 */
class PaperSlidePageTransformer : ViewPager2.PageTransformer {
    override fun transformPage(page: View, position: Float) {
        when {
            position <= -1f || position >= 1f -> {
                page.alpha = 0f
            }
            else -> {
                page.translationX = -position * page.width * 0.18f
                page.alpha = 1f - (kotlin.math.abs(position) * 0.08f).coerceAtMost(0.08f)
            }
        }
    }
}
