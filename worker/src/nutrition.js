// حسابات الطاقة: BMR بمعادلة Mifflin-St Jeor، ثم TDEE، ثم سعرات الهدف والماكروز.

export const KCAL_PER_KG = 7700;

export const ACTIVITY_LEVELS = Object.freeze({
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
});

export const ACTIVITY_LABELS_AR = Object.freeze({
  sedentary: "قاعد",
  light: "نشاط خفيف",
  moderate: "نشاط متوسط",
  high: "نشاط عالي",
});

export const GOALS = Object.freeze({
  fatLoss: { direction: -1, desiredRateKg: 0.5, labelAr: "تخسيس دهون" },
  maintain: { direction: 0, desiredRateKg: 0, labelAr: "تثبيت الوزن" },
  muscleGain: { direction: 1, desiredRateKg: 0.25, labelAr: "بناء عضل" },
});

export const SEXES = Object.freeze(["male", "female"]);
export const PLACES = Object.freeze(["home", "gym"]);
export const FASTING_MODES = Object.freeze(["none", "intermittent", "ramadan"]);

// حدود الأمان: التغيير بين 0.25 و0.75 كجم في الأسبوع، وبحد أقصى 1% من الوزن أسبوعيًا.
export const RATE_BOUNDS = Object.freeze({
  minKgPerWeek: 0.25,
  maxKgPerWeek: 0.75,
  maxPctPerWeek: 0.01,
});

export const CALORIE_FLOOR = Object.freeze({ male: 1500, female: 1200 });

// بروتين 1.6 - 2.2 جم/كجم حسب الهدف والنشاط.
export const PROTEIN_PER_KG = Object.freeze({
  fatLoss: Object.freeze({ sedentary: 1.8, light: 1.8, moderate: 2.0, high: 2.2 }),
  maintain: Object.freeze({ sedentary: 1.6, light: 1.6, moderate: 1.8, high: 1.8 }),
  muscleGain: Object.freeze({ sedentary: 1.6, light: 1.8, moderate: 2.0, high: 2.2 }),
});

// دهون 0.8 - 1 جم/كجم.
export const FAT_PER_KG = Object.freeze({ fatLoss: 0.8, maintain: 0.9, muscleGain: 1.0 });

export const MIN_CARBS_G = 50;

export class ValidationError extends Error {
  constructor(errors) {
    super(errors.join(" "));
    this.name = "ValidationError";
    this.status = 400;
    this.errors = errors;
  }
}

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
const toNumber = (v) => {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  return NaN;
};

export function normalizeProfile(raw) {
  const errors = [];
  const input = raw && typeof raw === "object" ? raw : {};

  const sex = input.sex;
  if (!SEXES.includes(sex)) errors.push("اختَر النوع: ذكر أو أنثى.");

  const age = toNumber(input.age);
  if (!Number.isFinite(age) || age < 18 || age > 80) errors.push("السن لازم يكون بين 18 و80 سنة.");

  const heightCm = toNumber(input.heightCm);
  if (!Number.isFinite(heightCm) || heightCm < 130 || heightCm > 220) errors.push("الطول لازم يكون بين 130 و220 سم.");

  const weightKg = toNumber(input.weightKg);
  if (!Number.isFinite(weightKg) || weightKg < 35 || weightKg > 250) errors.push("الوزن لازم يكون بين 35 و250 كجم.");

  const activity = input.activity;
  if (typeof activity !== "string" || !Object.hasOwn(ACTIVITY_LEVELS, activity)) {
    errors.push("اختَر مستوى النشاط اليومي.");
  }

  const goal = input.goal;
  if (typeof goal !== "string" || !Object.hasOwn(GOALS, goal)) errors.push("اختَر هدفك.");

  const daysPerWeek = toNumber(input.daysPerWeek);
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 2 || daysPerWeek > 6) {
    errors.push("أيام التمرين لازم تكون من 2 لـ 6 أيام في الأسبوع.");
  }

  const place = input.place;
  if (!PLACES.includes(place)) errors.push("اختَر مكان التمرين: البيت أو الجيم.");

  const prefsIn = input.preferences && typeof input.preferences === "object" ? input.preferences : {};

  const mealsPerDay = prefsIn.mealsPerDay === undefined || prefsIn.mealsPerDay === null ? 3 : toNumber(prefsIn.mealsPerDay);
  if (!Number.isInteger(mealsPerDay) || mealsPerDay < 3 || mealsPerDay > 5) {
    errors.push("عدد الوجبات لازم يكون 3 أو 4 أو 5.");
  }

  const fasting = prefsIn.fasting === undefined || prefsIn.fasting === null || prefsIn.fasting === "" ? "none" : prefsIn.fasting;
  if (!FASTING_MODES.includes(fasting)) errors.push("وضع الصيام لازم يكون: عادي أو صيام متقطع أو رمضان.");

  let dislikes = prefsIn.dislikes ?? [];
  if (typeof dislikes === "string") dislikes = dislikes.split(/[،,\n]/);
  if (!Array.isArray(dislikes)) errors.push("قائمة الأكلات اللي مش بتحبها لازم تكون قائمة.");
  dislikes = (Array.isArray(dislikes) ? dislikes : [])
    .map((d) => String(d ?? "").trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((d) => d.slice(0, 30));

  if (errors.length) throw new ValidationError(errors);

  return {
    sex,
    age: Math.round(age),
    heightCm: round1(heightCm),
    weightKg: round1(weightKg),
    activity,
    goal,
    daysPerWeek,
    place,
    preferences: { dislikes, mealsPerDay, fasting },
  };
}

// Mifflin-St Jeor
export function calcBMR({ sex, age, heightCm, weightKg }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === "male" ? base + 5 : base - 161);
}

export function calcTDEE(bmr, activity) {
  return Math.round(bmr * ACTIVITY_LEVELS[activity]);
}

export function calcBMI(weightKg, heightCm) {
  const m = heightCm / 100;
  return round1(weightKg / (m * m));
}

export function bmiLabel(bmi) {
  if (bmi < 18.5) return "أقل من الطبيعي";
  if (bmi < 25) return "وزن طبيعي";
  if (bmi < 30) return "زيادة بسيطة في الوزن";
  return "زيادة واضحة في الوزن";
}

export function calcEnergy(profile) {
  const { sex, weightKg, goal } = profile;
  const bmr = calcBMR(profile);
  const tdee = calcTDEE(bmr, profile.activity);
  const bmi = calcBMI(weightKg, profile.heightCm);
  const notes = [];

  const maxSafeRate = Math.min(RATE_BOUNDS.maxKgPerWeek, weightKg * RATE_BOUNDS.maxPctPerWeek);
  let direction = GOALS[goal].direction;
  const desiredRateKg = GOALS[goal].desiredRateKg;

  let underweightFatLoss = false;
  if (goal === "fatLoss" && bmi < 18.5) {
    underweightFatLoss = true;
    direction = 0;
    notes.push("وزنك أقل من المعدل الطبيعي، فمش مناسب تعمل عجز سعرات دلوقتي. هدف الخطة هيكون الحفاظ على وزنك مع تمرين مقاومة.");
  }

  let rateKg = 0;
  if (direction !== 0) {
    rateKg = Math.min(desiredRateKg, maxSafeRate);
    rateKg = Math.max(RATE_BOUNDS.minKgPerWeek, Math.min(rateKg, maxSafeRate));
  }

  let dailyAdjustment = Math.round((rateKg * KCAL_PER_KG) / 7);
  let targetCalories = tdee + direction * dailyAdjustment;
  let floorApplied = false;

  if (direction < 0 && targetCalories < CALORIE_FLOOR[sex]) {
    floorApplied = true;
    targetCalories = CALORIE_FLOOR[sex];
    if (targetCalories >= tdee) {
      targetCalories = tdee;
      direction = 0;
      dailyAdjustment = 0;
      notes.push("احتياجك اليومي قريب من أقل عدد سعرات آمن، فمش هنعمل عجز دلوقتي. ركز على البروتين والتمرين.");
    } else {
      dailyAdjustment = tdee - targetCalories;
      rateKg = (dailyAdjustment * 7) / KCAL_PER_KG;
      notes.push(
        `قللنا العجز عشان ما ننزلش تحت أقل عدد سعرات آمن (${targetCalories} سعرة). النزول المتوقع بقى حوالي ${round2(rateKg)} كجم في الأسبوع.`
      );
    }
  }

  if (!underweightFatLoss && direction !== 0 && desiredRateKg > maxSafeRate) {
    notes.push(`معدل التغيير اتظبط على ${round2(rateKg)} كجم في الأسبوع عشان ما يزيدش عن ١٪ من وزنك.`);
  }

  if (goal === "fatLoss" && !underweightFatLoss && direction < 0) {
    notes.push("النزول الصحي بيكون تدريجي، والوزن ممكن يثبت أسبوع ويقل اللي بعده. الأهم إنك تكمل.");
  }
  if (goal === "muscleGain" && direction > 0) {
    notes.push("الزيادة في العضل بتكون أبطأ من التخسيس. استهدف حوالي ٠.٢٥ كجم في الأسبوع مع تمرين مقاومة وبروتين كفاية.");
  }
  if (goal === "maintain" && direction === 0) {
    notes.push("هدفك تثبيت الوزن، فالخطة على نفس احتياجك اليومي.");
  }

  const actualDirection = targetCalories < tdee ? -1 : targetCalories > tdee ? 1 : 0;
  const weeklyRateKg = actualDirection === 0 ? 0 : round2((Math.abs(tdee - targetCalories) * 7) / KCAL_PER_KG);
  const weeklyRatePct = actualDirection === 0 ? 0 : round1((weeklyRateKg / weightKg) * 100);

  return {
    bmr,
    tdee,
    bmi,
    bmiLabelAr: bmiLabel(bmi),
    targetCalories,
    goal,
    goalLabelAr: GOALS[goal].labelAr,
    direction: actualDirection,
    weeklyRateKg,
    weeklyRatePct,
    dailyAdjustment: Math.abs(targetCalories - tdee),
    maxSafeRateKg: round2(maxSafeRate),
    floorApplied,
    notes,
  };
}

export function calcMacros({ weightKg, targetCalories, goal, activity }) {
  const notes = [];
  let proteinPerKg = PROTEIN_PER_KG[goal][activity];
  let fatPerKg = FAT_PER_KG[goal];
  let proteinG = Math.round(proteinPerKg * weightKg);
  let fatG = Math.round(fatPerKg * weightKg);
  let proteinKcal = proteinG * 4;
  let fatKcal = fatG * 9;

  const budget = targetCalories - MIN_CARBS_G * 4;
  if (proteinKcal + fatKcal > budget) {
    const scale = Math.max(0, budget) / (proteinKcal + fatKcal);
    proteinPerKg = round2(proteinPerKg * scale);
    fatPerKg = round2(fatPerKg * scale);
    proteinG = Math.floor(proteinG * scale);
    fatG = Math.floor(fatG * scale);
    proteinKcal = proteinG * 4;
    fatKcal = fatG * 9;
    notes.push("قللنا البروتين والدهون شوية عشان السعرات تكفي مع كمية كارب معقولة. لو وزنك كبير جدًا، استشر دكتور قبل ما تبدأ.");
  }

  const carbsG = Math.max(MIN_CARBS_G, Math.round((targetCalories - proteinKcal - fatKcal) / 4));
  const carbsKcal = carbsG * 4;

  return {
    proteinG,
    fatG,
    carbsG,
    proteinPerKg,
    fatPerKg,
    kcal: { protein: proteinKcal, fat: fatKcal, carbs: carbsKcal },
    pct: {
      protein: Math.round((proteinKcal / targetCalories) * 100),
      fat: Math.round((fatKcal / targetCalories) * 100),
      carbs: Math.round((carbsKcal / targetCalories) * 100),
    },
    notes,
  };
}

// حساب كامل للطاقة والماكروز من بروفايل متظبط.
export function calcNutrition(profile) {
  const energy = calcEnergy(profile);
  const macros = calcMacros({
    weightKg: profile.weightKg,
    targetCalories: energy.targetCalories,
    goal: profile.goal,
    activity: profile.activity,
  });
  return { energy, macros };
}

// قاعدة التعديل الأسبوعي (بريميوم): بنعيد الحساب على الوزن الجديد بنفس الهدف.
export function weeklyAdjustmentPreview(profile, weightKgNow) {
  const updated = { ...profile, weightKg: round1(weightKgNow) };
  const { energy, macros } = calcNutrition(updated);
  return {
    weightKgNow: updated.weightKg,
    targetCalories: energy.targetCalories,
    tdee: energy.tdee,
    weeklyRateKg: energy.weeklyRateKg,
    macros: { proteinG: macros.proteinG, fatG: macros.fatG, carbsG: macros.carbsG },
  };
}
