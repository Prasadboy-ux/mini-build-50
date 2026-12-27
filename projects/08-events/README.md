# 08 — Atelier Pour · Events & Workshops

A workshop booking calendar for a **fictional** coffee education studio. Guests filter sessions, inspect details and reserve multiple seats with capacity-aware validation and cancellation.

> **Simulation notice:** Workshops, dates, instructors, seat counts, prices and booking codes are fictional. Registration is simulated locally and stored in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/08-events/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, schedule filters, event grid, ticket list, event registration modal, confirmation |
| `style.css` | Ochre / linen / burgundy palette, editorial cards and modal styling |
| `script.js` | Six workshops, filters, seat capacity rules, form validation, ticket cancellation, persistence |
| `README.md` | This guide |

## Features

- Six workshops across Brewing, Tasting and Baking categories
- Category filter chips and live remaining-seat indicators
- Event modal with specs, inclusions and seat count selector
- Live total price (`seat price × seats`) and validation for name, email and remaining capacity
- Confirmation code and booking management list
- Cancelling a ticket restores the exact number of seats to the event
- Reset demo seats control; state persisted under `mb50-atelier-events`

## Business rules

A registration is accepted only when the requested seat count is at most the event's current remaining seats. Cancellation returns seats up to the original capacity so inventory can never exceed the room size.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Event filtering, seat pricing, registration, confirmation, cancellation and persistence were tested.
