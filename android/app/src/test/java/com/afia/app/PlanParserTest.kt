package com.afia.app

import com.afia.app.data.PlanParseException
import com.afia.app.data.PlanParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class PlanParserTest {

    private fun fixture(name: String): String =
        javaClass.classLoader!!.getResource(name)!!.readText(Charsets.UTF_8)

    @Test
    fun freePlan_parsesSummaryDayOneWorkoutAndLockedPremium() {
        val plan = PlanParser.parse(fixture("plan_free.json"))

        assertEquals("free", plan.tier)
        assertFalse(plan.isAdmin)
        assertFalse(plan.isPremium)

        // male, 30, 175 cm, 85 kg, light activity, fat loss
        assertEquals(1799, plan.summary.bmr)
        assertEquals(2474, plan.summary.tdee)
        assertEquals(1924, plan.summary.targetCalories)
        assertEquals(-1, plan.summary.direction)
        assertEquals("تخسيس دهون", plan.summary.goalLabelAr)
        assertEquals(0.5, plan.summary.weeklyRateKg, 0.0001)
        assertEquals(153.0, plan.summary.macros.proteinG, 0.001)
        assertEquals(68.0, plan.summary.macros.fatG, 0.001)
        assertEquals(175.0, plan.summary.macros.carbsG, 0.001)
        assertEquals(100, plan.summary.macros.proteinPct + plan.summary.macros.carbsPct + plan.summary.macros.fatPct)

        // Day 1 is free and complete: 3 meals, each with items and an alternative
        assertEquals(1, plan.day1.day)
        assertEquals(3, plan.day1.meals.size)
        plan.day1.meals.forEach { meal ->
            assertTrue(meal.nameAr.isNotBlank())
            assertTrue(meal.titleAr.isNotBlank())
            assertTrue(meal.items.size >= 2)
            assertTrue(meal.kcal > 0)
            assertNotNull("meal ${meal.titleAr} has no alternative", meal.alternative)
            assertTrue((meal.alternative?.items?.size ?: 0) >= 2)
            assertTrue(meal.items.all { it.grams > 0 && it.nameAr.isNotBlank() && it.kcal >= 0 })
        }
        val dayKcal = plan.day1.meals.sumOf { it.kcal }
        assertTrue(Math.abs(dayKcal - plan.day1.totals.kcal) <= 2)

        // Free weekly workout
        assertEquals(3, plan.workout.days.size)
        assertEquals("الجيم", plan.workout.placeLabelAr)
        assertTrue(plan.workout.days.all { it.exercises.size >= 6 })
        val exercise = plan.workout.days[0].exercises[0]
        assertTrue(exercise.sets >= 2)
        assertTrue(exercise.reps.isNotBlank())
        assertTrue(exercise.howToAr.length > 10)
        assertTrue(exercise.altAr.length > 5)
        assertEquals("workouts/barbell_squat-2.jpg", exercise.image)
        assertEquals(3, exercise.frames.size)
        assertEquals("workouts/barbell_squat-1.jpg", exercise.frames[0].src)
        assertEquals("وضع البداية", exercise.frames[0].labelAr)
        // تمارين من غير صور في الرد القديم: بتبقى null وفاضية من غير ما تكسر القراءة.
        assertNull(plan.workout.days[0].exercises[1].image)
        assertTrue(plan.workout.days[0].exercises[1].frames.isEmpty())

        // Premium is locked: only a preview, no details
        assertTrue(plan.premium.locked)
        assertTrue(plan.premium.mealPlanDays.isEmpty())
        assertNull(plan.premium.shoppingList)
        assertNull(plan.premium.workoutProgram)
        val preview = plan.premium.preview!!
        assertEquals(7, preview.mealPlanDays.size)
        assertEquals("اليوم 1", preview.mealPlanDays.first())
        assertEquals(3, preview.workoutDays)
        assertTrue(preview.shoppingListItems > 10)
        assertTrue(preview.teaserAr.isNotBlank())
        assertTrue(plan.premium.features.any { it.key == "meal_plan_7d" })
        assertTrue(plan.premium.features.any { it.key == "smart_coach" && !it.available })

        // Medical notice always comes back
        assertTrue(plan.medicalNotice.contains("دكتور"))
        assertTrue(plan.medicalNotice.contains("مش بديل"))
        assertTrue(plan.disclaimer.isNotBlank())
        assertTrue(plan.rawJson.contains("\"targetCalories\":1924"))
    }

    @Test
    fun premiumPlan_parsesFullSevenDaysShoppingProgramAndAdjustment() {
        val plan = PlanParser.parse(fixture("plan_premium.json"))

        assertEquals("premium", plan.tier)
        assertTrue(plan.isAdmin)
        assertTrue(plan.isPremium)
        assertFalse(plan.premium.locked)
        assertNull(plan.premium.preview)

        // 7 days x 4 meals (Ramadan mode: suhoor, iftar, 2 snacks)
        assertEquals(7, plan.premium.mealPlanDays.size)
        assertEquals(4, plan.premium.mealPlanDays.first().meals.size)
        assertEquals("السحور", plan.premium.mealPlanDays.first().meals[0].nameAr)
        plan.premium.mealPlanDays.forEach { day ->
            day.meals.forEach { meal ->
                assertTrue(meal.items.isNotEmpty())
                assertNotNull(meal.alternative)
            }
        }
        assertTrue(plan.premium.mealPlanTitleAr.isNotBlank())

        val shopping = plan.premium.shoppingList!!
        assertTrue(shopping.groups.size >= 4)
        assertTrue(shopping.totalItems > 10)
        assertTrue(shopping.groups.sumOf { it.items.size } == shopping.totalItems)
        assertTrue(shopping.groups.flatMap { it.items }.all { it.nameAr.isNotBlank() && it.displayAr.isNotBlank() })

        val program = plan.premium.workoutProgram!!
        assertEquals(4, program.weeks.size)
        assertEquals(listOf(1, 2, 3, 4), program.weeks.map { it.week })
        assertTrue(program.progressionRuleAr.isNotBlank())
        assertTrue(program.deloadAr.isNotBlank())
        assertTrue(program.tipsAr.isNotEmpty())

        val adjustment = plan.premium.weeklyAdjustment!!
        assertTrue(adjustment.stepsAr.isNotEmpty())
        assertTrue(adjustment.newTargetCalories > 0)
        assertTrue(adjustment.newWeightKg > 0)
        assertTrue(adjustment.newProteinG > 0)

        val ramadan = plan.premium.ramadanMode!!
        assertTrue(ramadan.active)
        assertTrue(ramadan.tipsAr.isNotEmpty())

        assertTrue(plan.premium.unreleasedFeatures.size >= 3)
        assertTrue(plan.premium.features.any { it.key == "ramadan_fasting" && it.available })
        assertTrue(plan.premium.features.any { it.key == "sync" && !it.available })
    }

    @Test
    fun premiumPlan_readsShoppingPricesWhenTheServerSendsThem() {
        // fixtures القديمة مفيهاش أسعار: لازم تتقرأ بأمان من غير ما توقع
        val old = PlanParser.parse(fixture("plan_premium.json"))
        val oldList = old.premium.shoppingList!!
        assertNull(oldList.estimatedTotalEgp)
        assertNull(oldList.estimatedTotalDisplayAr)
        assertNull(oldList.priceNoteAr)
        assertTrue(oldList.groups.flatMap { it.items }.all { it.priceEgp == null && it.priceDisplayAr == null })

        // رد فيه أسعار (زي v0.2)
        val raw = fixture("plan_premium.json")
            .replaceFirst(
                "\"shoppingList\":{",
                "\"shoppingList\":{\"estimatedTotalEgp\":512,\"estimatedTotalDisplayAr\":\"حوالي 512 ج.م\",\"priceNoteAr\":\"الأسعار تقريبية وممكن تختلف من مكان لمكان ومن وقت للتاني، وبنحدّثها أول بأول.\","
            )
            .replaceFirst(
                "\"nameAr\":\"صدور فراخ (نيئة)\",\"grams\":",
                "\"nameAr\":\"صدور فراخ (نيئة)\",\"priceEgp\":85,\"priceDisplayAr\":\"حوالي 85 ج.م\",\"grams\":"
            )
        val plan = PlanParser.parse(raw)
        val list = plan.premium.shoppingList!!
        assertEquals(512.0, list.estimatedTotalEgp!!, 0.001)
        assertEquals("حوالي 512 ج.م", list.estimatedTotalDisplayAr)
        assertTrue(list.priceNoteAr!!.contains("تقريبية"))
        val chicken = list.groups.flatMap { it.items }.first { it.nameAr == "صدور فراخ (نيئة)" }
        assertEquals(85.0, chicken.priceEgp!!, 0.001)
        assertEquals("حوالي 85 ج.م", chicken.priceDisplayAr)
        // الأصناف اللي ملهاش سعر في الرد تفضل null من غير ما تكسر القراءة
        val others = list.groups.flatMap { it.items }.filter { it.nameAr != "صدور فراخ (نيئة)" }
        assertTrue(others.all { it.priceEgp == null })
    }

    @Test
    fun premiumPlan_readsPriceUpdateTimeAndSource() {
        // fixtures القديمة مفيهاش تاريخ تحديث الأسعار: لازم تتقرأ بأمان
        val old = PlanParser.parse(fixture("plan_premium.json"))
        val oldList = old.premium.shoppingList!!
        assertNull(oldList.pricesUpdatedAt)
        assertNull(oldList.pricesUpdatedDisplayAr)
        assertFalse(oldList.pricesStale)

        val raw = fixture("plan_premium.json").replaceFirst(
            "\"shoppingList\":{",
            "\"shoppingList\":{\"pricesUpdatedAt\":\"2026-12-28T04:00:00.000Z\",\"pricesUpdatedAr\":\"النهاردة 6 صباحًا\",\"pricesUpdatedDisplayAr\":\"آخر تحديث للأسعار: النهاردة 6 صباحًا\",\"pricesStale\":true,\"pricesStaleNoteAr\":\"آخر تحديث للأسعار بقاله فترة، وبنحاول نحدّثها تاني قريب.\","
        ).replaceFirst(
            "\"nameAr\":\"صدور فراخ (نيئة)\",\"grams\":",
            "\"nameAr\":\"صدور فراخ (نيئة)\",\"priceEgp\":85,\"priceDisplayAr\":\"حوالي 85 ج.م\",\"priceSourceAr\":\"متوسط أسعار سوبر ماركت في القاهرة أونلاين\",\"grams\":"
        )
        val list = PlanParser.parse(raw).premium.shoppingList!!
        assertEquals("النهاردة 6 صباحًا", list.pricesUpdatedAr)
        assertEquals("آخر تحديث للأسعار: النهاردة 6 صباحًا", list.pricesUpdatedDisplayAr)
        assertEquals("2026-12-28T04:00:00.000Z", list.pricesUpdatedAt)
        assertTrue(list.pricesStale)
        assertTrue(list.pricesStaleNoteAr!!.contains("بقاله فترة"))
        val chicken = list.groups.flatMap { it.items }.first { it.nameAr == "صدور فراخ (نيئة)" }
        assertTrue(chicken.priceSourceAr!!.contains("القاهرة"))
    }

    @Test
    fun parse_reportsServerErrorAsIs() {
        try {
            PlanParser.parse("""{"ok":false,"error":"الكود مش صح. راجع الكود وجرب تاني."}""")
            fail("expected PlanParseException")
        } catch (e: PlanParseException) {
            assertTrue(e.message!!.contains("الكود مش صح"))
        }
    }

    @Test
    fun parse_joinsValidationErrors() {
        try {
            PlanParser.parse("""{"ok":false,"errors":["السن لازم يكون بين 18 و80 سنة.","الطول لازم يكون بين 130 و220 سم."]}""")
            fail("expected PlanParseException")
        } catch (e: PlanParseException) {
            assertTrue(e.message!!.contains("السن"))
            assertTrue(e.message!!.contains("الطول"))
        }
    }

    @Test
    fun parse_rejectsBrokenOrIncompleteJson() {
        for (bad in listOf("", "not json", "[]", """{"ok":true}""", """{"ok":true,"access":{},"free":{},"summary":{}}""")) {
            try {
                PlanParser.parse(bad)
                fail("expected PlanParseException for: $bad")
            } catch (e: PlanParseException) {
                assertTrue(e.message!!.isNotBlank())
            }
        }
    }
}
