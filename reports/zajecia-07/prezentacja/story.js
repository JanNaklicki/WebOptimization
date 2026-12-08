// Prezentacja „Wodospad sieciowy”: nawigacja klawiaturą, linijka czasu, pełny ekran.
(function () {
  document.documentElement.classList.add("js");
  const slides = [...document.querySelectorAll(".slide")];
  const rail = document.querySelector(".rail-in");
  const needle = document.querySelector(".rail-needle");
  const fill = document.querySelector(".rail-fill");
  const count = document.querySelector(".rail-count");
  const MAX = 30000;
  // pierwiastkowa skala czasu: 0,8 s i 30 s mieszczą się na jednej linijce
  const pos = (ms) => Math.sqrt(Math.min(ms, MAX) / MAX) * 100;

  [0, 1000, 2000, 5000, 10000, 20000, 30000].forEach((ms) => {
    const t = document.createElement("div");
    t.className = "rail-tick";
    t.style.left = pos(ms) + "%";
    t.innerHTML = `<span>${ms === 0 ? "0" : ms / 1000 + " s"}</span>`;
    rail.appendChild(t);
  });

  // liczby w nagłówkach odliczają od zera (jak licznik na rolce); tekst docelowy jest w HTML
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(el) {
    const final = el.dataset.final || (el.dataset.final = el.textContent);
    const m = final.match(/^(\D*)(\d[\d  ]*)(?:,(\d+))?(.*)$/);
    if (reduce || !m) { el.textContent = final; return; }
    const dec = m[3] ? m[3].length : 0;
    const target = Number(m[2].replace(/[  ]/g, "") + (dec ? "." + m[3] : ""));
    const t0 = performance.now(), dur = 1100;
    const fmt = (v) => {
      const [a, b] = v.toFixed(dec).split(".");
      return m[1] + a.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (b ? "," + b : "") + m[4];
    };
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(target * (1 - Math.pow(2, -10 * p)));
      if (p < 1) requestAnimationFrame(tick); else el.textContent = final;
    })(t0);
  }

  let current = 0;
  function setActive(i) {
    current = i;
    const s = slides[i];
    if (!s.classList.contains("is-seen")) s.querySelectorAll(".head .num").forEach(countUp);
    s.classList.add("is-seen");
    const ms = Number(s.dataset.t || 0);
    const x = pos(ms) + "%";
    needle.style.setProperty("--x", x);
    fill.style.setProperty("--x", x);
    needle.classList.toggle("is-end", pos(ms) > 68);
    needle.querySelector("b").textContent = s.dataset.tl;
    count.textContent = `${i + 1} / ${slides.length}`;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(slides.indexOf(e.target));
    },
    { threshold: 0.6 }
  );
  slides.forEach((s) => io.observe(s));

  const go = (i) => {
    const j = Math.max(0, Math.min(slides.length - 1, i));
    slides[j].scrollIntoView({ behavior: reduce ? "instant" : "smooth" });
  };
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) { e.preventDefault(); go(current + 1); }
    else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) { e.preventDefault(); go(current - 1); }
    else if (k === "Home") { e.preventDefault(); go(0); }
    else if (k === "End") { e.preventDefault(); go(slides.length - 1); }
    else if (k === "f" || k === "F") {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    } else if (k === "r" || k === "R") {
      // odtwórz animację bieżącego ekranu
      const s = slides[current];
      s.classList.remove("is-seen");
      void s.offsetWidth;
      s.classList.add("is-seen");
      s.querySelectorAll(".head .num").forEach(countUp);
    }
  });
  // klik w prawe 2/3 ekranu = dalej, w lewą 1/3 = wstecz
  document.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    go(current + (e.clientX > innerWidth / 3 ? 1 : -1));
  });
  setActive(0);
})();
