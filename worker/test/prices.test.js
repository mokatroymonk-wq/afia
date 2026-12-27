import test from "node:test";
import assert from "node:assert/strict";
import { FOODS } from "../src/foods.js";
import {
  SHOP_PRICES,
  PRICES_UPDATED_AT,
  PRICE_NOTE_AR,
  priceFor,
  priceDisplayAr,
  buildPriceFields,
  estimateTotalEgp,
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
});

test("حساب السعر: الكيلو والجرام والتقريب", () => {
  assert.equal(priceFor("rice", 1000), SHOP_PRICES.rice);
  assert.equal(priceFor("rice", 500), Math.round(SHOP_PRICES.rice / 2));
  assert.equal(priceFor("rice", 250), Math.round(SHOP_PRICES.rice / 4));
  assert.equal(priceFor("rice", 10), 1); // أقل من جنيه = 1 جنيه
  assert.equal(priceFor("rice", 0), 0);
  assert.equal(priceFor("not_a_food", 500), null);
  assert.equal(priceDisplayAr(12), "حوالي 12 ج.م");
  const fields = buildPriceFields("rice", 1000);
  assert.equal(fields.priceEgp, SHOP_PRICES.rice);
  assert.equal(fields.priceDisplayAr, `حوالي ${SHOP_PRICES.rice} ج.م`);
});

test("المجموع التقديري = مجموع أسعار الأصناف", () => {
  const items = [
    { priceEgp: 12 },
    { priceEgp: 30 },
    { priceEgp: 8 },
  ];
  assert.equal(estimateTotalEgp(items), 50);
  assert.equal(estimateTotalEgp([]), 0);
  assert.equal(totalDisplayAr(50), "حوالي 50 ج.م");
});

test("نص التنبيه بالمعنى المطلوب", () => {
  assert.ok(PRICE_NOTE_AR.includes("تقريبية"));
  assert.ok(PRICE_NOTE_AR.includes("تختلف من مكان لمكان"));
  assert.ok(PRICE_NOTE_AR.includes("ومن وقت للتاني"));
  assert.ok(PRICE_NOTE_AR.includes("بنحدّثها أول بأول"));
  // ممنوع أي كلمة بتوحي إن الرقم نهائي
  for (const word of ["نهائي", "مؤكد", "ثابت", "مضمون"]) {
    assert.equal(PRICE_NOTE_AR.includes(word), false);
  }
});

test("قائمة المشتريات: كل صنف له سعر ومجموع تقديري وتنبيه", () => {
  const plan = buildPlan(base, admin);
  const list = plan.premium.shoppingList;
  assert.equal(list.priceNoteAr, PRICE_NOTE_AR);
  assert.equal(list.pricesUpdatedAt, PRICES_UPDATED_AT);
  const flat = list.groups.flatMap((g) => g.items);
  assert.equal(flat.length, list.totalItems);
  for (const item of flat) {
    assert.ok(Number.isFinite(item.priceEgp) && item.priceEgp > 0, `سعر ناقص: ${item.nameAr}`);
    assert.equal(item.priceDisplayAr, `حوالي ${item.priceEgp} ج.م`);
    assert.equal(item.priceEgp, Math.max(1, Math.round((item.grams / 1000) * SHOP_PRICES[item.foodId])));
  }
  assert.equal(list.estimatedTotalEgp, estimateTotalEgp(flat));
  assert.equal(list.estimatedTotalDisplayAr, `حوالي ${list.estimatedTotalEgp} ج.م`);
  assert.ok(list.estimatedTotalEgp > 100);
});

test("الخطة المجانية المقفولة مش بتسرّب الأسعار", () => {
  const plan = buildPlan(base);
  assert.equal(plan.premium.locked, true);
  assert.equal(plan.premium.shoppingList, undefined);
  assert.equal(plan.meta.version, "0.2.0");
});
