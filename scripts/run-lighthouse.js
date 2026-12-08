/**
 * Lighthouse (Google Chrome, tryb nawigacji) — źródło LCP i TBT zgodne z raportem z zajęć 3.
 *
 * Konfiguracje:
 *  - desktop: preset desktop Lighthouse (symulowane łącze 10 Mbps / 40 ms, CPU 1×)
 *  - mobile:  domyślny profil Lighthouse (symulowane Slow 4G 1,6 Mbps / 150 ms, CPU 4×, Moto G Power)
 * Widoki:
 *  - firstView:  czyszczenie cache przed pomiarem (domyślne zachowanie Lighthouse)
 *  - repeatView: disableStorageReset po rozgrzewającym przebiegu — cache przeglądarki zostaje
 *
 * Użycie: npm start (drugi terminal), potem npm run test:lighthouse [-- --runs 3]
 * Wynik: results/lighthouse/<RRRR-MM-DD>/summary.json + pełne raporty JSON
 */
const fs = require("fs");
const path = require("path");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const URL_TO_TEST = arg("url", "http://localhost:3001/gallery.html");
const RUNS = Number(arg("runs", 3));

function median(values) {
  const v = values.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function pick(lhr) {
  const a = lhr.audits;
  const num = (id) => (a[id] && typeof a[id].numericValue === "number" ? Math.round(a[id].numericValue) : null);
  const diag = a.diagnostics && a.diagnostics.details && a.diagnostics.details.items[0];
  return {
    performanceScore: lhr.categories.performance.score === null ? null : Math.round(lhr.categories.performance.score * 100),
    ttfbMs: num("server-response-time"),
    fcpMs: num("first-contentful-paint"),
    lcpMs: num("largest-contentful-paint"),
    tbtMs: num("total-blocking-time"),
    speedIndexMs: num("speed-index"),
    cls: a["cumulative-layout-shift"] ? Number(a["cumulative-layout-shift"].numericValue.toFixed(3)) : null,
    totalByteWeight: num("total-byte-weight"),
    requests: diag ? diag.numRequests : null,
    mainDocumentTransferSize: diag ? diag.mainDocumentTransferSize : null,
  };
}

async function main() {
  const { default: lighthouse, desktopConfig } = await import("lighthouse");
  const chromeLauncher = await import("chrome-launcher");

  const date = new Date().toISOString().slice(0, 10);
  // --label krok2 → results/lighthouse/<data>-krok2 (żeby nie nadpisać pomiaru „przed” z tego samego dnia)
  const label = arg("label", "");
  const outDir = path.join(__dirname, "..", "results", "lighthouse", label ? `${date}-${label}` : date);
  fs.mkdirSync(outDir, { recursive: true });

  const configs = { desktop: desktopConfig, mobile: undefined };
  const summary = { url: URL_TO_TEST, date: new Date().toISOString(), runsPerConfig: RUNS, results: [] };

  for (const [formFactor, config] of Object.entries(configs)) {
    for (const view of ["firstView", "repeatView"]) {
      const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new"] });
      const runs = [];
      let chromeVersion = null;
      try {
        const flags = { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance"] };
        if (view === "repeatView") {
          flags.disableStorageReset = true;
          await lighthouse(URL_TO_TEST, flags, config); // rozgrzanie cache
        }
        for (let i = 1; i <= RUNS; i += 1) {
          const result = await lighthouse(URL_TO_TEST, flags, config);
          const m = pick(result.lhr);
          chromeVersion = result.lhr.environment.hostUserAgent;
          runs.push(m);
          fs.writeFileSync(path.join(outDir, `${formFactor}-${view}-run${i}.json`), result.report);
          console.log(
            `${formFactor} / ${view} / run ${i}: perf ${m.performanceScore}, LCP ${m.lcpMs} ms, ` +
              `TBT ${m.tbtMs} ms, ${(m.totalByteWeight / 1e6).toFixed(2)} MB, ${m.requests} req`
          );
        }
      } finally {
        await chrome.kill();
      }
      const med = {};
      for (const k of Object.keys(runs[0])) med[k] = median(runs.map((r) => r[k]));
      summary.results.push({ formFactor, view, userAgent: chromeVersion, runs, median: med });
    }
  }

  summary.lighthouseVersion = require("lighthouse/package.json").version;
  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(`\nZapisano ${path.join(outDir, "summary.json")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
