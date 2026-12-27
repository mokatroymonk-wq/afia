import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVITY_LEVELS,
  CALORIE_FLOOR,
  KCAL_PER_KG,
  PROTEIN_PER_KG,
  FAT_PER_KG,
  ValidationError,
  normalizeProfile,
  calcBMR,
  calcTDEE,
  calcBMI,
  calcEnergy,
  calcMacros,
  calcNutrition,
} from "../src/nutrition.js";

const approx = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message ?? ""} expected ${expected} ± ${tolerance}, got ${actual}`);
};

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

test("Mifflin-St Jeor BMR للراجل والست", () => {
  assert.equal(calcBMR({ sex: "male", age: 30, heightCm: 175, weightKg: 85 }), 1799);
  assert.equal(calcBMR({ sex: "male", age: 30, heightCm: 175, weightKg: 85 }), Math.round(10 * 85 + 6.25 * 175 - 5 * 30 + 5));
  assert.equal(calcBMR({ sex: "female", age: 30, heightCm: 165, weightKg: 65 }), 1370);
  assert.equal(calcBMR({ sex: "female", age: 30, heightCm: 165, weightKg: 65 }), Math.round(10 * 65 + 6.25 * 165 - 5 * 30 - 161));
});

test("TDEE بمعاملات النشاط", () => {
  assert.equal(ACTIVITY_LEVELS.sedentary, 1.2);
  assert.equal(ACTIVITY_LEVELS.light, 1.375);
  assert.equal(ACTIVITY_LEVELS.moderate, 1.55);
  assert.equal(ACTIVITY_LEVELS.high, 1.725);
  assert.equal(calcTDEE(1799, "sedentary"), 2159);
  assert.equal(calcTDEE(1799, "light"), 2474);
  assert.equal(calcTDEE(1799, "moderate"), 2788);
  assert.equal(calcTDEE(1799, "high"), 3103);
});

test("BMI وتصنيفه", () => {
  assert.equal(calcBMI(85, 175), 27.8);
  const energy = calcEnergy(base);
  assert.equal(energy.bmi, 27.8);
  assert.equal(energy.bmiLabelAr, "زيادة بسيطة في الوزن");
});

test("تخسيس الدهون: عجز 550 سعرة لنزول 0.5 كجم في الأسبوع", () => {
  const energy = calcEnergy(base);
  assert.equal(energy.bmr, 1799);
  assert.equal(energy.tdee, 2474);
  assert.equal(energy.targetCalories, 1924);
  assert.equal(energy.direction, -1);
  assert.equal(energy.weeklyRateKg, 0.5);
  assert.equal(energy.floorApplied, false);
  assert.ok(energy.weeklyRateKg >= 0.25 && energy.weeklyRateKg <= 0.75);
  assert.ok(energy.weeklyRatePct <= 1);
  assert.equal(energy.maxSafeRateKg, 0.75);
});

test("تثبيت الوزن: السعرات = الاحتياج اليومي", () => {
  const energy = calcEnergy({ ...base, goal: "maintain" });
  assert.equal(energy.targetCalories, energy.tdee);
  assert.equal(energy.direction, 0);
  assert.equal(energy.weeklyRateKg, 0);
  assert.equal(energy.dailyAdjustment, 0);
  assert.ok(energy.notes.some((n) => n.includes("تثبيت")));
});

test("بناء العضل: زيادة 0.25 كجم في الأسبوع", () => {
  const energy = calcEnergy({ ...base, age: 25, heightCm: 180, weightKg: 70, activity: "moderate", goal: "muscleGain" });
  assert.equal(energy.bmr, 1705);
  assert.equal(energy.tdee, 2643);
  assert.equal(energy.targetCalories, 2643 + 275);
  assert.equal(energy.direction, 1);
  approx(energy.weeklyRateKg, (275 * 7) / KCAL_PER_KG, 0.01);
  assert.ok(energy.weeklyRateKg <= 0.75);
});

test("حد 1% من الوزن أسبوعيًا يقلل النزول لو الوزن خفيف", () => {
  const energy = calcEnergy({ ...base, sex: "female", age: 25, heightCm: 155, weightKg: 48, activity: "moderate" });
  assert.equal(energy.tdee, 1803);
  approx(energy.maxSafeRateKg, 0.48, 0.001);
  assert.ok(energy.weeklyRateKg < 0.5 && energy.weeklyRateKg >= 0.25);
  assert.ok(energy.weeklyRateKg <= 48 * 0.01 + 0.001);
  assert.ok(energy.weeklyRatePct <= 1);
  assert.equal(energy.targetCalories, 1275);
});

test("أقل عدد سعرات آمن للستات 1200 وللرجالة 1500", () => {
  const female = calcEnergy({ ...base, sex: "female", age: 50, heightCm: 160, weightKg: 60, activity: "sedentary" });
  assert.equal(CALORIE_FLOOR.female, 1200);
  assert.equal(female.targetCalories, 1200);
  assert.equal(female.floorApplied, true);
  assert.ok(female.weeklyRateKg < 0.25);
  assert.ok(female.weeklyRateKg > 0);
  assert.ok(female.notes.some((n) => n.includes("1200")));

  const male = calcEnergy({ ...base, sex: "male", age: 50, heightCm: 160, weightKg: 60, activity: "sedentary" });
  assert.equal(CALORIE_FLOOR.male, 1500);
  assert.equal(male.targetCalories, 1500);
  assert.equal(male.floorApplied, true);
  assert.ok(male.notes.some((n) => n.includes("1500")));
});

test("لو الاحتياج أقل من الحد الآمن: مفيش عجز", () => {
  const energy = calcEnergy({ ...base, sex: "female", age: 70, heightCm: 140, weightKg: 40, activity: "sedentary" });
  assert.equal(energy.tdee < 1200, true);
  assert.equal(energy.targetCalories, energy.tdee);
  assert.equal(energy.direction, 0);
  assert.equal(energy.floorApplied, true);
  assert.equal(energy.weeklyRateKg, 0);
});

test("وزن أقل من الطبيعي + هدف تخسيس: الخطة تتحول لتثبيت الوزن", () => {
  const energy = calcEnergy({ ...base, sex: "female", age: 25, heightCm: 165, weightKg: 45, activity: "sedentary" });
  assert.ok(energy.bmi < 18.5);
  assert.equal(energy.direction, 0);
  assert.equal(energy.targetCalories, energy.tdee);
  assert.equal(energy.weeklyRateKg, 0);
  assert.ok(energy.notes.some((n) => n.includes("أقل من المعدل الطبيعي")));
});

test("الماكروز: بروتين 1.6-2.2 جم/كجم ودهون 0.8-1 جم/كجم والباقي كارب", () => {
  const energy = calcEnergy(base);
  const macros = calcMacros({ weightKg: 85, targetCalories: energy.targetCalories, goal: "fatLoss", activity: "light" });
  assert.equal(macros.proteinPerKg, 1.8);
  assert.equal(macros.fatPerKg, 0.8);
  assert.equal(macros.proteinG, 153);
  assert.equal(macros.fatG, 68);
  assert.equal(macros.carbsG, 175);
  assert.equal(macros.kcal.protein, 612);
  assert.equal(macros.kcal.fat, 612);
  assert.equal(macros.kcal.carbs, 700);
  approx(macros.kcal.protein + macros.kcal.fat + macros.kcal.carbs, energy.targetCalories, 4);
  assert.ok(macros.proteinG / 85 >= 1.6 && macros.proteinG / 85 <= 2.2);
  assert.ok(macros.fatG / 85 >= 0.8 && macros.fatG / 85 <= 1.0);
  assert.equal(macros.pct.protein + macros.pct.fat + macros.pct.carbs, 100);
});

test("جدول البروتين والدهون داخل الحدود لكل الأهداف ومستويات النشاط", () => {
  for (const goal of Object.keys(PROTEIN_PER_KG)) {
    assert.ok(FAT_PER_KG[goal] >= 0.8 && FAT_PER_KG[goal] <= 1.0);
    for (const activity of Object.keys(ACTIVITY_LEVELS)) {
      const p = PROTEIN_PER_KG[goal][activity];
      assert.ok(p >= 1.6 && p <= 2.2, `${goal}/${activity} = ${p}`);
    }
  }
  const gain = calcMacros({ weightKg: 70, targetCalories: 2900, goal: "muscleGain", activity: "high" });
  assert.equal(gain.proteinPerKg, 2.2);
  assert.equal(gain.fatPerKg, 1.0);
  assert.equal(gain.proteinG, 154);
  assert.equal(gain.fatG, 70);
  const maintain = calcMacros({ weightKg: 70, targetCalories: 2400, goal: "maintain", activity: "sedentary" });
  assert.equal(maintain.proteinPerKg, 1.6);
  assert.equal(maintain.fatPerKg, 0.9);
});

test("الماكروز بتتظبط لو الوزن كبير والسعرات قليلة", () => {
  const macros = calcMacros({ weightKg: 100, targetCalories: 1387, goal: "fatLoss", activity: "sedentary" });
  assert.ok(macros.proteinG < 180);
  assert.ok(macros.carbsG >= 50);
  assert.ok(macros.notes.length > 0);
  approx(macros.kcal.protein + macros.kcal.fat + macros.kcal.carbs, 1387, 15);
  assert.ok(macros.proteinPerKg > 0 && macros.proteinPerKg <= 1.8);
});

test("calcNutrition بترجع الطاقة والماكروز مع بعض", () => {
  const { energy, macros } = calcNutrition(base);
  assert.equal(energy.targetCalories, 1924);
  assert.equal(macros.proteinG, 153);
});

test("normalizeProfile: قيم افتراضية وقبول أرقام نصية", () => {
  const p = normalizeProfile({ ...base, age: "30", weightKg: "85.5", preferences: { dislikes: "سمك، بيض" } });
  assert.equal(p.age, 30);
  assert.equal(p.weightKg, 85.5);
  assert.deepEqual(p.preferences, { dislikes: ["سمك", "بيض"], mealsPerDay: 3, fasting: "none" });
});

test("normalizeProfile: أخطاء واضحة بالعربي للبيانات الغلط", () => {
  assert.throws(() => normalizeProfile(null), (err) => err instanceof ValidationError && err.status === 400 && err.errors.length >= 6);
  const cases = [
    [{ ...base, sex: "other" }, "النوع"],
    [{ ...base, age: 17 }, "السن"],
    [{ ...base, age: 81 }, "السن"],
    [{ ...base, heightCm: 100 }, "الطول"],
    [{ ...base, weightKg: 30 }, "الوزن"],
    [{ ...base, activity: "athlete" }, "النشاط"],
    [{ ...base, goal: "bulk" }, "هدفك"],
    [{ ...base, daysPerWeek: 7 }, "أيام التمرين"],
    [{ ...base, daysPerWeek: 2.5 }, "أيام التمرين"],
    [{ ...base, place: "street" }, "مكان التمرين"],
    [{ ...base, preferences: { mealsPerDay: 2 } }, "عدد الوجبات"],
    [{ ...base, preferences: { fasting: "juice" } }, "الصيام"],
    [{ ...base, preferences: { dislikes: 5 } }, "مش بتحبها"],
  ];
  for (const [input, expected] of cases) {
    assert.throws(
      () => normalizeProfile(input),
      (err) => err instanceof ValidationError && err.errors.some((e) => e.includes(expected)),
      JSON.stringify(input)
    );
  }
});
