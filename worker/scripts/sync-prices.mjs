// تحديث أسعار عافية من المصادر الأونلاين (سوق العبور + كارفور مصر أونلاين + سوبر ماركت القاهرة).
// بيتشغّل من GitHub Actions مرتين في اليوم، وبيحفظ النتيجة في worker/src/livePrices.json.
// كارفور بيتجاب بمتصفح حقيقي (Playwright Chromium) لأن سيرفرات الموقع بترد على curl بصفحة فاضية.
// لو مصدر وقع أو كارفور فشل: بنكمّل بالمصادر التانية ونحتفظ بآخر أسعار شغالة، ومش بنكتب أصفار ولا ملف فاضي.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ANGRY_PAGES,
  LIVE_SOURCES,
  MIN_CARREFOUR_ITEMS,
  buildLivePricesData,
} from "../src/priceSources.js";
import {
  CARREFOUR_KEYWORDS,
  CARREFOUR_SEARCH_URL,
  buildCarrefourItems,
} from "../src/carrefour.js";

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

// على GitHub Actions الـheadless shell القديم (الافتراضي في Playwright 1.49) بياخد ERR_HTTP2_PROTOCOL_ERROR
// من أكاماي على كارفور. الـchannel "chromium" (الـheadless الجديد للمتصفح الكامل) بيشتغل عادي،
// فبنجربه الأول وبنرجع للافتراضي لو مش متاح.
async function launchChromium(chromium) {
  const base = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
  try {
    return await chromium.launch({ ...base, channel: "chromium" });
  } catch (err) {
    console.warn(`كارفور: متصفح channel=chromium مش متاح، هنستخدم الافتراضي: ${err?.message ?? err}`);
    return chromium.launch(base);
  }
}

// كارفور: بنفتح صفحات البحث بمتصفح Chromium ونحتفظ بالـ HTML.
// أي فشل هنا (مكتبة مش موجودة، المتصفح وقع، صفحة محجوبة) بيرجع صفحات فاضية، والسكربت بيكمل
// بأسعار كارفور القديمة وبيسجّل فشل واضح.
async function fetchCarrefourPages() {
  const pages = {};
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    console.warn("كارفور: مكتبة Playwright مش متاحة، تم تخطي كارفور.");
    return pages;
  }
  let browser = null;
  try {
    browser = await launchChromium(chromium);
    const context = await browser.newContext({
      locale: "en-EG",
      userAgent: UA,
      viewport: { width: 1366, height: 900 },
    });
    const queue = [...CARREFOUR_KEYWORDS];
    const deadline = Date.now() + 150000; // حد أقصى دقيقتين ونص لكارفور عشان التشغيل ما يطولش
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      const page = await context.newPage();
      try {
        while (queue.length && Date.now() < deadline) {
          const keyword = queue.shift();
          try {
            const url = `${CARREFOUR_SEARCH_URL}${encodeURIComponent(keyword)}`;
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
            await page.waitForFunction(() => document.body.innerText.includes("EGP"), null, { timeout: 10000 }).catch(() => {});
            await page.waitForTimeout(800);
            const html = await page.content();
            if (html.includes("productName")) {
              pages[keyword] = html;
            } else {
              pages[keyword] = null;
              console.warn(`كارفور: صفحة «${keyword}» مفيهاش منتجات.`);
            }
          } catch (err) {
            pages[keyword] = null;
            console.warn(`كارفور: تعذر تحميل «${keyword}»: ${err?.message ?? err}`);
          }
        }
      } finally {
        await page.close().catch(() => {});
      }
    });
    await Promise.all(workers);
  } catch (err) {
    console.warn(`كارفور: فشل تشغيل المتصفح، هنكمل بالمصادر التانية: ${err?.message ?? err}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  const okPages = Object.values(pages).filter(Boolean).length;
  console.log(`كارفور: صفحات ناجحة ${okPages}/${CARREFOUR_KEYWORDS.length}`);
  return pages;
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
  const carrefourPages = await fetchCarrefourPages();

  const data = buildLivePricesData({
    pages: { obour, carrefour: carrefourPages, cairo: cairoPages },
    previous,
    now: new Date(),
  });

  const remoteIds = ["obour", "carrefour", "cairo"];
  const okCount = remoteIds.filter((id) => data.sources[id]?.ok).length;
  const itemCount = Object.keys(data.items).length;
  const cfPagesOk = Object.values(carrefourPages).filter(Boolean).length;
  const cfFoodCount = Object.keys(buildCarrefourItems(carrefourPages).items).length;
  console.log(`مصادر شغالة: ${okCount}/3 · صفحات القاهرة: ${cairoOk}/${ANGRY_PAGES.length} · أصناف بأسعار حية: ${itemCount}`);

  // كارفور فشل (صفر صفحات أو أقل من الحد الأدنى): أسعار كارفور القديمة بتفضل في الملف، والتشغيل يطلع فاشل بشكل ظاهر.
  let carrefourFailure = null;
  if (!data.sources.carrefour?.ok) {
    const why = cfPagesOk === 0
      ? `مفيش أي صفحة ناجحة من ${CARREFOUR_KEYWORDS.length}`
      : `أصناف قليلة: ${cfFoodCount} أقل من الحد الأدنى ${MIN_CARREFOUR_ITEMS}`;
    carrefourFailure = `كارفور فشل (${why}) · صفحات ناجحة ${cfPagesOk}/${CARREFOUR_KEYWORDS.length} · أصناف اتقرأت ${cfFoodCount} · تم الاحتفاظ بأسعار كارفور القديمة.`;
    console.error(`::error::${carrefourFailure}`);
  }

  if (!okCount) {
    console.warn("كل المصادر وقعت. هنحتفظ بآخر أسعار شغالة زي ما هي.");
    if (carrefourFailure) process.exitCode = 1;
    return;
  }
  if (!itemCount) {
    console.warn("مفيش أي صنف اتقرأ صح. مش هنكتب ملف فاضي.");
    if (carrefourFailure) process.exitCode = 1;
    return;
  }

  const nextJson = `${JSON.stringify(data, null, 2)}\n`;
  const prevJson = previous ? `${JSON.stringify(previous, null, 2)}\n` : "";
  if (nextJson === prevJson) {
    console.log("الأسعار زي ما هي، مفيش تغيير.");
  } else {
    await writeFile(OUT_FILE, nextJson, "utf8");
    console.log(`اتحفظت الأسعار في ${path.relative(process.cwd(), OUT_FILE)}`);
  }
  if (carrefourFailure) process.exitCode = 1;
}

main().catch((err) => {
  // فشل هادي: منغير ما نكسر الـ workflow ومنغير ما نضيّع آخر أسعار شغالة.
  console.warn(`تحديث الأسعار ماكملش: ${err?.message ?? err}`);
  process.exitCode = 0;
});
