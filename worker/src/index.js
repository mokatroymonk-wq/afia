// Cloudflare Worker: API عافية + تقديم الموقع الثابت من مجلد web/.

import { buildPlan, buildFeaturesPayload, verifyAdminCode, resolveAccess } from "./plan.js";
import { ValidationError, normalizeProfile, calcEnergy, calcMacros } from "./nutrition.js";
import { ENTITLEMENTS } from "./config.js";
import { parseMealText, MEAL_DISCLAIMER } from "./mealParser.js";
import { analyzeMealPhoto, MealPhotoError } from "./mealPhoto.js";
import { buildFoodsGuide, PORTION_NOTE_AR } from "./foods.js";
import { buildExercisesGuide, EXERCISE_MEDIA_NOTE_AR, EXERCISE_VIDEO_AVAILABLE } from "./workouts.js";

const round1 = (n) => Math.round(n * 10) / 10;
const PROFILE_KEYS = ["sex", "age", "heightCm", "weightKg", "activity", "goal", "daysPerWeek", "place", "preferences"];

// نسبة الأكلة من احتياج اليوم لو المستخدم بعت بياناته (نفس مدخلات /api/plan).
function buildDailyInfo(totals, input) {
  if (!PROFILE_KEYS.some((key) => input[key] !== undefined)) {
    return { daily: null, dailyErrorAr: null };
  }
  try {
    const profile = normalizeProfile(input);
    const energy = calcEnergy(profile);
    const macros = calcMacros({
      weightKg: profile.weightKg,
      targetCalories: energy.targetCalories,
      goal: profile.goal,
      activity: profile.activity,
    });
    const pct = (value, target) => (target > 0 ? Math.round((value / target) * 100) : 0);
    return {
      daily: {
        targetCalories: energy.targetCalories,
        goalLabelAr: energy.goalLabelAr,
        kcalPct: pct(totals.kcal, energy.targetCalories),
        proteinTargetG: round1(macros.proteinG),
        carbsTargetG: round1(macros.carbsG),
        fatTargetG: round1(macros.fatG),
        proteinPct: pct(totals.proteinG, macros.proteinG),
        carbsPct: pct(totals.carbsG, macros.carbsG),
        fatPct: pct(totals.fatG, macros.fatG),
      },
      dailyErrorAr: null,
    };
  } catch (err) {
    if (err instanceof ValidationError) {
      // البيانات ناقصة أو غلط: مش بنطلّع نسبة غلط، بنقول للمستخدم إنها محتاجة تتظبط.
      return { daily: null, dailyErrorAr: err.errors.join(" ") };
    }
    throw err;
  }
}

const CORS_HEADERS = Object.freeze({
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,x-afia-unlock",
  "access-control-max-age": "86400",
});

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

async function readJson(request) {
  const text = await request.text();
  if (!text || !text.trim()) return {};
  try {
    const data = JSON.parse(text);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // بنكمل ونرمي نفس رسالة الخطأ تحت
  }
  throw new ValidationError(["البيانات اللي اتبعتت مش مظبوطة. جرّب تاني."]);
}

async function handleApi(request, env, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const path = url.pathname.replace(/\/+$/, "") || "/";

  try {
    if (path === "/api/health") {
      if (request.method !== "GET") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      return json({ ok: true, name: "afia", version: "0.4.0" });
    }

    if (path === "/api/features") {
      if (request.method !== "GET") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      return json({ ok: true, ...buildFeaturesPayload() });
    }

    if (path === "/api/foods") {
      if (request.method !== "GET") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      return json({ ok: true, noteAr: PORTION_NOTE_AR, foods: buildFoodsGuide() });
    }

    if (path === "/api/exercises") {
      if (request.method !== "GET") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      return json({
        ok: true,
        noteAr: EXERCISE_MEDIA_NOTE_AR,
        videoAvailable: EXERCISE_VIDEO_AVAILABLE,
        exercises: buildExercisesGuide(),
      });
    }

    if (path === "/api/admin/unlock") {
      if (request.method !== "POST") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      const body = await readJson(request);
      const access = resolveAccess({ adminCode: body.code, env });
      if (!verifyAdminCode(body.code, env)) {
        return json({ ok: false, error: "الكود مش صح. راجع الكود وجرب تاني." }, 401);
      }
      return json({
        ok: true,
        tier: access.tier,
        labelAr: ENTITLEMENTS.premium.nameAr,
        messageAr: "تم تفعيل عافية بلس لوضع التجربة.",
      });
    }

    if (path === "/api/plan") {
      if (request.method !== "POST") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      const body = await readJson(request);
      const adminCode = request.headers.get("x-afia-unlock") || body.adminCode || "";
      const { adminCode: _omit, ...input } = body;
      const plan = buildPlan(input, { adminCode, env });
      return json(plan);
    }

    if (path === "/api/meal-photo") {
      if (request.method !== "POST") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      const body = await readJson(request);
      let photo;
      try {
        photo = await analyzeMealPhoto({ ai: env.AI, body });
      } catch (err) {
        if (err instanceof MealPhotoError) {
          return json({ ok: false, error: err.messageAr }, err.status);
        }
        throw err;
      }
      const { daily, dailyErrorAr } = buildDailyInfo(photo.totals, body);
      return json({
        ok: true,
        source: "photo",
        text: photo.text,
        free: true,
        items: photo.items,
        unknown: photo.unknown,
        assumptions: photo.assumptions,
        totals: photo.totals,
        noteAr: photo.noteAr,
        disclaimerAr: photo.disclaimerAr,
        daily,
        dailyErrorAr,
        meta: { app: "afia", version: "0.8.0", free: true, disclaimer: photo.disclaimerAr, photoEstimate: true },
      });
    }

    if (path === "/api/meal-macros") {
      if (request.method !== "POST") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      const body = await readJson(request);
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text) throw new ValidationError(["اكتب المكونات الأول (مثال: 2 بيضة وكوب رز)."]);
      if (text.length > 600) throw new ValidationError(["النص طويل قوي. اكتب المكونات في جملة قصيرة."]);
      const meal = parseMealText(text);
      const { daily, dailyErrorAr } = buildDailyInfo(meal.totals, body);
      return json({
        ok: true,
        text,
        free: true,
        items: meal.items,
        unknown: meal.unknown,
        assumptions: meal.assumptions,
        totals: meal.totals,
        noteAr: meal.noteAr,
        disclaimerAr: MEAL_DISCLAIMER,
        daily,
        dailyErrorAr,
        meta: { app: "afia", version: "0.4.0", free: true, disclaimer: MEAL_DISCLAIMER },
      });
    }

    return json({ ok: false, error: "الصفحة المطلوبة مش موجودة." }, 404);
  } catch (err) {
    if (err instanceof ValidationError) {
      return json({ ok: false, error: err.errors.join(" "), errors: err.errors }, 400);
    }
    console.error("afia api error", err);
    return json({ ok: false, error: "حصلت مشكلة في السيرفر. جرّب تاني بعد شوية." }, 500);
  }
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env, url);
    }
    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }
    return new Response("الصفحة مش موجودة.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  },
};
