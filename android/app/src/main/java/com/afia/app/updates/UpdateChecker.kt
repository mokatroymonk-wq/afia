package com.afia.app.updates

import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * نسخة جديدة لقيناها على GitHub Releases.
 * [versionCode] بييجي من version.json جوه الإصدار لو موجود.
 */
data class UpdateInfo(
    val versionName: String,
    val versionCode: Int? = null,
    val apkUrl: String = "",
    val pageUrl: String? = null,
    val notes: String? = null,
    val versionJsonUrl: String? = null
)

/** نتيجة السؤال عن آخر إصدار: لقيناه، مفيش إصدار، أو مش قادرين نوصل. */
sealed interface FetchResult {
    data class Found(val info: UpdateInfo) : FetchResult
    data object NoRelease : FetchResult
    data object Unreachable : FetchResult
}

/**
 * بيقرأ آخر إصدار على GitHub. كود JVM عادي، عشان يتختبر.
 */
object UpdateChecker {

    /**
     * بيسأل GitHub عن آخر إصدار. بيفرّق بين «مفيش إصدار» و«مش قادرين نوصل»،
     * عشان الفحص اليدوي يقول للمستخدم الحقيقة مش رسالة إنترنت مضلّلة.
     */
    fun fetchLatestResult(): FetchResult {
        val raw = try {
            httpGet(UpdateConfig.releasesUrl)
        } catch (e: Exception) {
            return FetchResult.Unreachable
        }
        val parsed = parseReleaseJson(raw) ?: return FetchResult.NoRelease
        val versionJsonUrl = parsed.versionJsonUrl ?: return FetchResult.Found(parsed)
        val versionJson = runCatching { httpGet(versionJsonUrl) }.getOrNull()
        val withCode = if (versionJson == null) parsed else (parseVersionJson(parsed, versionJson) ?: parsed)
        return FetchResult.Found(withCode)
    }

    fun fetchLatest(): UpdateInfo? = (fetchLatestResult() as? FetchResult.Found)?.info

    /** بيقرأ رد GitHub عن الإصدار وبيلاقي لينك الـ APK. */
    fun parseReleaseJson(json: String): UpdateInfo? {
        val root = runCatching { JSONObject(json) }.getOrNull() ?: return null
        val tag = root.optString("tag_name").trim()

        var apkUrl: String? = null
        var otherApkUrl: String? = null
        var versionJsonUrl: String? = null
        val assets: JSONArray = root.optJSONArray("assets") ?: JSONArray()
        for (index in 0 until assets.length()) {
            val asset = assets.optJSONObject(index) ?: continue
            val name = asset.optString("name")
            val lower = name.lowercase()
            val url = asset.optString("browser_download_url").ifBlank {
                asset.optString("url")
            }
            if (url.isBlank()) continue
            when {
                lower == UpdateConfig.APK_ASSET_NAME.lowercase() && apkUrl == null -> apkUrl = url
                lower.endsWith(".apk") && otherApkUrl == null -> otherApkUrl = url
                lower == UpdateConfig.VERSION_ASSET_NAME -> versionJsonUrl = url
            }
        }
        // الاسم الرسمي الأول، وأي APK تاني لو مفيش.
        val download = apkUrl ?: otherApkUrl ?: return null

        return UpdateInfo(
            versionName = versionNameFromTag(tag),
            versionCode = null,
            apkUrl = download,
            pageUrl = root.optString("html_url").ifBlank { null },
            notes = root.optString("body").ifBlank { null },
            versionJsonUrl = versionJsonUrl
        )
    }

    /** بيقرأ version.json جوه الإصدار: {"versionCode": 1, "versionName": "0.1"}. */
    fun parseVersionJson(info: UpdateInfo, json: String): UpdateInfo? {
        val root = runCatching { JSONObject(json) }.getOrNull() ?: return null
        val code = root.optInt("versionCode", 0).takeIf { it > 0 } ?: return null
        val name = root.optString("versionName").trim()
        return info.copy(
            versionCode = code,
            versionName = name.ifBlank { info.versionName }
        )
    }

    /** "v0.3"، "0.3" أو "release-0.3" بترجع "0.3". */
    fun versionNameFromTag(tag: String): String {
        val cleaned = tag.trim().removePrefix("v").removePrefix("V")
        val match = Regex("""\d+(\.\d+)*""").find(cleaned)
        return match?.value ?: cleaned
    }

    /** نسخة GitHub أحدث من النسخة المسطبة؟ */
    fun isNewer(
        remoteCode: Int?,
        remoteName: String,
        currentCode: Int,
        currentName: String
    ): Boolean {
        if (remoteCode != null) return remoteCode > currentCode
        return compareVersionNames(remoteName, currentName) > 0
    }

    /** يقارن أرقام النسخ جزء بجزء: "0.10" أحدث من "0.9". */
    fun compareVersionNames(a: String, b: String): Int {
        val left = versionParts(a)
        val right = versionParts(b)
        val size = maxOf(left.size, right.size)
        for (index in 0 until size) {
            val x = left.getOrElse(index) { 0 }
            val y = right.getOrElse(index) { 0 }
            if (x != y) return x.compareTo(y)
        }
        return 0
    }

    /** الفحص التلقائي بيشتغل تقريبًا مرة في اليوم. */
    fun shouldCheck(lastCheckMillis: Long, nowMillis: Long): Boolean =
        lastCheckMillis <= 0L || nowMillis - lastCheckMillis >= UpdateConfig.CHECK_INTERVAL_MILLIS

    private fun versionParts(value: String): List<Int> =
        versionNameFromTag(value)
            .split('.', '-', '_')
            .map { it.filter(Char::isDigit).toIntOrNull() ?: 0 }

    private fun httpGet(url: String): String {
        val connection = URL(url).openConnection() as HttpURLConnection
        return try {
            connection.connectTimeout = 10_000
            connection.readTimeout = 15_000
            connection.requestMethod = "GET"
            connection.setRequestProperty("Accept", "application/vnd.github+json")
            connection.setRequestProperty("User-Agent", "Afia-Android")
            if (connection.responseCode !in 200..299) error("HTTP ${connection.responseCode}")
            connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }
}
