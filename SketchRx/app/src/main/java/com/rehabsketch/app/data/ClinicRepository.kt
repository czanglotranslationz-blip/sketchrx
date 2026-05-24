package com.rehabsketch.app.data

import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import com.rehabsketch.app.model.ClinicSettings
import com.rehabsketch.app.model.TierLimits
import com.rehabsketch.app.model.UserTier
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

object ClinicRepository {

    private fun clinicDoc(userId: String) =
        FirebaseFirestore.getInstance().collection("clinics").document(userId)

    suspend fun getClinicSettings(userId: String): ClinicSettings = withContext(Dispatchers.IO) {
        val snap = clinicDoc(userId).get().await()
        clinicFromSnapshot(userId, snap.data?.mapValues { it.value })
    }

    /** Persists editable fields plus userId. Tier/billing are server-only (Firestore rules). */
    suspend fun saveClinicSettings(settings: ClinicSettings): Unit = withContext(Dispatchers.IO) {
        val map = mutableMapOf<String, Any?>(
            "userId" to settings.userId,
            "clinicName" to settings.clinicName,
            "clinicianName" to settings.clinicianName,
            "defaultDisclaimer" to settings.defaultDisclaimer,
            "updatedAt" to com.google.firebase.firestore.FieldValue.serverTimestamp(),
        )
        settings.logoUrl?.let { map["logoUrl"] = it }
        settings.brandColor?.let { map["brandColor"] = it }
        settings.pdfFooter?.let { map["pdfFooter"] = it }
        settings.defaultSets?.let { map["defaultSets"] = it }
        settings.defaultReps?.let { map["defaultReps"] = it }
        settings.defaultFrequency?.let { map["defaultFrequency"] = it }
        settings.defaultPdfStyle?.let { map["defaultPdfStyle"] = it }
        settings.sketchDetail?.let { map["sketchDetail"] = it }
        settings.textDetail?.let { map["textDetail"] = it }
        settings.conservativeMode?.let { map["conservativeMode"] = it }
        settings.defaultShareExpiryDays?.let { map["defaultShareExpiryDays"] = it }
        settings.omitHandoutLabelOnShare?.let { map["omitHandoutLabelOnShare"] = it }
        clinicDoc(settings.userId).set(stripUndefined(map), SetOptions.merge()).await()
    }

    suspend fun getTierLimits(tier: UserTier): TierLimits = withContext(Dispatchers.IO) {
        try {
            val snap = FirebaseFirestore.getInstance().collection("config").document("tiers").get().await()
            if (!snap.exists()) return@withContext defaultTierLimits(tier)
            val data = snap.data?.mapValues { it.value } ?: return@withContext defaultTierLimits(tier)
            val overrides = tierOverrideMap(data[tier])
            resolveTierLimits(tier, overrides)
        } catch (_: Exception) {
            defaultTierLimits(tier)
        }
    }
}
