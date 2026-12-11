# Christmas village — source and build brief

Source: https://christmas-scene.vercel.app/ ? local `/`.
The source is a fullscreen WebGL snowy floating island on a dark violet background, with a central Christmas tree, gifts, snowman, perimeter trees, glowing lanterns, snow particles, and an upper-right audio toggle. Source desktop 1440×1000 and mobile 390×844 renders are stored alongside this brief.

User direction: freely create the world while using the supplied asset models. This is an original scene inspired by the source, not a pixel-identical replica.

Implementation choice: Vite + Three.js with OrbitControls, GLTFLoader for pack 02 and OBJLoader for Santa in pack 01. Root route and shared page are owned by index.html, src/style.css and src/main.js; assets are selected copies in public/models. Original asset directories remain untouched.

Scene: snow-covered floating island, central decorated tree, gingerbread village behind, miniature train orbiting the village, forest, lanterns, Santa, snowman and five gifts. Snowfall, day/night, music and camera reset controls; pointer/touch raycasting interactions. Explore button makes discoveries accessible from the keyboard. Responsive camera framing and reduced motion support. Optional sound uses locally synthesized music, activated only by user input.

Build sequence: establish asset paths and scale; construct scene and model placements; implement interaction state and overlays; validate desktop/mobile rendering and real controls; fix visual composition; build production assets.

Verification: test unique discoveries and reset behavior; browser checks for model load completion, five discoveries, day/night, snow, music, help, camera reset, mobile overflow and uncaught errors. Use matched source/local screenshots for comparative context while respecting the requested original art direction.
