# Current environment verification

Updated December 9, 2026: the current app uses only Christmas Pack 1's assembled environment. The previous village UI, game, audio and object actions have been removed.

- [Desktop screenshot](pack1-desktop.png)
- [Mobile screenshot](pack1-mobile.png)

Browser checks verify that all model/texture requests use `/models/pack01/`, there are no buttons or visible text overlays, clicking objects has no effect, dragging changes the camera view, zooming works in both directions, and mobile has no horizontal overflow. No runtime or asset-loading errors were reported.

The model-normalization unit test and production build passed. Vite still reports a size warning for the Three.js vendor bundle. Physical-phone performance has not been benchmarked.

The original asset folders are unchanged. The runtime copies pack 1's `Christmas Pack_Free.obj`, its material file, and its original textures into `public/models/pack01/`. The pack's authored layout is preserved. Reference and earlier-version images in this folder are historical research.
