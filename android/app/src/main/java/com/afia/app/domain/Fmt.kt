package com.afia.app.domain

/** تنسيق الأرقام اللي بتظهر في الشاشات. */
object Fmt {
    /** 1924 ← "1,924". */
    fun int(value: Int): String {
        val negative = value < 0
        val digits = Math.abs(value.toLong()).toString()
        val sb = StringBuilder()
        for (i in digits.indices) {
            if (i > 0 && (digits.length - i) % 3 == 0) sb.append(',')
            sb.append(digits[i])
        }
        return if (negative) "-$sb" else sb.toString()
    }

    fun int(value: Double): String = int(Math.round(value).toInt())

    /** رقم عشري بخانة واحدة، من غير ".0" لو الرقم صحيح: 85.0 ← "85"، 0.5 ← "0.5". */
    fun one(value: Double): String {
        val rounded = Math.round(value * 10.0) / 10.0
        if (rounded == Math.floor(rounded) && !rounded.isInfinite()) {
            return rounded.toLong().toString()
        }
        return java.util.Locale.US.let { String.format(it, "%.1f", rounded) }
    }
}
