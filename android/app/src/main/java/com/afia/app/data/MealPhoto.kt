package com.afia.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.roundToInt

/** تجهيز صورة الأكلة قبل ما تتبعت: تصغير لأقصى ضلع 1024 بكسل + JPEG بجودة ~82%. */
object MealPhoto {
    const val MAX_SIDE = 1024
    const val JPEG_QUALITY = 82
    const val READ_ERROR = "الصورة مش مقروءة. جرّب صورة تانية."

    /** بيقرأ صورة من رابط (كاميرا/معرض) ويحوّلها لـ data URL (JPEG base64). */
    fun uriToDataUrl(context: Context, uri: Uri): String {
        val bytes = try {
            context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
        } catch (e: Exception) {
            null
        } ?: throw ApiException(READ_ERROR)
        return bytesToDataUrl(bytes)
    }

    /** بيحوّل بايتات صورة لأي حجم لأصغر منها (1024 بكسل) وJPEG base64. */
    fun bytesToDataUrl(bytes: ByteArray): String {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw ApiException(READ_ERROR)

        var sample = 1
        val longest = maxOf(bounds.outWidth, bounds.outHeight)
        while (longest / (sample * 2) >= MAX_SIDE) sample *= 2
        val decoded = try {
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
        } catch (e: Exception) {
            null
        } ?: throw ApiException(READ_ERROR)

        val scale = minOf(1f, MAX_SIDE.toFloat() / maxOf(decoded.width, decoded.height))
        val finalBitmap = if (scale < 1f && decoded.width > 0 && decoded.height > 0) {
            Bitmap.createScaledBitmap(
                decoded,
                (decoded.width * scale).roundToInt().coerceAtLeast(1),
                (decoded.height * scale).roundToInt().coerceAtLeast(1),
                true
            )
        } else {
            decoded
        }
        val out = ByteArrayOutputStream()
        finalBitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
        if (finalBitmap !== decoded) finalBitmap.recycle()
        decoded.recycle()
        val base64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        return "data:image/jpeg;base64,$base64"
    }
}
