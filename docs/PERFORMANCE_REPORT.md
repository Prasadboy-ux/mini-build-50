# Performance Report — MiniBuild 50

## Measurement Methodology & Tool Availability

- **Executed Measurements:** Real Chromium browser Performance Navigation & Paint API telemetry (`performance.getEntriesByType('navigation' | 'paint' | 'resource')`) recorded at `1440 × 900` inside Playwright Chromium against live Werkzeug WSGI HTTP servers (`01`–`10`) and static HTTP serving (`Showcase` + `404.html`).
- **Tool Disclosure:** `lighthouse` CLI is not installed in this local offline Windows environment; no synthetic or fabricated Lighthouse scores are reported.

---

## Measured Chromium Paint, Load & Transfer Metrics (`1440 × 900`)

| Target | First Contentful Paint (`FCP`) | DOM Interactive | Page Load Event | Resource Count | Transferred Payload | Caching & Lazy Loading Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Root Showcase** (`index.html`) | `492 ms` | `—` | `508 ms` | `—` | `10,778 KB` | Loads preview PNG gallery in `.cards-grid`; uses `loading="lazy"` on card `<img>` thumbnails (`js/main.js` L259). Converting preview PNGs to WebP/AVIF would substantially trim Showcase total transfer. |
| **Root Standalone 404** (`404.html`) | `64 ms` | `—` | `26 ms` | `—` | `0 KB` external | Self-contained HTML/CSS response with minimal inline assets. |
| `01-cafe-brand` (Aurelia) | `304 ms` | `172 ms` | `254 ms` | `10` | `1,295 KB` | Below-the-fold story/gallery `<img>` tags include `loading="lazy"` and explicit `width`/`height` dimensions to curb CLS. |
| `02-digital-menu` (Verde) | `272 ms` | `159 ms` | `227 ms` | `13` | `2,283 KB` | Menu cards use `loading="lazy" width="600" height="400"`; local CSS/JS cached (`3600s` default); `/api/*` explicitly `no-store`. |
| `03-reservations` (The Marble Room) | `312 ms` | `256 ms` | `263 ms` | `6` | `381 KB` | Minimal 6-request waterfall; fast SQLite availability JSON + inline SVG room UI. |
| `04-loyalty` (Kin & Kettle) | `252 ms` | `151 ms` | `165 ms` | `5` | `50 KB` | Lightest interactive Flask app (`50 KB` over `5` requests; SVG icons avoid heavy raster loads). |
| `05-pos` (Counter OS) | `292 ms` | `245 ms` | `245 ms` | `6` | `216 KB` | Instant operator keyboard catalog using `6` requests and inline SVG symbols. |
| `06-inventory` (Mill & Stock) | `280 ms` | `235 ms` | `235 ms` | `7` | `294 KB` | Dense operational dashboard loads in `235 ms` across `7` requests. |
| `07-subscription` (Solstice) | `296 ms` | `260 ms` | `260 ms` | `11` | `1,304 KB` | Roast catalog photography uses `loading="lazy"`. |
| `08-events` (Atelier Pour) | `392 ms` | `329 ms` | `329 ms` | `11` | `1,605 KB` | Workshop photography uses `loading="lazy"`. |
| `09-catering` (Grand Table) | `368 ms` | `313 ms` | `314 ms` | `10` | `982 KB` | Package cards use `loading="lazy"`; sub-`1 MB` transfer. |
| `10-analytics` (Sable & Ember) | `376 ms` | `303 ms` | `303 ms` | `7` | `199 KB` | Hand-crafted inline SVG trend & hourly bar charts eliminate heavy third-party charting libraries (`199 KB` total). |

---

## Performance Optimizations Applied & Verified

1. **Zero External Font/Script Blocking:** Eliminated all `fonts.googleapis.com` / external CDN links from all HTML entry points, cutting third-party DNS/TLS/network bottlenecks completely.
2. **Cache Differentiation (`backend_core/__init__.py` & `config.py`):** Applied `SEND_FILE_MAX_AGE_DEFAULT = 3600` (`static`), `max_age=3600` (`/media`), and strict `Cache-Control: no-store` on `/api/*` endpoints so dynamic auth/business data is never cached unintentionally.
3. **Database Query Indexing (`01`, `03`, `04`, `05`, `06`, `07`, `09`):** Added SQL indexes on high-cardinality foreign keys and status/date lookup columns via reversible Alembic migrations.
4. **Deferred Script Execution & Lazy Media:** Production Flask templates load `/static/app.js` with `defer`, preventing parser blocking before first paint (`FCP` under `400 ms` on all 10 Flask apps).

---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
