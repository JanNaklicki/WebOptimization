/**
 * Krok 3 — jeden skrypt strony galerii, ładowany z `defer` (nie blokuje parsera ani renderowania).
 * Zastępuje: analytics-stub.js, carousel.js, sync-telemetry.js, heavy-main-thread.js
 * oraz nieużywane na tej stronie jQuery, bootstrap.bundle, legacy-widgets, modal i filters.
 */
(function () {
  "use strict";

  // --- analityka (jak analytics-stub.js) ---
  var queue = [];
  function track(eventName, payload) {
    queue.push({ eventName: eventName, payload: payload || {}, at: Date.now() });
  }
  window.EventHubAnalytics = { track: track, flush: function () { return queue.slice(); } };
  track("page_init", { version: "krok3" });

  // --- karuzela: slajdy 2–12 mają data-src i dostają src dopiero tuż przed pokazaniem ---
  function load(slide) {
    var img = slide && slide.querySelector("img[data-src]");
    if (!img) return;
    if (img.hasAttribute("data-srcset")) img.srcset = img.getAttribute("data-srcset");
    img.src = img.getAttribute("data-src");
    img.removeAttribute("data-src");
    img.removeAttribute("data-srcset");
  }
  // Autoplay startuje dopiero po pierwszej interakcji (przewinięcie, klik, klawisz, dotyk):
  // zdjęcia 2–12 nie zajmują łącza w czasie ładowania, a ekran nie zmienia się sam „pod rękami”
  // (WCAG 2.2.2). Przy prefers-reduced-motion karuzela w ogóle się nie przewija.
  function initCarousel(root) {
    if (!root) return;
    var items = root.querySelectorAll("[data-carousel-item]");
    if (items.length < 2) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var index = 0, started = false;
    function start() {
      if (started) return;
      started = true;
      load(items[1]);
      setInterval(function () {
        var next = (index + 1) % items.length;
        load(items[next]);
        items[index].classList.remove("active");
        items[next].classList.add("active");
        index = next;
        load(items[(next + 1) % items.length]); // następny slajd pobiera się w tle, zanim będzie potrzebny
      }, 4000);
    }
    ["scroll", "pointerdown", "keydown", "touchstart"].forEach(function (type) {
      window.addEventListener(type, start, { once: true, passive: true });
    });
  }
  initCarousel(document.querySelector("[data-carousel]"));

  // --- praca niekrytyczna: dopiero po zdarzeniu load ---
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1); };

  // Ciężkie obliczenia (1,5 s jak w baseline), ale pocięte na zadania po ~10 ms:
  // wątek główny odpowiada między kawałkami, więc żadne zadanie nie jest „długie” (> 50 ms)
  // nawet na telefonie z 4× wolniejszym CPU (Lighthouse mobile: 10 ms × 4 = 40 ms).
  function chunkedWork(totalMs, sliceMs, done) {
    var spent = 0;
    (function step() {
      var start = Date.now();
      while (Date.now() - start < sliceMs) {
        Math.hypot(Math.random(), Math.random(), Math.random());
      }
      spent += Date.now() - start;
      if (spent < totalMs) setTimeout(step, 0);
      else done(spent);
    })();
  }

  window.addEventListener("load", function () {
    // Telemetria asynchronicznie (fetch zamiast synchronicznego XHR), gdy przeglądarka jest bezczynna.
    idle(function () {
      fetch("/api/telemetry/bootstrap")
        .then(function (r) { return r.text(); })
        .then(function (t) { window.__eventHubTelemetry = t.length; })
        .catch(function () { window.__eventHubTelemetry = -1; });
    });
    chunkedWork(1500, 10, function (ms) { track("heavy_main_thread_done", { blockMs: ms, chunked: true }); });
  });
})();
