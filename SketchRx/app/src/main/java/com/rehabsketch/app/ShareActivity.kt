package com.rehabsketch.app

import android.net.Uri
import android.os.Bundle
import android.view.View
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import coil.load
import com.rehabsketch.app.databinding.ActivityShareBinding
import com.rehabsketch.app.databinding.ItemShareProgramRowBinding
import com.rehabsketch.app.network.ApiModule
import com.rehabsketch.app.network.ShareItemDto
import kotlinx.coroutines.launch

class ShareActivity : AppCompatActivity() {

    private lateinit var binding: ActivityShareBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityShareBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.toolbar.setNavigationOnClickListener { finish() }

        val uri = intent.data
        val token = normalizedShareToken(uri)
        if (token.isNullOrBlank()) {
            binding.progress.visibility = View.GONE
            binding.errorText.visibility = View.VISIBLE
            binding.errorText.text = getString(R.string.shared_program_error)
            return
        }

        lifecycleScope.launch {
            binding.progress.visibility = View.VISIBLE
            binding.errorText.visibility = View.GONE
            try {
                val response = ApiModule.api.getSharedProgram(token)
                if (!response.isSuccessful) {
                    showError(response.message())
                    return@launch
                }
                val env = response.body()
                val err = env?.error
                if (!err.isNullOrBlank()) {
                    showError(err)
                    return@launch
                }

                val program = env?.program
                if (program == null) {
                    showError(getString(R.string.shared_program_error))
                    return@launch
                }

                val clinicBanner = buildString {
                    env.clinicName?.takeIf { it.isNotBlank() }?.let { append(it) }
                    if (!env.clinicianName.isNullOrBlank()) {
                        if (isNotEmpty()) append(" · ")
                        append(env.clinicianName)
                    }
                }
                if (clinicBanner.isNotBlank()) {
                    binding.clinicBanner.text = clinicBanner
                    binding.clinicBanner.visibility = View.VISIBLE
                }

                binding.programTitleText.text =
                    program.title.orEmpty().ifBlank { getString(R.string.share_activity_title) }
                binding.programTitleText.visibility = View.VISIBLE

                program.patientLabel?.takeIf { it.isNotBlank() }?.let {
                    binding.programPatientText.text = "For: $it"
                    binding.programPatientText.visibility = View.VISIBLE
                }

                val items = program.items.orEmpty().sortedBy { it.order ?: 0 }
                binding.shareItemList.layoutManager = LinearLayoutManager(this@ShareActivity)
                binding.shareItemList.adapter = ShareRowsAdapter(items)
            } catch (e: Exception) {
                showError(e.localizedMessage ?: getString(R.string.shared_program_error))
            } finally {
                binding.progress.visibility = View.GONE
            }
        }
    }

    private fun showError(msg: String?) {
        binding.errorText.visibility = View.VISIBLE
        binding.errorText.text = msg.takeUnless { it.isNullOrBlank() } ?: getString(R.string.shared_program_error)
    }

    companion object {
        fun normalizedShareToken(uri: Uri?): String? =
            uri?.let { u ->
                when {
                    u.scheme == "https" || u.scheme == "http" -> {
                        val segs = u.pathSegments
                        val i = segs.indexOf("share")
                        if (i >= 0 && i + 1 < segs.size) segs[i + 1]
                        else u.lastPathSegment
                    }

                    u.scheme.equals("sketchrx", ignoreCase = true) &&
                        u.host.equals("share", ignoreCase = true) -> u.lastPathSegment

                    else -> u.lastPathSegment
                }
            }
    }
}

private class ShareRowsAdapter(private val rows: List<ShareItemDto>) :
    androidx.recyclerview.widget.RecyclerView.Adapter<ShareRowsAdapter.Vh>() {

    class Vh(val binding: ItemShareProgramRowBinding) :
        androidx.recyclerview.widget.RecyclerView.ViewHolder(binding.root)

    override fun getItemCount(): Int = rows.size

    override fun onCreateViewHolder(parent: android.view.ViewGroup, viewType: Int): Vh =
        Vh(ItemShareProgramRowBinding.inflate(android.view.LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Vh, position: Int) {
        val item = rows[position]
        holder.binding.itemTitle.text = item.name ?: "—"
        holder.binding.itemMeta.text = listOfNotNull(item.bodyArea, item.equipment).filter { it.isNotBlank() }
            .joinToString(" · ")
        holder.binding.itemInstructions.text = item.instructions?.joinToString("\n").orEmpty().take(900)
        val url = item.imageUrl ?: ""
        if (url.isNotBlank()) {
            holder.binding.itemImage.load(url) {
                error(R.mipmap.ic_launcher)
            }
        } else {
            holder.binding.itemImage.setImageResource(R.mipmap.ic_launcher)
        }
    }
}
