package com.rehabsketch.app.ui.programs

import android.view.LayoutInflater
import android.view.ViewGroup
import android.widget.PopupMenu
import androidx.recyclerview.widget.RecyclerView
import com.rehabsketch.app.R
import com.rehabsketch.app.databinding.ItemProgramRowBinding
import com.rehabsketch.app.model.ExerciseProgram

class ProgramSummaryAdapter(
    private val onOpen: (ExerciseProgram) -> Unit,
    private val onRename: (ExerciseProgram) -> Unit,
    private val onDelete: (ExerciseProgram) -> Unit,
) : RecyclerView.Adapter<ProgramSummaryAdapter.Vh>() {

    private val items = mutableListOf<ExerciseProgram>()

    fun submit(list: List<ExerciseProgram>) {
        items.clear()
        items.addAll(list)
        notifyDataSetChanged()
    }

    fun getProgramAt(position: Int): ExerciseProgram? = items.getOrNull(position)

    class Vh(private val binding: ItemProgramRowBinding) : RecyclerView.ViewHolder(binding.root) {

        fun bind(
            p: ExerciseProgram,
            open: (ExerciseProgram) -> Unit,
            rename: (ExerciseProgram) -> Unit,
            delete: (ExerciseProgram) -> Unit,
        ) {
            binding.titleText.text = p.title.ifBlank { "Untitled program" }
            val count = p.items.size
            val status = p.status.ifBlank { "draft" }.replaceFirstChar { it.uppercase() }
            binding.subtitleText.text = binding.root.context.getString(R.string.exercise_count_pattern, count, status)

            binding.root.setOnClickListener { open(p) }

            binding.editButton.setOnClickListener { anchor ->
                val popup = PopupMenu(anchor.context, anchor)
                popup.menuInflater.inflate(R.menu.menu_program_row, popup.menu)
                popup.setOnMenuItemClickListener { mi ->
                    when (mi.itemId) {
                        R.id.action_rename_program -> rename(p)
                        R.id.action_delete_program -> delete(p)
                        else -> {}
                    }
                    true
                }
                popup.show()
            }
        }
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Vh =
        Vh(ItemProgramRowBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(holder: Vh, position: Int) {
        holder.bind(items[position], onOpen, onRename, onDelete)
    }
}
