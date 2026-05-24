package com.rehabsketch.app.util

import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.BuildConfig

/**
 * Admin allowlist from `physio.sketch.adminEmails` in SketchRx/local.properties (comma-separated).
 * Empty list = no in-app admin (legal copy read-only) until you add your email.
 */
object SettingsAdmin {
    private val allowlist: Set<String> by lazy {
        BuildConfig.ADMIN_EMAILS
            .split(',')
            .map { it.trim().lowercase() }
            .filter { it.isNotEmpty() }
            .toSet()
    }

    fun isCurrentUserAdmin(): Boolean {
        if (allowlist.isEmpty()) return false
        val email = FirebaseAuth.getInstance().currentUser?.email?.trim()?.lowercase() ?: return false
        return email.isNotEmpty() && email in allowlist
    }
}
