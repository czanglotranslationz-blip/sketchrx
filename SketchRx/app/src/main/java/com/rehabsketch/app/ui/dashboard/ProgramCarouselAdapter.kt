package com.rehabsketch.app.ui.dashboard

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.ItemProgramCarouselBinding
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.util.RelativeTime
import java.util.Locale

class ProgramCarouselAdapter(
    private val onOpen: (ExerciseProgram) -> Unit,
    private val onLongPress: (ExerciseProgram) -> Unit,
) : ListAdapter<ExerciseProgram, ProgramCarouselAdapter.Vh>(Diff) {

    class Vh(private val binding: ItemProgramCarouselBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(
            program: ExerciseProgram,
            onOpen: (ExerciseProgram) -> Unit,
            onLongPress: (ExerciseProgram) -> Unit,
        ) {
            val ctx = binding.root.context
            binding.programTitle.text =
                program.title.ifBlank { ctx.getString(R.string.program_builder) }
            binding.programUpdated.text = ctx.getString(R.string.program_updated, RelativeTime.format(program.updatedAt))
            binding.programExerciseCount.text =
                ctx.getString(R.string.program_exercise_count, program.items.size)
            binding.statusChip.text = statusLabel(ctx, program.status)

            binding.programCardRoot.setOnClickListener {
                it.performHapticFeedback(android.view.HapticFeedbackConstants.CONTEXT_CLICK)
                onOpen(program)
            }
            binding.programCardRoot.setOnLongClickListener {
                it.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS)
                onLongPress(program)
                true
            }
        }

        private fun statusLabel(ctx: android.content.Context, status: String): String {
            val normalized = status.lowercase(Locale.getDefault())
            return when {
                normalized == "shared" || normalized.contains("sent") ->
                    ctx.getString(R.string.program_status_sent)
                normalized == "approved" || normalized.contains("review") ->
                    ctx.getString(R.string.program_status_reviewed)
                else -> ctx.getString(R.string.program_status_draft)
            }
        }

    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Vh =
        Vh(ItemProgramCarouselBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Vh, position: Int) {
        holder.bind(getItem(position), onOpen, onLongPress)
    }

    private object Diff : DiffUtil.ItemCallback<ExerciseProgram>() {
        override fun areItemsTheSame(oldItem: ExerciseProgram, newItem: ExerciseProgram): Boolean =
            oldItem.id == newItem.id

        override fun areContentsTheSame(oldItem: ExerciseProgram, newItem: ExerciseProgram): Boolean =
            oldItem == newItem
    }
}
