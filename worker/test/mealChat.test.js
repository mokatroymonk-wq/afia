import test from "node:test";
import assert from "node:assert/strict";
import { parseMealText, sumMealItems } from "../src/mealParser.js";
import { foodMacros } from "../src/foods.js";

test("الكلام الحر: «كلت دلوقتي شوية رز وصدر فرخه وبيضة» = 3 مكوّنات بمجموع", () => {
  const r = parseMealText("كلت دلوقتي شوية رز وصدر فرخه وبيضة");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 3);
  assert.deepEqual(r.items.map((it) => it.foodId), ["rice", "chicken_breast", "egg"]);

  const [rice, chicken, egg] = r.items;
  assert.equal(rice.grams, 150);
  assert.equal(rice.assumed, true);
  assert.match(rice.quantityAr, /حصة عادية/);
  assert.match(rice.assumptionAr, /تقدير/);
  assert.equal(chicken.grams, 150);
  assert.equal(chicken.assumed, true);
  assert.match(chicken.quantityAr, /قطعة عادية/);
  assert.equal(egg.grams, 50);

  assert.deepEqual(r.totals, sumMealItems(r.items));
  assert.match(r.noteAr, /تقدير/);
});

test("«بيض مقلي» = بيض + زيت تقديري وتمييز المقلي في الرد", () => {
  const r = parseMealText("بيض مقلي");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 1);
  const it = r.items[0];
  assert.equal(it.foodId, "egg");
  assert.equal(it.nameAr, "بيض مقلي");
  assert.equal(it.cooking, "fried");
  assert.equal(it.grams, 100);
  const egg = foodMacros("egg", 100);
  const oil = foodMacros("oil", 10);
  assert.equal(it.kcal, Math.round(egg.kcal + oil.kcal));
  assert.equal(it.fatG, Math.round((egg.fat + oil.fat) * 10) / 10);
  assert.match(it.cookingNoteAr, /زيت/);
  assert.match(r.noteAr, /زيت/);
  assert.ok(r.assumptions.some((line) => /مقلي/.test(line)));
});

test("«بيضة مقلية» = بيضة واحدة + زيت تقديري", () => {
  const r = parseMealText("اكلت بيضة مقلية");
  assert.equal(r.unknown.length, 0);
  const it = r.items[0];
  assert.equal(it.foodId, "egg");
  assert.equal(it.grams, 50);
  assert.equal(it.cooking, "fried");
  assert.equal(it.kcal, Math.round(foodMacros("egg", 50).kcal + foodMacros("oil", 10).kcal));
});

test("«مسلوق/مشوي» مش مقلي ومفيش زيادة زيت", () => {
  for (const text of ["فرخة مسلوقة", "فراخ مشوية", "بيض مسلوق"]) {
    const r = parseMealText(text);
    assert.equal(r.unknown.length, 0, text);
    assert.equal(r.items[0].cooking, null, text);
    assert.equal(r.items[0].cookingNoteAr, null, text);
    assert.equal(r.items[0].kcal, Math.round(foodMacros(r.items[0].foodId, r.items[0].grams).kcal), text);
  }
});

test("«اكلت حتة فراخ» مش unknown: حتة كلام زيادة وفراخ = قطعة عادية", () => {
  const r = parseMealText("اكلت حتة فراخ");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].foodId, "chicken_breast");
  assert.equal(r.items[0].grams, 150);
  assert.equal(r.items[0].assumed, true);
  assert.match(r.items[0].quantityAr, /قطعة عادية/);
});

test("«شربت كوباية لبن» = 250 جم لبن", () => {
  const r = parseMealText("شربت كوباية لبن");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].foodId, "milk");
  assert.equal(r.items[0].grams, 250);
  assert.equal(r.items[0].assumed, false);
});

test("الكلام الزيادة (أفعال/أوقات/تقديرات/حروف جر) عمره ما يعمل unknown", () => {
  const cases = [
    ["فطرت الصبح تقريبا شوية فول", "foul", true],
    ["بعد التمرين شربت حوالي كوباية لبن", "milk", false],
    ["اتغديت النهاردة طبق مكرونة", "pasta", true],
    ["اتعشيت بالليل حتة صغيرة لحمة", "beef_lean", true],
    ["اكلت كيس لوز", "almonds", true],
    ["خدت معلقة سمنة", "ghee", false],
  ];
  for (const [text, foodId, assumed] of cases) {
    const r = parseMealText(text);
    assert.equal(r.unknown.length, 0, text);
    assert.equal(r.items.length, 1, text);
    assert.equal(r.items[0].foodId, foodId, text);
    assert.equal(r.items[0].assumed, assumed, text);
  }
});

test("الكميات الافتراضية بمكيال البيت للمكوّنات اللي من غير كمية", () => {
  const expectations = [
    ["رز", "rice", 150, /حصة عادية/],
    ["مكرونة", "pasta", 150, /حصة عادية/],
    ["عدس", "lentils", 200, /حصة عادية/],
    ["فراخ", "chicken_breast", 150, /قطعة عادية/],
    ["صدر فرخة", "chicken_breast", 150, /قطعة عادية/],
    ["لحمة", "beef_lean", 120, /قطعة عادية/],
    ["بيضة", "egg", 50, /بيضة/],
    ["عيش", "bread_baladi", 80, /رغيف/],
    ["لبن", "milk", 250, /كوباية/],
    ["جبنة قريش", "cottage", 100, /قطعة/],
  ];
  for (const [text, foodId, grams, measure] of expectations) {
    const r = parseMealText(text);
    assert.equal(r.unknown.length, 0, text);
    assert.equal(r.items[0].foodId, foodId, text);
    assert.equal(r.items[0].grams, grams, text);
    assert.match(r.items[0].quantityAr, measure, text);
    assert.match(r.items[0].assumptionAr, /تقدير/, text);
  }
});

test("«2 صدر فرخة» = قطعتين (300 جم) و«3 فراخ» تفضل unknown كمية", () => {
  const two = parseMealText("2 صدر فرخة");
  assert.equal(two.unknown.length, 0);
  assert.equal(two.items[0].grams, 300);
  const three = parseMealText("3 فراخ");
  assert.equal(three.items.length, 0);
  assert.equal(three.unknown.length, 1);
  assert.match(three.unknown[0].messageAr, /^مش عارف أقدّر كمية/);
});

test("الإملاء الشعبي والمرادفات: فرخه/بيضه/بندوره/جبنه قريش/صدور فراخ", () => {
  const cases = [
    ["فرخه", "chicken_breast"],
    ["صدور فراخ", "chicken_breast"],
    ["بيضه", "egg"],
    ["بندوره", "tomato"],
    ["جبنه قريش", "cottage"],
    ["بطاطسه", "potato"],
    ["تونه", "tuna"],
    ["لحمه مفرومه", "beef_minced"],
    ["ملوخيه", "molokhia"],
  ];
  for (const [text, foodId] of cases) {
    const r = parseMealText(text);
    assert.equal(r.unknown.length, 0, text);
    assert.equal(r.items[0].foodId, foodId, text);
  }
});

test("المكوّن الغريب بس هو اللي يطلع «مش عارف» — ومعاه اقتراح أقرب صنف", () => {
  const r = parseMealText("كلت طماطيس");
  assert.equal(r.items.length, 0);
  assert.equal(r.unknown.length, 1);
  assert.equal(r.unknown[0].raw, "طماطيس");
  assert.match(r.unknown[0].messageAr, /مش عارف أقدّر/);
  assert.match(r.unknown[0].suggestionAr, /طماطم/);
  assert.ok(r.unknown[0].suggestions.some((s) => s.foodId === "tomato"));

  const unknownDish = parseMealText("رز بالشوكولاتة");
  assert.equal(unknownDish.items.length, 0);
  assert.equal(unknownDish.unknown.length, 1);
  assert.match(unknownDish.unknown[0].messageAr, /^مش عارف أقدّر \(رز بالشوكولاتة\)/);
});

test("أمثلة قديمة لسه شغالة: 2 بيضة وكوب رز ومعلقتين زيت زيتون", () => {
  const r = parseMealText("2 بيضة وكوب رز وصدر فراخ 200 جرام ومعلقتين زيت زيتون");
  assert.equal(r.unknown.length, 0);
  assert.equal(r.items.length, 4);
  assert.equal(r.items[0].grams, 100);
  assert.equal(r.items[1].grams, 160);
  assert.equal(r.items[2].grams, 200);
  assert.equal(r.items[3].grams, 27);
});
