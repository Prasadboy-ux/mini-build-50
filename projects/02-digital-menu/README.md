# 02 — Verde Kitchen & Coffee · Digital Menu & Ordering

A standalone digital ordering experience for a **fictional** plant-forward café. Shoppers filter a 12-item menu, customize drinks, apply a promo code, complete a simulated checkout and review persistent order history.

> **Simulation notice:** All products, prices, discounts, orders and confirmations are fictional. Checkout does not process payment or send email; orders are saved only in the browser's `localStorage`.

## Run locally

Open `index.html` directly, or serve the repository root:

```bash
python -m http.server 8000
# http://localhost:8000/projects/02-digital-menu/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Menu grid, product customization modal, cart drawer, checkout modal, order history |
| `style.css` | Forest / sage / clay palette, responsive cards and drawer transitions |
| `script.js` | Product catalogue, filters, customization pricing, cart math, promo codes, persistence |
| `README.md` | This guide |

## Features

- 12 menu items across Coffee, Kitchen and Bakery with category filters
- Product modal with size, milk and extras affecting the live unit price
- Quantity controls, subtotal, 8.5% simulated tax and grand total
- Promo code `VERDE10` for 10% off the subtotal
- Checkout form validation and confirmation modal
- Order history persisted under `mb50-verde-orders` in `localStorage`
- Modal focus/overlay close, Escape key handling and `prefers-reduced-motion` support

## Calculations

`subtotal = Σ (unit price + extras) × qty` → `discount = 10% of subtotal when VERDE10 is applied` → `tax = 8.5% × (subtotal − discount)` → `grand = subtotal − discount + tax`.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Customization, cart math, promo discount, checkout confirmation and order persistence across reload were tested.
