import { chromium } from "@playwright/test";

const url = process.argv[2];
const out = process.argv[3] || "/tmp/bp-shots/shot.png";
const width = parseInt(process.argv[4] || "1280", 10);
const full = process.argv[5] !== "viewport";

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width, height: 900 },
  deviceScaleFactor: 2,
});
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(800);
await page.screenshot({ path: out, fullPage: full });
await browser.close();
console.log("saved", out);
