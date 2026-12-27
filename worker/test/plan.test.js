import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan, buildFeaturesPayload, verifyAdminCode, getAdminCode } from "../src/plan.js";
import { ADMIN_ACCESS, ENTITLEMENTS } from "../src/config.js";
import { buildWorkoutWeek, buildProgressionProgram, levelFromActivity, EXERCISES, SPLITS } from "../src/workouts.js";
import { FOODS } from "../src/foods.js";
import { normalizeProfile, calcNutrition } from "../src/nutrition.js";

const base = {
  sex: "male",
  age: 30,
  heightCm: 175,
  weightKg: 85,
  activity: "light",
  goal: "fatLoss",
  daysPerWeek: 3,
  place: "gym",
  preferences: { dislikes: [], mealsPerDay: 3, fasting: "none" },
};

const admin = { adminCode: ADMIN_ACCESS.defaultCode };
const allItems = (meal) => [...meal.items, ...(meal.alternative?.items ?? [])];

test("كود الإدارة الافتراضي يفعّل البريميوم", () => {
  assert.equal(ADMIN_ACCESS.owner, "محمد");
  assert.equal(ADMIN_ACCESS.tier, "premium");
  assert.equal(getAdminCode(), ADMIN_ACCESS.defaultCode);
  assert.equal(verifyAdminCode(ADMIN_ACCESS.defaultCode), true);
  assert.equal(verifyAdminCode("AFIA-WRONG"), false);
  assert.equal(verifyAdminCode(""), false);
  assert.equal(verifyAdminCode(undefined), false);
  assert.equal(verifyAdminCode("CUSTOM-CODE", { ADMIN_CODE: "CUSTOM-CODE" }), true);
  assert.equal(verifyAdminCode(ADMIN_ACCESS.defaultCode, { ADMIN_CODE: "CUSTOM-CODE" }), false);
  assert.equal(getAdminCode({ ADMIN_CODE: "  CUSTOM-CODE " }), "CUSTOM-CODE");
});

test("التقسيم مجاني/بريميوم متسجل في مكان واحد", () => {
  const payload = buildFeaturesPayload();
  assert.equal(payload.free.id, "free");
  assert.equal(payload.premium.id, "premium");
  assert.deepEqual(payload.free.features.map((f) => f.key), ["calculator", "day1_meals", "basic_workout", "weight_tracking"]);
  const keys = payload.premium.features.map((f) => f.key);
  for (const expected of ["meal_plan_7d", "weekly_adjustment", "progressive_workout", "smart_coach", "ramadan_fasting", "weekly_report", "sync"]) {
    assert.ok(keys.includes(expected), expected);
  }
  assert.equal(JSON.stringify(payload).includes(ADMIN_ACCESS.defaultCode), false);
  assert.equal(ENTITLEMENTS.free.features.length, 4);
});

test("الخطة المجانية: يوم واحد أكل + تمرين أساسي، والبريميوم مقفول بمعاينة", () => {
  const plan = buildPlan(base);
  assert.equal(plan.ok, true);
  assert.equal(plan.access.tier, "free");
  assert.equal(plan.access.isAdmin, false);

  assert.equal(plan.free.tier, "free");
  assert.equal(plan.free.day1Meals.meals.length, 3);
  assert.equal(plan.free.workout.days.length, 3);
  assert.equal(plan.free.weightTracking.enabled, true);

  assert.equal(plan.premium.tier, "premium");
  assert.equal(plan.premium.locked, true);
  assert.equal(plan.premium.mealPlan, undefined);
  assert.equal(plan.premium.shoppingList, undefined);
  assert.equal(plan.premium.workoutProgram, undefined);
  assert.ok(plan.premium.preview);
  assert.equal(plan.premium.preview.mealPlanDays.length, 7);
  assert.equal(plan.premium.preview.workoutDays, 3);
  assert.ok(plan.premium.preview.shoppingListItems > 10);
  // مفيش تفاصيل بريميوم مسربة في وضع المجاني
  const freeJson = JSON.stringify(plan);
  assert.equal(freeJson.includes("shoppingList"), true); // موجودة بس جوه preview? نتأكد إنها مش قائمة كاملة
  assert.equal(plan.premium.preview.groups, undefined);
});

test("كود الإدارة يفتح البريميوم كامل في نفس الـ API", () => {
  const plan = buildPlan(base, admin);
  assert.equal(plan.access.tier, "premium");
  assert.equal(plan.access.isAdmin, true);
  assert.equal(plan.premium.locked, false);

  assert.equal(plan.premium.mealPlan.days.length, 7);
  assert.equal(plan.premium.mealPlan.days[0].meals.length, 3);
  assert.ok(plan.premium.shoppingList.groups.length >= 4);
  assert.ok(plan.premium.shoppingList.totalItems > 10);
  assert.equal(plan.premium.workoutProgram.weeks.length, 4);
  assert.ok(plan.premium.weeklyAdjustment.ruleAr.length > 10);
  assert.ok(plan.premium.ramadanMode.tipsAr.length > 0);
  assert.equal(plan.premium.coach.available, false);
  assert.equal(plan.premium.weeklyReport.available, false);
  assert.equal(plan.premium.sync.available, false);
  assert.ok(plan.premium.unreleasedFeatures.length >= 3);

  // المجاني متاح كمان لصاحب البريميوم
  assert.equal(plan.free.day1Meals.meals.length, 3);
  // اليوم الأول في المجاني هو نفسه أول يوم في خطة السبعة
  assert.deepEqual(plan.free.day1Meals, plan.premium.mealPlan.days[0]);
});

test("متغير البيئة ADMIN_CODE بيستبدل الكود الافتراضي", () => {
  const env = { ADMIN_CODE: "MY-SECRET" };
  assert.equal(buildPlan(base, { adminCode: "MY-SECRET", env }).access.tier, "premium");
  assert.equal(buildPlan(base, { adminCode: ADMIN_ACCESS.defaultCode, env }).access.tier, "free");
});

test("الملخص: الأرقام والماكروز والتنبيه الطبي", () => {
  const plan = buildPlan(base);
  assert.equal(plan.summary.bmr, 1799);
  assert.equal(plan.summary.tdee, 2474);
  assert.equal(plan.summary.targetCalories, 1924);
  assert.equal(plan.summary.direction, -1);
  assert.equal(plan.summary.goalLabelAr, "تخسيس دهون");
  assert.equal(plan.summary.macros.proteinG, 153);
  assert.equal(plan.summary.macros.fatG, 68);
  assert.equal(plan.summary.macros.carbsG, 175);
  assert.ok(plan.meta.medicalNotice.includes("دكتور"));
  assert.ok(plan.meta.medicalNotice.includes("مش بديل"));
  assert.equal(plan.meta.app, "afia");
  assert.ok(!Number.isNaN(Date.parse(plan.meta.generatedAt)));
  assert.equal(plan.profile.age, 30);
  assert.equal(plan.profile.preferences.mealsPerDay, 3);
});

test("خطة الأكل: 7 أيام × عدد الوجبات، مكونات بالجرام وبديل لكل وجبة", () => {
  for (const mealsPerDay of [3, 4, 5]) {
    for (const fasting of ["none", "intermittent", "ramadan"]) {
      const input = { ...base, preferences: { dislikes: [], mealsPerDay, fasting } };
      const plan = buildPlan(input, admin);
      const target = plan.summary.targetCalories;
      const days = plan.premium.mealPlan.days;
      assert.equal(days.length, 7);
      for (const day of days) {
        assert.equal(day.meals.length, mealsPerDay, `${mealsPerDay}/${fasting}`);
        const sumKcal = day.meals.reduce((s, m) => s + m.kcal, 0);
        assert.ok(Math.abs(sumKcal - day.totals.kcal) <= 2);
        // إجمالي اليوم قريب من الهدف (±10%)
        assert.ok(Math.abs(day.totals.kcal / target - 1) <= 0.1, `${mealsPerDay}/${fasting} day ${day.day}: ${day.totals.kcal} vs ${target}`);
        for (const meal of day.meals) {
          assert.ok(meal.nameAr.length > 0);
          assert.ok(meal.items.length >= 2);
          assert.ok(meal.alternative, `meal ${meal.titleAr} has no alternative`);
          assert.ok(meal.alternative.items.length >= 2);
          assert.notEqual(meal.alternative.titleAr, meal.titleAr);
          for (const item of [...meal.items, ...meal.alternative.items]) {
            const food = FOODS[item.foodId];
            assert.ok(food, `unknown food ${item.foodId}`);
            assert.ok(item.grams > 0);
            assert.equal(item.grams % food.step, 0, `${item.foodId} ${item.grams} not multiple of ${food.step}`);
            assert.equal(item.unitAr, "جم");
            const f = item.grams / 100;
            assert.equal(item.kcal, Math.round(food.per100.kcal * f));
            assert.ok(item.nameAr.length > 0);
          }
          const altKcal = meal.alternative.items.reduce((s, it) => s + it.kcal, 0);
          assert.ok(Math.abs(altKcal - meal.kcal) / meal.kcal <= 0.2, `alt kcal ${altKcal} vs ${meal.kcal} (${meal.titleAr})`);
        }
      }
    }
  }
});

test("وضع الصيام المتقطع ورمضان بيغيروا أسماء وتوزيع الوجبات", () => {
  const ramadan = buildPlan({ ...base, preferences: { dislikes: [], mealsPerDay: 4, fasting: "ramadan" } }, admin);
  const names = ramadan.premium.mealPlan.days[0].meals.map((m) => m.nameAr);
  assert.equal(names[0], "السحور");
  assert.equal(names[1], "الفطار (بعد المغرب)");
  assert.equal(names.filter((n) => n.startsWith("سناك")).length, 2);
  assert.equal(ramadan.premium.ramadanMode.active, true);
  assert.equal(ramadan.premium.ramadanMode.mode, "ramadan");

  const intermittent = buildPlan({ ...base, preferences: { dislikes: [], mealsPerDay: 3, fasting: "intermittent" } }, admin);
  const namesI = intermittent.premium.mealPlan.days[0].meals.map((m) => m.nameAr);
  assert.equal(namesI[0], "أول وجبة");
  assert.equal(namesI[2], "آخر وجبة");
  assert.equal(namesI.length, 3);
  assert.equal(intermittent.premium.ramadanMode.mode, "intermittent");

  const none = buildPlan(base, admin);
  assert.equal(none.premium.ramadanMode.active, false);
  assert.deepEqual(none.premium.mealPlan.days[0].meals.map((m) => m.nameAr), ["الفطار", "الغدا", "العشا"]);
});

test("قائمة المشتريات: كميات بالجرام/الكجم ومجموعات ومجموع منطقي", () => {
  const plan = buildPlan(base, admin);
  const list = plan.premium.shoppingList;
  assert.ok(list.totalItems > 10);
  const flat = list.groups.flatMap((g) => g.items);
  assert.equal(flat.length, list.totalItems);
  for (const item of flat) {
    assert.ok(item.grams > 0);
    assert.ok(item.displayAr.includes("جم") || item.displayAr.includes("كجم"));
    assert.ok(item.nameAr.length > 0);
  }
  const groups = list.groups.map((g) => g.key);
  assert.deepEqual(groups, ["protein", "dairy", "carbs", "produce", "pantry"].filter((g) => groups.includes(g)));
  // الرز بالوزن النيء أقل من وزنه المطبوخ
  const rice = flat.find((i) => i.foodId === "rice");
  if (rice) assert.ok(rice.grams < 1000);
});

test("الأكلات اللي مش بتحبها بتتشال من وجبات الأسبوع الأساسية", () => {
  const plan = buildPlan({ ...base, preferences: { dislikes: ["سمك", "بيض"], mealsPerDay: 3, fasting: "none" } }, admin);
  const bannedTags = new Set(["fish", "egg"]);
  for (const day of plan.premium.mealPlan.days) {
    for (const meal of day.meals) {
      for (const item of meal.items) {
        const food = FOODS[item.foodId];
        const bad = food.tags.some((t) => bannedTags.has(t));
        assert.equal(bad, false, `${meal.titleAr} contains ${food.nameAr} (day ${day.day})`);
      }
    }
  }
  // البديل موجود حتى مع الاستبعاد
  for (const meal of plan.free.day1Meals.meals) assert.ok(meal.alternative);
});

test("لو كل الأكلات مستبعدة، الخطة تكمل وتوضح ملاحظة", () => {
  const plan = buildPlan({ ...base, preferences: { dislikes: ["فول", "بيض", "ألبان", "فراخ", "لحمة", "سمك", "عدس", "عيش", "خضار", "فاكهة", "شوفان", "مكسرات", "رز", "مكرونة", "بطاطس"], mealsPerDay: 3, fasting: "none" } }, admin);
  assert.equal(plan.premium.mealPlan.days.length, 7);
  assert.ok(plan.free.notes.some((n) => n.includes("مقدرناش نستبعد")));
});

test("الثبات: نفس البيانات بتدي نفس الخطة", () => {
  const a = buildPlan({ ...base, preferences: { dislikes: ["سمك"], mealsPerDay: 4, fasting: "none" } }, admin);
  const b = buildPlan({ ...base, preferences: { dislikes: ["سمك"], mealsPerDay: 4, fasting: "none" } }, admin);
  assert.deepEqual(a.free.day1Meals, b.free.day1Meals);
  assert.deepEqual(a.premium.workoutProgram, b.premium.workoutProgram);
  assert.deepEqual(a.premium.mealPlan, b.premium.mealPlan);
});

test("اختلاف البيانات يغيّر الخطة (مش نفس الأكل كل مرة)", () => {
  const a = buildPlan(base, admin);
  const b = buildPlan({ ...base, weightKg: 95, goal: "muscleGain", activity: "moderate" }, admin);
  assert.notDeepEqual(a.summary, b.summary);
  const titlesA = new Set(a.premium.mealPlan.days.flatMap((d) => d.meals.map((m) => m.titleAr)));
  const titlesB = new Set(b.premium.mealPlan.days.flatMap((d) => d.meals.map((m) => m.titleAr)));
  assert.notDeepEqual([...titlesA], [...titlesB]);
});

test("التعديل الأسبوعي: إعادة الحساب على وزن جديد", () => {
  const plan = buildPlan(base, admin);
  const adj = plan.premium.weeklyAdjustment;
  assert.equal(adj.checkInEveryDays, 7);
  assert.equal(adj.currentTargetCalories, 1924);
  assert.equal(adj.recalculatedForCurrentWeight.weightKg, 85);
  assert.equal(adj.recalculatedForCurrentWeight.targetCalories, 1924);
  assert.ok(adj.stepsAr.length >= 3);
  // الوزن الأدنى يعطي سعرات أقل أو تساوي (مع نفس الهدف)
  const lighter = buildPlan({ ...base, weightKg: 78 }, admin);
  assert.ok(lighter.summary.targetCalories <= plan.summary.targetCalories);
});

test("خطة التمرين: عدد الأيام والمكان والمستوى", () => {
  for (const place of ["home", "gym"]) {
    for (let daysPerWeek = 2; daysPerWeek <= 6; daysPerWeek++) {
      const plan = buildPlan({ ...base, place, daysPerWeek }, admin);
      const workout = plan.free.workout;
      assert.equal(workout.days.length, daysPerWeek);
      assert.equal(workout.place, place);
      assert.equal(workout.daysPerWeek, daysPerWeek);
      const dayNames = workout.days.map((d) => d.dayOfWeekAr);
      assert.equal(new Set(dayNames).size, daysPerWeek);
      for (const day of workout.days) {
        assert.ok(day.titleAr.length > 0);
        assert.ok(day.exercises.length >= 6);
        assert.ok(day.estimatedMinutes >= 30);
        for (const ex of day.exercises) {
          const def = EXERCISES[ex.id];
          assert.ok(def, `unknown exercise ${ex.id}`);
          assert.equal(ex.nameAr, def.nameAr);
          assert.equal(ex.howToAr, def.howToAr);
          assert.ok(ex.altAr.length > 5);
          assert.ok(ex.sets >= 2);
          assert.ok(ex.reps.length > 0);
          assert.ok(ex.restSec >= 30);
        }
      }
      assert.ok(workout.warmupAr.length > 10);
      assert.ok(workout.guidelinesAr.length >= 4);
    }
  }
});

test("خطة البيت مفيهاش أجهزة جيم، وخطة الجيم فيها أجهزة", () => {
  const gymOnly = ["barbell_squat", "leg_press", "bench_press", "lat_pulldown", "pullup", "seated_row", "tricep_pushdown"];
  for (let daysPerWeek = 2; daysPerWeek <= 6; daysPerWeek++) {
    const home = buildWorkoutWeek({ activity: "moderate", goal: "muscleGain", daysPerWeek, place: "home" });
    const gym = buildWorkoutWeek({ activity: "moderate", goal: "muscleGain", daysPerWeek, place: "gym" });
    const homeIds = home.days.flatMap((d) => d.exercises.map((e) => e.id));
    for (const id of homeIds) assert.equal(gymOnly.includes(id), false, `home plan has ${id}`);
    if (daysPerWeek === 3) {
      const gymIds = gym.days.flatMap((d) => d.exercises.map((e) => e.id));
      assert.ok(gymIds.some((id) => gymOnly.includes(id)));
    }
    assert.equal(SPLITS[daysPerWeek].length, daysPerWeek);
  }
});

test("المستوى مشتق من النشاط وبالتعديل المجاميع", () => {
  assert.equal(levelFromActivity("sedentary"), "beginner");
  assert.equal(levelFromActivity("light"), "beginner");
  assert.equal(levelFromActivity("moderate"), "intermediate");
  assert.equal(levelFromActivity("high"), "advanced");

  const beginner = buildWorkoutWeek({ activity: "sedentary", goal: "fatLoss", daysPerWeek: 3, place: "gym" });
  const intermediate = buildWorkoutWeek({ activity: "moderate", goal: "fatLoss", daysPerWeek: 3, place: "gym" });
  const advanced = buildWorkoutWeek({ activity: "high", goal: "fatLoss", daysPerWeek: 3, place: "gym" });
  assert.equal(beginner.levelLabelAr, "مبتدئ");
  assert.equal(intermediate.levelLabelAr, "متوسط");
  assert.equal(advanced.levelLabelAr, "متقدم");
  // أول تمرين (سكوات بالبار): 3 مجاميع في الأساس، 2 للمبتدئ، 4 للمتقدم
  assert.equal(intermediate.days[0].exercises[0].sets, 3);
  assert.equal(beginner.days[0].exercises[0].sets, 2);
  assert.equal(advanced.days[0].exercises[0].sets, 4);
  assert.ok(beginner.guidelinesAr.some((g) => g.includes("مبتدئ")));
});

test("برنامج التقدم التدريجي (بريميوم): 4 أسابيع وقواعد واضحة", () => {
  const workout = buildWorkoutWeek({ activity: "moderate", goal: "muscleGain", daysPerWeek: 4, place: "home" });
  const program = buildProgressionProgram(workout);
  assert.equal(program.weeks.length, 4);
  assert.deepEqual(program.weeks.map((w) => w.week), [1, 2, 3, 4]);
  for (const week of program.weeks) {
    assert.ok(week.titleAr.length > 0);
    assert.ok(week.stepsAr.length >= 2);
  }
  assert.ok(program.progressionRuleAr.includes("2.5"));
  assert.ok(program.deloadAr.includes("أسبوع خفيف"));
  assert.equal(program.levelLabelAr, "متوسط");
});

test("حالات خاصة: الوزن الزايد جدًا وهدف التخسيس والوزن القليل", () => {
  const heavy = buildPlan({ sex: "male", age: 45, heightCm: 170, weightKg: 150, activity: "sedentary", goal: "fatLoss", daysPerWeek: 2, place: "home", preferences: { dislikes: [], mealsPerDay: 4, fasting: "none" } }, admin);
  assert.ok(heavy.summary.bmi > 40);
  assert.ok(heavy.summary.targetCalories >= 1500);
  assert.ok(heavy.summary.weeklyRateKg <= 0.75);
  assert.ok(heavy.summary.weeklyRatePct <= 1);
  assert.equal(heavy.premium.mealPlan.days.length, 7);
  for (const day of heavy.premium.mealPlan.days) {
    assert.ok(Math.abs(day.totals.kcal / heavy.summary.targetCalories - 1) <= 0.1);
  }

  const light = buildPlan({ sex: "female", age: 25, heightCm: 165, weightKg: 45, activity: "light", goal: "fatLoss", daysPerWeek: 3, place: "home", preferences: { dislikes: [], mealsPerDay: 3, fasting: "none" } }, admin);
  assert.equal(light.summary.direction, 0);
  assert.equal(light.summary.targetCalories, light.summary.tdee);
  assert.ok(Math.abs(light.free.day1Meals.totals.kcal / light.summary.targetCalories - 1) <= 0.1);
});

test("كل وجبة ليها هدف سعرات محسوب من نسبة الوجبة", () => {
  const plan = buildPlan({ ...base, preferences: { dislikes: [], mealsPerDay: 4, fasting: "none" } }, admin);
  const day = plan.free.day1Meals;
  assert.deepEqual(day.meals.map((m) => m.sharePct), [25, 35, 15, 25]);
  const sumTargets = day.meals.reduce((s, m) => s + m.targetKcal, 0);
  assert.equal(sumTargets, plan.summary.targetCalories);
  for (const m of day.meals) assert.ok(m.targetKcal > 0);
});

test("calcNutrition المستخدم في الخطة متسق مع الملخص", () => {
  const profile = normalizeProfile(base);
  const { energy, macros } = calcNutrition(profile);
  const plan = buildPlan(base);
  assert.equal(plan.summary.targetCalories, energy.targetCalories);
  assert.equal(plan.summary.macros.proteinG, macros.proteinG);
  assert.equal(plan.summary.macros.carbsG, macros.carbsG);
  assert.equal(plan.summary.macros.fatG, macros.fatG);
});
