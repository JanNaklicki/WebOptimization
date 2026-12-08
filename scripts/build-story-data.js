/**
 * Zbiera wszystkie wyniki pomiarów w jeden plik danych dla prezentacji i raportu z zajęć 7.
 * Każda liczba w prezentacji pochodzi z tego pliku, a on — wyłącznie z plików w results/.
 *
 * Użycie: node scripts/build-story-data.js
 * Wynik:  reports/zajecia-07/prezentacja/story-data.json
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const R = (...p) => path.join(ROOT, ...p);
const readJson = (p) => JSON.parse(fs.readFileSync(R(p), "utf8"));

const matrix = readJson("results/local/2026-12-08/matrix.json");
const lhSummary = readJson("results/lighthouse/2026-12-08/summary.json");
const lhRun = readJson("results/lighthouse/2026-12-08/desktop-firstView-run1.json");
const instant = readJson("results/wpt/wpt.json");
const catchpoint = fs
  .readFileSync(R("results/wpt/catchpoint-raw.jsonl"), "utf8")
  .split("\n")
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l));

// ---------- helpers ----------
const median = (xs) => {
  const v = xs.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
};

function normRuns(t) {
  if (t.runsCompact) {
    return t.runsCompact.map(([run, view, startRenderMs, docCompleteMs, lcpMs, testCompleteMs, bytes]) => ({
      run, view, startRenderMs, docCompleteMs, lcpMs, testCompleteMs, bytes,
    }));
  }
  return t.runs || [];
}

// Great-circle distance (km) from the Cloudflare edge the tunnel used (waw03, Warszawa).
const WARSAW = [52.2297, 21.0122];
const COORDS = {
  "Frankfurt, Germany": [50.1109, 8.6821],
  "Dulles, Virginia, USA": [38.9531, -77.4565],
  "Sao Paulo, Brazil": [-23.5505, -46.6333],
  "Tokyo, Japan": [35.6762, 139.6503],
  "Sydney, Australia": [-33.8688, 151.2093],
  "Milan, Italy": [45.4642, 9.19],
  "Columbus, Ohio, USA": [39.9612, -82.9988],
};
function km(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const [la1, lo1] = a.map(rad);
  const [la2, lo2] = b.map(rad);
  const h = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}
const PL_CITY = {
  "Frankfurt, Germany": "Frankfurt",
  "Dulles, Virginia, USA": "Dulles (USA)",
  "Sao Paulo, Brazil": "São Paulo",
  "Tokyo, Japan": "Tokio",
  "Sydney, Australia": "Sydney",
  "Milan, Italy": "Mediolan",
  "Columbus, Ohio, USA": "Columbus (USA)",
};

// ---------- Catchpoint (logged-in WebPageTest) ----------
const cp = catchpoint.map((t) => {
  const runs = normRuns(t);
  const fvRuns = runs.filter((r) => r.view === "FV");
  const rvRuns = runs.filter((r) => r.view === "RV");
  return {
    id: t.id,
    testId: t.testId,
    url: t.url,
    location: t.location,
    city: PL_CITY[t.location] || t.location,
    distanceKm: COORDS[t.location] ? km(WARSAW, COORDS[t.location]) : null,
    browser: t.browser,
    device: t.device,
    connection: t.connection,
    runTime: t.runTime,
    lighthousePerf: t.lighthousePerf,
    // Summary values = the median run picked by WebPageTest (by Speed Index).
    fv: t.fv,
    rv: t.rv,
    medianRun: t.medianRun,
    // Medians across the 3 runs, from the Individual Runs table.
    fvMedian: {
      lcpMs: median(fvRuns.map((r) => r.lcpMs)),
      docCompleteMs: median(fvRuns.map((r) => r.docCompleteMs)),
      testCompleteMs: median(fvRuns.map((r) => r.testCompleteMs)),
      bytes: median(fvRuns.map((r) => r.bytes)),
    },
    rvMedian: {
      lcpMs: median(rvRuns.map((r) => r.lcpMs)),
      docCompleteMs: median(rvRuns.map((r) => r.docCompleteMs)),
      testCompleteMs: median(rvRuns.map((r) => r.testCompleteMs)),
      bytes: median(rvRuns.map((r) => r.bytes)),
    },
    runs,
  };
});
const byId = Object.fromEntries(cp.map((t) => [t.id, t]));

// ---------- Lighthouse network waterfall (desktop, first view, run 1) ----------
const parseReqs = (run) => run.audits["network-requests"].details.items.map((i) => {
  const u = i.url.replace("http://localhost:3001", "");
  let group;
  if (/gallery-\d+-1600\.webp/.test(u)) group = "karuzela";
  else if (/gallery-\d+-960\.webp/.test(u)) group = "plakaty";
  else if (/gallery-\d+-480\.webp/.test(u)) group = "galeria";
  else if (u.startsWith("/api/telemetry")) group = "telemetria";
  else if (/font-awesome|webfonts/.test(u)) group = "ikony";
  else if (/^https?:/.test(u)) group = "cdn";
  else if (/\.html$/.test(u)) group = "html";
  else if (/^\/(css|js)\//.test(u)) group = "wlasne";
  else group = "inne";
  return {
    url: u,
    name: u.split("/").pop().split("?")[0] || u,
    group,
    type: i.resourceType,
    startMs: Math.round(i.networkRequestTime),
    endMs: Math.round(i.networkEndTime),
    bytes: i.transferSize,
  };
});
const reqs = parseReqs(lhRun);
const GROUP_LABEL = {
  karuzela: "Karuzela: 12 × WebP 1600 px",
  plakaty: "Plakaty: 12 × WebP 960 px",
  galeria: "Galeria: WebP 480 px (lazy)",
  telemetria: "Telemetria JSON (sync XHR)",
  ikony: "Font Awesome (CSS + fonty)",
  cdn: "jQuery + Bootstrap (CDN)",
  html: "HTML",
  wlasne: "Własne CSS + JS",
  inne: "Inne",
};
const anatomyOf = (reqs) => Object.entries(
  reqs.reduce((acc, r) => {
    const g = r.group === "cdn" && /font-awesome/.test(r.url) ? "ikony" : r.group;
    acc[g] = acc[g] || { group: g, label: GROUP_LABEL[g], bytes: 0, count: 0 };
    acc[g].bytes += r.bytes;
    acc[g].count += 1;
    return acc;
  }, {})
)
  .map(([, v]) => v)
  .sort((a, b) => b.bytes - a.bytes);
const anatomy = anatomyOf(reqs);

const lhMetrics = lhRun.audits.metrics.details.items[0];
const longTasks = (lhRun.audits["long-tasks"].details.items || []).map((t) => ({
  name: t.url.split("/").pop(),
  startMs: Math.round(t.startTime),
  durationMs: Math.round(t.duration),
}));

// ---------- Local matrix ----------
const localRow = (browser, profile) => matrix.results.find((r) => r.browser === browser && r.profile === profile);
const pickLocal = (r) =>
  r && {
    browser: r.browser,
    version: r.browserVersion,
    profile: r.profile,
    profileLabel: r.profileLabel,
    fv: r.median.firstView,
    rv: r.median.repeatView,
  };

const local = {
  chrome: ["none", "cable", "4g", "3gfast"].map((p) => pickLocal(localRow("chrome", p))),
  msedge: ["none", "cable", "4g", "3gfast"].map((p) => pickLocal(localRow("msedge", p))),
  firefox: pickLocal(localRow("firefox", "none")),
  webkit: pickLocal(localRow("webkit", "none")),
};

// ---------- Story ----------
const chromeNone = local.chrome[0];
const data = {
  generatedAt: new Date().toISOString(),
  page: "/gallery.html",
  tunnel: { url: instant.url, edge: instant.tunnelEdge },
  sources: {
    local: "results/local/2026-12-08/matrix.json",
    lighthouse: "results/lighthouse/2026-12-08/",
    catchpoint: "results/wpt/catchpoint-raw.jsonl",
    instant: "results/wpt/wpt.json",
  },
  headline: {
    bytes: chromeNone.fv.bytes,
    requests: chromeNone.fv.requests,
    lcpMs: chromeNone.fv.lcpMs,
    loadMs: chromeNone.fv.loadMs,
    ttfbMs: chromeNone.fv.ttfbMs,
    lighthouseDesktop: lhSummary.results.find((r) => r.formFactor === "desktop" && r.view === "firstView").median,
    lighthouseMobile: lhSummary.results.find((r) => r.formFactor === "mobile" && r.view === "firstView").median,
  },
  anatomy,
  waterfall: {
    source: "Lighthouse 12.8.2, desktop, first view, run 1 (localhost)",
    requests: reqs,
    longTasks,
    fcpMs: Math.round(lhMetrics.observedFirstContentfulPaint),
    lcpMs: Math.round(lhMetrics.observedLargestContentfulPaint),
    loadMs: Math.round(lhMetrics.observedLoad),
    ttfbMs: Math.round(lhMetrics.timeToFirstByte),
  },
  locations: {
    catchpoint: ["C1", "C2", "C3", "C4", "C5"].filter((id) => byId[id]).map((id) => byId[id]),
    instant: instant.results
      .filter((r) => /WiFi/.test(r.connection))
      .map((r) => ({ ...r, city: PL_CITY[r.agent] || r.agent, distanceKm: COORDS[r.agent] ? km(WARSAW, COORDS[r.agent]) : null })),
  },
  repeatView: {
    local: { fv: chromeNone.fv, rv: chromeNone.rv },
    catchpoint: byId.C1 ? { fv: byId.C1.fv, rv: byId.C1.rv, fvMedian: byId.C1.fvMedian, rvMedian: byId.C1.rvMedian } : null,
    cachedCdn: reqs.filter((r) => r.group === "cdn" || r.group === "ikony"),
  },
  browsers: {
    local: [local.chrome[0], local.msedge[0], local.firefox, local.webkit],
    catchpoint: ["C1", "C6", "C7"].filter((id) => byId[id]).map((id) => byId[id]),
  },
  connections: {
    local: local.chrome,
    catchpoint: ["C1", "C8", "C9", "C10"].filter((id) => byId[id]).map((id) => byId[id]),
    instant: instant.results.filter((r) => r.agent === "Milan, Italy"),
  },
  catchpoint: cp,
};

// ---------- derived values (every number in the presentation text comes from here) ----------
const C = require("./lib/story-charts");
const { fmtMs, fmtS, fmtMB, fmtKB, pct } = C.fmt;
const sumBy = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const totalBytes = sumBy(reqs, (r) => r.bytes);
const lcpImg = reqs.find((r) => /gallery-01-1600/.test(r.url));
const cachedReqs = reqs.filter((r) => r.group === "cdn" || r.group === "ikony");
const geo = data.locations.catchpoint;
const fra = geo.find((g) => g.id === "C1");
const worst = [...geo].sort((a, b) => b.fv.lcpMs - a.fv.lcpMs)[0];
const farthest = [...geo].sort((a, b) => b.distanceKm - a.distanceKm)[0];
const lb = data.browsers.local;
const lcps = lb.map((b) => b.fv.lcpMs);
const C9 = byId.C9;
const C1 = byId.C1;
data.derived = {
  totalBytes,
  htmlDoneMs: reqs.find((r) => r.group === "html").endMs,
  telemetryBytes: reqs.find((r) => r.group === "telemetria").bytes,
  carouselShare: anatomy.find((a) => a.group === "karuzela").bytes / totalBytes,
  lcpImgDoneMs: lcpImg.endMs,
  longTaskTotalMs: sumBy(longTasks, (t) => t.durationMs),
  localLongTaskMs: chromeNone.fv.longTaskTotalMs,
  rvSavedBytes: chromeNone.fv.bytes - chromeNone.rv.bytes,
  rvSavedShare: (chromeNone.fv.bytes - chromeNone.rv.bytes) / chromeNone.fv.bytes,
  cachedCount: cachedReqs.length,
  refetchCount: reqs.length - cachedReqs.length,
  ownTextBytes: sumBy(reqs.filter((r) => ["html", "wlasne", "telemetria"].includes(r.group)), (r) => r.bytes),
  blockingScripts: reqs.filter((r) => r.type === "Script").length,
  browserLcpSpread: Math.max(...lcps) - Math.min(...lcps),
  firefoxLoadMs: local.firefox.fv.loadMs,
  webkitLoadMs: local.webkit.fv.loadMs,
  loadSpreadMs: local.webkit.fv.loadMs - local.firefox.fv.loadMs,
  farthestCity: worst ? worst.city : "",
  farthestTotalMs: worst ? worst.fv.totalTimeMs : 15000,
  geoHeadline: worst && fra && worst !== fra
    ? `${worst.city}: główny obraz pojawia się o ${fmtS(worst.fv.lcpMs - fra.fv.lcpMs)} później niż we Frankfurcie`
    : "Odległość od serwera dokłada czas do każdego żądania",
  geoLede: (() => {
    const byDist = [...geo].sort((a, b) => a.distanceKm - b.distanceKm);
    const far = byDist[byDist.length - 1];
    const base = "Łącze Cable (5/1 Mb/s) i przeglądarka bez zmian, zmienia się tylko miejsce agenta, a każde z 56 żądań płaci podróż do tunelu w Warszawie.";
    if (far && worst && far !== worst)
      return `Łącze i przeglądarka bez zmian, zmienia się tylko miejsce agenta. Ale nie kilometry decydują: ${far.city} (${C.fmt.group3(far.distanceKm)} km) wypada lepiej niż ${worst.city} (${C.fmt.group3(worst.distanceKm)} km). Liczy się trasa sieci.`;
    return base;
  })(),
  cpRvLine: C1
    ? `Catchpoint, Frankfurt, Cable: ${fmtMB(C1.fv.bytes ?? C1.runs.find((r) => r.view === "FV").bytes)} → ${fmtMB(C1.runs.find((r) => r.view === "RV").bytes)}, LCP ${fmtS(C1.fv.lcpMs)} → ${fmtS(C1.rv.lcpMs)}`
    : "",
  carouselCount: anatomy.find((a) => a.group === "karuzela").count,
  cableMbps: ((byId.C1 && byId.C1.connection.match(/\(([\d.]+)\//)) || [null, "5"])[1].replace(".", ","),
  fourGMbps: ((byId.C8 && byId.C8.connection.match(/\(([\d.]+) ?Mbps/)) || [null, "9"])[1].replace(".", ","),
  slowLine: C9
    ? (C9.fv.totalTimeMs >= 29000 ? `dobija do limitu 30 s testu WebPageTest (${fmtS(C9.fv.totalTimeMs)}, bez zdarzenia Document Complete; lokalnie: ${fmtS(local.chrome[3].fv.loadMs)}).` : `kończy ładowanie dopiero po ${fmtS(C9.fv.totalTimeMs)} (lokalnie: ${fmtS(local.chrome[3].fv.loadMs)}).`)
    : `kończy ładowanie po ${fmtS(local.chrome[3].fv.loadMs)}, a w WebPageTest przekracza limit 30 s.`,
};

// ---------- Krok 2: kompresja (pomiary „po”) ----------
const AFTER = { local: "results/local/2026-12-08-krok2/matrix.json", lh: "results/lighthouse/2026-12-08-krok2" };
const has = (p) => fs.existsSync(R(p));
if (has(AFTER.local) && has(`${AFTER.lh}/summary.json`)) {
  const m2 = readJson(AFTER.local);
  const lh2 = readJson(`${AFTER.lh}/summary.json`);
  const lhRun2 = readJson(`${AFTER.lh}/desktop-firstView-run1.json`);
  const row2 = (b, p) => pickLocal(m2.results.find((r) => r.browser === b && r.profile === p));
  const lhd = (sum) => sum.results.find((r) => r.formFactor === "desktop" && r.view === "firstView").median;
  const lhm = (sum) => sum.results.find((r) => r.formFactor === "mobile" && r.view === "firstView").median;
  const anatomy2 = anatomyOf(parseReqs(lhRun2));
  const sum = (a, gs) => a.filter((x) => gs.includes(x.group)).reduce((t, x) => t + x.bytes, 0);
  const TEXT = ["html", "wlasne", "telemetria"];
  const tot = (a) => a.reduce((t, x) => t + x.bytes, 0);
  const pairs = [["C1", "K1"], ["C8", "K2"], ["C9", "K3"]].filter(([b, a]) => byId[b] && byId[a]);
  const lc2 = ["none", "cable", "4g", "3gfast"].map((p) => row2("chrome", p));
  data.after = {
    sources: { local: AFTER.local, lighthouse: `${AFTER.lh}/summary.json`, catchpoint: "results/wpt/catchpoint-raw.jsonl (K1–K3)" },
    change: "server.js: middleware compression (Brotli/Gzip, próg 1 kB); bez Cache-Control: no-transform",
    anatomy: anatomy2,
    local: { chrome: lc2, firefox: row2("firefox", "none"), webkit: row2("webkit", "none"), msedge: row2("msedge", "none") },
    lighthouse: { before: { desktop: lhd(lhSummary), mobile: lhm(lhSummary) }, after: { desktop: lhd(lh2), mobile: lhm(lh2) } },
    catchpoint: pairs.map(([b, a]) => ({ before: byId[b], after: byId[a] })),
  };
  const lc = local.chrome;
  Object.assign(data.derived, {
    afterTotalBefore: tot(anatomy),
    afterTotal: tot(anatomy2),
    afterSaved: tot(anatomy) - tot(anatomy2),
    afterSavedShare: (tot(anatomy) - tot(anatomy2)) / tot(anatomy),
    afterTextBefore: sum(anatomy, TEXT),
    afterTextAfter: sum(anatomy2, TEXT),
    afterTelemetry: sum(anatomy2, ["telemetria"]),
    after3gBefore: lc[3].fv.loadMs,
    after3gAfter: lc2[3].fv.loadMs,
    after3gSaved: lc[3].fv.loadMs - lc2[3].fv.loadMs,
    afterCableLcpSaved: lc[1].fv.lcpMs - lc2[1].fv.lcpMs,
    after3gLcpBefore: lc[3].fv.lcpMs,
    after3gLcpAfter: lc2[3].fv.lcpMs,
    after3gLcpSaved: lc[3].fv.lcpMs - lc2[3].fv.lcpMs,
    afterLcpBefore: lc[0].fv.lcpMs,
    afterLcpAfter: lc2[0].fv.lcpMs,
    afterLhBefore: lhd(lhSummary).performanceScore,
    afterLhAfter: lhd(lh2).performanceScore,
    ...(byId.C9 && byId.K3 ? { afterWpt3gEnd: byId.K3.fv.totalTimeMs, afterWpt3gLcpSaved: byId.C9.fv.lcpMs - byId.K3.fv.lcpMs } : {}),
  });
}

// ---------- Krok 3: cache HTTP + ścieżka renderowania + lazy loading (pomiary „po”, wszystkie kroki) ----------
const K3 = { local: "results/local/2026-12-08-krok3/matrix.json", lh: "results/lighthouse/2026-12-08-krok3" };
if (data.after && has(K3.local) && has(`${K3.lh}/summary.json`)) {
  const m3 = readJson(K3.local);
  const lh3 = readJson(`${K3.lh}/summary.json`);
  // przebieg medianowy (wg LCP) z trzech, żeby waterfall nie pokazywał przebiegu odstającego
  const medianRunOf = (view) => {
    const runs = [1, 2, 3].filter((i) => has(`${K3.lh}/desktop-${view}-run${i}.json`))
      .map((i) => ({ i, lhr: readJson(`${K3.lh}/desktop-${view}-run${i}.json`) }))
      .map((r) => ({ ...r, lcp: r.lhr.audits["largest-contentful-paint"].numericValue }))
      .sort((a, b) => a.lcp - b.lcp);
    return runs[Math.floor((runs.length - 1) / 2)];
  };
  const med3 = medianRunOf("firstView");
  const run3 = med3.lhr;
  const run3rv = readJson(`${K3.lh}/desktop-repeatView-run1.json`);
  const row3 = (b, p) => pickLocal(m3.results.find((r) => r.browser === b && r.profile === p));
  const lhd = (sum) => sum.results.find((r) => r.formFactor === "desktop" && r.view === "firstView").median;
  const lhm = (sum) => sum.results.find((r) => r.formFactor === "mobile" && r.view === "firstView").median;
  const lhdRv = (sum) => sum.results.find((r) => r.formFactor === "desktop" && r.view === "repeatView").median;
  const reqs3 = parseReqs(run3);
  const rvBytes = new Map(parseReqs(run3rv).map((r) => [r.url, r.bytes]));
  reqs3.forEach((r) => { r.rvBytes = rvBytes.has(r.url) ? rvBytes.get(r.url) : 0; });
  const m = run3.audits.metrics.details.items[0];
  const lt3 = (run3.audits["long-tasks"].details.items || []).map((t) => ({ name: t.url.split("/").pop(), startMs: Math.round(t.startTime), durationMs: Math.round(t.duration) }));
  const lc3 = ["none", "cable", "4g", "3gfast"].map((p) => row3("chrome", p));
  const tot = (a) => a.reduce((t, x) => t + x.bytes, 0);
  const pairs = [["C1", "K4"], ["C8", "K5"], ["C9", "K6"], ["C3", "K7"]].filter(([b, a]) => byId[b] && byId[a]);
  data.krok3 = {
    sources: { local: K3.local, lighthouse: `${K3.lh}/summary.json`, catchpoint: "results/wpt/catchpoint-raw.jsonl (K4–K7)" },
    lhRun: med3.i,
    change: "gallery.krok3.html: CSS w <style>, jeden skrypt z defer, preload obrazu LCP, karuzela i plakaty lazy, telemetria (fetch) i ciężki JS po load w kawałkach po 10 ms, bez jQuery/Bootstrap; server.js: Cache-Control (obrazy rok immutable, CSS/JS dzień, HTML no-cache + ETag), bez sztucznych opóźnień odpowiedzi",
    anatomy: anatomyOf(reqs3),
    waterfall: {
      source: `Lighthouse 12.8.2, desktop, first view, run ${med3.i} (mediana LCP z 3, localhost), krok 3`,
      requests: reqs3,
      longTasks: lt3,
      fcpMs: Math.round(m.observedFirstContentfulPaint),
      lcpMs: Math.round(m.observedLargestContentfulPaint),
      loadMs: Math.round(m.observedLoad),
      ttfbMs: Math.round(m.timeToFirstByte),
    },
    local: { chrome: lc3, msedge: row3("msedge", "none"), firefox: row3("firefox", "none"), webkit: row3("webkit", "none") },
    lighthouse: { desktop: lhd(lh3), mobile: lhm(lh3), desktopRv: lhdRv(lh3) },
    catchpoint: pairs.map(([b, a]) => ({ before: byId[b], after: byId[a] })),
  };
  const K = data.krok3, lc = local.chrome, lc2 = data.after.local.chrome;
  const cachedK3 = reqs3.filter((r) => r.rvBytes === 0);
  Object.assign(data.derived, {
    k3Requests: lc3[0].fv.requests,
    k3Bytes: lc3[0].fv.bytes,
    k3LcpMs: lc3[0].fv.lcpMs,
    k3FcpMs: lc3[0].fv.fcpMs,
    k3LoadMs: lc3[0].fv.loadMs,
    k3TtfbMs: lc3[0].fv.ttfbMs,
    k3LcpSaved: lc[0].fv.lcpMs - lc3[0].fv.lcpMs,
    k3LcpFactor: (lc[0].fv.lcpMs / lc3[0].fv.lcpMs).toFixed(1).replace(".", ","),
    k3LhFcp: K.waterfall.fcpMs,
    k3LhLcp: K.waterfall.lcpMs,
    k3LhImgDone: (reqs3.find((r) => /gallery-01-1600/.test(r.url)) || {}).endMs,
    k3LongTasks: lt3.length,
    k3LhLastMs: Math.max(...reqs3.map((r) => r.endMs)),
    k3FloorMs: has("results/local/2026-12-08-krok3/probe-empty-page.json")
      ? median(readJson("results/local/2026-12-08-krok3/probe-empty-page.json").runs.map((r) => r.fcpMs)) : null,
    k3TotalBefore: tot(anatomy),
    k3Total: tot(K.anatomy),
    k3Saved: tot(anatomy) - tot(K.anatomy),
    k3SavedShare: (tot(anatomy) - tot(K.anatomy)) / tot(anatomy),
    k3CarouselBytes: (K.anatomy.find((a) => a.group === "karuzela") || { bytes: 0 }).bytes,
    k3RvBytes: lc3[0].rv.bytes,
    k3RvRequests: lc3[0].rv.requests,
    k3RvCached: cachedK3.length,
    k3RvLcp: lc3[0].rv.lcpMs,
    k3FvReqs: reqs3.length,
    k3RvRefetch: reqs3.length - cachedK3.length,
    k3LhBefore: lhd(lhSummary).performanceScore,
    k3LhAfter: lhd(lh3).performanceScore,
    k3LhMobileBefore: lhm(lhSummary).performanceScore,
    k3LhMobileAfter: lhm(lh3).performanceScore,
    k3TbtAfter: lhd(lh3).tbtMs,
    k3MobileTbtAfter: lhm(lh3).tbtMs,
    k3LhLcpMobile: lhm(lh3).lcpMs,
    k33gLcpBefore: lc[3].fv.lcpMs,
    k33gLcp: lc3[3].fv.lcpMs,
    k33gLoad: lc3[3].fv.loadMs,
    k3WebkitLoad: K.local.webkit.fv.loadMs,
    k3BrowserLcpMax: Math.max(...[lc3[0], K.local.msedge, K.local.firefox, K.local.webkit].map((b) => b.fv.lcpMs)),
    k3Krok2Lcp: lc2[0].fv.lcpMs,
  });
  const cp4 = K.catchpoint.find((p) => p.after.id === "K4");
  const cp7 = K.catchpoint.find((p) => p.after.id === "K7");
  const cp6 = K.catchpoint.find((p) => p.after.id === "K6");
  if (cp4) Object.assign(data.derived, { k3WptCableLcp: cp4.after.fv.lcpMs, k3WptCableLcpBefore: cp4.before.fv.lcpMs, k3WptCableRvLcp: cp4.after.rv.lcpMs });
  if (cp6) Object.assign(data.derived, { k3Wpt3gLcp: cp6.after.fv.lcpMs, k3Wpt3gLcpBefore: cp6.before.fv.lcpMs, k3Wpt3gEnd: cp6.after.fv.totalTimeMs });
  if (cp7) Object.assign(data.derived, { k3SpLcp: cp7.after.fv.lcpMs, k3SpLcpBefore: cp7.before.fv.lcpMs, k3SpGap: cp7.after.fv.lcpMs - cp4.after.fv.lcpMs, k3SpGapBefore: cp7.before.fv.lcpMs - cp4.before.fv.lcpMs });
}

// ---------- charts ----------
function charts(animate) {
  const o = { animate };
  const wf = data.waterfall;
  const L = (id) => byId[id];
  const notes = [
    { match: (r) => r.group === "html", at: "end", lx: 90, ly: 230, lines: [`HTML: ${fmtMs(data.derived.htmlDoneMs)}`, "czekania na serwer"] },
    { match: (r) => r.group === "telemetria", lx: 380, ly: 340, lines: [`Telemetria: ${fmtKB(data.derived.telemetryBytes)}`, "synchroniczny XHR"] },
    { match: (r) => /gallery-04-1600/.test(r.url), lx: 650, ly: 440, lines: [`12 zdjęć karuzeli: ${fmtMB(anatomy.find((a) => a.group === "karuzela").bytes, 1)}`, "w WebP, ale wszystkie od razu"] },
  ];
  const nextHl = (r) => {
    if (r.group === "html" || r.group === "telemetria" || (r.group === "wlasne" && r.type === "Stylesheet")) return "zip";
    if (r.type === "Script") return "defer";
    if (["karuzela", "plakaty", "galeria"].includes(r.group)) return "cache";
    return null;
  };
  const browsers = [
    {
      title: "Lokalnie · bez throttlingu",
      rows: data.browsers.local.map((b) => ({
        label: { chrome: "Chrome", msedge: "Edge", firefox: "Firefox", webkit: "WebKit (Safari)" }[b.browser],
        a: b.fv.lcpMs, b: b.fv.loadMs, hl: b.browser === "webkit",
      })),
    },
  ];
  const cpB = ["C1", "C6", "C7"].map(L).filter(Boolean);
  if (cpB.length) browsers.push({
    title: "WebPageTest · Frankfurt · Cable",
    rows: cpB.map((t) => ({ label: t.browser.replace(/ v\d+/, ""), a: t.fv.lcpMs, b: t.fv.totalTimeMs })),
  });
  const geoRows = [...geo].sort((a, b) => a.distanceKm - b.distanceKm).map((g) => ({
    label: g.city, sub: `${C.fmt.group3(g.distanceKm)}\u00a0km`,
    a: g.fv.ttfbMs, b: g.fv.lcpMs, c: g.fv.totalTimeMs,
    delta: g.id === "C1" ? "odniesienie" : `LCP +${fmtS(g.fv.lcpMs - fra.fv.lcpMs)}`, ref: g.id === "C1",
    hl: g === worst, bad: g === worst,
  }));
  const lc = local.chrome;
  const netRows = [
    { label: "Lokalnie · bez limitu", sub: "localhost", a: lc[0].fv.ttfbMs, b: lc[0].fv.lcpMs, c: lc[0].fv.loadMs },
    { label: "Lokalnie · Cable", sub: "5/1 Mb/s · 28 ms", a: lc[1].fv.ttfbMs, b: lc[1].fv.lcpMs, c: lc[1].fv.loadMs },
    { label: "Lokalnie · 4G", sub: "9/9 Mb/s · 170 ms", a: lc[2].fv.ttfbMs, b: lc[2].fv.lcpMs, c: lc[2].fv.loadMs, hl: true },
    { label: "Lokalnie · 3G Fast", sub: "1,6 Mb/s · 150 ms", a: lc[3].fv.ttfbMs, b: lc[3].fv.lcpMs, c: lc[3].fv.loadMs },
  ];
  const wptNet = [["C1", "WPT · Cable"], ["C8", "WPT · 4G"], ["C9", "WPT · 3G Fast"], ["C10", "WPT · Moto G · 4G"]];
  for (const [id, label] of wptNet) {
    const t = L(id);
    if (!t) continue;
    netRows.push({ label, sub: `Frankfurt · ${(() => { const m = t.connection.match(/\(([\d./]+) ?Mbps.*?(\d+) ?ms RTT/); return m ? `${m[1].replace(".", ",")} Mb/s · ${m[2]} ms` : t.connection; })()}`, a: t.fv.ttfbMs, b: t.fv.lcpMs, c: t.fv.totalTimeMs, cut: t.fv.totalTimeMs >= 29500, cutLabel: `${fmtS(t.fv.totalTimeMs)} · limit`, hl: id === "C8" });
  }
  if (!L("C8")) {
    for (const w of data.connections.instant) {
      netRows.push({ label: `WPT · ${w.connection.split(" ")[0]}`, sub: "Mediolan · 1 przebieg", a: w.ttfbMs, b: w.lcpMs, c: w.timedOut ? 30000 : w.docCompleteMs, cut: !!w.timedOut, hl: /^4G/.test(w.connection) });
    }
  }
  return {
    waterfall: C.waterfall(wf, { ...o, notes }),
    waffle: C.waffle(anatomy, totalBytes, o),
    chain: C.chain(wf, o),
    tbt: C.tbt(wf, local, o),
    cache: C.cacheGrid(wf, data.repeatView.local, o),
    browsers: C.dumbbell(browsers, { ...o, max: 14000, title: "LCP i koniec ładowania wg przeglądarki", bName: "koniec ładowania (load / Fully Loaded)", desc: browsers.map((g) => g.title + ": " + g.rows.map((r) => `${r.label} LCP ${fmtMs(r.a)}, koniec ${fmtMs(r.b)}`).join("; ")).join(". ") }),
    geo: C.race(geoRows, { ...o, max: 16000, step: 2000, rowH: 84, title: "TTFB, LCP i Fully Loaded wg lokalizacji", cName: "do Fully Loaded", desc: geoRows.map((r) => `${r.label} (${r.sub}): TTFB ${fmtMs(r.a)}, LCP ${fmtMs(r.b)}, Fully Loaded ${fmtMs(r.c)}`).join("; ") }),
    net: C.race(netRows, { ...o, max: 30000, step: 5000, rowH: Math.min(84, Math.floor(620 / netRows.length)), limit: 30000, title: "Profile łącza", cName: "do końca ładowania", desc: netRows.map((r) => `${r.label}: TTFB ${fmtMs(r.a)}, LCP ${fmtMs(r.b)}, koniec ${r.cut ? "przerwany po 30 s" : fmtMs(r.c)}`).join("; ") }),
    ...(data.after ? (() => {
      const A = data.after;
      const lc = local.chrome, lc2 = A.local.chrome;
      const baRows = lc.map((r, i) => ({
        label: `Lokalnie · ${{ none: "bez limitu", cable: "Cable", "4g": "4G", "3gfast": "3G Fast" }[r.profile]}`,
        sub: { none: "localhost", cable: "5/1 Mb/s · 28 ms", "4g": "9/9 Mb/s · 170 ms", "3gfast": "1,6 Mb/s · 150 ms" }[r.profile],
        before: { lcp: r.fv.lcpMs, end: r.fv.loadMs }, after: { lcp: lc2[i].fv.lcpMs, end: lc2[i].fv.loadMs },
        hl: r.profile === "3gfast",
      }));
      for (const { before: b, after: a } of A.catchpoint) {
        baRows.push({
          label: `WPT · ${b.connection.split(" (")[0]}`, sub: "Frankfurt · Chrome",
          before: { lcp: b.fv.lcpMs, end: b.fv.totalTimeMs, cut: b.fv.totalTimeMs >= 29500 },
          after: { lcp: a.fv.lcpMs, end: a.fv.totalTimeMs, cut: a.fv.totalTimeMs >= 29500 },
        });
      }
      // prezentacja: 5 najważniejszych wierszy (czytelność z projektora); raport: wszystkie
      if (animate) baRows.splice(0, baRows.length, ...baRows.filter((r) => !/Cable|4G/.test(r.label) || /^WPT/.test(r.label)));
      return {
        bytes: C.bytesSplit(anatomy, A.anatomy, o),
        ba: C.beforeAfter(baRows, { ...o, max: 30000, step: 5000, limit: 30000, rowH: Math.max(64, Math.min(96, Math.floor(480 / baRows.length))), title: "LCP i koniec ładowania przed i po kompresji", cName: "do końca ładowania (load / Fully Loaded)",
          desc: baRows.map((r) => `${r.label}: LCP ${fmtMs(r.before.lcp)} → ${fmtMs(r.after.lcp)}, koniec ${fmtMs(r.before.end)} → ${fmtMs(r.after.end)}`).join("; ") }),
      };
    })() : {}),
    ...(data.krok3 ? (() => {
      const K = data.krok3, D = data.derived, lc = local.chrome, lc2 = data.after.local.chrome, lc3 = K.local.chrome;
      const w3 = K.waterfall;
      const r3 = w3.requests;
      const notes3 = [
        { match: (r) => r.group === "html", at: "end", lx: 1000, ly: 96, lines: [`HTML: ${fmtMs(r3.find((r) => r.group === "html").endMs)}`, "serwer bez sztucznego opóźnienia (było 800 ms)"] },
        { match: (r) => /gallery-01-1600/.test(r.url), at: "end", lx: 980, ly: 220, lines: [`Obraz LCP pobrany po ${fmtMs(D.k3LhImgDone)}`, "preload, CSS w <style>, skrypt z defer"] },
        { match: (r) => r.group === "telemetria", at: "end", lx: 960, ly: 360, lines: ["Telemetria: fetch po load", "nie blokuje już niczego"] },
      ];
      const ltRanges = (w) => w.longTasks.map((t) => [t.startMs, t.startMs + t.durationMs, t.name]);
      const xhr = (w) => { const t = w.requests.find((r) => r.group === "telemetria"); return t && t.endMs < w.lcpMs ? [[t.startMs, t.endMs]] : []; };
      const pathRows = [
        { label: "Zajęcia 7", sub: "baseline", ttfb: wf.requests.find((r) => r.group === "html").endMs, fcp: wf.fcpMs, lcp: wf.lcpMs, load: wf.loadMs, cpu: [...xhr(wf), ...ltRanges(wf)],
          note: `${wf.longTasks.length} długie zadania (${fmtMs(D.longTaskTotalMs)}) i synchroniczny XHR przed pierwszym ekranem` },
        { label: "Kroki 2 + 3", sub: "wszystkie zmiany", hl: true, ttfb: r3.find((r) => r.group === "html").endMs, fcp: w3.fcpMs, lcp: w3.lcpMs, load: w3.loadMs, cpu: ltRanges(w3),
          note: `${w3.longTasks.length ? w3.longTasks.length + " długie zadania" : "0 długich zadań"}: ciężki JS po load, w kawałkach po 10 ms` },
      ];
      const bars = (pairs) => pairs.map(([label, sub, b, a, hl]) => ({ label, sub, hl, before: b, after: a }));
      const lv = (r) => ({ lcp: r.fv.lcpMs, end: r.fv.loadMs });
      const wv = (t) => ({ lcp: t.fv.lcpMs, end: t.fv.totalTimeMs, cut: t.fv.totalTimeMs >= 29500 });
      const browserRows = bars([
        ["Chrome", "lokalnie · bez limitu", lv(lc[0]), lv(lc3[0])],
        ["Edge", "lokalnie · bez limitu", lv(local.msedge[0]), lv(K.local.msedge)],
        ["Firefox", "lokalnie · bez limitu", lv(local.firefox), lv(K.local.firefox)],
        ["WebKit (Safari)", "lokalnie · bez limitu", lv(local.webkit), lv(K.local.webkit), true],
      ]);
      const SUB = { cable: "5/1 Mb/s · 28 ms", "4g": "9/9 Mb/s · 170 ms", "3gfast": "1,6 Mb/s · 150 ms" };
      const netRows3 = bars([1, 2, 3].map((i) => [`Lokalnie · ${{ cable: "Cable", "4g": "4G", "3gfast": "3G Fast" }[lc[i].profile]}`, SUB[lc[i].profile], lv(lc[i]), lv(lc3[i]), i === 3]));
      for (const { before: b, after: a } of K.catchpoint.filter((p) => /Frankfurt/.test(p.after.location)))
        netRows3.push({ label: `WPT · ${b.connection.split(" (")[0]}`, sub: "Frankfurt · Chrome", before: wv(b), after: wv(a) });
      const geoRows3 = K.catchpoint.filter((p) => /Cable/.test(p.after.connection)).map(({ before: b, after: a }) => ({
        label: b.city || b.location.split(",")[0], sub: `${C.fmt.group3(b.distanceKm || 0)}\u00a0km · Cable`, before: wv(b), after: wv(a), hl: b.id === "C3",
      }));
      const A = data.after.lighthouse, L3 = K.lighthouse;
      const score = [
        { label: "LCP", sub: "Chrome, lokalnie, bez limitu", vals: [lc[0].fv.lcpMs, lc2[0].fv.lcpMs, lc3[0].fv.lcpMs], fmt: (v) => fmtS(v), delta: (a, b) => `${(a / b).toFixed(1).replace(".", ",")}× szybciej` },
        { label: "LCP na 3G Fast", sub: "Chrome, lokalnie, 1,6 Mb/s", vals: [lc[3].fv.lcpMs, lc2[3].fv.lcpMs, lc3[3].fv.lcpMs], fmt: (v) => fmtS(v), delta: (a, b) => `−${fmtS(a - b)}` },
        { label: "Waga pierwszego wejścia", sub: "Chrome, CDP", vals: [lc[0].fv.bytes, lc2[0].fv.bytes, lc3[0].fv.bytes], fmt: (v) => fmtMB(v), delta: (a, b) => `−${pct((a - b) / a)}` },
        { label: "Żądania pierwszego wejścia", sub: "do zdarzenia load + 2,5 s", vals: [lc[0].fv.requests, lc2[0].fv.requests, lc3[0].fv.requests], fmt: (v) => String(v), delta: (a, b) => `−${a - b}` },
        { label: "Waga drugiego wejścia", sub: "Repeat View, Chrome", vals: [lc[0].rv.bytes, lc2[0].rv.bytes, lc3[0].rv.bytes], fmt: (v) => (v < 1e5 ? fmtKB(v) : fmtMB(v)), delta: (a, b) => `−${fmtMB(a - b)}` },
        { label: "Lighthouse desktop", sub: "wynik Performance", vals: [A.before.desktop.performanceScore, A.after.desktop.performanceScore, L3.desktop.performanceScore], fmt: (v) => `${v} pkt`, delta: (a, b) => `+${b - a} pkt` },
        { label: "Lighthouse mobile", sub: "Moto G Power, Slow 4G", vals: [A.before.mobile.performanceScore, A.after.mobile.performanceScore, L3.mobile.performanceScore], fmt: (v) => `${v} pkt`, delta: (a, b) => `+${b - a} pkt` },
      ];
      return {
        k3wf: C.waterfall(w3, { ...o, notes: notes3, titleSuffix: " po krokach 2 i 3", top: 56, max: 250, step: 50, tickFmt: (v) => `${v} ms`, fmtT: fmtMs, timeScale: 8, rowH: Math.min(24, Math.floor(470 / r3.length)) }),
        k3path: C.pathCompare(pathRows, { ...o, title: "Ścieżka do głównego obrazu: przed i po",
          desc: pathRows.map((r) => `${r.label}: TTFB ${fmtMs(r.ttfb)}, FCP ${fmtMs(r.fcp)}, LCP ${fmtMs(r.lcp)}, load ${fmtMs(r.load)}; ${r.note}`).join(". ") }),
        k3bytes: C.bytesSplit(anatomy, K.anatomy, { ...o, title: "Bajty pierwszego wejścia: zajęcia 7 i po krokach 2 + 3", beforeLabel: "Zajęcia 7", afterLabel: "Po krokach 2 i 3",
          leaderGroup: "karuzela", leaderText: (b, a) => `Karuzela: ${fmtMB(b)} → ${fmtKB(a)} (lazy)`, braceText: false,
          legend: [["ph-img1", "karuzela: 1 zdjęcie zamiast 12"], ["ph-block", "jQuery i Bootstrap: usunięte"]] }),
        k3cache: C.cacheGrid(w3, { fv: lc3[0].fv, rv: lc3[0].rv }, { ...o, cached: (r) => r.rvBytes === 0,
          desc: `Przy drugim wejściu ${r3.filter((r) => r.rvBytes === 0).length} z ${r3.length} żądań przychodzi z pamięci podręcznej (Cache-Control: max-age / immutable). Bajty: ${fmtMB(lc3[0].fv.bytes)} → ${fmtKB(lc3[0].rv.bytes)}.` }),
        k3browsers: C.beforeAfter(browserRows, { ...o, max: 14000, step: 2000, rowH: 110, title: "LCP i load wg przeglądarki: zajęcia 7 i po krokach 2 + 3", cName: "do zdarzenia load",
          desc: browserRows.map((r) => `${r.label}: LCP ${fmtMs(r.before.lcp)} → ${fmtMs(r.after.lcp)}, load ${fmtMs(r.before.end)} → ${fmtMs(r.after.end)}`).join("; ") }),
        k3net: C.beforeAfter(netRows3, { ...o, max: 30000, step: 5000, limit: 30000, rowH: Math.max(64, Math.min(96, Math.floor(480 / netRows3.length))), title: "Profile łącza: zajęcia 7 i po krokach 2 + 3", cName: "do końca ładowania (load / Fully Loaded)",
          desc: netRows3.map((r) => `${r.label}: LCP ${fmtMs(r.before.lcp)} → ${fmtMs(r.after.lcp)}, koniec ${fmtMs(r.before.end)} → ${fmtMs(r.after.end)}`).join("; ") }),
        ...(geoRows3.length > 1 ? { k3geo: C.beforeAfter(geoRows3, { ...o, max: 16000, step: 2000, rowH: 170, title: "Lokalizacje: zajęcia 7 i po krokach 2 + 3", cName: "do Fully Loaded",
          desc: geoRows3.map((r) => `${r.label}: LCP ${fmtMs(r.before.lcp)} → ${fmtMs(r.after.lcp)}, Fully Loaded ${fmtMs(r.before.end)} → ${fmtMs(r.after.end)}`).join("; ") }) } : {}),
        score: C.scoreboard(["Zajęcia 7", "Krok 2", "Kroki 2 + 3"], score, { ...o, title: "Wszystkie kroki w liczbach",
          desc: score.map((r) => `${r.label}: ${r.vals.map(r.fmt).join(" → ")}`).join("; ") }),
      };
    })() : {}),
    next: C.waterfall(wf, { ...o, highlight: nextHl, notes: [
      { match: (r) => r.group === "telemetria", lx: 470, ly: 340, cls: "anno-zip", lines: [`${fmtKB(data.derived.ownTextBytes)} tekstu`, "Gzip / Brotli"] },
      { match: (r) => r.type === "Script" && r.group === "wlasne", lx: 120, ly: 240, cls: "anno-defer", lines: [`${data.derived.blockingScripts} skryptów w <head>`, "defer"] },
      { match: (r) => /gallery-06-960/.test(r.url), lx: 720, ly: 420, cls: "anno-cache", lines: [`${data.derived.refetchCount} żądań przy każdym wejściu`, "Cache-Control zamiast no-store"] },
    ] }),
  };
}

// ---------- report tables (compact, under each figure) ----------
function tables() {
  const td = (v) => (v == null || v === "" ? `<td class="tbd">n/d</td>` : `<td>${v}</td>`);
  const row = (cells) => `            <tr>${cells.map(td).join("")}</tr>`;
  const table = (head, rows) =>
    `
        <table class="report-table report-table--metrics">
          <thead>
            <tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>
          </thead>
          <tbody>
${rows.join("\n")}
          </tbody>
        </table>
        `;
  const ms = (v) => (v == null ? null : fmtMs(v));
  const mb = (v) => (v == null ? null : fmtMB(v));
  const cpBytes = (t, view) => {
    const r = t.runs.find((x) => x.view === view && x.run === t.medianRun) || t.runs.find((x) => x.view === view);
    return r && r.bytes;
  };
  const cpRow = (t, label, view = "FV") => {
    const v = view === "FV" ? t.fv : t.rv;
    return [label, ms(v.ttfbMs), mb(cpBytes(t, view)), ms(v.lcpMs), ms(v.tbtMs), v.requests, ms(v.docCompleteMs), ms(v.totalTimeMs)];
  };
  const head = ["Test", "TTFB", "Page weight", "LCP", "TBT", "Requests", "Document Complete / Load", "Fully Loaded"];
  const geoRows = [...data.locations.catchpoint].sort((a, b) => a.distanceKm - b.distanceKm)
    .map((t) => row(cpRow(t, `${t.id} · ${t.city} (${C.fmt.group3(t.distanceKm)} km) · Cable`)));
  for (const w of data.locations.instant)
    geoRows.push(row([`${w.id} · ${w.city} · WiFi · 1 przebieg`, ms(w.ttfbMs), mb(w.bytesIn), ms(w.lcpMs), ms(w.tbtMs), w.requests, ms(w.docCompleteMs), ms(w.fullyLoadedMs)]));
  const lc = local.chrome;
  const locRow = (r, label, view = "fv") => [label, ms(r[view].ttfbMs), mb(r[view].bytes), ms(r[view].lcpMs), ms(r[view].longTaskTbtMs), r[view].requests + (r[view].cachedRequests ? ` (${r[view].cachedRequests} z cache)` : ""), ms(r[view].loadMs), null];
  geoRows.push(row(locRow(lc[0], "Lokalnie · Chrome · bez throttlingu")));
  const fvrv = [];
  for (const [r, name] of [[lc[0], "Lokalnie · Chrome · bez throttlingu"], [lc[1], "Lokalnie · Chrome · Cable"]]) {
    fvrv.push(row(locRow(r, `${name} · First View`)));
    fvrv.push(row(locRow(r, `${name} · Repeat View`, "rv")));
  }
  for (const t of data.locations.catchpoint) {
    fvrv.push(row(cpRow(t, `${t.id} · WPT ${t.city} · First View`)));
    fvrv.push(row(cpRow(t, `${t.id} · WPT ${t.city} · Repeat View`, "RV")));
  }
  const br = data.browsers.local.map((b) => row(locRow(b, `Lokalnie · ${{ chrome: "Chrome", msedge: "Edge", firefox: "Firefox", webkit: "WebKit" }[b.browser]} ${b.version.split(".")[0]}`)));
  for (const t of data.browsers.catchpoint) br.push(row(cpRow(t, `${t.id} · WPT Frankfurt · ${t.browser} · Cable`)));
  br.push(row(["Firefox w WebPageTest", null, null, null, null, null, null, null]));
  const net = lc.map((r) => row(locRow(r, `Lokalnie · Chrome · ${r.profileLabel}`)));
  for (const t of data.connections.catchpoint) net.push(row(cpRow(t, `${t.id} · WPT Frankfurt · ${t.device === "Desktop" ? t.browser : t.device} · ${t.connection}`)));
  for (const w of data.connections.instant) net.push(row([`${w.id} · WPT Mediolan · ${w.connection} · 1 przebieg`, ms(w.ttfbMs), w.timedOut ? "ok. 4 MB (niepełne)" : mb(w.bytesIn), ms(w.lcpMs), ms(w.tbtMs), w.requests, w.timedOut ? "nie osiągnięto" : ms(w.docCompleteMs), w.timedOut ? "przerwany po 30 s" : ms(w.fullyLoadedMs)]));
  const out = { geo: table(head, geoRows), fvrv: table(head, fvrv), browsers: table(head, br), net: table(head, net) };
  if (data.after) {
    const A = data.after;
    const k2 = lc.map((r, i) => {
      const a = A.local.chrome[i];
      return row([`Lokalnie · Chrome · ${r.profileLabel}`, `${mb(r.fv.bytes)} → ${mb(a.fv.bytes)}`, `${ms(r.fv.lcpMs)} → ${ms(a.fv.lcpMs)}`, `${ms(r.fv.loadMs)} → ${ms(a.fv.loadMs)}`]);
    });
    for (const b of ["msedge", "firefox", "webkit"]) {
      const r = b === "msedge" ? local.msedge[0] : local[b], a = A.local[b];
      if (r && a) k2.push(row([`Lokalnie · ${{ msedge: "Edge", firefox: "Firefox", webkit: "WebKit" }[b]} · bez throttlingu`, `${mb(r.fv.bytes)} → ${mb(a.fv.bytes)}`, `${ms(r.fv.lcpMs)} → ${ms(a.fv.lcpMs)}`, `${ms(r.fv.loadMs)} → ${ms(a.fv.loadMs)}`]));
    }
    const wpw = (t) => (t.fvMedian.bytes ? mb(t.fvMedian.bytes) : `ok. ${String(t.fv.pageWeight).replace("MB", " MB")} (portal)`);
    for (const { before: b, after: a } of A.catchpoint) {
      const end = (t) => (t.fv.totalTimeMs >= 29500 ? `${ms(t.fv.totalTimeMs)} (limit)` : ms(t.fv.totalTimeMs));
      k2.push(row([`${b.id} → ${a.id} · WPT Frankfurt · ${b.connection}`, `${wpw(b)} → ${wpw(a)}`, `${ms(b.fv.lcpMs)} → ${ms(a.fv.lcpMs)}`, `${end(b)} → ${end(a)}`]));
    }
    const L = A.lighthouse;
    k2.push(row(["Lighthouse desktop · wynik Performance", `${mb(L.before.desktop.totalByteWeight)} → ${mb(L.after.desktop.totalByteWeight)}`, `${ms(L.before.desktop.lcpMs)} → ${ms(L.after.desktop.lcpMs)}`, `${L.before.desktop.performanceScore} → ${L.after.desktop.performanceScore} pkt`]));
    k2.push(row(["Lighthouse mobile · wynik Performance", `${mb(L.before.mobile.totalByteWeight)} → ${mb(L.after.mobile.totalByteWeight)}`, `${ms(L.before.mobile.lcpMs)} → ${ms(L.after.mobile.lcpMs)}`, `${L.before.mobile.performanceScore} → ${L.after.mobile.performanceScore} pkt`]));
    out.krok2 = table(["Test (przed → po)", "Waga strony", "LCP", "Load / Fully Loaded (Lighthouse: wynik)"], k2);
  }
  if (data.krok3) {
    const K = data.krok3, A = data.after;
    const arrow = (f, xs) => xs.map((v) => (v == null ? "n/d" : f(v))).join(" → ");
    const k3 = local.chrome.map((r, i) => {
      const a2 = A.local.chrome[i], a3 = K.local.chrome[i];
      return row([`Lokalnie · Chrome · ${r.profileLabel}`, arrow(mb, [r.fv.bytes, a2.fv.bytes, a3.fv.bytes]), arrow(ms, [r.fv.lcpMs, a2.fv.lcpMs, a3.fv.lcpMs]), arrow(ms, [r.fv.loadMs, a2.fv.loadMs, a3.fv.loadMs])]);
    });
    for (const b of ["msedge", "firefox", "webkit"]) {
      const r = b === "msedge" ? local.msedge[0] : local[b], a2 = A.local[b], a3 = K.local[b];
      if (r && a2 && a3) k3.push(row([`Lokalnie · ${{ msedge: "Edge", firefox: "Firefox", webkit: "WebKit" }[b]} · bez throttlingu`, arrow(mb, [r.fv.bytes, a2.fv.bytes, a3.fv.bytes]), arrow(ms, [r.fv.lcpMs, a2.fv.lcpMs, a3.fv.lcpMs]), arrow(ms, [r.fv.loadMs, a2.fv.loadMs, a3.fv.loadMs])]));
    }
    const c0 = local.chrome[0], c2 = A.local.chrome[0], c3 = K.local.chrome[0];
    k3.push(row(["Lokalnie · Chrome · Repeat View (bez throttlingu)", arrow(mb, [c0.rv.bytes, c2.rv.bytes, c3.rv.bytes]), arrow(ms, [c0.rv.lcpMs, c2.rv.lcpMs, c3.rv.lcpMs]), arrow(ms, [c0.rv.loadMs, c2.rv.loadMs, c3.rv.loadMs])]));
    const k2of = (b) => (A.catchpoint.find((p) => p.before.id === b.id) || {}).after;
    for (const { before: b, after: a } of K.catchpoint) {
      const mid = k2of(b);
      const end = (t) => (t.fv.totalTimeMs >= 29500 ? `${ms(t.fv.totalTimeMs)} (limit)` : ms(t.fv.totalTimeMs));
      const w = (t) => (t.fvMedian.bytes ? mb(t.fvMedian.bytes) : `ok. ${String(t.fv.pageWeight).replace("MB", " MB")}`);
      const chainOf = (f) => [b, mid, a].filter(Boolean).map(f).join(" → ");
      k3.push(row([`${[b.id, mid && mid.id, a.id].filter(Boolean).join(" → ")} · WPT ${b.city || b.location} · ${b.connection}`, chainOf(w), chainOf((t) => ms(t.fv.lcpMs)), chainOf(end)]));
    }
    const L0 = A.lighthouse.before, L2 = A.lighthouse.after, L3 = K.lighthouse;
    k3.push(row(["Lighthouse desktop · wynik Performance (TBT)", arrow(mb, [L0.desktop.totalByteWeight, L2.desktop.totalByteWeight, L3.desktop.totalByteWeight]), arrow(ms, [L0.desktop.lcpMs, L2.desktop.lcpMs, L3.desktop.lcpMs]), `${L0.desktop.performanceScore} → ${L2.desktop.performanceScore} → ${L3.desktop.performanceScore} pkt (TBT ${ms(L3.desktop.tbtMs)})`]));
    k3.push(row(["Lighthouse mobile · wynik Performance (TBT)", arrow(mb, [L0.mobile.totalByteWeight, L2.mobile.totalByteWeight, L3.mobile.totalByteWeight]), arrow(ms, [L0.mobile.lcpMs, L2.mobile.lcpMs, L3.mobile.lcpMs]), `${L0.mobile.performanceScore} → ${L2.mobile.performanceScore} → ${L3.mobile.performanceScore} pkt (TBT ${ms(L3.mobile.tbtMs)})`]));
    out.krok3 = table(["Test (zajęcia 7 → krok 2 → kroki 2 + 3)", "Waga strony", "LCP", "Load / Fully Loaded (Lighthouse: wynik)"], k3);
  }
  return out;
}

// ---------- presentation: template tokens + inline charts ----------
function get(path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), data);
}
const FMT = {
  raw: (v) => String(v),
  n: (v) => C.fmt.group3(v),
  ms: (v) => fmtMs(v),
  s: (v) => fmtS(v),
  mb: (v) => fmtMB(v),
  mb1: (v) => fmtMB(v, 1),
  kb: (v) => fmtKB(v),
  pct1: (v) => pct(v, 1),
};
function render(tpl, chartSet, tableSet) {
  let html = tpl.replace(/\{\{(?:(\w+):)?([\w.]+)\}\}/g, (m, f, p) => {
    const v = get(p);
    if (v == null) throw new Error(`Brak wartości dla ${m}`);
    return (FMT[f || "raw"] || FMT.raw)(v);
  });
  if (tableSet) html = html.replace(/<!-- table:(\w+) -->[\s\S]*?<!-- \/table -->/g, (m, name) => {
    if (!tableSet[name]) throw new Error(`Nieznana tabela ${name}`);
    return `<!-- table:${name} -->${tableSet[name]}<!-- /table -->`;
  });
  html = html.replace(/<!-- chart:(\w+) -->[\s\S]*?<!-- \/chart -->/g, (m, name) => {
    if (!chartSet[name]) throw new Error(`Nieznany wykres ${name}`);
    return `<!-- chart:${name} -->${chartSet[name]}<!-- /chart -->`;
  });
  return html;
}
const PRES = R("reports/zajecia-07/prezentacja");
const animated = charts(true);
fs.writeFileSync(path.join(PRES, "index.html"), render(fs.readFileSync(path.join(PRES, "index.src.html"), "utf8"), animated));

// ---------- report: static charts between markers ----------
const REPORT = R("reports/zajecia-07/2026-12-08-raport-zajecia-7.html");
const staticCharts = charts(false);
const rep = fs.readFileSync(REPORT, "utf8");
if (/<!-- (chart|table):/.test(rep)) fs.writeFileSync(REPORT, render(rep, staticCharts, tables()));

// ---------- normalized Catchpoint results + links (for the report and the e-portal) ----------
fs.writeFileSync(R("results/wpt/catchpoint-2026-12-08.json"), JSON.stringify({ source: "results/wpt/catchpoint-raw.jsonl", tunnel: instant.url, tests: cp }, null, 2));
fs.writeFileSync(R("results/wpt/catchpoint-links.txt"), cp.map((t) => `${t.id} ${t.location} · ${t.browser} · ${t.connection} · ${t.url}`).join("\n") + "\n");

const out = R("reports/zajecia-07/prezentacja/story-data.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 2));
console.log(`story-data.json: ${cp.length} testów Catchpoint, ${reqs.length} żądań w waterfallu, ${anatomy.length} grup wagi`);
