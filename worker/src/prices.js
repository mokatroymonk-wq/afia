// أسعار تقريبية للكيلو بالجنيه المصري لأصناف قائمة المشتريات.
// الأسعار دي تقديرية للمساعدة في الميزانية، وبتتغير من مكان لمكان ومن وقت للتاني.
// لما يتحدّث جدول الأسعار، غيّر PRICES_UPDATED_AT.

export const PRICES_UPDATED_AT = "2026-12-27";

export const PRICE_NOTE_AR =
  "الأسعار تقريبية وممكن تختلف من مكان لمكان ومن وقت للتاني، وبنحدّثها أول بأول.";

export const PRICE_BASIS_AR = "سعر تقديري للكيلو حسب أسعار السوق في مصر.";

// كل الأسعار بالجنيه المصري للكيلو (للأصناف اللي بتتباع بالعدد بنحوّلها للكيلو).
export const SHOP_PRICES = Object.freeze({
  // بروتين
  chicken_breast: 250,
  beef_lean: 450,
  beef_minced: 420,
  fish_bolti: 130,
  tuna: 600,
  // ألبان وبيض
  egg: 110,
  milk: 42,
  greek_yogurt: 110,
  yogurt_plain: 60,
  cottage: 90,
  cheese_roumi: 420,
  // نشويات وعيش
  rice: 45,
  pasta: 40,
  potato: 25,
  oats: 110,
  bread_baladi: 25,
  toast: 60,
  // خضار وفاكهة
  salad: 30,
  cooked_veg: 35,
  molokhia: 60,
  tomato: 25,
  cucumber: 25,
  lettuce: 30,
  banana: 30,
  apple: 80,
  orange: 25,
  // بقالة وزيوت
  foul: 55,
  taameya: 160,
  lentils: 60,
  dates: 120,
  oil: 280,
  ghee: 480,
  tahini: 280,
  almonds: 450,
  honey: 350,
  sugar: 40,
});

/** السعر التقريبي بالجنيه لكمية بالجرام. بيرجع null لو الصنف مش في جدول الأسعار. */
export function priceFor(foodId, grams) {
  const perKg = SHOP_PRICES[foodId];
  if (!Number.isFinite(perKg)) return null;
  const g = Number(grams);
  if (!Number.isFinite(g) || g <= 0) return 0;
  return Math.max(1, Math.round((g / 1000) * perKg));
}

/** نص السعر التقريبي اللي بيتعرض للمستخدم، زي «حوالي 12 ج.م». */
export function priceDisplayAr(priceEgp) {
  if (!Number.isFinite(priceEgp)) return "";
  return `حوالي ${Math.round(priceEgp)} ج.م`;
}

/** حقول السعر اللي بتتحط على كل صنف في قائمة المشتريات. */
export function buildPriceFields(foodId, grams) {
  const priceEgp = priceFor(foodId, grams);
  return {
    priceEgp,
    priceDisplayAr: priceEgp === null ? "" : priceDisplayAr(priceEgp),
  };
}

/** مجموع تقديري لقائمة أصناف: بيجمع أسعار الأصناف بعد تقريبها عشان الأرقام متسقة. */
export function estimateTotalEgp(items = []) {
  return items.reduce((sum, item) => sum + (Number.isFinite(item.priceEgp) ? item.priceEgp : 0), 0);
}

export function totalDisplayAr(totalEgp) {
  return `حوالي ${Math.round(totalEgp)} ج.م`;
}
