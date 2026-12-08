/**
 * Dopisuje wynik testu Catchpoint (odczytany ze strony wyników) do results/wpt/catchpoint-raw.jsonl.
 * Użycie: node scripts/add-catchpoint-result.js <ID> '<json z ekstraktora>'
 * Format wejścia: { testId, cfg:[device,browser,connection,location,runTime], medianRun,
 *   fvC/rvC:[fcp,lcp,ttfb,startRender,speedIndex,tbt,docComplete,totalTime,requests,pageWeight],
 *   lh, runsCompact:[[run,view,startRender,docComplete,lcp,testComplete,bytes]...] }
 */
const fs = require("fs");
const path = require("path");

const [id, raw] = process.argv.slice(2);
const x = JSON.parse(raw);
const view = (a) =>
  a && {
    fcpMs: a[0], lcpMs: a[1], ttfbMs: a[2], startRenderMs: a[3], speedIndexMs: a[4],
    tbtMs: a[5], docCompleteMs: a[6], totalTimeMs: a[7], requests: a[8], pageWeight: a[9],
  };
const rec = {
  id,
  testId: x.testId,
  url: `https://portal.catchpoint.com/ui/Symphony/InstantTest/Webpage/${x.testId}/Details`,
  device: x.cfg[0],
  browser: x.cfg[1],
  connection: x.cfg[2],
  location: x.cfg[3],
  runTime: x.cfg[4],
  medianBy: "Speed Index",
  medianRun: x.medianRun,
  fv: view(x.fvC),
  rv: view(x.rvC),
  lighthousePerf: x.lh,
  runsCompact: x.runsCompact,
};
const file = path.join(__dirname, "..", "results", "wpt", "catchpoint-raw.jsonl");
const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
const kept = lines.filter((l) => JSON.parse(l).id !== id);
kept.push(JSON.stringify(rec));
fs.writeFileSync(file, kept.join("\n") + "\n");
console.log(`${id}: ${rec.location} · ${rec.browser} · ${rec.connection} — FV LCP ${rec.fv.lcpMs} ms, RV LCP ${rec.rv && rec.rv.lcpMs} ms`);
