import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOODS } from "../src/foods.js";
import {
  CARREFOUR_FOODS,
  CARREFOUR_KEYWORDS,
  buildCarrefourItems,
  carrefourPricePerKg,
  parseCarrefourSearchHtml,
  parseCarrefourSize,
} from "../src/carrefour.js";
import { LIVE_SOURCES, MIN_CARREFOUR_ITEMS, buildLivePricesData } from "../src/priceSources.js";

const readFixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
// عيّنات حقيقية من بحث كارفور مصر أونلاين (فرع المعادي - القاهرة) بتاريخ 2026-12-28.
const chickenHtml = readFixture("carrefour-chicken-2026-12-28.html");
const applesHtml = readFixture("carrefour-apples-2026-12-28.html");
const orangesHtml = readFixture("carrefour-oranges-2026-12-28.html");
const boltiHtml = readFixture("carrefour-bolti-2026-12-28.html");
const obourHtml = readFixture("obour-prices.html");
const aisleHtml = readFixture("angry-aisle.html");
const NOW = new Date("2026-12-28T04:00:00.000Z");

// صفحة كارفور صغيرة بنفس شكل بيانات Next.js الحقيقي (للاختبارات اللي مش محتاجة عيّنة كاملة).
function syntheticCarrefourHtml(products) {
  const sections = products.map((p, i) => {
    const comps = [];
    if (p.unitText) {
      comps.push({ uid: "product-subtitle", componentDTO: { productSubTitle: { subtitle: `##${p.unitText}##` } } });
    }
    return {
      componentDTO: {
        additionalAttributes: {
          productId: String(i + 1),
          productName: p.name,
          sellingPrice: p.priceEgp,
          markedPrice: p.oldPriceEgp ?? p.priceEgp,
          productUrl: `/mafegy/en/p/${i + 1}`,
          productCategory: ["fegy"],
          isSoldByWeight: true,
          quantityTypeKey: "kilo",
        },
        productCardComponents: comps,
      },
    };
  });
  const line = `46:${JSON.stringify([{ data: { sections } }])}`;
  // نكبّر الصفحة شوية عشان تعدي حد الصفحات الفاضية (53 بايت).
  return `<!doctype html><html><head><title>Carrefour Egypt</title></head><body><!-- ${"x".repeat(600)} --><script>self.__next_f.push([1,${JSON.stringify(line)}])</script></body></html>`;
}

test("تحويل وحدات كارفور: جرام/كيلو/لتر/مل/عدد البيض", () => {
  assert.deepEqual(parseCarrefourSize("500g"), { kg: 0.5 });
  assert.deepEqual(parseCarrefourSize("1Kg"), { kg: 1 });
  assert.deepEqual(parseCarrefourSize("1.5 Liter"), { kg: 1.5 });
  assert.deepEqual(parseCarrefourSize("250 ml"), { kg: 0.25 });
  assert.deepEqual(parseCarrefourSize("30 Eggs"), { pieces: 30 });
  assert.deepEqual(parseCarrefourSize("18 Pieces"), { pieces: 18 });
  assert.deepEqual(parseCarrefourSize("Chicken Breast Fillet"), {});
  // سعر الكارت بيتحوّل للكيلو/اللتر.
  assert.equal(carrefourPricePerKg({ name: "Chicken Breast Fillet", unitText: "500g", priceEgp: 122.5 }), 245);
  assert.equal(carrefourPricePerKg({ name: "Juhayna Full Cream Milk - 1.5 Liter", unitText: "", priceEgp: 64.99 }), 64.99 / 1.5);
  // البيض: 30 بيضة بـ132.99 → (132.99 / 30) × 20 = 88.66 ج.م/كجم.
  const eggPerKg = carrefourPricePerKg({ name: "Kheer ElReef White Eggs - 30 Eggs", unitText: "", priceEgp: 132.99 }, { piecesPerKg: 20 });
  assert.ok(Math.abs(eggPerKg - (132.99 / 30) * 20) < 0.001);
  // وزن مش مكتوب → مستبعد.
  assert.equal(carrefourPricePerKg({ name: "Lettuce", unitText: "", priceEgp: 10.99 }), null);
});

test("قراءة صفحة كارفور الحقيقية للفراخ: Chicken Breast Fillet 500g = 122.50 → 245/كجم", () => {
  const cards = parseCarrefourSearchHtml(chickenHtml);
  assert.equal(cards.length, 30);
  const fillet = cards.find((c) => c.name === "Chicken Breast Fillet");
  assert.ok(fillet, "المنتج الأساسي لازم يكون موجود");
  assert.equal(fillet.priceEgp, 122.5);
  assert.equal(fillet.unitText, "500g");
  assert.equal(carrefourPricePerKg(fillet), 245);
  // المنتجات الغلط/الماركات موجودة في الصفحة بس لازم تتستبعد.
  assert.ok(cards.some((c) => /Atyab Chicken Fillet/.test(c.name)));
  assert.ok(cards.some((c) => /Chicken Breast Bone In/.test(c.name)));
  assert.ok(cards.some((c) => /Smoked Chicken Breast/.test(c.name)));

  const res = buildCarrefourItems({ "chicken breast": chickenHtml });
  assert.equal(res.items.chicken_breast.pricePerKg, 245);
  assert.equal(res.items.chicken_breast.sampleCount, 1);
  assert.equal(res.items.chicken_breast.sourceId, undefined);
});

test("استبعاد الآيفون والخراطيم والعصير من نتايج كارفور", () => {
  // بحث التفاح بيرجّع آيفونات بأسماء وأسعار حقيقية (من صفحة بحث «apple» في كارفور)؛ لازم تتستبعد.
  const appleCards = parseCarrefourSearchHtml(applesHtml);
  assert.ok(appleCards.some((c) => /Red Apples/i.test(c.name)));
  const apples = buildCarrefourItems({ "apple fruit": applesHtml });
  assert.ok(apples.items.apple, "لازم يطلع سعر تفاح");
  assert.ok(apples.items.apple.pricePerKg >= 50 && apples.items.apple.pricePerKg <= 150, `سعر التفاح ${apples.items.apple.pricePerKg}`);
  assert.equal(Math.round(apples.items.apple.pricePerKg * 100) / 100, 93.5);
  const appleWithPhones = syntheticCarrefourHtml([
    { name: "Apple iPhone 17 Pro Max 256 GB Cosmic Orange 5G - Middle East Version", priceEgp: 95668, unitText: "" },
    { name: "Apple iPhone 16 128GB Pink 5G - Middle East Version", priceEgp: 66888, unitText: "" },
    { name: "Red Apples", priceEgp: 45.5, unitText: "500g" },
  ]);
  const onlyApples = buildCarrefourItems({ "apple fruit": appleWithPhones });
  assert.equal(onlyApples.items.apple.pricePerKg, 91);
  assert.equal(onlyApples.items.apple.sampleCount, 1);

  // بحث «bolti» بيرجّع خراطيم غاز وماوسات Logi Bolt.
  const boltiCards = parseCarrefourSearchHtml(boltiHtml);
  assert.ok(boltiCards.some((c) => /Gas Hose/i.test(c.name)), "خرطوم الغاز موجود في صفحة البحث الحقيقية");
  assert.ok(boltiCards.some((c) => /Logitech/i.test(c.name)));
  assert.deepEqual(buildCarrefourItems({ fish: boltiHtml }).items, {});
  // ومعاها بلطي حقيقي في نفس النوع من الصفحات: البلطي يتقبل والخرطوم يتستبعد.
  const fishHtml = syntheticCarrefourHtml([
    { name: "Tilapia Fish", priceEgp: 50, unitText: "500g" },
    { name: "Tilapia Fish - Medium", priceEgp: 44, unitText: "500g" },
    { name: "Giza Gas Hose Bolt - 0.75 Inch - 3 Pieces", priceEgp: 45, unitText: "" },
    { name: "Logitech Lift Vertical Mouse Logi Bolt", priceEgp: 4949, unitText: "" },
  ]);
  const fish = buildCarrefourItems({ fish: fishHtml });
  assert.equal(fish.items.fish_bolti.pricePerKg, 94);

  // بحث «orange» بيرجّع عصير برتقال كتير؛ العصير يتستبعد والبرتقال الحقيقي يتقبل.
  const orangeCards = parseCarrefourSearchHtml(orangesHtml);
  assert.ok(orangeCards.some((c) => /Orange Juice/i.test(c.name)), "العصير موجود في صفحة البحث الحقيقية");
  const oranges = buildCarrefourItems({ orange: orangesHtml });
  assert.ok(oranges.items.orange, "لازم يطلع سعر برتقال");
  assert.equal(oranges.items.orange.sampleCount, 1);
  assert.ok(oranges.items.orange.pricePerKg > 30 && oranges.items.orange.pricePerKg < 80, `سعر البرتقال ${oranges.items.orange.pricePerKg}`);
});

test("الفشل الآمن: صفحة محجوبة/فاضية أو متصفح وقع → مفيش أرقام غلط والسكربت يكمّل", () => {
  // صفحة أكاماي الفاضية (53 بايت).
  assert.deepEqual(parseCarrefourSearchHtml("<html><head></head><body></body></html>"), []);
  assert.deepEqual(parseCarrefourSearchHtml(""), []);
  assert.deepEqual(parseCarrefourSearchHtml("<html>الصفحة اتغيرت</html>"), []);
  assert.deepEqual(buildCarrefourItems({}).items, {});
  assert.equal(buildCarrefourItems({ "chicken breast": null }).productCount, 0);

  const good = buildLivePricesData({
    pages: { carrefour: { "chicken breast": chickenHtml } },
    now: NOW,
    minCarrefourItems: 1,
  });
  assert.equal(good.sources.carrefour.ok, true);
  assert.equal(good.items.chicken_breast.pricePerKg, 245);

  const later = new Date("2026-12-29T04:00:00.000Z");
  const blocked = buildLivePricesData({
    pages: { carrefour: { "chicken breast": "<html><head></head><body></body></html>" } },
    previous: good,
    now: later,
  });
  assert.equal(blocked.sources.carrefour.ok, false);
  assert.equal(blocked.sources.carrefour.lastSuccessAt, good.sources.carrefour.lastSuccessAt);
  // لما كارفور يقع: أسعار كارفور القديمة بتفضل بقيمها وتوقيتها القديم (مش بترجع لمعايرة محلي 200).
  assert.deepEqual(blocked.items.chicken_breast, good.items.chicken_breast);
  assert.equal(blocked.items.chicken_breast.pricePerKg, 245);
  assert.equal(blocked.items.chicken_breast.sourceId, "carrefour");
  assert.equal(blocked.items.chicken_breast.updatedAt, NOW.toISOString());
  assert.equal(blocked.updatedAt, good.updatedAt);
});

test("كارفور فشل أو أقل من 10 أصناف: أسعار كارفور القديمة تفضل ومصادر أضعف مش بتستبدلها", () => {
  const cfPages = {
    "chicken breast": chickenHtml,
    milk: syntheticCarrefourHtml([{ name: "The Milkman Full Cream Milk - 1 Liter", priceEgp: 53.99, unitText: "" }]),
  };
  const good = buildLivePricesData({ pages: { carrefour: cfPages }, now: NOW, minCarrefourItems: 1 });
  assert.equal(good.sources.carrefour.ok, true);
  assert.equal(good.items.chicken_breast.pricePerKg, 245);
  assert.equal(good.items.milk.pricePerKg, 54);
  assert.equal(good.sources.carrefour.itemCount, 31); // 30 فراخ + 1 لبن

  // تشغيل تاني: كارفور فاضي، والعبور وThe Angry Shopper شغالين. كارفور لازم يفضل زي ما هو.
  const later = new Date("2026-12-29T04:00:00.000Z");
  const fallback = buildLivePricesData({
    pages: { obour: obourHtml, carrefour: { "chicken breast": null }, cairo: [aisleHtml] },
    previous: good,
    now: later,
    minCarrefourItems: 1,
  });
  assert.equal(fallback.sources.carrefour.ok, false);
  assert.equal(fallback.sources.carrefour.lastSuccessAt, good.sources.carrefour.lastSuccessAt);
  assert.deepEqual(fallback.items.chicken_breast, good.items.chicken_breast);
  assert.deepEqual(fallback.items.milk, good.items.milk);
  assert.equal(fallback.items.milk.sourceId, "carrefour");
  assert.equal(fallback.items.milk.pricePerKg, 54);
  assert.equal(fallback.items.milk.updatedAt, NOW.toISOString());
  // العبور برضه بيتحدّث عادي (الطماطم من العبور).
  assert.equal(fallback.items.tomato.sourceId, "obour");
  assert.equal(fallback.items.tomato.updatedAt, later.toISOString());
  assert.equal(fallback.updatedAt, later.toISOString());

  // بالحد الافتراضي (10 أصناف): عيّنة فيها منتجات كتير بس صنفين أكل بس → فشل، والقديم يفضل.
  assert.equal(MIN_CARREFOUR_ITEMS, 10);
  const belowThreshold = buildLivePricesData({ pages: { carrefour: cfPages }, previous: good, now: later });
  assert.equal(belowThreshold.sources.carrefour.ok, false);
  assert.deepEqual(belowThreshold.items.chicken_breast, good.items.chicken_breast);
  assert.deepEqual(belowThreshold.items.milk, good.items.milk);
  assert.equal(belowThreshold.updatedAt, good.updatedAt);
});

test("أولوية المصادر: العبور للخضار والفاكهة، كارفور للبروتين والألبان والبقالة، وبعدها The Angry Shopper والتقدير المحلي", () => {
  const carrefourPages = {
    "chicken breast": chickenHtml,
    milk: syntheticCarrefourHtml([{ name: "The Milkman Full Cream Milk - 1 Liter", priceEgp: 53.99, unitText: "" }]),
    tomato: syntheticCarrefourHtml([{ name: "Balady Tomatoes", priceEgp: 14.25, unitText: "500g" }]),
  };
  const data = buildLivePricesData({
    pages: { obour: obourHtml, carrefour: carrefourPages, cairo: [aisleHtml] },
    now: NOW,
    minCarrefourItems: 1,
  });

  // الفراخ من كارفور (245) والمصدر المعروض «كارفور أونلاين (القاهرة)».
  assert.equal(data.items.chicken_breast.pricePerKg, 245);
  assert.equal(data.items.chicken_breast.sourceId, "carrefour");
  assert.equal(data.items.chicken_breast.sourceAr, "كارفور أونلاين (القاهرة)");
  assert.equal(data.sources.carrefour.nameAr, LIVE_SOURCES.carrefour.nameAr);
  // اللبن من كارفور (54) بدل The Angry Shopper.
  assert.equal(data.items.milk.pricePerKg, 54);
  assert.equal(data.items.milk.sourceId, "carrefour");
  // الطماطم تفضل من سوق العبور حتى لو كارفور عنده طماطم.
  assert.equal(data.items.tomato.sourceId, "obour");
  // صنف مالوش عند كارفور (مثلاً الزبادي اليوناني في العيّنة دي) ياخد fallback من The Angry Shopper.
  const fallback = data.items.greek_yogurt;
  if (fallback) assert.equal(fallback.sourceId, "cairo");

  // لو كارفور رجّع فراخ بره المدى (350/كجم) → بنرجع لمعايرة السوق المحلي 200 ومش بنضخّم الرقم.
  const tooHigh = buildLivePricesData({
    pages: { carrefour: { "chicken breast": syntheticCarrefourHtml([{ name: "Chicken Breast Fillet", priceEgp: 175, unitText: "500g" }]) } },
    now: NOW,
  });
  assert.equal(tooHigh.items.chicken_breast.pricePerKg, 200);
  assert.equal(tooHigh.items.chicken_breast.sourceId, "local");
  assert.equal(tooHigh.items.chicken_breast.sourceAr, "متوسط سعر السوق المحلي");
});

test("قواعد كارفور كلها لأصناف موجودة في قاعدة الأكل وملهاش foodId جديد", () => {
  const ids = CARREFOUR_FOODS.map((r) => r.foodId);
  assert.equal(new Set(ids).size, ids.length, "مفيش قاعدة مكررة");
  for (const id of ids) assert.ok(FOODS[id], `foodId مش موجود في foods.js: ${id}`);
  assert.equal(ids.length, 23);
  assert.equal(CARREFOUR_KEYWORDS.length, 23);
  // كلمات البحث المستبعدة في الصفحات الحقيقية موجودة في القواعد.
  const lettuce = CARREFOUR_FOODS.find((r) => r.foodId === "lettuce");
  assert.ok(lettuce.exclude.test("Top Crops Red Leaf Lettuce"));
  const apple = CARREFOUR_FOODS.find((r) => r.foodId === "apple");
  assert.ok(apple.exclude.test("Apple iPhone 17 Pro Max 256GB"));
  const fish = CARREFOUR_FOODS.find((r) => r.foodId === "fish_bolti");
  assert.ok(fish.exclude.test("Giza Gas Hose Bolt - 0.75 Inch - 3 Pieces"));
});
