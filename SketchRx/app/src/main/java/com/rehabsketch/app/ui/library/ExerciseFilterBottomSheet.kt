package com.rehabsketch.app.ui.library

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.os.bundleOf
import androidx.fragment.app.setFragmentResult
import com.google.android.material.chip.Chip
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.BottomSheetExerciseFilterBinding
import com.rehabsketch.app.model.BodyAreas
import com.rehabsketch.app.model.ClinicalTags
import com.rehabsketch.app.model.EquipmentOptions
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment

class ExerciseFilterBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.filter_exercises

    private var binding: BottomSheetExerciseFilterBinding? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetExerciseFilterBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val initial = LibraryFilters.fromBundle(requireArguments().getBundle(ARG_FILTERS) ?: Bundle())

        setupOwnerChips(b, initial)
        setupOptionalChips(b.areaChipGroup, listOf(getString(R.string.filter_all_areas)) + BodyAreas.ALL, initial.area)
        setupOptionalChips(
            b.equipmentChipGroup,
            listOf(getString(R.string.filter_all_equipment)) + EquipmentOptions.ALL,
            initial.equipment,
        )
        setupStatusChips(b, initial)
        setupOptionalChips(
            b.tagChipGroup,
            listOf(getString(R.string.filter_tags_any)) + ClinicalTags.ALL,
            initial.tag,
        )

        b.clearFiltersButton.setOnClickListener {
            setFragmentResult(REQUEST_KEY, bundleOf(RESULT_FILTERS to LibraryFilters.DEFAULT.toBundle()))
            dismiss()
        }

        b.applyFiltersButton.setOnClickListener {
            setFragmentResult(REQUEST_KEY, bundleOf(RESULT_FILTERS to readFilters(b).toBundle()))
            dismiss()
        }
    }

    private fun setupOwnerChips(b: BottomSheetExerciseFilterBinding, initial: LibraryFilters) {
        val labels = listOf(getString(R.string.filter_owner_all), getString(R.string.filter_owner_mine))
        labels.forEachIndexed { index, label ->
            val chip = makeChip(label, b.ownerChipGroup)
            chip.isChecked = (index == 0 && initial.owner == OwnerFilter.ALL) ||
                (index == 1 && initial.owner == OwnerFilter.MINE)
        }
        if (b.ownerChipGroup.checkedChipId == View.NO_ID) {
            (b.ownerChipGroup.getChildAt(0) as? Chip)?.isChecked = true
        }
    }

    private fun setupStatusChips(b: BottomSheetExerciseFilterBinding, initial: LibraryFilters) {
        val entries =
            listOf(
                getString(R.string.filter_status_all) to StatusFilter.DEFAULT_EXCLUDE_ARCHIVED,
                getString(R.string.filter_status_approved) to StatusFilter.APPROVED,
                getString(R.string.filter_status_draft) to StatusFilter.DRAFT,
                getString(R.string.filter_status_archived) to StatusFilter.ARCHIVED,
            )
        entries.forEach { (label, value) ->
            val chip = makeChip(label, b.statusChipGroup)
            chip.tag = value
            chip.isChecked = initial.status == value
        }
        if (b.statusChipGroup.checkedChipId == View.NO_ID) {
            (b.statusChipGroup.getChildAt(0) as? Chip)?.isChecked = true
        }
    }

    private fun setupOptionalChips(group: com.google.android.material.chip.ChipGroup, labels: List<String>, selected: String?) {
        labels.forEachIndexed { index, label ->
            val chip = makeChip(label, group)
            val value = if (index == 0) null else labels[index]
            chip.tag = value
            chip.isChecked =
                when {
                    selected == null && index == 0 -> true
                    selected != null && value == selected -> true
                    else -> false
                }
        }
    }

    private fun makeChip(label: String, group: com.google.android.material.chip.ChipGroup): Chip {
        val chip = layoutInflater.inflate(R.layout.chip_filter_choice, group, false) as Chip
        chip.text = label
        chip.minHeight = resources.getDimensionPixelSize(R.dimen.min_touch_target)
        group.addView(chip)
        return chip
    }

    private fun readFilters(b: BottomSheetExerciseFilterBinding): LibraryFilters {
        val ownerChip = b.ownerChipGroup.findViewById<Chip>(b.ownerChipGroup.checkedChipId)
        val owner =
            if (ownerChip?.text == getString(R.string.filter_owner_mine)) OwnerFilter.MINE else OwnerFilter.ALL

        val area = b.areaChipGroup.findViewById<Chip>(b.areaChipGroup.checkedChipId)?.tag as? String
        val equipment = b.equipmentChipGroup.findViewById<Chip>(b.equipmentChipGroup.checkedChipId)?.tag as? String
        val tag = b.tagChipGroup.findViewById<Chip>(b.tagChipGroup.checkedChipId)?.tag as? String

        val statusChip = b.statusChipGroup.findViewById<Chip>(b.statusChipGroup.checkedChipId)
        val status = (statusChip?.tag as? StatusFilter) ?: StatusFilter.DEFAULT_EXCLUDE_ARCHIVED

        return LibraryFilters(owner = owner, area = area, equipment = equipment, status = status, tag = tag)
    }

    companion object {
        const val TAG = "ExerciseFilterBottomSheet"
        const val REQUEST_KEY = "exercise_filter_result"
        const val RESULT_FILTERS = "filters"

        private const val ARG_FILTERS = "filters"

        fun show(fm: androidx.fragment.app.FragmentManager, current: LibraryFilters) {
            if (fm.findFragmentByTag(TAG) != null) return
            ExerciseFilterBottomSheet()
                .apply {
                    arguments = bundleOf(ARG_FILTERS to current.toBundle())
                }.show(fm, TAG)
        }
    }
}
