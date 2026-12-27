package com.afia.app

import com.afia.app.data.PlanPayload
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PlanRequestTest {

    @Test
    fun toJson_containsAllFieldsTheServerNeeds() {
        val payload = PlanPayload(
            sex = "female",
            age = 28,
            heightCm = 160.5,
            weightKg = 70.2,
            activity = "moderate",
            goal = "maintain",
            daysPerWeek = 4,
            place = "home",
            dislikes = listOf("سمك", "بيض"),
            mealsPerDay = 4,
            fasting = "ramadan"
        )
        val root = JSONObject(payload.toJson())

        assertEquals("female", root.getString("sex"))
        assertEquals(28, root.getInt("age"))
        assertEquals(160.5, root.getDouble("heightCm"), 0.0001)
        assertEquals(70.2, root.getDouble("weightKg"), 0.0001)
        assertEquals("moderate", root.getString("activity"))
        assertEquals("maintain", root.getString("goal"))
        assertEquals(4, root.getInt("daysPerWeek"))
        assertEquals("home", root.getString("place"))

        val preferences = root.getJSONObject("preferences")
        assertEquals(4, preferences.getInt("mealsPerDay"))
        assertEquals("ramadan", preferences.getString("fasting"))
        val dislikes = preferences.getJSONArray("dislikes")
        assertEquals(2, dislikes.length())
        assertEquals("سمك", dislikes.getString(0))
        assertEquals("بيض", dislikes.getString(1))
    }

    @Test
    fun defaults_matchTheDefaultFormValues() {
        val payload = PlanPayload()
        assertEquals("male", payload.sex)
        assertEquals(30, payload.age)
        assertEquals(170.0, payload.heightCm, 0.0001)
        assertEquals(80.0, payload.weightKg, 0.0001)
        assertEquals("light", payload.activity)
        assertEquals("fatLoss", payload.goal)
        assertEquals(3, payload.daysPerWeek)
        assertEquals("home", payload.place)
        assertEquals(3, payload.mealsPerDay)
        assertEquals("none", payload.fasting)
        assertTrue(payload.dislikes.isEmpty())
    }

    @Test
    fun parse_returnsSavedPayload() {
        val original = PlanPayload(
            sex = "male",
            age = 41,
            heightCm = 182.0,
            weightKg = 95.5,
            activity = "high",
            goal = "muscleGain",
            daysPerWeek = 5,
            place = "gym",
            dislikes = listOf("سمك", "تونة"),
            mealsPerDay = 5,
            fasting = "intermittent"
        )
        val restored = PlanPayload.parse(original.toJson())
        assertEquals(original, restored)
    }

    @Test
    fun parse_handlesMissingOrBrokenJson() {
        assertNull(PlanPayload.parse(null))
        assertNull(PlanPayload.parse(""))
        assertNull(PlanPayload.parse("{not json"))
    }

    @Test
    fun splitDislikes_splitsArabicAndEnglishSeparators() {
        assertEquals(
            listOf("سمك", "بيض", "تونة", "عدس"),
            PlanPayload.splitDislikes("سمك، بيض, تونة\nعدس")
        )
        assertEquals(emptyList<String>(), PlanPayload.splitDislikes("  ، , "))
        assertEquals(listOf("سمك"), PlanPayload.splitDislikes("سمك، سمك"))
    }

    @Test
    fun dislikeChips_matchTheWebsite() {
        assertEquals(13, PlanPayload.DISLIKE_CHIPS.size)
        assertTrue("سمك" in PlanPayload.DISLIKE_CHIPS)
        assertTrue("بيض" in PlanPayload.DISLIKE_CHIPS)
        assertTrue("فاكهة" in PlanPayload.DISLIKE_CHIPS)
    }
}
