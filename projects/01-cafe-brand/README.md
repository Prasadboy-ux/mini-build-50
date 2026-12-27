# 01 — Aurelia Coffee House · Brand & Storefront

An original editorial brand website for a **fictional** small-batch coffee roaster and bakery in Portland. Built with HTML5, CSS3 and Vanilla JavaScript only; no frameworks, build step or server required.

> **Simulation notice:** Aurelia Coffee House, its address, hours, menu, prices, testimonials and contact form are fictional. The contact form validates locally and displays a simulated confirmation; no message is sent or stored on a server.

## Run locally

Open `index.html` directly in a browser, or from the repository root run any static server and visit `/projects/01-cafe-brand/`.

```bash
python -m http.server 8000
# http://localhost:8000/projects/01-cafe-brand/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Semantic page structure: hero, story, craft, menu, visit and contact sections |
| `style.css` | Obsidian / ivory / copper palette, editorial typography, responsive layout |
| `script.js` | Parallax hero, IntersectionObserver reveals, animated counters, mobile nav, form validation |
| `README.md` | This guide |

## Features

- Full-bleed parallax hero with layered scrim and editorial typography
- Scroll-reveal chapters and animated craft counters via `IntersectionObserver`
- Seasonal menu and gallery using local photographs from `../../assets/images/`
- Accessible mobile navigation toggle with `aria-expanded`
- Required-field, email and message validation with inline error text and simulated success state
- `prefers-reduced-motion` support (disables parallax, smooth scrolling and reveal motion)

## Design system

- Palette: obsidian `#141210`, ivory `#F2EBE1`, copper `#C98B5B`
- Type: Instrument Serif display with Georgia fallback; system sans body
- Accent imagery: `hero-espresso.jpg`, `espresso-bar.jpg`, `pastry.jpg`, `cafe-interior.jpg`

## Quality checks

Verified at 1440×900, 1024×768, 768×1024, 390×844 and 360×800: zero horizontal overflow, zero broken images, zero console errors and zero failed requests. Contact form validation, success state and mobile menu toggle tested interactively.
