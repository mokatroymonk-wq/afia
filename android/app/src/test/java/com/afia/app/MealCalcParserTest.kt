package com.afia.app

import com.afia.app.data.MealCalcException
import com.afia.app.data.MealCalcParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class MealCalcParserTest {

    private val photoResponse = """
        {
          "ok": true,
          "source": "photo",
          "free": true,
          "items": [
            {
              "foodId": "rice", "nameAr": "أرز", "grams": 150, "quantityAr": "حصة عادية",
              "kcal": 195, "proteinG": 4.1, "carbsG": 42.3, "fatG": 0.5, "fiberG": 0.6,
              "assumed": true, "assumptionAr": "افترضنا حصة عادية", "cookingNoteAr": null,
              "portionAr": "100 جم ≈ نص كوباية", "portionApprox": false
            },
            {
              "foodId": "egg", "nameAr": "بيض مقلي", "grams": 100, "quantityAr": "1 بيضة",
              "kcal": 243, "proteinG": 13, "carbsG": 1.1, "fatG": 21, "fiberG": 0,
              "assumed": false, "assumptionAr": null,
              "cookingNoteAr": "مقلي: زوّدنا حوالي 10 جم زيت تقديري.",
              "portionAr": "100 جم ≈ 2 بيضة", "portionApprox": false
            }
          ],
          "unknown": [ { "raw": "سحلب", "messageAr": "مش عارف أقدّر (سحلب)" } ],
          "assumptions": [ "أرز: افترضنا حصة عادية" ],
          "totals": { "kcal": 438, "proteinG": 17.1, "carbsG": 43.4, "fatG": 21.5, "fiberG": 0.6 },
          "noteAr": "الكميات تقدير بالعين من الصورة",
          "disclaimerAr": "ده تقدير — مش بديل عن دكتور تغذية."
        }
    """.trimIndent()

    @Test
    fun photoResult_parsesItemsUnknownTotalsAndNote() {
        val r = MealCalcParser.parse(photoResponse)
        assertTrue(r.fromPhoto)
        assertEquals(2, r.items.size)
        assertEquals("rice", r.items[0].foodId)
        assertEquals(150, r.items[0].grams)
        assertTrue(r.items[0].assumed)
        assertEquals("افترضنا حصة عادية", r.items[0].assumptionAr)
        assertNull(r.items[0].cookingNoteAr)
        assertEquals("بيض مقلي", r.items[1].nameAr)
        assertFalse(r.items[1].assumed)
        assertEquals("مقلي: زوّدنا حوالي 10 جم زيت تقديري.", r.items[1].cookingNoteAr)
        assertEquals("100 جم ≈ 2 بيضة", r.items[1].portionAr)
        assertEquals(1, r.unknown.size)
        assertEquals("سحلب", r.unknown[0].raw)
        assertEquals(1, r.assumptions.size)
        assertEquals(438, r.totals.kcal)
        assertEquals(17.1, r.totals.proteinG, 0.001)
        assertEquals(21.5, r.totals.fatG, 0.001)
        assertTrue(r.noteAr.contains("تقدير بالعين من الصورة"))
        assertTrue(r.disclaimerAr.contains("دكتور تغذية"))
    }

    @Test
    fun textResult_defaultsSourceToText() {
        val r = MealCalcParser.parse(
            """{"ok":true,"source":"text","items":[],"unknown":[],"assumptions":[],"totals":{"kcal":0,"proteinG":0,"carbsG":0,"fatG":0,"fiberG":0},"noteAr":"","disclaimerAr":"تنبيه"}"""
        )
        assertFalse(r.fromPhoto)
        assertTrue(r.items.isEmpty())
        assertEquals("تنبيه", r.disclaimerAr)
    }

    @Test
    fun scaleItem_scalesMacrosAndClearsAssumed() {
        val r = MealCalcParser.parse(photoResponse)
        val doubled = MealCalcParser.scaleItem(r.items[0], 300)
        assertEquals(300, doubled.grams)
        assertEquals(390, doubled.kcal)
        assertEquals(8.2, doubled.proteinG, 0.001)
        assertEquals(84.6, doubled.carbsG, 0.001)
        assertFalse(doubled.assumed)
        assertNull(doubled.assumptionAr)

        val halved = MealCalcParser.scaleItem(r.items[0], 75)
        assertEquals(98, halved.kcal) // 195 * 0.5 = 97.5 يتقرب لـ 98
        assertEquals(2.1, halved.proteinG, 0.001)

        val clamped = MealCalcParser.scaleItem(r.items[0], 0)
        assertEquals(1, clamped.grams)
    }

    @Test
    fun sum_recomputesTotalsFromItems() {
        val r = MealCalcParser.parse(photoResponse)
        val one = r.items.take(1)
        val totals = MealCalcParser.sum(one)
        assertEquals(195, totals.kcal)
        assertEquals(4.1, totals.proteinG, 0.001)
        assertEquals(0.6, totals.fiberG, 0.001)
        val afterRemove = r.copy(items = one, totals = totals)
        assertEquals(195, afterRemove.totals.kcal)
        assertEquals(243, r.totals.kcal - afterRemove.totals.kcal)
    }

    @Test
    fun serverError_throwsArabicMessage() {
        try {
            MealCalcParser.parse("""{"ok":false,"error":"الصورة مش واضحة كفاية"}""")
            fail("expected MealCalcException")
        } catch (e: MealCalcException) {
            assertEquals("الصورة مش واضحة كفاية", e.message)
        }
        try {
            MealCalcParser.parse("""{"ok":false,"errors":["خطأ أول"]}""")
            fail("expected MealCalcException")
        } catch (e: MealCalcException) {
            assertEquals("خطأ أول", e.message)
        }
    }

    @Test
    fun invalidJson_throwsUnexpected() {
        try {
            MealCalcParser.parse("not json")
            fail("expected MealCalcException")
        } catch (e: MealCalcException) {
            assertEquals(MealCalcParser.UNEXPECTED, e.message)
        }
        try {
            MealCalcParser.parse("""{"ok":true}""")
            fail("expected MealCalcException")
        } catch (e: MealCalcException) {
            assertEquals(MealCalcParser.UNEXPECTED, e.message)
        }
    }
}
