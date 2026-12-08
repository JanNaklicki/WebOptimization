/**
 * Zrzuty ekranów prezentacji (każdy ekran po zakończeniu animacji).
 * Użycie: node scripts/shoot-presentation.js <katalog-wyjściowy> [szerokość] [wysokość] [nr-ekranu]
 */
const { chromium } = require("playwright");
const path = require("path");
const { pathToFileURL } = require("url");
(async () => {
  const [out, w = "1920", h = "1080", only] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.goto(pathToFileURL(path.join(__dirname, "../reports/zajecia-07/prezentacja/index.html")).href);
  await page.waitForTimeout(800);
  const n = await page.locator(".slide").count();
  for (let i = 0; i < n; i++) {
    if (only && +only !== i + 1) continue;
    await page.evaluate((i) => document.querySelectorAll(".slide")[i].scrollIntoView({ behavior: "instant" }), i);
    await page.waitForTimeout(5200);
    await page.screenshot({ path: path.join(out, `s${i + 1}-${w}.png`) });
  }
  await browser.close();
})();
