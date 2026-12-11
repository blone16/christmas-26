# Christmas Diorama Polish (v2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Note: this workspace is not a git repository, so use the Prettier format check and test commands at the end of each task in place of commits.

**Goal:** Deliver the second polish pass for the interactive Three.js Christmas diorama: festive illustrated blurred Intro & Finale overlays, full English localization, warmer lighting with flickering lantern pools, a glowing outline on the playable tree with upgraded dual-layer pulsing baubles, a slower 3D card close animation, and a Stardust Vortex + Warm Bokeh Fade finale (removing Santa Claus and extruded 3D text).

**Architecture:** Vanilla ES modules layered cleanly around Three.js (`world.js` for lights/flicker/tree outline/camera, `ornaments.js` for bauble shaders & dual halos, `card3d.js` for hinged 3D cards, `festive-decor.js` shared inline-SVG framing for `intro.js` and `finale-overlay.js`, `finale.js` for GPU stardust vortex + bokeh orbs, and `game.js`/`main.js` orchestrating phases). All visual/timing math is extracted into pure exported functions tested under `node --test`, backed by end-to-end Playwright WebGL & screenshot verification.

**Tech Stack:** Three.js `^0.187.0`, Vite, Vanilla ES Modules, `node:test`, `@playwright/test`, Prettier.

**Spec:** [docs/superpowers/specs/2026-12-10-christmas-polish-v2-design.md](file:///D:/baduc/CodingProjects/VibeConding/christmas-26/docs/superpowers/specs/2026-12-10-christmas-polish-v2-design.md)

## Global Constraints

- **Palette:** `#151a2d` (night sky), `#fff8ec` (warm cream), `#d5bc86` (warm gold), plus festive SVG accents `#2e6b4f` (pine green), `#c94a3c` (holly berry red), `#f4a842` (warm bell amber), `#71302f` (deep crimson).
- **Fonts:** `Cormorant Garamond` (display headings) and `Christmas Spectral` (`/fonts/Spectral-SemiBold.ttf`).
- **English-Only Localization:** All user-facing strings, HTML metadata, accessible labels, card cover/messages, JSON copy, buttons, notices, and `lang` attributes must be English (`lang="en"`). Preserve the `public/content/christmas.json` schema (`version`, `cards[]`, `finale: { title, body }`).
- **Zero New Dependencies:** Use only existing Three.js `^0.187.0` and CSS `backdrop-filter` (no GSAP, `EffectComposer`, `UnrealBloomPass`, or `BokehPass`). Do not delete model assets under `public/models/` on disk.
- **Accessibility & Reduced Motion:** Dialogs require `role="dialog"`, `aria-modal="true"`, `lang="en"`, `aria-labelledby`, keyboard activation/dismissal, and focus restoration to `#world`. Decorative SVGs must carry `aria-hidden="true"` and `pointer-events: none`. When `prefers-reduced-motion: reduce` is active (or `document.hidden`), disable flicker, pulse, stardust vortex animation, bokeh drift, camera glides, and CSS float/transition animations.
- **Playability & Cleanup:** The tree rim/outline shell and aura must never intercept pointer raycasts (`raycast = () => {}`). All 5 baubles must receive identical glow brightness and pulse modulation (odd target differs strictly by `-0.058` hue offset). Every geometry, material, texture, listener, timer, and animation callback must dispose cleanly on `dispose()`, `pagehide`, and HMR.

## Review Focus

1. **Non-finite/negative flicker inputs:** `getLanternFlickerFactor(NaN | Infinity | -5)` must return a finite multiplier clamped within `[0.78, 1.22]` (`1` for non-finite time) so lights never go `NaN` or negative — pinned in Task 2.
2. **Tree outline raycast pass-through:** Clicking a bauble occluded from behind or overlapping `Christmass_tree_outdoor_001.001`'s rim-outline shell or crown aura must still hit the bauble cleanly because highlight meshes override `raycast = () => {}` — pinned in Task 2 & Task 7.
3. **Bauble parity & hue detection under stronger glow:** Raising `GLOW_BRIGHTNESS_BOOST` to `1.65` and adding dual halos must keep all 5 baubles synchronized with identical pulse intensity while leaving the target bauble (`#c92770` shifted) reliably distinguishable in browser pixel inspection — pinned in Task 3 & Task 7.
4. **Rapid card close / finale overlap safety:** Closing card 5 (`0.95s` close duration) or calling `finale.play()` repeatedly must not leave 3D card meshes visible, leave `ANIM_KEY` stuck active, or emit duplicate `FINALE_DONE` events — pinned in Task 4 & Task 6.
5. **Mobile overlay framing & finale focus return:** On `390×844` mobile and `1440×1000` desktop, Intro and Finale corner SVGs must not overflow or block clickable buttons, and dismissing Finale via `"Explore again"` or `Escape` must return focus to `#world` and restore `"warm"` free orbit — pinned in Task 5 & Task 7.

---

### Task 1: English Localization & Holiday Content

**Files:**
- Modify: `index.html:1-29`
- Modify: `public/content/christmas.json:1-39`
- Modify: `src/minigame-prompt.js:1-69`
- Modify: `src/cards.js:1-60`
- Modify: `tests/fixtures/cards.html:1-61`
- Modify: `tests/content.test.js:1-155`
- Modify: `tests/ornaments.test.js:410-425`

**Interfaces:**
- Consumes: `validateContent` (`src/content.js`).
- Produces: English `christmas.json`, `index.html` (`lang="en"`), `createMinigamePrompt` (`"Play mini-game"`, `lang="en"`), `createCards` (`"Close"`, `"Reload"`, `lang="en"`).

- [ ] **Step 1: Update prompt & content tests to assert English localization**

Update `tests/ornaments.test.js` around lines 418-425 to assert `button.lang === "en"` and `button.textContent === "Play mini-game"`.

Update the live-JSON check at the end of `tests/content.test.js` (keeping existing validation tests intact) to assert `christmas.json` contains English copy (`finale.title === "Merry Christmas"` and ASCII/English card strings without `"Giáng sinh"`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/ornaments.test.js tests/content.test.js`
Expected: FAIL on `button.lang === "vi"`, `button.textContent === "Tham gia trò chơi"`, and Vietnamese `christmas.json`.

- [ ] **Step 3: Localize `index.html`, `public/content/christmas.json`, `src/minigame-prompt.js`, `src/cards.js`, and `tests/fixtures/cards.html` to English**

- `index.html`: set `<html lang="en">`, `<title>Christmas</title>`, English `<meta name="description" content="A winter Christmas diorama with five baubles and holiday wishes. Drag to orbit, scroll or pinch to zoom." />`, and `#world` `aria-label="Christmas winter diorama. Drag to orbit; scroll or pinch to zoom."`.
- `public/content/christmas.json`: preserve `version: 1`, `card-1`..`card-5` (`ornamentId`: `bauble-1`..`bauble-5`) with warm English holiday titles/bodies, and `finale`: `{ "title": "Merry Christmas", "body": "Under a starlit winter sky, wishing you a peaceful, warm, and joyful holiday season." }`.
- `src/minigame-prompt.js`: set `button.lang = "en"` and `button.textContent = "Play mini-game"`.
- `src/cards.js`: set `dialog.lang = "en"`, `notice.lang = "en"`, `closeButton.textContent = "Close"`, and `reloadButton.textContent = "Reload"`.
- `tests/fixtures/cards.html`: set `<html lang="en">`, `#open-card` `"Open card"`, `#world` `aria-label="Christmas scene"`, instruction `"Find the bauble with a different shade."`, error `"Unable to load holiday messages."`.

- [ ] **Step 4: Run tests and Prettier check**

Run: `node --test tests/ornaments.test.js tests/content.test.js`
Expected: PASS.
Run: `npx prettier --check index.html public/content/christmas.json src/minigame-prompt.js src/cards.js tests/content.test.js tests/ornaments.test.js tests/fixtures/cards.html`
Expected: All matched files use Prettier code style (run `--write` if needed).

---

### Task 2: Warmer Lighting Moods, Lantern Candle Flicker & Playable Tree Highlight

**Files:**
- Modify: `src/world.js:1-568`
- Modify: `tests/lighting.test.js:1-12`

**Interfaces:**
- Consumes: `environmentRoot` (`Christmass_tree_outdoor_001.001`), `Light_001` / `Light_002` `SpotLight` + `Emission` materials.
- Produces:
  - `getMoodTargets(mood)` supporting `"warm" | "spotlight" | "swell"`.
  - `getLanternFlickerFactor(elapsedSeconds, seed = 0) -> number` in `[0.78, 1.22]`.
  - `world.setTreeHighlight(active)` enabling/disabling the non-raycastable golden `BackSide` rim-outline + crown aura on `Christmass_tree_outdoor_001.001`.
  - `world.setMood(mood, { immediate })` supporting `"warm"`, `"spotlight"`, `"swell"`.

- [ ] **Step 1: Write failing tests in `tests/lighting.test.js`**

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import { getLanternFlickerFactor, getMoodTargets } from "../src/world.js";

test("getMoodTargets provides warm, darker spotlight, and swell lighting presets", () => {
  const warm = getMoodTargets("warm");
  const spot = getMoodTargets("spotlight");
  const swell = getMoodTargets("swell");

  assert.equal(warm.hemiIntensity, 0.85);
  assert.equal(warm.keyIntensity, 1.15);
  assert.equal(warm.lanternSpotIntensity, 34);
  assert.equal(warm.treeSpotIntensity, 0);

  assert.ok(spot.hemiIntensity < warm.hemiIntensity * 0.35);
  assert.ok(spot.keyIntensity < warm.keyIntensity * 0.35);
  assert.ok(spot.treeSpotIntensity > 40);

  assert.ok(swell.warmPointIntensity > warm.warmPointIntensity);
  assert.ok(swell.lanternSpotIntensity > warm.lanternSpotIntensity);
  assert.throws(() => getMoodTargets("invalid"), RangeError);
});

test("getLanternFlickerFactor produces organic bounded flicker and handles non-finite inputs", () => {
  assert.equal(getLanternFlickerFactor(NaN, 1), 1);
  assert.equal(getLanternFlickerFactor(Infinity, 2), 1);

  const samples = [];
  for (let i = 0; i < 40; i++) {
    const f = getLanternFlickerFactor(i * 0.17, 1.5);
    assert.ok(Number.isFinite(f) && f >= 0.78 && f <= 1.22);
    samples.push(f);
  }
  assert.ok(Math.max(...samples) - Math.min(...samples) > 0.05);
  assert.notEqual(getLanternFlickerFactor(1.25, 0), getLanternFlickerFactor(1.25, 2.3));
});
```

Also add a test verifying a `BackSide` rim-outline `ShaderMaterial` / highlight helper configured with `raycast = () => {}` returns `[]` from `THREE.Raycaster.intersectObject(...)` (pinning Review Focus #2 at unit level).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/lighting.test.js`
Expected: FAIL (`getLanternFlickerFactor` undefined, `swell` throws `RangeError`, `warm` intensities differ).

- [ ] **Step 3: Update `src/world.js`**

- Set `MOOD_TARGETS`:
  - `warm`: `{ hemiIntensity: 0.85, keyIntensity: 1.15, rimIntensity: 0.55, warmPointIntensity: 36, lanternSpotIntensity: 34, treeSpotIntensity: 0 }`
  - `spotlight`: `{ hemiIntensity: 0.25, keyIntensity: 0.28, rimIntensity: 0.25, warmPointIntensity: 6, lanternSpotIntensity: 18, treeSpotIntensity: 52 }`
  - `swell`: `{ hemiIntensity: 1.15, keyIntensity: 1.4, rimIntensity: 0.65, warmPointIntensity: 75, lanternSpotIntensity: 48, treeSpotIntensity: 12 }`
- Warm hemisphere colors (`"#8aa4d6"`, `"#5a3c2a"`) and key color (`"#ffd29a"`). Broaden lantern `SpotLight` cones (`distance: 10`, `angle: Math.PI / 2.6`, `penumbra: 0.75`, `decay: 1.4`).
- Export `getLanternFlickerFactor(elapsedSeconds, seed = 0)`: return `1` if `!Number.isFinite(elapsedSeconds) || !Number.isFinite(seed)`; otherwise `THREE.MathUtils.clamp(1 + 0.09 * Math.sin(elapsedSeconds * 2.7 + seed) + 0.06 * Math.sin(elapsedSeconds * 6.1 + seed * 1.9) + 0.03 * Math.sin(elapsedSeconds * 11.3 + seed * 3.1), 0.78, 1.22)`.
- Track per-lantern `{ spot, emissionMaterials, baseEmissiveIntensity: 1.65, seed }` in `lanternEntries`. Note: each placed lantern clone in `addLanterns` must clone its `"Emission"` material (`resources.add(clonedMat)`) so lanterns flicker independently! Start `FLICKER_ANIMATION` when lanterns are ready and `!reducedMotion()`; modulate `spot.intensity` and `emissionMat.emissiveIntensity` per frame (`flickerElapsed += dt`). Freeze at factor `1` under `reducedMotion()`.
- Implement tree highlight (`createTreeHighlight(tree, resources)` + `setTreeHighlight(active)`):
  - Create non-raycastable (`raycast = () => {}`) outline mesh cloning `tree.geometry` with `THREE.ShaderMaterial` (`side: THREE.BackSide`, `transparent: true`, `depthWrite: false`, `blending: THREE.AdditiveBlending`, vertex extrusion along `normal` scaled to match visual silhouette + warm `#ffd98a` uniform `uIntensity`). Sync world matrix/transform under `tree.parent` or attach directly to `tree` at identity transform (prefer attaching directly to `tree` at identity transform `(0,0,0)` so scale/rotation always match!) plus a soft golden `THREE.Sprite` aura (`raycast = () => {}`) at the geometry bounding-box center.
  - Pulse `uIntensity` / aura opacity gently via `TREE_HIGHLIGHT_ANIMATION` when `active && !reducedMotion()`. Expose `setTreeHighlight` on the returned `world` object and clear/dispose resources cleanly in `dispose()`.

- [ ] **Step 4: Run tests and Prettier check**

Run: `node --test tests/lighting.test.js`
Expected: PASS.
Run: `npx prettier --check src/world.js tests/lighting.test.js`
Expected: Formatted cleanly.

---

### Task 3: Upgraded Dual-Layer Pulsing Bauble Glow

**Files:**
- Modify: `src/ornaments.js:1-394`
- Modify: `tests/ornaments.test.js:1-463`

**Interfaces:**
- Consumes: `world.onFrame` (optional when mock `world` omits it), `world.setAnimationActive`, `world.invalidate`.
- Produces: `createOrnaments({ world, layout, onSelect, reducedMotion = false })` exposing `setGlow(active)`, `setTarget(id)`, `setEnabled(value)`, `getObject(id)`, `dispose()`.

- [ ] **Step 1: Inspect end of `tests/ornaments.test.js` and add failing dual-halo + pulse tests**

Read lines 380-463 of `tests/ornaments.test.js`, then append tests asserting:
- `setGlow(true)` enables glow (`glowUniform.value >= 1.6` at rest) and makes **both** inner and outer halo sprites visible on every bauble with matching tint color (`BASE_COLOR` vs `TARGET_COLOR` when `setTarget` is set).
- When `world.onFrame` advances time with `reducedMotion: false`, all 5 baubles receive the **exact same** `glowUniform.value` pulse multiplier (odd-bauble fairness), while under `reducedMotion: true` the glow remains static (`1.65`) and registers no active pulse animation.
- Calling `dispose()` removes both halo sprite layers and cancels the frame callback.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ornaments.test.js`
Expected: FAIL (only 1 sprite per bauble, boost `1.35`, no pulse animation).

- [ ] **Step 3: Implement dual-layer pulsing bauble glow in `src/ornaments.js`**

- Update `GLOW_BRIGHTNESS_BOOST = 1.65`.
- Update `createHaloTexture()` size to `64` with bright core (`Math.pow(falloff, 1.6) * 255` blended with soft outer cubic halo).
- In `createOrnaments({ world, layout, onSelect, reducedMotion = false })`, store two additive `THREE.Sprite` children per bauble (`raycast = () => {}`):
  - `innerHalo`: base scale `maxDim * 1.9`, base opacity `0.72`
  - `outerHalo`: base scale `maxDim * 3.5`, base opacity `0.36`
- Keep `halos` map storing `{ inner, outer, baseScale, innerOpacity: 0.72, outerOpacity: 0.36 }` per bauble.
- Update `setTarget(id)` so both `inner.material.color` and `outer.material.color` copy `color`.
- Update `setGlow(active)`: set `glowActive = Boolean(active)`, set `glowUniform.value = glowActive ? GLOW_BRIGHTNESS_BOOST : 1`, toggle both sprites `.visible = glowActive`, and if `world.onFrame && world.setAnimationActive && !reducedMotion`, toggle a `GLOW_PULSE_ANIMATION` callback that updates `pulse = 1 + 0.08 * Math.sin(elapsed * 2.4)` uniformly across `glowUniform.value` and sprite scale/opacity. Cleanly unsubscribe and dispose all sprites & textures in `dispose()`.

- [ ] **Step 4: Run tests and Prettier check**

Run: `node --test tests/ornaments.test.js`
Expected: PASS.
Run: `npx prettier --check src/ornaments.js tests/ornaments.test.js`
Expected: Formatted cleanly.

---

### Task 4: Slower 3D Card Close Animation & English Card Copy

**Files:**
- Modify: `src/card3d.js:1-320`
- Modify: `tests/card3d.test.js:1-208`

**Interfaces:**
- Consumes: `world.scene`, `world.camera`, `world.onFrame`, `world.setAnimationActive`, `world.invalidate`.
- Produces: `createCard3D({ world, root, reducedMotion, onClose })` with `CLOSE_DURATION = 0.95` and English cover/button text (`"CHRISTMAS"`, `"Close"`, `lang="en"`).

- [ ] **Step 1: Write failing tests in `tests/card3d.test.js`**

Add tests asserting:
- Close button text is `"Close"` and `srCard` has `lang === "en"`.
- Advancing `0.45s` after `close()` keeps the card visible and still mid-close (`cardGroup.visible === true`, `coverPivot.rotation.y < -0.1`), and advancing past `0.95s` completes close (`cardGroup.visible === false`, `world.activeCount === 0`).
- Calling `show(card2)` immediately while `card1` is mid-close cleanly resets and opens `card2` without orphaned `activeCount` or stuck `"hidden"` state.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/card3d.test.js`
Expected: FAIL (`CLOSE_DURATION` is `0.45` so `0.45s` already hides the card; close button is `"Đóng"`).

- [ ] **Step 3: Update `src/card3d.js`**

- Set `CLOSE_DURATION = 0.95`.
- Change cover text `ctx.fillText("CHRISTMAS", w * 0.5, h * 0.64)`.
- Change `Intl.Segmenter("en", { granularity: "grapheme" })`.
- Change `closeButton.textContent = "Close"`, set `closeButton.lang = "en"`, `srCard.lang = "en"`, and notice comment wording in `drawInsidePage`.

- [ ] **Step 4: Run tests and Prettier check**

Run: `node --test tests/card3d.test.js`
Expected: PASS.
Run: `npx prettier --check src/card3d.js tests/card3d.test.js`
Expected: Formatted cleanly.

---

### Task 5: Shared Festive Illustrated Decorations, Intro & Finale Overlays

**Files:**
- Create: `src/festive-decor.js`
- Modify: `src/intro.js:1-147`
- Create: `src/finale-overlay.js`
- Modify: `src/style.css:175-424`
- Modify: `tests/intro.test.js:1-188`
- Create: `tests/finale-overlay.test.js`

**Interfaces:**
- Consumes: `root` DOM element, `reducedMotion` boolean, `finale: { title, body }`.
- Produces:
  - `createFestiveDecor({ document, variant })` (`"intro" | "finale"`) -> `HTMLElement` (`aria-hidden="true"`).
  - `createIntro({ root, reducedMotion, onEnter })` -> `{ show(), hide(), dispose() }` (English 4-tier copy + `"intro"` decor).
  - `createFinaleOverlay({ root, reducedMotion, onClose })` -> `{ show(finale), hide(), dispose() }` (English copy + `"finale"` decor + `"Explore again"` + `Escape`).

- [ ] **Step 1: Write failing tests for Intro & Finale Overlays**

Update `tests/intro.test.js`:
- Enhance mock `doc` helper with `createElementNS = (_ns, tag) => createMockElement(tag, doc)` and update mock node traversal to preserve attributes/aria checks.
- Assert `overlay.lang === "en"`, text matches `/A WINTER WONDERLAND/`, `/CHRISTMAS/`, `/A little snowy village and five holiday wishes/`, `/Tap to explore/`, and contains an `aria-hidden="true"` `.christmas-decor--intro` child with inline `<svg>` elements.

Create `tests/finale-overlay.test.js`:
- Assert `createFinaleOverlay` starts hidden with `role="dialog"`, `aria-modal="true"`, `lang="en"`, and `.christmas-decor--finale` `aria-hidden="true"` child.
- Assert `show({ title: "Merry Christmas", body: "Happy holidays!" })` populates title + body, shows eyebrow `"SEASON'S GREETINGS"` and button `"Explore again"`, reveals overlay, and focuses heading/button.
- Assert clicking `"Explore again"` or pressing `"Escape"` calls `onClose` once, hides overlay (instantly under `reducedMotion`, via fade class otherwise), and restores focus to `#world`.
- Assert calling `show()` twice or double-clicking close is idempotent, and `dispose()` removes DOM nodes and listeners.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/intro.test.js tests/finale-overlay.test.js`
Expected: FAIL (`finale-overlay.js` missing; `intro.js` still has Vietnamese text and no decor).

- [ ] **Step 3: Implement `src/festive-decor.js`, update `src/intro.js`, create `src/finale-overlay.js`, and update `src/style.css`**

- **Important pitfall to avoid:** In `src/festive-decor.js`, construct SVG elements via `const svgEl = (tag, attrs, children) => ...` using `document.createElementNS ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag)` and `setAttribute(...)` (never `innerHTML`) so Node mock DOM tests run with zero extra dependencies!
- Build curated perimeter vector art inspired by `christmas-season-celebration-landing-page-template_23-2149736808.avif` harmonized to `#151a2d` / `#d5bc86` / `#fff8ec` / `#2e6b4f` / `#c94a3c` / `#f4a842`:
  - `"intro"`: subtle curved dark wave ribbon backdrop, top-left holly sprig + berries, top-right pine branch + hanging teardrop & round baubles, bottom-left winter berry branch + gift box peek, bottom-right golden bell + candy cane, cream snow dots and `+` 4-point sparkles.
  - `"finale"`: festive draped pine garland arcs, twin golden bells tied with crimson ribbon, geometric 6-point starry snowflakes, stacked wrapped gifts, hanging gold ornaments, and extra warm golden sparkles.
- Update `src/intro.js`: set `overlay.lang = "en"`, append `createFestiveDecor({ document, variant: "intro" })` inside `overlay` behind `.christmas-intro__stack`, add `.christmas-intro__subtitle` (`"A little snowy village and five holiday wishes"`), set eyebrow `"A WINTER WONDERLAND"`, title `"CHRISTMAS"`, CTA `"Tap to explore"`. Keep click/Enter/Space activation and `finishHide()` `#world` focus restoration.
- Create `src/finale-overlay.js` mirroring `src/intro.js` fade timing (`450ms`), `aria-labelledby`, `.christmas-decor--finale`, eyebrow `"SEASON'S GREETINGS"`, `finale.title`, `finale.body`, `"Explore again"` button, and `Escape` key handler.
- Update `src/style.css`: style `.christmas-decor`, positioned perimeter anchors (`top-left`, `top-right`, `bottom-left`, `bottom-right`), subtle floating CSS keyframe (`@keyframes christmas-decor-float`), `.christmas-intro__subtitle` & pill `.christmas-intro__cta`, `.christmas-finale*` layout matching `.christmas-intro*`, responsive `@media (max-width: 640px)` scaling/corner-tucking so mobile center stack is completely clear, `@media (prefers-reduced-motion: reduce)` disabling all float/fade transitions, and remove dead `.christmas-greeting-caption*` styles.

- [ ] **Step 4: Run tests and Prettier check**

Run: `node --test tests/intro.test.js tests/finale-overlay.test.js`
Expected: PASS.
Run: `npx prettier --check src/festive-decor.js src/intro.js src/finale-overlay.js src/style.css tests/intro.test.js tests/finale-overlay.test.js`
Expected: Formatted cleanly.

---

### Task 6: Stardust Vortex + Warm Bokeh Finale, Phase Rename & App Wiring

**Files:**
- Modify: `src/game.js:1-78`
- Modify: `src/finale.js:1-353`
- Modify: `src/main.js:1-264`
- Delete: `src/greeting3d.js`
- Modify: `tests/game.test.js:1-217`
- Modify: `tests/finale.test.js:1-771`

**Interfaces:**
- Consumes: `world.setMood`, `world.setTreeHighlight`, `world.getOverviewPose`, `world.onFrame`, `world.setAnimationActive`, `createFinaleOverlay` (`src/finale-overlay.js`), `createOrnaments` (`reducedMotion`).
- Produces:
  - `src/game.js`: phase `"finale"`, event `"FINALE_DONE"`.
  - `src/finale.js`: `createFinaleTimeline({ reducedMotion, onComplete })`, `getVortexPhaseWeights(progress)`, `createFinale({ world, reducedMotion }) -> { play({ onComplete }), stop(), update(seconds), dispose() }`.

- [ ] **Step 1: Write failing tests in `tests/game.test.js` and `tests/finale.test.js`**

Update `tests/game.test.js`:
- Replace `"flight"` / `"FLIGHT_DONE"` expectations with `"finale"` / `"FINALE_DONE"`. Verify `FINALE_DONE` only transitions `"finale"` -> `"greeting"` and is ignored elsewhere.

Rewrite `tests/finale.test.js` cleanly (removing all `GLTFLoader`, `OBJLoader`, `Santa`, and `greeting3d.js` imports/tests):
- Test `createFinaleTimeline({ reducedMotion, onComplete })`: `4.8s` duration (`FINALE_SECONDS = 4.8`), clamps negative updates, duplicate `start()` calls are idempotent, fires `onComplete` once, and completes immediately once when `reducedMotion: true`.
- Test `getVortexPhaseWeights(progress)`: clamps `[0, 1]` and non-finite inputs (`NaN` -> `0`); verifies Beat 1/2/3 curve (`vortexOpacity > 0` early, `orbitProgress` eases `[0, 1]`, `bokehOpacity === 0` before bloom onset and reaches `> 0.9` at `progress === 1`, `swellTriggered` turns `true`).
- Test `createFinale({ world, reducedMotion })` in both `reducedMotion: false` and `true`:
  - `play({ onComplete })` adds stardust vortex & bokeh `THREE.Points` to `world.scene`, disables `controls.enabled`, calls `world.setMood("swell")`, ignores duplicate `play()` callbacks, orbits & pulls camera to `world.getOverviewPose()`, fires `onComplete` once after `4.8s` (or immediately when `reducedMotion: true`), keeps ambient bokeh gently drifting until `stop()` hides particle groups, and `dispose()` removes all finale `THREE.Points` and disposes all geometries/materials cleanly.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/game.test.js tests/finale.test.js`
Expected: FAIL (`game.js` emits `"flight"`, `finale.js` still imports `GLTFLoader` / `Santa`, `getVortexPhaseWeights` missing).

- [ ] **Step 3: Update `src/game.js`, rewrite `src/finale.js`, delete `src/greeting3d.js`, and wire `src/main.js`**

- **`src/game.js`:** Replace `"flight"` with `"finale"` and `"FLIGHT_DONE"` with `"FINALE_DONE"` across types and `reduceGame`.
- **`src/finale.js`:**
  - Remove all Santa (`GLTFLoader`/`OBJLoader`, `fitModel`, `AnimationMixer`) logic; no external assets loaded (`FINALE_SECONDS = 4.8`).
  - Export pure `createFinaleTimeline({ reducedMotion = false, onComplete })` and `getVortexPhaseWeights(progress)` returning `{ vortexOpacity, orbitProgress, bokehOpacity, swellTriggered }`.
  - Implement GPU stardust vortex (`~1,800` `THREE.Points` with `ShaderMaterial`, additive blending, `depthWrite: false`, `frustumCulled: false`, attributes `aRadius`, `aAngle`, `aHeight`, `aSpeed`, `aSeed`, `aColor`, ascending along a helical spiral with circular soft glow in fragment shader) + camera-anchored bokeh `THREE.Points` (`~48` large soft-focus cream/gold orbs transformed with `camera.matrixWorld` so they fill the viewport smoothly regardless of camera angle).
  - During `play({ onComplete })`: trigger `world.setMood("swell")`, run `update(dt)` via `world.onFrame` + `FINALE_ANIM`, sweep camera azimuth `~0.42 rad` toward `world.getOverviewPose()` keeping `camera.lookAt(controls.target)` synchronized, fire `onComplete()` once when timeline finishes, and keep subtle ambient shimmer/bokeh drift (`reducedMotion` static snapshot) during `"greeting"` until `stop()` or `dispose()` runs. Cleanly dispose geometries/materials on `dispose()`.
- **Delete `src/greeting3d.js`**.
- **`src/main.js`:**
  - Remove `createGreeting3D` import/instantiation; import and instantiate `createFinaleOverlay({ root: cardsRoot, reducedMotion, onClose })`.
  - Pass `reducedMotion` to `createOrnaments`.
  - Translate `INITIAL_HINT` to `"Find the bauble with a slightly different shade. Drag to orbit, scroll or pinch to zoom."` and error messages to English (`"Unable to load the Christmas scene."`, `"Unable to load holiday messages."`, `"Unable to prepare the ornaments."`, `"Unable to load holiday wishes."`).
  - Update `applyPhaseTransition`:
    - `intro` / `exploring` / `complete` / `error`: `world.setTreeHighlight(false)`, `finale.stop()` on `complete`/`error`.
    - `searching`: `world.setTreeHighlight(true)`.
    - `card`: keep `world.setTreeHighlight(true)` behind card.
    - `finale` (renamed from `flight`): `world.setTreeHighlight(false)`, `finaleOverlay.hide()`, close any open card, lock controls, `finale.play({ onComplete: () => dispatch({ type: "FINALE_DONE" }) })`.
    - `greeting`: `world.setTreeHighlight(false)`, `finaleOverlay.show(content.finale)`.
    - `complete`: `finaleOverlay.hide()`, `finale.stop()`, `world.setMood("warm")`, `world.glideToOverview({ immediate: reducedMotion })`, `world.controls.enabled = true`.
  - Call `finaleOverlay.dispose()` in `dispose()`.

- [ ] **Step 4: Run all unit tests and Prettier check**

Run: `npm test`
Expected: ALL unit tests pass.
Run: `npx prettier --check src tests`
Expected: Clean (update any remaining formatting differences if present).

---

### Task 7: End-to-End Browser Verification & Screenshot Review

**Files:**
- Modify: `tests/browser.mjs:1-729`
- Modify: `tests/cards.browser.mjs:1-419`
- Screenshots written to: `docs/research/christmas-scene/*.png`

**Interfaces:**
- Consumes running app at `SITE_URL` (`http://127.0.0.1:5173`).
- Produces updated Playwright browser verification covering desktop, mobile, reduced motion, error fallbacks, and screenshots.

- [ ] **Step 1: Update `tests/browser.mjs` and `tests/cards.browser.mjs`**

In `tests/cards.browser.mjs`:
- Update all fixture/UI locators and snow-text test strings (including `[Lời chúc Giáng sinh]`, `"Giáng sinh ấm áp..."`, `"Đóng"`, `"Tải lại"`, `"Tìm quả châu..."`, `"Không thể đọc lời nhắn."`) to match English `tests/fixtures/cards.html`, `src/cards.js`, and `public/content/christmas.json`.

In `tests/browser.mjs`:
- Update locators & labels to English (`toHaveAccessibleName("CHRISTMAS")`, `".christmas-minigame-prompt"` `"Play mini-game"`, `".christmas-card3d__close"` `"Close"`, `INITIAL_HINT` substring `"Find the bauble"`, `".christmas-finale__close"` `"Explore again"`).
- Adjust `findTargetHuePixel(page)` threshold slightly if needed for `1.65×` brighter unlit bauble pixels (e.g. `b > g + 45 && b > r * 0.42 && b < r * 0.90`) while keeping strict separation between target (`#c92770` boosted) and decoy (`#c92737` boosted).
- Replace `runSanta404Scenario` and `runGreetingFontFailureFallback` with:
  - Assert `.christmas-decor--intro` and `.christmas-decor--finale` are `aria-hidden="true"`, contain `<svg>` elements, and do not cause horizontal overflow or obscure the CTA/button bounds on both `1440×1000` and `390×844`.
  - Verify `finaleOverlay` displays `CONTENT.finale.title` & `CONTENT.finale.body`, closes via `"Explore again"` (and `Escape`), restores focus to `#world`, and restores warm exploration (`orbit`/`zoom` still responsive afterward).
  - Verify `content.json` 404 shows English fallback error + working `"Reload"` button.
- Save screenshots to `docs/research/christmas-scene/` (`intro-1440x1000.png`, `intro-390x844.png`, `exploring-1440x1000.png`, `searching-1440x1000.png`, `card-1440x1000.png`, `finale-1440x1000.png`, `finale-390x844.png`).

- [ ] **Step 2: Run formatting, unit tests, production build, and Playwright verification**

- Run: `npx prettier --check src tests public/content/christmas.json index.html`
- Run: `npm test`
- Run: `npm run build`
- Start preview daemon (`npm run preview -- --port 5173 --strictPort`), run `npm run test:browser` & `node tests/cards.browser.mjs`, then kill the preview daemon cleanly.
Expected: Every command exits `0` with zero console/page errors or 4xx responses.

- [ ] **Step 3: Visually inspect generated screenshots**

Inspect `docs/research/christmas-scene/intro-1440x1000.png`, `intro-390x844.png`, `exploring-1440x1000.png`, `searching-1440x1000.png`, `card-1440x1000.png`, `finale-1440x1000.png`, and `finale-390x844.png` via `read_file`. Confirm warm lantern lighting contrast, clear playable tree golden rim glow & vivid baubles, legible English overlays framed cleanly by festive SVGs with zero text overlap on mobile or desktop.
