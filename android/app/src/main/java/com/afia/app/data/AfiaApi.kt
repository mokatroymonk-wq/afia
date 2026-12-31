package com.afia.app.data

import com.afia.app.BuildConfig
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class ApiException(message: String) : Exception(message)

/** تحويل أخطاء السيرفر لرسائل عربي بسيطة. من غير أندرويد، عشان يتختبر. */
object ApiErrors {
    const val NETWORK_ERROR = "مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني."
    const val UNEXPECTED = "حصلت مشكلة وحنا بنحسب خطتك. جرّب تاني بعد شوية."

    fun parseServerMessage(body: String?): String? {
        if (body.isNullOrBlank()) return null
        val root = try {
            JSONObject(body)
        } catch (e: Exception) {
            return null
        }
        if (root.optBoolean("ok", false)) return null
        val errors = root.optJSONArray("errors")?.strings().orEmpty().joinToString(" ")
        if (errors.isNotBlank()) return errors
        val error = root.str("error").trim()
        return error.ifBlank { null }
    }

    fun message(status: Int, body: String?): String {
        val server = parseServerMessage(body)
        if (!server.isNullOrBlank()) return server
        return when (status) {
            400 -> "في حاجة في البيانات محتاجة تتظبط. راجع الأرقام وجرّب تاني."
            401 -> "الكود مش صح. راجع الكود وجرب تاني."
            else -> UNEXPECTED
        }
    }

    fun unlockBody(code: String): String = JSONObject().put("code", code.trim()).toString()
}

/**
 * الاتصال بسيرفر عافية. الرابط كله في BuildConfig.API_BASE_URL.
 * الدوال هنا blocking، فبتتنادى من Dispatchers.IO.
 */
object AfiaApi {
    private const val PLAN_PATH = "/api/plan"
    private const val UNLOCK_PATH = "/api/admin/unlock"
    private const val FOODS_PATH = "/api/foods"
    private const val MEAL_TEXT_PATH = "/api/meal-macros"
    private const val MEAL_PHOTO_PATH = "/api/meal-photo"

    /** POST /api/plan — بيرجع الخطة كاملة، أو بيرمي ApiException برسالة عربي. */
    fun requestPlan(payload: PlanPayload, unlockCode: String?): Plan {
        val text = post(PLAN_PATH, payload.toJson(), unlockCode)
        return try {
            PlanParser.parse(text)
        } catch (e: PlanParseException) {
            throw ApiException(e.message ?: PlanParser.UNEXPECTED)
        }
    }

    /** POST /api/admin/unlock — بيرجع رسالة النجاح، أو بيرمي ApiException. */
    fun unlock(code: String): String {
        val text = post(UNLOCK_PATH, ApiErrors.unlockBody(code), null)
        return try {
            val root = JSONObject(text)
            if (!root.optBoolean("ok", false)) throw ApiException("الكود مش صح. راجع الكود وجرب تاني.")
            root.str("messageAr", "تم تفعيل عافية بلس لوضع التجربة.")
        } catch (e: ApiException) {
            throw e
        } catch (e: Exception) {
            throw ApiException(ApiErrors.UNEXPECTED)
        }
    }

    /** GET /api/foods — بيرجع أصناف دليل الـ100 جرام، أو بيرمي ApiException. */
    fun requestFoods(): List<FoodGuideItem> {
        val text = get(FOODS_PATH)
        return try {
            val root = JSONObject(text)
            root.arr("foods").objects().map { item ->
                val per100 = item.obj("per100")
                FoodGuideItem(
                    foodId = item.str("foodId"),
                    nameAr = item.str("nameAr"),
                    portionAr = item.str("portionAr").ifBlank { null },
                    portionApprox = item.optBoolean("portionApprox", false),
                    kcal = per100?.dbl("kcal") ?: 0.0,
                    proteinG = per100?.dbl("protein") ?: 0.0
                )
            }
        } catch (e: Exception) {
            throw ApiException(ApiErrors.UNEXPECTED)
        }
    }

    /** POST /api/meal-macros — يحسب الأكلة من كلام حر بالعامية. */
    fun requestMealText(text: String, unlockCode: String?): MealCalcResult {
        val body = JSONObject().put("text", text.trim()).toString()
        val response = post(MEAL_TEXT_PATH, body, unlockCode)
        return try {
            MealCalcParser.parse(response)
        } catch (e: MealCalcException) {
            throw ApiException(e.message ?: MealCalcParser.UNEXPECTED)
        }
    }

    /** POST /api/meal-photo — يحلل صورة الأكلة (data URL JPEG). الصورة مش بتتخزن. */
    fun requestMealPhoto(imageDataUrl: String, unlockCode: String?): MealCalcResult {
        val body = JSONObject().put("image", imageDataUrl).toString()
        val response = post(MEAL_PHOTO_PATH, body, unlockCode)
        return try {
            MealCalcParser.parse(response)
        } catch (e: MealCalcException) {
            throw ApiException(e.message ?: MealCalcParser.UNEXPECTED)
        }
    }

    private fun get(path: String): String {
        val (status, text) = try {
            getRaw(BuildConfig.API_BASE_URL + path)
        } catch (e: Exception) {
            throw ApiException(ApiErrors.NETWORK_ERROR)
        }
        if (status !in 200..299) throw ApiException(ApiErrors.message(status, text))
        if (text.isBlank()) throw ApiException(ApiErrors.UNEXPECTED)
        return text
    }

    private fun getRaw(urlText: String): Pair<Int, String> {
        val connection = URL(urlText).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 15_000
            connection.readTimeout = 40_000
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("User-Agent", "Afia-Android")
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            return status to text
        } finally {
            connection.disconnect()
        }
    }

    private fun post(path: String, body: String, unlockCode: String?): String {
        val (status, text) = try {
            postRaw(BuildConfig.API_BASE_URL + path, body, unlockCode)
        } catch (e: Exception) {
            throw ApiException(ApiErrors.NETWORK_ERROR)
        }
        if (status !in 200..299) throw ApiException(ApiErrors.message(status, text))
        if (text.isBlank()) throw ApiException(ApiErrors.UNEXPECTED)
        return text
    }

    private fun postRaw(urlText: String, body: String, unlockCode: String?): Pair<Int, String> {
        val connection = URL(urlText).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 15_000
            connection.readTimeout = 40_000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("User-Agent", "Afia-Android")
            if (!unlockCode.isNullOrBlank()) {
                connection.setRequestProperty("x-afia-unlock", unlockCode.trim())
            }
            val bytes = body.toByteArray(Charsets.UTF_8)
            connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use { it.write(bytes) }
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            return status to text
        } finally {
            connection.disconnect()
        }
    }
}
