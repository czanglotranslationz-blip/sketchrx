package com.rehabsketch.app.util

import android.util.Log
import org.json.JSONObject

/**
 * Debug-session logging for agent investigation (session 4dd507).
 */
object AgentDebugLog {
    private const val TAG = "SketchRxAgent"

    fun log(
        location: String,
        message: String,
        hypothesisId: String,
        data: Map<String, String?> = emptyMap(),
    ) {
        val payload =
            JSONObject()
                .put("sessionId", "4dd507")
                .put("hypothesisId", hypothesisId)
                .put("location", location)
                .put("message", message)
                .put("timestamp", System.currentTimeMillis())
                .put("data", JSONObject(data as Map<*, *>))
        Log.i(TAG, payload.toString())
    }
}
