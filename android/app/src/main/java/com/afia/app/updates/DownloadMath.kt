package com.afia.app.updates

/**
 * حسابات التنزيل القابل للاستكمال. كود JVM عادي من غير أندرويد عشان يتختبر.
 */
object DownloadMath {
    /** عدد محاولات التنزيل قبل ما نقول للمستخدم إنه وقف. */
    const val MAX_ATTEMPTS = 4

    /** هيدر Range للاستكمال من المكان اللي وقف عنده. null يعني ابدأ من الأول. */
    fun rangeHeader(existingBytes: Long): String? =
        if (existingBytes > 0L) "bytes=$existingBytes-" else null

    /** أول بايت في Content-Range زي «bytes 1000-1999/2000» → 1000. */
    fun parseContentRangeStart(header: String?): Long? {
        val match = CONTENT_RANGE.find(header ?: return null) ?: return null
        return match.groupValues[1].toLongOrNull()
    }

    /** الحجم الكلي في Content-Range. null لو مش معروف («*»). */
    fun parseContentRangeTotal(header: String?): Long? {
        val match = CONTENT_RANGE.find(header ?: return null) ?: return null
        val raw = match.groupValues[2]
        if (raw == "*") return null
        return raw.toLongOrNull()?.takeIf { it > 0L }
    }

    /** التنزيل خلص؟ لو الحجم الكلي مش معروف، بنقبل أي ملف نزل منه حاجة. */
    fun isComplete(copiedBytes: Long, totalBytes: Long): Boolean {
        if (copiedBytes <= 0L) return false
        if (totalBytes <= 0L) return true
        return copiedBytes >= totalBytes
    }

    fun percent(copiedBytes: Long, totalBytes: Long): Int {
        if (totalBytes <= 0L) return 0
        return ((copiedBytes * 100L) / totalBytes).toInt().coerceIn(0, 100)
    }

    /** نجرّب تاني؟ [attempts] = عدد المحاولات اللي فشلت لحد دلوقتي. */
    fun shouldRetry(attempts: Int): Boolean = attempts < MAX_ATTEMPTS

    private val CONTENT_RANGE = Regex("""bytes\s+(\d+)-\d+/(\d+|\*)""")
}
