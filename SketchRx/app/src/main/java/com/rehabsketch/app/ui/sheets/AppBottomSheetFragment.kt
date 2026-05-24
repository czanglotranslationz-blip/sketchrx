package com.rehabsketch.app.ui.sheets

import android.app.Dialog
import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.annotation.StringRes
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import com.rehabsketch.app.R

/**
 * Shared Material bottom sheet: themed scrim, rounded surface, peek height, safe-area padding.
 * Include [R.layout.include_bottom_sheet_header] at the top of sheet content layouts.
 */
abstract class AppBottomSheetFragment : BottomSheetDialogFragment() {

    @StringRes
    protected open val sheetTitleRes: Int? = null

    override fun getTheme(): Int = R.style.ThemeOverlay_SketchRx_BottomSheet

    override fun onCreateDialog(savedInstanceState: Bundle?): Dialog {
        val dialog = super.onCreateDialog(savedInstanceState) as BottomSheetDialog
        dialog.setOnShowListener {
            val sheet =
                dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
                    ?: return@setOnShowListener
            sheet.setBackgroundResource(R.drawable.bg_bottom_sheet)
            val behavior = BottomSheetBehavior.from(sheet)
            val screenHeight = resources.displayMetrics.heightPixels
            behavior.peekHeight = (screenHeight * 0.45f).toInt()
            behavior.maxHeight = (screenHeight * 0.92f).toInt()
            behavior.isFitToContents = true
            behavior.skipCollapsed = false
        }
        return dialog
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        bindSheetTitle(view)
        applyBottomInsets(view)
    }

    private fun bindSheetTitle(root: View) {
        val titleView = root.findViewById<TextView>(R.id.sheetTitle) ?: return
        val titleRes = sheetTitleRes
        if (titleRes != null) {
            titleView.setText(titleRes)
            titleView.isVisible = true
        } else {
            titleView.isVisible = false
        }
    }

    private fun applyBottomInsets(root: View) {
        val initialBottom = root.paddingBottom
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.updatePadding(bottom = initialBottom + maxOf(bars.bottom, ime.bottom))
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }
}
