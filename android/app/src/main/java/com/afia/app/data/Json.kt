package com.afia.app.data

import org.json.JSONArray
import org.json.JSONObject

/** قراءة JSON بأمان: القيمة الناقصة أو null بترجع القيمة الافتراضية. */
internal fun JSONObject.str(name: String, fallback: String = ""): String {
    if (isNull(name)) return fallback
    val value = optString(name, fallback)
    return if (value == "null") fallback else value
}

internal fun JSONObject.int(name: String, fallback: Int = 0): Int {
    if (isNull(name)) return fallback
    val value = opt(name) ?: return fallback
    return when (value) {
        is Number -> value.toInt()
        is String -> value.trim().toDoubleOrNull()?.toInt() ?: fallback
        else -> fallback
    }
}

internal fun JSONObject.dbl(name: String, fallback: Double = 0.0): Double {
    if (isNull(name)) return fallback
    val value = opt(name) ?: return fallback
    return when (value) {
        is Number -> value.toDouble()
        is String -> value.trim().toDoubleOrNull() ?: fallback
        else -> fallback
    }
}

internal fun JSONObject.obj(name: String): JSONObject? = optJSONObject(name)

internal fun JSONObject.arr(name: String): JSONArray? = optJSONArray(name)

internal fun JSONArray?.objects(): List<JSONObject> {
    if (this == null) return emptyList()
    val out = ArrayList<JSONObject>()
    for (i in 0 until length()) {
        optJSONObject(i)?.let { out.add(it) }
    }
    return out
}

internal fun JSONArray?.strings(): List<String> {
    if (this == null) return emptyList()
    val out = ArrayList<String>()
    for (i in 0 until length()) {
        if (isNull(i)) continue
        val s = optString(i).trim()
        if (s.isNotEmpty()) out.add(s)
    }
    return out
}
