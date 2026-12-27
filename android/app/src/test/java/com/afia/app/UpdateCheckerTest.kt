package com.afia.app

import com.afia.app.updates.UpdateChecker
import com.afia.app.updates.UpdateConfig
import com.afia.app.updates.UpdateInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateCheckerTest {

    private val releaseJson = """
        {
          "tag_name": "v0.2",
          "html_url": "https://github.com/mokatroymonk-wq/afia/releases/tag/v0.2",
          "body": "تحسينات بسيطة",
          "assets": [
            {"name": "afia.apk", "browser_download_url": "https://github.com/mokatroymonk-wq/afia/releases/download/v0.2/afia.apk"},
            {"name": "version.json", "browser_download_url": "https://github.com/mokatroymonk-wq/afia/releases/download/v0.2/version.json"}
          ]
        }
    """.trimIndent()

    @Test
    fun config_pointsToTheAfiaRepositoryAndFixedApkLink() {
        assertEquals("mokatroymonk-wq", UpdateConfig.GITHUB_OWNER)
        assertEquals("afia", UpdateConfig.GITHUB_REPO)
        assertEquals("afia.apk", UpdateConfig.APK_ASSET_NAME)
        assertEquals("version.json", UpdateConfig.VERSION_ASSET_NAME)
        assertEquals(
            "https://github.com/mokatroymonk-wq/afia/releases/latest/download/afia.apk",
            UpdateConfig.apkDownloadUrl
        )
        assertEquals(
            "https://api.github.com/repos/mokatroymonk-wq/afia/releases/latest",
            UpdateConfig.releasesUrl
        )
    }

    @Test
    fun parseReleaseJson_findsApkAndVersionJson() {
        val info = UpdateChecker.parseReleaseJson(releaseJson)!!
        assertEquals("0.2", info.versionName)
        assertEquals("https://github.com/mokatroymonk-wq/afia/releases/download/v0.2/afia.apk", info.apkUrl)
        assertEquals("https://github.com/mokatroymonk-wq/afia/releases/download/v0.2/version.json", info.versionJsonUrl)
        assertEquals("تحسينات بسيطة", info.notes)
        assertNull(info.versionCode)
    }

    @Test
    fun parseReleaseJson_acceptsAnyApkWhenOfficialNameIsMissing() {
        val json = """{"tag_name":"v0.3","assets":[{"name":"app-release.apk","browser_download_url":"https://example.test/app.apk"}]}"""
        val info = UpdateChecker.parseReleaseJson(json)!!
        assertEquals("https://example.test/app.apk", info.apkUrl)
        assertEquals("0.3", info.versionName)
        assertNull(info.versionJsonUrl)
    }

    @Test
    fun parseReleaseJson_returnsNullWithoutAnApk() {
        assertNull(UpdateChecker.parseReleaseJson("""{"tag_name":"v0.1","assets":[]}"""))
        assertNull(UpdateChecker.parseReleaseJson("""{"tag_name":"v0.1","assets":[{"name":"version.json","browser_download_url":"https://example.test/version.json"}]}"""))
        assertNull(UpdateChecker.parseReleaseJson("not json"))
        assertNull(UpdateChecker.parseReleaseJson(""))
    }

    @Test
    fun parseVersionJson_readsTheExactVersionCode() {
        val base = UpdateInfo(versionName = "0.2", apkUrl = "https://example.test/afia.apk")
        val updated = UpdateChecker.parseVersionJson(base, """{"versionCode": 2, "versionName": "0.2"}""")!!
        assertEquals(2, updated.versionCode)
        assertEquals("0.2", updated.versionName)

        // لو versionName ناقص، نحتفظ باللي جاي من التاج
        val noName = UpdateChecker.parseVersionJson(base, """{"versionCode": 5}""")!!
        assertEquals(5, noName.versionCode)
        assertEquals("0.2", noName.versionName)

        // ملف غلط أو من غير versionCode
        assertNull(UpdateChecker.parseVersionJson(base, """{"versionName": "0.2"}"""))
        assertNull(UpdateChecker.parseVersionJson(base, """{"versionCode": 0}"""))
        assertNull(UpdateChecker.parseVersionJson(base, "not json"))
        assertNull(UpdateChecker.parseVersionJson(base, ""))
    }

    @Test
    fun versionNameFromTag_stripsTheVPrefix() {
        assertEquals("0.2", UpdateChecker.versionNameFromTag("v0.2"))
        assertEquals("1.10", UpdateChecker.versionNameFromTag("V1.10"))
        assertEquals("0.3", UpdateChecker.versionNameFromTag("release-0.3"))
        assertEquals("0.1", UpdateChecker.versionNameFromTag("0.1"))
    }

    @Test
    fun isNewer_prefersVersionCodeThenFallsBackToNames() {
        assertTrue(UpdateChecker.isNewer(2, "0.2", currentCode = 1, currentName = "0.1"))
        assertFalse(UpdateChecker.isNewer(1, "0.1", currentCode = 1, currentName = "0.1"))
        assertFalse(UpdateChecker.isNewer(1, "0.2", currentCode = 2, currentName = "0.2"))
        // من غير versionCode: نقارن الأسماء
        assertTrue(UpdateChecker.isNewer(null, "0.2", currentCode = 1, currentName = "0.1"))
        assertFalse(UpdateChecker.isNewer(null, "0.1", currentCode = 1, currentName = "0.1"))
        assertTrue(UpdateChecker.isNewer(null, "0.10", currentCode = 1, currentName = "0.9"))
    }

    @Test
    fun compareVersionNames_handlesMultiDigitParts() {
        assertTrue(UpdateChecker.compareVersionNames("0.10", "0.9") > 0)
        assertTrue(UpdateChecker.compareVersionNames("1.0", "0.9") > 0)
        assertEquals(0, UpdateChecker.compareVersionNames("0.1", "0.1.0"))
        assertEquals(0, UpdateChecker.compareVersionNames("v0.1", "0.1"))
        assertTrue(UpdateChecker.compareVersionNames("0.1", "0.2") < 0)
    }

    @Test
    fun shouldCheck_runsAtMostOncePerDay() {
        val day = UpdateConfig.CHECK_INTERVAL_MILLIS
        assertTrue(UpdateChecker.shouldCheck(0L, 1_000L))
        assertTrue(UpdateChecker.shouldCheck(1_000L, 1_000L + day))
        assertFalse(UpdateChecker.shouldCheck(1_000L, 1_000L + day - 1))
        assertFalse(UpdateChecker.shouldCheck(1_000L, 1_000L + 60_000L))
    }

    @Test
    fun fullReleaseFlow_withVersionJsonGivesExactCode() {
        val parsed = UpdateChecker.parseReleaseJson(releaseJson)
        assertNotNull(parsed)
        val withCode = UpdateChecker.parseVersionJson(parsed!!, """{"versionCode": 2, "versionName": "0.2"}""")
        assertNotNull(withCode)
        assertTrue(UpdateChecker.isNewer(withCode!!.versionCode, withCode.versionName, currentCode = 1, currentName = "0.1"))
    }
}
