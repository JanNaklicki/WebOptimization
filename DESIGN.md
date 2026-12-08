---
name: EventHub · Wodospad sieciowy
description: Projected 16:9 data story where the whole deck is one page load, drawn as a network waterfall on a visible grid.
colors:
  paper: "#f4f5f1"
  paper-2: "#e9ebe4"
  ink: "#12161d"
  ink-2: "#3a414c"
  ink-3: "#5d6570"
  rule: "#cfd3c9"
  server: "#2f6fdb"
  server-ink: "#2459b5"
  block: "#f08c2b"
  block-2: "#f6b878"
  block-ink: "#b25f12"
  cpu: "#e2432b"
  cpu-ink: "#b8301b"
  paint: "#1f9d74"
  paint-ink: "#157a59"
  img-2: "#4a525d"
  img-3: "#8b929b"
  tail: "#c9cdc4"
  tail-cut: "#f1c3ba"
  on-phase: "#ffffff"
typography:
  display:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "calc(min(1vw, 1.7778vh) * 4.4)"
    fontWeight: 850
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "calc(min(1vw, 1.7778vh) * 3.5)"
    fontWeight: 850
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "calc(min(1vw, 1.7778vh) * 1.32)"
    fontWeight: 400
    lineHeight: 1.38
    fontFeature: "tnum"
  label:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "calc(min(1vw, 1.7778vh) * 0.9)"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.01em"
  label-strong:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "calc(min(1vw, 1.7778vh) * 1.05)"
    fontWeight: 600
rounded:
  bar: "1.5px"
  mark: "3px"
  lane: "4px"
spacing:
  u: "min(1vw, 1.7778vh)"
  gutter: "calc(min(1vw, 1.7778vh) * 1.6)"
  frame-x: "calc(min(1vw, 1.7778vh) * 4)"
  frame-top: "calc(min(1vw, 1.7778vh) * 3.2)"
  frame-bottom: "calc(min(1vw, 1.7778vh) * 8.4)"
  fig-top: "calc(min(1vw, 1.7778vh) * 2.4)"
components:
  rail-needle:
    backgroundColor: "{colors.cpu-ink}"
    textColor: "{colors.on-phase}"
    typography: "{typography.label-strong}"
    rounded: "{rounded.mark}"
    padding: "0.25em 0.6em"
  source-line:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
  lede:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
  legend-key:
    textColor: "{colors.ink}"
    rounded: "2px"
    size: "1em"
---

# Design System: EventHub · Wodospad sieciowy

## Overview

**Creative North Star: "One Page Load"**

The presentation is a single load of `/gallery.html`, stretched across nine projected screens. Every screen is a moment on the same 0 → 30 s timeline, and the bottom time ruler doubles as the progress bar. The language is the network waterfall chart (DevTools, WebPageTest) taken seriously as a graphic tradition: hand-built SVG from measured data, a visible 12-column hairline armature behind every frame, and annotations hung on elbow leader lines.

Light paper ground, because it is projected in a lit classroom. Colour is reserved for the phases of a page load and nothing else; headlines are near-black Archivo at heavy weight with one phase-coloured number at most. Measurements, axes, sources and the ruler speak in Martian Mono. Density is one insight per screen: headline + lede across the top, one chart filling the frame, one source line at the foot.

**Key Characteristics:**
- Phase colours are law, shared by every chart, headline accent and legend.
- One unit (1u = 1/100 of the 16:9 frame) drives all type and spacing; the frame letterboxes on any viewport.
- Visible 12-column hairline grid; charts sit on it.
- Flat: no shadows, no cards, no gradients. Depth is order in time.
- One authored replay per screen; reduced motion and print show the final state.

## Colors

A warm-grey paper and cool ink, with five load phases as the only chroma.

### Primary (the phase law)
- **Server Blue** (server): waiting on our server (HTML, TTFB) and, in the recolour screen, server-side compression. **Server Ink** (server-ink) is its text tone and the link colour.
- **Blocking Orange** (block): render-blocking CSS and JS. **Pale Orange** (block-2) marks minor blocking assets (icon fonts). **Orange Ink** (block-ink) is its text tone.
- **Main-thread Red** (cpu): long tasks, sync XHR, the problem, the ruler fill and needle. **Red Ink** (cpu-ink) for red text, deltas and the needle label.
- **Paint Green** (paint): first paint / LCP markers and everything saved. **Green Ink** (paint-ink) for green text and the headline's paint number.

### Neutral
- **Ruled Paper** (paper): page and slide ground. **Paper Shade** (paper-2): lane wells, scrollbar track.
- **Ink** (ink): headlines, primary image bytes, leaders, the load marker. **Ink 2** (ink-2): lede, sources, chart text. **Ink 3** (ink-3): ticks, axes, sublabels.
- **Hairline** (rule): grid lines, muted cells, keyboard hint borders.
- **On-phase White** (on-phase): labels set inside saturated bars and the needle label.
- **Image Greys** (ink, img-2, img-3): the three image groups (carousel, posters, gallery) as a dark-to-light ink ramp.
- **Tail Grey** (tail) and **Cut Tail** (tail-cut): the "until load end" remainder bar in race charts; the pink variant marks a run cut off by the 30 s test limit.

### Named Rules
**The Phase Law.** Blue = server, orange = render-blocking CSS/JS, red = main thread and the problem, green = paint and savings, ink greys = image bytes. No colour appears for any other reason, including decoration, emphasis or branding.

**The Ink Twin Rule.** Every phase colour used as text switches to its darker ink twin (server-ink, block-ink, cpu-ink, paint-ink); the saturated fill is for marks only.

**The Recolour Rule.** A chart may be recoloured to answer a new question (screen 9: step 2 / step 3), but the new mapping must stay inside the law's meanings (compression = server blue, defer = blocking orange, cache = savings green) and everything off-topic drops to a hairline grey.

## Typography

**Display Font:** Archivo (variable 100–900, self-hosted woff2, latin + latin-ext) with system-ui fallback
**Label/Mono Font:** Martian Mono (variable 100–800, self-hosted) with ui-monospace fallback

**Character:** A compressed-feeling heavy grotesk for statements, a wide technical mono for anything measured. The pairing reads as headline over instrument.

### Hierarchy
- **Display** (850, 4.4u, 1.02, -0.035em): screen 1 thesis headline only; spans 8–9 columns, balanced wrap.
- **Headline** (850, 3.5u, 1.02, -0.035em): every other screen's single insight sentence.
- **Body / lede** (400, 1.32u, 1.38): right-hand lede in columns 9–12; `strong` at 750 in ink.
- **Label** (Martian Mono 400, 0.9u): source line on every screen; 0.82u for figure captions, 1u for ruler ticks.
- **Label strong** (Martian Mono 600, 1.05u): the needle's timestamp label.
- **Chart text** (SVG px in a 1600-wide viewBox): tick labels mono 19px; values mono 22px/600; lane labels Archivo 700 27px; annotation heads Archivo 750 27px; big figures Archivo 850 50px; inside-bar labels white.

### Named Rules
**The Measured-in-Mono Rule.** Numbers that are measurements (axes, sources, chart values, the ruler) are Martian Mono. Numbers inside a headline stay Archivo with tabular lining figures and may take one phase ink.

**The Polish Number Rule.** Decimal comma, thin no-break space as thousands separator, no-break space before units (`4 724 ms`, `4,7 s`, `2,9 MB`). Formatting lives in the chart generator, never typed by hand.

## Layout

**1u = min(1vw, 1.7778vh)**: one hundredth of a 16:9 frame that letterboxes inside any viewport. Each slide is a 100svh scroll-snap section (`snap-stop: always`) centring a 100u × 56.25u frame.

The frame is a **12-column grid** (gutter 1.6u, side padding 4u, top 3.2u, bottom 8.4u reserved for the ruler). Its armature is drawn: 1.5px hairlines in the rule colour at every column start, behind the content. Rows are `head / figure / source`: headline spans columns 1–8 (1–9 on the thesis), lede 9–12 (10–12), figure 1–12 starting 2.4u below, source line pinned to the foot. A split figure uses two equal halves with a 3u gap.

Charts are SVG with fixed internal geometry (1600 wide) scaled to the figure box with `xMinYMin meet`, so chart type stays proportional to the frame.

Print: `@page` 1600 × 900px, 1u fixed at 16px, one slide per page, ruler and hint hidden, all motion forced to final state.

## Elevation & Depth

Flat. No box-shadows anywhere, no surfaces stacked on surfaces. Depth is expressed as order in time (waterfall rows) and as tone (paper-2 lane wells behind bars, ink over grey).

**The Flat Paper Rule.** Nothing floats. Separation is a hairline, a lane well, or space on the grid.

## Shapes

Small, honest radii on data marks only: waterfall bars 1.5px, lane bars, cells and swatches 3px, wells and the TBT window 4px, legend keys 2px. Markers are dashed vertical lines (2.5px, 6/5 dash); the "waiting" gap is a round-capped dotted red line (4px, 2/7); savings are a dashed green outline (3px, 8/6) where the bytes used to be. Leader lines are 1.5px ink elbows (horizontal from the mark, then vertical) starting from a 4px ink dot.

## Components

### Time Ruler (signature)
The fixed bottom rail is the deck's progress bar on a **square-root time scale** (0, 1, 2, 5, 10, 20, 30 s fit one line). A 2px ink baseline with ink ticks and mono labels; a 4px red fill grows to the current moment; a red needle (3px) carries a red-ink mono label naming the moment ("2 293 ms · obraz LCP pobrany"). Near the end the label flips to the needle's left. Each slide declares its moment in `data-t` (ms) and `data-tl` (label). A small mono "n / 9" counter sits top-left.

### Slide Head
Headline over columns 1–8 with at most one phase-ink number; lede on the right in ink-2 with phase-ink `strong` terms that double as the chart's legend.

### Source Line
Martian Mono 0.9u in ink-2 at the frame foot, on every screen: tool and version, profile, view, location, run count and statistic.

### Chart Marks
- **Waterfall bar**: one row per request, x = start → end, fill by phase group, native `<title>` tooltip with name, times and bytes.
- **Lane bar**: labelled lanes (Archivo 700, right-aligned) with mono value after the bar, or white mono inside it when wide.
- **Waffle / cell grid**: 100 cells = 100% of bytes, largest-remainder allocation; groups under 2 cells fall to the hairline grey.
- **Dumbbell**: green 9px dot (LCP) to ink 12px dot (load end) on a 5px ink-3 line; the outlier turns red.
- **Race bar**: stacked from zero: server blue (TTFB) inside paint green (LCP) inside tail grey (load end).
- **Marker**: dashed vertical line with a mono label at its top, green for paint, ink for load, red for limits.
- **Annotation**: dot + elbow leader + Archivo 750 head + Martian Mono technical line (or Archivo 500 prose line).

### Legend Key
1em square swatch (2px radius) + bold term + plain description, in one row under the figure; used only when the headline/lede cannot carry the mapping.

### Keyboard Hint
Mono 0.7u in ink-3 top-right, hidden until the pointer moves over the page; keys in hairline-bordered `kbd`.

### Motion
One authored replay per screen, triggered when the slide is 60% in view. Bars grow left-to-right (`scaleX`) at scaled page-load speed (1 s of load = 0.32–0.42 s of animation), cells pop in sequence (22 ms stagger), annotations and markers fade in with a 4px blur after the bar they describe, headlines rise 1u and unblur over 0.8s, and headline numbers count up over 1.1 s (exponential ease-out). Race bars use a near-linear curve so they read as speed. Ease: `cubic-bezier(0.16, 1, 0.3, 1)`. `R` replays the current screen. Under `prefers-reduced-motion: reduce` nothing animates, numbers render final, scrolling is instant.

## Do's and Don'ts

### Do:
- **Do** map every coloured mark to the Phase Law and use the ink twin for coloured text.
- **Do** size type and spacing in u so the 16:9 frame scales as one image.
- **Do** keep the 12-column hairline armature visible and set charts on it.
- **Do** put a Martian Mono source line on every screen, naming tool, profile, view and runs.
- **Do** label on the data (leaders, inside-bar values, marker labels) before reaching for a legend.
- **Do** declare each screen's moment on the ruler (`data-t`, `data-tl`) so the needle tells the story's time.
- **Do** render the final state for reduced motion and print.

### Don't:
- **Don't** use any colour outside the phase law for decoration, emphasis or branding.
- **Don't** use shadows, cards, gradients or rounded containers; the system is flat paper.
- **Don't** put a measured number in Archivo inside a chart or source line; measurements are mono.
- **Don't** type numbers by hand in the template; they come from `story-data.json` via the generator's Polish formatters.
- **Don't** animate more than one authored moment per screen, or animate anything that is not a data mark, headline or number.
