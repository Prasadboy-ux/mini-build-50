# Testing & QA Report — MiniBuild_50

Verification combines per-project Python `pytest` suites, `ruff` static analysis, and an automated headless Chromium Playwright suite across responsive viewports (`1920×1080`, `1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`).

For every browser target and viewport, automated QA asserted:
1. `scrollWidth - clientWidth <= 1` (zero horizontal overflow).
2. Zero broken visible `<img>` elements (`complete && naturalWidth > 0`, checked across all lazy-loaded cards after full-page scroll).
3. Zero `console.error`, zero uncaught `pageerror`, and zero HTTP `>= 400` asset or API errors.

---

## 1. Python Lint & Full `pytest` Suite (`01`–`10`)

- **Static Analysis (`ruff check backend_core tools projects`):** `All checks passed!` (`exit=0`)
- **Enterprise Backend & Security Suite (`pytest -q`):** **`203 passed, 0 failed`** across all 10 Flask applications (`+7` new CSV RBAC & formula-injection tests added on `01, 02, 03, 04, 07, 08, 09` over the prior 196 baseline):

| # | Application | `pytest` Result | Highlights Covered |
| :---: | :--- | :---: | :--- |
| 01 | `01-cafe-brand` | **18 passed** | Storefront CMS, inquiry intake, `/api/admin/inquiries/export.csv` RBAC + formula safety |
| 02 | `02-digital-menu` | **31 passed** | Menu modifiers, server totals, PII redaction, KDS, `/api/admin/orders/export.csv` |
| 03 | `03-reservations` | **27 passed** | Table zoning, conflict locks, `/api/admin/reservations/export.csv` |
| 04 | `04-loyalty` | **28 passed** | Atomic vouchers, points ledger, `/api/loyalty/export.csv` & admin CSV export |
| 05 | `05-pos` | **26 passed** | Promo chips, half-up cent tax, formula-safe CSV closing |
| 06 | `06-inventory` | **22 passed** | Negative-stock guards, purchase receiving, CSV ledger |
| 07 | `07-subscription` | **13 passed** | Ownership-checked subscriptions, `/api/admin/subscriptions/export.csv` |
| 08 | `08-events` | **13 passed** | `BEGIN IMMEDIATE` capacity locks, `/api/admin/registrations/export.csv` |
| 09 | `09-catering` | **13 passed** | Quote builder, 5-stage tracker, `/api/admin/quotes/export.csv` |
| 10 | `10-analytics` | **12 passed** | SQL KPIs, date range queries, formula-safe CSV export |

---

## 2. Playwright Chromium Verification Results

### Root Showcase (`index.html`, `404.html`) — 6 Viewports
- **Viewports Verified:** `1920×1080`, `1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800` — **`0` horizontal overflow** on every viewport.
- **Verified Flows:**
  - All **60 project cards** (`20 Completed` across Vol 1 & Vol 6 + `40 Planned` across Vol 2–5) render cleanly with `0` broken images after scroll.
  - Status filters (`All=60`, `Completed=20`, `Planned=40`), Category filter (`Gaming & Cute Animation Studio=10`), Clear Filters, `/` keyboard search shortcut & live filter, Sort selector, and Grid/List toggle.
  - Dark/light theme toggle & reload persistence via `localStorage`.
  - Contact section wired to `js/site-config.js` (`P. Prasad` branding, `https://github.com/Prasadboy-ux`, Copy Email interaction).
  - Detail routes (`#/project/01-cafe-brand`, `#/project/11-sprint-board` planned indicator, `#/project/51-pixel-pet-world`), unknown hash `#/project/99-invalid-slot` (`#notFoundView`), and standalone `404.html`.

### Volume 6 Gaming & Cute Animation Studio (`51`–`60`)
All 10 games were verified in Chromium across `1440×900`, `768×1024`, `390×844`, and `360×800` with **`0` horizontal overflow**, `0` console/page/HTTP errors, `0` broken images, Graphics Quality (`low`/`medium`/`high`) persistence (`mb50_gfx_quality`), Settings modal toggles, Start/Pause/Resume & Mute (`aria-pressed`) toggles, saved-state persistence (`51, 54, 56, 59`), **active `WebGL2` context verification** on `54, 58, 60`, `rAF` frame rate (`45–63 FPS`) & `10 MB` heap checks, and BEFORE/AFTER captures stored under [`docs/screenshots/volume6-before/`](screenshots/volume6-before/) and [`docs/screenshots/volume6-after/`](screenshots/volume6-after/) (with Showcase thumbnails updated in `assets/screenshots/games/`):
- **True WebGL2 3D:** `54-tiny-aquarium` (`45 FPS`) · `58-bubble-pop-galaxy` (`47 FPS`) · `60-rhythm-star` (`63 FPS`).
- **Physical 2.5D / CSS 3D:** `51-pixel-pet-world` (`59 FPS`) · `52-kawaii-match-puzzle` (`62 FPS`) · `53-little-adventure-run` (`61 FPS`) · `55-kawaii-character-studio` (`61 FPS`) · `56-mini-farm-life` (`62 FPS`) · `57-memory-magic` (`61 FPS`) · `59-dream-room-designer` (`62 FPS`).
- See [`docs/VOLUME6_VISUAL_AUDIT.md`](VOLUME6_VISUAL_AUDIT.md) for the complete rendering matrix and BEFORE/AFTER visual comparison.

### Live Flask Applications (`01`–`10` at `/` & `/demo/index.html`)
All 10 Flask apps booted against isolated SQLite instances seeded via `ensure_users()` + `seed_domain()` and were verified in Chromium across `1440×900` (`/`), `390×844` (`/`), and `1440×900` (`/demo/index.html`):
- **`0` horizontal overflow**, `0` console/CSP/page/HTTP errors, `0` broken images, and verified P. Prasad attribution in live rendered DOM.

---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
