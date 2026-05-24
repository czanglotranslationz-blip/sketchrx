package com.rehabsketch.app.util

data class HandoutLabelValidation(
    val ok: Boolean,
    val normalized: String,
    val error: String? = null,
    val warning: String? = null,
)

object HandoutLabelValidator {
    const val MAX_LENGTH = 8

    fun validate(raw: String): HandoutLabelValidation {
        val normalized = raw.trim().replace(Regex("\\s+"), " ")
        if (normalized.isEmpty()) return HandoutLabelValidation(ok = true, normalized = "")

        if (normalized.length > MAX_LENGTH) {
            return HandoutLabelValidation(
                ok = false,
                normalized = normalized,
                error = "Use at most $MAX_LENGTH characters (e.g. initials).",
            )
        }
        if (normalized.contains("@")) {
            return HandoutLabelValidation(ok = false, normalized = normalized, error = "Do not enter an email address.")
        }
        if (Regex("\\d{6,}").containsMatchIn(normalized)) {
            return HandoutLabelValidation(ok = false, normalized = normalized, error = "Do not enter dates of birth or long numbers.")
        }
        val spaces = normalized.count { it == ' ' }
        if (spaces > 1) {
            return HandoutLabelValidation(ok = false, normalized = normalized, error = "Use initials or a very short label only.")
        }
        val words = normalized.split(" ").size
        if (words > 2) {
            return HandoutLabelValidation(ok = false, normalized = normalized, error = "Use initials or a very short label only.")
        }
        val warning =
            if (words == 2 || normalized.length > 4) {
                "This looks longer than initials. Use something like J.S. only."
            } else null
        return HandoutLabelValidation(ok = true, normalized = normalized, warning = warning)
    }
}
