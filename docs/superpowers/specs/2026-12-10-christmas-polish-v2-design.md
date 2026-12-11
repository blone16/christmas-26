# Christmas Diorama Polish (v2) — Design Document

## 1. Intent & Why

Based on live testing of the interactive 3D Christmas diorama (`christmas-26`), this second polish pass refines the visual atmosphere, game feedback, pacing, and finale experience:

1. **Rich Festive Intro Screen:** The current intro overlay (`src/intro.js`) is a minimal typographic stack over the blurred scene. Enriching it with curated festive botanical and ornament illustrations around the frame—inspired by `D:\baduc\Downloads\christmas-season-celebration-landing-page-template_23-2149736808.avif`—gives visitors an inviting, handcrafted holiday welcome.
2. **Warmer, Living Night Lighting:** The current `"warm"` lighting mood in `src/world.js` has bright cool/neutral fill (`hemiIntensity: 2.2`, `keyIntensity: 3`, `rimIntensity: 1.6`) that washes out the four lantern `SpotLight` pools (`lanternSpotIntensity: 18`). Lowering ambient/key/rim fill and adding organic candle flicker to the lantern spotlights and emissive bulbs makes the diorama feel genuinely cozy and nocturnal.
3. **Playable Tree Highlight & Upgraded Bauble Glow:** During the odd-bauble search, `Christmass_tree_outdoor_001.001` only receives a spotlight in `"spotlight"` mood with no self-glow or rim stroke, and the five baubles use a single `1.35x` boost and small `32×32` sprite halo. Adding a warm rim/outline glow on the playable tree and upgrading the bauble halos to pulsing, dual-layer bloom makes the playable focus unmistakable.
4. **Measured Card Close Pacing:** Currently `CLOSE_DURATION` (`0.45s`) in `src/card3d.js` closes faster than it opens (`0.65s`). Slowing the close animation to `0.95s` gives each blessing card a unhurried, tactile close.
5. **Stardust Vortex + Warm Bokeh Finale Overlay:** Removing the rigged Santa flight (`cartoon-santa-claus.glb` / `Santa.obj`) and the extruded 3D text (`src/greeting3d.js`) in favor of a dreamy **Stardust Vortex + Warm Bokeh Fade** transition that swells warm golden stardust and soft bokeh orbs across the scene into a blurred, festive-illustrated Finale overlay matching the Intro screen's visual style.
6. **Full English Localization:** Switching all UI strings, HTML metadata, accessible labels, buttons, notices, card cover/messages, JSON holiday copy, and `lang` attributes to English (`lang="en"`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Festive Perimeter Illustrations:** Add an inline-SVG festive frame (`src/festive-decor.js`) shared visually between the Intro overlay (`src/intro.js`) and the new Finale overlay (`src/finale-overlay.js`), with distinct element compositions and responsive mobile framing.
- **Rebalanced Warmth & Lantern Flicker:** Rebalance `MOOD_TARGETS` (`"warm"`, `"spotlight"`, plus new `"swell"`) in `src/world.js` so lantern spotlights dominate warm evening contrast, and animate gentle multi-sine candle flicker on lantern `SpotLight`s and `Emission` bulb materials.
- **Playable Tree Rim/Outline Glow & Dual-Layer Bauble Glow:** Add `world.setTreeHighlight(active)` for a warm golden rim/outline shell + crown aura on `Christmass_tree_outdoor_001.001`, and upgrade `src/ornaments.js` to `GLOW_BRIGHTNESS_BOOST = 1.65`, a `64×64` halo texture, inner/outer dual-layer sprites, and gentle synchronized pulsing.
- **Slower 3D Card Close:** Update `CLOSE_DURATION` in `src/card3d.js` from `0.45s` to `0.95s`.
- **Santa & 3D Text Removal:** Remove `src/greeting3d.js`, `TTFLoader` / `TextGeometry` usage, and Santa loading/flight logic from `src/finale.js`.
- **Option 3 Stardust Vortex + Warm Bokeh Finale:** Implement a `~4.8s` Three.js transition (`src/finale.js`) combining a camera orbit pullback, rising golden stardust helix (`THREE.Points` shader), warm lighting `"swell"`, and soft-focus golden bokeh orbs blooming into the blurred Finale overlay (`src/finale-overlay.js`), returning cleanly to `"warm"` exploration on close.
- **English Localization:** Translate all user-facing copy, HTML metadata, buttons, hints, error notices, card messages (`public/content/christmas.json`), and `lang` attributes (`"en"`) to English while keeping the `christmas.json` schema intact.

### Non-Goals
- Altering the 5-round odd-bauble hue puzzle logic or color rule (`#c92737` base vs `-0.058` hue offset).
- Modifying the `public/content/christmas.json` schema (`version`, `cards[]`, `finale: { title, body }`).
- Adding external animation or post-processing libraries (GSAP, `EffectComposer`, `UnrealBloomPass`, `BokehPass`); everything stays in native Three.js `^0.187.0` + CSS `backdrop-filter`.
- Deleting static model files (`public/models/cartoon-santa-claus.glb`, `public/models/pack01/Santa.*`) on disk; code simply stops loading them.

### Anti-Goals
- Decorative SVGs overlapping text, cards, or interactive buttons on mobile (`390×844`) or desktop (`1440×1000`).
- Darkening `"warm"` mood so much that surrounding snow, cottages, and trees lose legibility.
- Breaking odd-bauble puzzle fairness (all 5 baubles must receive identical glow boost, sprite scaling, and pulse modulation; only hue separates the target).
- Allowing the tree's rim/outline highlight mesh or aura sprite to intercept pointer raycasts meant for the 5 baubles.
- Running flicker, pulse, stardust vortex, bokeh drift, or CSS float animations when `prefers-reduced-motion: reduce` is active or when the tab is hidden (`document.hidden`).

---

## 3. Constraints

- **Palette:**
  - Core diorama: `#151a2d` (night sky), `#fff8ec` (warm cream), `#d5bc86` (warm gold).
  - Festive SVG botanical & ornament accents (inspired by reference template, harmonized to `#151a2d`): `#2e6b4f` (pine green), `#c94a3c` (holly berry red), `#f4a842` (warm bell amber), `#71302f` (deep crimson).
- **Typography:** `Cormorant Garamond` (display headings) + `Christmas Spectral` (`/fonts/Spectral-SemiBold.ttf`, serif UI/body accents).
- **Accessibility:**
  - Full dialog semantics (`role="dialog"`, `aria-modal="true"`, `lang="en"`, `aria-labelledby`), keyboard activation/dismissal (`Enter`/`Space` on Intro, button/Escape on Finale), focus management returning to `#world` after closing overlays.
  - Decorative SVG layers marked `aria-hidden="true"` and CSS `pointer-events: none`.
  - Complete `prefers-reduced-motion: reduce` support across JS animations, shaders, camera glides, and CSS transitions/keyframes.
- **Lifecycle & Cleanup:** Every created GPU geometry, material, texture, DOM listener, timer, and animation callback must be cleaned up cleanly on `dispose()`, `pagehide`, and Vite HMR.

---

## 4. Approaches Considered

Three finale transition approaches were evaluated before writing this design:

1. **Option 1 — Full-Scene Stardust Dissolve & Drift-Up Reveal:** Inject world-space noise `onBeforeCompile` discard + glowing golden edge across all environment materials alongside ~10k surface-sampled particles dissolving upward.
   - *Trade-off:* Visually dramatic, but introduces invasive shader hooks across heterogeneous MTL/OBJ materials and requires reverse-dissolve state management when the user closes the greeting to resume exploring.
2. **Option 2 — Playable-Tree Golden Burst & Camera Pullback:** Leave the diorama solid while the 5 baubles launch a spiraling stardust ribbon from the tree crown toward the camera as the backdrop blurs.
   - *Trade-off:* Zero shader risk on environment meshes, but keeps the effect localized to the tree rather than transforming the whole atmosphere.
3. **Option 3 — Stardust Vortex + Warm Bokeh Fade *(Picked by User)*:** Sweep the camera smoothly outward toward the overview while a rising helical vortex of golden stardust swirls around the island, world lighting swells warmly (`"swell"` mood), and large soft-focus golden bokeh orbs bloom across the viewport into the blurred festive Finale overlay.
   - *Trade-off:* Softer than crisp burning-edge mesh erosion, yet deeply atmospheric, free of low-poly mesh artifacts, and flows naturally into the CSS `backdrop-filter` blur of the Finale overlay.

---

## 5. Architecture & Detailed Design

Explicit distinction between **User Calls** and **Builder Calls** made to complete the specification:

### Feature 1: Shared Festive Illustrated Intro & Finale Overlays
- **User Call:** Enrich Intro with festive decorations inspired by `christmas-season-celebration-landing-page-template_23-2149736808.avif`; make the Finale screen share the same blurred-backdrop illustrated overlay style with different festive elements.
- **Builder Calls:**
  - **Module split (`src/festive-decor.js`, `src/intro.js`, `src/finale-overlay.js`, `src/style.css`):**
    - `createFestiveDecor({ document, variant })` returns an `aria-hidden="true"` wrapper `<div class="christmas-decor christmas-decor--{variant}">` containing lightweight, crisp inline SVGs positioned in peripheral corners/edges (`pointer-events: none`), plus subtle dark-teal bottom-right/top-left wave silhouettes echoing the template's composition in `#151a2d` tones, cream dots, and gold `+` 4-point sparkles.
    - `"intro"` variant elements: top-left holly sprig with berries, top-right pine branch + hanging teardrop & round baubles, bottom-left winter berry stem + wrapped gift peek, bottom-right golden bell + candy cane, scattered dots/`+` sparkles.
    - `"finale"` variant elements: festive top garlands, twin golden bells tied with ribbon, starry snowflakes, stacked wrapped gift boxes, extra hanging gold ornaments, and denser warm sparkles.
  - **Intro copy (`src/intro.js`):** Update overlay copy to English (`lang="en"`): eyebrow `"A WINTER WONDERLAND"`, title `"CHRISTMAS"`, subtitle `"A little snowy village and five holiday wishes"`, and gold-bordered pill CTA `"Tap to explore"`. Keep click/tap anywhere on overlay + `Enter`/`Space` keyboard activation.
  - **Finale overlay (`src/finale-overlay.js`):** Full-viewport blurred modal (`role="dialog"`, `aria-modal="true"`, `lang="en"`) using the same CSS backdrop blur (`backdrop-filter: blur(14px)`) and stack typography: eyebrow `"SEASON'S GREETINGS"`, title from `content.finale.title` (`"Merry Christmas"`), body from `content.finale.body`, and a green/gold pill button `"Explore again"` (closes on click or `Escape`, restoring focus to `#world` and moving game phase to `"complete"`).
  - **UI & Content English Localization:** Update `index.html` (`lang="en"`, `"Christmas"`, English meta/aria descriptions), `public/content/christmas.json` (5 English holiday blessing cards + English finale), `src/minigame-prompt.js` (`"Play mini-game"`, `lang="en"`), `src/cards.js` (`"Close"`, `"Reload"`, `lang="en"`), `src/card3d.js` (`"CHRISTMAS"` on front cover, `"Close"` button, `lang="en"`), and `src/main.js` (English initial hint `"Find the bauble with a slightly different shade. Drag to orbit, scroll or pinch to zoom."` and English error notices).
  - **Responsive & Motion Safety:** Below `640px` width, edge decorations scale down (`transform: scale(...)` / reduced sizes) and pin tightly to viewport corners so the center text column always stays unobstructed. Slow float keyframes (`christmas-decor-float`) are disabled under `@media (prefers-reduced-motion: reduce)`.

### Feature 2: Warmer Lighting Moods & Lantern Candle Flicker
- **User Call:** Reduce the intensity of the main light source so the warm spots stand out, and make the spotlight sources flicker.
- **Builder Calls:**
  - **Updated `MOOD_TARGETS` (`src/world.js`):**
    - `warm`: `hemiIntensity: 0.85`, `keyIntensity: 1.15`, `rimIntensity: 0.55`, `warmPointIntensity: 36`, `lanternSpotIntensity: 34`, `treeSpotIntensity: 0`. Hemisphere colors warmed slightly (`#8aa4d6` sky, `#5a3c2a` ground) and key warmed to `#ffd29a` so snow stays readable while amber pools pop.
    - `spotlight`: `hemiIntensity: 0.25`, `keyIntensity: 0.28`, `rimIntensity: 0.25`, `warmPointIntensity: 6`, `lanternSpotIntensity: 18`, `treeSpotIntensity: 52`.
    - `swell` (new mood for Option 3 finale): `hemiIntensity: 1.15`, `keyIntensity: 1.4`, `rimIntensity: 0.65`, `warmPointIntensity: 75`, `lanternSpotIntensity: 48`, `treeSpotIntensity: 12`.
  - **Lantern `SpotLight` cone tuning:** Broaden lantern spots slightly (`distance: 10`, `angle: Math.PI / 2.6`, `penumbra: 0.75`, `decay: 1.4`) so warm pools noticeably illuminate the snow and paths around `Light_001` / `Light_002`.
  - **Pure flicker helper & animation (`src/world.js`):**
    - Export `getLanternFlickerFactor(elapsedSeconds, seed = 0)` combining 3 incommensurate sine frequencies (`2.7`, `6.1`, `11.3` rad/s) clamped to `[0.78, 1.22]`. Return `1` when inputs are non-finite.
    - Track per-lantern `{ spot, emissionMaterials, baseEmissiveIntensity: 1.65, seed }` in `world.js`.
    - When `!reducedMotion()`, keep a lightweight flicker animation active in `world.js` (only when `lanternEntries.length > 0`) that modulates each `spot.intensity = currentMood.lanternSpotIntensity * factor` and each bulb material's `emissiveIntensity = base * factor`. Under `reducedMotion()`, freeze flicker factor at `1.0`.

### Feature 3: Playable Tree Glow/Outline & Upgraded Bauble Glow
- **User Call:** Highlight `Christmass_tree_outdoor_001.001` with a visible glow or stroke during play, and improve the bauble glow effect.
- **Builder Calls:**
  - **Tree outline/rim glow (`world.setTreeHighlight(active)` in `src/world.js`):**
    - When `environmentRoot` prepares `Christmass_tree_outdoor_001.001`, create a non-raycastable (`mesh.raycast = () => {}`) outline clone matching its world transform (using shared geometry, owned shader `material` tracked for `dispose()`):
      - Custom `THREE.ShaderMaterial` using `BackSide` depth-tested rendering (`side: THREE.BackSide`, `transparent: true`, `depthWrite: false`, `blending: THREE.AdditiveBlending`) with vertex expansion along vertex normals scaled gently (`~0.035–0.055` local units adjusted to scaled mesh) + warm gold `#ffd98a` glow intensity (`uIntensity`), creating a clean luminous golden stroke/aura around the playable pine tree silhouette without obscuring its needles or blocking bauble raycasts!
      - Pair with a soft warm golden crown `THREE.Sprite` aura (`raycast = () => {}`, additive blending) behind/around the tree center.
    - Active whenever `state.phase === "searching" || state.phase === "card"`, gently breathing via `world.onFrame` when `!reducedMotion()` and held steady under `reducedMotion()`.
  - **Upgraded Bauble Glow (`src/ornaments.js`):**
    - Raise `GLOW_BRIGHTNESS_BOOST` from `1.35` to `1.65`.
    - Upgrade `createHaloTexture()` from `32×32` to `64×64` with a hotter bright core + smoother cubic radial falloff.
    - Give every bauble **two** additive color-matched `THREE.Sprite` halos (sharing the bauble's exact `BASE_COLOR` or `TARGET_COLOR`):
      - Tight inner core sprite: `scale * 1.9`, base `opacity: 0.72`
      - Wide outer bloom sprite: `scale * 3.5`, base `opacity: 0.36`
    - When `setGlow(true)` and `!reducedMotion()`, drive an identical gentle breathing pulse (`factor = 1 + 0.08 * Math.sin(t * 2.4)`) on `glowUniform.value` and sprite scale/opacity via `world.onFrame`, guaranteeing zero difference in brightness or timing between decoy and target baubles.

### Feature 4: Slower Card Close Animation
- **User Call:** Slow down the 3D card closing animation.
- **Builder Call:** Increase `CLOSE_DURATION` in `src/card3d.js` from `0.45` to `0.95` seconds (leaving `OPEN_DURATION = 0.65` unchanged).

### Feature 5: Stardust Vortex + Warm Bokeh Fade -> Blurred Finale Overlay
- **User Call:** Remove Santa Claus and 3D extruded greeting typography completely; implement Option 3 (**Stardust Vortex + Warm Bokeh Fade**) transitioning from closing the last question card to a blurred festive Finale overlay.
- **Builder Calls:**
  - **Remove unused finale artifacts in code:** Delete `src/greeting3d.js` and remove all `GLTFLoader` / `cartoon-santa-claus.glb` / `Santa.obj` code from `src/finale.js` and `src/main.js`.
  - **Clean game phase naming (`src/game.js`):** Rename `"flight"` -> `"finale"` and `"FLIGHT_DONE"` -> `"FINALE_DONE"`. State sequence becomes: `"loading" -> "intro" -> "exploring" -> "searching" <-> "card" -> "finale" -> "greeting" -> "complete" | "error"`.
  - **Transition Engine (`src/finale.js`):**
    - Duration: `FINALE_SECONDS = 4.8` (instant transition to `progress = 1` under `reducedMotion`).
    - Export pure helpers `createFinaleTimeline({ reducedMotion, onComplete })` and `getVortexPhaseWeights(progress)` returning normalized phase envelopes `{ vortexOpacity, orbitProgress, bokehOpacity, swellTriggered }` testable in Node without WebGL.
    - **Beat 1 (`0.0s – 1.8s`, Stardust Vortex Rising):** Spawn `~1,800` `THREE.Points` particles around the diorama center using a GPU vertex/fragment `ShaderMaterial` (soft circular sparkle sprite texture / analytical `gl_PointCoord` glow, warm `#fff8ec` / `#ffd98a` / `#ffb35c` colors, `AdditiveBlending`, `depthWrite: false`) spiraling upward in a helical vortex while `world.setMood("swell")` warms all lights.
    - **Beat 2 (`1.0s – 3.8s`, Camera Orbit Pullback):** Smoothly sweep camera azimuth (`~0.42 rad`) toward `world.getOverviewPose()` (`camera.lookAt(controls.target)` kept synchronized).
    - **Beat 3 (`2.4s – 4.8s`, Warm Bokeh Bloom):** Fade in `~48` large soft-focus golden/cream bokeh orbs (`THREE.Points` with smooth radial bokeh disc shader positioned in camera-facing space via `camera.matrixWorld`) drifting slowly upward/outward across the screen.
    - **Greeting Hold & Dismissal:** At `progress === 1`, emit `onComplete()` -> `FINALE_DONE` -> `"greeting"`, revealing `finaleOverlay.show(content.finale)` while bokeh orbs and stardust particles continue drifting softly behind the translucent blurred overlay (static snapshot when `reducedMotion` is true). When the user closes the Finale overlay (`"CLOSE_GREETING"` -> `"complete"`), hide particles cleanly, restore `world.setMood("warm")`, glide to overview, and re-enable `OrbitControls`.

---

## 6. What's Left to the Builder

- Fine-tune SVG coordinate geometry, corner offsets, and responsive scaling rules in `src/festive-decor.js` and `src/style.css` using headless Chromium screenshots at `1440×1000` and `390×844`.
- Tune vortex spiral radius/height, bokeh orb sizes, and outline expansion thickness (`world.js` / `finale.js`) so desktop and mobile viewports frame both the island vortex and bokeh bloom cleanly.
- Cleanly delete `src/greeting3d.js` and update unit and Playwright browser tests (`tests/game.test.js`, `tests/lighting.test.js`, `tests/ornaments.test.js`, `tests/card3d.test.js`, `tests/finale.test.js`, `tests/intro.test.js`, `tests/browser.mjs`).
