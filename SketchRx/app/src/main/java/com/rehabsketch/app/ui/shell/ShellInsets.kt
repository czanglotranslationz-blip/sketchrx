package com.rehabsketch.app.ui.shell

import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnLayout
import androidx.core.view.updateLayoutParams
import androidx.core.view.updatePadding
import com.rehabsketch.app.MainNavActivity
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.ActivityMainNavBinding

/**
 * Applies display-cutout + system-bar insets to the main shell so content never collides
 * with status bar, camera notch, or gesture navigation.
 *
 * Returns [WindowInsetsCompat.CONSUMED] so insets are not re-applied to tab fragments.
 */
object ShellInsets {
    fun install(activity: MainNavActivity, binding: ActivityMainNavBinding) {
        val safeExtraPx = activity.resources.getDimensionPixelSize(R.dimen.safe_area_extra)
        val navStripFallbackPx = activity.resources.getDimensionPixelSize(R.dimen.torn_nav_strip_height)
        val fabMarginEndPx = activity.resources.getDimensionPixelSize(R.dimen.torn_nav_fab_margin_end)
        val cardTopMarginPx = activity.resources.getDimensionPixelSize(R.dimen.content_surface_margin_top)
        val cardSideMarginPx =
            activity.resources.getDimensionPixelSize(R.dimen.content_surface_margin_horizontal)
        val scrollClearanceFallbackPx = activity.resources.getDimensionPixelSize(R.dimen.bottom_content_inset)
        val fabMarginAboveNavPx = activity.resources.getDimensionPixelSize(R.dimen.fab_margin_above_nav)
        val navLabelPadPx = activity.resources.getDimensionPixelSize(R.dimen.nav_label_bottom_padding)
        val tearPadPx = activity.resources.getDimensionPixelSize(R.dimen.torn_nav_tear_height)
        val paperLiftPx = activity.resources.getDimensionPixelSize(R.dimen.torn_nav_paper_lift)
        val fabDockSizePx = activity.resources.getDimensionPixelSize(R.dimen.fab_nav_dock_size)
        val fabSizePx = activity.resources.getDimensionPixelSize(R.dimen.fab_size)
        val fabVerticalLiftPx = activity.resources.getDimensionPixelSize(R.dimen.fab_vertical_lift)
        val navIconsShiftDownPx = activity.resources.getDimensionPixelSize(R.dimen.nav_icons_shift_down)
        val navIconsShiftFromTopPx =
            activity.resources.getDimensionPixelSize(R.dimen.nav_icons_shift_from_top)
        val navIconsTranslationYPx =
            activity.resources.getDimensionPixelSize(R.dimen.nav_icons_translation_y)

        ViewCompat.setOnApplyWindowInsetsListener(binding.mainNavRoot) { _, insets ->
            val statusBars = insets.getInsets(WindowInsetsCompat.Type.statusBars())
            val navBars = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())

            val safeTop = maxOf(statusBars.top, cutout.top) + safeExtraPx
            val safeBottom = navBars.bottom + safeExtraPx

            binding.brandedHeader.root.updatePadding(
                top = safeTop,
                bottom = activity.resources.getDimensionPixelSize(R.dimen.header_gap_below_safe_area),
            )

            // Full-screen overlays (program builder, etc.) sit above tabs; pad here because
            // CONSUMED below prevents child views from receiving navigation-bar insets.
            binding.navHostOverlay.updatePadding(top = safeTop, bottom = safeBottom)

            applyTornNavInsets(
                binding = binding,
                safeBottom = safeBottom,
                navLabelPadPx = navLabelPadPx,
                tearPadPx = tearPadPx,
                fabMarginEndPx = fabMarginEndPx,
                paperLiftPx = paperLiftPx,
                fabDockSizePx = fabDockSizePx,
                fabSizePx = fabSizePx,
                fabVerticalLiftPx = fabVerticalLiftPx,
                navIconsShiftDownPx = navIconsShiftDownPx,
                navIconsShiftFromTopPx = navIconsShiftFromTopPx,
                navIconsTranslationYPx = navIconsTranslationYPx,
            )

            val cardBottomFallback = cardBottomMarginBehindTorn(navStripFallbackPx + safeBottom)

            binding.contentSurfaceCard.updateLayoutParams<LinearLayout.LayoutParams> {
                topMargin = cardTopMarginPx
                bottomMargin = cardBottomFallback
                marginStart = cardSideMarginPx
                marginEnd = cardSideMarginPx
            }

            publishTabScrollInset(
                activity = activity,
                navOccupancyPx = navStripFallbackPx + safeBottom,
                fabMarginAboveNavPx = fabMarginAboveNavPx,
                scrollClearanceFallbackPx = scrollClearanceFallbackPx,
            )

            binding.tornBottomNav.root.doOnLayout {
                syncMeasuredNavClearance(
                    binding = binding,
                    activity = activity,
                    cardTopMarginPx = cardTopMarginPx,
                    cardSideMarginPx = cardSideMarginPx,
                    fabMarginAboveNavPx = fabMarginAboveNavPx,
                    scrollClearanceFallbackPx = scrollClearanceFallbackPx,
                    safeBottom = safeBottom,
                    navLabelPadPx = navLabelPadPx,
                    tearPadPx = tearPadPx,
                    fabMarginEndPx = fabMarginEndPx,
                    paperLiftPx = paperLiftPx,
                    fabDockSizePx = fabDockSizePx,
                    fabSizePx = fabSizePx,
                    fabVerticalLiftPx = fabVerticalLiftPx,
                    navIconsShiftDownPx = navIconsShiftDownPx,
                    navIconsShiftFromTopPx = navIconsShiftFromTopPx,
                    navIconsTranslationYPx = navIconsTranslationYPx,
                )
            }

            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(binding.mainNavRoot)
    }

    /**
     * Content card tucks under the torn strip (~58% of strip height) so white paper
     * hides behind the tear and into the lavender band.
     */
    private fun cardBottomMarginBehindTorn(navStripPx: Int): Int =
        (navStripPx * CARD_BOTTOM_MARGIN_FRACTION).toInt().coerceAtLeast(0)

    /** Fraction of torn-strip height reserved below the content card (lower = more overlap). */
    private const val CARD_BOTTOM_MARGIN_FRACTION = 0.42f

    private fun applyTornNavInsets(
        binding: ActivityMainNavBinding,
        safeBottom: Int,
        navLabelPadPx: Int,
        tearPadPx: Int,
        fabMarginEndPx: Int,
        paperLiftPx: Int,
        fabDockSizePx: Int,
        fabSizePx: Int,
        fabVerticalLiftPx: Int,
        navIconsShiftDownPx: Int,
        navIconsShiftFromTopPx: Int,
        navIconsTranslationYPx: Int,
    ) {
        binding.tornBottomNav.root.updatePadding(bottom = 0)

        val tearTopPx =
            TornPaperBackground.tearPaddingPx(binding.tornBottomNav.tornPaperBg)
                .takeIf { it > 0 }
                ?: tearPadPx

        val navTopPad = (tearTopPx - navIconsShiftFromTopPx).coerceAtLeast(0)
        val navBottomPad =
            (navLabelPadPx + safeBottom - navIconsShiftDownPx).coerceAtLeast(safeBottom)
        val dockBottom =
            (navLabelPadPx + safeBottom + paperLiftPx - navIconsShiftDownPx).coerceAtLeast(safeBottom)

        binding.tornBottomNav.bottomNavigation.updatePadding(
            top = navTopPad,
            bottom = navBottomPad,
        )

        val navTranslationY = navIconsTranslationYPx.toFloat()
        binding.tornBottomNav.bottomNavigation.translationY = navTranslationY
        binding.tornBottomNav.fabNavAnchor.translationY = navTranslationY

        val anchorBottom = dockBottom + fabVerticalLiftPx

        binding.tornBottomNav.fabNavAnchor.updateLayoutParams<FrameLayout.LayoutParams> {
            bottomMargin = anchorBottom
            marginEnd = fabMarginEndPx
        }
    }

    private fun syncMeasuredNavClearance(
        binding: ActivityMainNavBinding,
        activity: MainNavActivity,
        cardTopMarginPx: Int,
        cardSideMarginPx: Int,
        fabMarginAboveNavPx: Int,
        scrollClearanceFallbackPx: Int,
        safeBottom: Int,
        navLabelPadPx: Int,
        tearPadPx: Int,
        fabMarginEndPx: Int,
        paperLiftPx: Int,
        fabDockSizePx: Int,
        fabSizePx: Int,
        fabVerticalLiftPx: Int,
        navIconsShiftDownPx: Int,
        navIconsShiftFromTopPx: Int,
        navIconsTranslationYPx: Int,
    ) {
        val measuredNavPx = binding.tornBottomNav.root.height
        if (measuredNavPx <= 0) return

        applyTornNavInsets(
            binding = binding,
            safeBottom = safeBottom,
            navLabelPadPx = navLabelPadPx,
            tearPadPx = tearPadPx,
            fabMarginEndPx = fabMarginEndPx,
            paperLiftPx = paperLiftPx,
            fabDockSizePx = fabDockSizePx,
            fabSizePx = fabSizePx,
            fabVerticalLiftPx = fabVerticalLiftPx,
            navIconsShiftDownPx = navIconsShiftDownPx,
            navIconsShiftFromTopPx = navIconsShiftFromTopPx,
            navIconsTranslationYPx = navIconsTranslationYPx,
        )

        binding.tornBottomNav.tornPaperBg.post {
            applyTornNavInsets(
                binding = binding,
                safeBottom = safeBottom,
                navLabelPadPx = navLabelPadPx,
                tearPadPx = tearPadPx,
                fabMarginEndPx = fabMarginEndPx,
                paperLiftPx = paperLiftPx,
                fabDockSizePx = fabDockSizePx,
                fabSizePx = fabSizePx,
                fabVerticalLiftPx = fabVerticalLiftPx,
                navIconsShiftDownPx = navIconsShiftDownPx,
                navIconsShiftFromTopPx = navIconsShiftFromTopPx,
                navIconsTranslationYPx = navIconsTranslationYPx,
            )
        }

        binding.contentSurfaceCard.updateLayoutParams<LinearLayout.LayoutParams> {
            topMargin = cardTopMarginPx
            bottomMargin = cardBottomMarginBehindTorn(measuredNavPx)
            marginStart = cardSideMarginPx
            marginEnd = cardSideMarginPx
        }

        publishTabScrollInset(
            activity = activity,
            navOccupancyPx = measuredNavPx,
            fabMarginAboveNavPx = fabMarginAboveNavPx,
            scrollClearanceFallbackPx = scrollClearanceFallbackPx,
        )
    }

    private fun publishTabScrollInset(
        activity: MainNavActivity,
        navOccupancyPx: Int,
        fabMarginAboveNavPx: Int,
        scrollClearanceFallbackPx: Int,
    ) {
        activity.tabContentBottomInsetPx =
            maxOf(
                navOccupancyPx + fabMarginAboveNavPx,
                scrollClearanceFallbackPx,
            )
        activity.dispatchTabContentBottomInset()
    }
}
