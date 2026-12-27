# 03 — The Marble Room · Table Reservations

A refined table-booking desk for a **fictional** café dining room. Guests choose a date, time, party size and table on an interactive floor plan, then receive a confirmation ticket they can cancel.

> **Simulation notice:** The Marble Room, its opening hours, tables, availability and reservation codes are fictional. No booking is sent to a restaurant; reservations are stored locally in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/03-reservations/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, booking desk, live selection summary, management list, confirmation overlay |
| `style.css` | Navy / champagne palette, floor-plan grid, responsive two-column booking layout |
| `script.js` | Date chips, time slots, capacity and conflict rules, validation, tickets, persistence |
| `README.md` | This guide |

## Features

- Seven-day date chip bar plus native date picker (today forward)
- Time-slot selection with per-table booking conflict checks
- Interactive 8-table floor plan spanning Window, Lounge and Counter zones
- Tables disabled automatically when too small for the party or already booked at that date/time
- Guest name, email and phone validation with inline errors
- Confirmation ticket with generated code and cancellation flow
- Reservation list persisted under `mb50-marble-bookings`

## Business rules

A table is selectable only if `table.seats >= party`, no confirmed booking uses that table on the chosen date and time, and the date is today or later. Cancelling a booking frees the table for that slot again.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Validation, slot/table selection, confirmation, cancellation and reload persistence were tested.
