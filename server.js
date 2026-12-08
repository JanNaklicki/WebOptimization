const express = require("express");
const compression = require("compression");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_PATH = path.join(__dirname, "data", "events.json");

/**
 * Krok 2 — kompresja Brotli/Gzip odpowiedzi tekstowych (HTML, CSS, JS, JSON, SVG).
 * Stan „przed” (zajęcia 7): `node server.js --no-compression` (npm run start:baseline).
 * Bez kompresji zostaje też `no-transform`, żeby Cloudflare nie kompresował po drodze.
 */
const COMPRESSION = !process.argv.includes("--no-compression");
const CACHE_CONTROL = COMPRESSION ? "no-store" : "no-store, no-transform";

/**
 * Krok 3 — cache HTTP, krytyczna ścieżka renderowania i serwer bez sztucznych opóźnień (domyślnie włączony).
 *  - /gallery.html serwowana z public/gallery.krok3.html: CSS w <style>, jeden skrypt `defer`,
 *    preload obrazu LCP, leniwa karuzela i plakaty, telemetria i ciężki JS po zdarzeniu load;
 *  - Cache-Control: obrazy rok (immutable), CSS/JS dzień, HTML `no-cache` + ETag;
 *  - odpowiedzi bez sztucznego opóźnienia.
 * Stan „po kroku 2”: `node server.js --krok2` (npm run start:krok2).
 */
const KROK3 = COMPRESSION && !process.argv.includes("--krok2");

/**
 * Wersja wyjściowa (zajęcia 7 i krok 2): sztuczne opóźnienia (ms) symulujące wolny serwer.
 * W kroku 3 domyślnie 0; zmienne środowiskowe BASELINE_*_MS nadal je wymuszają.
 */
const msFromEnv = (name, slowDefault) => Number(process.env[name] ?? (KROK3 ? 0 : slowDefault));
const LATENCY_MS = msFromEnv("BASELINE_LATENCY_MS", 800);
const LATENCY_API_MS = msFromEnv("BASELINE_API_LATENCY_MS", 1200);
const LATENCY_IMAGE_MS = msFromEnv("BASELINE_IMAGE_LATENCY_MS", 450);
const TELEMETRY_PAYLOAD_KB = Number(process.env.BASELINE_TELEMETRY_KB ?? 768);

function staticCacheControl(filePath) {
  if (!KROK3) return CACHE_CONTROL;
  if (/[\\/]images[\\/]/.test(filePath)) return "public, max-age=31536000, immutable";
  if (/\.(css|js)$/.test(filePath)) return "public, max-age=86400";
  return "no-cache";
}

function sleep(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readEvents() {
  const raw = fs.readFileSync(DATA_PATH, "utf8");
  return JSON.parse(raw);
}

function baselineLatencyFor(pathname) {
  if (pathname.startsWith("/images/")) return LATENCY_IMAGE_MS;
  if (pathname.startsWith("/api/")) return LATENCY_API_MS;
  if (pathname === "/" || pathname.endsWith(".html")) return LATENCY_MS;
  if (pathname.startsWith("/css/") || pathname.startsWith("/js/")) return Math.floor(LATENCY_MS * 0.6);
  return Math.floor(LATENCY_MS * 0.4);
}

app.use(async (req, res, next) => {
  await sleep(baselineLatencyFor(req.path));
  next();
});

if (COMPRESSION) {
  // compression pomija odpowiedzi z `Cache-Control: no-transform` i obrazy (WebP jest już skompresowany)
  app.use(compression({ threshold: 1024 }));
}

app.use(express.json());

if (KROK3) {
  app.get("/gallery.html", (_req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(__dirname, "public", "gallery.krok3.html"));
  });
}

app.get("/api/telemetry/bootstrap", async (_req, res) => {
  res.set("Cache-Control", CACHE_CONTROL);
  const size = TELEMETRY_PAYLOAD_KB * 1024;
  res.json({
    version: "baseline-heavy",
    generatedAt: new Date().toISOString(),
    padding: "X".repeat(size),
  });
});

app.get("/api/events", async (_req, res) => {
  res.set("Cache-Control", KROK3 ? "public, max-age=60" : CACHE_CONTROL);
  res.json(readEvents());
});

app.get("/api/events/:id", async (req, res) => {
  res.set("Cache-Control", CACHE_CONTROL);
  const events = readEvents();
  const event = events.find((e) => String(e.id) === req.params.id);
  if (!event) {
    return res.status(404).json({ error: "Event not found" });
  }
  return res.json(event);
});

app.use(
  express.static(path.join(__dirname, "public"), {
    etag: KROK3,
    lastModified: KROK3,
    setHeaders(res, filePath) {
      res.set("Cache-Control", staticCacheControl(filePath));
    },
  })
);

app.listen(PORT, () => {
  console.log(`EventHub (${LATENCY_MS ? "baseline SLOW" : "bez sztucznych opóźnień"}${COMPRESSION ? " + krok 2: kompresja" : ""}${KROK3 ? " + krok 3: cache, ścieżka renderowania, serwer bez opóźnień" : ""}) at http://localhost:${PORT}`);
  console.log(
    `Latency ms — page: ${LATENCY_MS}, api: ${LATENCY_API_MS}, images: ${LATENCY_IMAGE_MS}`
  );
});
