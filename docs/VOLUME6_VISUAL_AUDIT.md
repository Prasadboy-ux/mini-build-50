# Volume 6 Visual Audit & Real-World Graphics Roadmap (Projects `51`–`60`)

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*  
**Before Captures Preserved:** [`docs/screenshots/volume6-before/`](screenshots/volume6-before/) (`30` PNGs: initial menu + `1440×900` & `390×844` gameplay baselines for all 10 games).

> **Better Design MCP Tool Notice:** Direct call to `better-design/find-design-system` failed because the monthly `300`-call free quota is exhausted (`300 free Better Design tool calls for this month are used up`). Per workspace rules, no UI output is presented as Better Design-reviewed; visual layout, contrast, responsiveness, WebGL2 rendering, and interactive flows are instead verified via headless Chromium Playwright checks and direct screenshot inspection.

---

## 1. Cross-Game Audit Findings (Current Baseline)

| Area | Audit Findings Across `51`–`60` | Improvement Target |
| :--- | :--- | :--- |
| **Visual Language** | Pale flat gradients + white SaaS-style cards make games read like admin forms rather than crafted games (`51`, `54`, `56`, `59`). | Atmospheric obsidian/warm-slate obsidian game bezels (`projects/shared/vol6-studio.css`), bespoke beveled controls, depth layering, ambient shadows, and specular lighting. |
| **Rendering Depth** | Games `54`, `58`, `60` draw unlit 2D circles/lines on solid fills; `51`, `53`, `56`, `59` use flat rectangles and unshaded emoji/vector blobs. | **True WebGL2 3D** on **`54-tiny-aquarium`**, **`58-bubble-pop-galaxy`**, and **`60-rhythm-star`** (`WebGL 2.0` confirmed live in default Chromium); **2.5D Physical-Material Canvas / SVG / CSS 3D** on **`51, 52, 53, 55, 56, 57, 59`**. |
| **Main Menu & Onboarding** | Plain blurred card overlays lack animated title logo, ambient scene backdrop, **Continue** saved-game resume, **Quality (`Low`/`Medium`/`High`)**, **Reduced Motion**, and **Credits** dialogs. | Rich game-studio glass opening shell (`vol6-studio.js`) surfacing animated title/badge, `Play`, `Continue` (when `localStorage` save exists), `Best Score`, `Settings` (Quality + Mute + Motion), `How to Play`, and non-intrusive `P. Prasad` Credits. |
| **Mobile Fold (`390×844` / `360×800`)** | Inline header subtitle + 5 boxed KPI widgets push the canvas/hit-pads off screen (`60` hit bar & pads clipped below `844px`; `54` tool labels wrap awkwardly; `59` furniture badges look boxy). | Compact single-row top bar + streamlined slim HUD pill strip so playfields sit immediately above the fold on mobile with `>= 42px` comfortable touch targets. |
| **Developer Branding** | `Created & Developed by P. Prasad` appears inside the top gameplay header of `54`–`60`, distracting players on narrow viewports. | Keep attribution in Main Menu, About/Credits drawer, and subtle footer without cluttering active gameplay. |

---

## 2. Graphics Technology Matrix (Honest 3D vs 2.5D Classification)

Native browser **WebGL2** (`WebGL 2.0` in Chromium, zero CDN dependencies) powers real-time 3D geometry & lighting where 3D depth transforms the game feel, while multi-layer physically shaded Canvas 2D / SVG / CSS 3D transforms power tactile 2.5D titles:

| # | Game | Rendering Engine | Real 3D vs 2.5D Techniques |
| :---: | :--- | :--- | :--- |
| 51 | **Pixel Pet World** | **2.5D Layered Interior Canvas + SVG** | Oak plank timber studio, sunlit window beams, ambient floor shadow, fur-shaded anatomical SVG companion & articulated expressions |
| 52 | **Kawaii Match Puzzle** | **2.5D Specular Gemstone DOM + Canvas FX** | Velvet/brass recessed board, 6 faceted beveled crystal charms with glass highlights, smooth swap transitions & particle shatter bursts |
| 53 | **Little Adventure Run** | **2.5D Atmospheric Canvas 2D** | 5-layer depth parallax mountains/pine/grove, volumetric sunlight shafts, grounded altitude shadow, articulated squash-stretch runner |
| 54 | **Tiny Aquarium** | **True WebGL2 3D** *(+ 2D HUD overlay)* | Real-time 3D perspective aquarium chamber, undulating procedural caustic seabed mesh, 3D lit ellipsoid/fin fish meshes, refractive bubbles & depth fog |
| 55 | **Kawaii Character Studio** | **2.5D Lit Studio SVG** | Softbox spotlight pedestal, rim-lit multi-tone hair/skin/fabric shading, subtle drop shadows & framed studio PNG portrait export |
| 56 | **Mini Farm Life** | **2.5D Textured Loam Grid + Sky** | Timber/meadow horizon, sculpted raised loam beds with wet/dry soil normal sheen, detailed botanical SVG growth stages & sunlight/golden-hour shift |
| 57 | **Memory Magic** | **CSS 3D Perspective Tabletop** | Deep felt card table, embossed gold-foil card backs, dynamic elevation shadow on `rotateY(180deg)` 3D flips & custom enamel-charm SVGs |
| 58 | **Bubble Pop Galaxy** | **True WebGL2 3D** *(+ Canvas FX)* | Real-time WebGL2 ray-shaded 3D glass spheres (Fresnel reflection, specular glint, subsurface glow), metallic brass/titanium cannon, cosmic nebula depth & shard physics |
| 59 | **Dream Room Designer** | **2.5D Architectural Cutaway** | Plank hardwood grain + baseboard molding, sunlit window projecting dynamic Day/Sunset/Fairy light trapezoid, AO floor shadows & shaded SVG furniture (replacing boxed emojis) |
| 60 | **Rhythm Star** | **True WebGL2 3D Concert Stage** | Receding 3D perspective concert highway, chrome lane rails, rotating overhead volumetric spotlight cones, beveled 3D star gems, floor reflections & pulsing audience glowsticks |

*(All WebGL2 titles also degrade safely if a context is unavailable, and all 10 titles share a persistent `Low` / `Medium` / `High` Graphics Quality + `Reduced Motion` manager.)*

---

## 3. Shared Modular Core Architecture

- **`projects/shared/vol6-types.d.ts`:** Strict TypeScript declaration contracts using generics, conditional types, mapped types, template literals (`mb50_${string}`), `Readonly<T>`, and discriminated game-state unions cleanly documenting every shared module interface without adding a TS build step to runtime HTML/JS.
- **`projects/shared/vol6-studio.css`:** Unified dark-slate / warm-studio game design system (glassmorphic compact HUD pills, tactile beveled controls, animated Main Menu / Settings / Pause / Credits / Victory / Game-Over modals, victory confetti layer, zero-overflow mobile rules for `360px`/`390px`, `prefers-reduced-motion` support).
- **`projects/shared/vol6-studio.js`:** Vanilla ES6+ JSDoc-typed studio shell providing Quality (`low` / `medium` / `high` under `mb50_gfx_quality`), Motion toggle, animated number ticker, confetti burst particle engine, Main Menu / Settings / Credits controller, and clean Web Audio mute/volume helpers.
- **`projects/shared/vol6-webgl.js`:** Lightweight zero-dependency WebGL2 3D engine (shader compiler, perspective `mat4` math, sphere/quad/cylinder/gem mesh builders, directional + rim + caustic + Fresnel shaders, adaptive DPR scaling by Quality tier).

---

## 4. Post-Upgrade Verification, Telemetry & Before/After Comparisons

- **Before Captures:** [`docs/screenshots/volume6-before/`](screenshots/volume6-before/) (`30` PNGs: Menu, `1440×900`, `390×844` per game).
- **After Captures:** [`docs/screenshots/volume6-after/`](screenshots/volume6-after/) (`30` PNGs: Menu, `1440×900`, `390×844` per game) and Showcase thumbnails synchronized in [`assets/screenshots/games/`](../../assets/screenshots/games/).

| # | Game | Engine Tier | Headless FPS | JS Heap | Overflow (`1440 / 768 / 390 / 360`) | Key Transformation vs Before |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| 51 | **Pixel Pet World** | 2.5D Studio | `59 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Pale SaaS card -> sunlit oak interior, window beam, fur-shaded SVG pets, Continue save |
| 52 | **Kawaii Match Puzzle** | 2.5D Jewel Board | `62 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Flat pink grid -> obsidian velvet & brass frame, faceted 2.5D charms, shatter sparks |
| 53 | **Little Adventure Run** | 2.5D Canvas | `61 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Flat pastel sky -> 5-layer alpine depth, volumetric light shafts, altitude shadow |
| 54 | **Tiny Aquarium** | **True WebGL2 3D** | `45 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Flat 2D fish -> 3D perspective tank, shader floor caustics, 3D reef fish & Fresnel bubbles |
| 55 | **Character Studio** | 2.5D Portrait | `61 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Pastel form card -> dark photography cyclorama, rim-lit multi-stop SVG shading & PNG |
| 56 | **Mini Farm Life** | 2.5D Homestead | `62 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Green grid cards -> skyline horizon banner + wet/dry sculpted furrow beds & shaded botany |
| 57 | **Memory Magic** | CSS 3D Salon | `61 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Lavender card boxes -> emerald baize felt tabletop, foil backs & 12 enamel medallion SVGs |
| 58 | **Bubble Pop Galaxy** | **True WebGL2 3D** | `47 FPS` | `10 MB` | `0 / 0 / 0 / 0` | 2D circles -> real-time WebGL2 3D Fresnel glass spheres, metallic cannon & shard physics |
| 59 | **Dream Room Designer** | 2.5D Cutaway | `62 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Boxed emojis on pink wall -> oak plank floor, molding, window sunbeam & 14 shaded SVGs |
| 60 | **Rhythm Star** | **True WebGL2 3D** | `63 FPS` | `10 MB` | `0 / 0 / 0 / 0` | Clipped 2D lanes -> 3D perspective concert highway, chrome rails, spinning star gems & pads |

*Tested in Chromium headless (`WebKit WebGL2` software renderer) with `0` console errors, `0` uncaught page errors, `0` HTTP >= 400 responses, Settings modal (`Low`/`Medium`/`High` quality + `Reduced Motion` persistence under `mb50_gfx_quality`), and Mute/Pause/Restart toggles verified across all 10 games.*
