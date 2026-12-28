import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const URL = "https://www.carrefouregypt.com/mafegy/en/search?keyword=chicken%20breast";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

console.log("playwright version:", JSON.parse(readFileSync("node_modules/playwright/package.json", "utf8")).version);
try {
  const out = execSync(
    `curl -sS -o /tmp/cf.html -w "%{http_code} %{size_download}" --max-time 20 -A "${UA}" "${URL}"`,
    { encoding: "utf8" }
  );
  console.log("curl:", out);
} catch (err) {
  console.log("curl FAIL:", String(err?.message ?? err).split("\n")[0]);
}

const strategies = [
  { name: "default-headless-shell", opts: { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] } },
  {
    name: "channel-chromium",
    opts: { headless: true, channel: "chromium", args: ["--no-sandbox", "--disable-dev-shm-usage"] },
  },
  {
    name: "shell+disable-http2",
    opts: { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-http2"] },
  },
  {
    name: "channel-chromium+disable-http2",
    opts: { headless: true, channel: "chromium", args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-http2"] },
  },
  { name: "headed", opts: { headless: false, args: ["--no-sandbox", "--disable-dev-shm-usage"] } },
];

for (const s of strategies) {
  let browser = null;
  try {
    browser = await chromium.launch(s.opts);
    const ctx = await browser.newContext({ locale: "en-EG", userAgent: UA, viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    const res = await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(1500);
    const html = await page.content();
    console.log(`RESULT ${s.name}: OK status=${res?.status()} len=${html.length} productName=${html.includes("productName")}`);
  } catch (err) {
    console.log(`RESULT ${s.name}: FAIL ${String(err?.message ?? err).split("\n")[0]}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}
