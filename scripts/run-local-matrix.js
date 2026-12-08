/**
 * Lokalna macierz pomiarów: przeglądarki × profil łącza × First View / Repeat View × N przebiegów.
 *
 *  - Chrome / Edge: profile none, cable, 4g, 3gfast (throttling przez CDP).
 *  - Firefox / WebKit: tylko bez throttlingu (Playwright nie udostępnia throttlingu sieci poza Chromium).
 *  - First View: nowy kontekst przeglądarki (pusty cache).
 *  - Repeat View: drugie wejście na ten sam URL w tym samym kontekście (cache z pierwszego wejścia).
 *
 * Użycie: npm start (drugi terminal), potem:
 *   npm run test:local [-- --runs 3 --url http://localhost:3001/gallery.html --only chrome,firefox]
 * Wynik: results/local/<RRRR-MM-DD>/matrix.json oraz matrix.csv
 */
const fs = require("fs");
const path = require("path");
const { PROFILES, VIEWPORT, openSession, navigateAndMeasure, median } = require("./lib/page-metrics");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const URL_TO_TEST = arg("url", "http://localhost:3001/gallery.html");
const RUNS = Number(arg("runs", 3));
const ONLY = arg("only", "chrome,msedge,firefox,webkit").split(",");

const MATRIX = [
  { browser: "chrome", profiles: ["none", "cable", "4g", "3gfast"] },
  { browser: "msedge", profiles: ["none", "cable", "4g", "3gfast"] },
  { browser: "firefox", profiles: ["none"] },
  { browser: "webkit", profiles: ["none"] },
].filter((m) => ONLY.includes(m.browser));

const METRIC_KEYS = [
  "ttfbMs",
  "fcpMs",
  "lcpMs",
  "domContentLoadedMs",
  "loadMs",
  "longTaskTbtMs",
  "longTaskTotalMs",
  "bytes",
  "requests",
  "cachedRequests",
  "wallMs",
];

async function runOnce(browser, profile) {
  const session = await openSession(browser, profile);
  try {
    const firstView = await navigateAndMeasure(session, URL_TO_TEST);
    await session.page.goto("about:blank");
    const repeatView = await navigateAndMeasure(session, URL_TO_TEST);
    return { version: session.version, firstView, repeatView };
  } finally {
    await session.close();
  }
}

function summarize(runs, view) {
  const out = {};
  for (const k of METRIC_KEYS) out[k] = median(runs.map((r) => r[view][k]));
  return out;
}

async function main() {
  const date = new Date().toISOString().slice(0, 10);
  // --label krok2 → results/local/<data>-krok2 (żeby nie nadpisać pomiaru „przed” z tego samego dnia)
  const label = arg("label", "");
  const outDir = path.join(__dirname, "..", "results", "local", label ? `${date}-${label}` : date);
  fs.mkdirSync(outDir, { recursive: true });

  const results = [];
  for (const { browser, profiles } of MATRIX) {
    for (const profile of profiles) {
      const runs = [];
      for (let i = 1; i <= RUNS; i += 1) {
        process.stdout.write(`${browser} / ${profile} / run ${i}… `);
        try {
          const r = await runOnce(browser, profile);
          runs.push(r);
          console.log(
            `FV ${(r.firstView.bytes / 1e6).toFixed(2)} MB ${r.firstView.loadMs} ms | ` +
              `RV ${(r.repeatView.bytes / 1e6).toFixed(2)} MB ${r.repeatView.loadMs} ms`
          );
        } catch (e) {
          console.log(`BŁĄD: ${e.message.split("\n")[0]}`);
        }
      }
      if (runs.length === 0) continue;
      results.push({
        browser,
        browserVersion: runs[0].version,
        profile,
        profileLabel: PROFILES[profile] ? PROFILES[profile].label : "Bez throttlingu (localhost)",
        weightSource: runs[0].firstView.weightSource,
        runs: runs.map((r) => ({ firstView: r.firstView, repeatView: r.repeatView })),
        median: { firstView: summarize(runs, "firstView"), repeatView: summarize(runs, "repeatView") },
      });
    }
  }

  const doc = {
    url: URL_TO_TEST,
    date: new Date().toISOString(),
    viewport: VIEWPORT,
    runsPerConfig: RUNS,
    host: { platform: process.platform, node: process.version },
    serverLatencyMs: {
      html: Number(process.env.BASELINE_LATENCY_MS ?? 800),
      api: Number(process.env.BASELINE_API_LATENCY_MS ?? 1200),
      images: Number(process.env.BASELINE_IMAGE_LATENCY_MS ?? 450),
      note: "wartości domyślne serwera, jeśli zmienne nie były ustawione w tym procesie",
    },
    results,
  };
  fs.writeFileSync(path.join(outDir, "matrix.json"), JSON.stringify(doc, null, 2));

  const header = ["browser", "version", "profile", "view", ...METRIC_KEYS];
  const lines = [header.join(",")];
  for (const r of results) {
    for (const view of ["firstView", "repeatView"]) {
      lines.push(
        [r.browser, r.browserVersion, r.profile, view, ...METRIC_KEYS.map((k) => r.median[view][k] ?? "")].join(",")
      );
    }
  }
  fs.writeFileSync(path.join(outDir, "matrix.csv"), lines.join("\n") + "\n");
  console.log(`\nZapisano ${path.join(outDir, "matrix.json")} i matrix.csv`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
