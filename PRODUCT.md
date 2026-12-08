# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: the course lecturer (optymalizacja wydajności WWW) evaluating the team's partial reports and in-class presentations.
- Secondary: classmates watching the in-class presentation on a projector.
- Authors and presenters: Jan Naklicki (294693) and Kajetan Koński (273097).

## Product Purpose
EventHub is a course project: a deliberately slow portal for local concerts and festivals (Express + static HTML/CSS/JS) used to measure, then optimize, web performance in three isolated steps (1: responsive WebP images, done; 2: Gzip/Brotli compression; 3: HTTP cache + `defer`). Success for the class-7 presentation is that the audience understands, from real measurements only, what makes the ~5 MB test page slow and why steps 2 and 3 matter.

## Positioning
The measurements come from the team's own application under controlled conditions: one tested page (`/gallery.html`, ~4.9 MB), the same five metrics everywhere (TTFB, Page weight, LCP, TBT, Request number), across test locations, first vs repeat view, browsers and connection profiles.

## Operating Context
- Reports are HTML files in `reports/zajecia-XX/` following `reports/RULES.md` (shared `reports/theme/report.css`, Polish, PDF via print) and are submitted to the e-portal before each class.
- The class-7 presentation is projected full-screen (16:9) and advanced by the presenter; slot ~5 minutes; language Polish.
- Measurement sources: Playwright + CDP local matrix, Lighthouse 12.8.2, WebPageTest (Catchpoint) through a Cloudflare quick tunnel.

## Capabilities and Constraints
- The baseline keeps intentional slowness (server delays 800/1200/450 ms, `no-store`, no compression, render-blocking CSS/JS, sync XHR ~768 KiB, 1.5 s main-thread block) until steps 2–3.
- Presentation must work offline from `file://` on the projector laptop.
- Report pages must keep RULES.md conventions; a presentation page may have its own design.

## Brand Commitments
- Name: EventHub. Report brand line: "EventHub · Raport zaliczeniowy".

## Evidence on Hand
- `results/local/2026-12-08/matrix.json|csv` (Chrome, Edge, Firefox, WebKit; 4 profiles; FV/RV; 3 runs)
- `results/lighthouse/2026-12-08/` (desktop + mobile, FV/RV, 3 runs, full reports)
- `results/wpt/wpt.json` (Catchpoint Instant Test, 5 single runs) and `results/wpt/catchpoint-2026-12-08.json` (logged-in Catchpoint tests, 3 runs, FV/RV)
- No customer, traffic or business data exists; never fabricate any.

## Product Principles
1. Every number shown traces to a file in `results/`; no estimates presented as measurements.
2. Limitations are stated where they apply (single runs, unavailable browsers, timeouts).
3. One insight per screen; the insight points to a concrete next optimization step.
4. Keep optimization steps isolated so scenarios stay comparable.

## Accessibility & Inclusion
Projected in a classroom: legible at distance, not colour-only encodings, respects reduced motion; Polish language.
