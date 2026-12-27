package com.afia.app

import com.afia.app.domain.Fmt
import com.afia.app.domain.WeightEntry
import com.afia.app.domain.WeightLog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WeightLogTest {

    @Test
    fun addEntry_sortsByDateAndReplacesSameDay() {
        var list = emptyList<WeightEntry>()
        list = WeightLog.addEntry(list, "2026-12-20", 85.0)
        list = WeightLog.addEntry(list, "2026-12-10", 86.4)
        list = WeightLog.addEntry(list, "2026-12-27", 84.2)
        assertEquals(listOf("2026-12-10", "2026-12-20", "2026-12-27"), list.map { it.date })
        assertEquals(84.2, list.last().kg, 0.0001)

        // نفس اليوم: بيستبدل مش بيتكرر
        list = WeightLog.addEntry(list, "2026-12-27", 83.76)
        assertEquals(3, list.size)
        assertEquals(83.8, list.last().kg, 0.0001)
    }

    @Test
    fun addEntry_ignoresInvalidInput() {
        val base = listOf(WeightEntry("2026-12-20", 80.0))
        assertEquals(base, WeightLog.addEntry(base, "2026-12-21", 20.0))
        assertEquals(base, WeightLog.addEntry(base, "2026-12-21", 400.0))
        assertEquals(base, WeightLog.addEntry(base, "2026-12-21", Double.NaN))
        assertEquals(base, WeightLog.addEntry(base, "21-12-2026", 79.0))
    }

    @Test
    fun serializeAndParse_roundTrip() {
        val list = listOf(
            WeightEntry("2026-12-10", 86.4),
            WeightEntry("2026-12-20", 85.0),
            WeightEntry("2026-12-27", 84.2)
        )
        val raw = WeightLog.serialize(list)
        assertEquals(list, WeightLog.parse(raw))
    }

    @Test
    fun parse_skipsBrokenRows() {
        val raw = """[{"date":"2026-12-20","kg":85},{"date":"bad","kg":80},{"date":"2026-12-21","kg":"79.5"},{"date":"2026-12-22","kg":5},{"date":"2026-12-20","kg":84}]"""
        assertEquals(
            listOf(WeightEntry("2026-12-20", 84.0), WeightEntry("2026-12-21", 79.5)),
            WeightLog.parse(raw)
        )
        assertTrue(WeightLog.parse(null).isEmpty())
        assertTrue(WeightLog.parse("not json").isEmpty())
    }

    @Test
    fun trendText_describesLossGainAndStable() {
        assertTrue(WeightLog.trendText(emptyList()).contains("لسه مفيش"))
        assertTrue(WeightLog.trendText(listOf(WeightEntry("2026-12-20", 85.0))).contains("أول تسجيل"))

        val loss = WeightLog.trendText(listOf(WeightEntry("2026-12-01", 86.0), WeightEntry("2026-12-27", 84.4)))
        assertTrue(loss.contains("نزلت 1.6 كجم"))

        val gain = WeightLog.trendText(listOf(WeightEntry("2026-12-01", 70.0), WeightEntry("2026-12-27", 71.2)))
        assertTrue(gain.contains("زاد وزنك 1.2 كجم"))

        val stable = WeightLog.trendText(listOf(WeightEntry("2026-12-01", 80.0), WeightEntry("2026-12-27", 80.0)))
        assertTrue(stable.contains("ثابت"))
    }

    @Test
    fun chartPoints_areInsideUnitSquareAndOrdered() {
        val entries = listOf(
            WeightEntry("2026-12-01", 86.0),
            WeightEntry("2026-12-10", 85.0),
            WeightEntry("2026-12-27", 84.0)
        )
        val points = WeightLog.chartPoints(entries)
        assertEquals(3, points.size)
        assertEquals(0f, points.first().x, 0.0001f)
        assertEquals(1f, points.last().x, 0.0001f)
        // أخف وزن = أقل نقطة
        assertTrue(points.last().y < points.first().y)
        assertTrue(points.all { it.x in 0f..1f && it.y in 0f..1f })

        // وزن ثابت: نقطة في النص
        val flat = WeightLog.chartPoints(listOf(WeightEntry("2026-12-01", 80.0), WeightEntry("2026-12-27", 80.0)))
        assertEquals(0.5f, flat[0].y, 0.0001f)
        assertEquals(0.5f, flat[1].y, 0.0001f)

        // تسجيل واحد
        val single = WeightLog.chartPoints(listOf(WeightEntry("2026-12-01", 80.0)))
        assertEquals(1, single.size)
        assertEquals(0.5f, single[0].x, 0.0001f)
        assertEquals(0.5f, single[0].y, 0.0001f)

        assertTrue(WeightLog.chartPoints(emptyList()).isEmpty())
    }

    @Test
    fun chartPoints_keepsTheMostRecentPoints() {
        val many = (1..30).map { day ->
            WeightEntry("2026-12-%02d".format(day.coerceAtMost(28)), 80.0 + day * 0.1)
        }
        val points = WeightLog.chartPoints(many, maxPoints = 20)
        assertEquals(20, points.size)
    }

    @Test
    fun recent_returnsNewestFirst() {
        val entries = listOf(
            WeightEntry("2026-12-01", 86.0),
            WeightEntry("2026-12-20", 85.0),
            WeightEntry("2026-12-27", 84.0)
        )
        val recent = WeightLog.recent(entries, count = 2)
        assertEquals(listOf("2026-12-27", "2026-12-20"), recent.map { it.date })
    }

    @Test
    fun prettyDate_formatsArabicDayAndDate() {
        // 2026-12-27 = الأحد
        assertEquals("الأحد 27/12", WeightLog.prettyDate("2026-12-27"))
        // 2026-12-28 = الاثنين
        assertEquals("الاثنين 28/12", WeightLog.prettyDate("2026-12-28"))
        assertEquals("bad", WeightLog.prettyDate("bad"))
    }

    @Test
    fun formatting_helpers() {
        assertEquals("1,924", Fmt.int(1924))
        assertEquals("0", Fmt.int(0))
        assertEquals("-1,234", Fmt.int(-1234))
        assertEquals("12,345,678", Fmt.int(12345678))
        assertEquals("85", Fmt.one(85.0))
        assertEquals("0.5", Fmt.one(0.5))
        assertEquals("1.6", Fmt.one(1.6))
        assertEquals("84.8", Fmt.one(84.76))
    }

    @Test
    fun weightBounds_areSafe() {
        assertFalse(WeightLog.isValidWeight(34.9))
        assertTrue(WeightLog.isValidWeight(35.0))
        assertTrue(WeightLog.isValidWeight(250.0))
        assertFalse(WeightLog.isValidWeight(250.1))
    }
}
