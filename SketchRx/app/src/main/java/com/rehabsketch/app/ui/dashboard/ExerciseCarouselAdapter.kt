package com.rehabsketch.app.ui.dashboard

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.ItemExerciseCarouselBinding
import com.rehabsketch.app.model.Exercise

class ExerciseCarouselAdapter(
    private val onOpen: (Exercise) -> Unit,
) : ListAdapter<Exercise, ExerciseCarouselAdapter.Vh>(Diff) {

    class Vh(private val binding: ItemExerciseCarouselBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(exercise: Exercise, onOpen: (Exercise) -> Unit) {
            binding.exerciseName.text = exercise.name
            binding.exerciseTag.text = exercise.displaySubtitle

            if (exercise.imageUrl.isNotBlank()) {
                binding.exerciseThumb.load(exercise.imageUrl) {
                    crossfade(true)
                    placeholder(R.drawable.ic_exercise_placeholder)
                    error(R.drawable.ic_exercise_placeholder)
                }
            } else {
                binding.exerciseThumb.setImageResource(R.drawable.ic_exercise_placeholder)
            }

            binding.exerciseCarouselRoot.setOnClickListener {
                it.performHapticFeedback(android.view.HapticFeedbackConstants.CONTEXT_CLICK)
                onOpen(exercise)
            }
        }
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Vh =
        Vh(ItemExerciseCarouselBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Vh, position: Int) {
        holder.bind(getItem(position), onOpen)
    }

    private object Diff : DiffUtil.ItemCallback<Exercise>() {
        override fun areItemsTheSame(oldItem: Exercise, newItem: Exercise): Boolean =
            oldItem.id == newItem.id && oldItem.storage == newItem.storage

        override fun areContentsTheSame(oldItem: Exercise, newItem: Exercise): Boolean =
            oldItem == newItem
    }
}
