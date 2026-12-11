# Christmas Scene Polish Design

**Date:** 2026-12-10
**Status:** Draft for review

## Intent & Why
Transform the existing Christmas 3D diorama from a functional prototype into a warm, atmospheric, cohesive experience:
1. Give the diorama cozy, grounded warmth through physical light-source models and warm spotlights.
2. Create an editorial first impression (`ivress`-inspired) that lets the user soak in the blurred 3D world before entering.
3. Let users explore the scene freely first, then invite them into the bauble mini-game with a dramatic spotlight mode on the playable tree.
4. Make the reward moments—both the bauble message cards and Santa's finale—feel tactile and three-dimensional inside the scene rather than flat HTML overlays.

## Goals, Non-Goals & Anti-Goals
**Goals:**
- Warm, inviting nighttime lighting anchored by visible low-poly lantern models and warm spotlights.
- Blurred, dimmed 3D background on load with a centered 3-tier editorial title overlay; clicking anywhere enters the 3D scene.
- 10-second free-explore window after entering, followed by a corner button to start the mini-game; starting the game dims the rest of the scene, spotlights the playable tree, and makes its baubles glow in their own colors.
- Hinged 2-panel 3D greeting card floating in front of the camera with smooth open/close animations and styled Vietnamese typography.
- Rigged/animated `.glb` Santa flying across the scene, accompanied by 3D floating greeting characters in front of the camera.

**Non-Goals:**
- Rebuilding the diorama island (`environment.obj`) or changing the 5-round bauble-matching game rules.
- Real-time multiplayer, audio/music (unless added separately), or user-editable text UI.

**Anti-Goals:**
- Washing out the `#151a2d` night sky so the warm lights lose contrast.
- Using fonts or 3D text generators that drop or garble Vietnamese diacritics.
- Blocking exploration immediately on entry without letting the user look around first.

## Constraints
- **Stack:** Three.js (`^0.187.0`), Vite (`^8.4.2`), vanilla JS modules (`src/`), existing `OrbitControls` and `world.js` render loop.
- **Palette & Typography:** Existing `#151a2d` night background, `#fff8ec` warm cream, `#d5bc86` gold accent, `Spectral-SemiBold.ttf` (plus a Vietnamese-supporting high-contrast serif for the intro display title).
- **Accessibility:** Respect `prefers-reduced-motion` (skip/shorten transitions and animations) and keep keyboard/screen-reader accessibility for entry, mini-game start, and card close.
- **External Santa Asset:** `public/models/cartoon-santa-claus.glb` has been provided by the user. Load it with `GLTFLoader` and drive its embedded skeletal animation(s) via `THREE.AnimationMixer` (with graceful fallback to `Santa.obj` if loading fails).

## Approaches Considered

1. **Warm Light Models:**
   - *Local pack lanterns (`christmas-pack-01` / `christmas-pack-02`)* (Picked): `Light_001`–`Light_003` and `lantern_decorated.obj` / `lantern.obj` already match the low-poly aesthetic of `environment.obj` with zero external download friction.
   - *External CC0 models*: Unnecessary download overhead when matching models are already in the repo.
2. **3D Message Card:**
   - *Hinged 2-panel 3D greeting card in front of the camera* (Picked): Front cover swings open (`rotation.y`) to reveal the inside page rendered via high-DPI canvas texture (`Spectral-SemiBold`, `#fff8ec` paper, `#d5bc86` gold trim), then folds shut on close.
   - *Flat 3D-tilting plane*: Less tactile and lacks the requested open/close card feel.
3. **Animated Santa:**
   - *Rigged `.glb` Santa via `GLTFLoader` + `AnimationMixer`* (Picked): Plays real skeletal animation (waving/cheering/flying) during the finale flight, with fallback to `Santa.obj` if the file isn't dropped in yet.
   - *Procedural motion on static `Santa.obj`*: Rejected by user in favor of a rigged character.
4. **3D Floating Greeting Text:**
   - *3D extruded/beveled `TextGeometry` (or `troika-three-text` / Vietnamese-capable typeface JSON) floating in front of the camera*: Renders actual 3D characters in space during/after Santa's flight, instead of inside the HTML card.

## Feature Design

### 1. Warm Scene Lighting & Light Models
- Copy selected lantern/light assets (`lantern_decorated.obj` / `lantern.obj` or `Light_001`–`Light_003` + textures) into `public/models/` and load them in `world.js`.
- Place lanterns at key spots around the diorama (along the biscuit walkway, near the snowman/pond, and beside the trees).
- Give each lantern a warm emissive bulb and pair it with a downward/angled warm golden `SpotLight` (`#ffb35c` / `#ffcf87`) casting soft pools of light onto the snow, while keeping `#151a2d` night contrast.

### 2. Blurred Intro Screen (`ivress`-style)
- On initial load, render the 3D scene behind a full-screen overlay with `backdrop-filter: blur(...)` and subtle dark tint.
- Centered 3-tier editorial typographic stack in `#fff8ec` and `#d5bc86` using a Vietnamese-capable high-contrast serif (e.g., *Cormorant Garamond* or *Playfair Display*) + `Spectral-SemiBold`:
  - Tracked uppercase eyebrow (prototype text, e.g., `MỘT MÙA ĐÔNG NHỎ`)
  - Large tall serif title (`GIÁNG SINH`)
  - Spaced subtitle + subtle click cue (`Chạm để khám phá`)
- Clicking anywhere (or pressing Enter/Space) smoothly fades out the overlay and blur, enabling `OrbitControls` into the 3D scene.

### 3. 10-Second Delayed Mini-Game Prompt & Spotlight Mode
- Entering the 3D scene starts in an `"exploring"` phase (free orbit/zoom, baubles not yet active).
- After 10 seconds in `"exploring"`, fade in a subtle button in the bottom/top corner inviting the user to join the mini-game.
- Clicking the button transitions to `"searching"`:
  - Smoothly dim the general scene lights (hemisphere, key, rim, lanterns).
  - Turn on a dedicated `SpotLight` illuminating the playable tree (`Christmass_tree_outdoor_001.001`).
  - Make all 5 baubles shine/glow with their existing game colors (the 4 base red `#c92737` baubles + 1 hue-shifted target `#c92770`) so the core "find the different-hue bauble" rule stays intact.
  - *(Builder/design call)* Smoothly glide the camera and `OrbitControls.target` to frame the playable tree when entering `"searching"`, and restore full-island orbit centering when `"complete"`.
- When the finale completes (`"complete"`), smoothly restore the warm scene lighting.

### 4. 3D Message Card (Open / Close Animation)
- Replace the HTML `<dialog>` card for bauble messages with a 3D hinged 2-panel greeting card positioned in front of the camera (locking orbit while open).
- Opening sequence: card scales/eases into view, then the front cover hinges open to reveal the inside spread (`#fff8ec` paper, `#d5bc86` gold border/ornament accent, `Spectral-SemiBold` Vietnamese title & body).
- *(Design call)* Keep bauble messages concise (1–3 sentences) with auto-fit typography on the 3D `CanvasTexture` page, with simple tap-to-turn pagination only if a message ever exceeds one page.
- Closing sequence: cover hinges shut and the card eases away, returning control to `"searching"` (or `"flight"` after the 5th bauble).
- Keep a clean accessible close button / Escape / click-to-close trigger.

### 5. Animated Rigged Santa & 3D Floating Greeting
- Update `finale.js` to load `/models/cartoon-santa-claus.glb` via `GLTFLoader` and drive its embedded clip(s) with `THREE.AnimationMixer` during the flight across the camera's view (falling back to `Santa.obj` if needed).
- Remove the finale greeting from the card UI; instead, spawn `finale.title` as 3D floating characters (`TextGeometry` with a Vietnamese-supporting typeface or equivalent 3D mesh letters) in front of the camera with a gentle float/bob and warm gold/cream material, paired with a compact, translucent floating caption for `finale.body` below it (refining `finale.body` copy if needed so it reads cleanly) and a close/continue control once the flight finishes.

## Left to the Builder
- Exact world-space coordinates, scale, and spotlight cone/penumbra tuning for the placed lanterns and the playable-tree spotlight.
- Exact typeface JSON / font loading setup to guarantee full Vietnamese diacritics in both the intro overlay and 3D floating greeting text.
- Specific easing curves, camera-relative offsets, and responsive scaling (desktop vs. mobile portrait) for the 3D folding card and 3D floating greeting.
- Exact timer/state transitions in `game.js` (`"intro"` -> `"exploring"` -> `"searching"`).
