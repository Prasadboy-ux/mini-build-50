# Design System — MiniBuild 50

MiniBuild 50 pairs a unified dark/light portfolio design system in the showcase (`css/style.css`, `css/responsive.css`) with bespoke domain identities across all ten café web applications. Everything uses pure HTML5, CSS3 custom properties, Vanilla ES6+ JavaScript, and SVG with zero CSS or JavaScript frameworks.

> **Design Tooling Disclosure:** Better Design MCP tools were unavailable for this build due to monthly quota exhaustion (`300` calls exhausted until December 31). Visual hierarchy, spacing, contrast, responsiveness, and interactive states were instead verified directly via headless Chromium Playwright checks and screenshot inspection across five viewports.

## Showcase Design Tokens (`css/style.css`)

The showcase supports persistent **Obsidian Dark** (`[data-theme="dark"]`, default) and **Warm Parchment Light** (`[data-theme="light"]`) themes toggled from the header and stored in `localStorage`.

| Token | Dark Value | Light Value | Role |
| --- | --- | --- | --- |
| `--bg` | `#110F0D` | `#F7F3EC` | Primary page canvas |
| `--bg-2` | `#181512` | `#FFFFFF` | Cards, panels, toolbar, footer |
| `--bg-3` | `#221D19` | `#EFE8DD` | Image frames and subtle hover surfaces |
| `--ink` | `#F5EFE6` | `#1C1814` | Primary headings and body copy |
| `--muted` | `#B8ADA0` | `#554C42` | Secondary copy and metadata |
| `--faint` | `#8C8175` | `#756B60` | Captions and shortcut hints |
| `--accent` | `#D68B56` | `#9F5220` | Primary copper/terracotta CTAs and focus rings |
| `--accent-2` | `#EFC195` | `#7A3B12` | Display italic emphasis and active links |
| `--line` | `rgba(245,239,230,0.12)` | `rgba(28,24,20,0.12)` | Hairline borders |
| `--r-sm` / `--r-md` / `--r-lg` | `8px` / `12px` / `18px` | `8px` / `12px` / `18px` | Shared component radius scale |
| `--ease` | `cubic-bezier(0.22,1,0.36,1)` | `cubic-bezier(0.22,1,0.36,1)` | Motion curve |

Global guarantees enforced across showcase and Premium applications:
- `[hidden] { display: none !important; }` prevents flex/grid/block rules from leaking hidden views, auth controls, or inactive sections.
- `.sr-only` visually hides screen-reader-only labels without layout collision.
- `@media (prefers-reduced-motion: reduce)` disables transitions, smooth scrolling, ticker marquee loops, and 3D card tilt.

## Typography

- **Display:** `'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif`
- **Body:** `'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif` (or domain stacks per app)
- **Monospace:** `ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace`
- Zero external CDN fonts (`fonts.googleapis.com` links removed from all HTML entry points so offline rendering has zero console/network errors).

## Showcase Breakpoints (`css/responsive.css`)

- `<= 1180px`: 3-column category overview, 2-column project grid, stacked architecture split
- `<= 980px`: Single-column hero, mobile hamburger navigation drawer (`nav__toggle`), single-column detail hero
- `<= 768px`: 2-column categories, vertical list cards, 2×2 hero stats
- `<= 640px`: Single-column categories, project cards, specs, and screenshot pairs
- `<= 420px`: Compact header controls (`38px+` touch targets), full-width hero/detail CTAs

## Per-Project Domain Identities (`01`–`10`)

| # | Brand | Palette Ground | Accent | Key Pattern |
| --- | --- | --- | --- | --- |
| 01 | Aurelia Coffee House | Parchment `#F6F1E8` | Copper `#A4552E` | Editorial chapters, gallery lightbox dialog |
| 02 | Verde Kitchen & Coffee | Forest `#17362C` / Cream `#F8F5EE` | Terracotta `#C15B3B` | Menu search bar, category filters, modifier drawer |
| 03 | The Marble Room | Charcoal `#1A1918` / Bone `#F4F1EA` | Brass `#A9844B` | Quick date chips, zoned 8-table floor plan |
| 04 | Kin & Kettle | Oat `#F7F2E9` / Indigo `#232B47` | Clay `#B95C42` | 3D tactile stamp card, tier ladder, ledger |
| 05 | Counter OS | Obsidian `#0E110E` | Electric Lime `#C6E04E` | Keyboard POS register, clickable promo chips |
| 06 | Mill & Stock | Steel `#1E3344` / Bone `#F4F1EB` | Orange `#D85E2B` | Stock ledger with color-coded par meters |
| 07 | Solstice Roast Club | Deep Plum `#2A1928` | Roasted Gold `#C99A54` | 3D roast cards, cadence billing configurator |
| 08 | Atelier Pour | Linen `#F6F0E6` | Clay `#A9623F` | Live workshop search, capacity meters, roster |
| 09 | Grand Table Catering | Olive `#23291E` / Linen `#F6F3EB` | Gold `#C4A157` | Custom range builder, 5-stage visual quote rail |
| 10 | Sable & Ember | Ink Navy `#0D1217` | Mint `#7ED8C5` | Keyboard/focus-accessible interactive SVG charts |

## Volume 6 — Kawaii & Pastel Gaming Palette (`51`–`60`)

Games `51`–`60` expand the system with playful pastel grounds (`#FFF4FA`, `#E8F8FF`, `#F3ECFF`, `#F1FCE8`), rounded card geometry (`14px`–`22px` radii, `999px` pill controls), soft elevated shadows, Web Audio feedback with explicit Mute toggles, and `@media (prefers-reduced-motion: reduce)` guards on keyframe/sprite animations.

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
