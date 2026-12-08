# EventHub

EventHub to portal lokalnych koncertów, festiwali i wydarzeń kulturalnych przygotowany jako projekt zaliczeniowy z optymalizacji wydajności WWW. Projekt zaczyna się od celowo wolnej wersji bazowej, a następnie wprowadza trzy odseparowane kroki optymalizacji.

## Aktualny stan

Wdrożony został **krok 1 — optymalizacja obrazów**:

- WebP zamiast źródłowych JPEG przy wyświetlaniu stron;
- warianty 480×270, 960×540 i 1600×900 px;
- responsywne `srcset` i `sizes`;
- `loading="lazy"` dla obrazów poza pierwszym ekranem;
- `fetchpriority="high"` dla pierwszego widocznego obrazu;
- jawne wymiary i proporcje 16:9 ograniczające przesunięcia układu;
- limit 20 MiB dla całego wygenerowanego zestawu.

Generator tworzy 36 plików WebP o łącznym rozmiarze około **3,62 MiB**. Oryginalne pliki JPEG 4K pozostają w repozytorium jako materiał scenariusza bazowego i nie są nadpisywane.

Pozostałe celowo wolne elementy — opóźnienia serwera, brak kompresji i cache, synchroniczna telemetria oraz skrypty blokujące wątek główny — pozostają bez zmian na potrzeby kolejnych etapów kursu.

## Wymagania

- Node.js 18 lub nowszy;
- npm.

Do generowania obrazów używany jest pakiet `wasm-image-optimization`, który działa przez WebAssembly i nie wymaga Sharp ani systemowego ImageMagick.

## Uruchomienie

```bash
npm install
npm run optimize-images
npm start
```

Aplikacja jest dostępna domyślnie pod adresem [http://localhost:3001](http://localhost:3001).

Najważniejsze trasy:

- `/` — strona główna;
- `/events.html` — lista i filtrowanie wydarzeń;
- `/gallery.html` — główna strona demonstracyjna kroku 1;
- `/event-detail.html?id=1` — szczegóły wydarzenia;
- `/api/events` — dane wydarzeń w JSON.

Tryb deweloperski z automatycznym restartem:

```bash
npm run dev
```

## Generowanie obrazów

```bash
npm run optimize-images
```

Skrypt czyta pliki `public/images/gallery-XX.jpg` i zapisuje warianty do `public/images/optimized/`:

```text
gallery-01-480.webp
gallery-01-960.webp
gallery-01-1600.webp
```

Parametry generatora:

| Parametr | Wartość |
|---|---:|
| Format | WebP |
| Szerokości | 480, 960, 1600 px |
| Jakość | 78 |
| Maksymalny łączny rozmiar | 20 MiB |

Po przekroczeniu budżetu 20 MiB skrypt kończy się błędem. Polecenie `npm run generate-gallery` pozostaje aliasem zapewniającym zgodność ze starszym sposobem uruchamiania generatora.

## Celowo zachowane elementy baseline

- `Cache-Control: no-store` i wyłączone ETag/Last-Modified;
- brak Gzip/Brotli;
- render-blocking CSS i JavaScript;
- synchroniczne żądanie telemetrii około 768 KiB;
- około 1,5 s sztucznej pracy na głównym wątku;
- sztuczne opóźnienia odpowiedzi serwera.

Domyślne opóźnienia wersji wyjściowej (`npm run start:baseline`, `npm run start:krok2`; w `npm start` od kroku 3 wynoszą 0):

| Zasób | Opóźnienie |
|---|---:|
| HTML | 800 ms |
| API | 1200 ms |
| Obrazy | 450 ms |

Można je zmienić zmiennymi środowiskowymi:

- `BASELINE_LATENCY_MS`;
- `BASELINE_API_LATENCY_MS`;
- `BASELINE_IMAGE_LATENCY_MS`;
- `BASELINE_TELEMETRY_KB`;
- `PORT`.

Przykład uruchomienia bez sztucznego opóźnienia w PowerShell:

```powershell
$env:BASELINE_LATENCY_MS = "0"
$env:BASELINE_API_LATENCY_MS = "0"
$env:BASELINE_IMAGE_LATENCY_MS = "0"
npm start
```

## Plan optymalizacji

1. **Obrazy — wdrożone:** WebP, resize, `srcset`, `sizes`, lazy loading i budżet zasobów.
2. **Serwer — wdrożone:** Gzip/Brotli dla HTML, CSS, JavaScript i JSON.
3. **Cache i skrypty — wdrożone:** `Cache-Control` dla statycznych zasobów, `defer`, CSS w `<style>`, preload LCP, lazy loading karuzeli i plakatów, telemetria i ciężki JS po `load`.

Docelowe scenariusze porównawcze:

| Scenariusz | Zakres |
|---:|---|
| 1 | Baseline bez optymalizacji |
| 2 | Tylko optymalizacja obrazów |
| 3 | Tylko kompresja HTTP |
| 4 | Tylko cache i `defer` |
| 5 | Wszystkie optymalizacje |

## Pomiary (zajęcia 7)

Strona testowa `/gallery.html` waży ok. **4,9 MB** przy pierwszym wejściu (karuzela 12 × WebP 1600 px, plakaty 12 × WebP 960 px, ikony Font Awesome; galeria z kroku 1 bez zmian).

```bash
npm install
npx playwright install chromium firefox webkit
npm start                 # w osobnym terminalu
npm run measure:weight    # bramka: 4,5–5,5 MB przy first view
npm run test:local        # Chrome/Edge × (brak, Cable, 4G, 3G Fast) + Firefox/WebKit; FV/RV; 3 przebiegi
npm run test:lighthouse   # Lighthouse desktop + mobile; FV/RV; 3 przebiegi
```

Wyniki trafiają do `results/local/<data>/` i `results/lighthouse/<data>/` (z `-- --label krok2` do `<data>-krok2/`). Testy WebPageTest (lokalizacje, przeglądarki, łącza) przez Cloudflare Tunnel opisuje [docs/TEST-PLAN-WPT.md](docs/TEST-PLAN-WPT.md).

### Krok 2: kompresja

`npm start` uruchamia serwer z kompresją Brotli/Gzip (middleware `compression`, próg 1 kB). Stan „przed” z zajęć 7 odtwarza `npm run start:baseline` (bez kompresji, z `Cache-Control: no-store, no-transform`, żeby tunel też nie kompresował). Pomiar „po”:

```bash
npm start
npm run test:local -- --label krok2
npm run test:lighthouse -- --label krok2
npm run build:story       # sekcja 10 raportu i ekrany 10–11 prezentacji
```

### Krok 3: cache i ścieżka renderowania

`npm start` włącza teraz wszystkie kroki. Dla `/gallery.html` serwer zwraca `public/gallery.krok3.html`:

- CSS wbudowany w `<style>` (5 kB; zamiast 6 arkuszy i Bootstrapa z CDN — użyty podzbiór reboot/`.container`/`.lead`);
- jeden skrypt `public/js/gallery-krok3.js` z `defer` (bez jQuery, Bootstrap JS, legacy-widgets, modal, filters — nieużywane na tej stronie);
- `<link rel="preload" as="image" fetchpriority="high">` dla obrazu LCP, Font Awesome ładowany bez blokowania;
- karuzela: tylko pierwszy slajd ma `src` (z `srcset` 480/960/1600 px), kolejne dostają go tuż przed pokazaniem; autoplay rusza dopiero po pierwszej interakcji (WCAG 2.2.2), przy `prefers-reduced-motion` wcale; plakaty 480 px (`srcset`) z `loading="lazy"`;
- telemetria przez `fetch` po zdarzeniu `load` (zamiast synchronicznego XHR), ciężki JS po `load` w kawałkach po 10 ms;
- `Cache-Control`: obrazy `max-age=31536000, immutable`, CSS/JS `max-age=86400`, HTML `no-cache` + ETag;
- serwer bez sztucznych opóźnień (w `npm start` domyślnie 0 ms; `start:baseline` i `start:krok2` zachowują je, a zmienne `BASELINE_*_MS` nadal działają).

Stan po samym kroku 2: `npm run start:krok2`. Pomiar: `npm run test:local -- --label krok3`, `npm run test:lighthouse -- --label krok3`, potem `npm run build:story` (sekcja 11 raportu, ekrany 13–20 prezentacji). Wyniki kroku 3 ze sztucznym opóźnieniem zostały dla porównania w `results/*/2026-12-08-krok3-opoznienie`.

Porównywane metryki: TTFB, Page Weight, LCP, TBT i liczba żądań.

Wykresy (prezentacja i raport z zajęć 7) są generowane z plików w `results/` — bez ręcznie wpisywanych liczb:

```bash
node scripts/add-catchpoint-result.js C1 '<json>'   # dopisuje test Catchpoint do results/wpt/catchpoint-raw.jsonl
npm run build:story                                 # story-data.json + wykresy SVG w prezentacji i raporcie
npm run shoot:story -- <katalog> 1920 1080          # zrzuty wszystkich ekranów prezentacji
```

Prezentację (`reports/zajecia-07/prezentacja/index.html`) edytuje się w `index.src.html`; działa offline z `file://`. Klawisze: `→`/spacja dalej, `←` wstecz, `F` pełny ekran, `R` powtórz animację.

## Dokumentacja i raporty

- [Opis kroku optymalizacji 1](docs/OPTIMIZATION-STEP-1.md)
- [Zasady przygotowywania raportów](reports/RULES.md)
- [Spis raportów](reports/index.html)
- [Raport z zajęć 3](reports/zajecia-03/2026-10-20-raport-zajecia-3.html)
- [Raport z zajęć 5 — optymalizacja obrazów](reports/zajecia-05/2026-11-24-raport-zajecia-5.html)
- [Raport z zajęć 7 — pomiary: lokalizacje, FV/RV, przeglądarki, łącza](reports/zajecia-07/2026-12-08-raport-zajecia-7.html)
- [Prezentacja z zajęć 7 — 20 ekranów z wykresami: stara wersja, co zmieniliśmy, wersja zoptymalizowana (pełny ekran: `F`, dalej: `→`)](reports/zajecia-07/prezentacja/index.html)
- [Plan testów WebPageTest](docs/TEST-PLAN-WPT.md)
- [Treść do e-portalu z zajęć 3](docs/CLASS3-eportal.md)

## Struktura projektu

```text
server.js                          Serwer Express i API
data/events.json                   Dane wydarzeń
public/                            Statyczny frontend
public/images/                     Źródłowe JPEG 4K
public/images/optimized/           Warianty WebP 480/960/1600 px
scripts/generate-gallery-images.js Generator obrazów responsywnych
scripts/measure-page-weight.js     Bramka wagi strony testowej (~5 MB)
scripts/run-local-matrix.js        Macierz pomiarów Playwright
scripts/run-lighthouse.js          Seria Lighthouse
results/                           Surowe wyniki pomiarów
docs/                              Dokumentacja etapów
reports/                           Raporty zaliczeniowe
```
