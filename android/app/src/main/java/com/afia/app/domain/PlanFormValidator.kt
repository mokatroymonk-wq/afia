package com.afia.app.domain

/** فحص أرقام النموذج قبل ما نبعتها للسيرفر، برسائل عربي بسيطة. */
object PlanFormValidator {
    fun parseNumber(text: String): Double? =
        text.trim().replace(',', '.').toDoubleOrNull()

    /** بيرجع رسالة الخطأ، أو null لو كل حاجة تمام. */
    fun validate(ageText: String, heightText: String, weightText: String): String? {
        val age = parseNumber(ageText)
        if (age == null || age < 18 || age > 80) {
            return "السن لازم يكون بين 18 و80 سنة."
        }
        val height = parseNumber(heightText)
        if (height == null || height < 130 || height > 220) {
            return "الطول لازم يكون بين 130 و220 سم."
        }
        val weight = parseNumber(weightText)
        if (weight == null || weight < 35 || weight > 250) {
            return "الوزن لازم يكون بين 35 و250 كجم."
        }
        return null
    }
}
