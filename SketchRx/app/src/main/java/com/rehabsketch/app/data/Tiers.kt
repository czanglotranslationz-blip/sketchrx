package com.rehabsketch.app.data

import com.rehabsketch.app.model.TierLimits
import com.rehabsketch.app.model.TierOrder
import com.rehabsketch.app.model.UserTier

fun defaultTierLimits(tier: UserTier): TierLimits = when (tier) {
    "free" -> TierLimits(generationLimit = 3, programLimit = 5, shareLinksEnabled = false, maxExercisesPerProgram = 8)
    "starter" -> TierLimits(generationLimit = 50, programLimit = 20, shareLinksEnabled = true, maxExercisesPerProgram = 12)
    "pro" -> TierLimits(generationLimit = 150, programLimit = -1, shareLinksEnabled = true, maxExercisesPerProgram = 20)
    "clinic" -> TierLimits(generationLimit = 500, programLimit = -1, shareLinksEnabled = true, maxExercisesPerProgram = -1)
    else -> TierLimits(generationLimit = 3, programLimit = 5, shareLinksEnabled = false, maxExercisesPerProgram = 8)
}

fun resolveTierLimits(tier: UserTier, overrides: Map<String, Any?>?): TierLimits {
    val defaults = defaultTierLimits(tier)
    if (overrides == null) return defaults
    return TierLimits(
        generationLimit =
            ((overrides["generationLimit"] as? Number)?.toInt()) ?: defaults.generationLimit,
        programLimit = ((overrides["programLimit"] as? Number)?.toInt()) ?: defaults.programLimit,
        shareLinksEnabled =
            (overrides["shareLinksEnabled"] as? Boolean) ?: defaults.shareLinksEnabled,
        maxExercisesPerProgram =
            ((overrides["maxExercisesPerProgram"] as? Number)?.toInt()) ?: defaults.maxExercisesPerProgram,
    )
}

@Suppress("UNCHECKED_CAST")
fun tierOverrideMap(raw: Any?): Map<String, Any?>? = raw as? Map<String, Any?>

fun tierLimitsDocToMap(snapshotData: Map<String, Any?>): Map<UserTier, TierLimits> {
    val tiers = TierOrder.ALL
    val result = mutableMapOf<UserTier, TierLimits>()
    for (t in tiers) {
        val override = tierOverrideMap(snapshotData[t])
        result[t] = resolveTierLimits(t, override)
    }
    return result
}
