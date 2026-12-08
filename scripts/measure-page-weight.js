/**
 * Bramka przed testami: waga strony testowej przy pierwszym wejściu (Chromium, czysty cache,
 * viewport 1350×940, bez przewijania). Kończy się błędem poza zakresem 4,5–5,5 MB.
 *
 * Użycie: npm start (w drugim terminalu), potem npm run measure:weight [-- URL]
 */
const { openSession, navigateAndMeasure } = require("./lib/page-metrics");

const URL_TO_TEST = process.argv[2] || "http://localhost:3001/gallery.html";
const MIN_BYTES = 4.5e6;
const MAX_BYTES = 5.5e6;

async function main() {
  const session = await openSession("chromium", "none");
  try {
    const m = await navigateAndMeasure(session, URL_TO_TEST);
    const rows = [...session.counters.byUrl().entries()].sort((a, b) => b[1] - a[1]);
    console.log(`URL: ${URL_TO_TEST}`);
    console.log("Największe zasoby:");
    for (const [url, bytes] of rows.slice(0, 15)) {
      console.log(`  ${(bytes / 1e3).toFixed(1).padStart(8)} kB  ${url}`);
    }
    console.log(`\nŻądania: ${m.requests}`);
    console.log(`Waga (first view, transferred): ${(m.bytes / 1e6).toFixed(2)} MB (${m.bytes} B)`);
    if (m.bytes < MIN_BYTES || m.bytes > MAX_BYTES) {
      console.error(`Poza zakresem ${MIN_BYTES / 1e6}–${MAX_BYTES / 1e6} MB.`);
      process.exitCode = 1;
    } else {
      console.log("OK — w zakresie ~5 MB.");
    }
  } finally {
    await session.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
