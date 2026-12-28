// تحديث أسعار عافية من المصادر الأونلاين (سوق العبور + سوبر ماركت القاهرة).
// بيتشغّل من GitHub Actions مرتين في اليوم، وبيحفظ النتيجة في worker/src/livePrices.json.
// لو مصدر وقع: بنحتفظ بآخر أسعار شغالة ومش بنكتب أصفار ولا ملف فاضي.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ANGRY_PAGES,
  LIVE_SOURCES,
  buildLivePricesData,
} from "../src/priceSources.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(HERE, "../src/livePrices.json");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function fetchText(url, attempts = 3) {
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, "accept-language": "ar,en;q=0.9", accept: "text/html" },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 500) throw new Error("صفحة فاضية");
      return text;
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
    }
  }
  console.warn(`تعذر تحميل ${url}: ${lastErr?.message ?? lastErr}`);
  return null;
}

async function main() {
  let previous = null;
  try {
    previous = JSON.parse(await readFile(OUT_FILE, "utf8"));
  } catch {
    previous = null;
  }

  const [obour, ...cairoPages] = await Promise.all([
    fetchText(LIVE_SOURCES.obour.url),
    ...ANGRY_PAGES.map((url) => fetchText(url)),
  ]);
  const cairoOk = cairoPages.filter(Boolean).length;

  const data = buildLivePricesData({
    pages: { obour, cairo: cairoPages },
    previous,
    now: new Date(),
  });

  const remoteIds = ["obour", "cairo"];
  const okCount = remoteIds.filter((id) => data.sources[id]?.ok).length;
  const itemCount = Object.keys(data.items).length;
  console.log(`مصادر شغالة: ${okCount}/2 · صفحات القاهرة: ${cairoOk}/${ANGRY_PAGES.length} · أصناف بأسعار حية: ${itemCount}`);

  if (!okCount) {
    console.warn("كل المصادر وقعت. هنحتفظ بآخر أسعار شغالة زي ما هي.");
    return;
  }
  if (!itemCount) {
    console.warn("مفيش أي صنف اتقرأ صح. مش هنكتب ملف فاضي.");
    return;
  }

  const nextJson = `${JSON.stringify(data, null, 2)}\n`;
  const prevJson = previous ? `${JSON.stringify(previous, null, 2)}\n` : "";
  if (nextJson === prevJson) {
    console.log("الأسعار زي ما هي، مفيش تغيير.");
    return;
  }
  await writeFile(OUT_FILE, nextJson, "utf8");
  console.log(`اتحفظت الأسعار في ${path.relative(process.cwd(), OUT_FILE)}`);
}

main().catch((err) => {
  // فشل هادي: منغير ما نكسر الـ workflow ومنغير ما نضيّع آخر أسعار شغالة.
  console.warn(`تحديث الأسعار ماكملش: ${err?.message ?? err}`);
  process.exitCode = 0;
});
