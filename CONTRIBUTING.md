# Contributing to MiniBuild 50

Thanks for helping keep this collection sharp, original and framework-free.

## Ground rules

1. **Strict stack:** HTML5, CSS3 and Vanilla JavaScript (ES6+) only on the frontend. Do not introduce React, Next.js, Vue, Angular, TypeScript, Tailwind, Bootstrap, jQuery, npm frontend packages or a bundler. Python 3, Flask and SQLite are used when a project implements server-side persistence, auth, or APIs (Volume One static builds remain preserved alongside Premium Edition Flask apps).
2. **Standalone builds:** Every project in `projects/` must run on its own with `index.html`, `style.css`, `script.js` and `README.md`. Use relative asset paths (`../../assets/images/...`).
3. **Originality:** Each build gets its own fictional brand, palette, typography and visual direction. Do not copy another project's branding, layout or code wholesale.
4. **Honest simulation:** Clearly mark fictional businesses and simulated transactions. Never imply that payments, emails, bookings or analytics are real.
5. **Accessibility & motion:** Use semantic landmarks, labelled controls, visible focus states, `aria-live` status where appropriate and respect `prefers-reduced-motion`.

## Adding a new project

1. Create `projects/NN-slug/` with `index.html`, `style.css`, `script.js` and `README.md`.
2. Store new photographs in `assets/images/` and reference them relatively.
3. Add a metadata entry to `js/projects-data.js` so the showcase directory, filters, search and detail page pick it up automatically.
4. Update `docs/PROJECT_CATALOG.md` and `README.md`.
5. Run the QA matrix in `docs/TESTING.md` at all five viewports before submitting.

## Styling conventions

- CSS custom properties at `:root` for palette, typography and spacing.
- BEM-ish class names (`hero__title`, `card__media`) scoped by project.
- Put responsive breakpoints for the showcase in `css/responsive.css`; project styles stay inside their own `style.css`.
- Never rely on remote images. Google Fonts links are optional enhancements with local fallbacks.

## QA checklist

- [ ] 1440×900, 1024×768, 768×1024, 390×844, 360×800: zero horizontal overflow
- [ ] Zero broken images, zero console/page errors, zero failed requests
- [ ] All forms validate and show clear inline errors
- [ ] Cart, tax, discount, seat and stock math recalculates correctly
- [ ] `localStorage` state survives reload; reset controls work
- [ ] CSV exports contain the expected columns and current data
- [ ] `prefers-reduced-motion: reduce` removes reveal/parallax/counter motion

## Pull requests

Describe the project or fix, list the viewports and interactions you tested, and note any simulated behaviour. Do not commit `node_modules`, temporary QA scripts or generated screenshots of unrelated work.
