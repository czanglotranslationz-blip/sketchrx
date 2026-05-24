package com.rehabsketch.app

import android.content.Intent
import android.os.Bundle
import android.view.HapticFeedbackConstants
import androidx.annotation.IdRes
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.isVisible
import androidx.navigation.NavController
import androidx.navigation.fragment.NavHostFragment
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.databinding.ActivityMainNavBinding
import com.rehabsketch.app.util.AgentDebugLog
import com.rehabsketch.app.util.lightHaptic
import com.rehabsketch.app.ui.shell.CreateActionsBottomSheet
import com.rehabsketch.app.ui.shell.MainNavHost
import com.rehabsketch.app.ui.shell.MainTabHost
import com.rehabsketch.app.ui.shell.ShellInsets
import com.rehabsketch.app.ui.shell.TornPaperBackground

class MainNavActivity : AppCompatActivity(), MainNavHost {

    private lateinit var binding: ActivityMainNavBinding
    private lateinit var mainTabHost: MainTabHost
    internal var tabContentBottomInsetPx: Int = 0
    private val tabInsetListeners = mutableListOf<(Int) -> Unit>()
    private lateinit var overlayNavController: NavController
    private var suppressNavSync = false

    private var pendingLibraryArgs: Bundle? = null

    private val hideBottomNavOverlayDestinations =
        setOf(
            R.id.exerciseDetailFragment,
            R.id.programBuilderFragment,
            R.id.createFragment,
            R.id.importExerciseFragment,
        )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // #region agent log
        AgentDebugLog.log(
            "MainNavActivity.kt:onCreate",
            "onCreate start",
            "H1",
            mapOf("hasUser" to (FirebaseAuth.getInstance().currentUser != null).toString()),
        )
        // #endregion

        WindowCompat.setDecorFitsSystemWindows(window, false)

        binding = ActivityMainNavBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.contentSurfaceCard.apply {
            clipChildren = false
            clipToPadding = false
        }

        val overlayHost =
            supportFragmentManager.findFragmentById(R.id.nav_host_overlay) as NavHostFragment
        overlayNavController = overlayHost.navController

        mainTabHost = MainTabHost(supportFragmentManager)
        mainTabHost.onTransitionStateChanged = { transitioning ->
            binding.tabTransitionBlocker.isVisible = transitioning
        }

        setupTabHost(savedInstanceState)
        setupBottomNavigation()
        setupOverlayNavListener()
        TornPaperBackground.install(binding.tornBottomNav.tornPaperBg)
        ShellInsets.install(this, binding)

        binding.tornBottomNav.fabCreate.apply {
            bringToFront()
            elevation = resources.getDimension(R.dimen.fab_shell_elevation)
            translationZ = elevation
        }

        binding.tornBottomNav.fabCreate.show()

        binding.tornBottomNav.fabCreate.setOnClickListener { fab ->
            fab.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            CreateActionsBottomSheet.show(supportFragmentManager)
        }

        // #region agent log
        AgentDebugLog.log("MainNavActivity.kt:onCreate", "onCreate complete", "H1")
        // #endregion
    }

    private fun setupTabHost(savedInstanceState: Bundle?) {
        attachHomeTab(savedInstanceState)
    }

    private fun attachHomeTab(savedInstanceState: Bundle?) {
        fun showInitialTab() {
            if (savedInstanceState == null) {
                mainTabHost.show(MainNavHost.Tab.HOME)
            } else {
                val restoredIndex = savedInstanceState.getInt(STATE_TAB_INDEX, 0)
                mainTabHost.restoreAfterStateLoss(MainNavHost.Tab.fromIndex(restoredIndex))
            }
            syncBottomNavSelection(mainTabHost.currentTab.menuId)
        }

        val host = binding.tabHost
        if (host.width > 0 && host.height > 0) {
            showInitialTab()
        } else {
            host.viewTreeObserver.addOnGlobalLayoutListener(
                object : android.view.ViewTreeObserver.OnGlobalLayoutListener {
                    override fun onGlobalLayout() {
                        if (host.width <= 0 || host.height <= 0) return
                        host.viewTreeObserver.removeOnGlobalLayoutListener(this)
                        showInitialTab()
                    }
                },
            )
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        mainTabHost.cancelTransition()
        outState.putInt(STATE_TAB_INDEX, mainTabHost.currentTab.index)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        mainTabHost.cancelTransition()
        super.onDestroy()
    }

    private fun setupBottomNavigation() {
        binding.tornBottomNav.bottomNavigation.setOnItemSelectedListener { item ->
            val tab = MainNavHost.Tab.fromMenuId(item.itemId) ?: return@setOnItemSelectedListener false
            if (mainTabHost.currentTab == tab || mainTabHost.isTransitioning) {
                return@setOnItemSelectedListener mainTabHost.currentTab == tab
            }
            binding.tornBottomNav.bottomNavigation.lightHaptic()
            suppressNavSync = true
            if (mainTabHost.show(tab)) {
                syncBottomNavSelection(tab.menuId)
            }
            suppressNavSync = false
            syncMainChromeVisibility()
            true
        }
        syncBottomNavSelection(mainTabHost.currentTab.menuId)
        syncMainChromeVisibility()
    }

    private fun setupOverlayNavListener() {
        overlayNavController.addOnDestinationChangedListener { _, destination, _ ->
            val isOverlayScreen = destination.id != R.id.overlayPlaceholderFragment
            binding.navHostOverlay.isVisible = isOverlayScreen

            syncMainChromeVisibility()
        }
    }

    private fun syncBottomNavSelection(@IdRes menuId: Int) {
        binding.tornBottomNav.bottomNavigation.menu.findItem(menuId)?.isChecked = true
    }

    private fun isMainChromeHidden(): Boolean =
        overlayNavController.currentDestination?.id in hideBottomNavOverlayDestinations

    private fun syncMainChromeVisibility() {
        val visible = !isMainChromeHidden()
        binding.tornBottomNav.root.isVisible = visible
        binding.tornBottomNav.fabNavAnchor.isVisible = visible
    }

    override fun selectTab(tab: MainNavHost.Tab, args: Bundle?) {
        if (tab == MainNavHost.Tab.EXERCISES && args != null) {
            pendingLibraryArgs = args
        }
        if (mainTabHost.isTransitioning) return
        suppressNavSync = true
        if (mainTabHost.show(tab)) {
            syncBottomNavSelection(tab.menuId)
        }
        suppressNavSync = false
        syncMainChromeVisibility()
    }

    override fun navigateOverlay(@IdRes destinationId: Int, args: Bundle?) {
        binding.navHostOverlay.isVisible = true
        overlayNavController.navigate(destinationId, args)
    }

    fun consumePendingLibraryArgs(): Bundle? = pendingLibraryArgs.also { pendingLibraryArgs = null }

    override fun tabContentBottomInsetPx(): Int = tabContentBottomInsetPx

    internal fun dispatchTabContentBottomInset() {
        val inset = tabContentBottomInsetPx
        tabInsetListeners.toList().forEach { it(inset) }
    }

    fun addTabContentBottomInsetListener(listener: (Int) -> Unit) {
        tabInsetListeners.add(listener)
        if (tabContentBottomInsetPx > 0) {
            listener(tabContentBottomInsetPx)
        }
    }

    fun removeTabContentBottomInsetListener(listener: (Int) -> Unit) {
        tabInsetListeners.remove(listener)
    }

    override fun onResume() {
        super.onResume()
        if (::binding.isInitialized) {
            ViewCompat.requestApplyInsets(binding.mainNavRoot)
        }
    }

    override fun onStart() {
        super.onStart()
        val user = FirebaseAuth.getInstance().currentUser
        // #region agent log
        AgentDebugLog.log(
            "MainNavActivity.kt:onStart",
            "auth check",
            "H2",
            mapOf("hasUser" to (user != null).toString()),
        )
        // #endregion
        if (user == null) {
            startActivity(
                Intent(this, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                },
            )
            finish()
        }
    }

    companion object {
        private const val STATE_TAB_INDEX = "main_tab_index"
    }
}
