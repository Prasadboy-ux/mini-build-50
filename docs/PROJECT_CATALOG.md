# Project Catalog — MiniBuild 50

## Premium Edition (current)

Ten independent full-stack Flask applications. Every brand, address, price, person, reservation, stock level, loyalty balance and metric is **fictional demonstration data**. Payments, email and external integrations are simulated. Each application has its own SQLite database, Alembic migrations, seed command, role-based auth, REST API, pytest suite and bespoke vanilla frontend. Ports 5101–5110; see [`ARCHITECTURE.md`](ARCHITECTURE.md), [`SECURITY.md`](SECURITY.md) and root `js/projects-data.js` for the authoritative per-app feature summaries, tech badges, screenshot paths and documentation links.

| # | Slug | Brand | Port | Primary persisted domain records |
| --- | --- | --- | --- | --- |
| 01 | `01-cafe-brand` | Aurelia Coffee House | 5101 | `PageSection`, `MenuHighlight`, `GalleryItem`, `Inquiry` |
| 02 | `02-digital-menu` | Verde Kitchen & Coffee | 5102 | categories, products, modifier groups/options, orders & items |
| 03 | `03-reservations` | The Marble Room | 5103 | dining tables, customers, conflict-safe reservations |
| 04 | `04-loyalty` | Kin & Kettle | 5104 | loyalty accounts, points ledger, rewards, vouchers |
| 05 | `05-pos` | Counter OS | 5105 | products, discounts, sales transactions, receipts, closing |
| 06 | `06-inventory` | Mill & Stock | 5106 | ingredients, stock movements, suppliers, purchases |
| 07 | `07-subscription` | Solstice Roast Club | 5107 | coffees, plans, subscriptions, invoices, orders |
| 08 | `08-events` | Atelier Pour | 5108 | events, registrations, participants, attendance |
| 09 | `09-catering` | Grand Table Catering | 5109 | packages, add-ons, customers, quotes, stage logs |
| 10 | `10-analytics` | Sable & Ember | 5110 | sales, sale lines, products, inventory snapshots |

---

## Volume One static demo edition (preserved)

Ten standalone café business projects served at `/demo/index.html` inside each Flask app and directly from disk. All state is browser-local (`localStorage`); there is no backend, payment processor or email delivery.

## Summary table

| # | Slug | Brand | Category | Primary interaction | Storage key |
| --- | --- | --- | --- | --- | --- |
| 01 | `01-cafe-brand` | Aurelia Coffee House | Brand | Parallax editorial story + validated contact form | — (form only) |
| 02 | `02-digital-menu` | Verde Kitchen & Coffee | Commerce | Customizable menu, cart, promo, simulated checkout | `mb50-verde-orders` |
| 03 | `03-reservations` | The Marble Room | Bookings | Date/time/floor-plan booking & cancellation | `mb50-marble-bookings` |
| 04 | `04-loyalty` | Kin & Kettle | Growth | Points, 8-stamp card, rewards, vouchers | `mb50-kin-loyalty` |
| 05 | `05-pos` | Counter OS | Operations | Till, discounts, receipts, shift history | `mb50-counter-orders` |
| 06 | `06-inventory` | Mill & Stock | Operations | Stock ledger, alerts, movements, CSV export | `mb50-mill-stock` |
| 07 | `07-subscription` | Solstice Roast Club | Commerce | Bag variants + subscription plan management | `mb50-solstice-data` |
| 08 | `08-events` | Atelier Pour | Bookings | Capacity-aware workshop seat reservations | `mb50-atelier-events` |
| 09 | `09-catering` | Grand Table Catering | Commerce | Itemized quotation builder + status tracker | `mb50-grand-table-requests` |
| 10 | `10-analytics` | Sable & Ember | Operations | SVG charts, range switcher, CSV export | — (in-memory dataset) |

## Detailed entries

### 01 — Aurelia Coffee House · Brand & Storefront
- **Identity:** Obsidian, ivory and copper; Instrument Serif display.
- **Content:** Six editorial chapters (hero, story, craft, seasonal menu, visit, contact).
- **Interactions:** Parallax hero, IntersectionObserver chapter reveals, animated counters, mobile menu toggle, validated contact form with simulated success.
- **Assets:** `hero-espresso.jpg`, `espresso-bar.jpg`, `pastry.jpg`, `cafe-interior.jpg`.

### 02 — Verde Kitchen & Coffee · Digital Menu & Ordering
- **Identity:** Forest green, sage and clay.
- **Content:** 12 products across Coffee, Kitchen and Bakery.
- **Interactions:** Category filters, customization modal (size, milk, extras), cart quantity controls, 8.5% tax, `VERDE10` 10% promo, simulated checkout, persistent order history.

### 03 — The Marble Room · Table Reservations
- **Identity:** Navy and champagne.
- **Content:** 8 tables across Window, Lounge and Counter zones; seven-day date chips; seating times.
- **Interactions:** Capacity and conflict filtering, guest form validation, confirmation ticket with code, cancellation that frees the slot, persistent booking management.

### 04 — Kin & Kettle · Loyalty Program
- **Identity:** Terracotta, oat and amber.
- **Content:** 3 tiers, 8 rewards, 8-stamp card, activity ledger.
- **Interactions:** Purchase simulator (+65 pts / +1 stamp, +55 pts / +1 stamp), stamp-card redemption, point redemption with exact deduction, voucher overlays, reset demo.

### 05 — Counter OS · Point of Sale
- **Identity:** Charcoal and lime operational UI.
- **Content:** 24 SKUs, 3 discount codes, payment methods, receipt layout.
- **Interactions:** `/` search shortcut, category filters, tap-to-add, quantity buttons, `STAFF20` / `LOYAL5` / `MORNING10`, 8.5% tax, simulated receipt with print, order history and shift KPIs.

### 06 — Mill & Stock · Inventory Management
- **Identity:** Steel blue, kraft and orange.
- **Content:** 24 ingredients in 6 categories, supplier directory with lead times.
- **Interactions:** Par-level KPI recalculation, search/category/status filters, low-stock quick stock-in, stock-in/out movement validation, ledger history, CSV export, reset demo.

### 07 — Solstice Roast Club · Coffee Subscription
- **Identity:** Plum, parchment and brass.
- **Content:** Single-origin and blend catalogue with tasting notes and specs.
- **Interactions:** Bag size/grind pricing, shipping threshold ($4.50 under $40), simulated bag checkout, plan builder with weekly/bi-weekly/monthly discounts, pause/resume, skip, change frequency, cancel.

### 08 — Atelier Pour · Events & Workshops
- **Identity:** Ochre, linen and burgundy.
- **Content:** 6 workshops across Brewing, Tasting and Baking.
- **Interactions:** Category filters, remaining-seat tracking, multi-seat registration with validation, confirmation codes, cancellation restoring capacity, reset demo.

### 09 — Grand Table Catering · Quotation Builder
- **Identity:** Olive, bone and gold.
- **Content:** 4 packages, 10–200 guest slider, service styles, food & beverage add-ons.
- **Interactions:** Live itemized estimate, validated quote submission, generated request ID, 4-stage status advancement, persistent request tracking.

### 10 — Sable & Ember · Café Analytics
- **Identity:** Obsidian, ice, mint and coral.
- **Content:** 90 deterministic days of sample revenue and order records; 10 products; 12 operating hours.
- **Interactions:** 7/30/90-day ranges, animated KPI counters, interactive SVG trend chart with hover tooltip, category bars, best-seller table, hourly bars, daily breakdown, range-aware CSV export.

## Running a single project

Each directory contains its own `index.html`, `style.css`, `script.js` and `README.md`. From the repository root:

```bash
python -m http.server 8000
# then open http://localhost:8000/projects/<slug>/
```

Opening the project's `index.html` directly also works because all image paths are relative to `../../assets/images/`.

---

## Volumes 2–5 Planned Roadmap (`11`–`50`)

Entries `11`–`50` in `js/projects-data.js` map out future builds across **Operations & Productivity** (`11`–`20`), **FinTech & Data Engineering** (`21`–`30`), **Developer Tools & Automation** (`31`–`40`), and **AI Utilities & Enterprise SaaS** (`41`–`50`). All 40 carry explicit `status: "planned"` flags in the showcase so they are never misrepresented as completed applications.

---

## Volume 6 — Gaming & Cute Animation Studio (`51`–`60`, Completed)

Ten standalone HTML5 + CSS3 + Vanilla ES6+ JavaScript pastel/kawaii games under `projects/`:

| # | Slug | Title | Core Mechanics & Persistence |
| :---: | :--- | :--- | :--- |
| 51 | `51-pixel-pet-world` | **Pixel Pet World** | Canvas pixel sprite companion, care bars, mini-game, evolution & `localStorage` |
| 52 | `52-kawaii-match-puzzle` | **Kawaii Match Puzzle** | 8×8 match-3 cascades, striped/bomb power gems, levels & high-score persistence |
| 53 | `53-little-adventure-run` | **Little Adventure Run** | Canvas 2D endless runner, double-jump, slide dodge, magnets/shields & coins |
| 54 | `54-tiny-aquarium` | **Tiny Aquarium** | Canvas AI steering fish, Feed/Clean/Bubbles/Pet tools, Pearl shop & lighting |
| 55 | `55-kawaii-character-studio` | **Kawaii Character Studio** | 6-layer SVG chibi creator, timed Style Challenge, Lookbook & PNG card export |
| 56 | `56-mini-farm-life` | **Mini Farm Life** | 4×4 farming sim, 5 crops, watering/boost tools, villager orders & Barn Shop |
| 57 | `57-memory-magic` | **Memory Magic** | 3D CSS card flips across 4 grid stages (`4×3` to `6×4`), combos & Magic Peek |
| 58 | `58-bubble-pop-galaxy` | **Bubble Pop Galaxy** | Canvas 2D hex-grid shooter, wall ricochets, BFS 3+ clear & gravity cascades |
| 59 | `59-dream-room-designer` | **Dream Room Designer** | Draggable furniture studio, Day/Sunset/Fairy lights, Client Challenge & save slots |
| 60 | `60-rhythm-star` | **Rhythm Star** | 4-lane (`D/F/J/K`) concert rhythm game synced to synthesized Web Audio tracks |

---

**Created & Developed by P. Prasad**  
*"Designed, Built & Developed with passion by P. Prasad."*
