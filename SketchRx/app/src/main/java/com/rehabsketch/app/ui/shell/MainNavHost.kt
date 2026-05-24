package com.rehabsketch.app.ui.shell

import android.os.Bundle
import androidx.annotation.IdRes
import androidx.fragment.app.Fragment
import com.rehabsketch.app.R

interface MainNavHost {
    enum class Tab(val index: Int, @IdRes val menuId: Int) {
        HOME(0, R.id.dashboardFragment),
        EXERCISES(1, R.id.libraryFragment),
        PROGRAMS(2, R.id.programsFragment),
        SETTINGS(3, R.id.settingsFragment),
        ;

        companion object {
            fun fromMenuId(@IdRes menuId: Int): Tab? = entries.find { it.menuId == menuId }

            fun fromIndex(index: Int): Tab = entries.first { it.index == index }
        }
    }

    fun selectTab(tab: Tab, args: Bundle? = null)

    fun navigateOverlay(@IdRes destinationId: Int, args: Bundle? = null)

    /** Bottom padding for tab content above torn nav + FAB (includes system gesture inset). */
    fun tabContentBottomInsetPx(): Int = 0
}

fun Fragment.mainNavHost(): MainNavHost? = activity as? MainNavHost

fun Fragment.navigateOverlay(@IdRes destinationId: Int, args: Bundle? = null) {
    mainNavHost()?.navigateOverlay(destinationId, args)
}
