---
version: 1
slug: "reports-zajecia-07-prezentacja-index-html"
primary_target: "reports/zajecia-07/prezentacja/index.html"
related_targets: []
---

# Surface brief: prezentacja zajęć 7

MODE: Experience (projected 16:9 reel, presenter advances, ~5 min, Polish)

THESIS: The whole deck is one page load of /gallery.html. Each screen is a moment on its 0 → 30 s timeline, and each moment carries one measured insight that points to optimization step 2 or 3.

OWN-WORLD: "Wodospad sieciowy" (assigned card; the decision page got no answer, so the roll stands). Network-waterfall charts as the visual language: a visible 12-column hairline grid (Crouwel armature), annotations on leader lines (Sukeban-style deviations), phase colours as law (CRT): blue #2f6fdb server, orange #f08c2b render-blocking CSS/JS, red #e2432b main thread / sync XHR, green #1f9d74 paint and savings, ink #12161d / greys for image bytes. Paper #f4f5f1 because the room is a lit classroom with a projector.

STORY: 1 waterfall thesis (0 ms) → 2 byte anatomy waffle (HTML arrives) → 3 blocking chain (LCP image downloaded 2.3 s, painted 4.7 s) → 4 TBT = 0 paradox (first paint) → 5 first vs repeat view (load) → 6 browsers dumbbell (WebKit load) → 7 locations race (worst city) → 8 connections race (30 s limit) → 9 what steps 2–3 target (same waterfall, recoloured).

FIRST VIEWPORT: headline "54 żądania, 4,9 MB i 4,7 s białego ekranu" over the full 54-row waterfall replaying in scaled real time; red needle on the bottom time ruler at 0 ms.

FORM: seed: 350374a6e1a59406. Archivo 850 display (self-hosted), Martian Mono only for measurements and chart labels; 1u = 1/100 of the 16:9 frame; hand-built SVG from story-data.json, every number generated from results/; motion = one authored replay per screen (bars grow at page-load speed, headline numbers count up), reduced motion shows final state; print = one screen per landscape page.

FINISH: every screen rated ≥ 9 at 1920×1080 for one clear insight, legibility at projector distance, data honesty and motion; no overlapping labels; sources on every screen.
