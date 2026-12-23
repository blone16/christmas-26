# A Little Christmas

An interactive Christmas scene built with Three.js and Vite. Find five baubles to open illustrated cards, then reveal the final greeting. Includes snow, stardust, piano music, and sound effects.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173/.

## Build and preview

```sh
npm run build
npm run preview
```

Open http://127.0.0.1:4173/christmas-26/. The production build uses `/christmas-26/` for GitHub Pages. Local development uses `/`.

## Deploy

The workflow in `.github/workflows/deploy.yml` installs dependencies, runs unit tests, builds `dist`, and deploys it to GitHub Pages when `main` is pushed. Pages must use **GitHub Actions** as its source.

```sh
git push -u origin main
```

Site: https://blone16.github.io/christmas-26/

## Content and assets

Edit `public/content/christmas.json` to change the five cards and the final greeting. Keep five unique card IDs and ornament IDs.

- Scene models and referenced textures: `public/models/pack01/`.
- Selected card artwork and its source notes: `public/illustrations/`.
- Piano recording, attribution page, and license notes: `public/audio/`.
- Spectral font and its license: `public/fonts/`.

Keep the visible music credit and the attribution page when publishing.

## Checks

```sh
npm test
npm run build
```

With the development server running:

```sh
npm run test:browser
node scripts/check-audio.mjs
node scripts/check-all-baubles.mjs
node scripts/check-pencil-cards.mjs
```

Browser checks require Google Chrome. Screenshots and generated reports are ignored by Git.
