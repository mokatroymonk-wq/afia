package com.afia.app.updates

import android.content.Context
import com.afia.app.service.AppNotifications
import com.afia.app.service.UpdateService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

/** التحديث شغال في إيه دلوقتي. الشاشات بتقرأ الحالة دي بس. */
sealed interface UpdateState {
    data object Idle : UpdateState
    data object Checking : UpdateState
    data object UpToDate : UpdateState
    data class Available(val info: UpdateInfo) : UpdateState
    data class Downloading(val info: UpdateInfo, val percent: Int) : UpdateState
    data class Ready(val info: UpdateInfo, val versionCode: Int) : UpdateState
    data class Failed(val message: String, val signatureMismatch: Boolean = false) : UpdateState
}

/**
 * التحديث كله من مكان واحد: فحص، تنزيل، فحص الملف، وتسطيب.
 * التنزيل بيشتغل في [UpdateService] (foreground service) عشان يكمّل حتى لو الشاشة مقفولة
 * أو المستخدم خرج من التطبيق، والملف الجزئي بيتحفظ على الجهاز عشان لو الخدمة وقفت لأي سبب
 * التنزيل يكمّل من نفس المكان.
 * الفحص التلقائي بيشتغل مرة في اليوم لما التطبيق يفتح، وبيسكت لو مفيش نت.
 */
object UpdateManager {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val _state = MutableStateFlow<UpdateState>(UpdateState.Idle)
    val state: StateFlow<UpdateState> = _state.asStateFlow()

    private var pendingInfo: UpdateInfo? = null
    private var lastOfferedInfo: UpdateInfo? = null
    private val cancelDownload = AtomicBoolean(false)

    private const val PREFS = "afia_updates"
    private const val KEY_LAST_CHECK = "last_check"
    private const val KEY_PENDING_NAME = "pending_name"
    private const val KEY_PENDING_CODE = "pending_code"
    private const val KEY_PENDING_APK = "pending_apk"
    private const val KEY_PENDING_PAGE = "pending_page"
    private const val KEY_PENDING_NOTES = "pending_notes"
    private const val KEY_PENDING_VERSION_JSON = "pending_version_json"

    fun checkQuietly(context: Context) {
        val app = context.applicationContext
        // تنزيل خلص قبل كده ممكن يكون مستني زر التسطيب.
        restoreReady(app)
        val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val last = prefs.getLong(KEY_LAST_CHECK, 0L)
        val now = System.currentTimeMillis()
        if (!UpdateChecker.shouldCheck(last, now)) return
        // نحفظ الوقت قبل الطلب، عشان الفحص اللي يفشل ما يعيدش كل مرة.
        prefs.edit().putLong(KEY_LAST_CHECK, now).apply()
        check(app, manual = false)
    }

    fun checkNow(context: Context) {
        val app = context.applicationContext
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putLong(KEY_LAST_CHECK, System.currentTimeMillis())
            .apply()
        check(app, manual = true)
    }

    private fun check(app: Context, manual: Boolean) {
        if (_state.value is UpdateState.Downloading) return
        _state.value = UpdateState.Checking
        scope.launch {
            when (val result = UpdateChecker.fetchLatestResult()) {
                FetchResult.Unreachable -> {
                    // الفحص التلقائي بيسكت. الفحص اليدوي يقول الحقيقة من غير ما يلوم النت غلط.
                    _state.value = if (manual) {
                        UpdateState.Failed("مش عارفين نتأكد من التحديثات دلوقتي. جرّب تاني بعد شوية.")
                    } else {
                        UpdateState.Idle
                    }
                }

                FetchResult.NoRelease -> {
                    // مفيش أي إصدار منشور: يعني مفيش تحديث.
                    _state.value = if (manual) UpdateState.UpToDate else UpdateState.Idle
                }

                is FetchResult.Found -> {
                    val info = result.info
                    val pkg = try {
                        app.packageManager.getPackageInfo(app.packageName, 0)
                    } catch (e: Exception) {
                        _state.value = UpdateState.Idle
                        return@launch
                    }
                    val currentCode = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                        pkg.longVersionCode.toInt()
                    } else {
                        @Suppress("DEPRECATION")
                        pkg.versionCode
                    }
                    val currentName = pkg.versionName ?: "0"
                    if (UpdateChecker.isNewer(info.versionCode, info.versionName, currentCode, currentName)) {
                        lastOfferedInfo = info
                        _state.value = UpdateState.Available(info)
                    } else {
                        _state.value = UpdateState.UpToDate
                    }
                }
            }
        }
    }

    fun dismiss() {
        _state.value = UpdateState.Idle
    }

    /** بيبدأ خدمة التنزيل. بتكمّل حتى لو الشاشة مقفولة أو المستخدم خرج من التطبيق. */
    fun download(context: Context, info: UpdateInfo) {
        if (_state.value is UpdateState.Downloading) return
        val app = context.applicationContext
        pendingInfo = info
        lastOfferedInfo = info
        savePending(app, info)
        cancelDownload.set(false)
        _state.value = UpdateState.Downloading(info, 0)
        UpdateService.start(app)
    }

    /** يعيد تنزيل آخر نسخة اتقدمت (بعد ما التنزيل وقف مثلًا) ويكمّل من الجزئي. */
    fun retry(context: Context) {
        val info = lastOfferedInfo ?: pendingInfo ?: loadPending(context.applicationContext)
        if (info == null) {
            checkNow(context)
            return
        }
        if (_state.value is UpdateState.Downloading) return
        download(context, info)
    }

    /**
     * التنزيل نفسه، بيتنادى من [UpdateService]. شغل blocking.
     * بيرجع true لما الملف ينزل ويعدي الفحص، عشان زر التسطيب يفتحه.
     */
    fun downloadHere(context: Context, onProgress: (Int) -> Unit): Boolean {
        val app = context.applicationContext
        val info = pendingInfo ?: loadPending(app) ?: return false
        pendingInfo = info
        val current = _state.value
        if (current !is UpdateState.Downloading) {
            _state.value = UpdateState.Downloading(info, 0)
        }
        val file = ApkUpdater.download(
            context = app,
            info = info,
            isCancelled = { cancelDownload.get() },
            onProgress = { percent ->
                val state = _state.value
                if (state is UpdateState.Downloading) {
                    _state.value = state.copy(percent = percent)
                }
                onProgress(percent)
            }
        )
        if (cancelDownload.get()) {
            clearPending(app)
            _state.value = UpdateState.Idle
            return false
        }
        if (file == null) {
            // الملف الجزئي باقي على الجهاز، فأول ما المستخدم يدوس «جرّب تاني» بيكمّل من مكانه.
            _state.value = UpdateState.Failed(
                "التنزيل وقف قبل ما يخلص. جرّب تاني وهيكمّل من مكانه."
            )
            return false
        }
        return when (val check = ApkUpdater.verify(app, file)) {
            is ApkCheck.Ok -> {
                clearPending(app)
                _state.value = UpdateState.Ready(
                    info.copy(versionName = check.versionName),
                    check.versionCode
                )
                true
            }

            ApkCheck.WrongPackage -> {
                file.delete()
                clearPending(app)
                _state.value = UpdateState.Failed("الملف اللي نزل مش النسخة الصحيحة، فمسحته. جرّب تاني.")
                false
            }

            ApkCheck.OldVersion -> {
                file.delete()
                clearPending(app)
                _state.value = UpdateState.Failed("الملف اللي نزل قديم أو نفس نسختك، فمسحته. جرّب تاني.")
                false
            }

            ApkCheck.WrongSignature -> {
                file.delete()
                clearPending(app)
                _state.value = UpdateState.Failed(
                    "التحديث معمول بتوقيع مختلف، فأندرويد مش هيقدر يسطّبه فوق النسخة الحالية. " +
                        "نزّل النسخة الجديدة من صفحة الإصدارات مرة واحدة، وبعد كده التحديث هيشتغل من جوه التطبيق.",
                    signatureMismatch = true
                )
                false
            }

            ApkCheck.BadFile -> {
                file.delete()
                clearPending(app)
                _state.value = UpdateState.Failed("الملف اللي نزل مش سليم، فمسحته. جرّب تاني.")
                false
            }
        }
    }

    /** بيوقف التنزيل وخدمة التحديث. */
    fun cancel(context: Context) {
        val app = context.applicationContext
        cancelDownload.set(true)
        clearPending(app)
        UpdateService.cancel(app)
        _state.value = UpdateState.Idle
    }

    /** بتتنادى من خدمة التحديث لما تبدأ تقف. */
    fun requestCancel() {
        cancelDownload.set(true)
    }

    fun isCancelled(): Boolean = cancelDownload.get()

    fun clearCancel() {
        cancelDownload.set(false)
    }

    /** فيه تنزيل محفوظ نكمّل عليه؟ (بتستخدمها خدمة التحديث لو أندرويد رجّعها). */
    fun canContinue(context: Context): Boolean =
        !cancelDownload.get() && (pendingInfo != null || loadPending(context.applicationContext) != null)

    fun markFailed() {
        if (cancelDownload.get()) return
        _state.value = UpdateState.Failed("التنزيل وقف قبل ما يخلص. جرّب تاني وهيكمّل من مكانه.")
    }

    /** بيفتح شاشة التسطيب بتاعة أندرويد. بيرجع false لو صلاحية التسطيب لسه مقفولة. */
    fun install(context: Context): Boolean {
        val app = context.applicationContext
        if (ApkUpdater.needsInstallPermission(app)) {
            ApkUpdater.openInstallPermissionSettings(app)
            return false
        }
        return ApkUpdater.installLatest(app)
    }

    fun openReleasePage(context: Context) {
        ApkUpdater.openReleasePage(context.applicationContext)
    }

    /** بعد إعادة فتح التطبيق: ملف نزل قبل كده لسه ينفع. */
    private fun restoreReady(context: Context) {
        if (_state.value is UpdateState.Downloading || _state.value is UpdateState.Ready) return
        val file = ApkUpdater.latestDownload(context) ?: return
        val check = ApkUpdater.verify(context, file)
        if (check is ApkCheck.Ok) {
            clearPending(context)
            _state.value = UpdateState.Ready(
                UpdateInfo(versionName = check.versionName, versionCode = check.versionCode),
                check.versionCode
            )
            AppNotifications.showUpdateReady(context)
        }
    }

    private fun savePending(context: Context, info: UpdateInfo) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PENDING_NAME, info.versionName)
            .putInt(KEY_PENDING_CODE, info.versionCode ?: 0)
            .putString(KEY_PENDING_APK, info.apkUrl)
            .putString(KEY_PENDING_PAGE, info.pageUrl ?: "")
            .putString(KEY_PENDING_NOTES, info.notes ?: "")
            .putString(KEY_PENDING_VERSION_JSON, info.versionJsonUrl ?: "")
            .apply()
    }

    /** التنزيل اللي كان شغال قبل ما أندرويد يقفل الخدمة أو التطبيق. */
    private fun loadPending(context: Context): UpdateInfo? {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val name = prefs.getString(KEY_PENDING_NAME, "").orEmpty()
        val apk = prefs.getString(KEY_PENDING_APK, "").orEmpty()
        if (name.isBlank() || apk.isBlank()) return null
        val code = prefs.getInt(KEY_PENDING_CODE, 0).takeIf { it > 0 }
        return UpdateInfo(
            versionName = name,
            versionCode = code,
            apkUrl = apk,
            pageUrl = prefs.getString(KEY_PENDING_PAGE, "").orEmpty().ifBlank { null },
            notes = prefs.getString(KEY_PENDING_NOTES, "").orEmpty().ifBlank { null },
            versionJsonUrl = prefs.getString(KEY_PENDING_VERSION_JSON, "").orEmpty().ifBlank { null }
        )
    }

    private fun clearPending(context: Context) {
        pendingInfo = null
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_PENDING_NAME)
            .remove(KEY_PENDING_CODE)
            .remove(KEY_PENDING_APK)
            .remove(KEY_PENDING_PAGE)
            .remove(KEY_PENDING_NOTES)
            .remove(KEY_PENDING_VERSION_JSON)
            .apply()
    }
}
