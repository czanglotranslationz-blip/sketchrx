package com.rehabsketch.app.lib

import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.SimilarExerciseResult
import kotlin.math.max

@Suppress("unused")
private fun rg(p: String, opt: RegexOption = RegexOption.IGNORE_CASE) = Regex(p, opt)

private val ALIAS_PATTERNS = listOf(
    rg("\\bclam\\s+shell\\b") to "clamshell",
    Regex("\\bER\\b") to "external rotation",
    Regex("\\bIR\\b") to "internal rotation",
    rg("\\btheraband\\b") to "resistance band",
    rg("\\bthera\\s*band\\b") to "resistance band",
    rg("\\bdb\\b") to "dumbbell",
    rg("\\bdumbbells\\b") to "dumbbell",
    rg("\\bpall?\\s*off\\b") to "pallof press",
    rg("\\bpallof\\b") to "pallof press",
    rg("\\bheel\\s+raise\\b") to "calf raise",
    rg("\\bone\\s+leg\\s+stand(?:ing)?\\b") to "single leg stand",
    rg("\\bquad\\b") to "quadriceps",
    rg("\\bhams\\b") to "hamstrings",
)

fun normalizeExerciseName(name: String): String {
    var n = name.lowercase().trim()
    for ((pattern, rep) in ALIAS_PATTERNS) {
        n = pattern.replace(n, rep)
    }
    n = n.replace(Regex("[^\\w\\s-]"), "").replace(Regex("\\s+"), " ").trim()
    return n
}

fun getCanonicalExerciseKey(name: String, bodyArea: String, equipment: String): String {
    val norm = normalizeExerciseName(name)
    val area = bodyArea.lowercase().replace(Regex("\\W+"), "")
    val equip = equipment.lowercase().replace(Regex("\\W+"), "")
    return "$norm|$area|$equip"
}

private fun tokenize(text: String): Set<String> =
    text.lowercase().replace(Regex("[^\\w\\s]"), "").split(Regex("\\s+"))
        .filter { it.length > 1 }.toSet()

private fun tokenOverlap(a: String, b: String): Double {
    val ta = tokenize(a)
    val tb = tokenize(b)
    if (ta.isEmpty() || tb.isEmpty()) return 0.0
    var shared = 0
    ta.forEach { if (tb.contains(it)) shared++ }
    return shared.toDouble() / max(ta.size, tb.size)
}

fun findSimilarExercises(
    exercises: List<Exercise>,
    candidateName: String,
    candidateArea: String,
    candidateEquipment: String,
): List<SimilarExerciseResult> {
    val candidateNorm = normalizeExerciseName(candidateName)
    val candidateKey = getCanonicalExerciseKey(candidateName, candidateArea, candidateEquipment)

    val out = mutableListOf<SimilarExerciseResult>()
    for (exercise in exercises) {
        if (exercise.status == "archived") continue
        val exerciseNorm = normalizeExerciseName(exercise.name)
        if (exerciseNorm == candidateNorm) continue

        val exerciseKey =
            exercise.canonicalKey ?: getCanonicalExerciseKey(
                exercise.name,
                exercise.bodyArea,
                exercise.equipment,
            )

        var score = 0.0
        var reason = ""
        when {
            exerciseKey == candidateKey -> {
                score = 0.9
                reason = "Same canonical key (name + body area + equipment)"
            }
            else -> {
                val overlap = tokenOverlap(exerciseNorm, candidateNorm)
                val sameArea = exercise.bodyArea == candidateArea
                val sameEquip = exercise.equipment == candidateEquipment

                score = when {
                    overlap >= 0.6 -> {
                        reason = "Similar name (${(overlap * 100).toInt()}% token match)"
                        overlap * 0.7
                    }
                    sameArea && sameEquip && overlap >= 0.3 -> {
                        reason = "Same body area & equipment with partial name match"
                        0.5 + overlap * 0.2
                    }
                    sameArea && overlap >= 0.4 -> {
                        reason = "Same body area ($candidateArea) with similar name"
                        0.4 + overlap * 0.2
                    }
                    overlap >= 0.4 -> {
                        reason = "Similar name"
                        overlap * 0.6
                    }
                    else -> 0.0
                }
            }
        }
        if (score >= 0.5) out.add(SimilarExerciseResult(exercise, score, reason))
    }
    return out.sortedByDescending { it.score }.take(5)
}
