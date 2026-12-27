package com.afia.app.domain

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/** تسجيل وزن واحد: التاريخ بصيغة 2026-12-27 والوزن بالكيلوجرام. */
data class WeightEntry(val date: String, val kg: Double)

/** نقطة على الرسم: x من 0 (أول تسجيل) لـ 1 (آخر تسجيل)، و y من 0 (تحت) لـ 1 (فوق). */
data class ChartPoint(val x: Float, val y: Float)

/**
 * منطق تتبع الوزن كله هنا، من غير أي حاجة من أندرويد،
 * عشان نقدر نختبره لوحده.
 */
object WeightLog {
    const val MIN_KG = 35.0
    const val MAX_KG = 250.0
    const val MAX_ENTRIES = 120

    private val DATE_PATTERN = Regex("""\d{4}-\d{2}-\d{2}""")
    private val DAY_NAMES = listOf("الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت")

    fun round1(value: Double): Double = Math.round(value * 10.0) / 10.0

    fun isValidWeight(kg: Double): Boolean = !kg.isNaN() && !kg.isInfinite() && kg >= MIN_KG && kg <= MAX_KG

    fun isValidDate(date: String): Boolean = DATE_PATTERN.matches(date)

    fun today(): String = LocalDate.now().toString()

    /** يقرأ التسجيلات المحفوظة، ويتجاهل أي حاجة غلط. بيرجعها مرتبة من الأقدم للأحدث. */
    fun parse(raw: String?): List<WeightEntry> {
        if (raw.isNullOrBlank()) return emptyList()
        return try {
            val array = JSONArray(raw)
            val out = ArrayList<WeightEntry>()
            for (i in 0 until array.length()) {
                val obj = array.optJSONObject(i) ?: continue
                val date = obj.optString("date").trim()
                val kgRaw = obj.opt("kg")
                val kg = when (kgRaw) {
                    is Number -> kgRaw.toDouble()
                    is String -> kgRaw.trim().toDoubleOrNull() ?: Double.NaN
                    else -> Double.NaN
                }
                if (isValidDate(date) && isValidWeight(kg)) {
                    out.add(WeightEntry(date, round1(kg)))
                }
            }
            // لو فيه نفس اليوم أكتر من مرة، آخر قيمة هي اللي تتحسب.
            val byDate = LinkedHashMap<String, WeightEntry>()
            for (entry in out) byDate[entry.date] = entry
            byDate.values.sortedBy { it.date }
        } catch (e: Exception) {
            emptyList()
        }
    }

    fun serialize(entries: List<WeightEntry>): String {
        val array = JSONArray()
        for (entry in entries.sortedBy { it.date }) {
            array.put(JSONObject().put("date", entry.date).put("kg", round1(entry.kg)))
        }
        return array.toString()
    }

    /** يضيف وزن جديد، ولو فيه تسجيل بنفس اليوم بيستبدله. */
    fun addEntry(entries: List<WeightEntry>, date: String, kg: Double): List<WeightEntry> {
        if (!isValidDate(date) || !isValidWeight(kg)) return entries
        val updated = entries
            .filter { it.date != date }
            .plus(WeightEntry(date, round1(kg)))
            .sortedBy { it.date }
        return if (updated.size > MAX_ENTRIES) updated.takeLast(MAX_ENTRIES) else updated
    }

    /** آخر التسجيلات، الأحدث الأول. */
    fun recent(entries: List<WeightEntry>, count: Int = 8): List<WeightEntry> =
        entries.sortedBy { it.date }.takeLast(count).reversed()

    /** جملة قصيرة بتقول الوزن اتحرك قد إيه من أول تسجيل. */
    fun trendText(entries: List<WeightEntry>): String {
        val sorted = entries.sortedBy { it.date }
        if (sorted.isEmpty()) {
            return "لسه مفيش تسجيلات. سجّل وزنك النهارده، وبعدها مرة في الأسبوع في نفس الوقت."
        }
        if (sorted.size == 1) {
            return "دي أول تسجيل لوزنك. كررها بعد أسبوع."
        }
        val diff = round1(sorted.last().kg - sorted.first().kg)
        return when {
            diff < -0.05 -> "نزلت ${Fmt.one(Math.abs(diff))} كجم من أول تسجيل."
            diff > 0.05 -> "زاد وزنك ${Fmt.one(diff)} كجم من أول تسجيل."
            else -> "وزنك ثابت من أول تسجيل."
        }
    }

    /** نقاط الرسم البسيط للتغير. */
    fun chartPoints(entries: List<WeightEntry>, maxPoints: Int = 20): List<ChartPoint> {
        val sorted = entries.sortedBy { it.date }
        val list = if (sorted.size > maxPoints) sorted.takeLast(maxPoints) else sorted
        if (list.isEmpty()) return emptyList()
        if (list.size == 1) return listOf(ChartPoint(0.5f, 0.5f))
        val min = list.minOf { it.kg }
        val max = list.maxOf { it.kg }
        val span = max - min
        return list.mapIndexed { index, entry ->
            val x = index.toFloat() / (list.size - 1).toFloat()
            val y = if (span < 0.05) 0.5f else (((entry.kg - min) / span).toFloat() * 0.8f + 0.1f)
            ChartPoint(x, y)
        }
    }

    /** "2026-12-27" ← "الأحد 27/12". */
    fun prettyDate(date: String): String {
        return try {
            val d = LocalDate.parse(date)
            "${DAY_NAMES[d.dayOfWeek.value % 7]} ${d.dayOfMonth}/${d.monthValue}"
        } catch (e: Exception) {
            date
        }
    }
}
