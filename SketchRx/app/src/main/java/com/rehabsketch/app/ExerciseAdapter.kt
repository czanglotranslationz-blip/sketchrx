package com.rehabsketch.app

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.rehabsketch.app.databinding.ItemExerciseBinding
import com.rehabsketch.app.databinding.ItemExerciseSkeletonBinding
import com.rehabsketch.app.model.Exercise

class ExerciseAdapter(
    private val onPress: (Exercise) -> Unit,
    private val onQuickAdd: ((Exercise) -> Unit)? = null,
    private val isAdded: (Exercise) -> Boolean = { false },
    private val showQuickAdd: Boolean = true,
    private val onToggleFavorite: ((Exercise) -> Unit)? = null,
    private val isFavorite: (Exercise) -> Boolean = { false },
) : ListAdapter<ExerciseListItem, RecyclerView.ViewHolder>(Diff) {

    init {
        setHasStableIds(true)
    }

    override fun getItemViewType(position: Int): Int =
        when (getItem(position)) {
            is ExerciseListItem.ExerciseRow -> VIEW_EXERCISE
            ExerciseListItem.Skeleton -> VIEW_SKELETON
        }

    override fun getItemId(position: Int): Long =
        when (val item = getItem(position)) {
            is ExerciseListItem.ExerciseRow -> item.exercise.id.hashCode().toLong()
            ExerciseListItem.Skeleton -> SKELETON_ID_BASE - position
        }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RecyclerView.ViewHolder =
        when (viewType) {
            VIEW_SKELETON ->
                SkeletonVH(
                    ItemExerciseSkeletonBinding.inflate(LayoutInflater.from(parent.context), parent, false),
                )
            else ->
                ExerciseVH(
                    ItemExerciseBinding.inflate(LayoutInflater.from(parent.context), parent, false),
                )
        }

    override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
        when (val item = getItem(position)) {
            is ExerciseListItem.ExerciseRow ->
                (holder as ExerciseVH).bind(
                    item.exercise,
                    onPress,
                    onQuickAdd,
                    isAdded,
                    showQuickAdd,
                    onToggleFavorite,
                    isFavorite,
                )
            ExerciseListItem.Skeleton -> Unit
        }
    }

    fun submitExercises(exercises: List<Exercise>) {
        submitList(exercises.map { ExerciseListItem.ExerciseRow(it) })
    }

    fun submitSkeletons(count: Int = SKELETON_COUNT) {
        submitList(List(count) { ExerciseListItem.Skeleton })
    }

    class ExerciseVH(private val binding: ItemExerciseBinding) : RecyclerView.ViewHolder(binding.root) {

        fun bind(
            exercise: Exercise,
            onPress: (Exercise) -> Unit,
            onQuickAdd: ((Exercise) -> Unit)?,
            isAdded: (Exercise) -> Boolean,
            showQuickAdd: Boolean,
            onToggleFavorite: ((Exercise) -> Unit)?,
            isFavorite: (Exercise) -> Boolean,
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

            binding.exerciseCardRoot.setOnClickListener { onPress(exercise) }

            val favoriteVisible = onToggleFavorite != null
            binding.favoriteButton.visibility = if (favoriteVisible) View.VISIBLE else View.GONE
            if (favoriteVisible) {
                val fav = isFavorite(exercise)
                binding.favoriteButton.setImageResource(
                    if (fav) R.drawable.ic_star_filled_24 else R.drawable.ic_star_24,
                )
                binding.favoriteButton.setOnClickListener { view ->
                    view.performHapticFeedback(android.view.HapticFeedbackConstants.CONTEXT_CLICK)
                    onToggleFavorite?.invoke(exercise)
                }
            }

            val added = isAdded(exercise)
            val quickAddVisible = showQuickAdd && onQuickAdd != null
            binding.quickAddButton.visibility = if (quickAddVisible) View.VISIBLE else View.GONE

            if (quickAddVisible) {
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
                }
                binding.quickAddButton.setOnClickListener { view ->
                    view.performHapticFeedback(android.view.HapticFeedbackConstants.CONFIRM)
                    onQuickAdd?.invoke(exercise)
                }
            } else {
                binding.quickAddButton.setOnClickListener(null)
            }
        }
    }

    class SkeletonVH(binding: ItemExerciseSkeletonBinding) : RecyclerView.ViewHolder(binding.root)

    private object Diff : DiffUtil.ItemCallback<ExerciseListItem>() {
        override fun areItemsTheSame(oldItem: ExerciseListItem, newItem: ExerciseListItem): Boolean =
            when {
                oldItem is ExerciseListItem.ExerciseRow && newItem is ExerciseListItem.ExerciseRow ->
                    oldItem.exercise.id == newItem.exercise.id &&
                        oldItem.exercise.storage == newItem.exercise.storage
                oldItem is ExerciseListItem.Skeleton && newItem is ExerciseListItem.Skeleton -> true
                else -> false
            }

        override fun areContentsTheSame(oldItem: ExerciseListItem, newItem: ExerciseListItem): Boolean =
            oldItem == newItem
    }

    companion object {
        private const val VIEW_EXERCISE = 0
        private const val VIEW_SKELETON = 1
        private const val SKELETON_ID_BASE = -1_000_000L
        const val SKELETON_COUNT = 8
    }
}
