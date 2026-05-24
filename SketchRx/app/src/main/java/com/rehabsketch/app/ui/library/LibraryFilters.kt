package com.rehabsketch.app.ui.library

import android.os.Bundle
import com.rehabsketch.app.model.Exercise

enum class OwnerFilter { ALL, MINE }

enum class StatusFilter {
    DEFAULT_EXCLUDE_ARCHIVED,
    ALL,
    APPROVED,
    DRAFT,
    ARCHIVED,
}

data class LibraryFilters(
    val owner: OwnerFilter = OwnerFilter.ALL,
    val area: String? = null,
    val equipment: String? = null,
    val status: StatusFilter = StatusFilter.DEFAULT_EXCLUDE_ARCHIVED,
    val tag: String? = null,
) {

    fun hasActiveFilters(): Boolean =
        owner != OwnerFilter.ALL ||
            area != null ||
            equipment != null ||
            status != StatusFilter.DEFAULT_EXCLUDE_ARCHIVED ||
            tag != null

    fun apply(uid: String, source: List<Exercise>): List<Exercise> =
        filterExercises(uid, source, this).rows

    data class FilterResult(
        val rows: List<Exercise>,
        /** Count after chip filters, before search (for "12 of 340" copy). */
        val countBeforeSearch: Int,
    )

    /**
     * Single-pass filter + optional search (uses precomputed [searchKeys] when provided).
     */
    fun filterExercises(
        uid: String,
        source: List<Exercise>,
        filters: LibraryFilters = this,
        searchQueryLower: String = "",
        searchKeys: Map<String, String>? = null,
    ): FilterResult {
        val q = searchQueryLower.trim()
        val tagLower = filters.tag?.lowercase()
        val out = ArrayList<Exercise>(minOf(source.size, 64))
        var countBeforeSearch = 0

        for (ex in source) {
            if (filters.owner == OwnerFilter.MINE && ex.createdBy != uid) continue

            filters.area?.let { if (ex.bodyArea != it) continue }

            filters.equipment?.let { if (ex.equipment != it) continue }

            when (filters.status) {
                StatusFilter.ALL -> {}
                StatusFilter.APPROVED ->
                    if (ex.status != "approved" && !ex.approved) continue
                StatusFilter.DRAFT ->
                    if (ex.status != "draft" || ex.approved) continue
                StatusFilter.ARCHIVED ->
                    if (!ex.isArchived && ex.status != "archived") continue
                StatusFilter.DEFAULT_EXCLUDE_ARCHIVED ->
                    if (ex.isArchived || ex.status == "archived") continue
            }

            if (tagLower != null) {
                val tags = ex.tags.orEmpty()
                if (tags.none { t -> t.equals(filters.tag, ignoreCase = true) }) continue
            }

            countBeforeSearch++
            if (q.isNotBlank()) {
                val haystack = searchKeys?.get(ex.id) ?: ex.name.lowercase()
                if (!haystack.contains(q)) continue
            }
            out.add(ex)
        }

        return FilterResult(out, countBeforeSearch)
    }

    fun toBundle(): Bundle =
        Bundle().apply {
            putString(KEY_OWNER, owner.name)
            putString(KEY_AREA, area)
            putString(KEY_EQUIPMENT, equipment)
            putString(KEY_STATUS, status.name)
            putString(KEY_TAG, tag)
        }

    companion object {
        val DEFAULT = LibraryFilters()

        private const val KEY_OWNER = "owner"
        private const val KEY_AREA = "area"
        private const val KEY_EQUIPMENT = "equipment"
        private const val KEY_STATUS = "status"
        private const val KEY_TAG = "tag"

        fun fromBundle(bundle: Bundle): LibraryFilters =
            LibraryFilters(
                owner = bundle.getString(KEY_OWNER)?.let { runCatching { OwnerFilter.valueOf(it) }.getOrNull() }
                    ?: OwnerFilter.ALL,
                area = bundle.getString(KEY_AREA),
                equipment = bundle.getString(KEY_EQUIPMENT),
                status = bundle.getString(KEY_STATUS)?.let { runCatching { StatusFilter.valueOf(it) }.getOrNull() }
                    ?: StatusFilter.DEFAULT_EXCLUDE_ARCHIVED,
                tag = bundle.getString(KEY_TAG),
            )
    }
}
