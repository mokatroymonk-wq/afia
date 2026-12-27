import test from "node:test";
import assert from "node:assert/strict";
import { parseMealText, sumMealItems, MEAL_DISCLAIMER } from "../src/mealParser.js";
import { FOODS, foodMacros } from "../src/foods.js";

const byFood = (result, foodId) => result.items.filter((it) => it.foodId === foodId);

test("جملة مصرية كاملة: بيض ورز وفراخ وزيت", () => {
  const r = parseMealText("2 بيضة وكوب رز وصدر فراخ 200 جرام ومعلقتين زيت زيتون");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 4);
  assert.equal(byFood(r, "egg")[0].grams, 100);
  assert.equal(byFood(r, "rice")[0].grams, 160);
  assert.equal(byFood(r, "chicken_breast")[0].grams, 200);
  assert.equal(byFood(r, "oil")[0].grams, 27);
  // المجموع = مجموع المكوّنات بالظبط
  assert.deepEqual(r.totals, sumMealItems(r.items));
  assert.equal(r.totals.kcal, r.items.reduce((s, it) => s + it.kcal, 0));
});

test("الجرام والكيلو: 200 جرام وربع كيلو ونص كيلو", () => {
  assert.equal(parseMealText("200 جرام فراخ").items[0].grams, 200);
  assert.equal(parseMealText("ربع كيلو لحمة").items[0].grams, 250);
  assert.equal(parseMealText("نص كيلو رز").items[0].grams, 500);
  assert.equal(parseMealText("١٥٠ جرام فول").items[0].grams, 150);
  assert.equal(parseMealText("150جرام عدس").items[0].grams, 150);
});

test("الكوب والمعلقة: كوب، كوبين، معلقة صغيرة، معلقة ونص", () => {
  assert.equal(parseMealText("كوب لبن").items[0].grams, 250);
  assert.equal(parseMealText("كوبين لبن").items[0].grams, 500);
  assert.equal(parseMealText("كوباية لبن").items[0].grams, 250);
  assert.equal(parseMealText("معلقة صغيرة زيت").items[0].grams, 5);
  assert.equal(parseMealText("معلقة كبيرة عسل").items[0].grams, 21);
  assert.equal(parseMealText("معلقة ونص عسل").items[0].grams, 32);
  assert.equal(parseMealText("معلقتين زيت").items[0].grams, 27);
});

test("العدد والرغيف والشريحة والكف", () => {
  assert.equal(parseMealText("3 بيضات").items[0].grams, 150);
  assert.equal(parseMealText("بيضتين").items[0].grams, 100);
  assert.equal(parseMealText("2 بيضة").items[0].grams, 100);
  const tomato = parseMealText("حبة طماطم").items[0];
  assert.equal(tomato.foodId, "tomato");
  assert.equal(tomato.grams, 120);
  assert.equal(parseMealText("موزتين").items[0].grams, 240);
  assert.equal(parseMealText("ربع رغيف").items[0].grams, 20);
  assert.equal(parseMealText("رغيفين").items[0].grams, 160);
  assert.equal(parseMealText("رغيف عيش").items[0].grams, 80);
  assert.equal(parseMealText("2 شريحة توست").items[0].grams, 60);
  assert.equal(parseMealText("كف لوز").items[0].grams, 28);
  assert.equal(parseMealText("2 حفنة لوز").items[0].grams, 56);
});

test("المكوّن المجهول بيرجع في unknown ومش بيتحسب في المجموع", () => {
  const r = parseMealText("2 بيضة وكوب رز وكوب سحلب");
  assert.equal(r.items.length, 2);
  assert.equal(r.unknown.length, 1);
  assert.equal(r.unknown[0].raw, "كوب سحلب");
  assert.equal(r.unknown[0].messageAr, "مش عارف أقدّر (كوب سحلب)، اكتبه بطريقة تانية أو اكتب الجرام");
  assert.equal(r.totals.kcal, r.items.reduce((s, it) => s + it.kcal, 0));
  assert.ok(r.noteAr.includes("من غير"));
  assert.ok(r.noteAr.includes("مش عارف"));
});

test("كمية مش مفهومة مع مكوّن معروف: مش بنخمن، بنرجعه unknown", () => {
  const r = parseMealText("3 فراخ");
  assert.equal(r.items.length, 0);
  assert.equal(r.unknown.length, 1);
  assert.equal(r.unknown[0].raw, "3 فراخ");
  assert.ok(r.unknown[0].messageAr.startsWith("مش عارف أقدّر كمية (3 فراخ)"));
  assert.equal(r.totals.kcal, 0);
});

test("مكوّن من غير كمية: بنفترض حصة عادية ونوضح الافتراض", () => {
  const r = parseMealText("فراخ");
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].foodId, "chicken_breast");
  assert.equal(r.items[0].grams, 150);
  assert.equal(r.items[0].assumed, true);
  assert.ok(r.items[0].assumptionAr.includes("حصة عادية"));
  assert.equal(r.assumptions.length, 1);
});

test("لهجات وأسماء مصرية شائعة: طعمية، فول، لحمة مفرومة، جبنة قريش، زبادي يوناني", () => {
  const r = parseMealText("طعمية وفول ولحمة مفرومة 150 جرام وجبنة قريش 100 جرام وزبادي يوناني 170 جرام");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 5);
  const ids = r.items.map((it) => it.foodId);
  assert.deepEqual(ids, ["taameya", "foul", "beef_minced", "cottage", "greek_yogurt"]);
  assert.equal(byFood(r, "beef_minced")[0].grams, 150);
  assert.equal(byFood(r, "taameya")[0].grams, 120);
});

test("أسماء بأل التعريف: الفراخ والرز والبيض والعيش البلدي", () => {
  const r = parseMealText("الفراخ والرز والبيض والعيش البلدي");
  assert.equal(r.unknown.length, 0);
  const ids = r.items.map((it) => it.foodId).sort();
  assert.deepEqual(ids, ["bread_baladi", "chicken_breast", "egg", "rice"]);
});

test("صفر خطأ: أي كلمة مش مفهومة في المكوّن بترجعه unknown", () => {
  const r = parseMealText("رز بالشوكولاتة");
  assert.equal(r.items.length, 0);
  assert.equal(r.unknown.length, 1);
  assert.equal(r.unknown[0].raw, "رز بالشوكولاتة");
});

test("الماكروز لكل مكوّن متسقة مع قاعدة الأكل والألياف متاحة", () => {
  const r = parseMealText("200 جرام فول");
  const item = r.items[0];
  const m = foodMacros("foul", 200);
  assert.equal(item.kcal, Math.round(m.kcal));
  assert.equal(item.proteinG, Math.round(m.protein * 10) / 10);
  assert.equal(item.carbsG, Math.round(m.carbs * 10) / 10);
  assert.equal(item.fatG, Math.round(m.fat * 10) / 10);
  assert.equal(item.fiberG, Math.round(m.fiber * 10) / 10);
  assert.ok(item.fiberG > 0);
  assert.ok(FOODS.foul.per100.fiber > 0);
});

test("جمع الماكروز: أكلة كاملة = مجموع المكوّنات", () => {
  const r = parseMealText("100 جرام رز و100 جرام فراخ و100 جرام سلطة");
  assert.equal(r.items.length, 3);
  assert.equal(r.totals.kcal, r.items[0].kcal + r.items[1].kcal + r.items[2].kcal);
  assert.equal(r.totals.proteinG, Math.round((r.items[0].proteinG + r.items[1].proteinG + r.items[2].proteinG) * 10) / 10);
  assert.equal(r.totals.carbsG, Math.round((r.items[0].carbsG + r.items[1].carbsG + r.items[2].carbsG) * 10) / 10);
  assert.equal(r.totals.fatG, Math.round((r.items[0].fatG + r.items[1].fatG + r.items[2].fatG) * 10) / 10);
});

test("نص فاضي أو رموز: مفيش مكوّنات مخترعة", () => {
  const r = parseMealText("،،،");
  assert.equal(r.items.length, 0);
  assert.equal(r.unknown.length, 1);
  assert.deepEqual(r.totals, { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 });
});

test("التنبيه ثابت بالمعنى المطلوب", () => {
  assert.equal(MEAL_DISCLAIMER, "ده تقدير — مش بديل عن دكتور تغذية.");
});
