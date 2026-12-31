# MiniBuild_60 — Volume 6 Performance & Rendering Report

**Measurement Environment:** Headless Chromium via Python Playwright (`1440×900`, SwiftShader software WebGL2 `--use-gl=angle --use-angle=swiftshader`) on Windows.  
**Suite Script:** `qa_vol6.py` (`qa_results.json`)

---

## 1. Per-Game Telemetry (`1440×900`, Quality: High)

| # | Game | Engine Backend | WebGL2 Canvas | Measured FPS (`rAF`) | Console / Page / HTTP Errors | Broken `<img>` Assets | Responsive Overflow (`1440` / `768` / `390` / `360`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 51 | Pixel Pet World | 2.5D HTML/CSS + SVG | N/A | **60.7 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 52 | Kawaii Match Puzzle | 2.5D CSS Grid + SVG | N/A | **61.5 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 53 | Little Adventure Run | 2D `<canvas>` (`960×440`) | `webgl2: false` | **61.6 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 54 | Tiny Aquarium | **True WebGL2 3D** | `841×516` (`webgl2: true`) | **10.7 FPS** *(SwiftShader CPU)* | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 55 | Kawaii Character Studio | 2.5D SVG Stage | N/A | **60.4 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 56 | Mini Farm Life | 2.5D DOM + SVG | N/A | **60.3 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 57 | Memory Magic | 2.5D CSS 3D Cards | N/A | **62.3 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 58 | Bubble Pop Galaxy | **True WebGL2 3D + 2D** | `486×579` (`webgl2: true`) | **38.7 FPS** *(SwiftShader CPU)* | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 59 | Dream Room Designer | 2.5D Perspective DOM + SVG | N/A | **61.4 FPS** | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |
| 60 | Rhythm Star | **True WebGL2 3D + 2D** | `516×536` (`webgl2: true`) | **34.8 FPS** *(SwiftShader CPU)* | 0 / 0 / 0 | 0 | `0 / 0 / 0 / 0 px` |

- **Memory Telemetry Note:** Standard Chromium `performance.memory.usedJSHeapSize` (bucketed without `--enable-precise-memory-info`) reported **9.54 MB** across all 10 games during active gameplay.
- **Root Portfolio Check (`index.html` & `404.html`):** `0` console/page/HTTP errors, `0 px` horizontal overflow at `1440×900` and `390×844`, and `0` broken images across all **64** `<img>` elements on `index.html` when scrolled into viewport.

---

## 2. Optimization & Accessibility Architecture

1. **Shared Graphics & Motion Controls (`projects/shared/vol6-studio.js` + `vol6-studio.css`):**
   - `Low` / `Medium` / `High` Graphics Quality persisted under `mb50_gfx_quality` (`document.body.dataset.quality`).
   - Reduced Motion toggle persisted under `mb50_reduce_motion` plus `@media (prefers-reduced-motion: reduce)` and `.v6-reduce-motion` overrides.
   - Start CTA pulse animation (`@keyframes v6PlayPulse`) refactored to animate `box-shadow` and `filter` instead of `transform: translateY`, eliminating clickable hitbox drift and Playwright element-instability hangs.
2. **WebGL2 Geometry Tiering (`54-tiny-aquarium`):**
   - Initial high-poly spheres (`16×22`) across repetitive small objects (`bubbles`, `pellets`, `river rocks`, `fish eyes`, `kelp fronds`) measured **7.3 FPS** under CPU SwiftShader.
   - Introducing `sphereLo` (`9×12`), `sphereTiny` (`6×8`), and a `20×12` seabed mesh while gating volumetric light shafts and frond decorations on `quality !== 'low'` improved software WebGL2 frame rate from **7.3 FPS → 10.7 FPS (+46.6%)** with zero visual regression.
3. **Click & Export Reliability (`59-dream-room-designer`):**
   - Fixed synchronous `img.complete` check inside `exportSnapshot()` to asynchronously await `loadSvgAsImage(...)` (`Promise.all`) and stream via `canvas.toBlob` / `URL.createObjectURL`, verified to trigger clean PNG downloads (`dream-room-*.png`).
