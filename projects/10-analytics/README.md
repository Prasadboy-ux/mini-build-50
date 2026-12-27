# 10 — Sable & Ember · Café Analytics Dashboard

A business intelligence dashboard for a **fictional** café group. Built entirely with HTML, CSS, Vanilla JS and hand-drawn SVG charts — no charting library and no backend.

> **Simulation notice:** The 90 days of daily revenue, orders, category mix, best sellers and hourly traffic are deterministic sample data generated in the browser. There is no live data connection.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/10-analytics/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | KPI grid, trend chart, category mix, top sellers, hourly bars, daily ledger, CSV export |
| `style.css` | Obsidian / ice / mint / coral analytical palette, dashboard grid, responsive tables |
| `script.js` | Deterministic 90-day dataset, range switching, animated counters, SVG charts, tooltips, CSV |
| `README.md` | This guide |

## Features

- 7 / 30 / 90-day range switching that recomputes every widget
- Animated KPI counters for revenue, orders, average order value and growth
- Interactive SVG revenue and order trend chart with hover tooltip and crosshair
- Category performance bars, best-selling product table and hourly traffic chart
- Daily breakdown table with comparison against the period's daily mean
- Range-aware CSV download (`sable-ember-analytics-<range>d.csv`)
- `prefers-reduced-motion` disables counter and chart animations

## Data model

A seeded pseudo-random generator creates 90 daily records with weekend lift, gradual upward trend and bounded noise. All figures are reproducible on every page load and never call an external API.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Range switching, all chart/table renders and CSV export were tested.
