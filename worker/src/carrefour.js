// قراءة أسعار كارفور مصر أونلاين (فرع المعادي - القاهرة) وتحويلها لسعر الكيلو/اللتر.
// كارفور موقع Next.js: بيانات المنتجات جوه سكريبتات self.__next_f.push في صفحة البحث.
// الدوال هنا دوال نقية (بتاخد نص الصفحة) عشان تتختبر من غير نت ولا متصفح.
// الجلب نفسه (Playwright Chromium) بيحصل في scripts/sync-prices.mjs لأن السيرفرات بترد على curl بصفحة فاضية.

export const CARREFOUR_BASE_URL = "https://www.carrefouregypt.com/mafegy/en/";
export const CARREFOUR_SEARCH_URL = "https://www.carrefouregypt.com/mafegy/en/search?keyword=";
export const CARREFOUR_STORE_AR = "فرع المعادي - القاهرة";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const normalizeDigits = (text) =>
  String(text ?? "")
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");

function median(values) {
  const arr = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!arr.length) return null;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

/** قراءة الوزن/الوحدة من نص المنتج (اسم + الوحدة اللي في آخر الكارت). */
export function parseCarrefourSize(text) {
  const s = normalizeDigits(String(text ?? "")).toLowerCase();
  let m = s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilogram)\b/);
  if (m) return { kg: Number(m[1]) };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/);
  if (m) return { kg: Number(m[1]) / 1000 };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:l|lt|ltr|liter|litre|liters|litres)\b/);
  if (m) return { kg: Number(m[1]) };
  m = s.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliter|millilitre)\b/);
  if (m) return { kg: Number(m[1]) / 1000 };
  m = s.match(/(\d+)\s*(?:eggs?|pieces?|pcs?|pc|count)\b/);
  if (m) return { pieces: Number(m[1]) };
  return {};
}

/**
 * قراءة المنتجات من صفحة بحث كارفور (HTML).
 * بترجع [{ id, name, priceEgp, oldPriceEgp, unitText, url, soldByWeight, quantityType }].
 * الصفحة الفاضية/المحجوبة (أكاماي) أو اللي شكلها اتغير بترجع [].
 */
export function parseCarrefourSearchHtml(html) {
  const text = typeof html === "string" ? html : "";
  if (text.length < 500) return [];
  const pushRe = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  const chunks = [];
  let m;
  while ((m = pushRe.exec(text))) {
    try {
      chunks.push(JSON.parse(m[1]));
    } catch {
      // chunk مش سليم: بنكمّل الباقي
    }
  }
  const flight = chunks.join("");
  if (!flight) return [];

  const products = [];
  for (const line of flight.split("\n")) {
    if (!line.includes("productName")) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    let root;
    try {
      root = JSON.parse(line.slice(colon + 1));
    } catch {
      continue;
    }
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node)) {
        for (const item of node) stack.push(item);
        continue;
      }
      const dto = node.componentDTO;
      const add = dto?.additionalAttributes;
      if (add && typeof add.productName === "string") {
        const comps = Array.isArray(dto.productCardComponents) ? dto.productCardComponents : [];
        const subtitle =
          comps.find((c) => c && c.uid === "product-subtitle")?.componentDTO?.productSubTitle?.subtitle ?? "";
        const title = comps.find((c) => c && c.uid === "product-title")?.componentDTO?.productTitle?.title ?? "";
        const price = Number(add.sellingPrice);
        const name = String(add.productName || title || "").trim();
        if (name && Number.isFinite(price) && price > 0) {
          const marked = Number(add.markedPrice);
          products.push({
            id: String(add.productId ?? ""),
            name,
            priceEgp: price,
            oldPriceEgp: Number.isFinite(marked) && marked > 0 ? marked : null,
            unitText: normalizeDigits(String(subtitle).replace(/#/g, "")).trim(),
            url: String(add.productUrl ?? ""),
            soldByWeight: add.isSoldByWeight === true,
            quantityType: String(add.quantityTypeKey ?? ""),
          });
        }
        // خلصنا الكارت ده؛ مش محتاجين ننزل جواه تاني.
        continue;
      }
      for (const key of Object.keys(node)) stack.push(node[key]);
    }
  }

  const seen = new Set();
  return products.filter((p) => {
    const key = `${p.id || p.url}|${p.name}|${p.priceEgp}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** تحويل سعر المنتج لسعر الكيلو/اللتر. بيرجع null لو الوزن/الوحدة مش معروفين. */
export function carrefourPricePerKg(product, rule = {}) {
  const price = Number(product?.priceEgp);
  if (!Number.isFinite(price) || price <= 0) return null;
  const size = parseCarrefourSize(`${product.name ?? ""} ${product.unitText ?? ""}`);
  if (Number.isFinite(size.pieces) && size.pieces > 0 && Number.isFinite(rule.piecesPerKg)) {
    // البيض: سعر الطبق/العلبة بالعدد → سعر البيضة × عدد البيض في الكيلو.
    return (price / size.pieces) * rule.piecesPerKg;
  }
  if (Number.isFinite(size.kg) && size.kg > 0) return price / size.kg;
  // وزن مش مكتوب أو مكتوب بالعدد من غير معادلة تحويل → نستبعده.
  return null;
}

// قواعد أصناف كارفور: كلمة البحث + كلمات الضم والاستبعاد + حدود واقعية لكل صنف.
// ممنوع نضيف foodId جديد: كل القواعد هنا لأصناف موجودة في foods.js/SHOP_PRICES.
export const CARREFOUR_FOODS = Object.freeze([
  {
    // صدور الفراخ الطازجة: «Chicken Breast Fillet» 500 جم. الماركات والمجمّد والمدخّن والوجبات الجاهزة مستبعدة.
    foodId: "chicken_breast",
    keyword: "chicken breast",
    include: /chicken breast/i,
    exclude:
      /bone|smoked|marinated|fried|grilled|shawarma|shish|nugget|tender|pane|strips|burger|meal|ready|fries|pieces|\+|atyab|halwani|wadi food|koki|malika|shahd|swiss|faragalla|americana|temry|wardy|mafaza|frozen|breaded|crispy|crunchy|spicy|hot\b/i,
    min: 190,
    // كارفور يناير 2027: Chicken Breast Fillet 500 جم = 130 ج.م → 260/كجم، فالمدى لازم يوسع مع زيادة الأسعار.
    // لو كارفور طلع بره المدى ده، بنرجّع لمعايرة السوق المحلي (200) بدل ما الرقم يتضخّم.
    max: 340,
  },
  {
    // اللحمة البقري: مكعبات بلدي / قليلة الدسم. القطعيات واللانشون والستيك والمفروم مستبعدين.
    foodId: "beef_lean",
    keyword: "beef",
    include: /\bbeef\b/i,
    exclude:
      /minced|mince|luncheon|pastrami|salami|salamy|frank|hot ?dog|sausage|escalope|piccata|rib.?eye|enter.?cote|shank|tallow|stock|bouillon|powder|burger|kofta|kebab|kabab|bacon|roast|fillet|steak|topside|tenderloin|brisket|knuckle|frozen|dried|jerky|canned|corned|instant|noodle|soup|flavou?r|seasoning|spice|chips|snack|ready|mix|indian|imported|pressed|smoked|fresh farm|liver|tongue|heart|brain|kidney|oxtail|tail|cheek|head/i,
    min: 250,
    max: 800,
  },
  {
    foodId: "beef_minced",
    keyword: "minced beef",
    include: /minced beef|minced meat/i,
    exclude: /frozen|burger|kofta|mix|garlic|indian|imported|sausage|ready|meal|kebab|grinder|chopper|mincer/i,
    min: 250,
    max: 800,
  },
  {
    // البيض: نحوله لكيلو بالمعادلة المعتادة (عدد البيض في الكيلو = 20).
    foodId: "egg",
    keyword: "eggs",
    include: /\beggs?\b/i,
    exclude: /organic|pasteur|omelette|whites|yolks|liquid|salad|protein|carton|pack|duck|quail|powder/i,
    piecesPerKg: 20,
    min: 50,
    max: 400,
  },
  {
    foodId: "milk",
    keyword: "milk",
    include: /(full cream|full fat|whole)\s*milk/i,
    exclude:
      /flavou?r|chocolate|straw|banana|coffee|caramel|vanilla|lamoo|pack|pieces|carton|6 ?x|2 ?x|12|lactose|skim|half|0%|oat|almond|coconut|evaporated|condensed|powder|barista|protein|rayeb|labneh|mix|dango|yogurt|yoghurt|cheese/i,
    min: 25,
    max: 120,
  },
  {
    foodId: "greek_yogurt",
    keyword: "greek yogurt",
    include: /\bgreek\s+(yogurt|yoghurt)\b/i,
    exclude:
      /straw|berries|berry|peach|acai|apple|caramel|oat|mango|passion|honey|vanilla|with |pineapple|salt|mixed|flavou?r|fruit|cereal|granola|cake|drink|yopolis|milkman|hipro|\bpro\b/i,
    min: 80,
    max: 400,
  },
  {
    foodId: "rice",
    keyword: "white rice",
    include: /\brice\b/i,
    exclude:
      /basmati|brown|beyti|vermicelli|jasmine|koshary|sayadia|kabsa|mahshi|oriental|secret|popcorn|pudding|milk|gluten|quinoa|bran|oil|golden|easy|beans|chickpea|lentil|flour|noodle|pasta|soup|mix|flavou?r|pack|pieces|\+|cook'?s|salt/i,
  },
  {
    foodId: "pasta",
    keyword: "spaghetti",
    include: /pasta|spaghetti|penne|elbows|fusilli|rigatoni|ring|macaroni|linguine|fettuccini|shells/i,
    exclude:
      /sauce|noodle|oat|gluten|vermicelli|mix|de cecco|pasta zara|granoro|golden mills|imported|wheat|spinach|tomato|flavou?r|instant|cups?|meal|ready|pieces|pack|\+/i,
  },
  {
    foodId: "toast",
    keyword: "toast",
    include: /\btoast\b/i,
    exclude:
      /low.?carb|high.?protein|keto|sugar.?free|\boats?\b|avocado|multi.?grain|rusk|crumb|tortilla|grill|air fryer|toaster|machine|peanut|pudding|ice cream|spread|jam|honey|cheese|pizza|sandwich|panini|hot ?dog|burger|crispy|sticks/i,
  },
  {
    foodId: "foul",
    keyword: "fava beans",
    include: /fava beans?/i,
    exclude:
      /with |recipe|tahina|lemon|chili|chilli|spicy|peeled|olive|tomato|sunflower|oil|chickpeas|dandrawy|strain|soup|flour|snack|chips|paste|dip|salad|powder|instant|frozen|broad beans|pieces|pack/i,
  },
  {
    foodId: "lentils",
    keyword: "yellow lentils",
    include: /lentils?/i,
    exclude: /flour|soup|black|chickpea|beans|rice|snack|chips|paste|dip|salad|instant|pieces|pack|\+/i,
  },
  {
    // زيت الزيتون: العبوات الصغيرة (250 مل) والمستورد الغالي والبخاخ مستبعدين عشان السعر ما يتضخّمش.
    foodId: "oil",
    keyword: "olive oil",
    include: /olive oil/i,
    exclude:
      /spray|with |soap|hair|fava|tuna|salad|sauce|marinate|dip|spread|250\s*ml|200\s*ml|organic|iliada|borges|monini|carapelli|bertolli|spritz|pomace/i,
    min: 300,
    max: 1200,
  },
  {
    foodId: "ghee",
    keyword: "vegetable ghee",
    include: /ghee/i,
    exclude: /butter|organic|grass|new zealand|buffalo|keshta|clarified/i,
    min: 80,
    max: 250,
  },
  {
    foodId: "sugar",
    keyword: "white sugar",
    include: /\bsugar\b/i,
    exclude:
      /brown|raw|powder|icing|confection|sugar.?free|no added|fructose|syrup|molasses|cube|sachet|diet|sweetener|stevia|slim|match|calorie|tablet|substitute/i,
  },
  {
    foodId: "potato",
    keyword: "potato",
    include: /\bpotato(es)?\b/i,
    exclude:
      /chips|snack|crispy|fries|flavou?r|powder|mashed|instant|frozen|salad|soup|stew|curry|ready|meal|cooked|crinkle|pesto|cheese|honey|sweet\b|kettled|ponky|tiger|pringles|chipsy|mega|jaguar|lion|big chips/i,
  },
  {
    foodId: "tomato",
    keyword: "tomato",
    include: /\btomato(es)?\b/i,
    exclude:
      /paste|sauce|ketchup|cherry|plum|mini|puree|juice|soup|stew|baked|beans|dried|powder|flavou?r|chips|snack|salad|pizza|sandwich|salsa|premium/i,
  },
  {
    foodId: "cucumber",
    keyword: "cucumber",
    include: /cucumber/i,
    exclude: /pickle|salad|juice|soup|sauce|dip|sandwich|chips|snack|plate|sliced|cut|baby|mini|frozen/i,
  },
  {
    // الخس بيتنشر بالحبة من غير وزن → القاعدة مستبعداه، وسوق العبور هو مصدر الخس.
    foodId: "lettuce",
    keyword: "lettuce",
    include: /\blettuce\b/i,
    exclude: /mix|baby|red|green|batavia|lollo|oak|leaf|iceberg|romaine|salad|frozen|seeds|sauce|burger|sandwich|chicken|beef|wrap|meal/i,
  },
  {
    foodId: "molokhia",
    keyword: "frozen molokhia",
    include: /molokhia|molokhiya|mloukhia/i,
    exclude: /soup|powder|dry|dried|ready|with |chicken|rabbit|beef|stew|pieces|pack/i,
  },
  {
    foodId: "banana",
    keyword: "banana",
    include: /banana/i,
    exclude:
      /milk|juice|drink|shake|yogurt|yoghurt|cake|bread|muffin|pudding|ice|cream|chip|snack|dried|date|powder|flavou?r|candy|chocolate|wafer|biscuit|cookie|cereal|baby food|puree|jam|syrup|topping|pancake/i,
  },
  {
    // بحث «apple» لوحده بيرجّع موبايلات آيفون، فبنبحث «apple fruit» ونستبعد الموبايلات برضه.
    foodId: "apple",
    keyword: "apple fruit",
    include: /\bapples?\b/i,
    exclude:
      /iphone|phone|smartphone|mobile|watch|ipad|macbook|airpod|laptop|tablet|computer|imac|international version|warranty|juice|drink|cider|vinegar|sauce|pie|cake|muffin|jam|dried|chip|snack|candy|sweet|pudding|puree|cereal|flavou?r|mix|baby|cerelac/i,
  },
  {
    // بحث «orange» بيرجّع عصير كتير؛ بنستبعد العصائر والمشروبات.
    foodId: "orange",
    keyword: "orange",
    include: /\boranges?\b/i,
    exclude:
      /juice|drink|float|powder|soda|squash|jelly|cake|chicken|beef|sauce|flavou?r|chocolate|candy|marmalade|jam|puree|dried|peel|zest|essential|oil|cleaner|soap/i,
  },
  {
    // البلطي = Tilapia. بحث «bolti» لوحده بيرجّع خراطيم غاز وموديلات Logi Bolt؛ بنستبعدهم.
    foodId: "fish_bolti",
    keyword: "fish",
    include: /\btilapia\b|\bbolti\b/i,
    exclude:
      /fillet|frozen|smoked|salted|fesikh|basa|salmon|tuna|sardine|shrimp|calamari|hose|pipe|gas|grill|pan|net|tank|aquarium|food|feed|oil|sauce|meal|sandwich|burger|nugget|finger|cake|ball|keyboard|mouse/i,
  },
]);

/** كلمات البحث المطلوبة من كارفور (فريدة). */
export const CARREFOUR_KEYWORDS = Object.freeze([...new Set(CARREFOUR_FOODS.map((r) => r.keyword))]);

/**
 * بناء أسعار كارفور لكل صنف من صفحات البحث.
 * pages = { [keyword]: html|null }. بيرجع { items, productCount, pageCount }.
 * items[foodId] = { pricePerKg, sampleCount } (القيمة قبل التقريب).
 */
export function buildCarrefourItems(pages = {}) {
  const parsedByKeyword = new Map();
  let productCount = 0;
  let pageCount = 0;
  for (const keyword of CARREFOUR_KEYWORDS) {
    const html = pages && typeof pages === "object" ? pages[keyword] : null;
    const cards = typeof html === "string" ? parseCarrefourSearchHtml(html) : [];
    parsedByKeyword.set(keyword, cards);
    if (cards.length) {
      pageCount += 1;
      productCount += cards.length;
    }
  }

  const items = {};
  for (const rule of CARREFOUR_FOODS) {
    if (!rule?.include) continue;
    const cards = parsedByKeyword.get(rule.keyword) ?? [];
    const values = [];
    for (const card of cards) {
      if (!rule.include.test(card.name)) continue;
      if (rule.exclude && rule.exclude.test(card.name)) continue;
      const perKg = carrefourPricePerKg(card, { piecesPerKg: rule.piecesPerKg ?? null });
      if (!Number.isFinite(perKg)) continue;
      const min = Number.isFinite(rule.min) ? rule.min : 5;
      const max = Number.isFinite(rule.max) ? rule.max : 5000;
      if (perKg < min || perKg > max) continue;
      values.push(perKg);
    }
    const picked = median(values);
    if (picked !== null) {
      items[rule.foodId] = { pricePerKg: picked, sampleCount: values.length };
    }
  }
  return { items, productCount, pageCount };
}
