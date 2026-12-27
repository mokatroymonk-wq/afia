package com.afia.app.updates

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** نتيجة فحص الملف اللي نزل. */
sealed interface ApkCheck {
    data class Ok(val versionCode: Int, val versionName: String) : ApkCheck
    data object WrongPackage : ApkCheck
    data object OldVersion : ApkCheck
    data object WrongSignature : ApkCheck
    data object BadFile : ApkCheck
}

/**
 * بينزّل نسخة جديدة ويفتح شاشة التسطيب بتاعة أندرويد. المستخدم هو اللي يوافق على التسطيب.
 * التنزيل قابل للاستكمال: الملف الجزئي (.part) بيفضل موجود لو النت قطع أو التطبيق اتقفل،
 * وأول ما التنزيل يكمل بيتفحص (نفس التطبيق، نسخة أحدث، ونفس التوقيع).
 */
object ApkUpdater {

    fun downloadDir(context: Context): File {
        val base = context.getExternalFilesDir(null) ?: context.filesDir
        return File(base, "updates").apply { mkdirs() }
    }

    /** أحدث ملف APK نزل، لو موجود. */
    fun latestDownload(context: Context): File? =
        downloadDir(context).listFiles()
            ?.filter { it.name.endsWith(".apk") }
            ?.maxByOrNull { it.lastModified() }

    /** بيفتح شاشة التسطيب على أحدث ملف نزل. */
    fun installLatest(context: Context): Boolean {
        val file = latestDownload(context) ?: return false
        return install(context, file)
    }

    /**
     * تنزيل blocking مع نسبة التقدم والإلغاء. يتنادى من thread في الخلفية.
     * بيكمّل من الملف الجزئي لو موجود، وبيعيد المحاولة لو حصلت مشكلة شبكة مؤقتة.
     * بيرجع ملف الـ APK، أو null لو التنزيل فشل أو اتلغى.
     */
    fun download(
        context: Context,
        info: UpdateInfo,
        isCancelled: () -> Boolean = { false },
        onProgress: (Int) -> Unit = {}
    ): File? {
        val dir = downloadDir(context)
        val target = File(dir, "afia-${info.versionName}.apk")
        val part = File(dir, "${target.name}.part")

        var failedAttempts = 0
        while (true) {
            if (isCancelled()) {
                part.delete()
                return null
            }
            val ok = try {
                downloadAttempt(info, part, isCancelled, onProgress)
            } catch (e: Throwable) {
                false
            }
            if (ok) break
            if (isCancelled()) {
                part.delete()
                return null
            }
            failedAttempts++
            if (!DownloadMath.shouldRetry(failedAttempts)) return null
            // نستنى شوية قبل ما نجرّب تاني، والملف الجزئي باقي مكانه عشان نكمّل منه.
            try {
                Thread.sleep(1_500L * failedAttempts)
            } catch (e: InterruptedException) {
                if (isCancelled()) {
                    part.delete()
                    return null
                }
            }
        }

        if (!part.isFile || part.length() <= 0L) {
            part.delete()
            return null
        }
        if (target.exists()) target.delete()
        if (!part.renameTo(target)) {
            // نادرًا rename بيفشل على بعض الأجهزة: ننسخ ونمسح.
            try {
                part.copyTo(target, overwrite = true)
                part.delete()
            } catch (e: Throwable) {
                part.delete()
                return null
            }
        }
        // نمسح أي نسخ قديمة أو أجزاء لنسخ تانية.
        dir.listFiles()?.forEach {
            if (it != target && (it.name.endsWith(".apk") || it.name.endsWith(".part"))) {
                try {
                    it.delete()
                } catch (_: Exception) {
                }
            }
        }
        onProgress(100)
        return target
    }

    /**
     * محاولة تنزيل واحدة: بتستكمل من الملف الجزئي لو موجود (HTTP Range).
     * بترجع true لو الملف كمل، وfalse لو محتاجين نجرّب تاني (والجزئي بيفضل زي ما هو).
     */
    private fun downloadAttempt(
        info: UpdateInfo,
        part: File,
        isCancelled: () -> Boolean,
        onProgress: (Int) -> Unit
    ): Boolean {
        var existing = if (part.isFile) part.length() else 0L
        var connection: HttpURLConnection? = null
        try {
            var url = URL(info.apkUrl)
            var hops = 0
            var code = 0
            while (hops <= 5) {
                val current = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20_000
                    readTimeout = 60_000
                    instanceFollowRedirects = false
                    setRequestProperty("User-Agent", "Afia-Android")
                    DownloadMath.rangeHeader(existing)?.let { setRequestProperty("Range", it) }
                }
                connection = current
                code = current.responseCode
                if (code in 300..399) {
                    val location = current.getHeaderField("Location") ?: break
                    current.disconnect()
                    url = URL(location)
                    hops++
                    continue
                }
                break
            }
            val active = connection
            if (active == null) return false

            var append = false
            var expectedTotal = -1L
            when (code) {
                206 -> {
                    // السيرفر رجّع الجزء المطلوب: نتأكد إنه فعلاً بيكمّل من نفس المكان.
                    val start = DownloadMath.parseContentRangeStart(active.getHeaderField("Content-Range"))
                    if (start == null || start != existing) {
                        // حاجة مش متوافقة: نمسح الجزئي ونبدأ من الأول في المحاولة الجاية.
                        active.disconnect()
                        part.delete()
                        return false
                    }
                    append = true
                    val total = DownloadMath.parseContentRangeTotal(active.getHeaderField("Content-Range"))
                    expectedTotal = total ?: -1L
                }
                200 -> {
                    // السيرفر مش بيدعم الاستكمال أو مفيش جزء سابق: نبدأ من الأول.
                    append = false
                    existing = 0L
                    expectedTotal = active.contentLengthLong
                }
                416 -> {
                    // الجزئي عندنا أكبر من الملف اللي على السيرفر: نمسحه ونبدأ من الأول.
                    active.disconnect()
                    part.delete()
                    return false
                }
                else -> {
                    // 403/404/5xx/انقطاع: المحاولة الجاية هتكمّل من نفس الجزئي.
                    return false
                }
            }

            var copied = existing
            var lastPercent = -1
            FileOutputStream(part, append).use { output ->
                active.inputStream.use { input ->
                    val buffer = ByteArray(128 * 1024)
                    while (true) {
                        if (isCancelled()) return false
                        val read = input.read(buffer)
                        if (read < 0) break
                        output.write(buffer, 0, read)
                        copied += read
                        if (expectedTotal > 0) {
                            val percent = DownloadMath.percent(copied, expectedTotal)
                            if (percent != lastPercent) {
                                lastPercent = percent
                                onProgress(percent)
                            }
                        }
                    }
                    output.flush()
                }
            }
            if (isCancelled()) return false
            // لو النت قطع في النص، الملف هيفضل ناقص: نرجع false عشان نكمّل.
            return DownloadMath.isComplete(copied, expectedTotal)
        } catch (error: Throwable) {
            // أي مشكلة شبكة: الجزئي بيفضل مكانه، والمحاولة الجاية تكمّل منه.
            return false
        } finally {
            try {
                connection?.disconnect()
            } catch (_: Exception) {
            }
        }
    }

    /** بيفحص اسم التطبيق ورقم النسخة والتوقيع بتاع ملف الـ APK اللي نزل. */
    fun verify(context: Context, file: File): ApkCheck {
        val pm = context.packageManager
        val flags = signatureFlags()
        val info = try {
            pm.getPackageArchiveInfo(file.absolutePath, flags)
        } catch (e: Exception) {
            null
        } ?: return ApkCheck.BadFile

        val packageName = info.packageName ?: return ApkCheck.BadFile
        if (packageName != context.packageName) return ApkCheck.WrongPackage

        val remoteCode = longVersionCode(info)
        val installed = try {
            pm.getPackageInfo(context.packageName, flags)
        } catch (e: Exception) {
            return ApkCheck.BadFile
        }
        if (remoteCode <= longVersionCode(installed)) return ApkCheck.OldVersion
        if (!sameSignature(signersOf(installed), signersOf(info))) return ApkCheck.WrongSignature

        val name = info.versionName ?: "0"
        return ApkCheck.Ok(remoteCode, name)
    }

    /** التطبيق محتاج المستخدم يسمح بـ«تسطيب تطبيقات غير معروفة» الأول؟ */
    fun needsInstallPermission(context: Context): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()

    fun openInstallPermissionSettings(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    /** بيفتح شاشة التسطيب بتاعة أندرويد على الملف اللي نزل. */
    fun install(context: Context, file: File): Boolean {
        return try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (e: Exception) {
            false
        }
    }

    fun openReleasePage(context: Context) {
        try {
            context.startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse(UpdateConfig.releasesPageUrl))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        } catch (_: Exception) {
        }
    }

    private fun signatureFlags(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            @Suppress("DEPRECATION")
            PackageManager.GET_SIGNATURES
        }

    private fun longVersionCode(info: PackageInfo): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            info.longVersionCode.toInt()
        } else {
            @Suppress("DEPRECATION")
            info.versionCode
        }

    /** بصمات التوقيع للتطبيق أو للـ APK (بتشتغل مع أنظمة التوقيع القديمة والجديدة). */
    private fun signersOf(info: PackageInfo): List<ByteArray> {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val signing = info.signingInfo ?: return emptyList()
            val certs = if (signing.hasMultipleSigners()) {
                signing.apkContentsSigners
            } else {
                signing.signingCertificateHistory
            }
            return certs?.map { it.toByteArray() } ?: emptyList()
        }
        @Suppress("DEPRECATION")
        return info.signatures?.map { it.toByteArray() } ?: emptyList()
    }

    private fun sameSignature(installed: List<ByteArray>, apk: List<ByteArray>): Boolean {
        if (installed.isEmpty() || apk.isEmpty()) return false
        return installed.any { a -> apk.any { b -> MessageDigest.isEqual(a, b) } }
    }
}
