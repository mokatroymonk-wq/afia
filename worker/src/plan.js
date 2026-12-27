// تجميع الخطة الكاملة: أرقام الطاقة + الماكروز + الأكل + التمرين، وتقسيمها لمجاني وبريميوم.

import { ADMIN_ACCESS, ENTITLEMENTS, MEDICAL_NOTICE, DISCLAIMER } from "./config.js";
import { normalizeProfile, calcEnergy, calcMacros, weeklyAdjustmentPreview } from "./nutrition.js";
import { buildMealWeek } from "./mealPlan.js";
import { buildWorkoutWeek, buildProgressionProgram } from "./workouts.js";

export function getAdminCode(env) {
  const fromEnv = env && typeof env.ADMIN_CODE === "string" ? env.ADMIN_CODE.trim() : "";
  return fromEnv || ADMIN_ACCESS.defaultCode;
}

export function verifyAdminCode(code, env) {
  const candidate = String(code ?? "").trim();
  if (!candidate) return false;
  return candidate === getAdminCode(env);
}

export function resolveAccess({ adminCode, env } = {}) {
  const isAdmin = verifyAdminCode(adminCode, env);
  return {
    tier: isAdmin ? ADMIN_ACCESS.tier : "free",
    isAdmin,
    labelAr: isAdmin ? ENTITLEMENTS.premium.nameAr : ENTITLEMENTS.free.nameAr,
  };
}

export function buildFeaturesPayload() {
  return {
    free: {
      id: ENTITLEMENTS.free.id,
      nameAr: ENTITLEMENTS.free.nameAr,
      features: ENTITLEMENTS.free.features,
    },
    premium: {
      id: ENTITLEMENTS.premium.id,
      nameAr: ENTITLEMENTS.premium.nameAr,
      features: ENTITLEMENTS.premium.features,
    },
  };
}

function buildWeeklyAdjustment(profile, energy, recalculated) {
  return {
    titleAr: "تعديل السعرات كل أسبوع",
    checkInEveryDays: 7,
    currentTargetCalories: energy.targetCalories,
    currentWeeklyRateKg: energy.weeklyRateKg,
    ruleAr:
      "سجّل وزنك مرة كل أسبوع، والخطة بتعيد حساب احتياجك على الوزن الجديد: لو جسمك أخف، السعرات هتقل شوية، ولو زاد وزنه، هتزيد شوية.",
    stepsAr: [
      "سجّل وزنك في نفس اليوم ونفس الوقت كل أسبوع (مثلًا الصبح على الريق).",
      "لو الوزن مش بيتحرك في الاتجاه المطلوب لمدة أسبوعين، زوّد أو قلل 100-150 سعرة من الكارب أو الدهون.",
      "متنزلش تحت أقل عدد سعرات آمن، وفي مرحلة بناء العضل متزوّدش الزيادة عن 0.5 كجم في الأسبوع.",
    ],
    recalculatedForCurrentWeight: {
      weightKg: recalculated.weightKgNow,
      targetCalories: recalculated.targetCalories,
      tdee: recalculated.tdee,
      weeklyRateKg: recalculated.weeklyRateKg,
      macros: recalculated.macros,
    },
    goalLabelAr: energy.goalLabelAr,
    profileGoal: profile.goal,
  };
}

function buildFastingGuide(profile) {
  const mode = profile.preferences.fasting;
  if (mode === "ramadan") {
    return {
      active: true,
      mode: "ramadan",
      titleAr: "وضع رمضان",
      tipsAr: [
        "سعراتك موزعة على السحور والفطار والسناك. خلي السحور فيه بروتين وكارب بطيء (شوفان أو فول أو زبادي) ومية كفاية.",
        "ابدأ الفطار بحبات بلح ومية، وبعدها وجبة فيها بروتين وخضار.",
        "اشرب 2-3 لتر مية بين الفطار والسحور.",
        "التمرين يكون بعد الفطار بساعتين أو قبل السحور، وبوزن أخف لو حاسس بتعب.",
        "لو عندك مرض مزمن أو بتاخد أدوية، استشر دكتورك قبل الصيام.",
      ],
    };
  }
  if (mode === "intermittent") {
    return {
      active: true,
      mode: "intermittent",
      titleAr: "الصيام المتقطع (16:8)",
      tipsAr: [
        "كل وجباتك في نافذة 8 ساعات، مثلًا من 12 الضهر لـ 8 بالليل.",
        "أول وجبة فيها بروتين كفاية عشان تحافظ على عضلاتك.",
        "مية وشاي أو قهوة من غير سكر مسموحين في فترة الصيام.",
        "التمرين يكون في فترة الأكل أو قبلها بساعة لو حسّيت إنك قادر.",
      ],
    };
  }
  return {
    active: false,
    mode: "none",
    titleAr: "وضع رمضان والصيام",
    tipsAr: ["لو هتصوم رمضان أو تحب تجرب الصيام المتقطع، اختَر الوضع من النموذج وهنرتب الوجبات على أساسه."],
  };
}

export function buildPlan(rawInput, options = {}) {
  const profile = normalizeProfile(rawInput);
  const access = resolveAccess(options);
  const energy = calcEnergy(profile);
  const macros = calcMacros({
    weightKg: profile.weightKg,
    targetCalories: energy.targetCalories,
    goal: profile.goal,
    activity: profile.activity,
  });

  const planProfile = { ...profile, targetCalories: energy.targetCalories, macros };
  const week = buildMealWeek(planProfile);
  const workout = buildWorkoutWeek(planProfile);
  const program = buildProgressionProgram(workout);
  const recalculated = weeklyAdjustmentPreview(profile, profile.weightKg);
  const premiumUnlocked = access.tier === "premium";

  const summary = {
    bmr: energy.bmr,
    tdee: energy.tdee,
    bmi: energy.bmi,
    bmiLabelAr: energy.bmiLabelAr,
    targetCalories: energy.targetCalories,
    goal: energy.goal,
    goalLabelAr: energy.goalLabelAr,
    direction: energy.direction,
    directionLabelAr: energy.direction < 0 ? "نزول الوزن" : energy.direction > 0 ? "زيادة الوزن" : "تثبيت الوزن",
    weeklyRateKg: energy.weeklyRateKg,
    weeklyRatePct: energy.weeklyRatePct,
    dailyAdjustment: energy.dailyAdjustment,
    maxSafeRateKg: energy.maxSafeRateKg,
    floorApplied: energy.floorApplied,
    notes: [...energy.notes, ...macros.notes],
    macros: {
      proteinG: macros.proteinG,
      fatG: macros.fatG,
      carbsG: macros.carbsG,
      proteinPerKg: macros.proteinPerKg,
      fatPerKg: macros.fatPerKg,
      kcal: macros.kcal,
      pct: macros.pct,
    },
  };

  const free = {
    tier: "free",
    features: ENTITLEMENTS.free.features.map((f) => f.key),
    day1Meals: week.days[0],
    workout,
    notes: week.notes,
    weightTracking: {
      enabled: true,
      titleAr: "تتبع الوزن",
      howToAr: "سجّل وزنك مرة أو مرتين في الأسبوع، في نفس الوقت وبنفس الملابس. بص على اتجاه الوزن على شهر، مش على يوم واحد.",
      checkInEveryDays: 7,
    },
  };

  const premiumBase = {
    tier: "premium",
    nameAr: ENTITLEMENTS.premium.nameAr,
    features: ENTITLEMENTS.premium.features,
    locked: !premiumUnlocked,
  };

  const premium = premiumUnlocked
    ? {
        ...premiumBase,
        unreleasedFeatures: ENTITLEMENTS.premium.features.filter((f) => !f.available).map((f) => ({ key: f.key, titleAr: f.titleAr })),
        mealPlan: {
          titleAr: "خطة الأكل لـ 7 أيام",
          noteAr: "الكميات بالجرام بعد الطهي. كل وجبة ليها بديل بنفس السعرات تقدر تبدل بيه في أي وقت.",
          fastingMode: planProfile.preferences.fasting,
          mealsPerDay: planProfile.preferences.mealsPerDay,
          days: week.days,
        },
        shoppingList: week.shoppingList,
        weeklyAdjustment: buildWeeklyAdjustment(profile, energy, recalculated),
        workoutProgram: program,
        ramadanMode: buildFastingGuide(profile),
        coach: { available: false, titleAr: "المدرّب الذكي", noteAr: "هييجي في تحديث جاي: يسأل ويجاوب ويقترح بدائل للوجبات." },
        weeklyReport: { available: false, titleAr: "التقرير الأسبوعي", noteAr: "هييجي في تحديث جاي: ملخص وزنك والتزامك كل أسبوع." },
        sync: { available: false, titleAr: "المزامنة بين الموقع والتطبيق", noteAr: "هتيجي مع تطبيق أندرويد: نفس حسابك ونفس خطتك في الاتنين." },
        notes: week.notes,
      }
    : {
        ...premiumBase,
        preview: {
          mealPlanDays: week.days.map((d) => ({ day: d.day, labelAr: d.labelAr })),
          shoppingListItems: week.shoppingList.totalItems,
          workoutDays: workout.days.length,
          teaserAr: "خطة 7 أيام كاملة، بديل لكل وجبة، قائمة مشتريات، وبرنامج تمرين 4 أسابيع.",
        },
      };

  return {
    ok: true,
    access,
    profile: {
      sex: profile.sex,
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      activity: profile.activity,
      goal: profile.goal,
      daysPerWeek: profile.daysPerWeek,
      place: profile.place,
      preferences: profile.preferences,
    },
    summary,
    free,
    premium,
    meta: {
      app: "afia",
      version: "0.2.0",
      generatedAt: new Date(options.now ?? Date.now()).toISOString(),
      medicalNotice: MEDICAL_NOTICE,
      disclaimer: DISCLAIMER,
    },
  };
}
