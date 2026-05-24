package com.rehabsketch.app.data

import com.google.firebase.storage.FirebaseStorage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.UUID

object StorageRepository {

    private val storage get() = FirebaseStorage.getInstance()

    /** Shared exercise PNG: `exercises/{exerciseId}.png` (matches web upload path). */
    suspend fun uploadExercisePng(userId: String, exerciseId: String, pngBytes: ByteArray): String =
        withContext(Dispatchers.IO) {
            val ref = storage.reference.child("exercises/$exerciseId.png")
            ref.putBytes(pngBytes, com.google.firebase.storage.StorageMetadata.Builder()
                .setContentType("image/png")
                .build()).await()
            ref.downloadUrl.await().toString()
        }

    suspend fun uploadClinicLogo(userId: String, bytes: ByteArray, contentType: String): String =
        withContext(Dispatchers.IO) {
            val ext = when {
                contentType.contains("jpeg") || contentType.contains("jpg") -> "jpg"
                contentType.contains("png") -> "png"
                contentType.contains("webp") -> "webp"
                else -> "bin"
            }
            val filename = "${UUID.randomUUID()}.$ext"
            val path = "clinics/$userId/logo/$filename"
            val ref = storage.reference.child(path)
            ref.putBytes(bytes, com.google.firebase.storage.StorageMetadata.Builder().setContentType(contentType).build())
                .await()
            ref.downloadUrl.await().toString()
        }
}
