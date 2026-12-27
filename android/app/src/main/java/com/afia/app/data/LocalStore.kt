package com.afia.app.data

import android.content.Context
import com.afia.app.domain.WeightEntry
import com.afia.app.domain.WeightLog

/** كل حاجة محفوظة على الجهاز: شاشة البداية، آخر بيانات، آخر خطة، كود التجربة، والوزن. */
class LocalStore private constructor(context: Context) {
    private val prefs = context.applicationContext
        .getSharedPreferences("afia_store", Context.MODE_PRIVATE)

    fun isOnboardingDone(): Boolean = prefs.getBoolean(KEY_ONBOARDED, false)

    fun setOnboardingDone() {
        prefs.edit().putBoolean(KEY_ONBOARDED, true).apply()
    }

    fun loadPayload(): PlanPayload {
        val saved = PlanPayload.parse(prefs.getString(KEY_PAYLOAD, null))
        if (saved != null) return saved
        // أول مرة: نبدأ بوزن المستخدم لو سجله قبل كده، وإلا القيم الافتراضية.
        val lastWeight = loadWeights().lastOrNull()?.kg
        return if (lastWeight != null) PlanPayload(weightKg = lastWeight) else PlanPayload()
    }

    fun savePayload(payload: PlanPayload) {
        prefs.edit().putString(KEY_PAYLOAD, payload.toJson()).apply()
    }

    fun loadPlan(): Plan? {
        val raw = prefs.getString(KEY_PLAN, null) ?: return null
        return try {
            PlanParser.parse(raw)
        } catch (e: Exception) {
            null
        }
    }

    fun savePlan(rawJson: String) {
        prefs.edit().putString(KEY_PLAN, rawJson).apply()
    }

    var unlockCode: String
        get() = prefs.getString(KEY_UNLOCK, "") ?: ""
        set(value) = prefs.edit().putString(KEY_UNLOCK, value.trim()).apply()

    fun loadWeights(): List<WeightEntry> = WeightLog.parse(prefs.getString(KEY_WEIGHTS, null))

    fun saveWeights(entries: List<WeightEntry>) {
        prefs.edit().putString(KEY_WEIGHTS, WeightLog.serialize(entries)).apply()
    }

    companion object {
        private const val PREFS = "afia_store"
        private const val KEY_ONBOARDED = "onboarding_done"
        private const val KEY_PAYLOAD = "payload"
        private const val KEY_PLAN = "plan"
        private const val KEY_UNLOCK = "unlock_code"
        private const val KEY_WEIGHTS = "weights_v1"

        @Volatile
        private var instance: LocalStore? = null

        fun get(context: Context): LocalStore =
            instance ?: synchronized(this) {
                instance ?: LocalStore(context.applicationContext).also { instance = it }
            }
    }
}
