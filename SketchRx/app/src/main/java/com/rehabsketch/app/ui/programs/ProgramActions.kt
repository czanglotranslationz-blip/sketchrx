package com.rehabsketch.app.ui.programs

import android.content.Context
import android.content.Intent
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.pdf.PdfExporter

object ProgramActions {

    suspend fun exportProgramPdf(context: Context, userId: String, program: ExerciseProgram) {
        val clinic = ClinicRepository.getClinicSettings(userId)
        val uri = PdfExporter.programPdfUri(context, userId, clinic, program)
        DashboardRepository.logActivity(userId, "program_exported", program.title)
        context.startActivity(
            Intent.createChooser(
                Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    putExtra(Intent.EXTRA_SUBJECT, program.title)
                },
                context.getString(R.string.export_program_pdf),
            ),
        )
    }

    suspend fun shareProgram(userId: String, program: ExerciseProgram) {
        if (program.shareEnabled && !program.shareToken.isNullOrBlank()) return
        val clinic = ClinicRepository.getClinicSettings(userId)
        val expiresAt = com.rehabsketch.app.util.ShareExpiryUtil.computeExpiresAt(clinic)
        ProgramRepository.createProgramShare(
            userId,
            program.id,
            ProgramRepository.generateShareToken(),
            expiresAt,
            program.title,
        )
    }
}
