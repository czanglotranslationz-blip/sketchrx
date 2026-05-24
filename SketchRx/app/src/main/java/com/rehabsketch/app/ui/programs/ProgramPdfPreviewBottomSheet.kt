package com.rehabsketch.app.ui.programs

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.view.isVisible
import androidx.lifecycle.lifecycleScope
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.databinding.BottomSheetPdfPreviewBinding
import com.rehabsketch.app.pdf.PdfExporter
import com.rehabsketch.app.ui.sheets.AppBottomSheetFragment
import com.rehabsketch.app.util.confirmHaptic
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class ProgramPdfPreviewBottomSheet : AppBottomSheetFragment() {

    override val sheetTitleRes: Int = R.string.pdf_preview_title

    private var binding: BottomSheetPdfPreviewBinding? = null
    private var pdfUri: Uri? = null

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
        BottomSheetPdfPreviewBinding.inflate(inflater, container, false).also { binding = it }.root

    override fun onDestroyView() {
        super.onDestroyView()
        binding = null
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val b = binding ?: return
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        val programId = requireArguments().getString(ARG_PROGRAM_ID).orEmpty()

        b.openFullPdfButton.setOnClickListener {
            val uri = pdfUri ?: return@setOnClickListener
            startActivity(
                Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/pdf")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                },
            )
        }

        b.exportPdfButton.setOnClickListener {
            val uri = pdfUri ?: return@setOnClickListener
            it.confirmHaptic()
            startActivity(
                Intent.createChooser(
                    Intent(Intent.ACTION_SEND).apply {
                        type = "application/pdf"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    },
                    getString(R.string.export_program_pdf),
                ),
            )
        }

        lifecycleScope.launch {
            try {
                val program = ProgramRepository.getProgram(uid, programId) ?: return@launch
                val clinic = ClinicRepository.getClinicSettings(uid)
                val uri =
                    withContext(Dispatchers.IO) {
                        PdfExporter.programPdfUri(
                            requireContext(),
                            uid,
                            clinic,
                            program,
                            incrementUsage = false,
                        )
                    }
                pdfUri = uri
                DashboardRepository.logActivity(uid, "program_exported", program.title)

                val previewBitmap =
                    withContext(Dispatchers.IO) {
                        renderFirstPage(requireContext(), uri)
                    }

                b.previewProgress.isVisible = false
                b.previewStatus.isVisible = false
                if (previewBitmap != null) {
                    b.previewImage.setImageBitmap(previewBitmap)
                    b.previewImage.isVisible = true
                    b.openFullPdfButton.isVisible = true
                    b.exportPdfButton.isVisible = true
                    b.root.confirmHaptic()
                } else {
                    b.previewStatus.isVisible = true
                    b.previewStatus.text = getString(R.string.pdf_preview_render_failed)
                }
            } catch (e: Exception) {
                b.previewProgress.isVisible = false
                b.previewStatus.isVisible = true
                b.previewStatus.text = friendlyPreviewError(e)
            }
        }
    }

    private fun renderFirstPage(context: android.content.Context, uri: Uri): Bitmap? {
        val pfd =
            context.contentResolver.openFileDescriptor(uri, "r") ?: return null
        return pfd.use { fd ->
            PdfRenderer(fd).use { renderer ->
                if (renderer.pageCount == 0) return@use null
                renderer.openPage(0).use { page ->
                    val scale = 2
                    val width = page.width * scale
                    val height = page.height * scale
                    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                    val matrix = Matrix().apply { setScale(scale.toFloat(), scale.toFloat()) }
                    page.render(
                        bitmap,
                        null,
                        matrix,
                        PdfRenderer.Page.RENDER_MODE_FOR_PRINT,
                    )
                    bitmap
                }
            }
        }
    }

    private fun friendlyPreviewError(e: Exception): String {
        val raw = e.localizedMessage?.trim().orEmpty()
        if (raw.contains("<html", ignoreCase = true) || raw.length > 240) {
            return getString(R.string.pdf_preview_failed)
        }
        return raw.ifBlank { getString(R.string.pdf_preview_failed) }
    }

    companion object {
        const val TAG = "ProgramPdfPreviewBottomSheet"
        private const val ARG_PROGRAM_ID = "program_id"

        fun show(fm: androidx.fragment.app.FragmentManager, programId: String) {
            if (fm.findFragmentByTag(TAG) != null) return
            ProgramPdfPreviewBottomSheet()
                .apply { arguments = Bundle().apply { putString(ARG_PROGRAM_ID, programId) } }
                .show(fm, TAG)
        }
    }
}
