# MiniBuild_50 — Full-Stack Portfolio & Volume 6 Expansion

**Created & Developed by P. Prasad**  
*"Designed, Built & Developed with passion by P. Prasad."*

A full-stack portfolio showcase spanning **60 project slots across 6 Volumes**:
- **Volume 1 — Core Hospitality SaaS Suite (`01`–`10`, Completed):** 10 standalone Python 3 / Flask / SQLite / SQLAlchemy / Alembic applications with role-based auth, CSRF protection, formula-safe CSV exports, Print/PDF views, preserved Volume One `/demo/index.html` static builds, and bespoke HTML5/CSS3/Vanilla ES6+ JS interfaces.
- **Volumes 2–5 — Extended Full-Stack Tracks (`11`–`50`, Planned Roadmap):** 40 transparently labeled planned slots covering Operations & Productivity (`11`–`20`), FinTech & Data Engineering (`21`–`30`), Developer Tools & Automation (`31`–`40`), and AI Utilities & Enterprise SaaS (`41`–`50`). Zero fabricated builds, demos, or GitHub links.
- **Volume 6 — Gaming & Cute Animation Studio (`51`–`60`, Completed):** 10 playable browser games spanning **True Real-Time WebGL2 3D** (`54-tiny-aquarium`, `58-bubble-pop-galaxy`, `60-rhythm-star`) and **Physical 2.5D Material Canvas / SVG / CSS 3D** (`51`, `52`, `53`, `55`, `56`, `57`, `59`) built on a shared `projects/shared/` studio & GLSL ES 3.00 module with `Low`/`Medium`/`High` Graphics Quality settings, `Reduced Motion`, synthesized Web Audio SFX, keyboard & touch controls, and `localStorage` persistence.

> **Honest Scope & Simulation Disclaimer:** **20 builds are implemented and playable (`01`–`10` and `51`–`60`)**; builds `11`–`50` are marked **Planned**. All Volume 1 cafés, menus, bookings, stock levels, loyalty ledgers, and analytics datasets are fictional demonstration data, with local-only email/payment simulation.

---

## Developer Identity & Contact Configuration

- **Developer:** P. Prasad
- **Brand:** MiniBuild_50 — Full-Stack Development Portfolio
- **Focus:** Frontend Development, Backend Development, Python, Automation, UI/UX Design & Software Engineering
- **GitHub:** [https://github.com/Prasadboy-ux](https://github.com/Prasadboy-ux)
- **Centralized Profile Config:** [`js/site-config.js`](js/site-config.js) stores `email`, `linkedin`, `github`, and `website` fields cleanly in one place (`[INSERT YOUR EMAIL]`, `[INSERT YOUR LINKEDIN PROFILE URL]`, `[INSERT YOUR PORTFOLIO URL]` placeholders remain untouched until updated by the owner).

---

## Portfolio Previews

| Showcase (Dark) | Showcase (Mobile 390px) | Showcase (Detail Route) |
| :---: | :---: | :---: |
| ![Showcase Desktop](docs/screenshots/showcase/desktop-1440.png) | ![Showcase Mobile](docs/screenshots/showcase/mobile-390.png) | ![Showcase Detail](docs/screenshots/showcase/detail-01-1440.png) |

---

## Project Directory Structure

```text
mini-build-50/
├── index.html                  # 60-slot portfolio dashboard showcase
├── 404.html                    # Custom 404 recovery page
├── css/
│   ├── style.css               # Obsidian dark & parchment light design system
│   └── responsive.css          # Desktop, tablet & mobile breakpoints
├── js/
│   ├── site-config.js          # Centralized developer contact & branding config
│   ├── motion.js               # GPU-composited Web Animations & reveal choreography
│   ├── projects-data.js        # Authoritative 60-slot VOLUMES 1–6 catalog
│   └── main.js                 # Filtering, search, detail routes, CSV export & contact UI
├── backend_core/               # Shared Flask security, auth, CSV export & config module
├── tools/
│   └── setup_core.py           # Syncs backend_core into projects/01–10/app/
├── projects/
│   ├── 01-cafe-brand/ ... 10-analytics/           # Volume 1 Flask + SQLite full-stack apps
│   └── 51-pixel-pet-world/ ... 60-rhythm-star/    # Volume 6 playable kawaii HTML5/Canvas games
├── assets/
│   ├── images/                 # Local café photography
│   └── screenshots/games/      # Desktop (1440) & Mobile (390) captures for games 51–60
└── docs/                       # Architecture, audits, design system, testing & changelog
```

---

## Completed Projects Catalog

### Volume 1 — Full-Stack Hospitality & Commerce Suite (`01`–`10`)

| # | Slug | Brand | Port | Key Capabilities & Upgrades | Preview |
| :---: | :--- | :--- | :---: | :--- | :---: |
| 01 | [`projects/01-cafe-brand/`](projects/01-cafe-brand/) | **Aurelia Coffee House** | `5101` | Storefront CMS, lightbox modal, validated inquiry intake & `/api/admin/inquiries/export.csv` | [Preview](docs/screenshots/01-cafe-brand/home-1440.png) |
| 02 | [`projects/02-digital-menu/`](projects/02-digital-menu/) | **Verde Kitchen & Coffee** | `5102` | Searchable modifiers, server totals/tax, PII-redacted order tracker, KDS & CSV export | [Preview](docs/screenshots/02-digital-menu/home-1440.png) |
| 03 | [`projects/03-reservations/`](projects/03-reservations/) | **The Marble Room** | `5103` | Zoned 8-table floor plan, conflict-safe seat bookings, staff board & CSV export | [Preview](docs/screenshots/03-reservations/home-1440.png) |
| 04 | [`projects/04-loyalty/`](projects/04-loyalty/) | **Kin & Kettle** | `5104` | Member stamp card, points ledger, tier upgrades, atomic vouchers & member/admin CSV export | [Preview](docs/screenshots/04-loyalty/home-1440.png) |
| 05 | [`projects/05-pos/`](projects/05-pos/) | **Counter OS** | `5105` | Keyboard `/` POS register, promo chips, receipt print view & formula-safe CSV closing | [Preview](docs/screenshots/05-pos/home-1440.png) |
| 06 | [`projects/06-inventory/`](projects/06-inventory/) | **Mill & Stock** | `5106` | Ingredient valuation, par-level alerts, atomic negative-stock guards, Print & CSV ledger | [Preview](docs/screenshots/06-inventory/home-1440.png) |
| 07 | [`projects/07-subscription/`](projects/07-subscription/) | **Solstice Roast Club** | `5107` | Single-origin cadence pricing, ownership-checked member subscriptions, Print & CSV export | [Preview](docs/screenshots/07-subscription/home-1440.png) |
| 08 | [`projects/08-events/`](projects/08-events/) | **Atelier Pour** | `5108` | Workshop calendar, `BEGIN IMMEDIATE` capacity locks, attendee roster & CSV export | [Preview](docs/screenshots/08-events/home-1440.png) |
| 09 | [`projects/09-catering/`](projects/09-catering/) | **Grand Table Catering** | `5109` | Package/guest builder, 5-stage quote tracker, Print brief & formula-safe CSV export | [Preview](docs/screenshots/09-catering/home-1440.png) |
| 10 | [`projects/10-analytics/`](projects/10-analytics/) | **Sable & Ember Analytics** | `5110` | SQL date-range KPIs, accessible SVG trend/hourly charts, Print report & CSV export | [Preview](docs/screenshots/10-analytics/home-1440.png) |

### Volume 6 — Gaming & Cute Animation Studio (`51`–`60`)

| # | Game | Rendering Tier & Highlights | Preview |
| :---: | :--- | :--- | :---: |
| 51 | [`projects/51-pixel-pet-world/`](projects/51-pixel-pet-world/) | **2.5D Studio** — Sunlit oak pet sanctuary, fur-shaded SVG pets, Star Catch mini-game, Continue save | [Desktop](assets/screenshots/games/51-pixel-pet-world-1440.png) |
| 52 | [`projects/52-kawaii-match-puzzle/`](projects/52-kawaii-match-puzzle/) | **2.5D Jewel Board** — Velvet & brass 8×8 board, faceted crystal charms, shatter FX & combos | [Desktop](assets/screenshots/games/52-kawaii-match-puzzle-1440.png) |
| 53 | [`projects/53-little-adventure-run/`](projects/53-little-adventure-run/) | **2.5D Canvas** — 5-layer alpine parallax, volumetric sunlight shafts, double jump & slide | [Desktop](assets/screenshots/games/53-little-adventure-run-1440.png) |
| 54 | [`projects/54-tiny-aquarium/`](projects/54-tiny-aquarium/) | **True WebGL2 3D** — Perspective tank, shader seabed caustics, articulated 3D fish & Fresnel bubbles | [Desktop](assets/screenshots/games/54-tiny-aquarium-1440.png) |
| 55 | [`projects/55-kawaii-character-studio/`](projects/55-kawaii-character-studio/) | **2.5D Portrait Stage** — Dark rim-lit cyclorama, 6-layer SVG rig, Lookbook & studio PNG export | [Desktop](assets/screenshots/games/55-kawaii-character-studio-1440.png) |
| 56 | [`projects/56-mini-farm-life/`](projects/56-mini-farm-life/) | **2.5D Homestead** — Skyline horizon, wet/dry sculpted loam beds, 4-stage SVGs & villager orders | [Desktop](assets/screenshots/games/56-mini-farm-life-1440.png) |
| 57 | [`projects/57-memory-magic/`](projects/57-memory-magic/) | **CSS 3D Salon** — Emerald felt table, foil card backs, 12 enamel medallion SVGs & Magic Peek | [Desktop](assets/screenshots/games/57-memory-magic-1440.png) |
| 58 | [`projects/58-bubble-pop-galaxy/`](projects/58-bubble-pop-galaxy/) | **True WebGL2 3D** — Fresnel 3D glass spheres, metallic cannon, hex-grid BFS & shard particles | [Desktop](assets/screenshots/games/58-bubble-pop-galaxy-1440.png) |
| 59 | [`projects/59-dream-room-designer/`](projects/59-dream-room-designer/) | **2.5D Cutaway** — Oak plank floor, window sunbeam (`Day`/`Sunset`/`Fairy`), 14 shaded SVGs & slots | [Desktop](assets/screenshots/games/59-dream-room-designer-1440.png) |
| 60 | [`projects/60-rhythm-star/`](projects/60-rhythm-star/) | **True WebGL2 3D** — Perspective concert highway, chrome rails, spinning 3D star gems & Web Audio | [Desktop](assets/screenshots/games/60-rhythm-star-1440.png) |

See [`docs/VOLUME6_VISUAL_AUDIT.md`](docs/VOLUME6_VISUAL_AUDIT.md) for the full visual audit, `WebGL2` vs `2.5D` breakdown, FPS metrics, and BEFORE/AFTER comparisons (`docs/screenshots/volume6-before/` vs `docs/screenshots/volume6-after/`).

---

## Technology Stack

- **Frontend Showcase & Volume 6 Games:** HTML5, CSS3 custom properties & 3D transforms, Vanilla ES6+ JavaScript, WebGL2 / GLSL ES 3.00 (`vol6-webgl.js`), HTML5 Canvas 2D, inline SVG, Web Audio API, `requestAnimationFrame`, and `localStorage` persistence — zero frontend frameworks, zero bundlers, zero external CDN dependencies.
- **Volume 1 Full-Stack Backends (`01`–`10`):** Python 3, Flask, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, and Waitress/Gunicorn WSGI readiness (`backend_core/` shared template).

---

## Installation & Development Instructions

### 1. Run the Showcase & Play Volume 6 Games (`51`–`60`)
```bash
git clone https://github.com/Prasadboy-ux/mini-build-50.git
cd mini-build-50
python -m http.server 8000
# Open http://127.0.0.1:8000/
# Direct Volume 6 example: http://127.0.0.1:8000/projects/51-pixel-pet-world/
```

### 2. Run Any Volume 1 Full-Stack Application (`01`–`10`)
```bash
cd projects/01-cafe-brand
python -m pip install -r requirements.txt
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py
# Visit http://127.0.0.1:5101/ (or /demo/index.html for Volume One static edition)
```

**Seeded Local Demo Accounts (`01`–`10`):**
| Role | Email | Password |
| :--- | :--- | :--- |
| `admin` | `admin@minibuild.local` | `AdminPass123!` |
| `staff` | `staff@minibuild.local` | `StaffPass123!` |
| `customer` | `customer@minibuild.local` | `CustomerPass123!` |

*(Demo credentials are strictly for local evaluation.)*

### 3. Run Linter & Tests
```bash
ruff check backend_core tools projects
# Run pytest inside each Volume 1 app directory (203 passed, 0 failed combined):
cd projects/01-cafe-brand && python -m pytest -q
```

---

## Documentation Suite (`docs/`)

| Document | Coverage |
| :--- | :--- |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | Portfolio transformation, Volume 1 upgrades & Volume 6 release notes |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Showcase, `backend_core/`, Volume 1 Flask apps & Volume 6 game architecture |
| [`docs/PROJECT_CATALOG.md`](docs/PROJECT_CATALOG.md) | Complete index across Volume 1 (`01`–`10`), Planned (`11`–`50`) & Volume 6 (`51`–`60`) |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Dark/light Showcase palette, kawaii Volume 6 tokens & motion accessibility |
| [`docs/TESTING.md`](docs/TESTING.md) | Post-upgrade `pytest`, Ruff & cross-viewport Chromium verification report |
| [`docs/MASTER_ENGINEERING_AUDIT.md`](docs/MASTER_ENGINEERING_AUDIT.md) | Consolidated executive engineering audit scorecard |
| [`docs/IMPLEMENTATION_REPORT.md`](docs/IMPLEMENTATION_REPORT.md) | Detailed UI/UX & feature upgrade log |
| [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) | Vulnerability register, RBAC & remediation matrix |
| [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md) | Measured Chromium FCP, load timing & transfer metrics |
| [`docs/GITHUB_READINESS.md`](docs/GITHUB_READINESS.md) | Repository hygiene, `.gitignore` & release checklist |

## License

MIT — see [`LICENSE`](LICENSE).  
**Created & Developed by P. Prasad.**
