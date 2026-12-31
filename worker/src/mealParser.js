// محلل الأكل بالمكونات: بياخد جملة عربي مصري زي «2 بيضة وكوب رز وصدر فراخ 200 جرام»
// ويحوّلها لمكوّنات بجرامات وماكروز. القاعدة: أي حاجة مش متأكدين منها بتروح في unknown ومش بتتحسب.

import { FOODS, foodMacros, foodPortion } from "./foods.js";
import { normalizeArabic } from "./mealPlan.js";

const round1 = (n) => Math.round(n * 10) / 10;
const MAX_GRAMS = 10000;

export const MEAL_DISCLAIMER = "ده تقدير — مش بديل عن دكتور تغذية.";

/* ---------- أسماء الأكلات ومرادفاتها ---------- */

const stripAl = (token) => (token.length > 3 && token.startsWith("ال") ? token.slice(2) : token);

function normAlias(text) {
  return normalizeArabic(text)
    .split(" ")
    .filter(Boolean)
    .map(stripAl)
    .join(" ");
}

// hint: عدد افتراضي لما الاسم نفسه بيقول الكمية (زي «بيضة» = واحدة، «بيضتين» = اتنين).
const ALIAS_GROUPS = [
  { foodId: "egg", names: ["بيض", "بيضات", "بيض مسلوق", "بيض مقلي", "بيضة مسلوقة", "بيضة مقلية"] },
  { foodId: "egg", hint: { amount: 1, unit: "piece" }, names: ["بيضة"] },
  { foodId: "egg", hint: { amount: 2, unit: "piece" }, names: ["بيضتين"] },
  { foodId: "foul", names: ["فول", "فول مدمس"] },
  { foodId: "taameya", names: ["طعمية", "فلافل", "قرص طعمية"] },
  { foodId: "lentils", names: ["عدس", "عدس مطبوخ", "شوربة عدس"] },
  {
    foodId: "chicken_breast",
    names: ["فراخ", "صدر فراخ", "صدور فراخ", "صدر دجاج", "صدور دجاج", "دجاج", "فراخ مشوية", "فراخ مسلوقة", "صدور فراخ مشوية"],
  },
  { foodId: "beef_lean", names: ["لحمة", "لحمة بقري", "لحمة مشوية", "لحم", "لحم بقري", "بقر", "بقري", "استيك", "ستيك"] },
  { foodId: "beef_minced", names: ["لحمة مفرومة", "لحم مفروم", "مفرومة", "مفروم", "كفتة", "كفتة مشوية"] },
  { foodId: "fish_bolti", names: ["سمك", "سمك بلطي", "بلطي", "سمك مشوي", "سمك مسلوق"] },
  { foodId: "tuna", names: ["تونة", "تونة معلبة", "تونة في الماء", "علبة تونة"] },
  { foodId: "milk", names: ["لبن", "حليب", "لبن قليل الدسم", "لبن خالي الدسم", "لبن كامل الدسم"] },
  { foodId: "greek_yogurt", names: ["زبادي يوناني"] },
  { foodId: "yogurt_plain", names: ["زبادي", "روب", "زبادي عادي"] },
  { foodId: "cottage", names: ["جبنة قريش", "جبن قريش", "قريش"] },
  { foodId: "cheese_roumi", names: ["جبنة رومي", "جبن رومي", "رومي"] },
  { foodId: "rice", names: ["رز", "ارز", "رز ابيض", "رز مسلوق", "ارز ابيض", "رز مصري"] },
  { foodId: "pasta", names: ["مكرونة", "باستا", "مكرونة مسلوقة"] },
  { foodId: "potato", names: ["بطاطس", "بطاطا", "بطاطس مسلوقة", "بطاطس مهروسة", "بطاطس مشوية"] },
  { foodId: "oats", names: ["شوفان"] },
  { foodId: "bread_baladi", names: ["عيش بلدي", "عيش", "خبز بلدي", "خبز", "عيش مصري", "خبز مصري"] },
  { foodId: "toast", names: ["توست", "عيش توست", "خبز توست", "توست اسمر", "شريحة توست"] },
  { foodId: "dates", names: ["بلح", "تمر", "بلح مصري"] },
  { foodId: "oil", names: ["زيت زيتون", "زيت", "زيت نباتي", "زيت عباد الشمس", "زيت ذرة"] },
  { foodId: "ghee", names: ["سمنة", "سمن بلدي", "سمنة بلدي", "زبدة"] },
  { foodId: "tahini", names: ["طحينة"] },
  { foodId: "almonds", names: ["لوز", "لوز نيء", "لوز محمص"] },
  { foodId: "honey", names: ["عسل", "عسل نحل", "عسل ابيض"] },
  { foodId: "sugar", names: ["سكر", "سكر ابيض"] },
  { foodId: "salad", names: ["سلطة", "سلطة خضرا", "سلطة خضار"] },
  { foodId: "cooked_veg", names: ["خضار مطبوخة", "خضار", "خضار سوتيه", "خضار مشكلة"] },
  { foodId: "molokhia", names: ["ملوخية"] },
  { foodId: "tomato", names: ["طماطم", "بندورة"] },
  { foodId: "cucumber", names: ["خيار", "خيارة"] },
  { foodId: "lettuce", names: ["خس", "خسة"] },
  { foodId: "banana", names: ["موز", "موزات"] },
  { foodId: "banana", hint: { amount: 1, unit: "piece" }, names: ["موزة"] },
  { foodId: "banana", hint: { amount: 2, unit: "piece" }, names: ["موزتين"] },
  { foodId: "apple", names: ["تفاح", "تفاحات"] },
  { foodId: "apple", hint: { amount: 1, unit: "piece" }, names: ["تفاحة"] },
  { foodId: "apple", hint: { amount: 2, unit: "piece" }, names: ["تفاحتين"] },
  { foodId: "orange", names: ["برتقال", "برتقالات"] },
  { foodId: "orange", hint: { amount: 1, unit: "piece" }, names: ["برتقالاية", "برتقالة"] },
  { foodId: "orange", hint: { amount: 2, unit: "piece" }, names: ["برتقالتين"] },
];

const ALIASES = ALIAS_GROUPS.flatMap((group) =>
  group.names.map((name) => ({
    text: normAlias(name),
    words: normAlias(name).split(" ").length,
    foodId: group.foodId,
    hint: group.hint ?? null,
    labelAr: name,
  }))
).sort((a, b) => b.text.length - a.text.length || b.words - a.words);

/* ---------- جدول الأوزان للمقادير ---------- */

const NUMBER_WORDS = {
  نص: 0.5,
  نصف: 0.5,
  ربع: 0.25,
  تلت: 1 / 3,
  ثلث: 1 / 3,
  واحد: 1,
  واحدة: 1,
  اتنين: 2,
  اثنين: 2,
  تلات: 3,
  تلاتة: 3,
  ثلاثة: 3,
  اربع: 4,
  اربعة: 4,
  خمس: 5,
  خمسة: 5,
  ست: 6,
  ستة: 6,
  سبع: 7,
  سبعة: 7,
  تمن: 8,
  تمانية: 8,
  ثمانية: 8,
  تسع: 9,
  تسعة: 9,
  عشر: 10,
  عشرة: 10,
};

const UNIT_TOKENS = {
  // وزن
  "جرام": { unit: "g" },
  "جم": { unit: "g" },
  "غرام": { unit: "g" },
  "جرامات": { unit: "g" },
  "غرامات": { unit: "g" },
  "gram": { unit: "g" },
  "grams": { unit: "g" },
  "g": { unit: "g" },
  "كيلو": { unit: "kg" },
  "كجم": { unit: "kg" },
  "كيلوجرام": { unit: "kg" },
  "كيلوغرام": { unit: "kg" },
  "kg": { unit: "kg" },
  "kilo": { unit: "kg" },
  // أكواب
  "كوب": { unit: "cup" },
  "كوباية": { unit: "cup" },
  "كوبايات": { unit: "cup" },
  "اكواب": { unit: "cup" },
  "مج": { unit: "cup" },
  "cup": { unit: "cup" },
  "كوبين": { unit: "cup", amount: 2 },
  "كوبايتين": { unit: "cup", amount: 2 },
  // معالق
  "معلقة": { unit: "tbsp", spoon: true },
  "ملعقة": { unit: "tbsp", spoon: true },
  "ملاعق": { unit: "tbsp", spoon: true },
  "معالق": { unit: "tbsp", spoon: true },
  "معلقة كبيرة": { unit: "tbsp" },
  "ملعقة كبيرة": { unit: "tbsp" },
  "معلقة طعام": { unit: "tbsp" },
  "معلقة صغيرة": { unit: "tsp" },
  "ملعقة صغيرة": { unit: "tsp" },
  "معلقة شاي": { unit: "tsp" },
  "ملعقة شاي": { unit: "tsp" },
  "معلقتين": { unit: "tbsp", amount: 2, spoon: true },
  "ملعقتين": { unit: "tbsp", amount: 2, spoon: true },
  "معلقتين صغيرة": { unit: "tsp", amount: 2 },
  "ملعقتين صغيرة": { unit: "tsp", amount: 2 },
  "tbsp": { unit: "tbsp" },
  "tsp": { unit: "tsp" },
  // عدد/قطعة
  "حبة": { unit: "piece" },
  "حبات": { unit: "piece" },
  "عدد": { unit: "piece" },
  "قطعة": { unit: "piece" },
  "قطع": { unit: "piece" },
  "فردة": { unit: "piece" },
  "حبتين": { unit: "piece", amount: 2 },
  "قطعتين": { unit: "piece", amount: 2 },
  "فردتين": { unit: "piece", amount: 2 },
  // رغيف
  "رغيف": { unit: "loaf" },
  "ارغفة": { unit: "loaf" },
  "رغيفين": { unit: "loaf", amount: 2 },
  // كف/حفنة
  "كف": { unit: "handful" },
  "كفة": { unit: "handful" },
  "حفنة": { unit: "handful" },
  "قبضة": { unit: "handful" },
  "كفين": { unit: "handful", amount: 2 },
  "حفنتين": { unit: "handful", amount: 2 },
  // شريحة
  "شريحة": { unit: "slice" },
  "شرائح": { unit: "slice" },
  "شريحتين": { unit: "slice", amount: 2 },
  // علبة
  "علبة": { unit: "piece" },
  "علب": { unit: "piece" },
  "علبتين": { unit: "piece", amount: 2 },
};

const SPOON_MODIFIERS = Object.fromEntries(
  Object.entries({
    "كبيرة": "tbsp",
    "كبار": "tbsp",
    "طعام": "tbsp",
    "صغيرة": "tsp",
    "صغار": "tsp",
    "شاي": "tsp",
  }).map(([key, value]) => [normalizeArabic(key), value])
);

const FILLERS = new Set(
  [
    "مطبوخ", "مطبوخة", "مسلوق", "مسلوقة", "مشوي", "مشوية", "مقلي", "مقلية", "نيء", "نيئة", "ني",
    "طازج", "طازجة", "جاهز", "جاهزة", "كبير", "كبيرة", "صغير", "صغيرة", "وسط", "متوسط", "متوسطة",
    "قليل", "خالي", "كامل", "دسم", "بدون", "من", "غير", "على", "فحم", "جلد", "عظم", "سادة", "خفيف", "خفيفة",
    "حلو", "حلوة", "مضاف", "فقط", "بس", "شوية", "شويه", "تقريبا", "حوالي", "و",
  ].map(normalizeArabic)
);

// حصة عادية (جرام) لو المستخدم مكتبش كمية.
const SERVING_GRAMS = {
  egg: 100,
  foul: 200,
  taameya: 120,
  lentils: 200,
  chicken_breast: 150,
  beef_lean: 120,
  beef_minced: 120,
  fish_bolti: 180,
  tuna: 120,
  milk: 250,
  greek_yogurt: 170,
  yogurt_plain: 170,
  cottage: 100,
  cheese_roumi: 30,
  rice: 150,
  pasta: 150,
  potato: 200,
  oats: 40,
  bread_baladi: 80,
  toast: 30,
  dates: 24,
  oil: 10,
  ghee: 10,
  tahini: 15,
  almonds: 25,
  honey: 15,
  sugar: 5,
  salad: 150,
  cooked_veg: 150,
  molokhia: 200,
  tomato: 120,
  cucumber: 100,
  lettuce: 50,
  banana: 120,
  apple: 180,
  orange: 150,
};

const UNIT_GRAMS = {
  rice: { cup: 160, tbsp: 12 },
  pasta: { cup: 140 },
  oats: { cup: 80, tbsp: 8 },
  milk: { cup: 250 },
  greek_yogurt: { cup: 245 },
  yogurt_plain: { cup: 245 },
  foul: { cup: 200 },
  lentils: { cup: 200 },
  cooked_veg: { cup: 150 },
  salad: { cup: 80 },
  molokhia: { cup: 240 },
  oil: { cup: 216, tbsp: 13.5, tsp: 4.5 },
  ghee: { cup: 216, tbsp: 14, tsp: 4.5 },
  honey: { cup: 340, tbsp: 21, tsp: 7 },
  tahini: { tbsp: 15, tsp: 5 },
  sugar: { cup: 200, tbsp: 12.5, tsp: 4 },
  almonds: { cup: 140, handful: 28, tbsp: 9 },
  dates: { handful: 30 },
  cottage: { cup: 220, tbsp: 15 },
  cheese_roumi: { slice: 15 },
  toast: { slice: 30 },
};

const DEFAULT_UNIT_GRAMS = { cup: 200, tbsp: 15, tsp: 5, handful: 30, slice: 25 };

const NORMALIZED_UNIT_TOKENS = new Map(
  Object.entries(UNIT_TOKENS).map(([key, value]) => [normAlias(key), value])
);
const NORMALIZED_NUMBER_WORDS = new Map(
  Object.entries(NUMBER_WORDS).map(([key, value]) => [normalizeArabic(key), value])
);

function unitGramsFor(foodId, unit) {
  const food = FOODS[foodId];
  if (!food) return null;
  if (unit === "piece" || unit === "loaf") return food.piece?.grams ?? null;
  if (unit === "slice" && food.piece?.nameAr === "شريحة") return food.piece.grams;
  const table = UNIT_GRAMS[foodId] ?? {};
  if (Number.isFinite(table[unit])) return table[unit];
  if (unit === "cup" && food.piece?.nameAr === "كوباية") return food.piece.grams;
  if (Number.isFinite(DEFAULT_UNIT_GRAMS[unit])) return DEFAULT_UNIT_GRAMS[unit];
  return null;
}

/* ---------- التقسيم والتطبيع ---------- */

function toLatinDigits(text) {
  return String(text)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function splitSegments(raw) {
  const cleaned = String(raw ?? "")
    .replace(/(\d)[,،](\d)/g, "$1.$2")
    .replace(/\s+/g, " ")
    .replace(/\s+و\s+نص(?:ف)?(?=$|\s|[,،+؛;])/g, " ونص")
    .replace(/[\n\r؛;،,+]+/g, "|")
    .replace(/\s+مع\s+/g, "|")
    .replace(/\s+و\s+(?!ونص(?=$|\s))\s*/g, "|")
    .replace(/\s+و(?!نص|احد|احده|احدي)(?=\S)/g, "|");
  return cleaned
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeSegment(segment) {
  return normalizeArabic(toLatinDigits(segment).replace(/[()[\]{}"]/g, " "));
}

function findAlias(segmentTokens, strippedText) {
  for (const alias of ALIASES) {
    const idx = strippedText.indexOf(alias.text);
    if (idx < 0) continue;
    const end = idx + alias.text.length;
    const beforeOk = idx === 0 || strippedText[idx - 1] === " ";
    const afterOk = end === strippedText.length || strippedText[end] === " ";
    if (!beforeOk || !afterOk) continue;
    const wordsBefore = idx === 0 ? 0 : strippedText.slice(0, idx).trim().split(" ").filter(Boolean).length;
    return { alias, start: wordsBefore, count: alias.words };
  }
  return null;
}

/* ---------- قراءة الكمية من الكلام المتبقي ---------- */

function classifyTokens(tokens) {
  const result = { num: null, unit: null, half: false, leftover: [], badNumber: false };
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i];
    if (!token) continue;
    const attached = token.match(/^(\d+(?:\.\d+)?)(\D.*)$/);
    if (attached) {
      // زي «200جرام» أو «2بيضة»: نفصل الرقم عن الكلمة اللي بعده.
      tokens.splice(i, 1, attached[1], attached[2]);
      token = tokens[i];
    }
    if (token === "ونص" || token === "ونصف") {
      result.half = true;
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(token)) {
      const value = Number(token);
      if (result.num !== null || !Number.isFinite(value)) result.badNumber = true;
      else result.num = value;
      continue;
    }
    if (NORMALIZED_NUMBER_WORDS.has(token)) {
      if (result.num !== null) result.badNumber = true;
      else result.num = NORMALIZED_NUMBER_WORDS.get(token);
      continue;
    }
    const unit = NORMALIZED_UNIT_TOKENS.get(token);
    if (unit) {
      if (result.unit !== null) {
        result.leftover.push(token);
        continue;
      }
      const next = tokens[i + 1] ? normAlias(tokens[i + 1]) : null;
      if (unit.spoon && next && SPOON_MODIFIERS[next]) {
        result.unit = { unit: SPOON_MODIFIERS[next], amount: unit.amount };
        i++;
      } else if (!unit.spoon && next && SPOON_MODIFIERS[next] && FILLERS.has(next)) {
        // «كوب صغيرة» مش معنى معروف: نسيبها ومش بنخمن.
        result.unit = unit;
      } else {
        result.unit = unit;
      }
      continue;
    }
    if (FILLERS.has(token)) continue;
    result.leftover.push(token);
  }
  return result;
}

function fmtAmount(n) {
  const rounded = Math.round(n * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded);
}

function quantityText(amount, effUnit, food, unitDef) {
  if (effUnit === "g") return amount >= 1000 ? `${round1(amount / 1000)} كجم` : `${fmtAmount(amount)} جرام`;
  if (effUnit === "kg") return `${fmtAmount(amount)} كجم`;
  if (effUnit === "piece" || effUnit === "loaf") {
    const piece = food.piece;
    if (!piece) return `${fmtAmount(amount)} قطعة`;
    if (amount === 0.25) return `ربع ${piece.nameAr}`;
    if (amount === 0.5) return `نص ${piece.nameAr}`;
    if (amount >= 2) return `${fmtAmount(amount)} ${piece.pluralAr ?? piece.nameAr}`;
    return `${fmtAmount(amount)} ${piece.nameAr}`;
  }
  if (effUnit === "cup") return `${fmtAmount(amount)} كوب`;
  if (effUnit === "tbsp") return `${fmtAmount(amount)} معلقة كبيرة`;
  if (effUnit === "tsp") return `${fmtAmount(amount)} معلقة صغيرة`;
  if (effUnit === "handful") return `${fmtAmount(amount)} حفنة`;
  if (effUnit === "slice") return `${fmtAmount(amount)} شريحة`;
  return unitDef?.labelAr ?? "";
}

function unknownMessage(raw, kind) {
  const clean = String(raw).trim();
  if (kind === "amount") return `مش عارف أقدّر كمية (${clean})، اكتبها بطريقة تانية أو اكتب الجرام`;
  return `مش عارف أقدّر (${clean})، اكتبه بطريقة تانية أو اكتب الجرام`;
}

/* ---------- المكوّن الواحد ---------- */

function parseSegment(raw) {
  const norm = normalizeSegment(raw);
  if (!norm) return { unknown: { raw, messageAr: unknownMessage(raw, "food") } };

  const tokens = norm.split(" ").filter(Boolean);
  // «من غير» و«على الفحم» وأمثالها: بنشيل الـ«ال» بس للمطابقة.
  const stripped = tokens.map(stripAl);
  const strippedText = stripped.join(" ");

  const hit = findAlias(tokens, strippedText);
  let foodId = null;
  let hint = null;
  let matchedAr = null;
  let restTokens = stripped;

  if (hit) {
    foodId = hit.alias.foodId;
    hint = hit.alias.hint;
    matchedAr = hit.alias.labelAr;
    restTokens = stripped.slice();
    restTokens.splice(hit.start, hit.count);
  } else {
    // «رغيف» أو «2 رغيف» من غير نوع عيش: بنعتبره عيش بلدي.
    const probe = classifyTokens(stripped.slice());
    if (probe.unit && probe.unit.unit === "loaf" && probe.leftover.length === 0) {
      foodId = "bread_baladi";
      matchedAr = "رغيف";
      restTokens = stripped.slice();
    } else {
      return { unknown: { raw, messageAr: unknownMessage(raw, "food") } };
    }
  }

  const food = FOODS[foodId];
  const qty = classifyTokens(restTokens);
  const effUnit = qty.unit?.unit ?? hint?.unit ?? (qty.num !== null && qty.badNumber === false ? "piece" : null);

  if (qty.badNumber || qty.leftover.length > 0) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount") } };
  }

  let amount = qty.num;
  if (amount === null) {
    if (qty.unit) amount = qty.unit.amount ?? 1;
    else if (hint) amount = hint.amount;
  }

  if (!effUnit) {
    // مفيش كمية واضحة: بنفترض حصة عادية ونقول للمستخدم.
    const serving = SERVING_GRAMS[foodId] ?? food.piece?.grams ?? 100;
    const grams = Math.max(1, Math.round(serving * (qty.half ? 1.5 : 1)));
    return {
      item: buildItem({ raw, foodId, matchedAr, grams, quantityAr: "حصة عادية", assumed: true }),
    };
  }

  if (amount === null || !Number.isFinite(amount) || amount <= 0) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount") } };
  }
  if (qty.half) amount += 0.5;

  let grams;
  if (effUnit === "g") grams = amount;
  else if (effUnit === "kg") grams = amount * 1000;
  else {
    const perUnit = unitGramsFor(foodId, effUnit);
    if (!Number.isFinite(perUnit)) {
      return { unknown: { raw, messageAr: unknownMessage(raw, "amount") } };
    }
    grams = amount * perUnit;
  }

  const roundedGrams = Math.max(1, Math.round(grams));
  if (!Number.isFinite(roundedGrams) || roundedGrams > MAX_GRAMS) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount") } };
  }

  const unitDef = UNIT_TOKENS[matchedAr] ?? null;
  return {
    item: buildItem({
      raw,
      foodId,
      matchedAr,
      grams: roundedGrams,
      quantityAr: quantityText(amount, effUnit, food, unitDef),
      assumed: false,
    }),
  };
}

function buildItem({ raw, foodId, matchedAr, grams, quantityAr, assumed }) {
  const food = FOODS[foodId];
  const m = foodMacros(foodId, grams);
  return {
    raw: String(raw).trim(),
    foodId,
    nameAr: food.nameAr,
    matchedAr,
    grams,
    quantityAr,
    kcal: Math.round(m.kcal),
    proteinG: round1(m.protein),
    carbsG: round1(m.carbs),
    fatG: round1(m.fat),
    fiberG: round1(m.fiber),
    assumed,
    assumptionAr: assumed ? `افترضنا حصة عادية (${grams} جم)` : null,
    ...foodPortion(food),
  };
}

/* ---------- الجمع ---------- */

export function sumMealItems(items = []) {
  return {
    kcal: Math.round(items.reduce((s, it) => s + (Number(it.kcal) || 0), 0)),
    proteinG: round1(items.reduce((s, it) => s + (Number(it.proteinG) || 0), 0)),
    carbsG: round1(items.reduce((s, it) => s + (Number(it.carbsG) || 0), 0)),
    fatG: round1(items.reduce((s, it) => s + (Number(it.fatG) || 0), 0)),
    fiberG: round1(items.reduce((s, it) => s + (Number(it.fiberG) || 0), 0)),
  };
}

/**
 * بيحلل نص الأكلة ويرجع المكوّنات والمجهول والمجموع. من غير أي تخمين صامت.
 */
export function parseMealText(text) {
  const segments = splitSegments(text);
  const items = [];
  const unknown = [];
  const assumptions = [];

  if (segments.length === 0) {
    const raw = String(text ?? "").trim();
    if (raw) unknown.push({ raw, messageAr: unknownMessage(raw, "food") });
  }

  for (const segment of segments) {
    const result = parseSegment(segment);
    if (result.item) {
      items.push(result.item);
      if (result.item.assumed) assumptions.push(`${result.item.matchedAr}: ${result.item.assumptionAr}`);
    } else if (result.unknown) {
      unknown.push(result.unknown);
    }
  }

  const totals = sumMealItems(items);
  let noteAr = "المجموع محسوب من كل المكوّنات اللي فوق.";
  if (unknown.length > 0) {
    noteAr =
      unknown.length === 1
        ? "المجموع ده من غير المكوّن اللي في قايمة «مش عارف أقدّره» فوق."
        : "المجموع ده من غير المكوّنات اللي في قايمة «مش عارف أقدّرها» فوق.";
  }
  return { items, unknown, assumptions, totals, noteAr };
}
