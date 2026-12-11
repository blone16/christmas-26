# Christmas Bauble Cards — Handoff State

Last updated: 2026-12-09

## Goal

Implement the approved Christmas experience from [the design](../specs/2026-12-09-christmas-bauble-cards-design.md) and [the plan](../plans/2026-12-09-christmas-bauble-cards-plan.md):

1. Load the Christmas Pack 1 environment.
2. Find five sequentially activated baubles on the largest, most colorful tree.
3. Open five Vietnamese-capable card messages from JSON.
4. After card five is closed, fly Santa across the scene and show the snowy final greeting.
5. Keep drag orbit and scroll/pinch zoom; do not persist progress.

## Workspace facts

- Root: `D:\baduc\CodingProjects\VibeConding\christmas-26`
- This folder is not a Git repository. Do not initialize Git or create commits/worktrees unless the user explicitly changes that constraint.
- Use PowerShell with explicit absolute paths and `sandbox_permissions: require_escalated` for workspace commands if needed.
- Existing Vite dev/preview processes may already be listening on ports 5173/4173. Reuse them when possible.
- The app currently still behaves as the old pack-1-only static environment because Task 8 integration is not done.

## Completed and reviewed

### Task 1 — content: complete

- `src/content.js` validates exactly five cards, unique IDs, known `bauble-1` … `bauble-5`, non-empty strings, version 1 and finale.
- `public/content/christmas.json` contains placeholder card/finale text for the user to replace.
- Literal markup and multiline text remain text; the loader does not inject HTML.
- 16 unit tests passed; review clean.
- Artifacts: `.superpowers/sdd/christmas-bauble-cards/task-1-report.md`, `task-1-review-report.md`.

### Task 2 — world/layout: complete after two fix rounds

- `src/world.js` owns renderer, scene, camera, OrbitControls, OBJ/MTL loading, materials, resize, animation callbacks and disposal.
- `src/ornament-layout.js` documents the real selected tree and five native bauble surfaces.
- Selected tallest visible tree pair: `Christmass_tree_outdoor_001.001` and `Christmass_tree_outdoor_001_toys.001`.
- Five baubles are real 40-triangle Candy components extracted from the toys mesh; full geometry/bounds/triangle indices are in the layout module and `docs/research/christmas-scene/bauble-layout.md`.
- `World` API used by later tasks: `ready`, `scene`, `camera`, `controls`, `renderer`, `invalidate()`, `setAnimationActive(key, active)`, `onFrame(callback)`, `getOverviewPose()`, `dispose()`.
- Lifecycle review found and fixed readiness callback bypass, disposal during frame/control callbacks, shared-loader abort, and callback-throw misclassification. Five lifecycle Chrome checks passed.
- One minor deferred review note: an external synchronous Three.js `childadded` listener throwing during environment attachment could leave `data-scene-state` as loading. Final review should triage; it is outside normal app behavior.
- 16 unit tests and 5 lifecycle tests passed; production build passed. Existing Three.js chunk-size advisory remains.

### Task 3 — game reducer: complete and reviewed

- `src/game.js` is a pure reducer/state machine. Phases: `loading`, `searching`, `card`, `flight`, `greeting`, `complete`, `error`.
- Events: `READY`, `SELECT`, `CLOSE_CARD`, `FLIGHT_DONE`, `CLOSE_GREETING`, `ERROR`.
- It advances only on closing the current card, follows JSON card order, ignores stale/invalid events and has no storage/DOM/Three.js side effects.
- 8 focused tests and 24 total unit tests passed; review clean.

### Task 4 — baubles/picking: complete after one fix round

- `src/ornaments.js` provides `createOrnaments({ world, layout, onSelect })` with `setTarget`, `setEnabled`, `getObject`, `dispose`.
- Native triangle extraction preserves the rest of the scene; target hue uses isolated materials.
- Raycasting respects real occluders. Pointer logic distinguishes tap from drag, pinch, cancellation and pointer-up outside.
- Review found and fixed `lostpointercapture` contact retention and ignored coalesced pointer samples. 44 unit tests and real Chrome desktop/mobile geometry/gesture checks passed.
- Artifacts: `task-4-report.md`, `task-4-review-report.md`, `task-4fix1-review-report.md`, `task-4-browser.mjs`, screenshots.

### Task 5 — temporary cards UI: complete and reviewed

- `src/cards.js` provides `createCards({ root, onCloseCard, onCloseGreeting })` with `showCard`, `showGreeting`, `setGreetingClosable`, `close`, `showNotice`, `dispose`.
- `index.html`/`src/style.css` now contain a temporary semantic dialog mount `#cards-ui`, but it is not connected to the game yet.
- Uses `textContent`, preserves multiline text, supports Escape, focus return, locked greeting and once-only close callbacks.
- Test-only harness: `tests/fixtures/cards.html`, `tests/cards.browser.mjs`.
- Long Vietnamese copy passed at 390×844 and 360×640 before/after rotation; 44 unit tests/build passed; review clean.

### Task 6 — snowy text: implementation complete, review pending

- `src/snow-text.js` and `src/shaders/snow-text.vert.glsl` / `snow-text.frag.glsl` exist.
- Self-hosted Vietnamese-capable `public/fonts/Spectral-SemiBold.ttf` exists.
- Shader renders title text from glyph alpha, applies snow edge treatment, keeps accessible HTML heading fallback, and supports reduced motion/font/shader/context fallback.
- Browser checks passed for shader compilation, Vietnamese accents, reduced motion and fallbacks; 44 unit tests, browser suites and build passed.
- Review package exists at `.superpowers/sdd/christmas-bauble-cards/task-6-review.diff`, but no Task 6 reviewer has been run yet. Run the task review before marking complete.

## Remaining work

### Task 7 — finale

Read `.superpowers/sdd/christmas-bauble-cards/task-7-brief.md`. Create `src/finale.js` and `tests/finale.test.js`; copy Santa from `christmas-pack-01/Separate_assets_obj/Santa.obj` plus its texture to `public/models/pack01/`. Implement idempotent 6–8 second flight, overview camera, bounded trail, reduced-motion static fallback, resize handling and cleanup. Santa failure must not block the greeting.

### Task 8 — integration

Read `task-8-brief.md`. Connect `world`, `content`, `game`, `ornaments`, `cards`, `snow-text` and `finale` in `src/main.js`. Use one `dispatch(event)` reducer path and phase-driven side effects. Remove the old static-only startup assumptions while preserving drag/zoom. Add the full browser happy path and JSON/Santa/shader error paths.

### Task 9 — verification/docs/review

Read `task-9-brief.md`. Exercise desktop 1440×1000, mobile 390×844 and 360×640, wide 1920×1080, resize during card/flight, drag/pinch/cancel, wrong taps, occlusion, reload reset, focus/Escape, reduced motion and final greeting. Update README and create `docs/research/christmas-scene/game-verification.md`. Run final whole-branch review and one fix wave if needed.

## Required workflow for the next agent

Continue the subagent-driven workflow from `.agents/skills/subagent-driven-development/SKILL.md`:

1. Read the plan/spec and this handoff.
2. Use the existing `.superpowers/sdd/christmas-bauble-cards/progress.md` ledger; do not redispatch completed Tasks 1–5.
3. Review Task 6 before moving to Task 7.
4. For each remaining task: fresh implementer, filesystem diff package, task reviewer, fix loop if Important findings.
5. Run the final review workflow after Task 9.
6. Keep all decisions/rulings in the ledger.

## Useful commands

```powershell
Set-Location -LiteralPath 'D:\baduc\CodingProjects\VibeConding\christmas-26'
npm test
npm run build
npm run dev
npm run preview
$env:SITE_URL='http://127.0.0.1:4173'; npm run test:browser
node tests/cards.browser.mjs
node tests/world-lifecycle.browser.mjs
```

The current production environment has no game integration yet. Do not report the full Christmas experience as complete until Tasks 7–9 and the final review pass.
