# A Little Christmas — Interactive 3D Diorama

An interactive Three.js winter Christmas diorama built with Vite. Visitors enter through a blurred illustrated holiday overlay, explore the warmly lit snowy village with flickering lantern pools, and find five subtly distinct glowing baubles on the highlighted pine tree to reveal hinged 3D greeting cards—culminating in an overflowing stardust vortex that coalesces into the final Season's Greetings overlay.

## Holiday Content (`public/content/christmas.json`)

All card messages and the finale greeting live in `public/content/christmas.json` (reloaded on page load with no backend or persisted progress):

- `version`: `1`
- `cards`: array of **5** entries in reveal order:
  - `id`: unique non-empty identifier (`"card-1"` … `"card-5"`)
  - `ornamentId`: unique permutation of `"bauble-1"` … `"bauble-5"`
  - `title`: non-empty card heading
  - `body`: non-empty greeting text (plain text with newlines preserved)
- `finale`: `{ title, body }` displayed in the finale greeting overlay

## Assets

- Diorama and lantern models/textures (`environment.obj`, `environment.mtl`, `Light_001.obj`, `Light_002.obj`, and `Textures/`) in `public/models/pack01/`
- Typography (`/fonts/Spectral-SemiBold.ttf` + `OFL.txt`) in `public/fonts/`

## Development & Build

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. Drag to orbit, scroll or pinch to zoom.

Build and preview production output:

```sh
npm run build
npm run preview
```

## Testing

- Unit tests (`node:test`):
  ```sh
  npm test
  ```
- End-to-end Chrome WebGL & visual flow verification (requires Chrome and a running server, default `http://127.0.0.1:5173` or set `SITE_URL`):
  ```sh
  npm run test:browser
  ```
- Component browser suite (`tests/fixtures/cards.html`, requires `npm run dev`):
  ```sh
  node tests/cards.browser.mjs
  ```
- WebGL lifecycle & disposal check:
  ```sh
  node --test tests/world-lifecycle.browser.mjs
  ```
