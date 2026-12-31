// تحليل صورة الأكلة: بيبعت الصورة لموديل رؤية على Cloudflare Workers AI (binding اسمه AI)،
// بيطلب منه JSON بمكوّنات الأكل المصري/العربي وتقدير الكمية بالكلام،
// وبعدها بنمرّر المكوّنات على نفس محلل الشات الحر (mealParser.js).
// الصورة مش بتتخزن ولا بتتسجل، وأي كلام من الموديل مش بيوصل للمستخدم — الناتج المرتب بس.

import { FOODS } from "./foods.js";
import { parseMealText, sumMealItems, MEAL_DISCLAIMER } from "./mealParser.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

// موديلات رؤية على Workers AI بالترتيب: لو موديل مش موجود أو مش شغال، بنجرّب اللي بعده.
export const VISION_MODELS = [
  "@cf/meta/llama-3.2-11b-vision-instruct",
  "@cf/qwen/qwen2.5-vl-7b-instruct",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/google/gemma-3-12b-it",
];

export const PHOTO_NOTE_AR =
  "الكميات تقدير بالعين من الصورة، وممكن تعدّلها بالجرام لو عايز أدق. الصورة اتبعتت للتحليل بس ومش متخزنة عندنا.";
export const PHOTO_UNCLEAR_AR =
  "الصورة مش واضحة كفاية أو مش باين فيها أكل. جرّب صورة تانية من زاوية أحسن وإضاءة أحسن.";
export const PHOTO_UNAVAILABLE_AR =
  "تحليل صور الأكل مش متاح دلوقتي. جرّب تكتب الأكل في الشات أو جرّب تاني بعد شوية.";

export class MealPhotoError extends Error {
  constructor(messageAr, status = 422) {
    super(messageAr);
    this.name = "MealPhotoError";
    this.messageAr = messageAr;
    this.status = status;
  }
}

const FOOD_NAMES_AR = Object.values(FOODS)
  .map((food) => food.nameAr)
  .join("، ");

export function buildVisionPrompt() {
  return [
    "أنت helper بيحلل صور أكل مصري وعربي.",
    "شوف الصورة كويس وحدّد كل المكوّنات/الأكلات اللي باينة فيها.",
    `لو الأكل من الأصناف دي استخدم نفس اسمها العربي: ${FOOD_NAMES_AR}.`,
    "لكل مكوّن اكتب تقدير الكمية بالكلام بالمكيال البيتي (زي: «طبق عادي»، «نص طبق»، «نص رغيف»، «رغيف»، «قطعة»، «قطعتين»، «كوباية»، «معلقة كبيرة»، «شوية») أو بالجرام لو واضح.",
    "لو المكوّن مش متأكد منه حط \"unsure\": true. لو مش باين في الصورة أكل خالص حط \"isFood\": false.",
    "ارد بالعربي بس، بدون شرح ولا كلام زيادة، وارجّع JSON صالح بالشكل ده فقط:",
    '{"isFood": true, "items": [{"name": "أرز", "amount": "طبق عادي", "unsure": false}, {"name": "فراخ", "amount": "قطعة", "unsure": false}]}',
    "ممنوع أي كلام قبل أو بعد الـJSON.",
  ].join("\n");
}

/* ---------- قراءة الصورة والتحقق منها ---------- */

export function detectImageMime(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

function base64ToBytes(base64) {
  const clean = String(base64).replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
  try {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes) {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

/** بياخد JSON بتاع الطلب ويطلع صورة متحققة: { bytes, mime, base64 }. */
export function decodeImageInput(body) {
  let raw = null;
  let declaredMime = "";
  if (typeof body?.image === "string") {
    raw = body.image;
    const match = raw.match(/^data:([^;,]+);base64,/i);
    if (match) declaredMime = match[1].toLowerCase();
  } else if (typeof body?.imageBase64 === "string") {
    raw = body.imageBase64;
  } else if (typeof body?.image === "object" && body.image && typeof body.image.data === "string") {
    raw = body.image.data;
  }
  if (body?.mimeType && typeof body.mimeType === "string") declaredMime = body.mimeType.toLowerCase();
  if (!raw) throw new MealPhotoError("ابعت صورة الأكلة الأول.", 400);
  if (raw.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 1024) {
    throw new MealPhotoError("الصورة كبيرة قوي. اختار صورة أصغر من 5 ميجا.", 413);
  }
  const bytes = base64ToBytes(raw);
  if (!bytes || bytes.length === 0) throw new MealPhotoError("الصورة مش مقروءة. جرّب صورة تانية.", 400);
  if (bytes.length > MAX_IMAGE_BYTES) throw new MealPhotoError("الصورة كبيرة قوي. اختار صورة أصغر من 5 ميجا.", 413);
  const mime = detectImageMime(bytes);
  if (!mime) {
    throw new MealPhotoError("نوع الصورة مش مدعوم. ابعت صورة JPEG أو PNG أو WebP.", 400);
  }
  if (declaredMime && !ALLOWED_IMAGE_MIMES.includes(declaredMime) && declaredMime !== "image/jpg") {
    // النوع الحقيقي من أول البايتات هو اللي بيحكم؛ نتجاهل التصريح الغلط لو الصورة سليمة.
  }
  return { bytes, mime, base64: bytesToBase64(bytes) };
}

/* ---------- استدعاء موديل الرؤية ---------- */

function modelErrorText(err) {
  return String(err?.message || err || "").toLowerCase();
}

function isModelMissing(err) {
  const text = modelErrorText(err);
  return (
    text.includes("no such model") ||
    text.includes("model not found") ||
    text.includes("not found") ||
    text.includes("not supported") ||
    text.includes("does not exist") ||
    text.includes("unknown model") ||
    text.includes("invalid model") ||
    text.includes("no model") ||
    text.includes("deprecated") ||
    text.includes("not available")
  );
}

function isInputFormatError(err) {
  const text = modelErrorText(err);
  return (
    text.includes("image") ||
    text.includes("content") ||
    text.includes("messages") ||
    text.includes("schema") ||
    text.includes("input") ||
    text.includes("invalid") ||
    text.includes("expected")
  );
}

/** يطلع نص الرد من أشكال ردود Workers AI المختلفة. */
export function extractModelText(result) {
  if (typeof result === "string") return result;
  if (!result || typeof result !== "object") return "";
  if (typeof result.response === "string") return result.response;
  if (Array.isArray(result.response)) return textFromContent(result.response);
  if (Array.isArray(result.choices) && result.choices.length) {
    const message = result.choices[0]?.message;
    if (typeof message?.content === "string") return message.content;
    if (Array.isArray(message?.content)) return textFromContent(message.content);
  }
  if (result.result) return extractModelText(result.result);
  if (typeof result.text === "string") return result.text;
  if (Array.isArray(result.content)) return textFromContent(result.content);
  return "";
}

function textFromContent(content) {
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("\n");
}

async function runVisionModel(ai, prompt, image) {
  const messages = [
    {
      role: "user",
      content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.base64}` } },
      ],
    },
  ];
  const legacyInputs = {
    prompt,
    image: Array.from(image.bytes),
    max_tokens: 512,
  };
  let lastError = null;
  let triedAny = false;

  for (const model of VISION_MODELS) {
    // محاولة 1: شكل الرسائل (messages + image_url) — الأشهر للموديلات الجديدة.
    try {
      const res = await ai.run(model, { messages, max_tokens: 512, temperature: 0.1 });
      const text = extractModelText(res);
      if (text && text.trim()) return text;
      lastError = new Error("empty model response");
      triedAny = true;
    } catch (err) {
      lastError = err;
      const missing = isModelMissing(err);
      if (!missing && isInputFormatError(err)) {
        // محاولة 2: شكل قديم (prompt + image bytes) لنفس الموديل.
        try {
          const res = await ai.run(model, legacyInputs);
          const text = extractModelText(res);
          if (text && text.trim()) return text;
        } catch (err2) {
          lastError = err2;
          if (isModelMissing(err2)) continue;
        }
      } else if (!missing) {
        // مش مشكلة موديل (زي ضغط على الحصة): منلفّش على كل الموديلات.
        break;
      }
    }
  }
  if (!triedAny && lastError) throw lastError;
  throw new MealPhotoError(PHOTO_UNAVAILABLE_AR, 503);
}

/* ---------- تحويل رد الموديل لبنود ---------- */

export function extractJsonObject(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return null;
  const withoutFences = raw
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const candidates = [withoutFences];
  const first = withoutFences.indexOf("{");
  const last = withoutFences.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(withoutFences.slice(first, last + 1));
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed)) return { isFood: true, items: parsed };
    } catch {
      // نجرب الشكل اللي بعده
    }
  }
  return null;
}

const AMOUNT_KEYS = ["amount", "amountAr", "size", "sizeAr", "portion", "portionAr", "quantity", "quantityAr", "qty"];
const NAME_KEYS = ["name", "nameAr", "food", "foodAr", "item", "label", "arabicName"];

function firstString(obj, keys) {
  for (const key of keys) {
    const value = obj?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/** يحوّل رد الموديل الخام (JSON أو نص) لشكل موحّد: { isFood, items, mealText }. */
export function parseMealPhotoModelText(text) {
  const parsed = extractJsonObject(text);
  if (!parsed) throw new MealPhotoError(PHOTO_UNCLEAR_AR, 422);

  const isFoodRaw = parsed.isFood ?? parsed.is_food ?? parsed.hasFood ?? parsed.has_food ?? parsed.food;
  const rawItems = Array.isArray(parsed.items)
    ? parsed.items
    : Array.isArray(parsed.foods)
      ? parsed.foods
      : Array.isArray(parsed.components)
        ? parsed.components
        : Array.isArray(parsed.dishes)
          ? parsed.dishes
          : [];

  const items = [];
  for (const entry of rawItems) {
    if (typeof entry === "string" && entry.trim()) {
      items.push({ name: entry.trim(), amount: "", unsure: false });
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const name = firstString(entry, NAME_KEYS);
    if (!name) continue;
    const amount = firstString(entry, AMOUNT_KEYS);
    const grams = entry.grams ?? entry.g ?? entry.weightGrams ?? entry.weight_g;
    const unsure = entry.unsure === true || entry.uncertain === true || entry.confident === false || entry.confidence === "low";
    items.push({
      name,
      amount,
      grams: typeof grams === "number" && Number.isFinite(grams) && grams > 0 ? Math.round(grams) : null,
      unsure,
    });
  }

  if (isFoodRaw === false) {
    return { isFood: false, items: [], mealText: "" };
  }

  const mealText = items
    .map((item) => {
      const amount = item.grams ? `${item.grams} جرام` : item.amount;
      // لو الكمية من الموديل فيها وحدات/كلام زي «طبق عادي» بنسيبه للمحلل يفهمه.
      return amount ? `${item.name} ${amount}` : item.name;
    })
    .join(" و");

  return { isFood: isFoodRaw !== false && items.length > 0, items, mealText };
}

/* ---------- النتيجة النهائية ---------- */

/**
 * يحلل الصورة ويرجّع نتيجة بنفس شكل /api/meal-macros.
 * env.AI هو binding الـ Workers AI. الصورة مش بتتخزن.
 */
export async function analyzeMealPhoto({ ai, body }) {
  if (!ai || typeof ai.run !== "function") {
    throw new MealPhotoError(PHOTO_UNAVAILABLE_AR, 503);
  }
  const image = decodeImageInput(body);

  let modelText;
  try {
    modelText = await runVisionModel(ai, buildVisionPrompt(), image);
  } catch (err) {
    if (err instanceof MealPhotoError) throw err;
    throw new MealPhotoError(PHOTO_UNAVAILABLE_AR, 503);
  }

  const vision = parseMealPhotoModelText(modelText);
  if (!vision.isFood || !vision.items.length) {
    throw new MealPhotoError(PHOTO_UNCLEAR_AR, 422);
  }

  const meal = parseMealText(vision.mealText);
  if (!meal.items.length) {
    // الموديل شاف حاجة بس مفيش أي مكوّن معروف في أصنافنا.
    throw new MealPhotoError(PHOTO_UNCLEAR_AR, 422);
  }

  const assumptions = meal.assumptions.slice();
  const unsureNames = vision.items.filter((it) => it.unsure).map((it) => it.name);
  if (unsureNames.length) {
    assumptions.push(`الموديل مش متأكد 100% من: ${unsureNames.join("، ")}. راجع المكوّنات وعدّلها لو محتاج.`);
  }

  const totals = meal.totals ?? sumMealItems(meal.items);
  const unknown = meal.unknown.slice();
  let noteAr = PHOTO_NOTE_AR;
  if (meal.items.some((it) => it.assumed)) {
    noteAr += " المكوّنات اللي عليها «تقدير» محسوبة بحصة عادية، تقدر تظبط الكمية بالجرام لو عايز أدق.";
  }
  if (meal.items.some((it) => it.cooking === "fried")) {
    noteAr += " الأكل المقلي محسوب بزيادة زيت تقديرية.";
  }
  if (unknown.length) {
    noteAr += " فيه مكوّنات مش عارفين نقدّرها، راجعها فوق.";
  }

  return {
    source: "photo",
    text: vision.items.map((it) => it.name).join("، "),
    items: meal.items,
    unknown,
    assumptions,
    totals,
    noteAr,
    disclaimerAr: MEAL_DISCLAIMER,
  };
}
