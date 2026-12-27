# 09 — Grand Table Catering · Quotation Builder

A custom catering quotation tool for a **fictional** café hospitality service. Configures an event with package, guest count, service style and add-ons, then tracks simulated quotation requests through four stages.

> **Simulation notice:** Packages, per-guest prices, add-ons, totals and status stages are fictional. Submitting a request does not send email or contact a caterer; it is saved locally in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/09-catering/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, package cards, quotation form, live estimate panel, request tracker, success overlay |
| `style.css` | Olive / bone / gold palette, split builder layout and responsive form grid |
| `script.js` | Four packages, add-ons, live itemized pricing, validation, status workflow, persistence |
| `README.md` | This guide |

## Features

- Four curated packages selectable from cards or the form dropdown
- Guest-count slider (10–200, step 5) with live per-guest and total cost
- Event type, service style and optional food & beverage add-ons
- Live itemized quotation lines and estimated total
- Validation for name, email and today-or-future event date
- Simulated request ID, success overlay and four-stage tracker (Request Received → Reviewing Details → Quote Sent → Confirmed)
- State persisted under `mb50-grand-table-requests`

## Calculations

`total = package per-guest price × guests + selected add-on costs (+ service style adjustment where shown)`. The estimate panel recalculates on every input change.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Package selection, add-on repricing, submission, status advancement and persistence were tested.
