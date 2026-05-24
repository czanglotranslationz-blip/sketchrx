package com.rehabsketch.app.pdf

import android.content.Context
import android.content.Intent
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.google.firebase.auth.FirebaseAuth
import com.rehabsketch.app.R
import com.rehabsketch.app.data.ClinicRepository
import com.rehabsketch.app.data.DashboardRepository
import com.rehabsketch.app.model.Exercise
import kotlinx.coroutines.launch

object ExercisePdfShare {

    fun share(fragment: Fragment, exercise: Exercise) {
        fragment.lifecycleScope.launch {
            val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return@launch
            val context = fragment.requireContext()
            val clinic = ClinicRepository.getClinicSettings(uid)
            val uri = PdfExporter.exercisePdfUri(context, uid, clinic, exercise)
            DashboardRepository.logActivity(uid, "exercise_exported", exercise.name)
            val send =
                Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
            context.startActivity(Intent.createChooser(send, context.getString(R.string.export_pdf)))
        }
    }
}
