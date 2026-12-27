package com.afia.app.updates

/**
 * المكان الوحيد اللي فيه اسم الريبو اللي التحديثات بتتنزل منه.
 * كل إصدار جديد بيتنشر هناك بيتعرض جوه التطبيق.
 */
object UpdateConfig {
    const val GITHUB_OWNER = "mokatroymonk-wq"
    const val GITHUB_REPO = "afia"

    val releasesUrl: String
        get() = "https://api.github.com/repos/$GITHUB_OWNER/$GITHUB_REPO/releases/latest"

    val releasesPageUrl: String
        get() = "https://github.com/$GITHUB_OWNER/$GITHUB_REPO/releases/latest"

    /** لينك التحميل الثابت: https://github.com/mokatroymonk-wq/afia/releases/latest/download/afia.apk */
    val apkDownloadUrl: String
        get() = "https://github.com/$GITHUB_OWNER/$GITHUB_REPO/releases/latest/download/$APK_ASSET_NAME"

    /** اسم ملف الـ APK جوه الإصدار. */
    const val APK_ASSET_NAME = "afia.apk"

    /** ملف JSON صغير جوه الإصدار فيه رقم النسخة بالظبط. */
    const val VERSION_ASSET_NAME = "version.json"

    /** الفحص التلقائي: كل 24 ساعة. */
    const val CHECK_INTERVAL_MILLIS = 24L * 60L * 60L * 1000L
}
