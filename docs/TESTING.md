# Testing & QA Report — MiniBuild 50, Volume One

All checks below were **executed** against a local static HTTP server serving the repository root (`http://127.0.0.1:4173`) with headless Chromium via Playwright (QA tooling kept outside the deliverables).

## Viewport matrix

Every page was checked at:

- 1440 × 900 (desktop)
- 1024 × 768 (small desktop / landscape tablet)
- 768 × 1024 (portrait tablet)
- 390 × 844 (modern phone)
- 360 × 800 (compact phone)

For each viewport the QA script scrolled the full page (triggering lazy images and IntersectionObserver reveals) and asserted:

1. `document.documentElement.scrollWidth - window.innerWidth === 0` — no horizontal overflow.
2. No image with `img.complete && img.naturalWidth === 0` — no broken assets.
3. Zero `console.error`, zero uncaught `pageerror`, zero failed local/network asset requests. Optional Google Fonts CDN fetches (`fonts.googleapis.com` / `fonts.gstatic.com`) are progressive enhancement and were excluded from the failure assertion because the QA environment blocks them; local font stacks render in their place.

## Results — ten projects

| # | Project | 5-viewport layout & assets | Console / network | Functional checks |
| --- | --- | --- | --- | --- |
| 01 | `01-cafe-brand` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | Contact form validation + simulated success, mobile nav toggle |
| 02 | `02-digital-menu` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | 12 products, customization, cart math ($14.00 sub / $1.19 tax / $15.19 total), `VERDE10` → $13.67, checkout, order persistence |
| 03 | `03-reservations` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | Empty-form rejection, date chips, time slots, table selection, confirmation code, cancellation, reload persistence |
| 04 | `04-loyalty` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | +65 points / +1 stamp, 8-stamp completion, free-brew voucher, exact-point reward deduction, history, persistence |
| 05 | `05-pos` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | Product tiles, subtotal/tax/discount (`STAFF20`), charge button parity, receipt, order history view, persistence |
| 06 | `06-inventory` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | 24 SKUs, 17 low-stock alerts, quick stock-in reduces alert count, movement ledger, filter empty state, CSV download, persistence |
| 07 | `07-subscription` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | Coffee modal, bag $29.00 + $4.50 shipping = $33.50, checkout confirmation, live plan preview $14.40, create/pause/skip, persistence |
| 08 | `08-events` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | 6 workshops, modal, 2-seat price $96, registration confirmation, ticket cancellation & seat release |
| 09 | `09-catering` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | 4 packages, quote $893.00 → $959.00 with add-on, validated request submission, status advancement, persistence |
| 10 | `10-analytics` | Pass — 0 overflow, 0 broken | 0 errors, 0 failed | 30-day revenue $61,617 → 7-day $15,356 after counter animation, SVG trend paths, category bars, top sellers, hourly bars, CSV download |

## Results — showcase

- Homepage at all five viewports: 0 overflow, 0 broken images, 0 console errors, 0 failed requests.
- Directory: 10 cards generated from `js/projects-data.js`; `Operations` filter → 3 cards; `Operations` + search `csv` → 2 cards; unmatched query shows empty state; reset restores 10 cards.
- Mobile navigation opens and closes with `aria-expanded` toggling.
- Hash-routed detail pages (`#/project/01-cafe-brand`, `#/project/05-pos`, `#/project/10-analytics`): detail content, feature lists, four source links and iframe live preview render; 0 overflow at all five viewports.
- Link audit: all local links in the showcase (source files, docs, repository panel) resolve with HTTP 200.

## Defects found and fixed during QA

1. **`10-analytics` runtime error:** `const share = periodOrders = ...` attempted to assign to an undeclared variable in strict mode, throwing `periodOrders is not defined` on load. Fixed to `const share = data.reduce(...)`.
2. **Mobile overflow in `07-subscription` and `09-catering`:** long `<select>` text gave form grid items a wide intrinsic minimum at 390px and 360px. Fixed with `min-width:0` on grid children and `width:100%;min-width:0` on `.field input, .field select`.
3. **Empty `src` placeholders:** modal `<img>` elements in `02`, `07`, `08` and the showcase detail view had no initial `src`, counting as broken images before a modal/detail opened. Given valid local default photographs.

## Screenshots

Captures are stored in `assets/screenshots/` for human visual review. Automated verification in this session relied on DOM layout metrics, asset loading, console/network events and functional assertions; no pixel-level visual inspection was performed by the QA runtime.

## Reproducing the checks

Serve the root with any static server, for example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/` and each `http://localhost:8000/projects/<slug>/`, testing the interactions listed above at the five viewports. CSV downloads, modals and `localStorage` persistence require a browser with JavaScript enabled.
