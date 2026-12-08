/**
 * Ręcznie budowane wykresy SVG dla prezentacji i raportu z zajęć 7.
 * Każda funkcja dostaje dane ze story-data.json i zwraca string <svg>.
 *
 * opts.animate = true  → elementy dostają klasy animacji i zmienną --d (opóźnienie, s)
 *                        (prezentacja; style="--d:…" jest dozwolone tylko tam)
 * opts.animate = false → statyczny SVG bez atrybutów style (raport, RULES.md §4)
 *
 * Kolory faz są prawem (te same we wszystkich wykresach):
 *   ph-server  niebieski   czekanie na serwer (HTML, TTFB)
 *   ph-block   pomarańcz   zasoby blokujące renderowanie (CSS/JS)
 *   ph-cpu     czerwony    wątek główny / synchroniczny XHR
 *   ph-paint   zielony     treść na ekranie (FCP/LCP) i wszystko, co oszczędzone
 *   ph-img1..3 atrament    bajty obrazów
 */

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const NB = " ";
const group3 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const fmtMs = (ms) => `${group3(ms)}${NB}ms`;
/** poniżej 1 s w ms, wyżej w s */
const fmtT = (ms) => (ms < 1000 ? fmtMs(ms) : fmtS(ms));
const fmtS = (ms, d = 1) => `${(ms / 1000).toFixed(d).replace(".", ",")}${NB}s`;
const fmtMB = (b, d = 2) => `${(b / 1e6).toFixed(d).replace(".", ",")}${NB}MB`;
const fmtKB = (b) => `${group3(b / 1000)}${NB}kB`;
const pct = (x, d = 0) => `${(x * 100).toFixed(d).replace(".", ",")}%`;
const r1 = (n) => Math.round(n * 10) / 10;

function anim(opts, cls, delay, dur) {
  if (!opts.animate) return "";
  const t = dur != null ? `;--t:${Math.round(dur * 100) / 100}s` : "";
  return ` data-a="${cls}" style="--d:${Math.round(delay * 100) / 100}s${t}"`;
}

let svgSeq = 0;
function svgOpen(w, h, title, desc, extraClass = "") {
  const id = "ch" + ++svgSeq;
  return (
    `<svg class="ch ${extraClass}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMinYMin meet" role="img" aria-labelledby="${id}-t ${id}-d" xmlns="http://www.w3.org/2000/svg">` +
    `<title id="${id}-t">${esc(title)}</title><desc id="${id}-d">${esc(desc)}</desc>`
  );
}

/** Linia odniesienia z etykietą: kolanko od (ax,ay) do (lx,ly). */
function leader(ax, ay, lx, ly, lines, opts, delay, anchor = "start", cls = "") {
  const midX = lx;
  const path = `M${r1(ax)} ${r1(ay)} L${r1(midX)} ${r1(ay)} L${r1(midX)} ${r1(ly)}`;
  const ty = ly + (ly >= ay ? 26 : -12 - (lines.length - 1) * 28);
  const tx = anchor === "end" ? lx + 0 : lx;
  let s = `<g class="ch-anno ${cls}"${anim(opts, "fade", delay)}>`;
  s += `<circle class="ch-dot" cx="${r1(ax)}" cy="${r1(ay)}" r="4"/>`;
  s += `<path class="ch-lead" d="${path}"/>`;
  lines.forEach((t, i) => {
    const cls = i === 0 ? "ch-anno-h" : /\d|defer|Cache-Control|no-store|Gzip|<|\.js|\.css/.test(t) ? "ch-anno-t" : "ch-anno-s";
    s += `<text class="${cls}" x="${r1(tx)}" y="${r1(ty + i * 28)}" text-anchor="${anchor}">${esc(t)}</text>`;
  });
  return s + "</g>";
}

function axisX(x0, x1, y, max, step, opts, { fmt = (v) => fmtS(v, 0), gridTop = null, labelEvery = 1 } = {}) {
  const sx = (v) => x0 + (v / max) * (x1 - x0);
  let s = `<g class="ch-axis">`;
  let i = 0;
  for (let v = 0; v <= max + 1e-9; v += step, i++) {
    const x = sx(v);
    if (gridTop != null) s += `<line class="ch-grid" x1="${r1(x)}" x2="${r1(x)}" y1="${gridTop}" y2="${y}"/>`;
    s += `<line class="ch-tick" x1="${r1(x)}" x2="${r1(x)}" y1="${y}" y2="${y + 8}"/>`;
    if (i % labelEvery === 0) s += `<text class="ch-tick-l" x="${r1(x)}" y="${y + 34}" text-anchor="middle">${esc(fmt(v))}</text>`;
  }
  s += `<line class="ch-base" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/>`;
  return s + "</g>";
}

const GROUP_CLASS = {
  html: "ph-server",
  wlasne: "ph-block",
  cdn: "ph-block",
  ikony: "ph-block2",
  telemetria: "ph-cpu",
  karuzela: "ph-img1",
  plakaty: "ph-img2",
  galeria: "ph-img3",
  inne: "ph-muted",
};

// ---------------------------------------------------------------- 1. waterfall
function waterfall(wf, opts = {}) {
  const W = 1600, x0 = 30, x1 = 1570, top = opts.top || 20, rowH = opts.rowH || 9, max = opts.max || 7000, step = opts.step || 1000;
  const fT = opts.fmtT || fmtS;
  const sx = (v) => x0 + (v / max) * (x1 - x0);
  const reqs = [...wf.requests].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const axisY = top + reqs.length * rowH + 14;
  const H = axisY + 46;
  const hl = opts.highlight || null; // { [group]: 'zip'|'cache' }
  let s = svgOpen(
    W, H,
    `Waterfall: ${reqs.length} żądań strony /gallery.html${opts.titleSuffix || ""}`,
    `Każdy pasek to jedno żądanie (Lighthouse, desktop, first view). HTML kończy się po ${fmtMs(wf.ttfbMs)}, pierwsza treść i główny obraz na ekranie (FCP = LCP) po ${fmtMs(wf.lcpMs)}, zdarzenie load w ${fmtMs(wf.loadMs)}.`,
    "ch-waterfall" + (hl ? " is-hl" : "")
  );
  s += axisX(x0, x1, axisY, max, step, opts, { gridTop: top - 10, ...(opts.tickFmt ? { fmt: opts.tickFmt } : {}) });
  const speed = opts.timeScale || 0.32; // 1 s strony = 0,32 s animacji
  reqs.forEach((r, i) => {
    const y = top + i * rowH;
    const w = Math.max(3, sx(r.endMs) - sx(r.startMs));
    let cls = GROUP_CLASS[r.group] || "ph-muted";
    if (hl) {
      const h = typeof hl === "function" ? hl(r) : hl[r.group];
      cls += h ? ` hl-${h}` : " hl-off";
    }
    s += `<rect class="ch-bar ${cls}" x="${r1(sx(r.startMs))}" y="${y}" width="${r1(w)}" height="${rowH - 2}" rx="1.5"${anim(opts, "grow", 0.2 + (r.startMs / 1000) * speed)}><title>${esc(r.name)} · ${fmtMs(r.startMs)} → ${fmtMs(r.endMs)} · ${fmtKB(r.bytes)}</title></rect>`;
  });
  // markers
  const mk = (v, label, cls, d) =>
    `<g class="ch-mark ${cls}"${anim(opts, "fade", d)}><line x1="${r1(sx(v))}" x2="${r1(sx(v))}" y1="${top - 12}" y2="${axisY}"/>` +
    `<text x="${r1(sx(v)) + 8}" y="${opts.top ? top - 22 : top + 6}">${esc(label)}</text></g>`;
  if (!hl) {
    const same = Math.abs(wf.lcpMs - wf.fcpMs) < 50;
    const withLoad = Math.abs(wf.loadMs - wf.lcpMs) < (opts.max ? opts.max / 14 : 500);
    if (!same) s += mk(wf.fcpMs, `FCP ${fT(wf.fcpMs)}`, "mk-ink", 0.2 + (wf.fcpMs / 1000) * speed).replace(`x="${r1(sx(wf.fcpMs)) + 8}"`, `x="${r1(sx(wf.fcpMs)) - 8}" text-anchor="end"`);
    s += mk(wf.lcpMs, (same ? `FCP = LCP ${fT(wf.lcpMs)}` : `LCP ${fT(wf.lcpMs)}`) + (withLoad ? ` · load ${fT(wf.loadMs)}` : ""), "mk-paint", 0.2 + (wf.lcpMs / 1000) * speed);
    if (!withLoad) s += mk(wf.loadMs, `load ${fT(wf.loadMs)}`, "mk-ink", 0.2 + (wf.loadMs / 1000) * speed);
  }
  // annotations (lower-left empty triangle)
  const rowOf = (pred) => reqs.findIndex(pred);
  const yc = (i) => top + i * rowH + (rowH - 2) / 2;
  const notes = opts.notes || [];
  for (const n of notes) {
    const i = rowOf((r) => n.match(r));
    if (i < 0) continue;
    const r = reqs[i];
    const ax = n.at === "end" ? sx(r.endMs) : sx(r.startMs) + (sx(r.endMs) - sx(r.startMs)) / 2;
    s += leader(ax, yc(i) + (n.dy || 0), n.lx, n.ly, n.lines, opts, n.d ?? 0.2 + (r.startMs / 1000) * speed + 0.3, n.anchor, n.cls);
  }
  return s + "</svg>";
}

// ---------------------------------------------------------------- 2. waffle
function waffle(anatomy, total, opts = {}) {
  const W = 1600, H = 660, cell = 56, gap = 6, cols = 10, ox = 40, oy = 20;
  // largest-remainder allocation into 100 cells
  const raw = anatomy.map((a) => (a.bytes / total) * 100);
  const n = raw.map(Math.floor);
  let left = 100 - n.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { n[i]++; left--; } });
  let s = svgOpen(W, H, "Z czego składa się 4,9 MB", `Siatka 100 kwadratów, każdy to 1% bajtów strony (${fmtKB(total / 100)}). ` + anatomy.map((a) => `${a.label}: ${fmtKB(a.bytes)} (${pct(a.bytes / total, 1)})`).join("; "), "ch-waffle");
  let k = 0;
  const firstCell = {};
  const lastCell = {};
  anatomy.forEach((a, gi) => {
    for (let j = 0; j < n[gi]; j++, k++) {
      const c = k % cols, rI = Math.floor(k / cols);
      const x = ox + c * (cell + gap), y = oy + rI * (cell + gap);
      if (!(a.group in firstCell)) firstCell[a.group] = [x, y];
      lastCell[a.group] = [x, y];
      s += `<rect class="ch-cell ${n[gi] < 2 ? "ph-muted" : GROUP_CLASS[a.group] || "ph-muted"}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3"${anim(opts, "pop", 0.15 + k * 0.022)}/>`;
    }
  });
  // legend with leader lines — only groups ≥ 1 cell, then a "reszta" line
  const gx = ox + cols * (cell + gap) + 40; // 660
  const shown = anatomy.filter((a, i) => n[i] >= 2);
  const rest = anatomy.filter((a, i) => n[i] < 2);
  const legendTop = 34, step = Math.min(118, Math.floor((H - 110) / shown.length));
  shown.forEach((a, i) => {
    const [cx, cy] = lastCell[a.group];
    const ly = legendTop + i * step;
    const ax = ox + cols * (cell + gap) + 4, ay = cy + cell / 2;
    const d = 0.15 + anatomy.slice(0, anatomy.indexOf(a) + 1).reduce((acc, _, j) => acc + n[j], 0) * 0.022;
    s += `<g class="ch-anno"${anim(opts, "fade", d)}>` +
      `<rect class="${GROUP_CLASS[a.group]}" x="${gx + 6}" y="${ly}" width="22" height="22" rx="3"/>` +
      `<text class="ch-big" x="${gx + 44}" y="${ly + 22}">${esc(pct(a.bytes / total))}</text>` +
      `<text class="ch-anno-h" x="${gx + 190}" y="${ly + 4}">${esc(a.label)}</text>` +
      `<text class="ch-anno-t" x="${gx + 190}" y="${ly + 36}">${esc(fmtKB(a.bytes))} · ${a.count} ${a.count === 1 ? "plik" : a.count < 5 ? "pliki" : "plików"}</text></g>`;
  });
  const restBytes = rest.reduce((a, b) => a + b.bytes, 0);
  const ly = legendTop + shown.length * step;
  s += `<g class="ch-anno"${anim(opts, "fade", 2.6)}><rect class="ph-muted" x="${gx + 6}" y="${ly - 4}" width="22" height="22" rx="3"/><text class="ch-anno-t" x="${gx + 44}" y="${ly + 14}">Reszta (${esc(rest.map((r) => r.label.split(" ")[0]).join(", "))}): ${esc(fmtKB(restBytes))} · ${esc(pct(restBytes / total, 1))}</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 3. blocking chain
function chain(wf, opts = {}) {
  const W = 1600, H = 660, x0 = 330, x1 = 1570, max = 5500, top = 30, laneH = 74;
  const sx = (v) => x0 + (v / max) * (x1 - x0);
  const R = wf.requests;
  const span = (pred) => {
    const xs = R.filter(pred);
    return [Math.min(...xs.map((r) => r.startMs)), Math.max(...xs.map((r) => r.endMs))];
  };
  const html = span((r) => r.group === "html");
  const css = span((r) => r.type === "Stylesheet");
  const js = span((r) => r.type === "Script");
  const xhr = span((r) => r.group === "telemetria");
  const lcpImg = span((r) => /gallery-01-1600/.test(r.url));
  const lt = wf.longTasks.map((t) => [t.startMs, t.startMs + t.durationMs, t.name]);
  const lanes = [
    { label: "HTML (serwer)", cls: "ph-server", bars: [html], note: `${fmtMs(html[1])} czekania` },
    { label: "CSS blokujące", cls: "ph-block", bars: [css], note: `${R.filter((r) => r.type === "Stylesheet").length} arkuszy, do ${fmtMs(css[1])}` },
    { label: "JS blokujące", cls: "ph-block", bars: [js], note: `${R.filter((r) => r.type === "Script").length} skryptów, do ${fmtMs(js[1])}` },
    { label: "Telemetria XHR", cls: "ph-cpu", bars: [xhr], note: `synchronicznie, ${fmtKB(R.find((r) => r.group === "telemetria").bytes)}` },
    { label: "Wątek główny", cls: "ph-cpu", bars: lt.map((t) => [t[0], t[1]]), note: `${fmtMs(lt.reduce((a, t) => a + t[1] - t[0], 0))} zajęty`, inside: true },
    { label: "Obraz LCP", cls: "ph-img1", bars: [lcpImg], note: `pobrany`, inside: true },
  ];
  let s = svgOpen(W, H, "Łańcuch blokad przed wyświetleniem strony", `HTML ${fmtMs(html[1])}, CSS do ${fmtMs(css[1])}, JS do ${fmtMs(js[1])}, synchroniczny XHR ${fmtMs(xhr[0])}–${fmtMs(xhr[1])}, długie zadania ${lt.map((t) => `${t[2]} ${fmtMs(t[0])}–${fmtMs(t[1])}`).join(", ")}. Obraz LCP pobrany w ${fmtMs(lcpImg[1])}, wyświetlony po ${fmtMs(wf.lcpMs)}.`, "ch-chain");
  const axisY = top + lanes.length * laneH + 50;
  s += axisX(x0, x1, axisY, max, 500, opts, { gridTop: top - 16, labelEvery: 2 });
  const speed = 0.42;
  lanes.forEach((ln, i) => {
    const y = top + i * laneH;
    s += `<text class="ch-lane-l" x="${x0 - 24}" y="${y + 36}" text-anchor="end">${esc(ln.label)}</text>`;
    ln.bars.forEach(([a, b], j) => {
      s += `<rect class="ch-bar ${ln.cls}" x="${r1(sx(a))}" y="${y + 10}" width="${r1(Math.max(4, sx(b) - sx(a)))}" height="${laneH - 34}" rx="3"${anim(opts, "grow", 0.2 + (a / 1000) * speed)}/>`;
    });
    const end = Math.max(...ln.bars.map((b) => b[1]));
    if (ln.inside) s += `<text class="ch-in ch-in-s"${anim(opts, "fade", 0.3 + (end / 1000) * speed)} x="${r1(sx(end)) - 14}" y="${y + 37}" text-anchor="end">${esc(ln.note)}</text>`;
    else s += `<text class="ch-bar-l"${anim(opts, "fade", 0.3 + (end / 1000) * speed)} x="${r1(sx(end)) + 12}" y="${y + 37}">${esc(ln.note)}</text>`;
  });
  // the gap: image downloaded → painted
  const gy = top + 5 * laneH + 64;
  const gd = 0.4 + (wf.lcpMs / 1000) * speed;
  s += `<g class="ch-gap"${anim(opts, "fade", gd)}>` +
    `<line class="ch-gap-l" x1="${r1(sx(lcpImg[1]))}" x2="${r1(sx(wf.lcpMs))}" y1="${gy}" y2="${gy}"/>` +
    `<text class="ch-gap-t" x="${r1(sx(lcpImg[1]) + 16)}" y="${gy + 40}">czeka ${esc(fmtS(wf.lcpMs - lcpImg[1]))} na wyświetlenie</text></g>`;
  s += `<g class="ch-mark mk-paint"${anim(opts, "fade", gd)}><line x1="${r1(sx(wf.lcpMs))}" x2="${r1(sx(wf.lcpMs))}" y1="${top - 16}" y2="${axisY}"/>` +
    `<text x="${r1(sx(wf.lcpMs)) - 10}" y="${top - 2}" text-anchor="end">FCP = LCP ${esc(fmtS(wf.lcpMs))}</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 4. TBT paradox
function tbt(wf, local, opts = {}) {
  const W = 1600, H = 560, x0 = 40, x1 = 1570, max = 7000, y = 150, h = 220;
  const sx = (v) => x0 + (v / max) * (x1 - x0);
  const lt = wf.longTasks;
  const total = lt.reduce((a, t) => a + t.durationMs, 0);
  let s = svgOpen(W, H, "TBT = 0 ms mimo 2,7 s długich zadań", `Długie zadania (${lt.map((t) => `${t.name} ${fmtMs(t.durationMs)}`).join(", ")}) kończą się przed FCP (${fmtMs(wf.fcpMs)}). Total Blocking Time liczy tylko blokady między FCP a TTI, więc wynosi 0 ms.`, "ch-tbt");
  s += axisX(x0, x1, y + h + 30, max, 1000, opts, { gridTop: y - 70 });
  const fx = sx(wf.fcpMs);
  // TBT window
  s += `<g${anim(opts, "fade", 2.2)}><rect class="ch-window" x="${r1(fx)}" y="${y - 6}" width="${r1(sx(wf.loadMs) - fx)}" height="${h + 12}" rx="4"/>` +
    `<text class="ch-window-t" x="${r1(fx + (sx(wf.loadMs) - fx) / 2)}" y="${y + h / 2 - 8}" text-anchor="middle">okno TBT</text>` +
    `<text class="ch-window-t" x="${r1(fx + (sx(wf.loadMs) - fx) / 2)}" y="${y + h / 2 + 34}" text-anchor="middle">FCP → TTI: 0${NB}ms</text></g>`;
  s += `<rect class="ch-lane" x="${x0}" y="${y}" width="${r1(fx - x0)}" height="${h}" rx="4"/>`;
  lt.forEach((t, i) => {
    const a = sx(t.startMs), b = sx(t.startMs + t.durationMs);
    s += `<rect class="ch-bar ph-cpu" x="${r1(a)}" y="${y}" width="${r1(b - a)}" height="${h}" rx="3"${anim(opts, "grow", 0.3 + i * 0.7)}/>`;
    s += `<text class="ch-in"${anim(opts, "fade", 0.6 + i * 0.7)} x="${r1(a + 18)}" y="${y + 92}">${esc(t.name)}</text>` +
      `<text class="ch-in ch-in-v"${anim(opts, "fade", 0.6 + i * 0.7)} x="${r1(a + 18)}" y="${y + 140}">${esc(fmtMs(t.durationMs))}</text>`;
  });
  s += `<g class="ch-mark mk-paint"${anim(opts, "fade", 1.8)}><line x1="${r1(fx)}" x2="${r1(fx)}" y1="${y - 70}" y2="${y + h + 30}"/>` +
    `<text x="${r1(fx) + 10}" y="${y - 50}">FCP ${esc(fmtS(wf.fcpMs))}</text></g>`;
  const a0 = sx(lt[lt.length - 1].startMs);
  s += `<g class="ch-anno"${anim(opts, "fade", 1.5)}><path class="ch-brace" d="M${r1(sx(lt[1].startMs < lt[0].startMs ? lt[1].startMs : lt[0].startMs))} ${y - 22} L${r1(sx(lt[0].startMs + lt[0].durationMs))} ${y - 22}"/>` +
    `<text class="ch-anno-h" x="${r1(sx(Math.min(...lt.map((t) => t.startMs))))}" y="${y - 36}">${esc(fmtMs(total))} wątek główny zajęty</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 5. cache grid (FV vs RV)
function cacheGrid(wf, rv, opts = {}) {
  const W = 1600, H = 560, cols = 18, cell = 34, gap = 6;
  const reqs = [...wf.requests].sort((a, b) => a.startMs - b.startMs);
  const cached = opts.cached || ((r) => r.group === "cdn" || r.group === "ikony");
  const savedBytes = rv.fv.bytes - rv.rv.bytes;
  let s = svgOpen(W, H, "First View vs Repeat View", opts.desc || `Przy drugim wejściu z pamięci podręcznej przychodzi tylko ${reqs.filter(cached).length} z ${reqs.length} żądań (biblioteki z CDN). Bajty: ${fmtMB(rv.fv.bytes)} → ${fmtMB(rv.rv.bytes)} (−${pct(savedBytes / rv.fv.bytes, 1)}). Własny serwer wysyła Cache-Control: no-store.`, "ch-cache");
  const grid = (ox, oy, isRv, d0) => {
    let g = "";
    reqs.forEach((r, i) => {
      const x = ox + (i % cols) * (cell + gap), y = oy + Math.floor(i / cols) * (cell + gap);
      const c = isRv && cached(r) ? "ch-saved" : GROUP_CLASS[r.group] || "ph-muted";
      g += `<rect class="ch-cell ${c}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3"${anim(opts, "pop", d0 + i * 0.018)}><title>${esc(r.name)}${isRv ? (cached(r) ? ": z cache" : ": pobrane ponownie") : ""}</title></rect>`;
    });
    return g;
  };
  const gw = cols * (cell + gap) - gap; // 714
  const ox1 = 40, ox2 = W - 40 - gw, oy = 70;
  s += `<text class="ch-h" x="${ox1}" y="40">Pierwsze wejście · ${reqs.length} żądań</text>`;
  s += grid(ox1, oy, false, 0.1);
  s += `<text class="ch-h"${anim(opts, "fade", 1.2)} x="${ox2}" y="40">Drugie wejście · ${reqs.filter(cached).length} z cache</text>`;
  s += grid(ox2, oy, true, 1.2);
  // bytes bar
  const by = 300, bx0 = 40, bx1 = W - 40, bw = bx1 - bx0;
  const sb = (b) => bx0 + (b / rv.fv.bytes) * bw;
  s += `<text class="ch-lane-l" x="${bx0}" y="${by - 16}">Bajty pierwszego wejścia · ${esc(fmtMB(rv.fv.bytes))}</text>`;
  s += `<rect class="ch-bar ph-img2" x="${bx0}" y="${by}" width="${bw}" height="52" rx="3"${anim(opts, "grow", 0.4)}/>`;
  const y2 = by + 140;
  s += `<text class="ch-lane-l"${anim(opts, "fade", 2.0)} x="${bx0}" y="${y2 - 16}">Bajty drugiego wejścia · ${esc(rv.rv.bytes < 1e5 ? fmtKB(rv.rv.bytes) : fmtMB(rv.rv.bytes))}</text>`;
  s += `<rect class="ch-bar ph-img2" x="${bx0}" y="${y2}" width="${r1(Math.max(4, sb(rv.rv.bytes) - bx0))}" height="52" rx="3"${anim(opts, "grow", 2.0)}/>`;
  s += `<rect class="ch-saved" x="${r1(sb(rv.rv.bytes) + 4)}" y="${y2}" width="${r1(bx1 - sb(rv.rv.bytes) - 4)}" height="52" rx="3"${anim(opts, "fade", 2.8)}/>`;
  s += `<g class="ch-anno"${anim(opts, "fade", 3.0)}><text class="ch-big ch-paint-t" x="${bx1}" y="${y2 + 104}" text-anchor="end">−${esc(fmtKB(savedBytes))} · −${esc(pct(savedBytes / rv.fv.bytes, 1))}</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 6. dumbbell (browsers)
function dumbbell(groups, opts = {}) {
  // groups: [{ title, rows:[{label, a, b, aLabel?, bLabel?}] }]
  const W = 1600, x0 = 330, x1 = 1520, rowH = 66, gapH = 74;
  const max = opts.max || 14000;
  const sx = (v) => x0 + (v / max) * (x1 - x0);
  const nRows = groups.reduce((a, g) => a + g.rows.length, 0);
  const H = 40 + nRows * rowH + groups.length * gapH + 120;
  let s = svgOpen(W, H, opts.title || "LCP i koniec ładowania", opts.desc || "", "ch-dumbbell");
  let y = 20;
  let k = 0;
  const axisY = H - 110;
  s += axisX(x0, x1, axisY, max, 2000, opts, { gridTop: 10 });
  for (const g of groups) {
    y += gapH;
    s += `<text class="ch-h" x="${x0 - 300}" y="${y - 24}">${esc(g.title)}</text>`;
    for (const r of g.rows) {
      const cy = y + rowH / 2 - 8;
      const d = 0.3 + k * 0.25;
      s += `<text class="ch-lane-l" x="${x0 - 24}" y="${cy + 9}" text-anchor="end">${esc(r.label)}</text>`;
      s += `<line class="ch-db-line${r.hl ? " is-hl" : ""}" x1="${r1(sx(r.a))}" x2="${r1(sx(r.b))}" y1="${cy}" y2="${cy}"${anim(opts, "grow", d + 0.2)}/>`;
      s += `<circle class="ch-db-b${r.hl ? " is-hl" : ""}" cx="${r1(sx(r.b))}" cy="${cy}" r="12"${anim(opts, "pop", d + 0.6)}/>`;
      s += `<circle class="ch-db-a" cx="${r1(sx(r.a))}" cy="${cy}" r="9"${anim(opts, "pop", d + 0.7)}/>`;
      s += `<text class="ch-val"${anim(opts, "fade", d + 0.7)} x="${r1(sx(r.b)) + 24}" y="${cy + 8}">${esc(fmtS(r.b))}</text>`;
      y += rowH;
      k++;
    }
  }
  s += `<g class="ch-legend"><circle class="ch-db-a" cx="${x0}" cy="${H - 8}" r="9"/><text x="${x0 + 18}" y="${H - 1}">LCP (główny obraz na ekranie)</text>` +
    `<circle class="ch-db-b" cx="${x0 + 380}" cy="${H - 8}" r="9"/><text x="${x0 + 398}" y="${H - 1}">${esc(opts.bName || "koniec ładowania")}</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 7. race (locations / connections)
function race(rows, opts = {}) {
  // rows: [{label, sub, a (TTFB), b (LCP), c (end), hl, cut}]
  const hasDelta = rows.some((r) => r.delta);
  const W = 1600, x0 = 360, x1 = hasDelta ? 1290 : 1500, rowH = opts.rowH || 78, top = 30;
  const max = opts.max || 30000;
  const sx = (v) => x0 + (Math.min(v, max) / max) * (x1 - x0);
  const H = top + rows.length * rowH + 110;
  let s = svgOpen(W, H, opts.title || "", opts.desc || "", "ch-race");
  const axisY = top + rows.length * rowH + 6;
  s += axisX(x0, x1, axisY, max, opts.step || 5000, opts, { gridTop: top - 16, fmt: (v) => fmtS(v, 0) });
  if (opts.limit) {
    s += `<g class="ch-mark mk-cpu"><line x1="${r1(sx(opts.limit))}" x2="${r1(sx(opts.limit))}" y1="${top - 16}" y2="${axisY}"/><text x="${r1(sx(opts.limit)) - 8}" y="${top - 2}" text-anchor="end">limit testu WPT 30${NB}s</text></g>`;
  }
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const d = 0.2 + i * 0.18;
    const bh = rowH - 30;
    s += `<text class="ch-lane-l${r.bad ? " is-bad" : r.hl ? " is-hl" : ""}" x="${x0 - 24}" y="${y + bh / 2 + 2}" text-anchor="end">${esc(r.label)}</text>`;
    if (r.sub) s += `<text class="ch-lane-s" x="${x0 - 24}" y="${y + bh / 2 + 30}" text-anchor="end">${esc(r.sub)}</text>`;
    const dur = opts.duration || 2.2;
    const sd = (v) => d + (Math.min(v, max) / max) * dur;
    if (r.c != null) s += `<rect class="ch-bar ch-tail${r.cut ? " is-cut" : ""}" x="${x0}" y="${y + 6}" width="${r1(sx(r.c) - x0)}" height="${bh}" rx="3"${anim(opts, "race", d, dur * Math.min(r.c, max) / max)}/>`;
    if (r.b != null) s += `<rect class="ch-bar ph-paint is-lbl" x="${x0}" y="${y + 6}" width="${r1(sx(r.b) - x0)}" height="${bh}" rx="3"${anim(opts, "race", d, dur * r.b / max)}/>`;
    if (r.a != null) s += `<rect class="ch-bar ph-server" x="${x0}" y="${y + 6}" width="${r1(sx(r.a) - x0)}" height="${bh}" rx="3"${anim(opts, "race", d, dur * r.a / max)}/>`;
    if (r.b != null) s += `<text class="ch-in ch-in-s"${anim(opts, "fade", sd(r.b))} x="${r1(sx(r.b)) - 10}" y="${y + bh / 2 + 15}" text-anchor="end">${esc(fmtS(r.b))}</text>`;
    if (r.c != null) s += r.cut
      ? `<text class="ch-val ch-cpu-t"${anim(opts, "fade", sd(r.c))} x="${r1(sx(r.c)) - 14}" y="${y + bh / 2 + 15}" text-anchor="end">${esc(r.cutLabel || "przerwany")}</text>`
      : `<text class="ch-val"${anim(opts, "fade", sd(r.c))} x="${r1(sx(r.c)) + 12}" y="${y + bh / 2 + 15}">${esc(fmtS(r.c))}</text>`;
    if (r.delta) s += `<text class="ch-delta${r.ref ? " is-ref" : ""}"${anim(opts, "fade", sd(r.c || r.b) + 0.2)} x="${W - 10}" y="${y + bh / 2 + 15}" text-anchor="end">${esc(r.delta)}</text>`;
  });
  const ly = H - 14;
  s += `<g class="ch-legend"><rect class="ph-server" x="${x0}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 32}" y="${ly}">TTFB</text>` +
    `<rect class="ph-paint is-lbl" x="${x0 + 150}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 182}" y="${ly}">LCP</text>` +
    `<rect class="ch-tail" x="${x0 + 280}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 312}" y="${ly}">${esc(opts.cName || "do końca ładowania")}</text></g>`;
  return s + "</svg>";
}


// ---------------------------------------------------------------- 10. bytes before/after (krok 2)
/**
 * Dwa paski skumulowane: bajty pierwszego wejścia przed i po kompresji, w tych samych kolorach grup.
 * Grupy tekstowe stoją na końcu paska, więc oszczędność widać jako przerywane pole po prawej.
 */
function bytesSplit(before, after, opts = {}) {
  const W = 1600, H = 470, x0 = 40, x1 = 1560, bh = 74;
  const order = ["karuzela", "plakaty", "galeria", "ikony", "cdn", "inne", "html", "wlasne", "telemetria"];
  const tot = (a) => a.reduce((s, g) => s + g.bytes, 0);
  const tb = tot(before), ta = tot(after);
  const sx = (b) => x0 + (b / tb) * (x1 - x0);
  const get = (a, g) => (a.find((x) => x.group === g) || { bytes: 0 }).bytes;
  const text = ["html", "wlasne", "telemetria"];
  let s = svgOpen(W, H, opts.title || "Bajty pierwszego wejścia przed i po kompresji",
    `Przed: ${fmtMB(tb)}, po: ${fmtMB(ta)} (−${pct((tb - ta) / tb, 1)}). ` +
    order.map((g) => `${g}: ${fmtKB(get(before, g))} → ${fmtKB(get(after, g))}`).join("; "), "ch-bytes");
  const bar = (a, y, d0, label, total) => {
    let x = x0, out = `<text class="ch-lane-l"${anim(opts, "fade", d0)} x="${x0}" y="${y - 18}">${esc(label)} · ${esc(fmtMB(total))}</text>`;
    order.forEach((g, i) => {
      const w = (get(a, g) / tb) * (x1 - x0);
      if (w <= 0) return;
      out += `<rect class="ch-bar ${GROUP_CLASS[g] || "ph-muted"}" x="${r1(x)}" y="${y}" width="${r1(Math.max(w - 2, 1))}" height="${bh}" rx="2"${anim(opts, "grow", d0 + i * 0.08)}/>`;
      x += w;
    });
    return out;
  };
  const y1 = 70, y2 = 250;
  s += bar(before, y1, 0.1, opts.beforeLabel || "Przed (zajęcia 7)", tb);
  s += bar(after, y2, 1.0, opts.afterLabel || "Po kroku 2: Brotli", ta);
  // saved box on the "after" bar
  const xs = sx(ta);
  s += `<rect class="ch-saved" x="${r1(xs + 3)}" y="${y2}" width="${r1(x1 - xs - 3)}" height="${bh}" rx="3"${anim(opts, "fade", 2.0)}/>`;
  s += `<g class="ch-anno"${anim(opts, "fade", 2.3)}><text class="ch-big ch-paint-t" x="${x1}" y="${y2 + bh + 74}" text-anchor="end">−${esc(fmtKB(tb - ta))} · −${esc(pct((tb - ta) / tb, 1))}</text></g>`;
  const short = (v) => (v < 1000 ? group3(v) + NB + "B" : fmtKB(v));
  if (opts.leaderGroup) {
    // leader from one segment of the "before" bar (krok 3: karuzela)
    const g = opts.leaderGroup;
    const gStart = sx(order.slice(0, order.indexOf(g)).reduce((a, k) => a + get(before, k), 0));
    const tx = gStart + (get(before, g) / tb) * (x1 - x0) / 2;
    s += `<g class="ch-anno"${anim(opts, "fade", 1.6)}><circle class="ch-dot" cx="${r1(tx)}" cy="${y1 + bh / 2}" r="5"/>` +
      `<path class="ch-lead" d="M${r1(tx)} ${y1 + bh / 2} L${r1(tx)} ${y1 - 46} L${r1(tx + 30)} ${y1 - 46}"/>` +
      `<text class="ch-anno-h" x="${r1(tx + 40)}" y="${y1 - 38}">${esc(opts.leaderText(get(before, g), get(after, g)))}</text></g>`;
  } else {
    // leader from the telemetry segment of the "before" bar
    const tStart = sx(tb - get(before, "telemetria"));
    const tx = (tStart + x1) / 2;
    const tA = get(after, "telemetria");
    s += `<g class="ch-anno"${anim(opts, "fade", 1.6)}><circle class="ch-dot" cx="${r1(tx)}" cy="${y1 + bh / 2}" r="5"/>` +
      `<path class="ch-lead" d="M${r1(tx)} ${y1 + bh / 2} L${r1(tx)} ${y1 - 46} L${r1(tx - 30)} ${y1 - 46}"/>` +
      `<text class="ch-anno-h" x="${r1(tx - 40)}" y="${y1 - 38}" text-anchor="end">Telemetria: ${esc(fmtKB(get(before, "telemetria")))} → ${esc(short(tA))}</text></g>`;
  }
  if (opts.braceText !== false) {
    // what did not shrink
    const img = ["karuzela", "plakaty", "galeria"].reduce((a, g) => a + get(after, g), 0);
    s += `<g class="ch-anno"${anim(opts, "fade", 2.6)}><path class="ch-brace is-ink" d="M${x0} ${y2 + bh + 22} L${r1(sx(img))} ${y2 + bh + 22}"/>` +
      `<text class="ch-anno-t" x="${x0}" y="${y2 + bh + 58}">Obrazy WebP: ${esc(fmtMB(img))}, kompresja ich nie zmienia</text></g>`;
  }
  const textB = text.reduce((a, g) => a + get(before, g), 0), textA = text.reduce((a, g) => a + get(after, g), 0);
  const legend = opts.legend || [["ph-cpu", `tekst z naszego serwera: ${fmtKB(textB)} → ${fmtKB(textA)}`], ["ph-block2", "CDN i ikony: skompresowane już wcześniej"]];
  s += `<g class="ch-legend">` + legend.map(([cls, t], i) => `<rect class="${cls}" x="${x0 + i * 640}" y="${H - 26}" width="22" height="22" rx="3"/><text x="${x0 + i * 640 + 32}" y="${H - 8}">${esc(t)}</text>`).join("") + `</g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 11. time before/after (krok 2)
/** rows: [{label, sub, before:{lcp,end,cut}, after:{lcp,end,cut}, hl}] — dwa cienkie paski na wiersz. */
function beforeAfter(rows, opts = {}) {
  const W = 1600, x0 = 360, x1 = 1330, rowH = opts.rowH || 96, top = 30, bh = Math.min(26, Math.floor((rowH - 16) / 2));
  const max = opts.max || 30000;
  const sx = (v) => x0 + (Math.min(v, max) / max) * (x1 - x0);
  const H = top + rows.length * rowH + 100;
  let s = svgOpen(W, H, opts.title || "Przed i po kompresji", opts.desc || "", "ch-ba");
  const axisY = top + rows.length * rowH;
  s += axisX(x0, x1, axisY, max, opts.step || 5000, opts, { gridTop: top - 16, fmt: (v) => fmtS(v, 0) });
  if (opts.limit) s += `<g class="ch-mark mk-cpu"><line x1="${r1(sx(opts.limit))}" x2="${r1(sx(opts.limit))}" y1="${top - 16}" y2="${axisY}"/></g>`;
  rows.forEach((r, i) => {
    const y = top + i * rowH + 8, d = 0.2 + i * 0.2;
    s += `<text class="ch-lane-l${r.hl ? " is-hl" : ""}" x="${x0 - 24}" y="${y + bh}" text-anchor="end">${esc(r.label)}</text>`;
    if (r.sub) s += `<text class="ch-lane-s" x="${x0 - 24}" y="${y + bh + 28}" text-anchor="end">${esc(r.sub)}</text>`;
    const two = [["before", y, "is-before"], ["after", y + bh + 6, "is-after"]];
    for (const [k, yy, cls] of two) {
      const v = r[k];
      const dd = k === "before" ? d : d + 0.5;
      s += `<rect class="ch-bar ch-tail ${cls}${v.cut ? " is-cut" : ""}" x="${x0}" y="${yy}" width="${r1(sx(v.end) - x0)}" height="${bh}" rx="2"${anim(opts, "grow", dd)}/>`;
      s += `<rect class="ch-bar ph-paint ${cls}" x="${x0}" y="${yy}" width="${r1(sx(v.lcp) - x0)}" height="${bh}" rx="2"${anim(opts, "grow", dd)}/>`;
      s += v.cut
        ? `<text class="ch-ba-v ${cls} ch-cpu-t"${anim(opts, "fade", dd + 0.4)} x="${r1(sx(v.end)) - 10}" y="${yy + bh - 6}" text-anchor="end">${esc(fmtS(v.end))} · limit</text>`
        : `<text class="ch-ba-v ${cls}"${anim(opts, "fade", dd + 0.4)} x="${r1(sx(Math.max(v.end, v.lcp))) + 10}" y="${yy + bh - 6}">${esc(fmtS(v.end))}</text>`;
    }
    const dl = (name, dv, yy) => {
      const same = Math.abs(dv) < 150;
      const t = same ? `${name} bez zmian` : `${name} ${dv < 0 ? "−" : "+"}${fmtS(Math.abs(dv))}`;
      return `<text class="ch-delta ${same ? "is-ref" : dv < 0 ? "is-good" : ""}"${anim(opts, "fade", d + 1)} x="${W - 10}" y="${yy}" text-anchor="end">${esc(t)}</text>`;
    };
    s += dl("LCP", r.after.lcp - r.before.lcp, y + bh - 4);
    s += r.before.cut && !r.after.cut
      ? `<text class="ch-delta is-good"${anim(opts, "fade", d + 1)} x="${W - 10}" y="${y + 2 * bh + 2}" text-anchor="end">koniec &lt; 30${NB}s</text>`
      : dl("koniec", r.after.end - r.before.end, y + 2 * bh + 2);
  });
  const ly = H - 14;
  s += `<g class="ch-legend"><rect class="ph-paint is-before" x="${x0}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 32}" y="${ly}">LCP przed</text>` +
    `<rect class="ph-paint is-after" x="${x0 + 200}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 232}" y="${ly}">LCP po</text>` +
    `<rect class="ch-tail" x="${x0 + 390}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 422}" y="${ly}">${esc(opts.cName || "do końca ładowania")}</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 13. critical path before/after
/**
 * rows: [{label, sub, ttfb, fcp, lcp, load, cpu:[[a,b,name]], note}] — jedna oś czasu na wiersz:
 * serwer (niebieski) → zablokowane renderowanie (pomarańcz, długie zadania na czerwono) → LCP → do load.
 */
function pathCompare(rows, opts = {}) {
  const W = 1600, x0 = 300, x1 = 1560, max = opts.max || 7000, top = 70, rowH = 210, bh = 64;
  const sx = (v) => x0 + (Math.min(v, max) / max) * (x1 - x0);
  const H = top + rows.length * rowH + 40;
  let s = svgOpen(W, H, opts.title || "Ścieżka do pierwszego ekranu", opts.desc || "", "ch-path");
  const axisY = top + rows.length * rowH - 50;
  s += axisX(x0, x1, axisY, max, 1000, opts, { gridTop: top - 40 });
  const speed = 0.32;
  rows.forEach((r, i) => {
    const y = top + i * rowH, d = 0.2 + i * 1.6;
    s += `<text class="ch-lane-l${r.hl ? " is-hl" : ""}" x="${x0 - 24}" y="${y + 30}" text-anchor="end">${esc(r.label)}</text>`;
    if (r.sub) s += `<text class="ch-lane-s" x="${x0 - 24}" y="${y + 60}" text-anchor="end">${esc(r.sub)}</text>`;
    s += `<rect class="ch-bar ch-tail" x="${r1(sx(r.lcp))}" y="${y}" width="${r1(Math.max(0, sx(r.load) - sx(r.lcp)))}" height="${bh}" rx="2"${anim(opts, "grow", d + (r.lcp / 1000) * speed)}/>`;
    s += `<rect class="ch-bar ph-server" x="${x0}" y="${y}" width="${r1(sx(r.ttfb) - x0)}" height="${bh}" rx="2"${anim(opts, "grow", d)}/>`;
    s += `<rect class="ch-bar ph-block" x="${r1(sx(r.ttfb) + 2)}" y="${y}" width="${r1(Math.max(2, sx(r.lcp) - sx(r.ttfb) - 2))}" height="${bh}" rx="2"${anim(opts, "grow", d + (r.ttfb / 1000) * speed)}/>`;
    (r.cpu || []).forEach(([a, b], j) => {
      s += `<rect class="ch-bar ph-cpu" x="${r1(sx(a))}" y="${y}" width="${r1(sx(b) - sx(a))}" height="${bh}" rx="2"${anim(opts, "grow", d + (a / 1000) * speed)}/>`;
    });
    const md = d + (r.lcp / 1000) * speed + 0.2;
    s += `<g class="ch-mark mk-paint"${anim(opts, "fade", md)}><line x1="${r1(sx(r.lcp))}" x2="${r1(sx(r.lcp))}" y1="${y - 18}" y2="${y + bh + 14}"/>` +
      `<text class="ch-path-v" x="${r1(sx(r.lcp)) + 10}" y="${y - 2}">LCP ${esc(fmtT(r.lcp))}</text></g>`;
    const tight = rows.length === 2 && i === 1;
    if (!tight) s += `<text class="ch-ba-v"${anim(opts, "fade", md + 0.2)} x="${r1(sx(r.load)) + 10}" y="${y + bh - 20}">load ${esc(fmtT(r.load))}</text>`;
    const note = (tight ? `load ${fmtT(r.load)} · ` : "") + (r.note || "");
    if (note) s += `<text class="ch-anno-t"${anim(opts, "fade", md + 0.3)} x="${x0}" y="${y + bh + 46}">${esc(note)}</text>`;
  });
  if (rows.length === 2) {
    const [a, b] = rows;
    const y = top + rowH, dd = 0.2 + 1.6 + (b.lcp / 1000) * speed + 0.8;
    s += `<rect class="ch-saved"${anim(opts, "fade", dd)} x="${r1(sx(b.lcp) + 6)}" y="${y + 10}" width="${r1(sx(a.lcp) - sx(b.lcp) - 6)}" height="${bh - 20}" rx="3"/>`;
    s += `<text class="ch-big ch-paint-t"${anim(opts, "fade", dd + 0.2)} x="${r1(sx(a.lcp)) + 24}" y="${y + bh / 2 + 18}">LCP −${esc(fmtT(a.lcp - b.lcp))}</text>`;
  }
  const ly = H - 10;
  s += `<g class="ch-legend"><rect class="ph-server" x="${x0}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 32}" y="${ly}">serwer (TTFB)</text>` +
    `<rect class="ph-block" x="${x0 + 270}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 302}" y="${ly}">ekran czeka (CSS, JS, obraz)</text>` +
    `<rect class="ph-cpu" x="${x0 + 730}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 762}" y="${ly}">długie zadania JS i XHR</text>` +
    `<rect class="ch-tail" x="${x0 + 1100}" y="${ly - 18}" width="22" height="22" rx="3"/><text x="${x0 + 1132}" y="${ly}">do load</text></g>`;
  return s + "</svg>";
}

// ---------------------------------------------------------------- 19. scoreboard (all steps)
/** cols: ["Zajęcia 7", "Krok 2", "Krok 2 + 3"]; rows: [{label, sub, vals:[n,n,n], fmt, better:"low"|"high"}] */
function scoreboard(cols, rows, opts = {}) {
  const W = 1600, x0 = 40, labW = 500, colW = (W - x0 - labW - 260) / cols.length, top = 64, rowH = opts.rowH || 86;
  const H = top + rows.length * rowH + 10;
  let s = svgOpen(W, H, opts.title || "Wszystkie kroki", opts.desc || "", "ch-score");
  cols.forEach((c, j) => {
    s += `<text class="ch-h${j === cols.length - 1 ? " ch-paint-t" : ""}" x="${r1(x0 + labW + colW * (j + 1) - 20)}" y="36" text-anchor="end">${esc(c)}</text>`;
  });
  rows.forEach((r, i) => {
    const y = top + i * rowH, d = 0.3 + i * 0.25;
    s += `<line class="ch-grid" x1="${x0}" x2="${W - 10}" y1="${y}" y2="${y}"/>`;
    s += `<text class="ch-lane-l" x="${x0}" y="${y + 40}">${esc(r.label)}</text>`;
    if (r.sub) s += `<text class="ch-lane-s" x="${x0}" y="${y + 70}">${esc(r.sub)}</text>`;
    const best = r.vals[r.vals.length - 1], first = r.vals[0];
    r.vals.forEach((v, j) => {
      const last = j === r.vals.length - 1;
      s += `<text class="ch-score-v${last ? " is-last" : ""}"${anim(opts, "fade", d + j * 0.35)} x="${r1(x0 + labW + colW * (j + 1) - 20)}" y="${y + 52}" text-anchor="end">${esc(r.fmt(v))}</text>`;
    });
    if (r.delta) s += `<text class="ch-delta is-good"${anim(opts, "fade", d + 1)} x="${W - 10}" y="${y + 50}" text-anchor="end">${esc(r.delta(first, best))}</text>`;
  });
  return s + "</svg>";
}

module.exports = { pathCompare, scoreboard, waterfall, waffle, chain, tbt, cacheGrid, dumbbell, race, bytesSplit, beforeAfter, fmt: { fmtMs, fmtS, fmtMB, fmtKB, pct, group3 } };
