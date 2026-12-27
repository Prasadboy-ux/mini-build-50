# 05 — Counter OS · Café Point of Sale

A keyboard-friendly point-of-sale terminal for a **fictional** café flagship. Designed for a fast counter workflow: search or tap products, apply a discount, choose a payment method and issue a simulated receipt.

> **Simulation notice:** Counter OS, its SKUs, prices, discounts, receipts and shift totals are fictional. No payment is processed and no printer job is sent (the print button opens the browser print dialog for the receipt view).

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/05-pos/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Sidebar navigation, product grid, till, discount controls, receipt overlay, order history |
| `style.css` | Charcoal / lime high-contrast operational UI, responsive till layout |
| `script.js` | 24-product catalogue, search & category filters, cart math, discounts, receipts, persistence |
| `README.md` | This guide |

## Features

- 24 products with SKU labels and category filters
- Press `/` anywhere to focus product search
- Tap-to-add tiles, quantity increment/decrement and clear till
- Discount codes: `STAFF20` (20%), `LOYAL5` (5%), `MORNING10` (10%)
- 8.5% tax applied to the discounted subtotal
- Payment method selector and simulated receipt with print support
- Shift sales KPIs and completed-order history saved under `mb50-counter-orders`

## Calculations

`discounted = subtotal × (1 − discountRate)` → `tax = discounted × 0.085` → `total = discounted + tax`.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Product addition, discount math, total parity with the receipt, history switching and persistence were tested.
