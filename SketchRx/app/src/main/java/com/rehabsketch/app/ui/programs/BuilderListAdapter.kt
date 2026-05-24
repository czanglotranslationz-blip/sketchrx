package com.rehabsketch.app.ui.programs

import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.ItemBuilderSectionHeaderBinding
import com.rehabsketch.app.databinding.ItemExerciseBinding
import com.rehabsketch.app.databinding.ItemProgramBuilderExerciseBinding
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ProgramExerciseItem
import com.rehabsketch.app.programs.dosageSummary
import com.rehabsketch.app.util.confirmHaptic
import com.rehabsketch.app.util.lightHaptic

sealed class BuilderRow {
    data class Section(val title: String) : BuilderRow()
    data object EmptyProgram : BuilderRow()
    data class ProgramItem(val item: ProgramExerciseItem) : BuilderRow()
    data class SearchResult(val exercise: Exercise) : BuilderRow()
}

class BuilderListAdapter(
    private val onEditDosage: (ProgramExerciseItem) -> Unit,
    private val onQuickAdd: (Exercise) -> Unit,
    private val isAdded: (Exercise) -> Boolean,
    private val onStartDrag: (RecyclerView.ViewHolder) -> Unit,
) : ListAdapter<BuilderRow, RecyclerView.ViewHolder>(Diff) {

    var itemTouchHelper: ItemTouchHelper? = null

    override fun getItemViewType(position: Int): Int =
        when (getItem(position)) {
            is BuilderRow.Section -> VT_SECTION
            BuilderRow.EmptyProgram -> VT_EMPTY
            is BuilderRow.ProgramItem -> VT_PROGRAM
            is BuilderRow.SearchResult -> VT_SEARCH
        }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RecyclerView.ViewHolder =
        when (viewType) {
            VT_SECTION ->
                SectionVH(
                    ItemBuilderSectionHeaderBinding.inflate(LayoutInflater.from(parent.context), parent, false),
                )
            VT_EMPTY -> EmptyVH(LayoutInflater.from(parent.context).inflate(android.R.layout.simple_list_item_1, parent, false))
            VT_PROGRAM ->
                ProgramVH(
                    ItemProgramBuilderExerciseBinding.inflate(LayoutInflater.from(parent.context), parent, false),
                )
            else ->
                SearchVH(
                    ItemExerciseBinding.inflate(LayoutInflater.from(parent.context), parent, false),
                )
        }

    override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
        when (val row = getItem(position)) {
            is BuilderRow.Section -> (holder as SectionVH).bind(row.title)
            BuilderRow.EmptyProgram -> Unit
            is BuilderRow.ProgramItem -> (holder as ProgramVH).bind(row.item, onEditDosage, onStartDrag, itemTouchHelper)
            is BuilderRow.SearchResult ->
                (holder as SearchVH).bind(row.exercise, onQuickAdd, isAdded)
        }
    }

    class SectionVH(private val binding: ItemBuilderSectionHeaderBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(title: String) {
            binding.sectionTitle.text = title
        }
    }

    class EmptyVH(view: View) : RecyclerView.ViewHolder(view) {
        init {
            (view as? android.widget.TextView)?.apply {
                setText(R.string.builder_empty_program)
                setTextAppearance(com.google.android.material.R.style.TextAppearance_Material3_BodySmall)
            }
        }
    }

    class ProgramVH(private val binding: ItemProgramBuilderExerciseBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(
            item: ProgramExerciseItem,
            onEdit: (ProgramExerciseItem) -> Unit,
            onStartDrag: (RecyclerView.ViewHolder) -> Unit,
            touchHelper: ItemTouchHelper?,
        ) {
            binding.itemTitle.text = item.name
            binding.itemDosage.text = dosageSummary(item)
            binding.editDosageButton.setOnClickListener {
                it.lightHaptic()
                onEdit(item)
            }
            binding.handleDrag.setOnTouchListener { _, event ->
                if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                    touchHelper?.startDrag(this)
                }
                false
            }
        }
    }

    class SearchVH(private val binding: ItemExerciseBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(
            exercise: Exercise,
            onQuickAdd: (Exercise) -> Unit,
            isAdded: (Exercise) -> Boolean,
        ) {
            binding.exerciseName.text = exercise.name
            val equipment = exercise.equipment.ifBlank { "None" }
            binding.exerciseSubtitle.text =
                listOf(exercise.bodyArea, equipment).filter { it.isNotBlank() }.joinToString(" · ")

            if (exercise.imageUrl.isNotBlank()) {
                binding.exerciseImage.load(exercise.imageUrl) {
                    crossfade(true)
                    placeholder(R.drawable.ic_exercise_placeholder)
                    error(R.drawable.ic_exercise_placeholder)
                }
            } else {
                binding.exerciseImage.setImageResource(R.drawable.ic_exercise_placeholder)
            }

            val added = isAdded(exercise)
            binding.quickAddButton.visibility = View.VISIBLE
            if (added) {
                binding.quickAddButton.setImageResource(R.drawable.ic_check_24)
                binding.quickAddButton.background =
                    binding.root.context.getDrawable(R.drawable.bg_quick_add_button_added)
                binding.quickAddButton.isEnabled = false
            } else {
                binding.quickAddButton.setImageResource(R.drawable.ic_add_24)
                binding.quickAddButton.background =
                    binding.root.context.getDrawable(R.drawable.bg_quick_add_button)
                binding.quickAddButton.isEnabled = true
                binding.quickAddButton.setOnClickListener { view ->
                    view.confirmHaptic()
                    onQuickAdd(exercise)
                }
            }
            binding.exerciseCardRoot.setOnClickListener { onQuickAdd(exercise) }
        }
    }

    private object Diff : DiffUtil.ItemCallback<BuilderRow>() {
        override fun areItemsTheSame(oldItem: BuilderRow, newItem: BuilderRow): Boolean =
            when {
                oldItem is BuilderRow.Section && newItem is BuilderRow.Section -> oldItem.title == newItem.title
                oldItem is BuilderRow.ProgramItem && newItem is BuilderRow.ProgramItem -> oldItem.item.id == newItem.item.id
                oldItem is BuilderRow.SearchResult && newItem is BuilderRow.SearchResult ->
                    oldItem.exercise.id == newItem.exercise.id
                oldItem is BuilderRow.EmptyProgram && newItem is BuilderRow.EmptyProgram -> true
                else -> false
            }

        override fun areContentsTheSame(oldItem: BuilderRow, newItem: BuilderRow): Boolean = oldItem == newItem
    }

    companion object {
        private const val VT_SECTION = 0
        private const val VT_EMPTY = 1
        const val VT_PROGRAM = 2
        private const val VT_SEARCH = 3
    }
}
