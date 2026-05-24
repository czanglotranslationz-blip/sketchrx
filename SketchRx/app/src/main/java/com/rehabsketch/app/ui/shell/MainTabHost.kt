package com.rehabsketch.app.ui.shell

import android.os.Handler
import android.os.Looper
import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentManager
import com.rehabsketch.app.R
import com.rehabsketch.app.ui.dashboard.DashboardFragment
import com.rehabsketch.app.ui.library.LibraryFragment
import com.rehabsketch.app.ui.programs.ProgramsFragment
import com.rehabsketch.app.ui.settings.SettingsFragment

/**
 * Shows one main-tab fragment at a time in [R.id.tab_host].
 * Tabs stay mounted (hide/show) so scroll, search, and filters are preserved.
 * Direction-aware horizontal slides when switching bottom-nav tabs.
 */
class MainTabHost(
    private val fragmentManager: FragmentManager,
    private val containerId: Int = R.id.tab_host,
) {
    var currentTab: MainNavHost.Tab = MainNavHost.Tab.HOME
        private set

    var isTransitioning: Boolean = false
        private set

    private val mainHandler = Handler(Looper.getMainLooper())
    private var endTransitionRunnable: Runnable? = null

    var onTransitionStateChanged: ((Boolean) -> Unit)? = null

    /**
     * @param animate when false, switches instantly (initial tab, state restore).
     * @return true if the tab changed.
     */
    fun show(tab: MainNavHost.Tab, animate: Boolean = true): Boolean {
        if (fragmentManager.isStateSaved) return false
        if (isTransitioning) return false

        val tag = tagFor(tab)
        val attached = fragmentManager.findFragmentByTag(tag)
        // currentTab defaults to HOME before any fragment is attached — must still add on first show.
        if (tab == currentTab && attached != null && attached.isVisible) return false
        val outgoingTab = currentTab
        val direction = if (tab.index > outgoingTab.index) 1 else -1
        val switchingTab = animate && fragmentManager.findFragmentByTag(tagFor(outgoingTab)) != null

        endTransitionRunnable?.let { mainHandler.removeCallbacks(it) }

        val transaction = fragmentManager.beginTransaction().setReorderingAllowed(true)

        if (switchingTab) {
            val (enterAnim, exitAnim) = animationsForDirection(direction)
            transaction.setCustomAnimations(enterAnim, exitAnim, enterAnim, exitAnim)
            isTransitioning = true
            onTransitionStateChanged?.invoke(true)
            scheduleTransitionEnd()
        }

        MainNavHost.Tab.entries.forEach { entry ->
            fragmentManager.findFragmentByTag(tagFor(entry))?.let { transaction.hide(it) }
        }

        val existing = fragmentManager.findFragmentByTag(tag)
        if (existing == null) {
            transaction.add(containerId, newFragment(tab), tag)
        } else {
            transaction.show(existing)
        }

        if (switchingTab) {
            transaction.commit()
        } else {
            transaction.commitNow()
        }

        currentTab = tab
        return true
    }

    fun restoreAfterStateLoss(fallback: MainNavHost.Tab) {
        cancelTransition()
        val visible =
            MainNavHost.Tab.entries.firstOrNull { tab ->
                fragmentManager.findFragmentByTag(tagFor(tab))?.isVisible == true
            }
        show(visible ?: fallback, animate = false)
    }

    fun cancelTransition() {
        endTransitionRunnable?.let { mainHandler.removeCallbacks(it) }
        endTransitionRunnable = null
        if (isTransitioning) {
            isTransitioning = false
            onTransitionStateChanged?.invoke(false)
        }
    }

    private fun scheduleTransitionEnd() {
        val durationMs =
            fragmentManager.host?.context
                ?.resources
                ?.getInteger(R.integer.tab_slide_duration_ms)
                ?.toLong()
                ?: 220L
        endTransitionRunnable =
            Runnable {
                isTransitioning = false
                onTransitionStateChanged?.invoke(false)
                endTransitionRunnable = null
            }.also {
                mainHandler.postDelayed(it, durationMs)
            }
    }

    private fun animationsForDirection(direction: Int): Pair<Int, Int> =
        if (direction > 0) {
            R.anim.tab_slide_in_from_right to R.anim.tab_slide_out_to_left
        } else {
            R.anim.tab_slide_in_from_left to R.anim.tab_slide_out_to_right
        }

    private fun tagFor(tab: MainNavHost.Tab): String = "main_tab_${tab.name}"

    private fun newFragment(tab: MainNavHost.Tab): Fragment =
        when (tab) {
            MainNavHost.Tab.HOME -> DashboardFragment()
            MainNavHost.Tab.EXERCISES -> LibraryFragment()
            MainNavHost.Tab.PROGRAMS -> ProgramsFragment()
            MainNavHost.Tab.SETTINGS -> SettingsFragment()
        }
}
