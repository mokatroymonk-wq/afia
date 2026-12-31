import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import worker from "../src/index.js";
import { FOODS, PORTION_NOTE_AR, buildFoodItem, buildFoodsGuide } from "../src/foods.js";
import { parseMealText } from "../src/mealParser.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WEB = join(ROOT, "web");

test("كل أصناف FOODS عندها مكيال بيتي وصورة 100 جرام موجودة في web/foods", () => {
  const ids = Object.keys(FOODS);
  assert.equal(ids.length, 36);
  const paths = new Set();
  for (const id of ids) {
    const food = FOODS[id];
    assert.match(food.portionAr, /^100 جم ≈ /, `${id}: مكيال البيتي لازم يبدأ بـ «100 جم ≈»`);
    assert.equal(food.portionImage, `foods/100g-${id}.jpg`, `${id}: مسار الصورة`);
    assert.ok(!paths.has(food.portionImage), `${id}: مسار صورة مكرر`);
    paths.add(food.portionImage);
    assert.ok(food.portionRefAr && food.portionRefAr.length > 0, `${id}: الحاجة المرجعية`);
    const file = join(WEB, food.portionImage);
    assert.ok(existsSync(file), `${id}: الصورة مش موجودة في ${food.portionImage}`);
    assert.ok(statSync(file).size > 5000, `${id}: الصورة فاضية`);
  }
});

test("buildFoodsGuide بيرجع كل الأصناف بالمكيال والصورة", () => {
  const guide = buildFoodsGuide();
  assert.equal(guide.length, 36);
  for (const f of guide) {
    assert.ok(f.foodId && f.nameAr);
    assert.ok(f.portionAr.startsWith("100 جم"));
    assert.ok(f.portionImage.startsWith("foods/"));
    assert.equal(typeof f.portionApprox, "boolean");
    assert.equal(typeof f.per100.kcal, "number");
  }
  const rough = guide.filter((f) => f.portionApprox).map((f) => f.foodId);
  assert.ok(rough.includes("beef_lean"), "المكيال التقديري زي اللحمة لازم يتعلّم تقريبي");
  assert.ok(rough.includes("fish_bolti"));
});

test("GET /api/foods بيرجع الدليل والتنبيه", async () => {
  const res = await worker.fetch(new Request("https://afia.test/api/foods"), {}, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.noteAr, PORTION_NOTE_AR);
  assert.match(body.noteAr, /تقريبية/);
  assert.match(body.noteAr, /100 جرام مش وزن دقيق/);
  assert.equal(body.foods.length, 36);
  const egg = body.foods.find((f) => f.foodId === "egg");
  assert.equal(egg.portionAr, "100 جم ≈ بيضتين مسلوقتين");
  assert.equal(egg.portionImage, "foods/100g-egg.jpg");
});

test("تفاصيل الوجبة وحاسبة الأكل فيها المكيال وصورة الـ100 جرام", () => {
  const item = buildFoodItem("cottage", 100);
  assert.equal(item.portionAr, "100 جم ≈ 4 ملاعق كبيرة");
  assert.equal(item.portionImage, "foods/100g-cottage.jpg");
  assert.equal(item.portionApprox, false);

  const parsed = parseMealText("100 جرام جبن قريش");
  assert.equal(parsed.items[0].foodId, "cottage");
  assert.equal(parsed.items[0].portionAr, "100 جم ≈ 4 ملاعق كبيرة");
  assert.equal(parsed.items[0].portionImage, "foods/100g-cottage.jpg");
});
