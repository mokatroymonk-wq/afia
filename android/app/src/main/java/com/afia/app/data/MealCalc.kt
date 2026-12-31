package com.afia.app.data

import org.json.JSONObject

class MealCalcException(message: String) : Exception(message)

/** مكوّن واحد في نتيجة «احسب أكلة» (شات أو صورة). */
data class MealCalcItem(
    val foodId: String,
    val nameAr: String,
    val grams: Int,
    val quantityAr: String? = null,
    val kcal: Int = 0,
    val proteinG: Double = 0.0,
    val carbsG: Double = 0.0,
    val fatG: Double = 0.0,
    val fiberG: Double = 0.0,
    val assumed: Boolean = false,
    val assumptionAr: String? = null,
    val cookingNoteAr: String? = null,
    val portionAr: String? = null,
    val portionApprox: Boolean = false
)

data class MealUnknown(val raw: String, val messageAr: String)

data class MealTotals(
    val kcal: Int = 0,
    val proteinG: Double = 0.0,
    val carbsG: Double = 0.0,
    val fatG: Double = 0.0,
    val fiberG: Double = 0.0
)

data class MealCalcResult(
    val source: String,
    val items: List<MealCalcItem>,
    val unknown: List<MealUnknown>,
    val assumptions: List<String>,
    val totals: MealTotals,
    val noteAr: String,
    val disclaimerAr: String
) {
    val fromPhoto: Boolean get() = source == "photo"
}

/** قراءة رد /api/meal-macros و /api/meal-photo (نفس الشكل) من غير مكتبات إضافية. */
object MealCalcParser {
    const val UNEXPECTED = "السيرفر رجّع رد مش مفهوم. جرّب تاني."

    fun parse(json: String): MealCalcResult {
        val root = try {
            JSONObject(json)
        } catch (e: Exception) {
            throw MealCalcException(UNEXPECTED)
        }
        if (!root.optBoolean("ok", false)) {
            val errors = root.arr("errors")?.strings().orEmpty().joinToString(" ")
            val message = errors.ifBlank { root.str("error").trim() }.ifBlank { UNEXPECTED }
            throw MealCalcException(message)
        }
        try {
            val items = root.arr("items").objects().map { parseItem(it) }
            val unknown = root.arr("unknown").objects().map { item ->
                MealUnknown(
                    raw = item.str("raw"),
                    messageAr = item.str("messageAr").ifBlank { item.str("raw") }
                )
            }
            val assumptions = root.arr("assumptions")?.strings().orEmpty()
            val totalsObj = root.obj("totals") ?: throw MealCalcException(UNEXPECTED)
            return MealCalcResult(
                source = root.str("source", "text"),
                items = items,
                unknown = unknown,
                assumptions = assumptions,
                totals = MealTotals(
                    kcal = totalsObj.int("kcal"),
                    proteinG = totalsObj.dbl("proteinG"),
                    carbsG = totalsObj.dbl("carbsG"),
                    fatG = totalsObj.dbl("fatG"),
                    fiberG = totalsObj.dbl("fiberG")
                ),
                noteAr = root.str("noteAr"),
                disclaimerAr = root.str("disclaimerAr", "ده تقدير — مش بديل عن دكتور تغذية.")
            )
        } catch (e: MealCalcException) {
            throw e
        } catch (e: Exception) {
            throw MealCalcException(UNEXPECTED)
        }
    }

    private fun parseItem(item: JSONObject): MealCalcItem = MealCalcItem(
        foodId = item.str("foodId"),
        nameAr = item.str("nameAr"),
        grams = item.int("grams"),
        quantityAr = optional(item, "quantityAr"),
        kcal = item.int("kcal"),
        proteinG = item.dbl("proteinG"),
        carbsG = item.dbl("carbsG"),
        fatG = item.dbl("fatG"),
        fiberG = item.dbl("fiberG"),
        assumed = item.optBoolean("assumed", false),
        assumptionAr = optional(item, "assumptionAr"),
        cookingNoteAr = optional(item, "cookingNoteAr"),
        portionAr = optional(item, "portionAr"),
        portionApprox = item.optBoolean("portionApprox", false)
    )

    private fun optional(obj: JSONObject, name: String): String? {
        if (obj.isNull(name)) return null
        return obj.str(name).ifBlank { null }
    }

    /** تعديل الكمية بالجرام محليًا (نفس فكرة الموقع: بنعدّل الماكروز بالنسبة). */
    fun scaleItem(item: MealCalcItem, grams: Int): MealCalcItem {
        val safeGrams = grams.coerceIn(1, 10000)
        val ratio = safeGrams.toDouble() / (item.grams.takeIf { it > 0 } ?: 1)
        return item.copy(
            grams = safeGrams,
            quantityAr = "$safeGrams جم",
            kcal = Math.round(item.kcal * ratio).toInt(),
            proteinG = round1(item.proteinG * ratio),
            carbsG = round1(item.carbsG * ratio),
            fatG = round1(item.fatG * ratio),
            fiberG = round1(item.fiberG * ratio),
            assumed = false,
            assumptionAr = null
        )
    }

    fun sum(items: List<MealCalcItem>): MealTotals = MealTotals(
        kcal = items.sumOf { it.kcal },
        proteinG = round1(items.sumOf { it.proteinG }),
        carbsG = round1(items.sumOf { it.carbsG }),
        fatG = round1(items.sumOf { it.fatG }),
        fiberG = round1(items.sumOf { it.fiberG })
    )

    private fun round1(value: Double): Double = Math.round(value * 10.0) / 10.0
}
