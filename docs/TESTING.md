# Testing & QA Report — MiniBuild 50

Verification combined per-project `pytest` backend suites and an automated headless Chromium Playwright suite across five responsive viewports:

- `1440 × 900` (Desktop)
- `1280 × 800` (Laptop)
- `768 × 1024` (Tablet)
- `390 × 844` (Mobile)
- `360 × 800` (Small mobile)

For every rendered target and viewport, automated browser QA asserted:
1. `scrollWidth - clientWidth <= 1` (zero horizontal overflow).
2. Zero broken visible `<img>` elements (`complete && naturalWidth > 0`).
3. Zero `console.error`, zero uncaught `pageerror`, zero failed HTTP `>= 400` local/static asset responses.

---

## Showcase & Volume One Static Verification (Playwright Chromium)

| Target | Viewports Verified | Overflow / Broken Assets / Console Errors | Verified Flows |
| :--- | :--- | :--- | :--- |
| Showcase (`index.html`, `404.html`) | `1440`, `1280`, `768`, `390`, `360` | `0` overflow, `0` broken images, `0` console/page/HTTP errors | Dark/light theme toggle & reload persistence, brand sort (`Atelier Pour` first), Grid/List toggle & reload persistence, category card jump filter (`3 OF 10`), `/` shortcut synchronous search focus, search clear & empty-state reset, `#/project/01-cafe-brand` detail & breadcrumbs (`hero` & preview `iframe` hidden until requested), back-to-top button, unknown hash 404 panel (`#notFoundView`), standalone `404.html` |
| Volume One Static (`projects/01`–`10/index.html`) | `1440`, `390` | `0` overflow, `0` broken images, `0` console errors (offline-safe), `0` `opacity: 0` trapped `[data-reveal]` elements | Verified all 10 static demos load cleanly offline with visible content |

---

## Premium Edition Live Flask Apps & `pytest` Verification

Each application (`01`–`10`) was migrated (`flask --app app db upgrade`), seeded (`flask --app app seed`) into an isolated SQLite database, served over Werkzeug, and exercised end-to-end across all five viewports (`1440`, `1280`, `768`, `390`, `360`). All routes returned `0` console/page/HTTP errors, `0` broken images, `0` horizontal overflow, properly hidden `[hidden]` controls (`#logoutBtn` hidden while logged out), valid mobile `.nav-toggle` dimensions (`>= 34×34px`), and styled HTTP `404` responses on invalid paths.

| # | Project | `pytest` Result | Playwright Live Checks |
| :--- | :--- | :--- | :--- |
| 01 | `01-cafe-brand` | **10 passed** | 5 viewports (`0` overflow), gallery lightbox open/next/Escape close, branded `404` |
| 02 | `02-digital-menu` | **22 passed** | 5 viewports (`0` overflow), live menu search filter & empty clear CTA, quick-add cart increment, branded `404` |
| 03 | `03-reservations` | **18 passed** | 5 viewports (`0` overflow), quick date chip selection & floor-plan render, branded `404` |
| 04 | `04-loyalty` | **19 passed** | 5 viewports (`0` overflow), high-contrast `#heroAuthBtn`, customer sign-in/sign-out session flow & `[hidden]` guard, branded `404` |
| 05 | `05-pos` | **18 passed** | 5 viewports (`0` overflow), tile click + promo chip (`#estDiscountRow` visibility toggle), branded `404` |
| 06 | `06-inventory` | **14 passed** | 5 viewports (`0` overflow), par-level meter rendering, search empty state reset button, branded `404` |
| 07 | `07-subscription` | **5 passed** | 5 viewports (`0` overflow), cadence plan selection & live quote recalculation, branded `404` |
| 08 | `08-events` | **4 passed** | 5 viewports (`0` overflow), workshop search filter & reset, branded `404` |
| 09 | `09-catering` | **4 passed** | 5 viewports (`0` overflow), quote code tracker (`GT-2026-1004`) 5-step stage rail, branded `404` |
| 10 | `10-analytics` | **4 passed** | 5 viewports (`0` overflow), keyboard focus updates on SVG revenue points & hourly bars, mobile drawer toggle at `390px`, branded `404` |

**Combined Backend Suite Total:** `118 passed`, `0 failed` across all 10 applications.

---

## Reproducing Locally

```bash
# 1. Serve showcase statically from repo root
python -m http.server 8000

# 2. Optional: initialize & run any Flask app (ports 5101-5110)
cd projects/01-cafe-brand
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py

# 3. Run backend tests inside any project directory
python -m pytest -q
```
