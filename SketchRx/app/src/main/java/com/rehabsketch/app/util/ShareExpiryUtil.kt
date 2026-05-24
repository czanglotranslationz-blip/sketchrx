package com.rehabsketch.app.util

import com.rehabsketch.app.model.ClinicSettings
import java.util.Calendar
import java.util.Date

object ShareExpiryUtil {
    const val DEFAULT_DAYS = 30

    fun defaultDays(settings: ClinicSettings): Int {
        val d = settings.defaultShareExpiryDays
        if (d == 0) return 0
        return d ?: DEFAULT_DAYS
    }

    fun computeExpiresAt(settings: ClinicSettings, now: Date = Date()): Date? {
        val days = defaultDays(settings)
        if (days <= 0) return null
        val cal = Calendar.getInstance()
        cal.time = now
        cal.add(Calendar.DAY_OF_YEAR, days)
        return cal.time
    }

    fun extendFromNow(settings: ClinicSettings): Date? = computeExpiresAt(settings)
}
