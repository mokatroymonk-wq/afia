package com.afia.app.data

/** حاجة واحدة في وجبة: اسم المكوّن وكميته بالجرام وسعراته. */
data class FoodItem(
    val foodId: String,
    val nameAr: String,
    val grams: Int,
    val approxAr: String?,
    val kcal: Int,
    val portionAr: String? = null,
    val portionApprox: Boolean = false
)

/** صنف في دليل «100 جرام قد إيه؟» (من GET /api/foods). */
data class FoodGuideItem(
    val foodId: String,
    val nameAr: String,
    val portionAr: String?,
    val portionApprox: Boolean,
    val kcal: Double,
    val proteinG: Double
)

data class MealAlternative(
    val titleAr: String,
    val kcal: Int,
    val proteinG: Double,
    val items: List<FoodItem>
)

data class Meal(
    val nameAr: String,
    val hintAr: String,
    val titleAr: String,
    val kcal: Int,
    val proteinG: Double,
    val carbsG: Double,
    val fatG: Double,
    val targetKcal: Int,
    val items: List<FoodItem>,
    val alternative: MealAlternative?
)

data class DayTotals(
    val kcal: Int,
    val proteinG: Double,
    val carbsG: Double,
    val fatG: Double
)

data class MealDay(
    val day: Int,
    val labelAr: String,
    val totals: DayTotals,
    val meals: List<Meal>
)

data class Macros(
    val proteinG: Double,
    val fatG: Double,
    val carbsG: Double,
    val proteinPerKg: Double,
    val fatPerKg: Double,
    val proteinPct: Int,
    val carbsPct: Int,
    val fatPct: Int
)

data class Summary(
    val bmr: Int,
    val tdee: Int,
    val bmi: Double,
    val bmiLabelAr: String,
    val targetCalories: Int,
    val goalLabelAr: String,
    val direction: Int,
    val weeklyRateKg: Double,
    val weeklyRatePct: Double,
    val notes: List<String>,
    val macros: Macros
)

/** صورة واحدة من خطوات الحركة (مسارها في أصول الموقع، ونسختها جوه التطبيق exercise_<id>_<n>.jpg). */
data class ExerciseFrame(
    val src: String,
    val labelAr: String
)

data class Exercise(
    val id: String,
    val nameAr: String,
    val focusAr: String,
    val sets: Int,
    val reps: String,
    val restSec: Int,
    val howToAr: String,
    val altAr: String,
    val image: String? = null,
    val frames: List<ExerciseFrame> = emptyList()
)

data class WorkoutDay(
    val index: Int,
    val dayOfWeekAr: String,
    val titleAr: String,
    val focusAr: String,
    val estimatedMinutes: Int,
    val exercises: List<Exercise>
)

data class WorkoutWeek(
    val levelLabelAr: String,
    val placeLabelAr: String,
    val daysPerWeek: Int,
    val warmupAr: String,
    val cooldownAr: String,
    val guidelinesAr: List<String>,
    val days: List<WorkoutDay>
)

data class PremiumFeature(
    val key: String,
    val titleAr: String,
    val available: Boolean
)

/** المعاينة المقفولة اللي بتظهر لغير المشتركين. */
data class PremiumPreview(
    val mealPlanDays: List<String>,
    val shoppingListItems: Int,
    val workoutDays: Int,
    val teaserAr: String
)

data class ShoppingItem(
    val nameAr: String,
    val displayAr: String,
    val approxAr: String?,
    val priceEgp: Double? = null,
    val priceDisplayAr: String? = null,
    val priceSourceAr: String? = null
)

data class ShoppingGroup(
    val nameAr: String,
    val items: List<ShoppingItem>
)

data class ShoppingList(
    val noteAr: String,
    val totalItems: Int,
    val groups: List<ShoppingGroup>,
    val estimatedTotalEgp: Double? = null,
    val estimatedTotalDisplayAr: String? = null,
    val priceNoteAr: String? = null,
    val pricesUpdatedAt: String? = null,
    val pricesUpdatedAr: String? = null,
    val pricesUpdatedDisplayAr: String? = null,
    val pricesStale: Boolean = false,
    val pricesStaleNoteAr: String? = null
)

data class ProgramWeek(
    val week: Int,
    val titleAr: String,
    val summaryAr: String,
    val stepsAr: List<String>
)

data class WorkoutProgram(
    val titleAr: String,
    val noteAr: String,
    val weeks: List<ProgramWeek>,
    val progressionRuleAr: String,
    val deloadAr: String,
    val tipsAr: List<String>
)

data class WeeklyAdjustment(
    val titleAr: String,
    val ruleAr: String,
    val stepsAr: List<String>,
    val newWeightKg: Double,
    val newTargetCalories: Int,
    val newProteinG: Double,
    val newCarbsG: Double,
    val newFatG: Double
)

data class FastingMode(
    val active: Boolean,
    val titleAr: String,
    val tipsAr: List<String>
)

data class PremiumInfo(
    val locked: Boolean,
    val features: List<PremiumFeature>,
    val preview: PremiumPreview?,
    val mealPlanDays: List<MealDay>,
    val mealPlanTitleAr: String,
    val shoppingList: ShoppingList?,
    val workoutProgram: WorkoutProgram?,
    val weeklyAdjustment: WeeklyAdjustment?,
    val ramadanMode: FastingMode?,
    val unreleasedFeatures: List<String>
)

/** الخطة كاملة زي ما راجعة من /api/plan. */
data class Plan(
    val tier: String,
    val isAdmin: Boolean,
    val summary: Summary,
    val day1: MealDay,
    val day1Notes: List<String>,
    val workout: WorkoutWeek,
    val premium: PremiumInfo,
    val medicalNotice: String,
    val disclaimer: String,
    val rawJson: String
) {
    val isPremium: Boolean get() = tier == "premium" && !premium.locked
}
