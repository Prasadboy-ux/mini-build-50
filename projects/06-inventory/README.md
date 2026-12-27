# 06 — Mill & Stock · Inventory Management

A back-of-house stock ledger for a **fictional** café. Tracks 24 ingredients against par levels, surfaces reorder alerts, records stock movements, lists approved suppliers and exports the ledger as CSV.

> **Simulation notice:** All SKUs, stock quantities, unit costs, suppliers and movements are fictional sample data saved in `localStorage`. No supplier system or database is connected.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/06-inventory/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Masthead KPIs, ingredient table, low-stock alerts, suppliers, movement ledger, adjustment modal |
| `style.css` | Steel blue / kraft / orange industrial palette, data-dense responsive tables |
| `script.js` | Inventory model, filters, stock-in/out validation, KPI updates, CSV generation, persistence |
| `README.md` | This guide |

## Features

- 24 ingredients across Coffee, Dairy, Bakery, Pantry, Produce and Packaging
- Live KPIs: active SKUs, low-stock count, estimated stock value and supplier count
- Search by ingredient/supplier plus category and status filters
- Low-stock reorder cards with a one-click "Quick stock-in" action
- Stock movement modal validating positive quantities and preventing negative stock
- Full movement history and supplier directory with lead times
- CSV export of the current catalogue (`mill-and-stock-inventory.csv`)
- Reset demo data control; state persisted under `mb50-mill-stock`

## Calculations

`stock value = Σ (on hand × unit cost)`; an item is low when `stock < par`. A stock-in adds the entered quantity, a stock-out subtracts it and is rejected if it would drop below zero.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Alerts, quick stock-in, ledger updates, empty filter state, CSV download and reload persistence were tested.
