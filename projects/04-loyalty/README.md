# 04 — Kin & Kettle · Café Loyalty Program

A tactile digital loyalty card for a **fictional** neighbourhood café. Members simulate purchases to earn points and coffee stamps, climb tiers, redeem rewards and track all activity.

> **Simulation notice:** Kin & Kettle, its membership IDs, points, stamps, rewards and voucher codes are fictional. Nothing is connected to a real loyalty platform; everything is stored in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/04-loyalty/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, digital card, points/stamps panels, rewards catalogue, tiers, activity table, voucher overlay |
| `style.css` | Terracotta / oat / amber palette, layered card styling, responsive grid |
| `script.js` | State model, purchase simulation, tier progression, redemption, voucher codes, persistence |
| `README.md` | This guide |

## Features

- Three membership tiers: Seed (0), Regular (300), Reserve (800 points)
- Simulated purchases awarding points and coffee stamps
- Eight-stamp card that redeems a free house coffee voucher
- Eight rewards with point-based affordability and instant voucher generation
- Live activity ledger with positive and negative point entries
- Pointer-reactive card tilt on fine-pointer devices (disabled for reduced motion)
- Reset demo control and `localStorage` persistence under `mb50-kin-loyalty`

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Point earning, stamp completion, exact-point reward deduction, voucher issue and reload persistence were tested.
