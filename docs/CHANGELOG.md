# Changelog — MiniBuild_50 Full-Stack Portfolio

All notable upgrades, security remediations, functional enhancements, and Volume 6 expansions are recorded in this changelog.

**Created & Developed by P. Prasad**  
*"Designed, Built & Developed with passion by P. Prasad."*

---

## [Unreleased / Current Portfolio Transformation & Volume 6 Expansion]

### Portfolio Transformation & Branding (`index.html`, `404.html`, `css/`, `js/`)
- **60-Slot Structured Showcase (`VOLUMES` 1–6):** Expanded the interactive catalog (`js/projects-data.js`) to represent all **50 core portfolio slots** across Volumes 1–5 (10 completed Volume 1 full-stack builds `01`–`10` + 40 clearly labeled **Planned** Volume 2–5 builds `11`–`50`) alongside **Volume 6: Gaming & Cute Animation Studio** (`51`–`60`, 10 completed playable builds) — giving **20 total completed applications** and **40 planned slots** with zero fabricated builds or broken links.
- **Centralized Contact & Identity Config (`js/site-config.js`):** Added `window.SITE_CONFIG` containing P. Prasad branding, GitHub link (`https://github.com/Prasadboy-ux`), and clearly marked placeholders (`[INSERT YOUR EMAIL]`, `[INSERT YOUR LINKEDIN PROFILE URL]`, `[INSERT YOUR PORTFOLIO URL]`) wired to interactive Contact controls (`mailto:`, `target="_blank" rel="noopener noreferrer"`, and clipboard copy-email interaction).
- **Dashboard Telemetry, Filtering & Export (`index.html`, `js/main.js`):** Added Volume strip cards, status filter pills (`All`, `Completed`, `Planned`), category filter chips including `Gaming & Cute Animation Studio`, multi-term live search (`/` shortcut), sort dropdown, Grid/List view toggle, CSV catalog export, print view support, and developer signature across navigation, hero/about, detail pages, `404.html`, and footer.
- **GPU-Composited Motion Engine (`js/motion.js`):** Added vanilla Web Animations API / IntersectionObserver stagger reveals, counter animations, and subtle depth hover states with `prefers-reduced-motion` support and zero CDN dependencies.

### Volume 1 Functional Upgrades (`projects/01`–`10`) & Shared Security Core (`backend_core/`)
- **Formula-Safe CSV Exports (`backend_core/security.py`, `tools/setup_core.py`):** Added reusable `csv_response(headers, rows, filename)` helper backed by `csv_safe()` spreadsheet formula neutralization (`=`, `+`, `-`, `@`, tab, CR escaping) and exposed authenticated admin/member export endpoints across projects `01`, `02`, `03`, `04`, `07`, `08`, and `09` alongside existing `05`, `06`, and `10` CSV exports.
- **Enterprise Export RBAC Tests:** Added `test_*_csv_export_rbac_and_formula_safety` tests in `projects/{01,02,03,04,07,08,09}/tests/test_security_enterprise.py`.
- **UI CSV/Print & Developer Attribution:** Added Print/PDF report buttons (`window.print()` with `@media print` stylesheets), CSV download buttons, and **P. Prasad** developer attribution across `projects/01`–`10` templates and `README.md` documentation.
- **Lint & Hygiene Fixes:** Resolved Python 3.14 Ruff diagnostics across `backend_core/`, `tools/setup_core.py`, and `projects/01`–`10/`, added `.ruff_cache/` to `.gitignore`, and removed stray root `debug.log`.

### Volume 6 Expansion — Gaming & Cute Animation Studio (`projects/51`–`60`)
- Added 10 completely self-contained HTML5 + CSS3 + Vanilla ES6+ JavaScript pastel/kawaii interactive games under `projects/51`–`60`:
  - **51. Pixel Pet World** — Virtual pet simulator with Canvas sprite companion, Hunger/Hygiene/Energy/Happiness bars, mini-game, evolution stages, and `localStorage` state.
  - **52. Kawaii Match Puzzle** — 8×8 pastel match-3 puzzle grid with cascades, striped/bomb power gems, target score levels, and high-score persistence.
  - **53. Little Adventure Run** — Canvas 2D endless runner with parallax hills, double jump, slide dodge, magnets/shields, star coins, and escalating distance goals.
  - **54. Tiny Aquarium** — Canvas 2D aquarium with steering AI fish, Feed/Clean/Bubbles/Pet tools, 6 adoptable species, reef decor shop, lighting themes, and Rank 1–5 progression.
  - **55. Kawaii Character Studio** — 6-layer animated SVG chibi avatar & outfit creator with timed 5-round Style Challenge, Free Studio Lookbook, and PNG download.
  - **56. Mini Farm Life** — 4×4 farming simulation with 5 crop species, watering/boost tools, timed villager harvest orders, barn upgrades, and persistent progression.
  - **57. Memory Magic** — 3D CSS flip card memory game across 4 escalating grid stages (`4×3` to `6×4`), streak combos, Magic Peek power-up, and keyboard/touch play.
  - **58. Bubble Pop Galaxy** — Canvas 2D hex-grid bubble shooter with wall ricochets, BFS 3+ cluster clearing, floating cluster drops, 3 Galaxy stages, and high-score saving.
  - **59. Dream Room Designer** — Interactive cutaway room decorator with draggable/keyboard furniture, 4 wall palettes, Daylight/Sunset/Fairy-Night lighting, Client Challenge, and Sandbox slots.
  - **60. Rhythm Star** — 4-lane (`D/F/J/K` + touch pads) pastel rhythm game synchronized to synthesized Web Audio synth-pop tracks, judgment timing windows, Fever 2× combo, and per-track high scores.

---

## [Volume One + Enterprise Security & Full-Stack Hardening Baseline]
- Built initial Showcase UI and ten standalone Flask + SQLite hospitality applications (`01-cafe-brand` through `10-analytics`) preserving all Volume One static builds at `/demo/index.html`.
- Hardened `backend_core/` security (`ProductionConfig`, `scrypt`, CSRF, sliding-window rate limiter, `csv_safe`, CSP headers, atomic SQL updates, Alembic FK/query indexes, WSGI entry points).
