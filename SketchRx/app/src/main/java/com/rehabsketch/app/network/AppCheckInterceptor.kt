package com.rehabsketch.app.network

import com.google.firebase.appcheck.FirebaseAppCheck
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await
import okhttp3.Interceptor
import okhttp3.Response

/** Attaches Firebase App Check token to protected MoveSketch API routes. */
class AppCheckInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val token =
            runBlocking {
                runCatching {
                    FirebaseAppCheck.getInstance().getAppCheckToken(false).await().token
                }.getOrNull()
            }
        val next =
            if (!token.isNullOrBlank()) {
                request.newBuilder().addHeader("X-Firebase-AppCheck", token).build()
            } else {
                request
            }
        return chain.proceed(next)
    }
}
