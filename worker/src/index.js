// Cloudflare Worker: API عافية + تقديم الموقع الثابت من مجلد web/.

import { buildPlan, buildFeaturesPayload, verifyAdminCode, resolveAccess } from "./plan.js";
import { ValidationError } from "./nutrition.js";
import { ENTITLEMENTS } from "./config.js";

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
      return json({ ok: true, name: "afia", version: "0.1.0" });
    }

    if (path === "/api/features") {
      if (request.method !== "GET") return json({ ok: false, error: "الطريقة دي مش مدعومة." }, 405);
      return json({ ok: true, ...buildFeaturesPayload() });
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
