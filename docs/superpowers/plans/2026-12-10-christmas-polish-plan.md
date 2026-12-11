# Christmas Scene Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish the 3D Christmas diorama with warm lantern spotlights, an `ivress`-style blurred intro screen, a 10-second delayed mini-game prompt with tree spotlighting & glowing baubles, a 3D hinged greeting card, and a rigged `.glb` Santa with 3D floating greeting text.

**Architecture:** Extend the existing vanilla Three.js + Vite module architecture (`world.js`, `game.js`, `ornaments.js`, `finale.js`, `main.js`) with focused modules for the intro overlay (`intro.js`), 3D folding card (`card3d.js`), and 3D floating greeting (`greeting3d.js`). State transitions remain centralized in `game.js` (`loading` → `intro` → `exploring` → `searching` → `card` → `flight` → `greeting` → `complete`), with `world.js` owning lighting moods and camera glides.

**Tech Stack:** Three.js `^0.187.0` (`GLTFLoader`, `AnimationMixer`, `TTFLoader`, `Font`, `TextGeometry`), Vite `^8.4.2`, Node `node:test`, Playwright.

**Spec:** [2026-12-10-christmas-polish-design.md](file:///D:/baduc/CodingProjects/VibeConding/christmas-26/docs/superpowers/specs/2026-12-10-christmas-polish-design.md)

## Global Constraints
- Preserve `#151a2d` night sky contrast, `#fff8ec` cream, `#d5bc86` gold accent, and `Spectral-SemiBold.ttf` typography.
- All text (intro, mini-game button, 3D card, 3D floating greeting) must render Vietnamese diacritics cleanly without missing glyphs.
- Respect `prefers-reduced-motion: reduce`: skip or snap transitions, card fold animations, camera glides, and Santa's flight/bobbing.
- Keep existing game rules intact (`bauble-1`..`bauble-5`, `#c92737` base red vs `-0.058` hue-shifted target).
- Load `/models/cartoon-santa-claus.glb` with `GLTFLoader` + `AnimationMixer`, falling back to `Santa.obj` on load failure.
- No new runtime npm dependencies unless strictly required (`TTFLoader`, `TextGeometry`, and `GLTFLoader` are already in `three/addons/`).

## Review Focus
- **Existing tests expecting `READY` → `searching`:** `tests/game.test.js` currently asserts `READY` goes straight to `searching`. Updating `game.js` to transition `READY` → `intro` → `exploring` → `searching` requires updating `game.test.js` and verifying `main.js` handles all phases cleanly.
- **Timer leak on early dispose or HMR:** The 10-second mini-game prompt timer in `"exploring"` must be cleared on phase exit, `dispose()`, or Vite HMR reload so stale buttons never appear.
- **Spotlight mode vs. unlit/custom ornament shader:** `ornaments.js` uses `MeshBasicMaterial` with a custom `onBeforeCompile` brightness shader. Dimming the scene lights won't dim `MeshBasicMaterial`, so `ornaments.js` needs an explicit glow/intensity multiplier or halo/emissive state toggled when spotlight mode activates.
- **3D card & 3D greeting on mobile portrait (`390×844`):** Fixed camera-relative sizes that look good at `1440×1000` can clip off-screen on narrow portrait viewports; both `card3d.js` and `greeting3d.js` must scale using `camera.aspect` and `camera.fov` (similar to `getFlightPose` in `finale.js`).
- **Missing or slow `cartoon-santa-claus.glb` / font load:** If `cartoon-santa-claus.glb` fails or lacks an animation clip, `finale.js` must still complete the 7-second flight and show the 3D greeting without hanging.

---

### Task 1: Warm Scene Lighting, Lantern Models & Spotlight Mood

**Files:**
- Copy assets: `christmas-pack-01/Separate_assets_obj/Light_001.obj`, `Light_001.mtl`, `Light_002.obj`, `Light_002.mtl` → `public/models/pack01/`
- Modify: `src/world.js`
- Test: `tests/lighting.test.js` (new unit test for mood state & light intensity targets)

**Interfaces:**
- Produces on `world` (`createWorld(canvas)` return object):
  - `setMood(mood: "warm" | "spotlight"): void` — smoothly transitions scene lights between warm diorama mode and darkened tree-spotlight mode.
  - `glideToTree(boundsCenter: THREE.Vector3, options?: { immediate?: boolean }): void` — eases `camera.position` and `controls.target` to frame the playable tree.
  - `glideToOverview(options?: { immediate?: boolean }): void` — eases back to `getOverviewPose()`.

- [ ] **Step 1: Copy matching lantern assets into `public/models/pack01/`**

Copy `Light_001.obj`, `Light_001.mtl`, `Light_002.obj`, and `Light_002.mtl` from `christmas-pack-01/Separate_assets_obj/` into `public/models/pack01/`. (They share the existing `Textures/` folder in `public/models/pack01/`.)

- [ ] **Step 2: Write the failing test in `tests/lighting.test.js`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { getMoodTargets } from "../src/world.js";

test("getMoodTargets dims ambient lights and enables tree spotlight in spotlight mode", () => {
  const warm = getMoodTargets("warm");
  const spot = getMoodTargets("spotlight");
  assert.ok(spot.hemiIntensity < warm.hemiIntensity * 0.35);
  assert.ok(spot.keyIntensity < warm.keyIntensity * 0.35);
  assert.equal(warm.treeSpotIntensity, 0);
  assert.ok(spot.treeSpotIntensity > 0);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test tests/lighting.test.js`
Expected: FAIL (`getMoodTargets` not exported).

- [ ] **Step 4: Implement warm lanterns, spotlights, mood transition, and camera glide in `src/world.js`**

- Export `getMoodTargets(mood)` returning target intensities for hemisphere, key, rim, lantern spotlights, and the dedicated playable-tree `SpotLight` (`#ffdfaa`).
- Load `Light_001.obj` / `Light_002.obj` alongside `environment.obj`, place 3–4 lanterns around the biscuit walkway, snowman/pond, and tree perimeter, add a warm glowing bulb emissive + downward warm `SpotLight` (`#ffb35c`, soft penumbra `0.65`, shadow-free or lightweight) per lantern.
- Add `setMood(mood)` and `glideToTree` / `glideToOverview` driven by `world.onFrame` + `setAnimationActive` (snapping immediately when `prefers-reduced-motion: reduce`).
- Expose `setMood`, `glideToTree`, `glideToOverview`, and `getTreeTarget()` (finding `Christmass_tree_outdoor_001.001` bounding box center) on `createWorld`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/lighting.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add public/models/pack01/Light_001.* public/models/pack01/Light_002.* src/world.js tests/lighting.test.js
git commit -m "feat: add warm lantern spotlights and tree spotlight mood"
```

---

### Task 2: Blurred `ivress`-Style Intro Overlay & Game Phases

**Files:**
- Modify: `src/game.js`
- Create: `src/intro.js`
- Modify: `index.html`, `src/style.css`
- Modify: `tests/game.test.js`

**Interfaces:**
- Produces in `src/game.js`:
  - `GamePhase`: `"loading" | "intro" | "exploring" | "searching" | "card" | "flight" | "greeting" | "complete" | "error"`
  - `GameEvent`: adds `{ type: "ENTER_SCENE" }` (`intro` → `exploring`) and `{ type: "START_GAME" }` (`exploring` → `searching`).
- Produces in `src/intro.js`:
  - `createIntro({ root, onEnter }): { show(): void, hide(): void, dispose(): void }`

- [ ] **Step 1: Write/update failing tests in `tests/game.test.js`**

Update `tests/game.test.js` so:
- `READY` transitions `"loading"` → `"intro"`.
- `ENTER_SCENE` transitions `"intro"` → `"exploring"`.
- `START_GAME` transitions `"exploring"` → `"searching"` (only from `"exploring"`).
- Existing round, card, flight, greeting, complete, and error transitions still pass from `"searching"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/game.test.js`
Expected: FAIL on `READY` → `"intro"`, `ENTER_SCENE`, and `START_GAME`.

- [ ] **Step 3: Implement updated phases in `src/game.js`**

Update `reduceGame` and `getTargetId` for `"intro"` and `"exploring"` phases.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/game.test.js`
Expected: PASS

- [ ] **Step 5: Build `src/intro.js` and `ivress`-style CSS in `index.html` / `src/style.css`**

- Add Google Fonts link in `index.html` for `Cormorant Garamond` (weights 500, 600, Vietnamese subset) as the tall editorial serif paired with `Christmas Spectral`.
- Create `src/intro.js`: full-viewport overlay (`role="dialog"` or clickable region) with `backdrop-filter: blur(14px)` + `rgba(17, 24, 45, 0.45)` tint, centered 3-tier stack:
  - Eyebrow: `MỘT MÙA ĐÔNG NHỎ` (uppercase, tracked, `#d5bc86`)
  - Title: `GIÁNG SINH` (large tall high-contrast serif, `#fff8ec`)
  - Subtitle/CTA: `Chạm để khám phá` (subtle spaced text, `#fff8ec` at 80% opacity)
- Clicking anywhere or pressing `Enter`/`Space` fades out the blur/overlay (instant if `reducedMotion`) and calls `onEnter()`.

- [ ] **Step 6: Commit**

```bash
git add src/game.js src/intro.js index.html src/style.css tests/game.test.js
git commit -m "feat: add ivress-inspired blurred intro screen and exploring phase"
```

---

### Task 3: 10-Second Mini-Game Prompt, Tree Glide & Glowing Baubles

**Files:**
- Modify: `src/ornaments.js`
- Create: `src/minigame-prompt.js`
- Modify: `src/main.js`, `src/style.css`
- Modify: `tests/ornaments.test.js`

**Interfaces:**
- Produces on `ornaments` (`createOrnaments` return object):
  - `setGlow(active: boolean): void` — intensifies bauble glow in their own colors (`#c92737` / `#c92770`) during `"searching"`, and resets to normal when `false`.
- Produces in `src/minigame-prompt.js`:
  - `createMinigamePrompt({ root, delayMs = 10000, onStart }): { arm(): void, hide(): void, dispose(): void }`

- [ ] **Step 1: Write the failing test in `tests/ornaments.test.js`**

Add a test asserting `ornaments.setGlow(true)` boosts bauble brightness/glow state while keeping `TARGET_COLOR` distinct from `BASE_COLOR`, and `ornaments.setGlow(false)` restores normal brightness.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ornaments.test.js`
Expected: FAIL (`ornaments.setGlow` is not a function).

- [ ] **Step 3: Implement `setGlow(active)` in `src/ornaments.js` and `createMinigamePrompt` in `src/minigame-prompt.js`**

- In `src/ornaments.js`: add a uniform/multiplier or subtle additive point/sprite halo per bauble so when `setGlow(true)` is active, all 5 baubles shine visibly in their own colors (`BASE_COLOR` vs `TARGET_COLOR`) against the darkened scene.
- In `src/minigame-prompt.js`: arm a 10-second `setTimeout` when entering `"exploring"`, fade in a styled corner button (`"Tham gia trò chơi"`) in `#fff8ec` / `#d5bc86` / `#151a2d`, clear the timer cleanly on `hide()` or `dispose()`.
- In `src/main.js`: wire `"intro"` → `intro.show()` (controls disabled), `"exploring"` → `world.setMood("warm")` + `controls.enabled = true` + `minigamePrompt.arm()`, `"searching"` → `minigamePrompt.hide()` + `world.setMood("spotlight")` + `world.glideToTree(...)` + `ornaments.setGlow(true)`, and `"complete"` → `world.setMood("warm")` + `world.glideToOverview()` + `ornaments.setGlow(false)`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/ornaments.test.js tests/game.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ornaments.js src/minigame-prompt.js src/main.js src/style.css tests/ornaments.test.js
git commit -m "feat: add 10s delayed mini-game prompt, tree spotlight glide, and glowing baubles"
```

---

### Task 4: 3D Hinged Greeting Card with Open/Close Animations

**Files:**
- Create: `src/card3d.js`
- Modify: `src/main.js`, `src/cards.js`, `src/style.css`
- Test: `tests/card3d.test.js`

**Interfaces:**
- Produces in `src/card3d.js`:
  - `createCard3D({ world, reducedMotion, onClose }): { show(card: { title: string, body: string }): void, close(): void, dispose(): void }`

- [ ] **Step 1: Write the failing test in `tests/card3d.test.js`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { getCardFoldAngles } from "../src/card3d.js";

test("getCardFoldAngles animates cover from closed (0) to open (-Math.PI * 0.85)", () => {
  assert.equal(getCardFoldAngles(0).coverRotationY, 0);
  assert.ok(getCardFoldAngles(1).coverRotationY < -2.5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/card3d.test.js`
Expected: FAIL (`getCardFoldAngles` not found).

- [ ] **Step 3: Implement `src/card3d.js` and wire into `src/main.js`**

- Build a 2-panel 3D greeting card (`Group` anchored in front of `camera`, scaled to fit both desktop and `390×844` portrait using `camera.fov` and `camera.aspect`):
  - Back/inside-right page (`#fff8ec` matte paper + `#d5bc86` gold border), rendered with high-DPI `CanvasTexture` using `"Christmas Spectral"` for the Vietnamese title & auto-fitted body.
  - Front cover hinged on its left spine (`rotation.y` animating `0` → `-Math.PI * 0.85` on open, and `-Math.PI * 0.85` → `0` on close) with `#151a2d` / `#d5bc86` embossed cover art.
  - Accessible HTML close button (`Đóng` / `Escape` / click-to-close) overlaid cleanly in the corner while the 3D card is open.
- In `src/main.js`: use `card3d.show(content.cards[nextState.round])` during `"card"` phase instead of `cards.showCard(...)`, and close `card3d` on `"searching"` / `"flight"` / `"complete"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/card3d.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/card3d.js src/main.js src/cards.js src/style.css tests/card3d.test.js
git commit -m "feat: replace bauble dialog with animated 3D hinged greeting card"
```

---

### Task 5: Rigged `.glb` Santa Animation & 3D Floating Greeting

**Files:**
- Modify: `src/finale.js`
- Create: `src/greeting3d.js`
- Modify: `public/content/christmas.json`, `src/main.js`, `src/cards.js`, `src/style.css`
- Modify: `tests/finale.test.js`

**Interfaces:**
- Produces in `src/greeting3d.js`:
  - `createGreeting3D({ world, reducedMotion, onClose }): { ready: Promise<void>, show(finale: { title: string, body: string }): void, setClosable(closable: boolean): void, close(): void, dispose(): void }`

- [ ] **Step 1: Write/update failing tests in `tests/finale.test.js`**

Verify `finale` still completes the 7s flight, handles `reducedMotion`, and drives `AnimationMixer` update when a `.glb` clip is present without breaking existing pose/bounds tests.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/finale.test.js`
Expected: FAIL on new mixer/GLB test.

- [ ] **Step 3: Update `src/finale.js` for `/models/cartoon-santa-claus.glb` + `AnimationMixer`**

- Load `/models/cartoon-santa-claus.glb` via `GLTFLoader` (using `fitModel(gltf.scene, 2)` and registering geometries/materials/textures for disposal).
- If `gltf.animations?.length`, create `THREE.AnimationMixer(santa)` and play `gltf.animations[0]`, advancing `mixer.update(seconds)` in `update(deltaSeconds)`.
- Fall back to `Santa.obj` if loading `cartoon-santa-claus.glb` rejects.

- [ ] **Step 4: Create `src/greeting3d.js`, update `public/content/christmas.json`, and wire into `src/main.js`**

- In `src/greeting3d.js`: load `/fonts/Spectral-SemiBold.ttf` via `TTFLoader` → `Font` → `TextGeometry` to render `finale.title` as beveled 3D gold/cream extruded characters floating in front of the camera (with gentle vertical bobbing in `world.onFrame`, scaled to fit desktop and mobile viewports).
- Render `finale.body` in a compact, translucent floating HTML caption below the 3D characters, plus the `Đóng` button enabled once `setClosable(true)` is called.
- Update `public/content/christmas.json` with polished, natural Vietnamese placeholder wishes and concise `finale.body`.
- Update `src/main.js` `"flight"` / `"greeting"` / `"complete"` transitions to use `greeting3d` instead of `cards.showGreeting`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/finale.test.js tests/content.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/finale.js src/greeting3d.js public/content/christmas.json src/main.js src/cards.js src/style.css tests/finale.test.js
git commit -m "feat: animate GLB Santa and render 3D floating finale greeting"
```

---

### Task 6: Full Verification & Browser Smoke Check

**Files:**
- Modify: `tests/browser.mjs` (if needed to click through intro → 10s prompt or fast-forward in test mode)
- Verify: `npm test`, `npm run build`, `npm run test:browser`

- [ ] **Step 1: Run full unit test suite and production build**

Run: `npm test; npm run build`
Expected: All unit tests PASS, `vite build` succeeds with 0 errors.

- [ ] **Step 2: Run browser verification**

Run: `npm run test:browser` (adjust `tests/browser.mjs` if needed for the new `"intro"` → `"exploring"` → `"searching"` flow and verify desktop + mobile screenshots).
Expected: PASS with zero console/page errors.

- [ ] **Step 3: Commit any verification fixes**

```bash
git add tests/browser.mjs
git commit -m "test: update browser smoke test for intro and spotlight game flow"
```

---

## Self-Review Check
- **Spec coverage:** Every item (1. warm lanterns + spotlights, 2. blurred `ivress` intro, 3. 10s prompt + tree spotlight + glowing baubles, 4. 3D hinged card, 5. rigged `cartoon-santa-claus.glb` + 3D floating greeting) maps 1:1 to Tasks 1–5.
- **Type & interface consistency:** `getMoodTargets`, `setMood`, `glideToTree`, `glideToOverview`, `ENTER_SCENE`, `START_GAME`, `setGlow`, `createCard3D`, and `createGreeting3D` match across `Interfaces` and `main.js` wiring.
- **Review Focus:** Every risk in `Review Focus` has a corresponding step or fallback in Tasks 1–6.
