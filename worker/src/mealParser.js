// محلل الأكل بالمكونات: بياخد جملة عربي مصري زي «2 بيضة وكوب رز وصدر فراخ 200 جرام»
// أو كلام حر زي «كلت دلوقتي شوية رز وصدر فرخه وبيضة» ويحوّلها لمكوّنات بجرامات وماكروز.
// القاعدة: الكلام الزيادة بيتشال، والكمية الناقصة بتتقدّر بمكيال بيتي واضح،
// والمجهول بس لما الأكل نفسه مش موجود في الأصناف (ومعاه اقتراح أقرب أصناف).

import { FOODS, foodMacros, foodPortion } from "./foods.js";
import { normalizeArabic } from "./mealPlan.js";

const round1 = (n) => Math.round(n * 10) / 10;
const MAX_GRAMS = 10000;
const FRIED_OIL_G = 10;

export const MEAL_DISCLAIMER = "ده تقدير — مش بديل عن دكتور تغذية.";

/* ---------- أسماء الأكلات ومرادفاتها ---------- */

const stripAl = (token) => (token.length > 3 && token.startsWith("ال") ? token.slice(2) : token);
const norm = (text) => normalizeArabic(text);

function normAlias(text) {
  return norm(text)
    .split(" ")
    .filter(Boolean)
    .map(stripAl)
    .join(" ");
}

// hint: عدد افتراضي لما الاسم نفسه بيقول الكمية (زي «بيضة» = واحدة، «بيضتين» = اتنين).
// grams في الـhint: وزن القطعة لو الصنف نفسه مالوش piece في FOODS (زي صدر الفرخة).
const ALIAS_GROUPS = [
  { foodId: "egg", names: ["بيض", "بيضات", "بيض مسلوق", "بيض مقلي", "بيض محمر"] },
  { foodId: "egg", hint: { amount: 1, unit: "piece" }, names: ["بيضة", "بيضه", "بيضة مسلوقة", "بيضة مقلية", "بيضة محمرة", "بيضه مسلوقه", "بيضه مقليه", "بيضه محمره"] },
  { foodId: "egg", hint: { amount: 2, unit: "piece" }, names: ["بيضتين"] },
  { foodId: "foul", names: ["فول", "فول مدمس", "فوله"] },
  { foodId: "taameya", names: ["طعمية", "طعميه", "فلافل", "قرص طعمية"] },
  { foodId: "lentils", names: ["عدس", "عدس مطبوخ", "شوربة عدس", "شوربه عدس"] },
  {
    foodId: "chicken_breast",
    names: [
      "فراخ", "فرخة", "فرخه", "دجاج", "دجاجه", "دجاجة", "صدر فراخ", "صدور فراخ", "صدر فرخة", "صدور فرخة",
      "صدر فرخه", "صدور فرخه", "صدر دجاج", "صدور دجاج", "فراخ مشوية", "فراخ مسلوقة", "صدور فراخ مشوية",
      "فرخة مشوية", "فرخه مشويه", "فراخ مقليه", "فرخه مقليه", "فراخ محمرة",
    ],
  },
  { foodId: "chicken_breast", hint: { unit: "piece", grams: 150 }, names: ["صدر فراخ", "صدر فرخة", "صدر فرخه", "صدر دجاج"] },
  {
    foodId: "beef_lean",
    names: ["لحمة", "لحمه", "لحمة بقري", "لحمه بقري", "لحمة مشوية", "لحمه مشويه", "لحم", "لحم بقري", "بقر", "بقري", "استيك", "ستيك", "لحمة مسلوقة", "لحمه مسلوقه"],
  },
  { foodId: "beef_minced", names: ["لحمة مفرومة", "لحمه مفرومه", "لحم مفروم", "مفرومة", "مفرومه", "مفروم", "كفتة", "كفته", "كفتة مشوية", "كفته مشويه", "كفتة مقلية"] },
  { foodId: "fish_bolti", names: ["سمك", "سمكه", "سمك بلطي", "بلطي", "سمك مشوي", "سمك مسلوق", "سمك مقلي", "سمك محمر"] },
  { foodId: "tuna", names: ["تونة", "تونه", "تونة معلبة", "تونه معلبه", "تونة في الماء", "علبة تونة", "علبه تونه"] },
  { foodId: "milk", names: ["لبن", "حليب", "لبن قليل الدسم", "لبن خالي الدسم", "لبن كامل الدسم", "لبن خفيف"] },
  { foodId: "greek_yogurt", names: ["زبادي يوناني", "زبادي يونانى", "يوغورت يوناني"] },
  { foodId: "yogurt_plain", names: ["زبادي", "روب", "زبادي عادي", "زبادي طبيعي"] },
  { foodId: "cottage", names: ["جبنة قريش", "جبنه قريش", "جبن قريش", "قريش", "جبنة قريشة"] },
  { foodId: "cheese_roumi", names: ["جبنة رومي", "جبنه رومي", "جبن رومي", "رومي", "جبنة قديمة", "جبنه قديمه"] },
  { foodId: "rice", names: ["رز", "ارز", "رز ابيض", "ارز ابيض", "رز مسلوق", "رز مصري"] },
  { foodId: "pasta", names: ["مكرونة", "مكرونه", "باستا", "مكرونة مسلوقة", "مكرونه مسلوقه"] },
  {
    foodId: "potato",
    names: ["بطاطس", "بطاطا", "بطاطس مسلوقة", "بطاطس مهروسة", "بطاطس مشوية", "بطاطسه", "بطاطس مقلية", "بطاطس محمرة"],
  },
  { foodId: "oats", names: ["شوفان", "شوفان حبوب"] },
  { foodId: "bread_baladi", names: ["عيش بلدي", "عيش", "خبز بلدي", "خبز", "عيش مصري", "خبز مصري", "عيشه"] },
  { foodId: "toast", names: ["توست", "عيش توست", "خبز توست", "توست اسمر", "شريحة توست", "شريحه توست"] },
  { foodId: "dates", names: ["بلح", "تمر", "بلح مصري", "تمره"] },
  { foodId: "oil", names: ["زيت زيتون", "زيت", "زيت نباتي", "زيت عباد الشمس", "زيت ذرة"] },
  { foodId: "ghee", names: ["سمنة", "سمنه", "سمن", "سمن بلدي", "سمنة بلدي", "زبدة", "زبده"] },
  { foodId: "tahini", names: ["طحينة", "طحينه"] },
  { foodId: "almonds", names: ["لوز", "لوز نيء", "لوز محمص"] },
  { foodId: "honey", names: ["عسل", "عسل نحل", "عسل ابيض"] },
  { foodId: "sugar", names: ["سكر", "سكر ابيض"] },
  { foodId: "salad", names: ["سلطة", "سلطه", "سلطة خضرا", "سلطة خضار", "سلطه خضرا"] },
  { foodId: "cooked_veg", names: ["خضار مطبوخة", "خضار", "خضار سوتيه", "خضار مشكلة", "خضار مطبوخ"] },
  { foodId: "molokhia", names: ["ملوخية", "ملوخيه"] },
  { foodId: "tomato", names: ["طماطم", "بندورة", "بندوره", "طماطمه"] },
  { foodId: "cucumber", names: ["خيار", "خيارة", "خياره", "خياره"] },
  { foodId: "lettuce", names: ["خس", "خسة", "خسه"] },
  { foodId: "banana", names: ["موز", "موزات"] },
  { foodId: "banana", hint: { amount: 1, unit: "piece" }, names: ["موزة", "موزه"] },
  { foodId: "banana", hint: { amount: 2, unit: "piece" }, names: ["موزتين"] },
  { foodId: "apple", names: ["تفاح", "تفاحات"] },
  { foodId: "apple", hint: { amount: 1, unit: "piece" }, names: ["تفاحة", "تفاحه"] },
  { foodId: "apple", hint: { amount: 2, unit: "piece" }, names: ["تفاحتين"] },
  { foodId: "orange", names: ["برتقال", "برتقالات"] },
  { foodId: "orange", hint: { amount: 1, unit: "piece" }, names: ["برتقالاية", "برتقالة", "برتقاله", "برتقانه"] },
  { foodId: "orange", hint: { amount: 2, unit: "piece" }, names: ["برتقالتين"] },
  // أسماء إنجليزية بسيطة (الموديل ممكن يرد بالإنجليزي أحيانًا) + أكلات شائعة إضافية.
  { foodId: "egg", names: ["egg", "eggs", "boiled egg", "boiled eggs", "fried egg", "fried eggs", "scrambled eggs", "omelette", "omelet", "بيض عيون", "عيون", "اومليت", "أومليت", "بيض أومليت"] },
  { foodId: "foul", names: ["foul", "fava beans", "ful medames"] },
  { foodId: "taameya", names: ["falafel", "taameya", "taamia"] },
  { foodId: "lentils", names: ["lentils", "lentil soup", "lentil"] },
  { foodId: "chicken_breast", names: ["chicken", "chicken breast", "grilled chicken", "boiled chicken", "chicken breasts", "دجاج مشوي", "دجاج مسلوق", "فراخ مشويه", "صدور دجاج مشوية"] },
  { foodId: "beef_lean", names: ["beef", "steak", "grilled beef", "lean beef", "لحم بقري", "لحمة بقرى", "لحمة مشويه", "لحم مشوي"] },
  { foodId: "beef_minced", names: ["minced meat", "ground beef", "kofta", "كفته مشويه", "كفتة", "لحمة مفرومة مشوية"] },
  { foodId: "fish_bolti", names: ["fish", "grilled fish", "tilapia", "bolti", "سمك بلطى", "سمكة"] },
  { foodId: "tuna", names: ["tuna", "canned tuna", "علبة تونة", "علبه تونه"] },
  { foodId: "milk", names: ["milk", "laban", "حليب"] },
  { foodId: "greek_yogurt", names: ["greek yogurt", "greek yoghurt"] },
  { foodId: "yogurt_plain", names: ["yogurt", "yoghurt", "plain yogurt", "زبادي"] },
  { foodId: "cottage", names: ["cottage cheese", "cottage", "جبنة قريش", "جبنه قريش", "جبن قريش"] },
  { foodId: "cheese_roumi", names: ["roumi cheese", "cheese", "جبنة", "جبنه", "جبن"] },
  { foodId: "rice", names: ["rice", "white rice", "steamed rice", "أرز", "أرز أبيض", "ارز", "رز أبيض"] },
  { foodId: "pasta", names: ["pasta", "spaghetti", "macaroni", "مكرونة", "مكرونه", "باستا", "مكرونة بالصلصة"] },
  { foodId: "potato", names: ["potato", "potatoes", "fries", "french fries", "fried potatoes", "boiled potato", "بطاطا", "بطاطس", "بطاطس مقلية", "شيبسي"] },
  { foodId: "oats", names: ["oats", "oatmeal", "شوفان"] },
  { foodId: "bread_baladi", names: ["bread", "baladi bread", "pita", "pita bread", "egyptian bread", "عيش", "خبز", "عيش بلدي", "خبز بلدي", "عيش مصرى"] },
  { foodId: "toast", names: ["toast", "toast bread", "توست", "خبز توست"] },
  { foodId: "dates", names: ["dates", "date", "تمر", "بلح"] },
  { foodId: "oil", names: ["oil", "olive oil", "vegetable oil", "زيت", "زيت زيتون"] },
  { foodId: "ghee", names: ["ghee", "butter", "سمنة", "زبدة"] },
  { foodId: "tahini", names: ["tahini", "طحينة", "طحينه"] },
  { foodId: "almonds", names: ["almonds", "almond", "nuts", "لوز"] },
  { foodId: "honey", names: ["honey", "عسل"] },
  { foodId: "sugar", names: ["sugar", "سكر"] },
  { foodId: "salad", names: ["salad", "green salad", "سلطة", "سلطه", "سلطة خضراء", "سلطة خضرا"] },
  { foodId: "cooked_veg", names: ["vegetables", "cooked vegetables", "mixed vegetables", "stir fry vegetables", "خضار", "خضار مطبوخة", "خضار سوتيه", "خضار مشكلة"] },
  { foodId: "molokhia", names: ["molokhia", "mulukhiyah", "ملوخية", "ملوخيه"] },
  { foodId: "tomato", names: ["tomato", "tomatoes", "طماطم", "بندورة", "بندوره"] },
  { foodId: "cucumber", names: ["cucumber", "خيار"] },
  { foodId: "lettuce", names: ["lettuce", "خس"] },
  { foodId: "banana", names: ["banana", "bananas", "موز"] },
  { foodId: "apple", names: ["apple", "apples", "تفاح"] },
  { foodId: "orange", names: ["orange", "oranges", "برتقال"] },
];

const ALIAS_BY_TEXT = new Map();
for (const group of ALIAS_GROUPS) {
  for (const name of group.names) {
    const key = normAlias(name);
    const prev = ALIAS_BY_TEXT.get(key);
    if (prev && !(group.hint && !prev.hint)) continue;
    ALIAS_BY_TEXT.set(key, {
      text: key,
      words: key.split(" ").length,
      foodId: group.foodId,
      hint: group.hint ?? null,
      labelAr: name,
    });
  }
}
// أوزان القطعة الافتراضية للأصناف اللي مالهاش piece في FOODS (للأسماء الوصفية زي «صدور فراخ مشوية»).
const PIECE_GRAMS = {
  chicken_breast: 150,
  beef_lean: 120,
  beef_minced: 120,
  fish_bolti: 180,
};

const ALIASES = Array.from(ALIAS_BY_TEXT.values())
  .map((alias) => {
    if (!alias.hint && alias.words >= 2 && PIECE_GRAMS[alias.foodId]) {
      return { ...alias, hint: { unit: "piece", grams: PIECE_GRAMS[alias.foodId] } };
    }
    return alias;
  })
  .sort((a, b) => b.text.length - a.text.length || b.words - a.words);

/* ---------- جدول الأوزان للمقادير ---------- */

const NUMBER_WORDS = {
  نص: 0.5,
  نصف: 0.5,
  ربع: 0.25,
  تلت: 1 / 3,
  ثلث: 1 / 3,
  واحد: 1,
  واحدة: 1,
  اتنين: 2,
  اثنين: 2,
  تلات: 3,
  تلاتة: 3,
  ثلاثة: 3,
  اربع: 4,
  اربعة: 4,
  خمس: 5,
  خمسة: 5,
  ست: 6,
  ستة: 6,
  سبع: 7,
  سبعة: 7,
  تمن: 8,
  تمانية: 8,
  ثمانية: 8,
  تسع: 9,
  تسعة: 9,
  عشر: 10,
  عشرة: 10,
};

const UNIT_TOKENS = {
  // وزن
  "جرام": { unit: "g" },
  "جم": { unit: "g" },
  "غرام": { unit: "g" },
  "جرامات": { unit: "g" },
  "غرامات": { unit: "g" },
  "gram": { unit: "g" },
  "grams": { unit: "g" },
  "g": { unit: "g" },
  "كيلو": { unit: "kg" },
  "كجم": { unit: "kg" },
  "كيلوجرام": { unit: "kg" },
  "كيلوغرام": { unit: "kg" },
  "kg": { unit: "kg" },
  "kilo": { unit: "kg" },
  // أكواب
  "كوب": { unit: "cup" },
  "كوباية": { unit: "cup" },
  "كوبايات": { unit: "cup" },
  "اكواب": { unit: "cup" },
  "مج": { unit: "cup" },
  "cup": { unit: "cup" },
  "كوبين": { unit: "cup", amount: 2 },
  "كوبايتين": { unit: "cup", amount: 2 },
  // معالق
  "معلقة": { unit: "tbsp", spoon: true },
  "ملعقة": { unit: "tbsp", spoon: true },
  "ملاعق": { unit: "tbsp", spoon: true },
  "معالق": { unit: "tbsp", spoon: true },
  "معلقة كبيرة": { unit: "tbsp" },
  "ملعقة كبيرة": { unit: "tbsp" },
  "معلقة طعام": { unit: "tbsp" },
  "معلقة صغيرة": { unit: "tsp" },
  "ملعقة صغيرة": { unit: "tsp" },
  "معلقة شاي": { unit: "tsp" },
  "ملعقة شاي": { unit: "tsp" },
  "معلقتين": { unit: "tbsp", amount: 2, spoon: true },
  "ملعقتين": { unit: "tbsp", amount: 2, spoon: true },
  "معلقتين صغيرة": { unit: "tsp", amount: 2 },
  "ملعقتين صغيرة": { unit: "tsp", amount: 2 },
  "tbsp": { unit: "tbsp" },
  "tsp": { unit: "tsp" },
  // عدد/قطعة
  "حبة": { unit: "piece" },
  "حبات": { unit: "piece" },
  "عدد": { unit: "piece" },
  "قطعة": { unit: "piece" },
  "قطع": { unit: "piece" },
  "فردة": { unit: "piece" },
  "حبتين": { unit: "piece", amount: 2 },
  "قطعتين": { unit: "piece", amount: 2 },
  "فردتين": { unit: "piece", amount: 2 },
  // رغيف
  "رغيف": { unit: "loaf" },
  "ارغفة": { unit: "loaf" },
  "رغيفين": { unit: "loaf", amount: 2 },
  // كف/حفنة
  "كف": { unit: "handful" },
  "كفة": { unit: "handful" },
  "حفنة": { unit: "handful" },
  "قبضة": { unit: "handful" },
  "كفين": { unit: "handful", amount: 2 },
  "حفنتين": { unit: "handful", amount: 2 },
  // شريحة
  "شريحة": { unit: "slice" },
  "شرائح": { unit: "slice" },
  "شريحتين": { unit: "slice", amount: 2 },
  // علبة
  "علبة": { unit: "piece" },
  "علب": { unit: "piece" },
  "علبتين": { unit: "piece", amount: 2 },
  // وحدات إنجليزية بسيطة
  "piece": { unit: "piece" },
  "pieces": { unit: "piece" },
  "slice": { unit: "slice" },
  "slices": { unit: "slice" },
  "glass": { unit: "cup" },
};

const SPOON_MODIFIERS = Object.fromEntries(
  Object.entries({
    "كبيرة": "tbsp",
    "كبار": "tbsp",
    "طعام": "tbsp",
    "صغيرة": "tsp",
    "صغار": "tsp",
    "شاي": "tsp",
  }).map(([key, value]) => [norm(key), value])
);

// كلام زيادة في الكلام الحر بيتشال قبل التحليل ومش بيعمل unknown:
// أفعال أكل وشرب، أوقات، تقديرات، حروف جر، وأسماء أطباق/عبوات عامة.
const EXTRA_FILLERS_RAW = [
  // أفعال
  "كلت", "اكلت", "اكلنا", "كلنا", "شربت", "شربنا", "فطرت", "فطرنا", "اتغديت", "تغديت", "اتغدينا",
  "اتعشيت", "تعشيت", "اتعشينا", "اتعشت", "اكل", "شرب", "فطر", "اتغدى", "اتعشى", "خدت", "اخدت",
  // وقت/ظرف
  "دلوقتي", "دلوقت", "النهارده", "النهاردة", "امبارح", "الصبح", "بالليل", "بليل", "الظهر", "بالظهر",
  "العصر", "بالعصر", "بعد", "قبل", "قبلين", "حاليا", "حالا", "لسه", "تاني", "كمان", "تانيين",
  // تقدير/غموض
  "تقريبا", "حوالي", "شوية", "شويه", "شويتين", "حبة", "حبه", "حتة", "حته", "حتت", "جزء", "بعض",
  "شوية كده", "شكل", "تقريبى", "تقريبي",
  // حروف جر وروابط
  "في", "بعد التمرين", "التمرين", "تمرين", "عشان", "علشان", "برضه", "بردو", "بس", "فقط", "مع", "على", "من",
  "غير", "بدون", "لما", "وقت", "النهار", "نهار", "ده", "دي", "كده",
  // أطباق/عبوات عامة
  "طبق", "طبقين", "كيس", "اكياس", "كيسين", "بولة", "بوله", "سلطانية", "سلطانيه", "صينية", "صينيه",
  "طبق صغير", "طبق كبير", "طبق متوسط", "حصة", "وجبة", "عادي", "عادية", "عاديه", "متوسط الحجم",
  "حجم متوسط", "صغير الحجم", "كبير الحجم", "مفرد", "مزدوج", "معتدل",
  // كلمات إنجليزية بسيطة (من رد الموديل)
  "a", "an", "the", "of", "with", "and", "some", "one", "two", "three", "piece", "pieces",
  "plate", "bowl", "serving", "dish", "grilled", "boiled", "cooked", "roasted", "baked", "fresh", "raw",
  "small", "medium", "large", "white", "brown", "plain", "approximately", "about", "half", "full",
  "glass", "spoon", "spoons", "tablespoon", "tablespoons", "teaspoon", "teaspoons", "grams", "gram",
];

// كلمات بتقول إن الكمية نسبة من «طبق/حصة» (زي «نص طبق رز» أو «2 طبق رز»).
const SERVING_WORDS = new Set([
  "طبق", "طبقين", "بولة", "بوله", "سلطانية", "سلطانيه", "صينية", "صينيه", "حصة", "وجبة",
  "plate", "bowl", "serving", "dish",
].map(norm));

const FILLERS = new Set(
  [
    "مطبوخ", "مطبوخة", "مسلوق", "مسلوقة", "مشوي", "مشوية", "مقلي", "مقلية", "محمر", "محمرة", "محمّرة",
    "نيء", "نيئة", "ني", "طازج", "طازجة", "جاهز", "جاهزة", "كبير", "كبيرة", "صغير", "صغيرة", "وسط",
    "متوسط", "متوسطة", "قليل", "خالي", "كامل", "دسم", "فحم", "جلد", "عظم", "سادة", "خفيف", "خفيفة",
    "حلو", "حلوة", "مضاف", "و",
    ...EXTRA_FILLERS_RAW,
  ]
    .flatMap((word) => [norm(word), stripAl(norm(word))])
);

const FRIED_TOKENS = new Set(["مقلي", "مقليه", "محمر", "محمره", "مقليه", "محمّره", "عيون", "اومليت", "fried", "deep-fried", "deepfried"].map(norm));

// اسم الصنف لما يبقى مقلي (التقدير بيزوّد زيت).
const FRIED_NAMES = {
  egg: "بيض مقلي",
  chicken_breast: "فراخ مقلية",
  fish_bolti: "سمك مقلي",
  potato: "بطاطس مقلية",
  beef_minced: "لحمة مفرومة مقلية",
  cheese_roumi: "جبنة رومي مقلية",
  taameya: "طعمية مقلية",
};

// حصة عادية (جرام) لو المستخدم مكتبش كمية.
const SERVING_GRAMS = {
  egg: 100,
  foul: 200,
  taameya: 120,
  lentils: 200,
  chicken_breast: 150,
  beef_lean: 120,
  beef_minced: 120,
  fish_bolti: 180,
  tuna: 120,
  milk: 250,
  greek_yogurt: 170,
  yogurt_plain: 170,
  cottage: 100,
  cheese_roumi: 30,
  rice: 150,
  pasta: 150,
  potato: 200,
  oats: 40,
  bread_baladi: 80,
  toast: 30,
  dates: 24,
  oil: 10,
  ghee: 10,
  tahini: 15,
  almonds: 25,
  honey: 15,
  sugar: 5,
  salad: 150,
  cooked_veg: 150,
  molokhia: 200,
  tomato: 120,
  cucumber: 100,
  lettuce: 50,
  banana: 120,
  apple: 180,
  orange: 150,
};

// المكيال البيتي اللي بيتقال في الرد لما الكمية تبقى تقديرية.
const DEFAULT_MEASURE_AR = {
  chicken_breast: "قطعة عادية",
  beef_lean: "قطعة عادية",
  fish_bolti: "قطعة عادية",
  milk: "كوباية",
  bread_baladi: "رغيف",
  toast: "شريحة",
  cottage: "قطعة",
  cheese_roumi: "قطعة",
  greek_yogurt: "علبة",
  yogurt_plain: "علبة",
  potato: "حبة",
  tomato: "حبة",
  cucumber: "حبة",
  banana: "موزة",
  apple: "تفاحة",
  orange: "برتقالاية",
  dates: "حبة",
};

const UNIT_GRAMS = {
  rice: { cup: 160, tbsp: 12 },
  pasta: { cup: 140 },
  oats: { cup: 80, tbsp: 8 },
  milk: { cup: 250 },
  greek_yogurt: { cup: 245 },
  yogurt_plain: { cup: 245 },
  foul: { cup: 200 },
  lentils: { cup: 200 },
  cooked_veg: { cup: 150 },
  salad: { cup: 80 },
  molokhia: { cup: 240 },
  oil: { cup: 216, tbsp: 13.5, tsp: 4.5 },
  ghee: { cup: 216, tbsp: 14, tsp: 4.5 },
  honey: { cup: 340, tbsp: 21, tsp: 7 },
  tahini: { tbsp: 15, tsp: 5 },
  sugar: { cup: 200, tbsp: 12.5, tsp: 4 },
  almonds: { cup: 140, handful: 28, tbsp: 9 },
  dates: { handful: 30 },
  cottage: { cup: 220, tbsp: 15 },
  cheese_roumi: { slice: 15 },
  toast: { slice: 30 },
};

const DEFAULT_UNIT_GRAMS = { cup: 200, tbsp: 15, tsp: 5, handful: 30, slice: 25 };

const NORMALIZED_UNIT_TOKENS = new Map(
  Object.entries(UNIT_TOKENS).map(([key, value]) => [normAlias(key), value])
);
const NORMALIZED_NUMBER_WORDS = new Map(
  Object.entries(NUMBER_WORDS).map(([key, value]) => [norm(key), value])
);

function unitGramsFor(foodId, unit, hint = null) {
  const food = FOODS[foodId];
  if (!food) return null;
  if (unit === "piece" || unit === "loaf") {
    if (Number.isFinite(food.piece?.grams)) return food.piece.grams;
    if (unit === "piece" && Number.isFinite(hint?.grams)) return hint.grams;
    return null;
  }
  if (unit === "slice" && food.piece?.nameAr === "شريحة") return food.piece.grams;
  const table = UNIT_GRAMS[foodId] ?? {};
  if (Number.isFinite(table[unit])) return table[unit];
  if (unit === "cup" && food.piece?.nameAr === "كوباية") return food.piece.grams;
  if (Number.isFinite(DEFAULT_UNIT_GRAMS[unit])) return DEFAULT_UNIT_GRAMS[unit];
  return null;
}

/* ---------- التقسيم والتطبيع ---------- */

function toLatinDigits(text) {
  return String(text)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function splitSegments(raw) {
  const cleaned = String(raw ?? "")
    .replace(/(\d)[,،](\d)/g, "$1.$2")
    .replace(/\s+/g, " ")
    .replace(/\s+و\s+نص(?:ف)?(?=$|\s|[,،+؛;])/g, " ونص")
    .replace(/[\n\r؛;،,+]+/g, "|")
    .replace(/\s+مع\s+/g, "|")
    .replace(/\s+و\s+(?!ونص(?=$|\s))\s*/g, "|")
    .replace(/\s+و(?!نص|احد|احده|احدي)(?=\S)/g, "|");
  return cleaned
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeSegment(segment) {
  return norm(toLatinDigits(segment).replace(/[()[\]{}"]/g, " "));
}

function findAlias(tokens, strippedText) {
  for (const alias of ALIASES) {
    const idx = strippedText.indexOf(alias.text);
    if (idx < 0) continue;
    const end = idx + alias.text.length;
    const beforeOk = idx === 0 || strippedText[idx - 1] === " ";
    const afterOk = end === strippedText.length || strippedText[end] === " ";
    if (!beforeOk || !afterOk) continue;
    const wordsBefore = idx === 0 ? 0 : strippedText.slice(0, idx).trim().split(" ").filter(Boolean).length;
    return { alias, start: wordsBefore, count: alias.words };
  }
  return null;
}

/* ---------- قراءة الكمية من الكلام المتبقي ---------- */

function classifyTokens(tokens) {
  const result = { num: null, unit: null, half: false, leftover: [], badNumber: false, fried: false, hadServingWord: false };
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i];
    if (!token) continue;
    if (FRIED_TOKENS.has(token)) {
      result.fried = true;
      continue;
    }
    const attached = token.match(/^(\d+(?:\.\d+)?)(\D.*)$/);
    if (attached) {
      // زي «200جرام» أو «2بيضة»: نفصل الرقم عن الكلمة اللي بعده.
      tokens.splice(i, 1, attached[1], attached[2]);
      token = tokens[i];
    }
    if (token === "ونص" || token === "ونصف") {
      result.half = true;
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(token)) {
      const value = Number(token);
      if (result.num !== null || !Number.isFinite(value)) result.badNumber = true;
      else result.num = value;
      continue;
    }
    if (NORMALIZED_NUMBER_WORDS.has(token)) {
      if (result.num !== null) result.badNumber = true;
      else result.num = NORMALIZED_NUMBER_WORDS.get(token);
      continue;
    }
    const unit = NORMALIZED_UNIT_TOKENS.get(token);
    if (unit) {
      if (result.unit !== null) {
        result.leftover.push(token);
        continue;
      }
      const next = tokens[i + 1] ? normAlias(tokens[i + 1]) : null;
      if (unit.spoon && next && SPOON_MODIFIERS[next]) {
        result.unit = { unit: SPOON_MODIFIERS[next], amount: unit.amount };
        i++;
      } else {
        result.unit = unit;
      }
      continue;
    }
    if (SERVING_WORDS.has(token)) {
      result.hadServingWord = true;
      continue;
    }
    if (FILLERS.has(token)) continue;
    result.leftover.push(token);
  }
  return result;
}

/* ---------- اقتراح أقرب أصناف للمكوّن المجهول ---------- */

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

function similarity(a, b) {
  const max = Math.max(a.length, b.length);
  if (max === 0) return 0;
  return 1 - levenshtein(a, b) / max;
}

function suggestFoods(tokens, limit = 3) {
  const words = [];
  for (const alias of ALIASES) {
    for (const word of alias.text.split(" ")) {
      if (word.length >= 3) words.push({ word, foodId: alias.foodId });
    }
  }
  const scores = new Map();
  for (const token of tokens) {
    if (!token || token.length < 3) continue;
    for (const { word, foodId } of words) {
      const score = similarity(token, word);
      if (score >= 0.6) {
        const prev = scores.get(foodId) ?? 0;
        if (score > prev) scores.set(foodId, score);
      }
    }
  }
  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([foodId]) => ({ foodId, nameAr: FOODS[foodId].nameAr }));
}

/* ---------- صياغة الرد ---------- */

function fmtAmount(n) {
  return String(Math.round(n * 100) / 100);
}

function quantityText(amount, effUnit, food, unitDef) {
  if (effUnit === "g") return amount >= 1000 ? `${round1(amount / 1000)} كجم` : `${fmtAmount(amount)} جرام`;
  if (effUnit === "kg") return `${fmtAmount(amount)} كجم`;
  if (effUnit === "piece" || effUnit === "loaf") {
    const piece = food.piece;
    if (!piece) return `${fmtAmount(amount)} قطعة`;
    if (amount === 0.25) return `ربع ${piece.nameAr}`;
    if (amount === 0.5) return `نص ${piece.nameAr}`;
    if (amount >= 2) return `${fmtAmount(amount)} ${piece.pluralAr ?? piece.nameAr}`;
    return `${fmtAmount(amount)} ${piece.nameAr}`;
  }
  if (effUnit === "cup") return `${fmtAmount(amount)} كوب`;
  if (effUnit === "tbsp") return `${fmtAmount(amount)} معلقة كبيرة`;
  if (effUnit === "tsp") return `${fmtAmount(amount)} معلقة صغيرة`;
  if (effUnit === "handful") return `${fmtAmount(amount)} حفنة`;
  if (effUnit === "slice") return `${fmtAmount(amount)} شريحة`;
  return unitDef?.labelAr ?? "";
}

function unknownMessage(raw, kind) {
  const clean = String(raw).trim();
  if (kind === "amount") return `مش عارف أقدّر كمية (${clean})، اكتبها بطريقة تانية أو اكتب الجرام`;
  return `مش عارف أقدّر (${clean})، اكتبه بطريقة تانية أو اكتب الجرام`;
}

/* ---------- المكوّن الواحد ---------- */

function parseSegment(raw) {
  const normalized = normalizeSegment(raw);
  if (!normalized) return { unknown: { raw, messageAr: unknownMessage(raw, "food") } };

  const tokens = normalized.split(" ").filter(Boolean);
  // «الفراخ» و«الرز»: بنشيل الـ«ال» بس للمطابقة.
  const stripped = tokens.map(stripAl);
  const strippedText = stripped.join(" ");

  const hit = findAlias(tokens, strippedText);
  let foodId = null;
  let hint = null;
  let matchedAr = null;
  let restTokens = stripped;

  if (hit) {
    foodId = hit.alias.foodId;
    hint = hit.alias.hint;
    matchedAr = hit.alias.labelAr;
    restTokens = stripped.slice();
    restTokens.splice(hit.start, hit.count);
    // لو الموديل كرّر نفس الصنف مرتين (زي «موز موزة») نشيل التكرار بدل ما يبقى unknown.
    const restKey = restTokens.join(" ");
    if (restKey) {
      const dup = ALIAS_BY_TEXT.get(restKey);
      if (dup && dup.foodId === foodId) restTokens = [];
    }
  } else {
    // «رغيف» أو «2 رغيف» من غير نوع عيش: بنعتبره عيش بلدي.
    const probe = classifyTokens(stripped.slice());
    if (probe.unit && probe.unit.unit === "loaf" && probe.leftover.length === 0) {
      foodId = "bread_baladi";
      matchedAr = "رغيف";
      restTokens = stripped.slice();
    } else {
      const suggestions = suggestFoods(probe.leftover.length ? probe.leftover : stripped);
      const displayRaw = String(raw)
        .trim()
        .split(/\s+/)
        .filter((word) => {
          const w = norm(word.replace(/[()[\]{}"،,]/g, ""));
          return w && !FILLERS.has(w) && !FILLERS.has(stripAl(w));
        })
        .join(" ") || String(raw).trim();
      const base = unknownMessage(displayRaw, "food");
      const suggestionAr = suggestions.length
        ? `يمكن تقصد: ${suggestions.map((s) => s.nameAr).join(" أو ")}؟`
        : null;
      return {
        unknown: {
          raw: displayRaw,
          messageAr: suggestionAr ? `${base} ${suggestionAr}` : base,
          suggestionAr,
          suggestions,
        },
      };
    }
  }

  const food = FOODS[foodId];
  const qty = classifyTokens(restTokens);
  const fried = qty.fried || stripped.some((token) => FRIED_TOKENS.has(token));

  if (qty.badNumber) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount"), suggestionAr: null, suggestions: [] } };
  }
  if (qty.leftover.length > 0) {
    // فيه كلمة زيادة مش معروفة جوه المكوّن (زي «رز بالشوكولاتة»): الأكل نفسه مش في الأصناف.
    const suggestions = suggestFoods(qty.leftover);
    const base = unknownMessage(raw, "food");
    const suggestionAr = suggestions.length
      ? `يمكن تقصد: ${suggestions.map((s) => s.nameAr).join(" أو ")}؟`
      : null;
    return {
      unknown: {
        raw,
        messageAr: suggestionAr ? `${base} ${suggestionAr}` : base,
        suggestionAr,
        suggestions,
      },
    };
  }

  // «نص طبق رز» أو «2 طبق رز»: الكمية نسبة من الحصة العادية.
  const servingMultiplier =
    qty.num !== null && !qty.unit && (qty.hadServingWord || (!hint && qty.num > 0 && qty.num < 1));
  if (servingMultiplier) {
    const serving = SERVING_GRAMS[foodId] ?? food.piece?.grams ?? 100;
    const mult = qty.half ? qty.num + 0.5 : qty.num;
    const grams = Math.max(1, Math.round(serving * mult));
    if (grams <= MAX_GRAMS) {
      const measureAr = mult === 1 ? "حصة عادية" : `${fmtAmount(mult)} حصة عادية`;
      return {
        item: buildItem({ raw, foodId, matchedAr, grams, quantityAr: measureAr, assumed: true, fried }),
      };
    }
  }

  const hasExplicitQty = qty.num !== null || qty.unit !== null;
  const effUnit = qty.unit?.unit ?? (qty.num !== null || hint?.amount != null ? hint?.unit ?? "piece" : null);

  let amount = qty.num;
  if (amount === null) {
    if (qty.unit) amount = qty.unit.amount ?? 1;
    else if (hint?.amount != null) amount = hint.amount;
  }
  const assumedByHint = !hasExplicitQty && hint?.amount != null;

  if (!hasExplicitQty && !assumedByHint || !effUnit) {
    // مفيش كمية واضحة: بنقدّر حصة عادية بمكيال البيت ونقول للمستخدم إنه تقدير.
    const serving = SERVING_GRAMS[foodId] ?? food.piece?.grams ?? 100;
    const grams = Math.max(1, Math.round(serving * (qty.half ? 1.5 : 1)));
    const measureAr = DEFAULT_MEASURE_AR[foodId] ?? "حصة عادية";
    return {
      item: buildItem({ raw, foodId, matchedAr, grams, quantityAr: measureAr, assumed: true, fried }),
    };
  }

  if (amount === null || !Number.isFinite(amount) || amount <= 0) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount"), suggestionAr: null, suggestions: [] } };
  }
  if (qty.half) amount += 0.5;

  let grams;
  if (effUnit === "g") grams = amount;
  else if (effUnit === "kg") grams = amount * 1000;
  else {
    const perUnit = unitGramsFor(foodId, effUnit, hint);
    if (!Number.isFinite(perUnit)) {
      return { unknown: { raw, messageAr: unknownMessage(raw, "amount"), suggestionAr: null, suggestions: [] } };
    }
    grams = amount * perUnit;
  }

  const roundedGrams = Math.max(1, Math.round(grams));
  if (!Number.isFinite(roundedGrams) || roundedGrams > MAX_GRAMS) {
    return { unknown: { raw, messageAr: unknownMessage(raw, "amount"), suggestionAr: null, suggestions: [] } };
  }

  const unitDef = UNIT_TOKENS[matchedAr] ?? null;
  return {
    item: buildItem({
      raw,
      foodId,
      matchedAr,
      grams: roundedGrams,
      quantityAr: quantityText(amount, effUnit, food, unitDef),
      assumed: assumedByHint,
      fried,
    }),
  };
}

function friedName(foodId, food, matchedAr) {
  const label = norm(String(matchedAr ?? ""));
  if (label.includes("مقل") || label.includes("محمر")) return matchedAr;
  if (FRIED_NAMES[foodId]) return FRIED_NAMES[foodId];
  return `${food.nameAr} (مقلي)`;
}

function buildItem({ raw, foodId, matchedAr, grams, quantityAr, assumed, fried = false }) {
  const food = FOODS[foodId];
  const m = foodMacros(foodId, grams);
  let kcal = m.kcal;
  let fat = m.fat;
  const carbs = m.carbs;
  const protein = m.protein;
  let cookingNoteAr = null;
  if (fried) {
    const oil = foodMacros("oil", FRIED_OIL_G);
    kcal += oil.kcal;
    fat += oil.fat;
    cookingNoteAr = `مقلي: زوّدنا حوالي ${FRIED_OIL_G} جم زيت تقديري (≈ ${Math.round(oil.kcal)} سعرة و${round1(oil.fat)} جم دهون).`;
  }
  return {
    raw: String(raw).trim(),
    foodId,
    nameAr: fried ? friedName(foodId, food, matchedAr) : food.nameAr,
    matchedAr,
    grams,
    quantityAr,
    kcal: Math.round(kcal),
    proteinG: round1(protein),
    carbsG: round1(carbs),
    fatG: round1(fat),
    fiberG: round1(m.fiber),
    assumed,
    assumptionAr: assumed
      ? `افترضنا حصة عادية (${quantityAr} ≈ ${grams} جم) — ده تقدير، ظبّطه بالجرام لو عايز أدق.`
      : null,
    cooking: fried ? "fried" : null,
    cookingNoteAr,
    ...foodPortion(food),
  };
}

/* ---------- الجمع ---------- */

export function sumMealItems(items = []) {
  return {
    kcal: Math.round(items.reduce((s, it) => s + (Number(it.kcal) || 0), 0)),
    proteinG: round1(items.reduce((s, it) => s + (Number(it.proteinG) || 0), 0)),
    carbsG: round1(items.reduce((s, it) => s + (Number(it.carbsG) || 0), 0)),
    fatG: round1(items.reduce((s, it) => s + (Number(it.fatG) || 0), 0)),
    fiberG: round1(items.reduce((s, it) => s + (Number(it.fiberG) || 0), 0)),
  };
}

/**
 * بيحلل نص الأكلة ويرجع المكوّنات والمجهول والمجموع.
 * الكلام الزيادة بيتشال، والكميات الناقصة بتتقدّر وتتعلّم assumed.
 */
export function parseMealText(text) {
  const segments = splitSegments(text);
  const items = [];
  const unknown = [];
  const assumptions = [];

  if (segments.length === 0) {
    const raw = String(text ?? "").trim();
    if (raw) unknown.push({ raw, messageAr: unknownMessage(raw, "food"), suggestionAr: null, suggestions: [] });
  }

  for (const segment of segments) {
    const result = parseSegment(segment);
    if (result.item) {
      items.push(result.item);
      if (result.item.assumed) assumptions.push(`${result.item.matchedAr}: ${result.item.assumptionAr}`);
      if (result.item.cookingNoteAr) assumptions.push(`${result.item.nameAr}: ${result.item.cookingNoteAr}`);
    } else if (result.unknown) {
      unknown.push(result.unknown);
    }
  }

  const totals = sumMealItems(items);
  let noteAr = "المجموع محسوب من كل المكوّنات اللي فوق.";
  if (unknown.length > 0) {
    noteAr =
      unknown.length === 1
        ? "المجموع ده من غير المكوّن اللي في قايمة «مش عارف أقدّره» فوق."
        : "المجموع ده من غير المكوّنات اللي في قايمة «مش عارف أقدّرها» فوق.";
  }
  if (items.some((it) => it.assumed)) {
    noteAr += " المكوّنات اللي عليها «تقدير» محسوبة بحصة عادية، تقدر تظبط الكمية بالجرام لو عايز أدق.";
  }
  if (items.some((it) => it.cooking === "fried")) {
    noteAr += " الأكل المقلي محسوب بزيادة زيت تقديرية.";
  }
  return { items, unknown, assumptions, totals, noteAr };
}
