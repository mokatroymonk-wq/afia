package com.afia.app.data

import org.json.JSONArray
import org.json.JSONObject

/**
 * بيانات المستخدم اللي بتتبعت لـ POST /api/plan.
 * نفس أسماء الحقول اللي السيرفر مستنيها.
 */
data class PlanPayload(
    val sex: String = "male",
    val age: Int = 30,
    val heightCm: Double = 170.0,
    val weightKg: Double = 80.0,
    val activity: String = "light",
    val goal: String = "fatLoss",
    val daysPerWeek: Int = 3,
    val place: String = "home",
    val dislikes: List<String> = emptyList(),
    val mealsPerDay: Int = 3,
    val fasting: String = "none"
) {
    /** جسم الطلب زي ما السيرفر مستنيه. */
    fun toJson(): String {
        val preferences = JSONObject()
        preferences.put("dislikes", JSONArray(dislikes))
        preferences.put("mealsPerDay", mealsPerDay)
        preferences.put("fasting", fasting)

        val root = JSONObject()
        root.put("sex", sex)
        root.put("age", age)
        root.put("heightCm", heightCm)
        root.put("weightKg", weightKg)
        root.put("activity", activity)
        root.put("goal", goal)
        root.put("daysPerWeek", daysPerWeek)
        root.put("place", place)
        root.put("preferences", preferences)
        return root.toString()
    }

    companion object {
        /** الأكلات اللي المستخدم يقدر يشيلها بضغطة. */
        val DISLIKE_CHIPS = listOf(
            "سمك", "بيض", "فراخ", "لحوم", "ألبان", "فول", "بقوليات",
            "مكسرات", "عيش", "مكرونة", "أرز", "خضار", "فاكهة"
        )

        /** "سمك، بيض, تونة" ← ["سمك", "بيض", "تونة"]. */
        fun splitDislikes(text: String): List<String> =
            text.split("،", ",", "\n")
                .map { it.trim() }
                .filter { it.isNotEmpty() }
                .distinct()

        /** استرجاع آخر بيانات محفوظة على الجهاز. */
        fun parse(json: String?): PlanPayload? {
            if (json.isNullOrBlank()) return null
            return try {
                val root = JSONObject(json)
                val preferences = root.optJSONObject("preferences") ?: JSONObject()
                val dislikes = preferences.optJSONArray("dislikes")?.strings() ?: emptyList()
                PlanPayload(
                    sex = root.str("sex", "male"),
                    age = root.int("age", 30),
                    heightCm = root.dbl("heightCm", 170.0),
                    weightKg = root.dbl("weightKg", 80.0),
                    activity = root.str("activity", "light"),
                    goal = root.str("goal", "fatLoss"),
                    daysPerWeek = root.int("daysPerWeek", 3),
                    place = root.str("place", "home"),
                    dislikes = dislikes.distinct(),
                    mealsPerDay = preferences.int("mealsPerDay", 3),
                    fasting = preferences.str("fasting", "none")
                )
            } catch (e: Exception) {
                null
            }
        }
    }
}
