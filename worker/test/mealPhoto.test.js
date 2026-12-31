import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import {
  analyzeMealPhoto,
  parseMealPhotoModelText,
  extractJsonObject,
  extractModelText,
  decodeImageInput,
  MealPhotoError,
  PHOTO_NOTE_AR,
  PHOTO_UNCLEAR_AR,
  PHOTO_UNAVAILABLE_AR,
  MAX_IMAGE_BYTES,
} from "../src/mealPhoto.js";

// 1x1 PNG صغير صالح
const PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const JPEG_B64 = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";

const assets = { fetch: async () => new Response("asset", { status: 200 }) };

const callPhoto = (body, env) =>
  worker.fetch(
    new Request("https://afia.test/api/meal-photo", {
      method: "POST",
      headers: { "content-type": "application/json", "x-afia-unlock": "" },
      body: JSON.stringify(body),
    }),
    { ASSETS: assets, ...env },
    {}
  );

const mockAI = (reply, onCall) => ({
  run: async (model, inputs) => {
    if (onCall) onCall(model, inputs);
    if (reply instanceof Error) throw reply;
    return typeof reply === "function" ? reply(model, inputs) : reply;
  },
});

/* ---------- وحدة: قراءة رد الموديل ---------- */

test("parseMealPhotoModelText: JSON نضيف فيه مكوّنات بالكمية بالكلام والجرام", () => {
  const text = JSON.stringify({
    isFood: true,
    items: [
      { name: "أرز", amount: "طبق عادي", unsure: false },
      { name: "صدور فراخ مشوية", amount: "قطعة", unsure: false },
      { name: "سلطة", grams: 80, unsure: true },
    ],
  });
  const out = parseMealPhotoModelText(text);
  assert.equal(out.isFood, true);
  assert.equal(out.items.length, 3);
  assert.equal(out.mealText, "أرز طبق عادي وصدور فراخ مشوية قطعة وسلطة 80 جرام");
});

test("parseMealPhotoModelText: JSON جوه ```json مع كلام عربي حواليه", () => {
  const text = 'أكيد، دي المكوّنات:\n```json\n{"isFood": true, "items": [{"name": "بيض مقلي", "amount": "طبق"}]}\n```\nأتمنى يعجبك';
  const out = parseMealPhotoModelText(text);
  assert.equal(out.items.length, 1);
  assert.equal(out.items[0].name, "بيض مقلي");
  assert.equal(out.mealText, "بيض مقلي طبق");
});

test("parseMealPhotoModelText: items كسلاسل نصية + صيغة is_food/nameAr", () => {
  const out = parseMealPhotoModelText('{"is_food": true, "items": ["فول", {"nameAr": "عيش بلدي", "amountAr": "نص رغيف"}]}');
  assert.equal(out.items.length, 2);
  assert.equal(out.mealText, "فول وعيش بلدي نص رغيف");
});

test("parseMealPhotoModelText: مفيش أكل أو رد فاسد يرمي خطأ الصورة مش واضحة", () => {
  const notFood = parseMealPhotoModelText('{"isFood": false, "items": []}');
  assert.equal(notFood.isFood, false);
  assert.equal(notFood.items.length, 0);
  assert.throws(() => parseMealPhotoModelText("مش عارف أشوف حاجة في الصورة"), (e) => e instanceof MealPhotoError && e.status === 422);
  assert.throws(() => parseMealPhotoModelText(""), (e) => e instanceof MealPhotoError);
  assert.equal(extractJsonObject("كلام {مش JSON} كلام"), null);
  assert.equal(extractJsonObject("مفيش أقواس خالص"), null);
});

test("extractModelText بيتعامل مع أشكال ردود Workers AI", () => {
  assert.equal(extractModelText({ response: '{"isFood":true}' }), '{"isFood":true}');
  assert.equal(extractModelText({ choices: [{ message: { content: "abc" } }] }), "abc");
  assert.equal(extractModelText({ result: { response: "xyz" } }), "xyz");
  assert.equal(extractModelText({ choices: [{ message: { content: [{ type: "text", text: "part" }] } }] }), "part");
  assert.equal(extractModelText("raw"), "raw");
});

test("decodeImageInput: يقبل PNG وJPEG وdata URL ويرفض الفاضي والغلط", () => {
  const png = decodeImageInput({ image: `data:image/png;base64,${PNG_B64}` });
  assert.equal(png.mime, "image/png");
  const jpg = decodeImageInput({ image: JPEG_B64 });
  assert.equal(jpg.mime, "image/jpeg");
  assert.throws(() => decodeImageInput({}), (e) => e instanceof MealPhotoError && e.status === 400);
  assert.throws(() => decodeImageInput({ image: "!!notbase64!!" }), (e) => e.status === 400);
  assert.throws(() => decodeImageInput({ image: Buffer.from("hello world not an image").toString("base64") }), (e) => e.status === 400);
  const huge = Buffer.alloc(MAX_IMAGE_BYTES + 10, 0).toString("base64");
  assert.throws(() => decodeImageInput({ image: huge }), (e) => e.status === 413);
});

/* ---------- وحدة: تحويل رد الموديل لبنود ---------- */

test("analyzeMealPhoto: بيمرّر المكوّنات على parser ويجمع السعرات والماكروز", async () => {
  const ai = mockAI({
    response: JSON.stringify({
      isFood: true,
      items: [
        { name: "أرز", amount: "طبق عادي", unsure: false },
        { name: "صدور فراخ", amount: "قطعة", unsure: false },
        { name: "سلطة", amount: "طبق صغير", unsure: false },
      ],
    }),
  });
  const r = await analyzeMealPhoto({ ai, body: { image: PNG_B64 } });
  assert.equal(r.source, "photo");
  assert.equal(r.items.length, 3);
  assert.deepEqual(r.items.map((it) => it.foodId), ["rice", "chicken_breast", "salad"]);
  assert.equal(r.items[0].grams, 150);
  assert.equal(r.items[1].grams, 150);
  assert.equal(r.totals.kcal, r.items.reduce((s, it) => s + it.kcal, 0));
  assert.match(r.noteAr, /تقدير بالعين من الصورة/);
  assert.ok(r.noteAr.startsWith(PHOTO_NOTE_AR));
  assert.equal(r.disclaimerAr, "ده تقدير — مش بديل عن دكتور تغذية.");
});

test("analyzeMealPhoto: «نص طبق رز» و«نص رغيف» و«بيض مقلي» من الموديل", async () => {
  const ai = mockAI({
    response: JSON.stringify({
      isFood: true,
      items: [
        { name: "أرز", amount: "نص طبق" },
        { name: "عيش بلدي", amount: "نص رغيف" },
        { name: "بيض مقلي", amount: "طبق" },
      ],
    }),
  });
  const r = await analyzeMealPhoto({ ai, body: { image: PNG_B64 } });
  const byId = Object.fromEntries(r.items.map((it) => [it.foodId, it]));
  assert.equal(byId.rice.grams, 75);
  assert.equal(byId.rice.assumed, true);
  assert.equal(byId.bread_baladi.grams, 40);
  assert.equal(byId.egg.cooking, "fried");
  assert.ok(byId.egg.kcal > 155);
  assert.ok(r.assumptions.some((line) => /زيت/.test(line)));
});

test("analyzeMealPhoto: الموديل مش متأكد من مكوّن → ملاحظة في assumptions من غير كلام الموديل", async () => {
  const ai = mockAI({
    response: '{"isFood": true, "items": [{"name": "جبنة قريش", "amount": "قطعة", "unsure": true}, {"name": "طماطم", "amount": "حبة"}]}',
  });
  const r = await analyzeMealPhoto({ ai, body: { image: PNG_B64 } });
  assert.ok(r.assumptions.some((line) => /مش متأكد/.test(line) && /جبنة قريش/.test(line)));
  for (const line of [...r.assumptions, r.noteAr]) {
    assert.equal(line.includes("isFood"), false);
  }
});

test("analyzeMealPhoto: لو الموديل قال مفيش أكل → خطأ 422 برسالة واضحة", async () => {
  const ai = mockAI({ response: '{"isFood": false, "items": []}' });
  await assert.rejects(
    analyzeMealPhoto({ ai, body: { image: PNG_B64 } }),
    (e) => e instanceof MealPhotoError && e.status === 422 && e.messageAr === PHOTO_UNCLEAR_AR
  );
});

test("analyzeMealPhoto: لو موديل مش موجود، بيلفّ على الموديل التاني", async () => {
  const calls = [];
  const ai = mockAI((model) => {
    calls.push(model);
    if (calls.length === 1) throw new Error("No such model: @cf/meta/llama-3.2-11b-vision-instruct");
    return { response: '{"isFood": true, "items": [{"name": "فول", "amount": "طبق"}]}' };
  });
  const r = await analyzeMealPhoto({ ai, body: { image: JPEG_B64 } });
  assert.equal(r.items[0].foodId, "foul");
  assert.equal(calls.length, 2);
});

test("analyzeMealPhoto: لو الموديل القديم رفض شكل image_url، بيجرّب prompt+image", async () => {
  const calls = [];
  const ai = mockAI((model, inputs) => {
    calls.push(inputs);
    if (calls.length === 1) throw new Error("invalid image_url content format");
    return { response: '{"isFood": true, "items": [{"name": "موز", "amount": "موزة"}]}' };
  });
  const r = await analyzeMealPhoto({ ai, body: { image: PNG_B64 } });
  assert.equal(r.items[0].foodId, "banana");
  assert.equal(Array.isArray(calls[1].image), true);
});

test("analyzeMealPhoto: لو مفيش AI binding أو الموديل فشل → 503 برسالة واضحة", async () => {
  await assert.rejects(
    analyzeMealPhoto({ ai: undefined, body: { image: PNG_B64 } }),
    (e) => e instanceof MealPhotoError && e.status === 503 && e.messageAr === PHOTO_UNAVAILABLE_AR
  );
  const ai = mockAI(new Error("quota exceeded"));
  await assert.rejects(
    analyzeMealPhoto({ ai, body: { image: PNG_B64 } }),
    (e) => e instanceof MealPhotoError && e.status === 503 && e.messageAr === PHOTO_UNAVAILABLE_AR
  );
});

/* ---------- الـendpoint ---------- */

test("POST /api/meal-photo: صورة صحيحة → 200 بنفس شكل /api/meal-macros", async () => {
  const ai = mockAI(
    () => ({ response: '{"isFood": true, "items": [{"name": "فول", "amount": "طبق عادي"}, {"name": "عيش بلدي", "amount": "رغيف"}]}' })
  );
  const res = await callPhoto({ image: `data:image/png;base64,${PNG_B64}` }, { AI: ai });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.source, "photo");
  assert.equal(body.free, true);
  assert.equal(body.items.length, 2);
  assert.equal(body.items[0].foodId, "foul");
  assert.equal(body.items[1].foodId, "bread_baladi");
  assert.deepEqual(body.totals, {
    kcal: body.items.reduce((s, it) => s + it.kcal, 0),
    proteinG: Math.round(body.items.reduce((s, it) => s + it.proteinG, 0) * 10) / 10,
    carbsG: Math.round(body.items.reduce((s, it) => s + it.carbsG, 0) * 10) / 10,
    fatG: Math.round(body.items.reduce((s, it) => s + it.fatG, 0) * 10) / 10,
    fiberG: Math.round(body.items.reduce((s, it) => s + it.fiberG, 0) * 10) / 10,
  });
  assert.equal(Array.isArray(body.unknown), true);
  assert.equal(Array.isArray(body.assumptions), true);
  assert.ok(body.noteAr.startsWith(PHOTO_NOTE_AR));
  assert.equal(body.disclaimerAr, "ده تقدير — مش بديل عن دكتور تغذية.");
  assert.equal(body.daily, null);
});

test("POST /api/meal-photo: مكوّن غريب من الموديل يظهر في unknown مش في items", async () => {
  const ai = mockAI({
    response: JSON.stringify({
      isFood: true,
      items: [
        { name: "أرز", amount: "طبق" },
        { name: "سحلب", amount: "كوباية" },
      ],
    }),
  });
  const res = await callPhoto({ image: PNG_B64 }, { AI: ai });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].foodId, "rice");
  assert.equal(body.unknown.length, 1);
  assert.match(body.unknown[0].messageAr, /مش عارف/);
  assert.match(body.noteAr, /فيه مكوّنات مش عارفين/);
});

test("POST /api/meal-photo: رد الموديل الفاسد أو «مفيش أكل» → 422 برسالة الصورة مش واضحة", async () => {
  for (const reply of ["{not json at all", '{"isFood": false, "items": []}', '{"isFood": true, "items": []}']) {
    const res = await callPhoto({ image: PNG_B64 }, { AI: mockAI({ response: reply }) });
    assert.equal(res.status, 422, reply);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.error, PHOTO_UNCLEAR_AR);
    // كلام الموديل الخام مش بيظهر للمستخدم
    assert.equal(JSON.stringify(body).includes(reply), false);
  }
});

test("POST /api/meal-photo: لو الموديل شاف أكل مش في الأصناف → 422 مش واضحة", async () => {
  const ai = mockAI({ response: '{"isFood": true, "items": [{"name": "سوشي", "amount": "طبق"}]}' });
  const res = await callPhoto({ image: PNG_B64 }, { AI: ai });
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error, PHOTO_UNCLEAR_AR);
});

test("POST /api/meal-photo: صورة ناقصة/فاسدة/كبيرة/نوع مش مدعوم → 400 أو 413 من غير ما ينادي الموديل", async () => {
  let aiCalls = 0;
  const ai = mockAI({ response: "{}" }, () => { aiCalls++; });
  for (const [body, status] of [
    [{}, 400],
    [{ image: "" }, 400],
    [{ image: "not-base64!!" }, 400],
    [{ image: Buffer.from("GIF89a not supported").toString("base64") }, 400],
    [{ image: Buffer.alloc(MAX_IMAGE_BYTES + 100, 1).toString("base64") }, 413],
  ]) {
    const res = await callPhoto(body, { AI: ai });
    assert.equal(res.status, status, JSON.stringify(body).slice(0, 60));
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.ok(data.error.length > 0);
  }
  assert.equal(aiCalls, 0);
});

test("POST /api/meal-photo: مفيش AI binding → 503؛ طريقة غلط → 405", async () => {
  const res = await callPhoto({ image: PNG_B64 }, {});
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, PHOTO_UNAVAILABLE_AR);

  const wrong = await worker.fetch(new Request("https://afia.test/api/meal-photo", { method: "GET" }), { ASSETS: assets }, {});
  assert.equal(wrong.status, 405);
});

test("POST /api/meal-photo: الحقول الاختيارية بتاعة /api/plan بترجع daily", async () => {
  const ai = mockAI({ response: '{"isFood": true, "items": [{"name": "أرز", "amount": "طبق"}]}' });
  const res = await callPhoto(
    { image: PNG_B64, sex: "male", age: 30, heightCm: 175, weightKg: 85, activity: "light", goal: "fatLoss", daysPerWeek: 3, place: "gym" },
    { AI: ai }
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.daily.targetCalories, 1924);
  assert.ok(body.daily.kcalPct > 0);
});

test("POST /api/meal-photo: الطلب اللي بيتبعت للموديل فيه الصورة data URL وprompt عربي", async () => {
  let seen = null;
  const ai = mockAI({ response: '{"isFood": true, "items": [{"name": "تمر", "amount": "3 حبات"}]}' }, (model, inputs) => { seen = { model, inputs }; });
  await callPhoto({ image: JPEG_B64 }, { AI: ai });
  assert.ok(seen.model.startsWith("@cf/"));
  const parts = seen.inputs.messages[0].content;
  assert.match(parts[0].text, /أكل مصري/);
  assert.match(parts[0].text, /JSON/);
  assert.equal(parts[1].image_url.url.startsWith("data:image/jpeg;base64,"), true);
});

test("POST /api/meal-photo: اتحقن unlock header من غير مشكلة (CORS)", async () => {
  const res = await worker.fetch(
    new Request("https://afia.test/api/meal-photo", {
      method: "OPTIONS",
      headers: { origin: "https://example.com", "access-control-request-headers": "x-afia-unlock,content-type" },
    }),
    { ASSETS: assets },
    {}
  );
  assert.equal(res.status, 204);
  assert.match(res.headers.get("access-control-allow-headers"), /x-afia-unlock/);
});
