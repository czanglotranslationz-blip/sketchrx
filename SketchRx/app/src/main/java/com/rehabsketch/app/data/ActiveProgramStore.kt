package com.rehabsketch.app.data

import android.content.Context

object ActiveProgramStore {
    private const val PREFS = "sketch_rx_session"
    private const val KEY_LAST_PROGRAM = "last_active_program_id"

    fun setLastActiveProgram(context: Context, programId: String) {
        if (programId.isBlank()) return
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LAST_PROGRAM, programId)
            .apply()
    }

    fun getLastActiveProgramId(context: Context): String? =
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_LAST_PROGRAM, null)
            ?.takeIf { it.isNotBlank() }
}
