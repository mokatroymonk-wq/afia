// أسعار تقريبية للكيلو بالجنيه المصري لأصناف قائمة المشتريات.
// فيه جدولين:
//  1) LIVE_PRICES (من livePrices.json) — أسعار حية من مصادر أونلاين بتتحدث أوتوماتيك
//     (سوق العبور للجملة + كارفور مصر أونلاين + متوسط سوبر ماركت القاهرة) عن طريق worker/scripts/sync-prices.mjs.
//  2) SHOP_PRICES — تقدير محلي احتياطي للأصناف اللي ملهاش مصدر حي، أو لو المصدر وقع.
// الأسعار تقريبية للمساعدة في الميزانية، وبتتغير من متجر لمتجر ومن وقت للتاني.

import liveData from "./livePrices.json" with { type: "json" };
import { LIVE_SOURCES } from "./priceSources.js";

export const FALLBACK_PRICES_UPDATED_AT = "2026-12-27";

export const LIVE_PRICES = liveData;

// آخر تاريخ اتحدّثت فيه الأسعار الحية (أو تاريخ الجدول الاحتياطي لو مفيش أسعار حية).
export const PRICES_UPDATED_AT = (() => {
  const iso = liveData?.updatedAt;
  if (iso && Number.isFinite(Date.parse(iso))) return cairoDateString(new Date(iso));
  return FALLBACK_PRICES_UPDATED_AT;
})();

export const PRICE_NOTE_AR =
  "الأسعار تقريبية ومحدّثة من السوق المصري (أونلاين ومن السوق المحلي)، وممكن تختلف من متجر للتاني ومن وقت للتاني.";

export const PRICE_BASIS_AR =
  "الأسعار الحية متوسطة من السوق المصري: سوق العبور للجملة (مع هامش تجزئة تقديري) للخضار والفاكهة والسمك، وكارفور مصر أونلاين (فرع المعادي) للبروتين والألبان والبقالة، ومتوسط أسعار السوبر ماركت في القاهرة كبديل احتياطي. صدور الفراخ (البانيه) من كارفور أونلاين، ولو مش متاحة في المدى الطبيعي بنرجع لمعايرة السوق المحلي. والأصناف اللي ملهاش مصدر أونلاين بتاخد تقدير محلي.";

export const FALLBACK_SOURCE_AR = "تقدير محلي";
export const PRICES_STALE_AFTER_HOURS = 48;

// تقدير محلي احتياطي بالجنيه المصري للكيلو (للأصناف اللي ملهاش مصدر أونلاين).
export const SHOP_PRICES = Object.freeze({
  // بروتين
  chicken_breast: 200,
  beef_lean: 470,
  beef_minced: 450,
  fish_bolti: 105,
  tuna: 350,
  // ألبان وبيض
  egg: 135,
  milk: 55,
  greek_yogurt: 190,
  yogurt_plain: 80,
  cottage: 110,
  cheese_roumi: 500,
  // نشويات وعيش
  rice: 38,
  pasta: 58,
  potato: 22,
  oats: 130,
  bread_baladi: 25,
  toast: 112,
  // خضار وفاكهة
  salad: 22,
  cooked_veg: 26,
  molokhia: 30,
  tomato: 27,
  cucumber: 22,
  lettuce: 12,
  banana: 28,
  apple: 85,
  orange: 18,
  // بقالة وزيوت
  foul: 110,
  taameya: 160,
  lentils: 120,
  dates: 120,
  oil: 800,
  ghee: 140,
  tahini: 280,
  almonds: 450,
  honey: 350,
  sugar: 38,
});

/** السعر الحي لصنف: { pricePerKg, sourceId, sourceAr, updatedAt } أو null. */
export function livePriceFor(foodId) {
  const item = liveData?.items?.[foodId];
  if (!item || !Number.isFinite(item.pricePerKg) || item.pricePerKg <= 0) return null;
  return item;
}

/** سعر الكيلو المستخدم فعليًا: الحي لو موجود، وإلا التقدير المحلي. */
export function pricePerKgFor(foodId) {
  const live = livePriceFor(foodId);
  if (live) return live.pricePerKg;
  const fallback = SHOP_PRICES[foodId];
  return Number.isFinite(fallback) ? fallback : null;
}

/** السعر التقريبي بالجنيه لكمية بالجرام. بيرجع null لو الصنف مش في جدول الأسعار. */
export function priceFor(foodId, grams) {
  const perKg = pricePerKgFor(foodId);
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

/** مصدر سعر الصنف بالعربي (حي أو تقدير محلي). */
export function priceSourceAr(foodId) {
  const live = livePriceFor(foodId);
  if (live) return live.sourceAr || LIVE_SOURCES[live.sourceId]?.shortAr || "سوق مصري";
  return FALLBACK_SOURCE_AR;
}

/** تاريخ آخر تحديث لسعر الصنف (ISO). */
export function priceUpdatedAt(foodId) {
  const live = livePriceFor(foodId);
  if (live && Number.isFinite(Date.parse(live.updatedAt))) return live.updatedAt;
  return `${FALLBACK_PRICES_UPDATED_AT}T00:00:00.000Z`;
}

/** حقول السعر اللي بتتحط على كل صنف في قائمة المشتريات. */
export function buildPriceFields(foodId, grams) {
  const priceEgp = priceFor(foodId, grams);
  return {
    priceEgp,
    priceDisplayAr: priceEgp === null ? "" : priceDisplayAr(priceEgp),
    priceSourceAr: priceEgp === null ? "" : priceSourceAr(foodId),
    priceUpdatedAt: priceEgp === null ? "" : priceUpdatedAt(foodId),
  };
}

/** مجموع تقديري لقائمة أصناف: بيجمع أسعار الأصناف بعد تقريبها عشان الأرقام متسقة. */
export function estimateTotalEgp(items = []) {
  return items.reduce((sum, item) => sum + (Number.isFinite(item.priceEgp) ? item.priceEgp : 0), 0);
}

export function totalDisplayAr(totalEgp) {
  return `حوالي ${Math.round(totalEgp)} ج.م`;
}

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

function cairoParts(date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day), h: Number(parts.hour) };
}

function cairoDateString(date) {
  const { y, m, d } = cairoParts(date);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function hourPhraseAr(h) {
  if (h < 3) return "بعد نص الليل";
  if (h < 12) return `${h} صباحًا`;
  if (h === 12) return "الضهر";
  if (h < 16) return `${h - 12} بعد الضهر`;
  if (h < 20) return `${h - 12} عصرًا`;
  return `${h - 12} بالليل`;
}

/** «آخر تحديث للأسعار» بالعربي المصري: «النهاردة 6 صباحًا» / «امبارح 4 عصرًا» / «27 ديسمبر». */
export function formatPriceUpdatedAr(iso, now = Date.now()) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const then = cairoParts(date);
  const today = cairoParts(new Date(now));
  const dayDiff = Math.round(
    (Date.UTC(today.y, today.m - 1, today.d) - Date.UTC(then.y, then.m - 1, then.d)) / 86400000
  );
  if (dayDiff === 0) return `النهاردة ${hourPhraseAr(then.h)}`;
  if (dayDiff === 1) return `امبارح ${hourPhraseAr(then.h)}`;
  return `${then.d} ${AR_MONTHS[then.m - 1]}`;
}

/** هل آخر تحديث للأسعار بقى قديم (أكتر من 48 ساعة)؟ */
export function isPricesStale(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return true;
  return now - t > PRICES_STALE_AFTER_HOURS * 3600 * 1000;
}

/** حقول الأسعار اللي بتتحط في shoppingList في /api/plan. */
export function buildShoppingPriceMeta(now = Date.now()) {
  const iso = liveData?.updatedAt && Number.isFinite(Date.parse(liveData.updatedAt))
    ? liveData.updatedAt
    : `${FALLBACK_PRICES_UPDATED_AT}T00:00:00.000Z`;
  const updatedAr = formatPriceUpdatedAr(iso, now);
  const stale = isPricesStale(iso, now);
  const srcIds = Object.values(liveData?.sources ?? {})
    .filter((s) => s && s.ok)
    .map((s) => s.id);
  return {
    priceNoteAr: PRICE_NOTE_AR,
    priceBasisAr: PRICE_BASIS_AR,
    pricesUpdatedAt: iso,
    pricesUpdatedAr: updatedAr,
    pricesUpdatedDisplayAr: updatedAr ? `آخر تحديث للأسعار: ${updatedAr}` : "",
    pricesStale: stale,
    pricesStaleNoteAr: stale ? "آخر تحديث للأسعار بقاله فترة، وبنحاول نحدّثها تاني قريب." : "",
    pricesSourcesAr: srcIds.map((id) => LIVE_SOURCES[id]?.nameAr ?? id),
  };
}

/** نسبة تغطية الأسعار الحية من أصناف قائمة المشتريات (للاختبارات والتشخيص). */
export function livePriceCoverage(foodIds = Object.keys(SHOP_PRICES)) {
  const covered = foodIds.filter((id) => livePriceFor(id));
  return { covered: covered.length, total: foodIds.length, pct: Math.round((covered.length / foodIds.length) * 100) };
}
