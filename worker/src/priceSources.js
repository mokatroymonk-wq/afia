// قراءة أسعار أونلاين من مصادر مجانية وتحويلها لجدول أسعار عافية (سعر الكيلو بالجنيه).
// المصادر:
//  1) سوق الخضار (souqkhodar.com) — نشرة أسعار سوق العبور للجملة يوميًا: خضار، فاكهة، أسماك.
//  2) كارفور مصر أونلاين (carrefouregypt.com، فرع المعادي) — بيتجاب بمتصفح حقيقي (Playwright) في السكربت:
//     بروتين وألبان وبقالة (ولو العبور وقع، بيغطي الخضار والفاكهة والسمك كمان).
//  3) The Angry Shopper (theangryshopper.com) — أسعار سوبر ماركت في القاهرة بتتحدث مرتين في اليوم:
//     ألبان وبيض، لحوم وفراخ، بقوليات وبقالة، عيش وتوست.
//  4) معايرة السوق المحلي المكتوبة (LOCAL_MARKET_FOODS) — احتياطي لصدور الفراخ.
// الدوال هنا دوال نقية (بتاخد نص الصفحة) عشان تتختبر من غير نت.

import { buildCarrefourItems } from "./carrefour.js";

export const OBOUR_RETAIL_FACTOR = 1.35;
export const EGGS_PER_KG = 20;
// أقل عدد أصناف لازم كارفور يرجّعها عشان التشغيل يتحسب ناجح. أقل من كده = فشل، وبنحتفظ بأسعار كارفور القديمة.
export const MIN_CARREFOUR_ITEMS = 10;

export const LIVE_SOURCES = Object.freeze({
  obour: {
    id: "obour",
    nameAr: "سوق العبور للجملة",
    shortAr: "سوق العبور (جملة) + هامش تجزئة تقديري",
    fullAr: "نشرة أسعار سوق العبور للجملة (سوق الخضار) + هامش تجزئة تقديري",
    url: "https://www.souqkhodar.com/prices/",
  },
  carrefour: {
    id: "carrefour",
    nameAr: "كارفور مصر أونلاين",
    shortAr: "كارفور أونلاين (القاهرة)",
    fullAr: "كارفور مصر أونلاين — فرع المعادي، القاهرة",
    url: "https://www.carrefouregypt.com/mafegy/en/",
  },
  cairo: {
    id: "cairo",
    nameAr: "سوبر ماركت القاهرة",
    shortAr: "متوسط أسعار سوبر ماركت في القاهرة أونلاين",
    fullAr: "متوسط أسعار السوبر ماركت في القاهرة (The Angry Shopper)",
    url: "https://theangryshopper.com/",
  },
  local: {
    id: "local",
    nameAr: "السوق المحلي",
    shortAr: "متوسط سعر السوق المحلي",
    fullAr: "متوسط سعر السوق المحلي (معايرة مكتوبة من أسعار محلات التجزئة)",
    url: "",
  },
});

// صفحات الأسعار اللي بنجيبها من The Angry Shopper (قسم لكل نوع أكل).
export const ANGRY_PAGES = Object.freeze([
  "https://theangryshopper.com/aisles/meat-fish/poultry",
  "https://theangryshopper.com/aisles/meat-fish/beef-lamb",
  "https://theangryshopper.com/aisles/meat-fish/fish-seafood",
  "https://theangryshopper.com/aisles/dairy-eggs/eggs",
  "https://theangryshopper.com/aisles/dairy-eggs/milk",
  "https://theangryshopper.com/aisles/dairy-eggs/yogurt",
  "https://theangryshopper.com/aisles/dairy-eggs/cheese",
  "https://theangryshopper.com/aisles/pantry/oil-ghee",
  "https://theangryshopper.com/aisles/pantry/rice-grains",
  "https://theangryshopper.com/aisles/pantry/pasta-noodles",
  "https://theangryshopper.com/aisles/pantry/baking",
  "https://theangryshopper.com/aisles/bakery/bread",
]);

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** يحوّل الأرقام العربية (٠١٢٣٤٥٦٧٨٩) لإنجليزية. */
export function normalizeDigits(text) {
  return String(text ?? "")
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

function toNumber(text) {
  const v = Number(String(text ?? "").replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
}

function median(values) {
  const arr = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!arr.length) return null;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

/** نقطة في توزيع الأرقام (q = 0.25 يعني الربع الأدنى). */
function quantile(values, q) {
  const arr = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!arr.length) return null;
  const pos = (arr.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return arr[lo] + (arr[hi] - arr[lo]) * (pos - lo);
}

/** الإحصائية المستخدمة لكل صنف: "median" (الافتراضي) أو "lowerQuartile" (الربع الأدنى). */
function robustPrice(values, stat = "median") {
  return stat === "lowerQuartile" ? quantile(values, 0.25) : median(values);
}

const unescapeHtml = (s) =>
  String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

/** قراءة جدول أسعار سوق الخضار (سوق العبور): اسم الصنف + أقل وأعلى سعر للكيلو. */
export function parseObourPrices(html) {
  const text = String(html ?? "");
  const start = text.indexOf("<table");
  if (start < 0) return [];
  const end = text.indexOf("</table>", start);
  const table = text.slice(start, end < 0 ? undefined : end);
  const rows = table.match(/<tr[\s\S]*?<\/tr>/g) ?? [];
  const out = [];
  for (const row of rows) {
    const cells = row.match(/<td[\s\S]*?<\/td>/g) ?? [];
    if (cells.length < 2) continue;
    const nameAr = unescapeHtml(cells[0].replace(/<[^>]+>/g, "")).trim();
    const rangeText = normalizeDigits(cells[1].replace(/<[^>]+>/g, "")).trim();
    const unitAr = cells[2] ? unescapeHtml(cells[2].replace(/<[^>]+>/g, "")).trim() : "كيلو";
    if (!nameAr || !/كيلو|كجم|kg/i.test(unitAr)) continue;
    const nums = (rangeText.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (!nums.length) continue;
    // بعض الأصناف سعرها للرابطة أو القفص (مثلاً «الرابطة 3 كيلو»)، فبنقسم على الوزن.
    const bundle = unitAr.match(/(\d+(?:\.\d+)?)\s*كيلو/);
    const divisor = bundle ? Number(bundle[1]) : 1;
    const minEgp = Math.min(...nums) / divisor;
    const maxEgp = Math.max(...nums) / divisor;
    const avgEgp = (minEgp + maxEgp) / 2;
    if (!(avgEgp > 0)) continue;
    out.push({ nameAr, minEgp, maxEgp, avgEgp, unitAr });
  }
  return out;
}

/** قراءة مقاس المنتج من اسمه: «1 kg» / «500 g» / «1 Liter» / «10 Pieces» / «30 Eggs». */
export function parsePackSize(name) {
  const s = String(name ?? "").toLowerCase();
  let m = s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilogram)\b/);
  if (m) return { kg: Number(m[1]) };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/);
  if (m) return { kg: Number(m[1]) / 1000 };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:l|lt|ltr|liter|litre|liters|litres)\b/);
  if (m) return { kg: Number(m[1]) };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliter|millilitre)\b/);
  if (m) return { kg: Number(m[1]) / 1000 };
  m = s.match(/(\d+)\s*(?:pieces?|pcs?|pc|pack(?:s)?)\b/);
  if (m) return { pieces: Number(m[1]) };
  m = s.match(/(\d+)\s*eggs?\b/);
  if (m) return { pieces: Number(m[1]) };
  m = s.match(/\b(\d+)\s*pc\b/);
  if (m) return { pieces: Number(m[1]) };
  return {};
}

/** قراءة كروت المنتجات من صفحة قسم في The Angry Shopper (اسم، سعر الكيلو/اللتر، أسعار المتاجر). */
export function parseAngryShopperCards(html) {
  const text = String(html ?? "");
  const parts = text.split('href\\":\\"/p/').slice(1);
  const cards = [];
  for (const part of parts) {
    const slugMatch = part.match(/^(\d+)\/([^\\"]+)/);
    if (!slugMatch) continue;
    const nameMatch = part.match(/alt\\":\\"([^"\\]+)/);
    if (!nameMatch) continue;
    const name = unescapeHtml(nameMatch[1]).trim();
    if (!name || name === "Talabat") continue;
    const unitMatch = part.match(/EGP ([0-9.,]+) \/ ([a-zA-Z]+)/);
    const unitEgp = unitMatch ? toNumber(unitMatch[1]) : null;
    const unit = unitMatch ? unitMatch[2] : null;
    const storePrices = [];
    const storeRe = /title\\":\\"([^:\\"]+): EGP ([0-9.,]+)\\"/g;
    let sm;
    while ((sm = storeRe.exec(part))) {
      const value = toNumber(sm[2]);
      if (value !== null) storePrices.push({ store: sm[1].trim(), priceEgp: value });
    }
    // أول سعر في الكارت هو أقل سعر («Best at»).
    const bestMatch = part.match(/children\\":\\"EGP\\"[\s\S]{0,220}?children\\":\\"([0-9.,]+)\\"/);
    const bestEgp = bestMatch ? toNumber(bestMatch[1]) : null;
    cards.push({
      id: Number(slugMatch[1]),
      slug: slugMatch[2],
      name,
      unitEgp: Number.isFinite(unitEgp) ? unitEgp : null,
      unit: unit ? unit.toLowerCase() : null,
      storePrices,
      bestEgp,
      ...parsePackSize(name),
    });
  }
  return cards;
}

/** سعر الكارت النموذجي: وسيط أسعار المتاجر المتاحة، أو أقل سعر لو مفيش. */
export function cardPriceEgp(card) {
  const prices = (card.storePrices ?? []).map((p) => p.priceEgp);
  const med = median(prices);
  if (med !== null) return med;
  return Number.isFinite(card.bestEgp) ? card.bestEgp : null;
}

/** تحويل الكارت لسعر الكيلو/اللتر بالجنيه. بيرجع null لو الكارت ناقص. */
export function cardPricePerKg(card, { piecesPerKg = null, assumeKg = null } = {}) {
  if (Number.isFinite(card.unitEgp) && card.unit && /^(kg|l|ltr|liter|litre)$/.test(card.unit)) {
    return card.unitEgp;
  }
  const price = cardPriceEgp(card);
  if (price === null || !(price > 0)) return null;
  if (Number.isFinite(card.pieces) && card.pieces > 0 && Number.isFinite(piecesPerKg)) {
    // حاجات بتتباع بالعدد (بيض، أرغفة): بنحوّل سعر الواحدة لكيلو.
    return (price / card.pieces) * piecesPerKg;
  }
  if (Number.isFinite(card.kg) && card.kg > 0) return price / card.kg;
  // لحوم بتتباع بالكيلو من غير ما يكون الوزن مكتوب في الاسم (مثل «Brazilian Minced Beef»).
  if (Number.isFinite(assumeKg) && assumeKg > 0) return price / assumeKg;
  return null;
}

// أصناف سوق العبور: اسم الصنف في الجدول (أو بداية الاسم) + هامش التجزئة.
export const OBOUR_FOODS = Object.freeze({
  fish_bolti: { names: ["بلطى 1"] },
  potato: { names: ["بطاطس"] },
  tomato: { names: ["طماطم"] },
  cucumber: { names: ["خيار بلدى", "خيار صوب"] },
  // كل أنواع الخس (خس، مشرشر، مر، أحمر، كابوتشى) والوسيط عشان «خس» لوحده سعره رخيص أوي.
  lettuce: { prefix: ["خس"] },
  molokhia: { names: ["ملوخية"] },
  banana: { names: ["موز بلدى"] },
  apple: { prefix: ["تفاح"] },
  orange: { prefix: ["برتقال بلدى", "برتقال سكرى"] },
});

// أكلات بتتحسب من متوسط خضار سوق العبور (سلطة وخضار مطبوخة).
export const OBOUR_DERIVED = Object.freeze({
  salad: ["tomato", "cucumber", "lettuce"],
  cooked_veg: ["tomato", "potato", "cucumber"],
});

// أكلات من أسعار السوبر ماركت في القاهرة (The Angry Shopper).
// كل قاعدة بتستبعد الماركات البريميوم والوجبات الجاهزة والمصنعات والمحضّرات (meal, glaze, marinated, ...)
// عشان الرقم النهائي يقرب من سعر السوق العادي. الوسيط (median) هو الإحصائية الافتراضية.
export const CAIRO_FOODS = Object.freeze([
  {
    // اللحمة البلدية العادية (مكعبات). القطعيات الغالية (إسكالوب، بيكاتا، ستيك، روست) مستبعدة.
    foodId: "beef_lean",
    include: /beef/i,
    exclude:
      /escalope|piccata|stir-fry|stroganoff|roast|ribeye|sirloin|entrecote|fillet|topside|tenderloin|steak|bacon|burger|kofta|kebab|kabab|frozen|tallow|minced|mince|brisket|knuckle|satay|trotters|ready|sausage|hotdog|frankfurter|noodle|instant|flavor|flavour|soup|stock|bouillon|seasoning|spice|chips|snack|dried|jerky|salami|luncheon|pastrami|mortadella|canned|corned/i,
  },
  {
    foodId: "beef_minced",
    include: /minced beef|beef mince/i,
    exclude: /frozen|burger|kofta|mix/i,
    assumeKg: 1, // المفروم بيتوزن بالكيلو حتى لو الوزن مش مكتوب في الاسم
  },
  {
    foodId: "egg",
    include: /\beggs?\b/i,
    exclude: /pasteur|omelette|whites|yolks|liquid|salad|protein|organic/i,
    piecesPerKg: EGGS_PER_KG,
  },
  {
    foodId: "milk",
    include: /(full cream|full fat|whole) milk/i,
    exclude: /flavor|chocolate|straw|banana|coffee|caramel|vanilla|lamoo|pack of|carton|lactose|skim|half|0%|oat|almond|coconut|evaporated|condensed|powder/i,
  },
  {
    foodId: "greek_yogurt",
    include: /greek yogurt/i,
    exclude: /straw|berries|berry|peach|acai|apple|caramel|oat|mango|passion|honey|vanilla|with /i,
  },
  { foodId: "tuna", include: /\btuna\b/i, exclude: /salad|paste|sauce|protein|cat food|pet/i },
  {
    foodId: "rice",
    include: /\brice\b/i,
    exclude:
      /vermicelli|beyti|easy|jasmine|basmati|koshary|sayadia|kabsa|mahshi|oriental|secret|popcorn|pudding|milk|brown|gluten|quinoa|bran|oil|golden/i,
  },
  {
    foodId: "pasta",
    include: /pasta|spaghetti|penne|elbows|fusilli|rigate|rings|macaroni|linguini|fettuccini|shells/i,
    exclude: /sauce|noodle|oat|gluten|vermicelli|mix/i,
  },
  {
    foodId: "toast",
    include: /\btoast\b/i,
    exclude: /rusk|crumb|sugar-free|sugar free|high-protein|high protein|low carb|low-carb|oats|avocado|multigrain|multi grain|keto/i,
    stat: "lowerQuartile",
  },
  { foodId: "foul", include: /fava beans/i, exclude: /chili|olive|pickled|lemon|safflower|recipe|with /i },
  { foodId: "lentils", include: /lentil/i, exclude: /flour|soup/i },
  {
    // زيت الزيتون العادي (مش سبراي ولا ماركات مستوردة غالية ولا أكل فيه زيت زيتون).
    foodId: "oil",
    include: /olive oil/i,
    exclude:
      /spray|with olive|fava|tuna|salad|sauce|soap|hair|250 ?ml|200 ?ml|iliada|borges|spritz|monini|carapelli|bertolli/i,
  },
  { foodId: "ghee", include: /ghee/i, exclude: /vegan|butter|organic|grass/i },
  {
    foodId: "sugar",
    include: /\bsugar\b/i,
    exclude: /brown|raw|powder|icing|confection|sugar-free|sugar free|no added sugar|fructose|syrup|molasses/i,
  },
]);

// معايرة السوق المحلي (مكتوبة ومقصودة):
// السوبر ماركت الأونلاين في مصر بيبيع صدور الفراخ (فيلية/بانيه) ماركات بريميوم/مجمدة بـ330–375 ج.م/كجم،
// ودي مش أسعار السوق اللي الناس بتشتري بيه. البانيه الطازج في محلات التجزئة المصرية
// (ديسمبر 2026) بين 180 و215 ج.م/كجم (تقارير أسعار الدواجن اليومية: البانيه 180–200 ج.م/كجم).
// فبناخد سعر معايرة للسوق المحلي 200 ج.م/كجم، والمصدر اللي بيتعرض للمستخدم: «متوسط سعر السوق المحلي».
// ده مش قراءة حية من الأونلاين: لو محتاج تغيّره، عدّل الرقم من هنا. ولو الأونلاين رجّع مصدر محلي أفضل، استبدل القاعدة.
export const LOCAL_MARKET_FOODS = Object.freeze({
  chicken_breast: {
    pricePerKg: 200,
    noteAr: "معايرة من أسعار محلات التجزئة للسوق المصري (البانيه 180–215 ج.م/كجم)",
  },
});

const roundEgp = (n) => Math.max(1, Math.round(n));

function matchObour(itemsByName, rule) {
  const exact = (rule.names ?? []).map((name) => itemsByName.get(name)).filter(Boolean);
  if (exact.length) return exact;
  if (rule.prefix?.length) {
    return [...itemsByName.entries()].filter(([name]) => rule.prefix.some((p) => name.startsWith(p))).map(([, v]) => v);
  }
  return [];
}

/**
 * بناء جدول الأسعار الحية من صفحات المصادر + الجدول القديم.
 * أي مصدر وقع أو صنف مش موجود: بنحتفظ بالقديم بتاعه (من غير ما نكتب صفر أو فاضي).
 * pages = { obour: html|null, carrefour: { [keyword]: html|null }, cairo: [html|null, ...] }
 * الأولوية: العبور (خضار/فاكهة/سمك) ← كارفور (بروتين/ألبان/بقالة) ← The Angry Shopper ← معايرة السوق المحلي ← آخر قيمة شغالة.
 * لو كارفور فشل أو رجّع أقل من minCarrefourItems صنف: أسعار كارفور القديمة بتفضل بقيمها وتوقيتها القديم،
 * ومصادر أقل أولوية (The Angry Shopper / السوق المحلي) مش بتستبدلها.
 */
export function buildLivePricesData({ pages = {}, previous = null, now = new Date(), minCarrefourItems = MIN_CARREFOUR_ITEMS } = {}) {
  const nowIso = new Date(now).toISOString();
  const prevItems = previous?.items && typeof previous.items === "object" ? previous.items : {};
  const prevSources = previous?.sources && typeof previous.sources === "object" ? previous.sources : {};
  const items = {};
  const sources = {};
  let anyOk = false;

  // 1) سوق العبور: خضار وفاكهة وسمك.
  const obourHtml = typeof pages.obour === "string" ? pages.obour : "";
  const obourRows = obourHtml ? parseObourPrices(obourHtml) : [];
  const obourByName = new Map(obourRows.map((r) => [r.nameAr, r]));
  const obourPrices = new Map();
  if (obourRows.length) {
    anyOk = true;
    for (const [foodId, rule] of Object.entries(OBOUR_FOODS)) {
      const rows = matchObour(obourByName, rule);
      const avg = median(rows.map((r) => r.avgEgp));
      if (avg !== null && avg > 0) {
        const pricePerKg = roundEgp(avg * OBOUR_RETAIL_FACTOR);
        obourPrices.set(foodId, pricePerKg);
        items[foodId] = {
          pricePerKg,
          sourceId: "obour",
          sourceAr: LIVE_SOURCES.obour.shortAr,
          updatedAt: nowIso,
        };
      }
    }
    for (const [foodId, deps] of Object.entries(OBOUR_DERIVED)) {
      const values = deps.map((d) => obourPrices.get(d)).filter((v) => Number.isFinite(v));
      if (values.length === deps.length) {
        items[foodId] = {
          pricePerKg: roundEgp(values.reduce((s, v) => s + v, 0) / values.length),
          sourceId: "obour",
          sourceAr: LIVE_SOURCES.obour.shortAr,
          updatedAt: nowIso,
        };
      }
    }
    sources.obour = {
      ...LIVE_SOURCES.obour,
      fetchedAt: nowIso,
      lastSuccessAt: nowIso,
      ok: true,
      itemCount: obourRows.length,
    };
  } else {
    sources.obour = {
      ...(prevSources.obour ?? { ...LIVE_SOURCES.obour, fetchedAt: null, lastSuccessAt: null, ok: false }),
      fetchedAt: nowIso,
      ok: false,
    };
  }

  // 1.5) كارفور مصر أونلاين: بروتين وألبان وبقالة. الخضار والفاكهة والسمك اللي جابهم العبور فوق بيفضلوا من العبور.
  const carrefourPages = pages.carrefour && typeof pages.carrefour === "object" ? pages.carrefour : {};
  const carrefourResult = buildCarrefourItems(carrefourPages);
  const carrefourFoodCount = Object.keys(carrefourResult.items).length;
  if (carrefourFoodCount >= minCarrefourItems) {
    anyOk = true;
    for (const [foodId, carrefourItem] of Object.entries(carrefourResult.items)) {
      if (items[foodId]) continue;
      if (!(carrefourItem.pricePerKg > 0)) continue;
      items[foodId] = {
        pricePerKg: roundEgp(carrefourItem.pricePerKg),
        sourceId: "carrefour",
        sourceAr: LIVE_SOURCES.carrefour.shortAr,
        updatedAt: nowIso,
      };
    }
    sources.carrefour = {
      ...LIVE_SOURCES.carrefour,
      fetchedAt: nowIso,
      lastSuccessAt: nowIso,
      ok: true,
      itemCount: carrefourResult.productCount,
    };
  } else {
    sources.carrefour = {
      ...(prevSources.carrefour ?? { ...LIVE_SOURCES.carrefour, fetchedAt: null, lastSuccessAt: null, ok: false }),
      fetchedAt: nowIso,
      ok: false,
    };
    // كارفور فشل: بنرجّع أسعار كارفور القديمة زي ما هي (نفس القيمة والتوقيت) قبل ما المصادر الأقل أولوية تشتغل،
    // عشان The Angry Shopper والمعايرة المحلية ما يستبدلوهاش.
    for (const [foodId, prev] of Object.entries(prevItems)) {
      if (prev?.sourceId !== "carrefour") continue;
      if (!Number.isFinite(prev.pricePerKg) || !(prev.pricePerKg > 0)) continue;
      if (items[foodId]) continue;
      items[foodId] = { ...prev };
    }
  }

  // 2) سوبر ماركت القاهرة (The Angry Shopper): بديل احتياطي لو كارفور مفيهوش الصنف.
  const cairoPages = Array.isArray(pages.cairo) ? pages.cairo : [];
  const cairoCards = [];
  for (const html of cairoPages) {
    if (typeof html === "string" && html) cairoCards.push(...parseAngryShopperCards(html));
  }
  if (cairoCards.length) {
    anyOk = true;
    for (const rule of CAIRO_FOODS) {
      if (!rule?.include) continue;
      if (items[rule.foodId]) continue; // كارفور أو العبور عندهم الصنف ده بمصدر أعلى أولوية
      const values = [];
      for (const card of cairoCards) {
        if (!rule.include.test(card.name)) continue;
        if (rule.exclude && rule.exclude.test(card.name)) continue;
        const perKg = cardPricePerKg(card, {
          piecesPerKg: rule.piecesPerKg ?? null,
          assumeKg: rule.assumeKg ?? null,
        });
        if (Number.isFinite(perKg) && perKg >= 5 && perKg <= 5000) values.push(perKg);
      }
      const picked = robustPrice(values, rule.stat);
      if (picked !== null) {
        items[rule.foodId] = {
          pricePerKg: roundEgp(picked),
          sourceId: "cairo",
          sourceAr: LIVE_SOURCES.cairo.shortAr,
          updatedAt: nowIso,
        };
      }
    }
    sources.cairo = {
      ...LIVE_SOURCES.cairo,
      fetchedAt: nowIso,
      lastSuccessAt: nowIso,
      ok: true,
      itemCount: cairoCards.length,
    };
  } else {
    sources.cairo = {
      ...(prevSources.cairo ?? { ...LIVE_SOURCES.cairo, fetchedAt: null, lastSuccessAt: null, ok: false }),
      fetchedAt: nowIso,
      ok: false,
    };
  }

  // 2.5) معايرة السوق المحلي: احتياطي لصدور الفراخ لما كارفور مايرجّعش سعر في المدى الطبيعي (190–250).
  const localItems = Object.entries(LOCAL_MARKET_FOODS).filter(([, cal]) => Number.isFinite(cal?.pricePerKg) && cal.pricePerKg > 0);
  const usedLocal = [];
  for (const [foodId, cal] of localItems) {
    if (items[foodId]) continue; // مصدر أعلى أولوية (كارفور/العبور) موجود
    items[foodId] = {
      pricePerKg: roundEgp(cal.pricePerKg),
      sourceId: "local",
      sourceAr: LIVE_SOURCES.local.shortAr,
      updatedAt: nowIso,
    };
    usedLocal.push(foodId);
  }
  if (usedLocal.length) {
    sources.local = {
      ...LIVE_SOURCES.local,
      fetchedAt: nowIso,
      lastSuccessAt: nowIso,
      ok: true,
      itemCount: usedLocal.length,
    };
  }

  // 3) أي صنف مش موجود في النتيجة الجديدة بياخد آخر قيمة شغالة قبله.
  for (const [foodId, prev] of Object.entries(prevItems)) {
    if (items[foodId]) continue;
    if (prev && Number.isFinite(prev.pricePerKg) && prev.pricePerKg > 0) {
      items[foodId] = { ...prev };
    }
  }

  return {
    updatedAt: anyOk ? nowIso : previous?.updatedAt ?? null,
    sources,
    items,
  };
}

/** أسماء المصادر للعرض. */
export function sourceNameAr(sourceId) {
  return LIVE_SOURCES[sourceId]?.nameAr ?? "";
}
