// قاعدة أكلات عربية ومتوفرة في مصر. القيم لكل 100 جرام (مطبوخة/جاهزة للأكل).

export const SHOP_GROUPS = Object.freeze({
  protein: "بروتين ولحوم",
  dairy: "ألبان وبيض",
  carbs: "نشويات وعيش",
  produce: "خضار وفاكهة",
  pantry: "بقالة وزيوت",
});

export const SHOP_GROUP_ORDER = Object.freeze(["protein", "dairy", "carbs", "produce", "pantry"]);

export const FOODS = Object.freeze({
  egg: {
    nameAr: "بيض مسلوق",
    role: "protein",
    tags: ["egg"],
    per100: { kcal: 155, protein: 13, carbs: 1.1, fat: 11, fiber: 0 },
    step: 50,
    piece: { grams: 50, nameAr: "بيضة", pluralAr: "بيضات" },
    shop: "dairy",
  },
  foul: {
    nameAr: "فول مدمس",
    role: "protein",
    tags: ["foul", "legume"],
    per100: { kcal: 110, protein: 7.6, carbs: 19, fat: 0.6, fiber: 5.5 },
    step: 10,
    shop: "pantry",
  },
  taameya: {
    nameAr: "طعمية",
    role: "protein",
    tags: ["foul", "legume"],
    per100: { kcal: 320, protein: 13, carbs: 31, fat: 17, fiber: 5 },
    step: 30,
    piece: { grams: 30, nameAr: "قرص", pluralAr: "أقراص" },
    shop: "pantry",
    shopNameAr: "طعمية (جاهزة)",
  },
  lentils: {
    nameAr: "عدس مطبوخ",
    role: "protein",
    tags: ["legume"],
    per100: { kcal: 116, protein: 9, carbs: 20, fat: 0.4, fiber: 7.9 },
    step: 10,
    shop: "pantry",
    shopNameAr: "عدس (نيء)",
    shopFactor: 0.4,
  },
  chicken_breast: {
    nameAr: "صدر فراخ مشوي",
    role: "protein",
    tags: ["poultry"],
    per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
    step: 10,
    shop: "protein",
    shopNameAr: "صدور فراخ (نيئة)",
    shopFactor: 1.3,
  },
  beef_lean: {
    nameAr: "لحمة بقري مشوية",
    role: "protein",
    tags: ["redmeat"],
    per100: { kcal: 213, protein: 27, carbs: 0, fat: 11, fiber: 0 },
    step: 10,
    shop: "protein",
    shopNameAr: "لحمة بقري (نيئة)",
    shopFactor: 1.3,
  },
  beef_minced: {
    nameAr: "لحمة مفرومة مطبوخة",
    role: "protein",
    tags: ["redmeat"],
    per100: { kcal: 250, protein: 26, carbs: 0, fat: 16, fiber: 0 },
    step: 10,
    shop: "protein",
    shopNameAr: "لحمة مفرومة (نيئة)",
    shopFactor: 1.25,
  },
  fish_bolti: {
    nameAr: "سمك بلطي مشوي",
    role: "protein",
    tags: ["fish"],
    per100: { kcal: 128, protein: 26, carbs: 0, fat: 2.6, fiber: 0 },
    step: 10,
    shop: "protein",
    shopNameAr: "سمك بلطي (طازج/نيء)",
    shopFactor: 1.25,
  },
  tuna: {
    nameAr: "تونة معلبة في الماء",
    role: "protein",
    tags: ["fish"],
    per100: { kcal: 116, protein: 26, carbs: 0, fat: 1, fiber: 0 },
    step: 10,
    piece: { grams: 80, nameAr: "علبة", pluralAr: "علب" },
    shop: "pantry",
  },
  milk: {
    nameAr: "لبن قليل الدسم",
    role: "protein",
    tags: ["dairy"],
    per100: { kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.5, fiber: 0 },
    step: 10,
    piece: { grams: 250, nameAr: "كوباية", pluralAr: "كوبايات" },
    shop: "dairy",
  },
  greek_yogurt: {
    nameAr: "زبادي يوناني",
    role: "protein",
    tags: ["dairy"],
    per100: { kcal: 97, protein: 9, carbs: 4, fat: 5, fiber: 0 },
    step: 10,
    piece: { grams: 170, nameAr: "علبة", pluralAr: "علب" },
    shop: "dairy",
  },
  yogurt_plain: {
    nameAr: "زبادي عادي",
    role: "protein",
    tags: ["dairy"],
    per100: { kcal: 60, protein: 3.5, carbs: 5, fat: 3, fiber: 0 },
    step: 10,
    piece: { grams: 170, nameAr: "علبة", pluralAr: "علب" },
    shop: "dairy",
  },
  cottage: {
    nameAr: "جبن قريش",
    role: "protein",
    tags: ["dairy"],
    per100: { kcal: 98, protein: 11, carbs: 3.4, fat: 4.3, fiber: 0 },
    step: 10,
    shop: "dairy",
  },
  cheese_roumi: {
    nameAr: "جبنة رومي",
    role: "protein",
    tags: ["dairy"],
    per100: { kcal: 380, protein: 25, carbs: 1, fat: 30, fiber: 0 },
    step: 15,
    piece: { grams: 15, nameAr: "شريحة", pluralAr: "شرائح" },
    shop: "dairy",
  },
  rice: {
    nameAr: "رز أبيض مطبوخ",
    role: "carb",
    tags: ["rice"],
    per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 },
    step: 10,
    shop: "carbs",
    shopNameAr: "رز أبيض (نيء)",
    shopFactor: 0.4,
  },
  pasta: {
    nameAr: "مكرونة مسلوقة",
    role: "carb",
    tags: ["pasta"],
    per100: { kcal: 158, protein: 5.8, carbs: 31, fat: 0.9, fiber: 1.8 },
    step: 10,
    shop: "carbs",
    shopNameAr: "مكرونة (نيئة)",
    shopFactor: 0.45,
  },
  potato: {
    nameAr: "بطاطس مسلوقة",
    role: "carb",
    tags: ["potato"],
    per100: { kcal: 87, protein: 1.9, carbs: 20, fat: 0.1, fiber: 1.8 },
    step: 10,
    shop: "carbs",
  },
  oats: {
    nameAr: "شوفان",
    role: "carb",
    tags: ["oats"],
    per100: { kcal: 389, protein: 16.9, carbs: 66, fat: 6.9, fiber: 10.6 },
    step: 10,
    shop: "pantry",
  },
  bread_baladi: {
    nameAr: "عيش بلدي",
    role: "carb",
    tags: ["bread"],
    per100: { kcal: 240, protein: 8, carbs: 50, fat: 1.5, fiber: 4.2 },
    step: 40,
    piece: { grams: 80, nameAr: "رغيف", pluralAr: "أرغفة" },
    shop: "carbs",
  },
  toast: {
    nameAr: "توست أسمر",
    role: "carb",
    tags: ["bread"],
    per100: { kcal: 247, protein: 9, carbs: 45, fat: 3.3, fiber: 6 },
    step: 30,
    piece: { grams: 30, nameAr: "شريحة", pluralAr: "شرائح" },
    shop: "carbs",
  },
  dates: {
    nameAr: "بلح",
    role: "carb",
    tags: ["dates"],
    per100: { kcal: 282, protein: 2.5, carbs: 75, fat: 0.4, fiber: 8 },
    step: 10,
    piece: { grams: 8, nameAr: "حبة", pluralAr: "حبات" },
    shop: "pantry",
  },
  oil: {
    nameAr: "زيت زيتون",
    role: "fat",
    tags: ["oil"],
    per100: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    step: 5,
    shop: "pantry",
  },
  ghee: {
    nameAr: "سمنة",
    role: "fat",
    tags: ["oil"],
    per100: { kcal: 900, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    step: 5,
    shop: "pantry",
  },
  tahini: {
    nameAr: "طحينة",
    role: "fat",
    tags: ["nuts"],
    per100: { kcal: 595, protein: 17, carbs: 21, fat: 53, fiber: 9.3 },
    step: 5,
    shop: "pantry",
  },
  almonds: {
    nameAr: "لوز",
    role: "fat",
    tags: ["nuts"],
    per100: { kcal: 579, protein: 21, carbs: 22, fat: 50, fiber: 12.5 },
    step: 10,
    shop: "pantry",
  },
  honey: {
    nameAr: "عسل",
    role: "carb",
    tags: ["sweet"],
    per100: { kcal: 304, protein: 0.3, carbs: 82, fat: 0, fiber: 0.2 },
    step: 5,
    shop: "pantry",
  },
  sugar: {
    nameAr: "سكر",
    role: "carb",
    tags: ["sweet"],
    per100: { kcal: 387, protein: 0, carbs: 100, fat: 0, fiber: 0 },
    step: 5,
    shop: "pantry",
  },
  salad: {
    nameAr: "سلطة خضرا (خيار وطماطم وخس)",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 30, protein: 1.2, carbs: 5, fat: 0.3, fiber: 2 },
    step: 10,
    shop: "produce",
  },
  cooked_veg: {
    nameAr: "خضار مطبوخة",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 60, protein: 2, carbs: 9, fat: 2, fiber: 3 },
    step: 10,
    shop: "produce",
  },
  molokhia: {
    nameAr: "ملوخية مطبوخة",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 70, protein: 4, carbs: 6, fat: 3, fiber: 2 },
    step: 10,
    shop: "produce",
  },
  tomato: {
    nameAr: "طماطم",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 },
    step: 10,
    piece: { grams: 120, nameAr: "حبة", pluralAr: "حبات" },
    shop: "produce",
  },
  cucumber: {
    nameAr: "خيار",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5 },
    step: 10,
    piece: { grams: 100, nameAr: "خيارة", pluralAr: "خيارات" },
    shop: "produce",
  },
  lettuce: {
    nameAr: "خس",
    role: "carb",
    tags: ["veg"],
    per100: { kcal: 15, protein: 1.4, carbs: 2.9, fat: 0.2, fiber: 1.3 },
    step: 10,
    shop: "produce",
  },
  banana: {
    nameAr: "موز",
    role: "carb",
    tags: ["fruit"],
    per100: { kcal: 89, protein: 1.1, carbs: 23, fat: 0.3, fiber: 2.6 },
    step: 10,
    piece: { grams: 120, nameAr: "موزة", pluralAr: "موزات" },
    shop: "produce",
  },
  apple: {
    nameAr: "تفاح",
    role: "carb",
    tags: ["fruit"],
    per100: { kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, fiber: 2.4 },
    step: 10,
    piece: { grams: 180, nameAr: "تفاحة", pluralAr: "تفاحات" },
    shop: "produce",
  },
  orange: {
    nameAr: "برتقال",
    role: "carb",
    tags: ["fruit"],
    per100: { kcal: 47, protein: 0.9, carbs: 12, fat: 0.1, fiber: 2.4 },
    step: 10,
    piece: { grams: 150, nameAr: "برتقالاية", pluralAr: "برتقالايات" },
    shop: "produce",
  },
});

const round1 = (n) => Math.round(n * 10) / 10;

export function foodMacros(foodId, grams) {
  const food = FOODS[foodId];
  if (!food) throw new Error(`Unknown food: ${foodId}`);
  const f = grams / 100;
  return {
    kcal: food.per100.kcal * f,
    protein: food.per100.protein * f,
    carbs: food.per100.carbs * f,
    fat: food.per100.fat * f,
    fiber: (food.per100.fiber ?? 0) * f,
  };
}

export function describePiece(food, grams) {
  if (!food.piece) return null;
  const n = grams / food.piece.grams;
  if (n >= 2) {
    const count = Math.round(n);
    return `حوالي ${count} ${food.piece.pluralAr ?? food.piece.nameAr}`;
  }
  const half = Math.round(n * 2) / 2;
  if (half <= 0) return null;
  if (half === 0.5) return `نص ${food.piece.nameAr}`;
  return `حوالي ${half} ${food.piece.nameAr}`;
}

export function buildFoodItem(foodId, grams) {
  const food = FOODS[foodId];
  const m = foodMacros(foodId, grams);
  return {
    foodId,
    nameAr: food.nameAr,
    grams,
    unitAr: "جم",
    approxAr: describePiece(food, grams),
    kcal: Math.round(m.kcal),
    proteinG: round1(m.protein),
    carbsG: round1(m.carbs),
    fatG: round1(m.fat),
    fiberG: round1(m.fiber),
  };
}
