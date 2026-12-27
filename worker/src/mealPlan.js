// خطة الأكل: قوالب وجبات عربية، بدائل، توزيع على 7 أيام، وقائمة مشتريات.

import { FOODS, SHOP_GROUPS, SHOP_GROUP_ORDER, foodMacros, buildFoodItem, describePiece } from "./foods.js";
import {
  PRICE_NOTE_AR,
  PRICES_UPDATED_AT,
  PRICE_BASIS_AR,
  buildPriceFields,
  estimateTotalEgp,
  totalDisplayAr,
} from "./prices.js";

const round1 = (n) => Math.round(n * 10) / 10;

// كل قالب: الوجبة الأساسية بمكوناتها بالجرام، و"main" نوع البروتين الأساسي عشان البديل يختلف عنه.
export const MEAL_TEMPLATES = Object.freeze([
  // فطار
  { id: "b_foul_egg", kind: "breakfast", nameAr: "فول وبيض بقريش", main: "foul", items: [["foul", 150], ["egg", 100], ["cottage", 100], ["bread_baladi", 40], ["salad", 150], ["oil", 10]] },
  { id: "b_cottage_egg", kind: "breakfast", nameAr: "جبن قريش وبيضة بالعيش البلدي", main: "dairy", items: [["cottage", 200], ["egg", 50], ["bread_baladi", 40], ["salad", 150], ["oil", 5], ["almonds", 10]] },
  { id: "b_egg_toast", kind: "breakfast", nameAr: "بيض بجبن قريش وتوست", main: "egg", items: [["egg", 100], ["toast", 60], ["cottage", 100], ["salad", 100], ["oil", 5]] },
  { id: "b_greek_oats", kind: "breakfast", nameAr: "زبادي يوناني بالشوفان والموز", main: "dairy", items: [["greek_yogurt", 300], ["oats", 30], ["banana", 100], ["almonds", 15]] },
  { id: "b_oats_egg", kind: "breakfast", nameAr: "شوفان باللبن مع بيضة ولوز", main: "egg", items: [["oats", 40], ["milk", 200], ["egg", 100], ["almonds", 15]] },
  { id: "b_tuna_sandwich", kind: "breakfast", nameAr: "ساندوتش تونة بالسلطة", main: "fish", items: [["tuna", 120], ["bread_baladi", 40], ["salad", 150], ["oil", 10]] },

  // غدا
  { id: "l_chicken_rice", kind: "lunch", nameAr: "فراخ مشوية بالرز والخضار", main: "poultry", items: [["chicken_breast", 200], ["rice", 200], ["cooked_veg", 150], ["salad", 100], ["oil", 15]] },
  { id: "l_beef_rice", kind: "lunch", nameAr: "لحمة مشوية بالرز والخضار", main: "redmeat", items: [["beef_lean", 180], ["rice", 200], ["cooked_veg", 150], ["salad", 100], ["oil", 10]] },
  { id: "l_fish_rice", kind: "lunch", nameAr: "سمك بلطي مشوي بالرز", main: "fish", items: [["fish_bolti", 220], ["rice", 200], ["cooked_veg", 150], ["salad", 100], ["oil", 15]] },
  { id: "l_chicken_pasta", kind: "lunch", nameAr: "فراخ بالمكرونة والسلطة", main: "poultry", items: [["chicken_breast", 180], ["pasta", 150], ["cooked_veg", 100], ["salad", 150], ["oil", 15]] },
  { id: "l_lentil_rice", kind: "lunch", nameAr: "عدس بالأرز مع بيضتين", main: "legume", items: [["lentils", 200], ["rice", 100], ["egg", 100], ["cooked_veg", 150], ["salad", 150], ["oil", 15]] },
  { id: "l_tuna_potato", kind: "lunch", nameAr: "تونة بالبطاطس والسلطة", main: "fish", items: [["tuna", 150], ["potato", 300], ["salad", 150], ["cooked_veg", 100], ["oil", 15]] },

  // عشا
  { id: "d_cottage_egg", kind: "dinner", nameAr: "جبن قريش وبيضة بالعيش البلدي", main: "dairy", items: [["cottage", 150], ["egg", 100], ["bread_baladi", 40], ["salad", 150], ["oil", 5]] },
  { id: "d_chicken_potato", kind: "dinner", nameAr: "فراخ مشوية بالبطاطس والخضار", main: "poultry", items: [["chicken_breast", 180], ["potato", 250], ["salad", 150], ["cooked_veg", 100], ["oil", 15]] },
  { id: "d_tuna_sandwich", kind: "dinner", nameAr: "ساندوتش تونة بالسلطة", main: "fish", items: [["tuna", 150], ["bread_baladi", 40], ["salad", 150], ["oil", 10]] },
  { id: "d_greek_oats", kind: "dinner", nameAr: "زبادي يوناني بالشوفان والتفاح", main: "dairy", items: [["greek_yogurt", 250], ["oats", 40], ["apple", 150], ["almonds", 20]] },
  { id: "d_beef_veg", kind: "dinner", nameAr: "لحمة مشوية بخضار وعيش بلدي", main: "redmeat", items: [["beef_lean", 150], ["cooked_veg", 200], ["salad", 100], ["bread_baladi", 80], ["oil", 5]] },
  { id: "d_lentil_egg", kind: "dinner", nameAr: "شوربة عدس بالبيض والعيش البلدي", main: "legume", items: [["lentils", 250], ["egg", 100], ["bread_baladi", 40], ["salad", 150], ["oil", 10]] },

  // سناك
  { id: "s_greek_banana", kind: "snack", nameAr: "زبادي يوناني بالموز واللوز", main: "dairy", items: [["greek_yogurt", 200], ["banana", 100], ["almonds", 10]] },
  { id: "s_apple_almonds", kind: "snack", nameAr: "تفاحة مع لوز", main: "nuts", items: [["apple", 180], ["almonds", 15]] },
  { id: "s_egg_cucumber", kind: "snack", nameAr: "بيض مسلوق مع خيار وطماطم", main: "egg", items: [["egg", 100], ["salad", 150]] },
  { id: "s_cottage_toast", kind: "snack", nameAr: "جبن قريش بتوست أسمر", main: "dairy", items: [["cottage", 100], ["toast", 30], ["salad", 100], ["almonds", 10]] },
  { id: "s_orange_almonds", kind: "snack", nameAr: "برتقال مع لوز", main: "nuts", items: [["orange", 150], ["almonds", 15]] },
  { id: "s_dates_yogurt", kind: "snack", nameAr: "بلح مع زبادي يوناني ولوز", main: "dairy", items: [["dates", 30], ["greek_yogurt", 150], ["almonds", 10]] },

  // سحور
  { id: "su_foul", kind: "suhoor", nameAr: "فول وبيض بالعيش البلدي", main: "foul", items: [["foul", 150], ["egg", 100], ["bread_baladi", 40], ["salad", 150], ["oil", 10]] },
  { id: "su_cottage_egg", kind: "suhoor", nameAr: "جبن قريش وبيضة بالعيش البلدي", main: "dairy", items: [["cottage", 150], ["egg", 50], ["bread_baladi", 40], ["salad", 100], ["oil", 5], ["almonds", 10]] },
  { id: "su_greek_oats", kind: "suhoor", nameAr: "زبادي يوناني بالشوفان والموز", main: "dairy", items: [["greek_yogurt", 250], ["oats", 40], ["banana", 100], ["almonds", 15]] },
  { id: "su_oats_dates", kind: "suhoor", nameAr: "شوفان بالزبادي اليوناني والبلح", main: "dairy", items: [["oats", 50], ["greek_yogurt", 250], ["dates", 30], ["almonds", 15]] },

  // فطار رمضان
  { id: "if_dates_lentil_chicken", kind: "iftar", nameAr: "بلح وعدس وفراخ مشوية", main: "poultry", items: [["dates", 30], ["lentils", 150], ["chicken_breast", 180], ["cooked_veg", 150], ["salad", 100], ["oil", 10]] },
  { id: "if_dates_milk_cottage", kind: "iftar", nameAr: "بلح ولبن وجبن قريش بالعيش", main: "dairy", items: [["dates", 30], ["milk", 250], ["cottage", 150], ["bread_baladi", 40], ["salad", 150], ["almonds", 10]] },
  { id: "if_dates_fish_rice", kind: "iftar", nameAr: "بلح وسمك بلطي بالرز", main: "fish", items: [["dates", 30], ["fish_bolti", 180], ["rice", 150], ["cooked_veg", 150], ["salad", 100], ["oil", 10]] },
  { id: "if_dates_beef_veg", kind: "iftar", nameAr: "بلح ولحمة مشوية بالخضار والعيش", main: "redmeat", items: [["dates", 30], ["beef_lean", 150], ["cooked_veg", 200], ["bread_baladi", 40], ["salad", 100], ["oil", 10]] },
]);

// توزيع الوجبات على اليوم حسب عدد الوجبات ووضع الصيام.
const SLOT_PLANS = Object.freeze({
  none: {
    3: [["breakfast", 0.3], ["lunch", 0.4], ["dinner", 0.3]],
    4: [["breakfast", 0.25], ["lunch", 0.35], ["snack", 0.15], ["dinner", 0.25]],
    5: [["breakfast", 0.22], ["snack", 0.1], ["lunch", 0.3], ["snack", 0.1], ["dinner", 0.28]],
  },
  intermittent: {
    3: [["lunch", 0.4], ["snack", 0.2], ["dinner", 0.4]],
    4: [["lunch", 0.35], ["snack", 0.15], ["snack", 0.15], ["dinner", 0.35]],
    5: [["lunch", 0.3], ["snack", 0.125], ["snack", 0.125], ["snack", 0.1], ["dinner", 0.35]],
  },
  ramadan: {
    3: [["suhoor", 0.35], ["iftar", 0.4], ["snack", 0.25]],
    4: [["suhoor", 0.3], ["iftar", 0.35], ["snack", 0.15], ["snack", 0.2]],
    5: [["suhoor", 0.25], ["iftar", 0.3], ["snack", 0.15], ["snack", 0.15], ["snack", 0.15]],
  },
});

const SLOT_NAMES = Object.freeze({
  breakfast: ["الفطار", "الصبح"],
  lunch: ["الغدا", "الضهر"],
  dinner: ["العشا", "بالليل"],
  snack: ["سناك", "بين الوجبات"],
  suhoor: ["السحور", "قبل الفجر"],
  iftar: ["الفطار (بعد المغرب)", "بعد المغرب"],
});

const ALL_KINDS = ["breakfast", "lunch", "snack", "dinner", "suhoor", "iftar"];

const TEMPLATES_BY_KIND = Object.freeze(
  ALL_KINDS.reduce((acc, kind) => {
    acc[kind] = MEAL_TEMPLATES.filter((t) => t.kind === kind).map((t) => {
      const kcal = t.items.reduce((sum, [id, g]) => sum + foodMacros(id, g).kcal, 0);
      const foodIds = [...new Set(t.items.map(([id]) => id))];
      const tags = [...new Set(foodIds.flatMap((id) => FOODS[id].tags))];
      return { ...t, kcal, foodIds, tags };
    });
    return acc;
  }, {})
);

// مطابقة الأكلات اللي المستخدم مش بيحبها (بتشيل التشكيل واختلاف الهمزات والتاء المربوطة).
export function normalizeArabic(text) {
  return String(text ?? "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const DISLIKE_ALIASES_RAW = Object.freeze({
  "سمك": "fish",
  "أسماك": "fish",
  "تونة": "fish",
  "بلطي": "fish",
  "بيض": "egg",
  "فراخ": "poultry",
  "دجاج": "poultry",
  "لحمة": "redmeat",
  "لحم": "redmeat",
  "لحوم": "redmeat",
  "بقر": "redmeat",
  "بقري": "redmeat",
  "لبن": "dairy",
  "ألبان": "dairy",
  "جبن": "dairy",
  "جبنة": "dairy",
  "قريش": "dairy",
  "زبادي": "dairy",
  "فول": "foul",
  "عدس": "legume",
  "بقوليات": "legume",
  "مكسرات": "nuts",
  "لوز": "nuts",
  "تمر": "dates",
  "بلح": "dates",
  "فاكهة": "fruit",
  "موز": "fruit",
  "تفاح": "fruit",
  "برتقال": "fruit",
  "شوفان": "oats",
  "رز": "rice",
  "أرز": "rice",
  "مكرونة": "pasta",
  "بطاطس": "potato",
  "عيش": "bread",
  "خبز": "bread",
  "توست": "bread",
  "خضار": "veg",
  "سلطة": "veg",
  "زيت": "oil",
});

const ALIAS_MAP = new Map(Object.entries(DISLIKE_ALIASES_RAW).map(([k, v]) => [normalizeArabic(k), v]));

export function buildDislikeMatcher(dislikes = []) {
  const rules = dislikes
    .map((d) => {
      const text = normalizeArabic(d);
      return { text, tag: ALIAS_MAP.get(text) ?? null };
    })
    .filter((r) => r.text);
  return (food) =>
    rules.some(
      (r) =>
        (r.tag && food.tags.includes(r.tag)) ||
        food.tags.includes(r.text) ||
        normalizeArabic(food.nameAr).includes(r.text) ||
        (food.id ?? "").includes(r.text)
    );
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function roundToStep(grams, step) {
  return Math.max(step, Math.round(grams / step) * step);
}

function sumItems(items) {
  return {
    kcal: Math.round(items.reduce((s, it) => s + it.kcal, 0)),
    proteinG: round1(items.reduce((s, it) => s + it.proteinG, 0)),
    carbsG: round1(items.reduce((s, it) => s + it.carbsG, 0)),
    fatG: round1(items.reduce((s, it) => s + it.fatG, 0)),
  };
}

// توزيع الوجبة على هدف السعرات والبروتين والدهون:
// البروتين والدهون بيتظبطوا على أهدافهم، والكارب بيكمل السعرات. لو الهدف صعب على القالب، السعرات لها الأولوية.
export function scaleTemplate(template, target) {
  const targetKcal = target.kcal;
  const targetProtein = target.proteinG;
  const targetFat = target.fatG;
  const grams = new Map(template.items.map(([id, g]) => [id, g]));
  const ids = [...grams.keys()];
  const role = (id) => FOODS[id].role;
  const proteinIds = ids.filter((id) => role(id) === "protein");
  const fatIds = ids.filter((id) => role(id) === "fat");
  const carbIds = ids.filter((id) => role(id) === "carb");

  const totalOf = (key, subset = ids) =>
    subset.reduce((sum, id) => {
      const g = grams.get(id);
      return g > 0 ? sum + foodMacros(id, g)[key] : sum;
    }, 0);

  const setRounded = (id, rawGrams, allowZero = false) => {
    const f = FOODS[id];
    let next = Math.round(rawGrams / f.step) * f.step;
    if (next < f.step) next = allowZero && rawGrams < f.step * 0.6 ? 0 : f.step;
    grams.set(id, next);
  };

  // 1) مكونات البروتين تتظبط على هدف البروتين في الوجبة.
  const baseProtein = totalOf("protein");
  if (proteinIds.length && baseProtein > 0 && targetProtein > 0) {
    const factor = targetProtein / baseProtein;
    for (const id of proteinIds) setRounded(id, grams.get(id) * factor);
  }

  // 2) لو البروتين لوحده خد أكتر من 80% من سعرات الوجبة، نقلله عشان يفضل مكان للدهون والكارب.
  const proteinKcalCap = () => {
    const pk = totalOf("kcal", proteinIds);
    const limit = targetKcal * 0.8;
    if (pk > limit && pk > 0) {
      const factor = limit / pk;
      for (const id of proteinIds) setRounded(id, grams.get(id) * factor);
    }
  };
  proteinKcalCap();

  // 3) مكونات الدهون تكمل هدف الدهون بعد دهون البروتين والكارب، وبحد أقصى 86% من سعرات الوجبة.
  if (fatIds.length && targetFat > 0) {
    const nonFatFat = totalOf("fat", [...proteinIds, ...carbIds]);
    const baseFat = totalOf("fat", fatIds);
    if (baseFat > 0) {
      let factor = Math.max(0, targetFat - nonFatFat) / baseFat;
      for (const id of fatIds) setRounded(id, grams.get(id) * factor, true);
      const over = totalOf("kcal", [...proteinIds, ...fatIds]) - targetKcal * 0.86;
      const fatKcal = totalOf("kcal", fatIds);
      if (over > 0 && fatKcal > 0) {
        const shrink = Math.max(0, (fatKcal - over) / fatKcal);
        for (const id of fatIds) setRounded(id, grams.get(id) * shrink, true);
      }
    }
  }

  // 4) الكارب يملأ باقي سعرات الوجبة.
  const baseCarbKcal = totalOf("kcal", carbIds);
  if (carbIds.length && baseCarbKcal > 0) {
    const usedKcal = totalOf("kcal", [...proteinIds, ...fatIds]);
    let factor = (targetKcal - usedKcal) / baseCarbKcal;
    if (!Number.isFinite(factor) || factor < 0.1) factor = 0.1;
    for (const id of carbIds) setRounded(id, grams.get(id) * factor);
  }

  const biggestCarb = () =>
    carbIds
      .filter((id) => grams.get(id) > 0)
      .sort((x, y) => foodMacros(y, grams.get(y)).kcal - foodMacros(x, grams.get(x)).kcal)[0] ?? null;

  // نغيّر أكبر مكوّن كارب بنفس فرق السعرات عشان السعرات الكلية تفضل على الهدف.
  const offsetKcal = (kcalDelta) => {
    if (Math.abs(kcalDelta) < 8) return;
    const id = biggestCarb();
    if (!id) return;
    const f = FOODS[id];
    const perG = f.per100.kcal / 100;
    if (perG <= 0) return;
    setRounded(id, grams.get(id) + kcalDelta / perG);
  };

  const kcalBudget = targetKcal * 1.04;

  // 5أ) تصحيح البروتين: نقلل دايمًا لو زايد، ونزوّد بس في حدود ميزانية السعرات.
  for (let i = 0; i < 2; i++) {
    const diffP = targetProtein - totalOf("protein");
    if (Math.abs(diffP) < 3) break;
    const anchor = proteinIds
      .filter((id) => grams.get(id) > 0)
      .sort((x, y) => foodMacros(y, grams.get(y)).protein - foodMacros(x, grams.get(x)).protein)[0];
    if (!anchor) break;
    const f = FOODS[anchor];
    const cur = grams.get(anchor);
    const perGProtein = f.per100.protein / 100;
    const perGKcal = f.per100.kcal / 100;
    let newG = cur + diffP / perGProtein;
    if (diffP > 0) {
      const headroom = kcalBudget - totalOf("kcal");
      const maxAdd = Math.max(0, headroom / perGKcal);
      newG = cur + Math.min(diffP / perGProtein, maxAdd);
    }
    let next = Math.round(newG / f.step) * f.step;
    if (next < f.step) next = f.step;
    if (next === cur) break;
    grams.set(anchor, next);
    offsetKcal(-(next - cur) * perGKcal);
  }

  // 5ب) تصحيح الدهون.
  if (fatIds.length) {
    const diffF = targetFat - totalOf("fat");
    if (Math.abs(diffF) >= 2.5) {
      const anchor = fatIds.sort((x, y) => foodMacros(y, grams.get(y)).fat - foodMacros(x, grams.get(x)).fat)[0];
      const f = FOODS[anchor];
      const cur = grams.get(anchor);
      const perGFat = f.per100.fat / 100;
      const perGKcal = f.per100.kcal / 100;
      let newG = cur + diffF / perGFat;
      if (diffF > 0) {
        const headroom = kcalBudget - totalOf("kcal");
        const maxAdd = Math.max(0, headroom / perGKcal);
        newG = cur + Math.min(diffF / perGFat, maxAdd);
      }
      let next = Math.round(newG / f.step) * f.step;
      if (next < f.step) next = next >= f.step / 2 ? f.step : 0;
      if (next !== cur) {
        grams.set(anchor, next);
        offsetKcal(-(next - cur) * perGKcal);
      }
    }
  }

  // 5ج) تصحيح السعرات المتبقي.
  offsetKcal(targetKcal - totalOf("kcal"));

  const items = ids
    .filter((id) => grams.get(id) > 0)
    .map((id) => buildFoodItem(id, grams.get(id)));
  return { templateId: template.id, titleAr: template.nameAr, items, ...sumItems(items) };
}

function pickAlternative(list, primaryCount, primary) {
  const preferred = list.slice(0, primaryCount);
  return (
    preferred.find((t) => t.id !== primary.id && t.main !== primary.main) ??
    preferred.find((t) => t.id !== primary.id) ??
    list.find((t) => t.id !== primary.id && t.main !== primary.main) ??
    list.find((t) => t.id !== primary.id) ??
    null
  );
}

function slotTitle(kind, fasting, snackIndex, snackTotal) {
  if (kind === "snack") {
    return {
      nameAr: snackTotal > 1 ? `سناك ${snackIndex}` : "سناك",
      hintAr: fasting === "intermittent" ? "في فترة الأكل" : "بين الوجبات",
    };
  }
  if (fasting === "intermittent" && kind === "lunch") return { nameAr: "أول وجبة", hintAr: "بعد فترة الصيام" };
  if (fasting === "intermittent" && kind === "dinner") return { nameAr: "آخر وجبة", hintAr: "قبل النوم بـ 3 ساعات" };
  const [nameAr, hintAr] = SLOT_NAMES[kind];
  return { nameAr, hintAr };
}

function formatAmount(grams) {
  if (grams >= 1000) return `${round1(grams / 1000)} كجم`;
  return `${grams} جم`;
}

// الحقول اللي بتحتاجها الخطة: targetCalories + بيانات البروفايل.
export function buildMealWeek(profile) {
  const { preferences, targetCalories } = profile;
  const { mealsPerDay, fasting, dislikes } = preferences;
  const notes = [];
  const isDisliked = buildDislikeMatcher(dislikes);
  const slotPlan = SLOT_PLANS[fasting][mealsPerDay];
  const snackTotal = slotPlan.filter(([kind]) => kind === "snack").length;

  const seedStr = [
    profile.sex,
    profile.age,
    profile.heightCm,
    profile.weightKg,
    profile.activity,
    profile.goal,
    profile.place,
    profile.daysPerWeek,
    mealsPerDay,
    fasting,
    [...dislikes].sort().join("|"),
  ].join("~");
  const rng = mulberry32(hashSeed(seedStr));

  // لو هدف البروتين عالي مقارنة بالسعرات، نستبعد القوالب اللي أساسها بقوليات أو فول لأنها مش هتقدر تكمّل البروتين.
  const targetProteinG = profile.macros?.proteinG ?? 0;
  const highProtein = targetCalories > 0 && targetProteinG > 0 && (targetProteinG * 4) / targetCalories >= 0.32;

  const lists = {};
  const primaryCount = {};
  for (const kind of new Set(slotPlan.map(([k]) => k))) {
    const all = TEMPLATES_BY_KIND[kind].map((t) => ({ ...t, disliked: t.foodIds.some((id) => isDisliked(FOODS[id])) }));
    const dense = highProtein ? all.filter((t) => !["foul", "legume"].includes(t.main)) : all;
    const pool = dense.length ? dense : all;
    const ok = pool.filter((t) => !t.disliked);
    const rest = pool.filter((t) => t.disliked);
    if (ok.length === 0 && dislikes.length > 0) {
      notes.push("مقدرناش نستبعد كل الأكلات اللي مش بتحبها من غير ما الخطة تبقى ناقصة، فاستبعدنا اللي نقدر عليه. تقدر تبدل الوجبات بنفسك.");
      lists[kind] = shuffle(pool, rng);
      primaryCount[kind] = pool.length;
    } else if (ok.length === 0) {
      lists[kind] = shuffle(all, rng);
      primaryCount[kind] = all.length;
    } else {
      lists[kind] = [...shuffle(ok, rng), ...shuffle(rest, rng)];
      primaryCount[kind] = ok.length;
    }
  }

  const shoppingTotals = new Map();
  const days = [];

  for (let d = 0; d < 7; d++) {
    const meals = [];
    let snackSeen = 0;
    for (const [kind, share] of slotPlan) {
      const list = lists[kind];
      const pCount = primaryCount[kind];
      const primary = list[d % pCount];
      const alt = pickAlternative(list, pCount, primary);
      const mealTargetKcal = Math.round(targetCalories * share);
      const mealTargets = {
        kcal: mealTargetKcal,
        proteinG: (profile.macros?.proteinG ?? 0) * share,
        fatG: (profile.macros?.fatG ?? 0) * share,
      };
      const meal = scaleTemplate(primary, mealTargets);
      const altMeal = alt ? scaleTemplate(alt, mealTargets) : null;
      const title = slotTitle(kind, fasting, kind === "snack" ? ++snackSeen : 0, snackTotal);

      meals.push({
        slot: kind,
        nameAr: title.nameAr,
        hintAr: title.hintAr,
        sharePct: Math.round(share * 100),
        targetKcal: mealTargetKcal,
        titleAr: meal.titleAr,
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        items: meal.items,
        alternative: altMeal
          ? {
              titleAr: altMeal.titleAr,
              kcal: altMeal.kcal,
              proteinG: altMeal.proteinG,
              carbsG: altMeal.carbsG,
              fatG: altMeal.fatG,
              items: altMeal.items,
            }
          : null,
      });

      for (const item of meal.items) {
        shoppingTotals.set(item.foodId, (shoppingTotals.get(item.foodId) ?? 0) + item.grams);
      }
    }

    const totals = {
      kcal: Math.round(meals.reduce((s, m) => s + m.kcal, 0)),
      proteinG: round1(meals.reduce((s, m) => s + m.proteinG, 0)),
      carbsG: round1(meals.reduce((s, m) => s + m.carbsG, 0)),
      fatG: round1(meals.reduce((s, m) => s + m.fatG, 0)),
    };
    days.push({ day: d + 1, labelAr: `اليوم ${d + 1}`, totals, meals });
  }

  if (targetProteinG > 0) {
    const avgProtein = days.reduce((sum, d) => sum + d.totals.proteinG, 0) / days.length;
    if (avgProtein < targetProteinG * 0.9) {
      notes.push(
        `خطة الأكل اليومية فيها بروتين أقل شوية من هدفك (حوالي ${Math.round(avgProtein)} جم في اليوم بدل ${targetProteinG} جم). عشان تكمّل الفرق، كبّر حصة الفراخ أو الزبادي اليوناني أو جبن القريش وقلل العيش والرز شوية.`
      );
    }
  }

  // قائمة المشتريات: نجمع كميات الأسبوع (الوجبات الأساسية) ونحولها لوزن شراء تقريبي.
  const groupsMap = new Map();
  for (const [foodId, cookedGrams] of shoppingTotals) {
    const food = FOODS[foodId];
    const factor = food.shopFactor ?? 1;
    const shopGrams = Math.max(10, Math.ceil((cookedGrams * factor) / 10) * 10);
    const entry = {
      foodId,
      nameAr: food.shopNameAr ?? food.nameAr,
      grams: shopGrams,
      displayAr: formatAmount(shopGrams),
      approxAr: food.piece ? describePiece(food, shopGrams) : null,
      ...buildPriceFields(foodId, shopGrams),
    };
    if (!groupsMap.has(food.shop)) groupsMap.set(food.shop, []);
    groupsMap.get(food.shop).push(entry);
  }
  const groups = SHOP_GROUP_ORDER.filter((key) => groupsMap.has(key)).map((key) => ({
    key,
    nameAr: SHOP_GROUPS[key],
    items: groupsMap.get(key).sort((a, b) => a.nameAr.localeCompare(b.nameAr, "ar")),
  }));
  const allItems = groups.flatMap((g) => g.items);
  const estimatedTotalEgp = estimateTotalEgp(allItems);
  const shoppingList = {
    noteAr: "الكميات تقديرية للشراء قبل الطهي: الرز والمكرونة والعدس بالوزن النيء، والفراخ واللحمة والسمك بالوزن النيء كمان.",
    totalItems: allItems.length,
    groups,
    estimatedTotalEgp,
    estimatedTotalDisplayAr: totalDisplayAr(estimatedTotalEgp),
    priceNoteAr: PRICE_NOTE_AR,
    priceBasisAr: PRICE_BASIS_AR,
    pricesUpdatedAt: PRICES_UPDATED_AT,
  };

  return { days, shoppingList, notes };
}

export { formatAmount };
