# Design System — MiniBuild 50

The showcase and the ten projects share a set of principles, while each café keeps a distinct visual identity. Nothing depends on a CSS framework or design-token package.

## Principles

1. **Editorial hierarchy:** Large display serif headlines paired with small, wide-tracked uppercase labels and compact monospace metadata.
2. **Photography first:** Real café photography stored locally in `assets/images/` (16 JPEGs), used as full-bleed heroes, editorial cards and modal imagery. No remote image URLs.
3. **One identity per business:** Each project defines its own `:root` palette, display treatment and spacing rhythm. No shared component theme is imposed on the projects.
4. **Motion with restraint:** IntersectionObserver reveals, parallax, counters and modal transitions are progressive enhancements. `prefers-reduced-motion: reduce` disables or shortens them.
5. **Functional clarity:** Every visible button performs a real action. Demo/simulation labels are explicit; no dead links or placeholder dashboards.

## Type

- Display: `Instrument Serif` with `Georgia, 'Times New Roman', serif` fallback.
- Body: `DM Sans` (showcase) or `Outfit` / system sans stacks (projects), all with system fallbacks.
- Metadata: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
- Google Fonts `<link>` tags are progressive enhancement; offline rendering uses local fonts.

## Showcase tokens (`css/style.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#12100E` | Page background |
| `--bg-2` | `#191613` | Cards, panels, footer |
| `--ink` | `#F4EEE4` | Primary text |
| `--muted` | `#A89D90` | Secondary text |
| `--accent` | `#D08A55` | Copper CTA and highlight |
| `--accent-2` | `#E8B98A` | Italic display accents |
| `--line` | `rgba(244,238,228,.13)` | Hairline borders |
| `--ease` | `cubic-bezier(.22,1,.36,1)` | Shared transition curve |

Cards read their own palette from inline custom properties `--card-accent` and `--card-surface` in `js/projects-data.js`.

## Per-project palettes

| # | Brand | Ground | Accent | Mood |
| --- | --- | --- | --- | --- |
| 01 | Aurelia Coffee House | Obsidian `#141210` / ivory | Copper `#C98B5B` | Warm editorial luxury |
| 02 | Verde Kitchen & Coffee | Forest `#1B2A20` | Sage `#6E8B5B` | Botanical, sunlit |
| 03 | The Marble Room | Navy `#152238` | Champagne `#C9A76A` | Formal dining room |
| 04 | Kin & Kettle | Terracotta `#3A241C` | Amber `#D98E55` | Neighbourhood warmth |
| 05 | Counter OS | Charcoal `#171A17` | Lime `#C6E04E` | High-contrast terminal |
| 06 | Mill & Stock | Steel blue `#1C2B36` | Orange `#E08A3C` | Industrial ledger |
| 07 | Solstice Roast Club | Plum `#2A1928` | Brass `#C99A54` | Roastery atelier |
| 08 | Atelier Pour | Umber `#2B211B` | Clay `#A9623F` | Craft workshop |
| 09 | Grand Table Catering | Olive `#23291E` | Gold `#C4A157` | Hospitality |
| 10 | Sable & Ember | Obsidian `#10151A` | Mint `#7ED8C5` | Analytical clarity |

## Layout & responsiveness

- Fluid gutters via `clamp(20px,5vw,72px)`; content max-width 1400px (showcase) or 1280px (projects).
- CSS Grid with `minmax(0,1fr)` / `min-width:0` on grid children to prevent long form selects from forcing horizontal overflow.
- Showcase breakpoints in `css/responsive.css`: 1120px (2-up cards, stacked splits), 900px (mobile menu, single-column detail), 680px (single-column grids), 420px (compact buttons and padding).
- Each project has its own media queries inside `style.css`.

## Accessibility baseline

- Skip link, `<main>`, `<header>`, `<footer>`, `<nav>` and labelled sections.
- Visible `:focus-visible` outlines; `aria-expanded` on toggles; `aria-live` on status/toast regions.
- Form errors rendered in text next to fields, not colour alone.
- Overlay dialogs support backdrop click and Escape dismissal.
- `prefers-reduced-motion` removes smooth scrolling, marquee/counter motion and reveal offsets.
