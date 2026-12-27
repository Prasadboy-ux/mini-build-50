# 07 — Solstice Roast Club · Coffee Subscription

A specialty coffee subscription storefront for a **fictional** micro-roaster. Browse single origins, buy bags by size and grind, or build a recurring delivery plan and manage it afterward.

> **Simulation notice:** Coffees, origins, prices, shipping thresholds, orders and subscriptions are fictional. Checkout is a local simulation with no payment processing or fulfilment.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/07-subscription/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, coffee grid, plan builder, active plans, coffee modal, bag drawer, confirmation |
| `style.css` | Plum / parchment / brass palette, editorial product cards and dark builder section |
| `script.js` | Coffee catalogue, bag pricing, frequency discounts, validation, subscription actions, persistence |
| `README.md` | This guide |

## Features

- Single-origin and blend catalogue with tasting notes and origin specs
- Bag sizes (250g / 500g / 1kg) and grind options with live price updates
- Bag drawer with subtotal, simulated shipping ($4.50 under $40, otherwise free) and total
- Plan builder with weekly (10% off), bi-weekly (5% off) and monthly frequencies
- Live per-delivery and estimated monthly price preview
- Validated subscriber form and simulated checkout confirmation
- Pause/resume, skip next delivery, change frequency and cancel controls
- State persisted under `mb50-solstice-data`

## Calculations

`plan price = coffee price × bags × (1 − frequency discount)`. Bag checkout total adds $4.50 shipping when the subtotal is below $40 and above $0.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Bag math, checkout, live plan preview, creation, pause, skip and persistence were tested.
