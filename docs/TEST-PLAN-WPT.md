# Plan testów WebPageTest — lokalizacje, First/Repeat View, przeglądarki, łącza

Strona testowa: `/gallery.html` (~4,9 MB przy pierwszym wejściu w Chromium, `npm run measure:weight`).
Stan aplikacji: baseline + krok 1 (obrazy WebP). Opóźnienia serwera domyślne (HTML 800 ms, API 1200 ms, obrazy 450 ms).

## 1. Publiczny URL (tunel)

```powershell
npm start                                         # terminal 1
cloudflared tunnel --url http://localhost:3001    # terminal 2 → https://<losowa-nazwa>.trycloudflare.com
```

Kontrola (brak kompresji po drodze — baseline nie ma Gzip/Brotli):

```powershell
curl.exe -sI -H "Accept-Encoding: gzip, br" https://<adres>.trycloudflare.com/gallery.html
```

Oczekiwane: `Cache-Control: no-store, no-transform` i **brak** nagłówka `Content-Encoding`.
Serwer wysyła `no-transform`, żeby Cloudflare nie kompresował odpowiedzi.

Adres quick tunnel zmienia się przy każdym uruchomieniu — wszystkie 7 testów wykonać na jednym uruchomieniu tunelu i zapisać adres.

## 2. Wspólne ustawienia każdego testu (WebPageTest → Advanced Configuration)

| Ustawienie | Wartość |
|---|---|
| URL | `https://<adres>.trycloudflare.com/gallery.html` |
| Number of Tests to Run | **3** |
| Repeat View | **First View and Repeat View** |
| Capture Lighthouse Report | **włączone** (tylko Chrome) |
| Viewport / urządzenie | Desktop (domyślne) |
| Label | identyfikator testu z tabeli poniżej, np. `T1-fra-chrome-cable` |

## 3. Testy (projekt częściowy — 7 testów zamiast 27)

Test T1 jest punktem odniesienia dla wszystkich trzech serii.

| ID | Seria | Lokalizacja | Przeglądarka | Łącze |
|---|---|---|---|---|
| T1 | wszystkie | Frankfurt (DE) | Chrome | Cable (5/1 Mbps, 28 ms) |
| T2 | lokalizacje | Virginia / Dulles (US East) | Chrome | Cable |
| T3 | lokalizacje | Tokyo (JP) lub Sydney (AU) | Chrome | Cable |
| T4 | przeglądarki | Frankfurt | Firefox | Cable |
| T5 | przeglądarki | Frankfurt | Edge | Cable |
| T6 | łącza | Frankfurt | Chrome | 4G (9 Mbps, 170 ms) |
| T7 | łącza | Frankfurt | Chrome | 3G Fast (1,6 Mbps, 150 ms) |

Jeśli Frankfurt nie oferuje Firefox lub Edge, wykonać T4/T5 (i dodatkowo T1-bis: Chrome/Cable) w lokalizacji, która je oferuje (zwykle Dulles), i zanotować to w `links.txt`.

## 4. Gdzie zapisać wyniki

Plik `results/wpt/links.txt`, jedna linia na test:

```text
T1 https://www.webpagetest.org/result/XXXXXX_XX_XXX/
T2 https://www.webpagetest.org/result/.../
...
```

Na tej podstawie odczytywane są z publicznych wyników WPT (mediana, First View i Repeat View): TTFB, Bytes In, Requests, LCP, TBT, Load Time, Speed Index → `results/wpt/wpt.json` → raport z zajęć 7.

## 5. Lokalnie (bez tunelu)

```powershell
npm run measure:weight     # bramka ~5 MB
npm run test:local         # Chrome/Edge × (brak, Cable, 4G, 3G Fast) + Firefox/WebKit; FV/RV; 3 przebiegi
npm run test:lighthouse    # Lighthouse desktop + mobile; FV/RV; 3 przebiegi
```

Wyniki: `results/local/<data>/matrix.json|csv`, `results/lighthouse/<data>/summary.json`.
Throttling sieci lokalnie działa tylko w Chrome/Edge (CDP); Firefox i WebKit mierzone bez throttlingu.

## 6. Wykonane testy (2026-12-08)

Bez konta WebPageTest (Catchpoint Instant Test) można wybrać tylko region (US / Europe / Asia), urządzenie i profil łącza (WiFi, 3G, Fast3G, 4G, FIOS, 5G). Nie ma wyboru przeglądarki (zawsze Chrome), profilu Cable, liczby przebiegów ani Repeat View. Wykonano więc:

| ID | Region → agent | Łącze |
|---|---|---|
| W1 | Europe → Mediolan | WiFi 240/120 Mbps, 2 ms |
| W2 | US → Columbus, Ohio | WiFi |
| W3 | Asia → Tokio | WiFi |
| W4 | Europe → Mediolan | 4G 9 Mbps, 170 ms |
| W5 | Europe → Mediolan | 3G Fast 1,6 Mbps, 150 ms (przerwany po 30 s) |

Wyniki: `results/wpt/wpt.json`, linki: `results/wpt/links.txt`. Plan T1–T7 wykonano później z kontem — patrz sekcja 7.

## 7. Testy z kontem Catchpoint (2026-12-08, 05:20–06:20 UTC)

Po zalogowaniu (Catchpoint Starter, 150 przebiegów/mies.) dostępne są: wybór przeglądarki (tylko Chromium: Chrome, Edge, Brave, Canary), profil łącza (Customize → Connection), 3 przebiegi i Repeat View. Firefox nie jest oferowany. Plan T1–T7 zrealizowano jako C1–C10 (każdy test: Desktop, 3 przebiegi, First + Repeat View, Lighthouse; 6 przebiegów z puli na test):

| ID | Lokalizacja | Przeglądarka / urządzenie | Łącze |
|---|---|---|---|
| C1 | Frankfurt | Chrome | Cable (5/1 Mbps, 28 ms) |
| C2 | Dulles (USA) | Chrome | Cable |
| C3 | São Paulo | Chrome | Cable |
| C4 | Tokio | Chrome | Cable |
| C5 | Sydney | Chrome | Cable |
| C6 | Frankfurt | Edge | Cable |
| C7 | Frankfurt | Brave | Cable |
| C8 | Frankfurt | Chrome | 4G (9 Mbps, 170 ms) |
| C9 | Frankfurt | Chrome | 3G Fast (1,6 Mbps, 150 ms) |
| C10 | Frankfurt | Motorola G Power | 4G |

Wyniki odczytywane ze strony wyników (podsumowanie przebiegu medianowego + tabela Individual Runs) i zapisywane poleceniem:

```bash
node scripts/add-catchpoint-result.js C1 '<json>'   # → results/wpt/catchpoint-raw.jsonl
npm run build:story                                 # → results/wpt/catchpoint-2026-12-08.json, catchpoint-links.txt, wykresy
```

Linki do wyników portalu wymagają zalogowania na koncie, z którego uruchomiono test.

## 8. Po kroku 2: kompresja (2026-12-08, 07:20–08:20 UTC)

Serwer z kompresją (`npm start`), nowy tunel Cloudflare. Te same ustawienia co C1, C8, C9 (Desktop Chrome, Frankfurt, 3 przebiegi, Repeat View, Lighthouse):

| ID | Porównanie z | Łącze |
|---|---|---|
| K1 | C1 | Cable (5/1 Mbps, 28 ms) |
| K2 | C8 | 4G (9 Mbps, 170 ms) |
| K3 | C9 | 3G Fast (1,6 Mbps, 150 ms) |

Zapis: `node scripts/add-catchpoint-result.js K1 '<json>'`, potem `npm run build:story`.

## 9. Po kroku 3: cache i ścieżka renderowania (2026-12-08)

Serwer ze wszystkimi krokami (`npm start`), nowy tunel Cloudflare. Ustawienia jak wyżej (Desktop Chrome, 3 przebiegi, Repeat View, Lighthouse):

| ID | Porównanie z | Lokalizacja | Łącze |
|---|---|---|---|
| K4 | C1 (i K1) | Frankfurt | Cable (5/1 Mbps, 28 ms) |
| K5 | C8 (i K2) | Frankfurt | 4G (9 Mbps, 170 ms) |
| K6 | C9 (i K3) | Frankfurt | 3G Fast (1,6 Mbps, 150 ms) |
| K7 | C3 | São Paulo | Cable (5/1 Mbps, 28 ms) |

K4–K7 powtórzono 2026-12-08 po usunięciu sztucznych opóźnień serwera w `npm start` (testy 2949801, 2949812, 2949825, 2949842). Wcześniejsze wyniki K4–K7 (z opóźnieniem: 2949510, 2949534, 2949640, 2949660) są tylko w historii Catchpoint.
