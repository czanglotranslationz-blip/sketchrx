package com.rehabsketch.app.network

import com.rehabsketch.app.BuildConfig
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import java.util.concurrent.TimeUnit

interface PhysioSketchApi {

    @POST("api/generate-exercise")
    suspend fun generateExercise(@Body body: GenerateExerciseRequestDto): Response<GenerateExerciseResponseDto>

    @POST("api/record-pdf-export")
    suspend fun recordPdfExport(@Body body: RecordPdfExportRequestDto): Response<okhttp3.ResponseBody>

    @GET("api/share/{token}")
    suspend fun getSharedProgram(@Path("token") token: String): Response<ShareEnvelopeDto>
}

object ApiModule {

    private val gsonClient: OkHttpClient by lazy {
        val log = HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BASIC }
        OkHttpClient.Builder()
            .addInterceptor(AppCheckInterceptor())
            .addInterceptor(log)
            .callTimeout(120, TimeUnit.SECONDS)
            .readTimeout(120, TimeUnit.SECONDS)
            .writeTimeout(120, TimeUnit.SECONDS)
            .build()
    }

    val api: PhysioSketchApi by lazy {
        Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(gsonClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(PhysioSketchApi::class.java)
    }
}
