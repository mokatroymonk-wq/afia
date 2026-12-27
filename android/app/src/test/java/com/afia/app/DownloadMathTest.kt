package com.afia.app

import com.afia.app.updates.DownloadMath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DownloadMathTest {

    @Test
    fun rangeHeader_asksToResumeFromTheNextByte() {
        assertNull(DownloadMath.rangeHeader(0))
        assertNull(DownloadMath.rangeHeader(-5))
        assertEquals("bytes=1024-", DownloadMath.rangeHeader(1024))
        assertEquals("bytes=1-", DownloadMath.rangeHeader(1))
    }

    @Test
    fun parseContentRange_readsStartAndTotal() {
        assertEquals(1000L, DownloadMath.parseContentRangeStart("bytes 1000-1999/2000"))
        assertEquals(2000L, DownloadMath.parseContentRangeTotal("bytes 1000-1999/2000"))
        assertEquals(0L, DownloadMath.parseContentRangeStart("bytes 0-99/100"))
        assertNull(DownloadMath.parseContentRangeTotal("bytes 1000-1999/*"))
        assertNull(DownloadMath.parseContentRangeStart("bytes */2000"))
        assertNull(DownloadMath.parseContentRangeStart(null))
        assertNull(DownloadMath.parseContentRangeStart("garbage"))
    }

    @Test
    fun isComplete_onlyAcceptsTheWholeFile() {
        assertTrue(DownloadMath.isComplete(2000, 2000))
        assertTrue(DownloadMath.isComplete(2500, 2000))
        // الملف ناقص: لازم نكمّل مش نقبل APK مقطوع
        assertFalse(DownloadMath.isComplete(1999, 2000))
        assertFalse(DownloadMath.isComplete(0, 2000))
        // الحجم مش معروف: نقبل طالما نزلت بايتات
        assertTrue(DownloadMath.isComplete(500, -1))
        assertFalse(DownloadMath.isComplete(0, -1))
    }

    @Test
    fun percent_isClampedBetweenZeroAndHundred() {
        assertEquals(0, DownloadMath.percent(0, 1000))
        assertEquals(50, DownloadMath.percent(500, 1000))
        assertEquals(100, DownloadMath.percent(1000, 1000))
        assertEquals(100, DownloadMath.percent(1500, 1000))
        assertEquals(0, DownloadMath.percent(500, 0))
    }

    @Test
    fun retry_stopsAfterMaxAttempts() {
        assertTrue(DownloadMath.shouldRetry(1))
        assertTrue(DownloadMath.shouldRetry(DownloadMath.MAX_ATTEMPTS - 1))
        assertFalse(DownloadMath.shouldRetry(DownloadMath.MAX_ATTEMPTS))
        assertFalse(DownloadMath.shouldRetry(DownloadMath.MAX_ATTEMPTS + 1))
    }
}
