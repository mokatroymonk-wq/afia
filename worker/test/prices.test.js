import test from "node:test";
import assert from "node:assert/strict";
import { FOODS } from "../src/foods.js";
import {
  FALLBACK_PRICES_UPDATED_AT,
  LIVE_PRICES,
  PRICES_UPDATED_AT,
  PRICE_NOTE_AR,
  SHOP_PRICES,
  buildPriceFields,
  buildShoppingPriceMeta,
  estimateTotalEgp,
  formatPriceUpdatedAr,
  isPricesStale,
  livePriceCoverage,
  livePriceFor,
  priceDisplayAr,
  priceFor,
  pricePerKgFor,
  priceSourceAr,
  totalDisplayAr,
} from "../src/prices.js";
import { buildPlan } from "../src/plan.js";
import { ADMIN_ACCESS } from "../src/config.js";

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

test("جدول الأسعار فيه سعر لكل صنف في قاعدة الأكل وتاريخ تحديث", () => {
  for (const foodId of Object.keys(FOODS)) {
    assert.ok(Number.isFinite(SHOP_PRICES[foodId]) && SHOP_PRICES[foodId] > 0, `ناقص سعر: ${foodId}`);
  }
  for (const foodId of Object.keys(SHOP_PRICES)) {
    assert.ok(FOODS[foodId], `سعر لصنف مش موجود في قاعدة الأكل: ${foodId}`);
  }
  assert.match(PRICES_UPDATED_AT, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(FALLBACK_PRICES_UPDATED_AT, /^\d{4}-\d{2}-\d{2}$/);
});

test("الأسعار الحية: مغطية أغلب أصناف المشتريات وبمصدر وتاريخ لكل صنف", () => {
  const coverage = livePriceCoverage();
  assert.ok(coverage.pct >= 60, `التغطية ${coverage.pct}%`);
  assert.ok(Number.isFinite(Date.parse(LIVE_PRICES.updatedAt)));
  const sources = Object.values(LIVE_PRICES.sources);
  assert.ok(sources.length >= 2);
  for (const [foodId, item] of Object.entries(LIVE_PRICES.items)) {
    assert.ok(FOODS[foodId], `سعر حي لصنف مش في قاعدة الأكل: ${foodId}`);
    assert.ok(item.pricePerKg > 0 && item.pricePerKg < 5000, `${foodId} = ${item.pricePerKg}`);
    assert.ok(["obour", "carrefour", "cairo", "local"].includes(item.sourceId), `مصدر غريب: ${item.sourceId}`);
    assert.ok(item.sourceAr.length > 3);
    assert.ok(Number.isFinite(Date.parse(item.updatedAt)));
    assert.equal(pricePerKgFor(foodId), item.pricePerKg);
    assert.equal(priceSourceAr(foodId), item.sourceAr);
  }
  // كل صنف ليه مصدر: حي لو موجود، وإلا تقدير محلي.
  for (const foodId of Object.keys(SHOP_PRICES)) {
    assert.ok(priceSourceAr(foodId).length > 2, `مصدر ناقص: ${foodId}`);
    if (!livePriceFor(foodId)) assert.equal(pricePerKgFor(foodId), SHOP_PRICES[foodId]);
  }
});

test("الأسعار النهائية واقعية للسوق المصري (مراجعة 2027-01-01)", () => {
  // صدور الفراخ/البانيه: كارفور أونلاين (القاهرة) في حدود 190–340 (يناير 2027: 260/كجم).
  assert.ok(pricePerKgFor("chicken_breast") >= 190 && pricePerKgFor("chicken_breast") <= 340, `البانيه ${pricePerKgFor("chicken_breast")}`);
  // مصدر الفراخ: كارفور لو السحب نجح، أو معايرة السوق المحلي (200) لو كارفور فشل أو طلع رقم بره المدى.
  assert.ok(
    ["كارفور أونلاين (القاهرة)", "متوسط سعر السوق المحلي"].includes(priceSourceAr("chicken_breast")),
    `مصدر الفراخ غير متوقع: ${priceSourceAr("chicken_breast")}`,
  );
  // الخضار والفاكهة والسمك لسه من سوق العبور.
  assert.equal(priceSourceAr("tomato"), priceSourceAr("potato"));
  assert.ok(priceSourceAr("tomato").includes("العبور"));
  assert.ok(priceSourceAr("fish_bolti").includes("العبور"));
  assert.equal(priceFor("chicken_breast", 560), Math.round((560 / 1000) * pricePerKgFor("chicken_breast")));
  // السكر العادي مش السكر البني.
  assert.ok(pricePerKgFor("sugar") >= 25 && pricePerKgFor("sugar") <= 50, `السكر ${pricePerKgFor("sugar")}`);
  // اللحمة البلدية المكعبات مش الإسكالوب الـ 610.
  assert.ok(pricePerKgFor("beef_lean") >= 400 && pricePerKgFor("beef_lean") <= 520, `اللحمة ${pricePerKgFor("beef_lean")}`);
  assert.ok(pricePerKgFor("beef_minced") >= 320 && pricePerKgFor("beef_minced") <= 520, `المفروم ${pricePerKgFor("beef_minced")}`);
  // نطاقات واقعية لباقي الأصناف الحية.
  const ranges = {
    egg: [100, 180],
    milk: [45, 70],
    greek_yogurt: [150, 230],
    rice: [28, 50],
    pasta: [40, 80],
    toast: [85, 130],
    foul: [40, 150],
    lentils: [90, 150],
    oil: [600, 1000],
    ghee: [100, 180],
    fish_bolti: [70, 140],
    tomato: [10, 50],
    potato: [8, 35],
    cucumber: [8, 35],
    lettuce: [5, 25],
    banana: [15, 45],
    apple: [50, 120],
    orange: [8, 30],
    salad: [8, 40],
    cooked_veg: [8, 45],
  };
  for (const [foodId, [lo, hi]] of Object.entries(ranges)) {
    const v = pricePerKgFor(foodId);
    assert.ok(v >= lo && v <= hi, `${foodId} = ${v} خارج المدى ${lo}-${hi}`);
  }
  // الأصناف اللي ملهاش مصدر أونلاين بتفضل تقدير محلي ومصدرها «تقدير محلي».
  assert.equal(livePriceFor("tuna"), null);
  assert.equal(priceSourceAr("tuna"), "تقدير محلي");
});

test("نص التنبيه بالمعنى المطلوب: محدّث أونلاين من السوق المصري وممكن يختلف من متجر للتاني", () => {
  assert.ok(PRICE_NOTE_AR.includes("تقريبية"));
  assert.ok(PRICE_NOTE_AR.includes("أونلاين"));
  assert.ok(PRICE_NOTE_AR.includes("السوق المصري"));
  assert.ok(PRICE_NOTE_AR.includes("من متجر للتاني"));
  // ممنوع أي كلمة بتوحي إن الرقم نهائي
  for (const word of ["نهائي", "مؤكد", "ثابت", "مضمون"]) {
    assert.equal(PRICE_NOTE_AR.includes(word), false);
  }
});

test("حساب السعر: الكيلو والجرام والتقريب", () => {
  const perKg = pricePerKgFor("rice");
  assert.equal(priceFor("rice", 1000), perKg);
  assert.equal(priceFor("rice", 500), Math.round(perKg / 2));
  assert.equal(priceFor("rice", 250), Math.round(perKg / 4));
  assert.equal(priceFor("rice", 10), 1); // أقل من جنيه = 1 جنيه
  assert.equal(priceFor("rice", 0), 0);
  assert.equal(priceFor("not_a_food", 500), null);
  assert.equal(priceDisplayAr(12), "حوالي 12 ج.م");
  const fields = buildPriceFields("rice", 1000);
  assert.equal(fields.priceEgp, perKg);
  assert.equal(fields.priceDisplayAr, `حوالي ${perKg} ج.م`);
  assert.equal(fields.priceSourceAr, priceSourceAr("rice"));
  assert.ok(Number.isFinite(Date.parse(fields.priceUpdatedAt)));
});

test("المجموع التقديري = مجموع أسعار الأصناف", () => {
  const items = [{ priceEgp: 12 }, { priceEgp: 30 }, { priceEgp: 8 }];
  assert.equal(estimateTotalEgp(items), 50);
  assert.equal(estimateTotalEgp([]), 0);
  assert.equal(totalDisplayAr(50), "حوالي 50 ج.م");
});

test("تاريخ آخر تحديث للأسعار بالعربي: النهاردة / امبارح / تاريخ، وتحذير لو قديم", () => {
  const morning = "2026-12-28T04:00:00.000Z"; // 6 صباحًا بتوقيت القاهرة
  assert.equal(formatPriceUpdatedAr(morning, Date.parse("2026-12-28T12:00:00.000Z")), "النهاردة 6 صباحًا");
  assert.equal(formatPriceUpdatedAr(morning, Date.parse("2026-12-29T09:00:00.000Z")), "امبارح 6 صباحًا");
  assert.equal(formatPriceUpdatedAr("2026-12-20T04:00:00.000Z", Date.parse("2026-12-28T09:00:00.000Z")), "20 ديسمبر");
  assert.equal(formatPriceUpdatedAr("مش تاريخ", Date.parse("2026-12-28T09:00:00.000Z")), "");

  assert.equal(isPricesStale(morning, Date.parse("2026-12-29T04:00:00.000Z")), false);
  assert.equal(isPricesStale(morning, Date.parse("2026-12-30T06:00:00.000Z")), true);
  assert.equal(isPricesStale("مش تاريخ"), true);

  const freshNow = Date.parse(LIVE_PRICES.updatedAt) + 6 * 3600 * 1000;
  const fresh = buildShoppingPriceMeta(freshNow);
  assert.equal(fresh.priceNoteAr, PRICE_NOTE_AR);
  assert.equal(fresh.pricesUpdatedDisplayAr, `آخر تحديث للأسعار: ${formatPriceUpdatedAr(LIVE_PRICES.updatedAt, freshNow)}`);
  assert.ok(fresh.pricesUpdatedDisplayAr.startsWith("آخر تحديث للأسعار: "));
  assert.equal(fresh.pricesStale, false);
  assert.equal(fresh.pricesStaleNoteAr, "");
  assert.ok(fresh.pricesSourcesAr.length >= 2);

  const stale = buildShoppingPriceMeta(Date.parse("2027-01-05T12:00:00.000Z"));
  assert.equal(stale.pricesStale, true);
  assert.ok(stale.pricesStaleNoteAr.length > 10);
});

test("قائمة المشتريات: كل صنف له سعر ومصدر وتاريخ ومجموع تقديري وتنبيه", () => {
  const plan = buildPlan(base, admin);
  const list = plan.premium.shoppingList;
  assert.equal(list.priceNoteAr, PRICE_NOTE_AR);
  assert.equal(list.pricesUpdatedAt, LIVE_PRICES.updatedAt);
  assert.match(PRICES_UPDATED_AT, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(list.pricesUpdatedAr.length > 3);
  assert.equal(list.pricesUpdatedDisplayAr, `آخر تحديث للأسعار: ${list.pricesUpdatedAr}`);
  assert.equal(typeof list.pricesStale, "boolean");
  if (list.pricesStale) assert.ok(list.pricesStaleNoteAr.length > 10);
  else assert.equal(list.pricesStaleNoteAr, "");
  assert.ok(list.pricesSourcesAr.includes("سوق العبور للجملة"));
  const flat = list.groups.flatMap((g) => g.items);
  assert.equal(flat.length, list.totalItems);
  for (const item of flat) {
    assert.ok(Number.isFinite(item.priceEgp) && item.priceEgp > 0, `سعر ناقص: ${item.nameAr}`);
    assert.equal(item.priceDisplayAr, `حوالي ${item.priceEgp} ج.م`);
    assert.equal(item.priceEgp, Math.max(1, Math.round((item.grams / 1000) * pricePerKgFor(item.foodId))));
    assert.ok(item.priceSourceAr.length > 3, `مصدر ناقص: ${item.nameAr}`);
    assert.ok(Number.isFinite(Date.parse(item.priceUpdatedAt)));
  }
  assert.equal(list.estimatedTotalEgp, estimateTotalEgp(flat));
  assert.equal(list.estimatedTotalDisplayAr, `حوالي ${list.estimatedTotalEgp} ج.م`);
  assert.ok(list.estimatedTotalEgp > 100);
});

test("الخطة المجانية المقفولة مش بتسرّب الأسعار", () => {
  const plan = buildPlan(base);
  assert.equal(plan.premium.locked, true);
  assert.equal(plan.premium.shoppingList, undefined);
  assert.equal(plan.meta.version, "0.4.0");
});
