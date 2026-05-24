package com.rehabsketch.app.data

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import android.util.Log
import com.rehabsketch.app.BuildConfig
import com.rehabsketch.app.network.ApiModule
import com.rehabsketch.app.network.RecordPdfExportRequestDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.Calendar
import java.util.TimeZone

data class MonthlyUsage(
    val generationCount: Int,
    val pdfExportCount: Int,
    val monthKey: String,
)

object UsageRepository {

    private fun monthKeyUtc(): String {
        val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
        val y = cal.get(Calendar.YEAR)
        val m = cal.get(Calendar.MONTH) + 1
        return String.format("%04d-%02d", y, m)
    }

    private fun doc(userId: String, mk: String) =
        FirebaseFirestore.getInstance().collection("clinics").document(userId).collection("usage").document(mk)

    suspend fun getMonthlyUsage(userId: String): MonthlyUsage = withContext(Dispatchers.IO) {
        val mk = monthKeyUtc()
        val snap = doc(userId, mk).get().await()
        if (!snap.exists()) return@withContext MonthlyUsage(0, 0, mk)
        val d = snap.data ?: emptyMap()
        MonthlyUsage(
            generationCount = (d["generationCount"] as? Number)?.toInt() ?: 0,
            pdfExportCount = (d["pdfExportCount"] as? Number)?.toInt() ?: 0,
            monthKey = mk,
        )
    }

    /** Generation counts are incremented server-side in /api/generate-exercise. */
    @Deprecated("Server-only", level = DeprecationLevel.ERROR)
    suspend fun incrementMonthlyGenerationCount(userId: String): Unit =
        throw UnsupportedOperationException("Generation usage is recorded by the server")

    /**
     * Best-effort server usage tally. Never blocks PDF generation — failures are logged only.
     * Skipped when [BuildConfig.API_BASE_URL] is still the Gradle default placeholder host.
     */
    suspend fun incrementMonthlyPdfExportCount(userId: String): Unit = withContext(Dispatchers.IO) {
        if (!isBackendConfigured()) return@withContext
        try {
            val token =
                FirebaseAuth.getInstance().currentUser?.getIdToken(false)?.await()?.token
                    ?: return@withContext
            val rsp = ApiModule.api.recordPdfExport(RecordPdfExportRequestDto(idToken = token))
            if (!rsp.isSuccessful) {
                Log.w(TAG, "recordPdfExport failed: HTTP ${rsp.code()}")
            }
        } catch (e: Exception) {
            Log.w(TAG, "recordPdfExport failed", e)
        }
    }

    /** True when [physio.sketch.apiUrl] points at a real MoveSketch backend (not example.com). */
    fun isBackendConfigured(): Boolean {
        val base = BuildConfig.API_BASE_URL.lowercase()
        return !base.contains("example.com") && !base.contains("example.invalid")
    }
}

private const val TAG = "UsageRepository"
