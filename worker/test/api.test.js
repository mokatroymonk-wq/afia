import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ADMIN_ACCESS } from "../src/config.js";

const base = {
  sex: "male",
  age: 30,
  heightCm: 175,
  weightKg: 85,
  activity: "light",
  goal: "fatLoss",
  daysPerWeek: 3,
  place: "gym",
  preferences: { dislikes: ["سمك"], mealsPerDay: 3, fasting: "none" },
};

const assets = {
  fetch: async (request) => new Response(`asset:${new URL(request.url).pathname}`, { status: 200, headers: { "content-type": "text/plain" } }),
};

const call = (path, init = {}, env = { ASSETS: assets }) => {
  const request = new Request(`https://afia.test${path}`, init);
  return worker.fetch(request, env, {});
};

const postPlan = (body, headers = {}, env) =>
  call("/api/plan", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }, env);

test("GET /api/health", async () => {
  const res = await call("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.deepEqual(body, { ok: true, name: "afia", version: "0.4.0" });
});

test("GET /api/features بيرجع المجاني والبريميوم بدون كود الإدارة", async () => {
  const res = await call("/api/features");
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.equal(text.includes(ADMIN_ACCESS.defaultCode), false);
  const body = JSON.parse(text);
  assert.equal(body.ok, true);
  assert.equal(body.free.features.length, 4);
  assert.ok(body.premium.features.some((f) => f.key === "meal_plan_7d"));
});

test("POST /api/plan بيانات صحيحة: 200 + خطة مجانية مقفولة البريميوم", async () => {
  const res = await postPlan(base);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.access.tier, "free");
  assert.equal(body.summary.targetCalories, 1924);
  assert.equal(body.free.day1Meals.meals.length, 3);
  assert.equal(body.free.workout.days.length, 3);
  assert.equal(body.premium.locked, true);
  assert.equal(body.premium.mealPlan, undefined);
  assert.equal(body.premium.preview.mealPlanDays.length, 7);
  assert.ok(body.meta.medicalNotice.includes("دكتور"));
});

test("POST /api/plan مع هيدر كود الإدارة: البريميوم مفتوح كامل", async () => {
  const res = await postPlan(base, { "x-afia-unlock": ADMIN_ACCESS.defaultCode });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.access.tier, "premium");
  assert.equal(body.access.isAdmin, true);
  assert.equal(body.premium.locked, false);
  assert.equal(body.premium.mealPlan.days.length, 7);
  assert.ok(body.premium.shoppingList.totalItems > 10);
  assert.equal(body.premium.workoutProgram.weeks.length, 4);
});

test("POST /api/plan بكود غلط: يفضل مجاني", async () => {
  const res = await postPlan(base, { "x-afia-unlock": "WRONG" });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.access.tier, "free");
  assert.equal(body.premium.locked, true);
});

test("POST /api/plan يقبل adminCode في الجسم كمان", async () => {
  const res = await postPlan({ ...base, adminCode: ADMIN_ACCESS.defaultCode });
  const body = await res.json();
  assert.equal(body.access.tier, "premium");
  assert.equal(body.profile.adminCode, undefined);
});

test("ADMIN_CODE من البيئة يتفعل صح", async () => {
  const env = { ASSETS: assets, ADMIN_CODE: "ENV-SECRET" };
  const ok = await (await postPlan(base, { "x-afia-unlock": "ENV-SECRET" }, env)).json();
  assert.equal(ok.access.tier, "premium");
  const old = await (await postPlan(base, { "x-afia-unlock": ADMIN_ACCESS.defaultCode }, env)).json();
  assert.equal(old.access.tier, "free");
});

test("POST /api/plan بيانات ناقصة أو غلط: 400 برسائل عربي", async () => {
  const res = await postPlan({ sex: "male", age: 10 });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.ok(Array.isArray(body.errors));
  assert.ok(body.errors.length >= 5);
  assert.ok(body.error.includes("السن"));
});

test("POST /api/plan جسم مش JSON: 400", async () => {
  const res = await call("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.ok(body.error.length > 5);
});

test("POST /api/plan جسم مصفوفة: 400", async () => {
  const res = await call("/api/plan", { method: "POST", body: "[1,2,3]" });
  assert.equal(res.status, 400);
});

test("POST /api/admin/unlock: كود صح/غلط", async () => {
  const ok = await call("/api/admin/unlock", { method: "POST", body: JSON.stringify({ code: ADMIN_ACCESS.defaultCode }) });
  assert.equal(ok.status, 200);
  const okBody = await ok.json();
  assert.equal(okBody.ok, true);
  assert.equal(okBody.tier, "premium");
  assert.equal(okBody.labelAr, "عافية بلس");

  const bad = await call("/api/admin/unlock", { method: "POST", body: JSON.stringify({ code: "NOPE" }) });
  assert.equal(bad.status, 401);
  const badBody = await bad.json();
  assert.equal(badBody.ok, false);
  assert.ok(badBody.error.includes("الكود مش صح"));

  const empty = await call("/api/admin/unlock", { method: "POST", body: "{}" });
  assert.equal(empty.status, 401);
});

test("OPTIONS للـ API يرجّع CORS", async () => {
  const res = await call("/api/plan", { method: "OPTIONS" });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("access-control-allow-methods"), /POST/);
  assert.match(res.headers.get("access-control-allow-headers"), /x-afia-unlock/);
});

test("طرق غير مدعومة: 405", async () => {
  assert.equal((await call("/api/plan")).status, 405);
  assert.equal((await call("/api/health", { method: "POST", body: "{}" })).status, 405);
  assert.equal((await call("/api/features", { method: "POST" })).status, 405);
  assert.equal((await call("/api/admin/unlock")).status, 405);
});

test("مسار API مش موجود: 404 JSON", async () => {
  const res = await call("/api/unknown");
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.ok, false);
});

test("المسارات التانية بتتقدم من الـ assets", async () => {
  const res = await call("/");
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "asset:/");
  const css = await call("/styles.css");
  assert.equal(await css.text(), "asset:/styles.css");
});

test("من غير assets: 404 نصي", async () => {
  const res = await call("/", {}, {});
  assert.equal(res.status, 404);
});

test("POST /api/meal-macros: جملة عربية ترجع المكوّنات والمجموع ومجانية", async () => {
  const res = await call("/api/meal-macros", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "2 بيضة وكوب رز وصدر فراخ 200 جرام" }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.free, true);
  assert.equal(body.items.length, 3);
  assert.equal(body.unknown.length, 0);
  assert.deepEqual(body.items.map((it) => it.foodId), ["egg", "rice", "chicken_breast"]);
  assert.deepEqual(body.items.map((it) => it.grams), [100, 160, 200]);
  assert.equal(body.daily, null);
  assert.equal(body.disclaimerAr, "ده تقدير — مش بديل عن دكتور تغذية.");
  for (const key of ["kcal", "proteinG", "carbsG", "fatG", "fiberG"]) {
    assert.ok(Number.isFinite(body.totals[key]));
  }
  assert.equal(body.totals.kcal, body.items.reduce((s, it) => s + it.kcal, 0));
});

test("POST /api/meal-macros مع بيانات المستخدم: نسبة من احتياج اليوم", async () => {
  const res = await call("/api/meal-macros", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...base, text: "2 بيضة وكوب رز" }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.daily.targetCalories, 1924);
  assert.equal(body.daily.kcalPct, Math.round((body.totals.kcal / 1924) * 100));
  assert.ok(body.daily.proteinPct > 0);
  assert.ok(body.daily.carbsPct > 0);
  assert.ok(body.daily.fatPct > 0);
});

test("POST /api/meal-macros: مكوّن مجهول بيرجع في unknown والنص الفاضي 400", async () => {
  const res = await call("/api/meal-macros", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "2 بيضة وكوب سحلب" }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.items.length, 1);
  assert.equal(body.unknown.length, 1);
  assert.ok(body.unknown[0].messageAr.includes("مش عارف أقدّر"));
  assert.ok(body.noteAr.includes("من غير"));

  const empty = await call("/api/meal-macros", { method: "POST", body: JSON.stringify({ text: "  " }) });
  assert.equal(empty.status, 400);
  const emptyBody = await empty.json();
  assert.equal(emptyBody.ok, false);
  assert.ok(emptyBody.error.length > 3);

  const get = await call("/api/meal-macros");
  assert.equal(get.status, 405);
});
