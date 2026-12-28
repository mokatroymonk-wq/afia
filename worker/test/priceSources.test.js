import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ANGRY_PAGES,
  LIVE_SOURCES,
  LOCAL_MARKET_FOODS,
  OBOUR_RETAIL_FACTOR,
  buildLivePricesData,
  cardPriceEgp,
  cardPricePerKg,
  normalizeDigits,
  parseAngryShopperCards,
  parseObourPrices,
  parsePackSize,
} from "../src/priceSources.js";

const obourHtml = readFileSync(new URL("./fixtures/obour-prices.html", import.meta.url), "utf8");
const aisleHtml = readFileSync(new URL("./fixtures/angry-aisle.html", import.meta.url), "utf8");
// عيّنة حقيقية مجمّعة من صفحات The Angry Shopper بتاريخ 2026-12-28 (كروت مختارة للحالات الصعبة).
const regressionHtml = readFileSync(new URL("./fixtures/angry-prices-2026-12-28.html", import.meta.url), "utf8");
const NOW = new Date("2026-12-28T04:00:00.000Z");

test("تحويل الأرقام العربية", () => {
  assert.equal(normalizeDigits("١٥ – ٢٠"), "15 – 20");
  assert.equal(normalizeDigits("١٢٣٫٥"), "123.5");
});

test("قراءة جدول سوق العبور: أقل وأعلى سعر ومتوسط للكيلو", () => {
  const rows = parseObourPrices(obourHtml);
  const byName = new Map(rows.map((r) => [r.nameAr, r]));
  const tomato = byName.get("طماطم");
  assert.equal(tomato.minEgp, 15);
  assert.equal(tomato.maxEgp, 20);
  assert.equal(tomato.avgEgp, 17.5);
  const potato = byName.get("بطاطس");
  assert.equal(potato.minEgp, 8);
  assert.equal(potato.maxEgp, 16);
  const bolti = byName.get("بلطى 1");
  assert.equal(bolti.avgEgp, 73);
  // «الرابطة 3 كيلو»: السعر للرابطة، فبيتقسم على الوزن.
  const lettuce = byName.get("خس");
  assert.ok(Math.abs(lettuce.avgEgp - 7 / 3) < 0.01);
  // الصفحة اللي شكلها اتغير: مفيش جدول → مفيش نتايج، مش أصفار.
  assert.deepEqual(parseObourPrices("<html><body>مفيش جدول</body></html>"), []);
  assert.deepEqual(parseObourPrices(""), []);
});

test("قراءة مقاس المنتج من اسمه", () => {
  assert.deepEqual(parsePackSize("Al Doha Rice - 1 kg"), { kg: 1 });
  assert.deepEqual(parsePackSize("Al Doha Rice - 5 kg"), { kg: 5 });
  assert.deepEqual(parsePackSize("Domty Bran Toast - 500 g"), { kg: 0.5 });
  assert.deepEqual(parsePackSize("Juhayna Full Cream Milk - 1 Liter"), { kg: 1 });
  assert.deepEqual(parsePackSize("Almarai Greek Yogurt 5% Fat - 170 g"), { kg: 0.17 });
  assert.deepEqual(parsePackSize("Egyptian Growers Baladi Eggs - 10 Pieces"), { pieces: 10 });
  assert.deepEqual(parsePackSize("Best - White Eggs - 30pc"), { pieces: 30 });
  assert.deepEqual(parsePackSize("Hyper one Red Eggs Carton - 30 Eggs"), { pieces: 30 });
});

test("قراءة كروت The Angry Shopper: اسم وسعر الكيلو وأسعار المتاجر", () => {
  const cards = parseAngryShopperCards(aisleHtml);
  assert.ok(cards.length > 20, `عدد الكروت ${cards.length}`);
  const chicken = cards.find((c) => c.name === "Chicken Fresh Bone-In Chicken Breasts - 1 kg");
  assert.ok(chicken);
  assert.equal(chicken.unit, "kg");
  assert.equal(chicken.unitEgp, 131.95);
  assert.equal(cardPricePerKg(chicken), 131.95);
  assert.ok(chicken.storePrices.length >= 1);

  const eggs = cards.find((c) => c.name === "Egyptian Growers Baladi Eggs - 10 Pieces");
  assert.ok(eggs);
  assert.equal(eggs.pieces, 10);
  const eggPerKg = cardPricePerKg(eggs, { piecesPerKg: 20 });
  assert.ok(eggPerKg > 30 && eggPerKg < 400, `سعر كيلو البيض ${eggPerKg}`);
  assert.equal(eggPerKg, (cardPriceEgp(eggs) / 10) * 20);

  const nuggets = cards.find((c) => c.name === "Shahd Chicken Nuggets - 1 kg");
  assert.ok(nuggets, "الكارت موجود بس لازم يتستبعد في التطابق");

  assert.deepEqual(parseAngryShopperCards("<html>الصفحة اتغيرت</html>"), []);
});

test("بناء الأسعار الحية من الصفحات: أسعار معقولة ومصدر وتاريخ لكل صنف", () => {
  const data = buildLivePricesData({ pages: { obour: obourHtml, cairo: [aisleHtml] }, now: NOW });
  assert.equal(data.updatedAt, NOW.toISOString());
  assert.equal(data.sources.obour.ok, true);
  assert.equal(data.sources.cairo.ok, true);
  assert.equal(data.sources.obour.nameAr, LIVE_SOURCES.obour.nameAr);

  const tomato = data.items.tomato;
  assert.equal(tomato.pricePerKg, Math.round(17.5 * OBOUR_RETAIL_FACTOR));
  assert.equal(tomato.sourceId, "obour");
  assert.ok(tomato.sourceAr.length > 3);
  assert.equal(tomato.updatedAt, NOW.toISOString());
  assert.equal(data.items.potato.pricePerKg, Math.round(12 * OBOUR_RETAIL_FACTOR));
  assert.equal(data.items.fish_bolti.pricePerKg, Math.round(73 * OBOUR_RETAIL_FACTOR));
  // السلطة والخضار المطبوخة بيتحسبوا من متوسط خضار سوق العبور.
  assert.ok(data.items.salad.pricePerKg > 0);
  assert.ok(data.items.cooked_veg.pricePerKg > 0);

  // أسعار السوبر ماركت.
  for (const id of ["egg", "milk", "greek_yogurt", "rice", "pasta", "lentils", "foul", "ghee"]) {
    const item = data.items[id];
    assert.ok(item, `ناقص سعر حي: ${id}`);
    assert.ok(item.pricePerKg >= 5 && item.pricePerKg <= 5000, `${id} = ${item.pricePerKg}`);
    assert.equal(item.sourceId, "cairo");
    assert.ok(item.sourceAr.includes("القاهرة"));
    assert.equal(item.updatedAt, NOW.toISOString());
  }
  // صدور الفراخ: مش من صفحات السوبر ماركت (ماركات بريميوم 330–375)، لكن معايرة السوق المحلي.
  const chicken = data.items.chicken_breast;
  assert.equal(chicken.sourceId, "local");
  assert.equal(chicken.sourceAr, "متوسط سعر السوق المحلي");
  assert.equal(chicken.pricePerKg, LOCAL_MARKET_FOODS.chicken_breast.pricePerKg);
  assert.ok(chicken.pricePerKg >= 190 && chicken.pricePerKg <= 220, `سعر البانيه ${chicken.pricePerKg}`);
  assert.ok(data.sources.local.ok);
  assert.ok(data.items.egg.pricePerKg >= 50 && data.items.egg.pricePerKg <= 400, `كيلو البيض ${data.items.egg.pricePerKg}`);
  assert.equal(data.items.milk.pricePerKg, Math.round(cardPricePerKg(parseAngryShopperCards(aisleHtml).find((c) => c.name === "Juhayna Full Cream Milk - 1 Liter"))));
  // أصناف مش موجودة في الصفحات: مش بنخترع لها أسعار.
  assert.equal(data.items.almonds, undefined);
  assert.equal(data.items.honey, undefined);
  // الصفحات كلها موجودة.
  assert.ok(ANGRY_PAGES.length >= 10);
});

test("أسعار 2026-12-28 الحقيقية: استبعاد البريميوم والوجبات الجاهزة والسكر البني وتصحيح الأرقام", () => {
  const data = buildLivePricesData({ pages: { cairo: [regressionHtml] }, now: NOW });
  const p = (id) => data.items[id]?.pricePerKg;

  // البانيه: السوبر ماركت فيه Temry/Wardy/Shahd/Mafaza بـ331–375، والوجبة الجاهزة 354، والناجت 230.
  // كل دول مستبعدين، والنتيجة معايرة السوق المحلي 200.
  assert.equal(p("chicken_breast"), 200);
  assert.equal(domSource(data.items.chicken_breast), "local");
  assert.equal(data.items.chicken_breast.sourceAr, "متوسط سعر السوق المحلي");

  // اللحمة: الإسكالوب 610 والـ Piccata 14540 مستبعدين، ومكعبات اللحمة البلدية 470 هي الأدق.
  assert.equal(p("beef_lean"), 470);

  // المفروم: الكارت البرازيلي 394.95 من غير وزن مكتوب → بالكيلو.
  assert.equal(p("beef_minced"), 395);

  // السكر: الأل Doha 37.45 مستبعد منه البني الخام 119.93 والبودرة 79.9 والتوست الخالي من السكر.
  assert.equal(p("sugar"), 37);

  // الأرز: مستبعد منه الأرز البرياني/البسمتي/زيت نخالة الأرز/الأرز الذهبي.
  assert.equal(p("rice"), 35);

  // التوست: مستبعد منه اللو كارب (283) والشوفان (150)، والباقي توست عادي.
  assert.ok(p("toast") >= 90 && p("toast") <= 120, `التوست ${p("toast")}`);

  // السمنة النباتية 135، والمكملات المستبعدة (vegan) مش داخلة.
  assert.equal(p("ghee"), 135);

  // زيت الزيتون: البخاخ والمستورد مستبعدين، والسعر باللتر واقع في نطاق معقول.
  assert.ok(p("oil") >= 600 && p("oil") <= 1000, `الزيت ${p("oil")}`);

  // البقوليات والبيض والمكرونة واللبن والزبادي في نطاق معقول.
  assert.ok(p("lentils") >= 90 && p("lentils") <= 150, `العدس ${p("lentils")}`);
  assert.ok(p("foul") >= 80 && p("foul") <= 150, `الفول ${p("foul")}`);
  assert.ok(p("pasta") >= 40 && p("pasta") <= 80, `المكرونة ${p("pasta")}`);
  assert.ok(p("egg") >= 100 && p("egg") <= 180, `البيض ${p("egg")}`);
  assert.ok(p("milk") >= 45 && p("milk") <= 70, `اللبن ${p("milk")}`);
  assert.ok(p("greek_yogurt") >= 150 && p("greek_yogurt") <= 230, `الزبادي ${p("greek_yogurt")}`);

  // مفيش وجبة جاهزة ولا مصنّع ولا ماركة بريميوم دخلت في أي صنف.
  assert.equal(p("tuna"), undefined, "تونة سلطة بروتين مش تونة");
});

function domSource(item) {
  return item?.sourceId;
}

test("لو المصدر وقع: بنحتفظ بآخر أسعار شغالة ومش بنكتب أصفار", () => {
  const good = buildLivePricesData({ pages: { obour: obourHtml, cairo: [aisleHtml] }, now: NOW });
  const later = new Date("2026-12-29T04:00:00.000Z");

  // الاتنين وقعوا (null) → نفس الجدول القديم بالظبط (والفراخ بتفضل على سعر المعايرة المحلي).
  const allDown = buildLivePricesData({ pages: { obour: null, cairo: [null, null] }, previous: good, now: later });
  const { chicken_breast: goodChicken, ...goodRest } = good.items;
  const { chicken_breast: downChicken, ...downRest } = allDown.items;
  assert.deepEqual(downRest, goodRest);
  assert.equal(downChicken.pricePerKg, goodChicken.pricePerKg);
  assert.equal(allDown.updatedAt, good.updatedAt);
  assert.equal(allDown.sources.obour.ok, false);
  assert.equal(allDown.sources.obour.lastSuccessAt, good.sources.obour.lastSuccessAt);
  assert.equal(allDown.sources.cairo.ok, false);
  for (const item of Object.values(allDown.items)) assert.ok(item.pricePerKg > 0);

  // الصفحة رجعت فاضية أو شكلها اتغير → نفس المعاملة (مش صفر ولا فاضي).
  const broken = buildLivePricesData({ pages: { obour: "<html>اتغيرت</html>", cairo: ["<html>اتغيرت</html>"] }, previous: good, now: later });
  const { chicken_breast: brokenChicken, ...brokenRest } = broken.items;
  assert.deepEqual(brokenRest, goodRest);
  assert.equal(brokenChicken.pricePerKg, 200);
  assert.equal(broken.updatedAt, good.updatedAt);

  // مصدر وقع والتاني شغال: الشغال بيتحدّث والواقع بياخد آخر قيمة شغالة قبله.
  const partial = buildLivePricesData({ pages: { obour: null, cairo: [aisleHtml] }, previous: good, now: later });
  assert.equal(partial.updatedAt, later.toISOString());
  assert.deepEqual(partial.items.tomato, good.items.tomato);
  assert.equal(partial.items.tomato.updatedAt, NOW.toISOString());
  assert.equal(partial.items.chicken_breast.updatedAt, later.toISOString());
  assert.equal(partial.sources.obour.ok, false);
  assert.equal(partial.sources.cairo.ok, true);
});

test("من غير جدول قديم وكل المصادر واقعة: مفيش أصناف من الأونلاين وتاريخ جديد فاضي", () => {
  const empty = buildLivePricesData({ pages: { obour: null, cairo: [] }, previous: null, now: NOW });
  // معايرة السوق المحلي شغالة دايمًا؛ مفيش أي صنف من الأونلاين ومفيش تاريخ تحديث جديد.
  assert.deepEqual(Object.keys(empty.items), ["chicken_breast"]);
  assert.equal(empty.items.chicken_breast.sourceId, "local");
  assert.equal(empty.sources.obour.ok, false);
  assert.equal(empty.sources.cairo.ok, false);
  assert.equal(empty.updatedAt, null);
});
