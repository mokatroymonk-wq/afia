package com.afia.app

import com.afia.app.data.ApiErrors
import com.afia.app.domain.PlanFormValidator
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ApiErrorsTest {

    @Test
    fun serverMessage_readsErrorAndErrors() {
        assertEquals(
            "الكود مش صح. راجع الكود وجرب تاني.",
            ApiErrors.parseServerMessage("""{"ok":false,"error":"الكود مش صح. راجع الكود وجرب تاني."}""")
        )
        assertEquals(
            "السن لازم يكون بين 18 و80 سنة. الطول لازم يكون بين 130 و220 سم.",
            ApiErrors.parseServerMessage("""{"ok":false,"errors":["السن لازم يكون بين 18 و80 سنة.","الطول لازم يكون بين 130 و220 سم."]}""")
        )
        assertNull(ApiErrors.parseServerMessage("""{"ok":true}"""))
        assertNull(ApiErrors.parseServerMessage("not json"))
        assertNull(ApiErrors.parseServerMessage(null))
    }

    @Test
    fun message_fallsBackToFriendlyArabic() {
        assertTrue(ApiErrors.message(400, null).contains("البيانات"))
        assertTrue(ApiErrors.message(401, null).contains("الكود مش صح"))
        assertTrue(ApiErrors.message(500, "oops").contains("جرّب تاني"))
        assertEquals("رسالة السيرفر", ApiErrors.message(400, """{"ok":false,"error":"رسالة السيرفر"}"""))
        assertTrue(ApiErrors.NETWORK_ERROR.contains("النت"))
    }

    @Test
    fun unlockBody_containsTrimmedCode() {
        val body = JSONObject(ApiErrors.unlockBody("  AFIA-MOHAMED-2026 "))
        assertEquals("AFIA-MOHAMED-2026", body.getString("code"))
    }

    @Test
    fun formValidator_acceptsValidNumbers() {
        assertNull(PlanFormValidator.validate("30", "175", "85"))
        assertNull(PlanFormValidator.validate("18", "130", "35"))
        assertNull(PlanFormValidator.validate("80", "220", "250"))
        assertNull(PlanFormValidator.validate("30", "175.5", "85,5"))
        assertEquals(85.5, PlanFormValidator.parseNumber("85,5")!!, 0.0001)
        assertEquals(85.5, PlanFormValidator.parseNumber(" 85.5 ")!!, 0.0001)
        assertNull(PlanFormValidator.parseNumber(""))
        assertNull(PlanFormValidator.parseNumber("abc"))
    }

    @Test
    fun formValidator_rejectsOutOfRangeWithArabicMessages() {
        assertTrue(PlanFormValidator.validate("17", "175", "85")!!.contains("السن"))
        assertTrue(PlanFormValidator.validate("81", "175", "85")!!.contains("السن"))
        assertTrue(PlanFormValidator.validate("", "175", "85")!!.contains("السن"))
        assertTrue(PlanFormValidator.validate("30", "100", "85")!!.contains("الطول"))
        assertTrue(PlanFormValidator.validate("30", "175", "30")!!.contains("الوزن"))
        assertTrue(PlanFormValidator.validate("30", "175", "300")!!.contains("الوزن"))
    }
}
