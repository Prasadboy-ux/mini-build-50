# MiniBuild 50 — Volume One: Ten Café Businesses

Ten original, standalone café business projects plus a showcase website, built with **HTML5, CSS3 and Vanilla JavaScript (ES6+)**. No React, Next.js, Vue, Angular, TypeScript, Tailwind, Bootstrap, jQuery, npm frontend frameworks or build step.

> **Simulation disclaimer:** Every café brand, address, menu item, price, reservation, loyalty balance, stock record, quotation, order and analytics figure in this repository is **fictional sample data** created for demonstration. Forms validate locally, checkouts do not take payment, nothing sends email, and all state lives in the browser's `localStorage`.

## Quick start

No installation is required. Either open any `projects/<name>/index.html` directly in a browser, or serve the repository root so the showcase, relative images and live previews all work together:

```bash
python -m http.server 8000
```

Then visit:

- Showcase homepage: `http://localhost:8000/`
- Individual builds: `http://localhost:8000/projects/01-cafe-brand/` … `/projects/10-analytics/`

All photography is stored locally in `assets/images/` and referenced with relative paths (`../../assets/images/` from projects). Google Fonts are a progressive enhancement with local system fallbacks; the pages remain fully usable offline.

## The ten projects

| # | Directory | Fictional brand | Focus |
| --- | --- | --- | --- |
| 01 | `projects/01-cafe-brand/` | Aurelia Coffee House | Editorial brand & storefront |
| 02 | `projects/02-digital-menu/` | Verde Kitchen & Coffee | Digital menu & ordering |
| 03 | `projects/03-reservations/` | The Marble Room | Table reservations & floor plan |
| 04 | `projects/04-loyalty/` | Kin & Kettle | Loyalty points, stamps & rewards |
| 05 | `projects/05-pos/` | Counter OS | Point-of-sale terminal |
| 06 | `projects/06-inventory/` | Mill & Stock | Inventory, alerts & CSV |
| 07 | `projects/07-subscription/` | Solstice Roast Club | Coffee subscriptions |
| 08 | `projects/08-events/` | Atelier Pour | Workshops & seat bookings |
| 09 | `projects/09-catering/` | Grand Table Catering | Catering quotation builder |
| 10 | `projects/10-analytics/` | Sable & Ember | SVG analytics dashboard |

See [`docs/PROJECT_CATALOG.md`](docs/PROJECT_CATALOG.md) for detailed descriptions, interactions and storage keys.

## Showcase features

The root `index.html` is a metadata-driven directory (`js/projects-data.js`) with:

- Editorial hero with animated counters and a scrolling brand ticker
- Category filters and live search across brands, features and keywords
- Hash-routed project detail pages (`#/project/01-cafe-brand`)
- Embedded live previews in iframes plus open-in-new-tab links
- Direct source file links (`index.html`, `style.css`, `script.js`, `README.md`) for every build
- Honest source/repository status panel — set `MINIBUILD.repoUrl` in `js/projects-data.js` after publishing to surface GitHub links

## Structure

```text
index.html                  Showcase homepage & hash-routed detail views
css/style.css               Showcase main styles
css/responsive.css          Showcase breakpoints
js/projects-data.js         Catalog metadata & repository URL setting
js/main.js                  Filtering, search, routing, previews, reveals
projects/01..10/            Ten independent builds (index, style, script, README)
assets/images/              16 locally stored editorial photographs
assets/screenshots/         QA screenshots
docs/                       Catalog, design system, testing report
README.md / CONTRIBUTING.md / LICENSE
```

## Design & accessibility

Each project has its own palette, typography and identity while sharing a baseline of semantic HTML, keyboard-focusable controls, labelled form fields, live regions for status messages, IntersectionObserver scroll reveals, `prefers-reduced-motion` support and responsive layouts. See [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).

## Verification

Automated browser QA ran across all ten builds and the showcase at 1440×900, 1024×768, 768×1024, 390×844 and 360×800, checking horizontal overflow, broken images, console/page errors, failed requests and interactive business logic. See [`docs/TESTING.md`](docs/TESTING.md) for the executed test matrix and results.

## Repository

Published at [https://github.com/Prasadboy-ux/mini-build-50](https://github.com/Prasadboy-ux/mini-build-50) on `main`. The showcase reads `repoUrl` from `js/projects-data.js` to surface the GitHub link. No hosting deployment has been performed.

## License

MIT — see [`LICENSE`](LICENSE).
