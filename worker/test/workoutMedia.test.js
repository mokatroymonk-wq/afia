import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import worker from "../src/index.js";
import {
  EXERCISES,
  EXERCISE_MEDIA_NOTE_AR,
  EXERCISE_VIDEO_AVAILABLE,
  buildWorkoutWeek,
  exerciseMedia,
} from "../src/workouts.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WEB = join(ROOT, "web");
const ANDROID_RES = join(ROOT, "android", "app", "src", "main", "res", "drawable-nodpi");

test("كل التمارين الـ26 ليها صورتين أو 3 صور موجودة في web/workouts", () => {
  const ids = Object.keys(EXERCISES);
  assert.equal(ids.length, 26);
  const paths = new Set();
  for (const id of ids) {
    const media = exerciseMedia(id);
    assert.equal(media.image, `workouts/${id}-2.jpg`, `${id}: صورة الغلاف`);
    assert.ok(media.frames.length === 2 || media.frames.length === 3, `${id}: لازم صورتين أو 3`);
    media.frames.forEach((frame, i) => {
      assert.equal(frame.src, `workouts/${id}-${i + 1}.jpg`, `${id}: مسار الصورة ${i + 1}`);
      assert.ok(frame.labelAr && frame.labelAr.length > 0, `${id}: وصف الصورة ${i + 1}`);
      assert.ok(!paths.has(frame.src), `${id}: مسار مكرر ${frame.src}`);
      paths.add(frame.src);
      const file = join(WEB, frame.src);
      assert.ok(existsSync(file), `${id}: الصورة مش موجودة في ${frame.src}`);
      assert.ok(statSync(file).size > 5000, `${id}: الصورة فاضية ${frame.src}`);
    });
    assert.ok(media.frames.some((f) => f.src === media.image), `${id}: الغلاف لازم يكون من الصور`);
  }
});

test("نفس صور التمارين متدمجة في موارد أندرويد بأسماء exercise_<id>_<n>.jpg", () => {
  for (const id of Object.keys(EXERCISES)) {
    const { frames } = exerciseMedia(id);
    frames.forEach((frame, i) => {
      const n = i + 1;
      const file = join(ANDROID_RES, `exercise_${id}_${n}.jpg`);
      assert.ok(existsSync(file), `ناقص دراوبل أندرويد: exercise_${id}_${n}.jpg (${frame.src})`);
      assert.ok(statSync(file).size > 5000, `دراوبل أندرويد فاضي: exercise_${id}_${n}.jpg`);
    });
    assert.ok(!existsSync(join(ANDROID_RES, `exercise_${id}_4.jpg`)), `${id}: مفيش صورة رابعة`);
  }
});

test("خطة التمرين الأسبوعية بترجع صورة الغلاف وصور الخطوات لكل تمرين", () => {
  for (const place of ["home", "gym"]) {
    const week = buildWorkoutWeek({ activity: "moderate", goal: "muscleGain", daysPerWeek: 4, place });
    for (const day of week.days) {
      for (const ex of day.exercises) {
        assert.equal(ex.image, `workouts/${ex.id}-2.jpg`);
        assert.ok(ex.frames.length === 2 || ex.frames.length === 3);
        assert.equal(ex.frames[0].src, `workouts/${ex.id}-1.jpg`);
        assert.equal(ex.frames.at(-1).src, `workouts/${ex.id}-${ex.frames.length}.jpg`);
      }
    }
  }
  const week = buildWorkoutWeek({ activity: "moderate", goal: "muscleGain", daysPerWeek: 3, place: "home" });
  const plank = week.days.flatMap((d) => d.exercises).find((e) => e.id === "plank");
  assert.ok(plank, "تمارين البيت لازم تشمل البلانك");
  assert.deepEqual(plank.frames.map((f) => f.labelAr), ["الاستناد على اليدين", "بلانك على الساعدين وشد البطن"]);
  const squat = week.days.flatMap((d) => d.exercises).find((e) => e.id === "goblet_squat");
  assert.equal(squat.frames.length, 3);
  assert.equal(squat.frames[2].labelAr, "نهاية الحركة");
});

test("GET /api/exercises بيرجع كل التمارين وصورها وإن الفيديو مش متاح", async () => {
  const res = await worker.fetch(new Request("https://afia.test/api/exercises"), {}, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.videoAvailable, false);
  assert.equal(EXERCISE_VIDEO_AVAILABLE, false);
  assert.equal(body.noteAr, EXERCISE_MEDIA_NOTE_AR);
  assert.match(body.noteAr, /مش متاح/);
  assert.equal(body.exercises.length, 26);
  const pushup = body.exercises.find((e) => e.id === "pushup");
  assert.equal(pushup.image, "workouts/pushup-2.jpg");
  assert.deepEqual(pushup.frames.map((f) => f.src), [
    "workouts/pushup-1.jpg",
    "workouts/pushup-2.jpg",
    "workouts/pushup-3.jpg",
  ]);
  assert.ok(body.exercises.every((e) => e.nameAr && e.howToAr));
});
