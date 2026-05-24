package com.rehabsketch.app.util

import android.view.HapticFeedbackConstants
import android.view.View

fun View.lightHaptic() {
    performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
}

fun View.confirmHaptic() {
    performHapticFeedback(HapticFeedbackConstants.CONFIRM)
}
