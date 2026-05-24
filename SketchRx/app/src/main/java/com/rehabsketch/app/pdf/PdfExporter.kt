package com.rehabsketch.app.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.content.FileProvider
import com.google.firebase.Firebase
import com.google.firebase.storage.storage
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import com.rehabsketch.app.BuildConfig
import com.rehabsketch.app.data.UsageRepository
import com.rehabsketch.app.model.ClinicSettings
import com.rehabsketch.app.util.HandoutLabelValidator
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.ProgramExerciseItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.google.android.gms.tasks.Tasks
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.net.URLDecoder
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt

private val pdfHttp: OkHttpClient by lazy {
    OkHttpClient.Builder()
        .callTimeout(45, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()
}

private const val PW = 595
private const val PH = 842
/** PDF canvas uses PostScript points (72 per inch). */
private const val PDF_CANVAS_DENSITY = 72
/** Decode subsampling only when a source edge would risk OOM (never for layout sizing). */
private const val PDF_DECODE_MAX_EDGE_PX = 4096
private val PDF_CONTENT_WIDTH_PT = PW - 80f
private val PDF_GRID_COL_WIDTH_PT = (PDF_CONTENT_WIDTH_PT - 12f) / 2f
/** ~42 mm max image height in program grid (matches web sketch_notebook layout). */
private val PDF_GRID_IMAGE_MAX_HEIGHT_PT = 119f

/**
 * Lightweight exercise / program PDFs (clinic branding + disclaimer).
 * Mirrors the web MVP: text + optional fetched images via HTTP GET.
 */
object PdfExporter {

    suspend fun exercisePdfUri(
        context: Context,
        userId: String,
        clinic: ClinicSettings,
        exercise: Exercise,
        incrementUsage: Boolean = true,
    ): Uri = withContext(Dispatchers.IO) {
        val file = writeExercise(context, clinic, exercise)
        if (incrementUsage) {
            UsageRepository.incrementMonthlyPdfExportCount(userId)
        }
        uriFor(context, file)
    }

    suspend fun programPdfUri(
        context: Context,
        userId: String,
        clinic: ClinicSettings,
        program: ExerciseProgram,
        incrementUsage: Boolean = true,
    ): Uri = withContext(Dispatchers.IO) {
        val file = writeProgram(context, clinic, program)
        if (incrementUsage) {
            UsageRepository.incrementMonthlyPdfExportCount(userId)
        }
        uriFor(context, file)
    }

    private fun uriFor(context: Context, file: File): Uri =
        FileProvider.getUriForFile(context, "${BuildConfig.APPLICATION_ID}.fileprovider", file)

    private fun writeExercise(context: Context, clinic: ClinicSettings, exercise: Exercise): File {
        val w =
            PdfWriter(context, "${sanitize(exercise.name)}-exercise.pdf").apply {
                val titlePaint = paintTitle(clinic.brandColor)
                val bodyPaint = paintBody(Color.BLACK)

                clinic.clinicName.takeIf { it.isNotBlank() }?.let {
                    paragraph(it, paintTitle(clinic.brandColor))
                }
                clinic.clinicianName.takeIf { it.isNotBlank() }?.let {
                    paragraph(it, bodyPaint.copy(12f, Color.BLACK))
                }
                paragraph(exercise.name, titlePaint.copy(17f))
                paragraph("${exercise.bodyArea} · ${exercise.equipment}".trimEnd(), muted())
                paragraph(
                    "${exercise.sets} × ${exercise.reps}".trimEnd() +
                        exercise.frequency.takeIf { it.isNotBlank() }?.let { " · $it" }.orEmpty(),
                    bodyPaint,
                )

                exercise.imageUrl.takeIf { it.isNotBlank() }
                    ?.let { loadNativeBitmap(it) }
                    ?.let { bmp ->
                        bitmap(bmp)
                        bmp.recycle()
                    }

                paragraph(
                    exercise.instructions.joinToString("\n") { "• $it" }.ifBlank { "• —" },
                    bodyPaint,
                )
                exercise.keyPoints.orEmpty().takeIf { it.isNotEmpty() }?.let { pts ->
                    paragraph("Key points", paintTitle(clinic.brandColor))
                    paragraph(pts.joinToString("\n") { "• $it" }, bodyPaint)
                }
                clinic.pdfFooter?.takeIf { it.isNotBlank() }
                    ?.let { paragraph(it.trim(), muted().copyF(9f)) }
                paragraph(clinic.defaultDisclaimer.trim(), muted().copyF(9f))
                close()
            }
        return w.targetFile!!
    }

    private fun paintTitle(brand: String?) =
        Paint(Paint.ANTI_ALIAS_FLAG).also {
            it.textSize = 16f
            it.typeface = Typeface.DEFAULT_BOLD
            it.color =
                safeColor(brand) ?: Color.BLACK
        }

    private fun paintBody(color: Int) =
        Paint(Paint.ANTI_ALIAS_FLAG).also {
            it.textSize = 11f
            it.color = color
        }

    private fun muted() =
        Paint(Paint.ANTI_ALIAS_FLAG).also {
            it.textSize = 10f
            it.color = Color.DKGRAY
        }

    private fun Paint.copy(sizeSp: Float, colorNew: Int? = null) =
        Paint(Paint.ANTI_ALIAS_FLAG).also {
            it.textSize = sizeSp
            it.typeface = this.typeface
            it.color = colorNew ?: this.color
        }

    private fun Paint.copyF(sizeSp: Float) =
        Paint(Paint.ANTI_ALIAS_FLAG).also {
            it.textSize = sizeSp
            it.color = this.color
        }

    private fun safeColor(hex: String?): Int? =
        try {
            if (hex.isNullOrBlank()) return null
            val h = hex.trim().let { raw -> if (raw.startsWith("#")) raw else "#$raw" }
            Color.parseColor(h)
        } catch (_: Throwable) {
            null
        }

    private fun writeProgram(context: Context, clinic: ClinicSettings, program: ExerciseProgram): File {
        val w = PdfWriter(context, "${sanitize(program.title)}-program.pdf")
        val showWatermark = program.status != "approved" && program.status != "shared"
        val printLayout = program.pdfStyle == "print_a4"
        val items = program.items.sortedBy { it.order }
        with(w) {
            if (showWatermark) drawDraftWatermark()
            val title = paintTitle(clinic.brandColor)
            val body = paintBody(Color.BLACK)
            paragraph(program.title, title)
            val labelV = HandoutLabelValidator.validate(program.patientLabel.orEmpty())
            if (labelV.ok && labelV.normalized.isNotBlank()) {
                paragraph(labelV.normalized, body.copy(12f, Color.BLACK))
            }
            if (printLayout) {
                items.forEachIndexed { i, item ->
                    if (i > 0) startNewPage()
                    if (showWatermark) drawDraftWatermark()
                    writeProgramItemFull(this, item, title, body, i + 1)
                }
            } else {
                writeProgramGrid(this, items, showWatermark)
            }
            if (program.shareEnabled && !program.shareToken.isNullOrBlank()) {
                val url = "https://${BuildConfig.SHARE_HOST}/share/${program.shareToken}"
                drawQr(url)
            }
            clinic.pdfFooter?.takeIf { it.isNotBlank() }
                ?.let { paragraph(it.trim(), muted().copyF(9f)) }
            paragraph(clinic.defaultDisclaimer.trim(), muted().copyF(9f))
            close()
        }
        return w.targetFile!!
    }

    private fun writeProgramItemFull(
        w: PdfWriter,
        item: ProgramExerciseItem,
        title: Paint,
        body: Paint,
        index: Int,
    ) {
        w.paragraph("$index. ${item.name}", title.copy(14f))
        w.paragraph("${item.bodyArea} · ${item.equipment}", muted())
        item.imageUrl.takeIf { it.isNotBlank() }
            ?.let { loadNativeBitmap(it) }
            ?.let { bmp ->
                w.bitmap(bmp)
                bmp.recycle()
            }
        w.paragraph(
            item.instructions.joinToString("\n") { "• $it" }.ifBlank { "• —" },
            body,
        )
    }

    private fun writeProgramGrid(
        w: PdfWriter,
        items: List<ProgramExerciseItem>,
        showWatermark: Boolean,
    ) {
        val bitmapCache = mutableMapOf<String, Bitmap?>()
        val loadBitmap: (String) -> Bitmap? = { url ->
            bitmapCache.getOrPut(url) { loadNativeBitmap(url) }
        }
        try {
            for (pair in items.chunked(2)) {
                if (showWatermark) w.drawDraftWatermark()
                w.drawProgramRow(pair, loadBitmap)
            }
        } finally {
            bitmapCache.values.forEach { it?.recycle() }
        }
    }

    /** Destination width/height in PDF points (fits inside max box, preserves aspect). */
    fun bitmapDestSizePt(
        srcWidthPx: Int,
        srcHeightPx: Int,
        maxWidthPt: Float,
        maxHeightPt: Float,
    ): Pair<Float, Float> {
        if (srcWidthPx <= 0 || srcHeightPx <= 0) return 0f to 0f
        val aspect = srcWidthPx.toFloat() / srcHeightPx
        var w = maxWidthPt
        var h = w / aspect
        if (h > maxHeightPt) {
            h = maxHeightPt
            w = h * aspect
        }
        return w to h
    }

    private fun loadNativeBitmap(url: String): Bitmap? =
        try {
            val bytes = loadImageBytes(url) ?: return null
            val bounds =
                BitmapFactory.Options().apply {
                    inJustDecodeBounds = true
                }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            val srcW = bounds.outWidth
            val srcH = bounds.outHeight
            if (srcW <= 0 || srcH <= 0) return null

            val decodeOpts =
                BitmapFactory.Options().apply {
                    inSampleSize = decodeSampleSizeForMaxEdge(srcW, srcH, PDF_DECODE_MAX_EDGE_PX)
                    inPreferredConfig = Bitmap.Config.ARGB_8888
                    inScaled = false
                }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts)
        } catch (_: Exception) {
            null
        }

    private fun loadImageBytes(url: String): ByteArray? {
        parseFirebaseStorageObjectPath(url)?.let { path ->
            try {
                return Tasks.await(
                    Firebase.storage.reference.child(path).getBytes(20L * 1024 * 1024),
                )
            } catch (_: Exception) {
                // fall through to HTTP
            }
        }
        return try {
            pdfHttp.newCall(Request.Builder().url(url).build()).execute().use { rsp ->
                rsp.body?.bytes()
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun parseFirebaseStorageObjectPath(url: String): String? =
        try {
            val parsed = java.net.URI(url)
            if (!parsed.host.orEmpty().contains("firebasestorage.googleapis.com")) return null
            val match = Regex("/o/(.+)$").find(parsed.path.orEmpty()) ?: return null
            URLDecoder.decode(match.groupValues[1], Charsets.UTF_8.name())
        } catch (_: Exception) {
            null
        }

    /** Subsample only when an edge exceeds [maxEdgePx] (OOM guard), never for layout. */
    private fun decodeSampleSizeForMaxEdge(
        srcW: Int,
        srcH: Int,
        maxEdgePx: Int,
    ): Int {
        var sample = 1
        while (maxOf(srcW / sample, srcH / sample) > maxEdgePx) {
            sample *= 2
            if (sample >= 32) break
        }
        return sample
    }

    /**
     * Place bitmap at layout width in points without re-rasterizing pixels.
     * Sets bitmap density so intrinsic size matches [destWidthPt] on a 72 dpi PDF canvas.
     */
    internal fun drawBitmapAtLayoutWidth(
        canvas: Canvas,
        bitmap: Bitmap,
        x: Float,
        y: Float,
        destWidthPt: Float,
        paint: Paint,
    ) {
        if (destWidthPt <= 0f) return
        val savedDensity = bitmap.density
        val savedFilter = paint.isFilterBitmap
        paint.isFilterBitmap = false
        bitmap.density = (bitmap.width.toFloat() * PDF_CANVAS_DENSITY / destWidthPt).roundToInt()
            .coerceAtLeast(1)
        canvas.setDensity(PDF_CANVAS_DENSITY)
        canvas.drawBitmap(bitmap, x, y, paint)
        bitmap.density = savedDensity
        paint.isFilterBitmap = savedFilter
    }

    private fun sanitize(s: String): String = s.replace(Regex("[^a-zA-Z0-9._-]+"), "_").take(48).trim('_')
}

private class PdfWriter(private val context: Context, private val fileName: String) {

    private val doc = PdfDocument()
    private var pageIndex = 1
    private lateinit var page: PdfDocument.Page
    private lateinit var canvas: Canvas
    private var y = 40f
    private val left = 40f
    private val right = PW - 40f
    private val bottom = PH - 48f

    lateinit var targetFile: File

    init {
        startPage()
    }

    private fun startPage() {
        if (::page.isInitialized) doc.finishPage(page)
        page = doc.startPage(PdfDocument.PageInfo.Builder(PW, PH, pageIndex++).create())
        canvas = page.canvas
        canvas.setDensity(PDF_CANVAS_DENSITY)
        y = 48f
    }

    fun startNewPage() {
        startPage()
    }

    private fun ensureSpace(h: Float) {
        if (y + h > bottom) startPage()
    }

    fun paragraph(text: String, paint: Paint) {
        text.split("\n").forEach { raw ->
            if (raw.isBlank()) {
                ensureSpace(paint.textSize + 6f)
                y += paint.textSize + 6f
                return@forEach
            }
            val words = raw.split(Regex("\\s+"))
            var line = StringBuilder()
            fun flush() {
                if (line.isEmpty()) return
                ensureSpace(paint.textSize + 8f)
                canvas.drawText(line.toString(), left, y + paint.textSize, paint)
                y += paint.textSize + 6f
                line = StringBuilder()
            }
            for (w in words) {
                val trial = if (line.isEmpty()) w else "${line} $w"
                if (paint.measureText(trial) <= right - left) {
                    line.clear()
                    line.append(trial)
                } else {
                    flush()
                    line.append(w)
                }
            }
            flush()
        }
    }

    fun bitmap(bm: Bitmap) {
        val (destW, destH) =
            PdfExporter.bitmapDestSizePt(
                bm.width,
                bm.height,
                right - left,
                320f,
            )
        ensureSpace(destH + 16f)
        val ix = left + (right - left - destW) / 2f
        PdfExporter.drawBitmapAtLayoutWidth(canvas, bm, ix, y + 8f, destW, bitmapPaint)
        y += destH + 16f
    }

    private val colGutter = 12f
    private val colW get() = (right - left - colGutter) / 2f

    private val bitmapPaint = Paint()

    fun drawProgramRow(
        pair: List<ProgramExerciseItem>,
        loadBitmap: (String) -> Bitmap?,
    ) {
        val leftItem = pair.getOrNull(0)
        val rightItem = pair.getOrNull(1)
        val leftH = leftItem?.let { measureProgramCard(it, loadBitmap) } ?: 0f
        val rightH = rightItem?.let { measureProgramCard(it, loadBitmap) } ?: 0f
        val rowH = maxOf(leftH, rightH) + 10f
        ensureSpace(rowH)
        val rowTop = y
        leftItem?.let { drawProgramCard(it, left, rowTop, loadBitmap) }
        rightItem?.let { drawProgramCard(it, left + colW + colGutter, rowTop, loadBitmap) }
        y = rowTop + rowH
    }

    private fun measureProgramCard(
        item: ProgramExerciseItem,
        loadBitmap: (String) -> Bitmap?,
    ): Float {
        var h = 14f + 12f // title + meta
        item.imageUrl.takeIf { it.isNotBlank() }?.let { url ->
            loadBitmap(url)?.let { bmp ->
                val (_, destH) =
                    PdfExporter.bitmapDestSizePt(
                        bmp.width,
                        bmp.height,
                        colW,
                        PDF_GRID_IMAGE_MAX_HEIGHT_PT,
                    )
                h += destH + 8f
            }
        }
        val rx =
            listOfNotNull(
                item.sets?.takeIf { it.isNotBlank() }?.let { s ->
                    val r = item.reps?.takeIf { it.isNotBlank() } ?: "—"
                    "${s}×$r"
                },
                item.frequency?.takeIf { it.isNotBlank() },
            ).joinToString(" · ")
        if (rx.isNotBlank()) h += 12f
        val lines = item.instructions.take(2).map { truncateGridLine(it) }
        h += lines.size * 11f
        return h + 4f
    }

    private fun drawProgramCard(
        item: ProgramExerciseItem,
        x: Float,
        top: Float,
        loadBitmap: (String) -> Bitmap?,
    ) {
        val titlePaint =
            Paint(Paint.ANTI_ALIAS_FLAG).also {
                it.textSize = 11f
                it.typeface = Typeface.DEFAULT_BOLD
                it.color = Color.BLACK
            }
        val metaPaint =
            Paint(Paint.ANTI_ALIAS_FLAG).also {
                it.textSize = 8f
                it.color = Color.DKGRAY
            }
        val rxPaint =
            Paint(Paint.ANTI_ALIAS_FLAG).also {
                it.textSize = 8f
                it.typeface = Typeface.DEFAULT_BOLD
                it.color = Color.BLACK
            }
        val bodyPaint =
            Paint(Paint.ANTI_ALIAS_FLAG).also {
                it.textSize = 8f
                it.color = Color.BLACK
            }
        var cy = top
        cy = drawWrappedText(item.name, x, cy, colW, titlePaint, 2) + 2f
        val meta = "${item.bodyArea}${if (item.equipment != "None") " · ${item.equipment}" else ""}"
        cy = drawWrappedText(meta, x, cy, colW, metaPaint, 1) + 4f
        item.imageUrl.takeIf { it.isNotBlank() }?.let { url ->
            loadBitmap(url)?.let { bmp ->
                val (destW, destH) =
                    PdfExporter.bitmapDestSizePt(
                        bmp.width,
                        bmp.height,
                        colW,
                        PDF_GRID_IMAGE_MAX_HEIGHT_PT,
                    )
                val ix = x + (colW - destW) / 2f
                PdfExporter.drawBitmapAtLayoutWidth(
                    canvas,
                    bmp,
                    ix,
                    cy + 4f,
                    destW,
                    bitmapPaint,
                )
                cy += destH + 10f
            }
        }
        val rx =
            listOfNotNull(
                item.sets?.takeIf { it.isNotBlank() }?.let { s ->
                    val r = item.reps?.takeIf { it.isNotBlank() } ?: "—"
                    "${s}×$r"
                },
                item.frequency?.takeIf { it.isNotBlank() },
            ).joinToString(" · ")
        if (rx.isNotBlank()) {
            cy = drawWrappedText(rx, x, cy, colW, rxPaint, 2) + 2f
        }
        for (line in item.instructions.take(2).map { truncateGridLine(it) }) {
            cy = drawWrappedText("• $line", x, cy, colW, bodyPaint, 2) + 1f
        }
        val linePaint = Paint().also { it.color = Color.LTGRAY; it.strokeWidth = 0.5f }
        canvas.drawLine(x, cy + 2f, x + colW, cy + 2f, linePaint)
    }

    private fun drawWrappedText(
        text: String,
        x: Float,
        top: Float,
        maxW: Float,
        paint: Paint,
        maxLines: Int,
    ): Float {
        val widthPx = maxW.roundToInt().coerceAtLeast(1)
        val textPaint = TextPaint(paint)
        val layout =
            StaticLayout.Builder.obtain(text, 0, text.length, textPaint, widthPx)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setLineSpacing(0f, 1f)
                .setIncludePad(false)
                .setMaxLines(maxLines)
                .setEllipsize(TextUtils.TruncateAt.END)
                .build()
        canvas.save()
        canvas.translate(x, top)
        layout.draw(canvas)
        canvas.restore()
        return top + layout.height
    }

    private fun truncateGridLine(line: String): String {
        val t = line.trim()
        return if (t.length <= 52) t else "${t.take(51)}…"
    }

    fun drawDraftWatermark() {
        val paint =
            Paint(Paint.ANTI_ALIAS_FLAG).also {
                it.textSize = 28f
                it.color = Color.argb(40, 160, 160, 160)
                it.typeface = Typeface.DEFAULT_BOLD
            }
        canvas.save()
        canvas.rotate(-35f, PW / 2f, PH / 2f)
        canvas.drawText("DRAFT — For clinician review only", PW / 2f - 200f, PH / 2f, paint)
        canvas.restore()
    }

    fun drawQr(url: String) {
        try {
            val matrix = QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 200, 200)
            val size = matrix.width
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            for (x in 0 until size) {
                for (y in 0 until size) {
                    bmp.setPixel(x, y, if (matrix[x, y]) Color.BLACK else Color.WHITE)
                }
            }
            val qrSizePt = 120f
            val rasterPx = qrSizePt.roundToInt().coerceAtLeast(1)
            val scaled = Bitmap.createScaledBitmap(bmp, rasterPx, rasterPx, false)
            ensureSpace(qrSizePt + 24f)
            val dest =
                RectF(
                    right - qrSizePt,
                    bottom - qrSizePt - 8f,
                    right,
                    bottom - 8f,
                )
            canvas.drawBitmap(scaled, null, dest, null)
            bmp.recycle()
            if (scaled !== bmp) scaled.recycle()
        } catch (_: Exception) {
        }
    }

    fun close() {
        doc.finishPage(page)
        val dir = File(context.cacheDir, "exports").also { it.mkdirs() }
        val file = File(dir, fileName.replace(Regex("[/\\\\:]"), "_"))
        FileOutputStream(file).use { out -> doc.writeTo(out) }
        doc.close()
        targetFile = file
    }
}
