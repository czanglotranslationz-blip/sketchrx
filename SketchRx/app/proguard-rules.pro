# Firebase / Android defaults — expand when you enable R8 minification.

# Retrofit / OkHttp / Gson (when minify enabled)
-dontwarn okhttp3.**
-dontwarn retrofit2.Platform
-dontwarn retrofit2.**

-keepattributes Signature
-keepattributes *Annotation*

-keep class com.google.gson.** { *; }

