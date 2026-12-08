/**
 * Wspólne funkcje pomiarowe (Playwright): jedna nawigacja → TTFB, waga, żądania, LCP, load.
 *
 * Waga strony:
 *  - Chromium / Edge: CDP Network.loadingFinished.encodedDataLength (bajty z sieci, z nagłówkami,
 *    zasoby z cache = 0) — odpowiednik „Transferred” w DevTools i „Bytes In” w WebPageTest.
 *  - Firefox / WebKit: Resource Timing transferSize (0 dla trafień w cache). Zasoby cross-origin
 *    bez Timing-Allow-Origin raportują 0 — dla nich używamy request.sizes() z Playwright.
 */

const VIEWPORT = { width: 1350, height: 940 };

/** Profile łącza zgodne z ustawieniami WebPageTest (przepustowość w kbit/s, RTT w ms). */
const PROFILES = {
  none: null,
  cable: { label: "Cable (5/1 Mbps, 28 ms)", downKbps: 5000, upKbps: 1000, rttMs: 28 },
  "4g": { label: "4G (9/9 Mbps, 170 ms)", downKbps: 9000, upKbps: 9000, rttMs: 170 },
  "3gfast": { label: "3G Fast (1.6/0.768 Mbps, 150 ms)", downKbps: 1600, upKbps: 768, rttMs: 150 },
};

const SETTLE_MS = 2500;

async function applyProfile(cdp, profileKey) {
  const p = PROFILES[profileKey];
  if (!cdp) return;
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: p ? p.rttMs : 0,
    downloadThroughput: p ? (p.downKbps * 1000) / 8 : -1,
    uploadThroughput: p ? (p.upKbps * 1000) / 8 : -1,
  });
}

/** Rejestruje obserwatory LCP i long tasks przed załadowaniem dokumentu. */
const INIT_SCRIPT = `
  window.__perf = { lcp: null, longTasks: [] };
  try {
    new PerformanceObserver(function (list) {
      var entries = list.getEntries();
      var last = entries[entries.length - 1];
      window.__perf.lcp = last.renderTime || last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        window.__perf.longTasks.push({ start: e.startTime, duration: e.duration });
      });
    }).observe({ type: "longtask", buffered: true });
  } catch (e) {}
`;

function attachCdpCounters(cdp) {
  const state = { bytes: 0, requests: 0, cached: 0, byUrl: new Map() };
  const urls = new Map();
  cdp.on("Network.requestWillBeSent", (e) => {
    if (e.request.url.startsWith("data:")) return;
    urls.set(e.requestId, e.request.url);
    state.requests += 1;
  });
  cdp.on("Network.requestServedFromCache", () => {
    state.cached += 1;
  });
  cdp.on("Network.loadingFinished", (e) => {
    if (!urls.has(e.requestId)) return;
    state.bytes += e.encodedDataLength;
    state.byUrl.set(urls.get(e.requestId), e.encodedDataLength);
  });
  return {
    reset() {
      state.bytes = 0;
      state.requests = 0;
      state.cached = 0;
      state.byUrl = new Map();
      urls.clear();
    },
    snapshot() {
      return { bytes: state.bytes, requests: state.requests, cachedRequests: state.cached };
    },
    byUrl() {
      return state.byUrl;
    },
  };
}

/**
 * Wykonuje jedną nawigację i zwraca metryki.
 * `ctx` = { page, cdp, counters } przygotowane przez openSession().
 */
async function navigateAndMeasure(ctx, url) {
  const { page, counters } = ctx;
  const pwRequests = [];
  const onFinished = (req) => pwRequests.push(req);
  page.on("requestfinished", onFinished);
  if (counters) counters.reset();

  const t0 = Date.now();
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(SETTLE_MS);
  const wallMs = Date.now() - t0;
  page.off("requestfinished", onFinished);

  const inPage = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const fcpEntry = performance.getEntriesByName("first-contentful-paint")[0];
    const fcp = fcpEntry ? fcpEntry.startTime : null;
    const lt = (window.__perf && window.__perf.longTasks) || [];
    const tbt = lt
      .filter((t) => fcp === null || t.start >= fcp)
      .reduce((s, t) => s + Math.max(0, t.duration - 50), 0);
    return {
      ttfb: nav ? nav.responseStart - nav.startTime : null,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : null,
      load: nav ? nav.loadEventEnd : null,
      fcp,
      lcp: window.__perf ? window.__perf.lcp : null,
      longTaskTbt: lt.length ? tbt : null,
      longTaskTotal: lt.length ? lt.reduce((s, t) => s + t.duration, 0) : null,
      navTransfer: nav ? nav.transferSize : 0,
      resources: res.map((r) => ({ name: r.name, transferSize: r.transferSize })),
    };
  });

  let bytes;
  let requests;
  let cachedRequests = null;
  let weightSource;
  if (counters) {
    ({ bytes, requests, cachedRequests } = counters.snapshot());
    weightSource = "cdp.encodedDataLength";
  } else {
    // Firefox / WebKit: Resource Timing, z uzupełnieniem przez request.sizes() dla zasobów bez TAO.
    const sizesByUrl = new Map();
    for (const req of pwRequests) {
      if (req.url().startsWith("data:")) continue;
      try {
        const s = await req.sizes();
        sizesByUrl.set(req.url(), s.responseBodySize + s.responseHeadersSize);
      } catch (e) {
        /* żądanie bez rozmiarów */
      }
    }
    bytes = inPage.navTransfer;
    cachedRequests = 0;
    for (const r of inPage.resources) {
      if (r.name.startsWith("data:")) continue;
      if (r.transferSize > 0) bytes += r.transferSize;
      else if (sizesByUrl.has(r.name) && !isSameOrigin(r.name, url)) {
        // cross-origin bez TAO zwraca 0 także przy pobraniu z sieci
        bytes += sizesByUrl.get(r.name);
      } else cachedRequests += 1;
    }
    requests = 1 + inPage.resources.filter((r) => !r.name.startsWith("data:")).length;
    weightSource = "resourceTiming.transferSize (+ request.sizes() cross-origin)";
  }

  return {
    ttfbMs: round(inPage.ttfb),
    fcpMs: round(inPage.fcp),
    lcpMs: round(inPage.lcp),
    domContentLoadedMs: round(inPage.domContentLoaded),
    loadMs: round(inPage.load),
    longTaskTbtMs: round(inPage.longTaskTbt),
    longTaskTotalMs: round(inPage.longTaskTotal),
    bytes,
    requests,
    cachedRequests,
    wallMs,
    weightSource,
  };
}

function isSameOrigin(a, b) {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch (e) {
    return false;
  }
}

function round(v) {
  return v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v);
}

/** Otwiera przeglądarkę + kontekst + stronę; dla Chromium/Edge także sesję CDP. */
async function openSession(browserKey, profileKey) {
  const pw = require("playwright");
  let browser;
  if (browserKey === "chromium") browser = await pw.chromium.launch();
  else if (browserKey === "msedge") browser = await pw.chromium.launch({ channel: "msedge" });
  else if (browserKey === "chrome") browser = await pw.chromium.launch({ channel: "chrome" });
  else if (browserKey === "firefox") browser = await pw.firefox.launch();
  else if (browserKey === "webkit") browser = await pw.webkit.launch();
  else throw new Error(`Unknown browser ${browserKey}`);

  const context = await browser.newContext({ viewport: VIEWPORT });
  await context.addInitScript(INIT_SCRIPT);
  const page = await context.newPage();
  let cdp = null;
  let counters = null;
  if (["chromium", "msedge", "chrome"].includes(browserKey)) {
    cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    counters = attachCdpCounters(cdp);
    await applyProfile(cdp, profileKey);
  }
  return {
    browser,
    context,
    page,
    cdp,
    counters,
    version: browser.version(),
    async close() {
      await browser.close();
    },
  };
}

function median(values) {
  const v = values.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

module.exports = { PROFILES, VIEWPORT, openSession, navigateAndMeasure, median };
