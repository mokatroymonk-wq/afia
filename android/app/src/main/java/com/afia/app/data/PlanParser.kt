package com.afia.app.data

import org.json.JSONObject

class PlanParseException(message: String) : Exception(message)

/** قراءة رد /api/plan من غير أي مكتبة إضافية. */
object PlanParser {
    const val UNEXPECTED = "السيرفر رجّع رد مش مفهوم. جرّب تاني."

    fun parse(json: String): Plan {
        val root = try {
            JSONObject(json)
        } catch (e: Exception) {
            throw PlanParseException(UNEXPECTED)
        }
        if (!root.optBoolean("ok", false)) {
            val errors = root.arr("errors")?.strings().orEmpty().joinToString(" ")
            val message = errors.ifBlank { root.str("error").trim() }.ifBlank { UNEXPECTED }
            throw PlanParseException(message)
        }
        try {
            val access = root.obj("access") ?: throw PlanParseException(UNEXPECTED)
            val free = root.obj("free") ?: throw PlanParseException(UNEXPECTED)
            val meta = root.obj("meta") ?: JSONObject()
            val summary = root.obj("summary") ?: throw PlanParseException(UNEXPECTED)
            val day1 = free.obj("day1Meals") ?: throw PlanParseException(UNEXPECTED)
            val workout = free.obj("workout") ?: throw PlanParseException(UNEXPECTED)
            val premium = root.obj("premium") ?: JSONObject()
            return Plan(
                tier = access.str("tier", "free"),
                isAdmin = access.optBoolean("isAdmin", false),
                summary = parseSummary(summary),
                day1 = parseDay(day1),
                day1Notes = free.arr("notes")?.strings().orEmpty(),
                workout = parseWorkout(workout),
                premium = parsePremium(premium),
                medicalNotice = meta.str("medicalNotice"),
                disclaimer = meta.str("disclaimer"),
                rawJson = json
            )
        } catch (e: PlanParseException) {
            throw e
        } catch (e: Exception) {
            throw PlanParseException(UNEXPECTED)
        }
    }

    private fun parseSummary(obj: JSONObject): Summary {
        val macrosObj = obj.obj("macros") ?: JSONObject()
        val pct = macrosObj.obj("pct") ?: JSONObject()
        return Summary(
            bmr = obj.int("bmr"),
            tdee = obj.int("tdee"),
            bmi = obj.dbl("bmi"),
            bmiLabelAr = obj.str("bmiLabelAr"),
            targetCalories = obj.int("targetCalories"),
            goalLabelAr = obj.str("goalLabelAr"),
            direction = obj.int("direction"),
            weeklyRateKg = obj.dbl("weeklyRateKg"),
            weeklyRatePct = obj.dbl("weeklyRatePct"),
            notes = obj.arr("notes")?.strings().orEmpty(),
            macros = Macros(
                proteinG = macrosObj.dbl("proteinG"),
                fatG = macrosObj.dbl("fatG"),
                carbsG = macrosObj.dbl("carbsG"),
                proteinPerKg = macrosObj.dbl("proteinPerKg"),
                fatPerKg = macrosObj.dbl("fatPerKg"),
                proteinPct = pct.int("protein"),
                carbsPct = pct.int("carbs"),
                fatPct = pct.int("fat")
            )
        )
    }

    private fun parseItems(meal: JSONObject): List<FoodItem> =
        meal.arr("items").objects().map { item ->
            FoodItem(
                foodId = item.str("foodId"),
                nameAr = item.str("nameAr"),
                grams = item.int("grams"),
                approxAr = if (item.isNull("approxAr")) null else item.str("approxAr").ifBlank { null },
                kcal = item.int("kcal"),
                portionAr = if (item.isNull("portionAr")) null else item.str("portionAr").ifBlank { null },
                portionApprox = item.optBoolean("portionApprox", false)
            )
        }

    private fun parseMeal(obj: JSONObject): Meal {
        val altObj = obj.obj("alternative")
        val alternative = altObj?.let {
            MealAlternative(
                titleAr = it.str("titleAr"),
                kcal = it.int("kcal"),
                proteinG = it.dbl("proteinG"),
                items = parseItems(it)
            )
        }
        return Meal(
            nameAr = obj.str("nameAr"),
            hintAr = obj.str("hintAr"),
            titleAr = obj.str("titleAr"),
            kcal = obj.int("kcal"),
            proteinG = obj.dbl("proteinG"),
            carbsG = obj.dbl("carbsG"),
            fatG = obj.dbl("fatG"),
            targetKcal = obj.int("targetKcal"),
            items = parseItems(obj),
            alternative = alternative
        )
    }

    private fun parseDay(obj: JSONObject): MealDay {
        val totals = obj.obj("totals") ?: JSONObject()
        return MealDay(
            day = obj.int("day"),
            labelAr = obj.str("labelAr"),
            totals = DayTotals(
                kcal = totals.int("kcal"),
                proteinG = totals.dbl("proteinG"),
                carbsG = totals.dbl("carbsG"),
                fatG = totals.dbl("fatG")
            ),
            meals = obj.arr("meals").objects().map { parseMeal(it) }
        )
    }

    private fun parseWorkout(obj: JSONObject): WorkoutWeek {
        val days = obj.arr("days").objects().map { day ->
            WorkoutDay(
                index = day.int("index"),
                dayOfWeekAr = day.str("dayOfWeekAr"),
                titleAr = day.str("titleAr"),
                focusAr = day.str("focusAr"),
                estimatedMinutes = day.int("estimatedMinutes"),
                exercises = day.arr("exercises").objects().map { ex ->
                    Exercise(
                        id = ex.str("id"),
                        nameAr = ex.str("nameAr"),
                        focusAr = ex.str("focusAr"),
                        sets = ex.int("sets"),
                        reps = ex.str("reps"),
                        restSec = ex.int("restSec"),
                        howToAr = ex.str("howToAr"),
                        altAr = ex.str("altAr"),
                        image = if (ex.isNull("image")) null else ex.str("image").ifBlank { null },
                        frames = ex.arr("frames").objects().map { f ->
                            ExerciseFrame(src = f.str("src"), labelAr = f.str("labelAr"))
                        }
                    )
                }
            )
        }
        return WorkoutWeek(
            levelLabelAr = obj.str("levelLabelAr"),
            placeLabelAr = obj.str("placeLabelAr"),
            daysPerWeek = obj.int("daysPerWeek"),
            warmupAr = obj.str("warmupAr"),
            cooldownAr = obj.str("cooldownAr"),
            guidelinesAr = obj.arr("guidelinesAr")?.strings().orEmpty(),
            days = days
        )
    }

    private fun parsePremium(obj: JSONObject): PremiumInfo {
        val locked = obj.optBoolean("locked", true)
        val features = obj.arr("features").objects().map { f ->
            PremiumFeature(
                key = f.str("key"),
                titleAr = f.str("titleAr"),
                available = f.optBoolean("available", true)
            )
        }
        if (locked) {
            val p = obj.obj("preview")
            val preview = PremiumPreview(
                mealPlanDays = p?.arr("mealPlanDays").objects().map { it.str("labelAr") }.orEmpty(),
                shoppingListItems = p?.int("shoppingListItems") ?: 0,
                workoutDays = p?.int("workoutDays") ?: 0,
                teaserAr = p?.str("teaserAr").orEmpty()
            )
            return PremiumInfo(
                locked = true,
                features = features,
                preview = preview,
                mealPlanDays = emptyList(),
                mealPlanTitleAr = "",
                shoppingList = null,
                workoutProgram = null,
                weeklyAdjustment = null,
                ramadanMode = null,
                unreleasedFeatures = emptyList()
            )
        }

        val mealPlan = obj.obj("mealPlan")
        val shopping = obj.obj("shoppingList")
        val program = obj.obj("workoutProgram")
        val adjustment = obj.obj("weeklyAdjustment")
        val fasting = obj.obj("ramadanMode")

        return PremiumInfo(
            locked = false,
            features = features,
            preview = null,
            mealPlanTitleAr = mealPlan?.str("titleAr").orEmpty(),
            mealPlanDays = mealPlan?.arr("days").objects().map { parseDay(it) }.orEmpty(),
            shoppingList = shopping?.let { s ->
                ShoppingList(
                    noteAr = s.str("noteAr"),
                    totalItems = s.int("totalItems"),
                    estimatedTotalEgp = if (s.isNull("estimatedTotalEgp")) null else s.optDouble("estimatedTotalEgp").takeIf { !it.isNaN() },
                    estimatedTotalDisplayAr = s.str("estimatedTotalDisplayAr").ifBlank { null },
                    priceNoteAr = s.str("priceNoteAr").ifBlank { null },
                    pricesUpdatedAt = s.str("pricesUpdatedAt").ifBlank { null },
                    pricesUpdatedAr = s.str("pricesUpdatedAr").ifBlank { null },
                    pricesUpdatedDisplayAr = s.str("pricesUpdatedDisplayAr").ifBlank { null },
                    pricesStale = s.optBoolean("pricesStale", false),
                    pricesStaleNoteAr = s.str("pricesStaleNoteAr").ifBlank { null },
                    groups = s.arr("groups").objects().map { g ->
                        ShoppingGroup(
                            nameAr = g.str("nameAr"),
                            items = g.arr("items").objects().map { item ->
                                ShoppingItem(
                                    nameAr = item.str("nameAr"),
                                    displayAr = item.str("displayAr"),
                                    approxAr = if (item.isNull("approxAr")) null else item.str("approxAr").ifBlank { null },
                                    priceEgp = if (item.isNull("priceEgp")) null else item.optDouble("priceEgp").takeIf { !it.isNaN() },
                                    priceDisplayAr = item.str("priceDisplayAr").ifBlank { null },
                                    priceSourceAr = item.str("priceSourceAr").ifBlank { null }
                                )
                            }
                        )
                    }
                )
            },
            workoutProgram = program?.let { w ->
                WorkoutProgram(
                    titleAr = w.str("titleAr"),
                    noteAr = w.str("noteAr"),
                    weeks = w.arr("weeks").objects().map { week ->
                        ProgramWeek(
                            week = week.int("week"),
                            titleAr = week.str("titleAr"),
                            summaryAr = week.str("summaryAr"),
                            stepsAr = week.arr("stepsAr")?.strings().orEmpty()
                        )
                    },
                    progressionRuleAr = w.str("progressionRuleAr"),
                    deloadAr = w.str("deloadAr"),
                    tipsAr = w.arr("tipsAr")?.strings().orEmpty()
                )
            },
            weeklyAdjustment = adjustment?.let { a ->
                val re = a.obj("recalculatedForCurrentWeight") ?: JSONObject()
                val m = re.obj("macros") ?: JSONObject()
                WeeklyAdjustment(
                    titleAr = a.str("titleAr"),
                    ruleAr = a.str("ruleAr"),
                    stepsAr = a.arr("stepsAr")?.strings().orEmpty(),
                    newWeightKg = re.dbl("weightKg"),
                    newTargetCalories = re.int("targetCalories"),
                    newProteinG = m.dbl("proteinG"),
                    newCarbsG = m.dbl("carbsG"),
                    newFatG = m.dbl("fatG")
                )
            },
            ramadanMode = fasting?.let { f ->
                FastingMode(
                    active = f.optBoolean("active", false),
                    titleAr = f.str("titleAr"),
                    tipsAr = f.arr("tipsAr")?.strings().orEmpty()
                )
            },
            unreleasedFeatures = obj.arr("unreleasedFeatures").objects().map { it.str("titleAr") }.filter { it.isNotBlank() }
        )
    }
}
