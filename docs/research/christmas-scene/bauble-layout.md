# Pack 1 bauble layout

The three outdoor trees of type `001` tie for tallest. Their bodies each measure 4.10855 units in the OBJ. The four outdoor trees of type `002` measure 1.96734–2.45467 units. The indoor tree and its topper span 2.87145 units together. The chosen body is `Christmass_tree_outdoor_001.001`. Its decoration mesh is `Christmass_tree_outdoor_001_toys.001`. This pair has the full three tiers of red Candy baubles and glowing yellow Garland bulbs. Rays from both opening cameras reach all five selected red baubles.

[Desktop opening view](pack1-desktop.png) · [Portrait opening view](pack1-mobile.png) · [Numbered tree close-up](bauble-layout.png)

## Measurements

Coordinates are local to the named meshes. OBJLoader imports these siblings with identity transforms beneath the fitted OBJ. Body bounds run from `(-6.37869, 3.20426, 1.65420)` to `(-3.78115, 7.31281, 4.27346)`. Toy bounds run from `(-6.47821, 3.90774, 1.59938)` to `(-3.68163, 6.20324, 4.32828)`. The combined dimensions are `(2.79658, 4.10855, 2.72890)`.

| ID | Center XYZ | Minimum XYZ | Maximum XYZ | First triangle | 1440×1000 pixel | 390×844 pixel |
| --- | --- | --- | --- | ---: | --- | --- |
| bauble-1 | -4.51254, 6.10585, 3.47967 | -4.6092, 6.00845, 3.38458 | -4.41587, 6.20324, 3.57476 | 12 | 511, 488 | 110, 417 |
| bauble-2 | -5.30764, 5.19539, 4.00969 | -5.40281, 5.098, 3.9145 | -5.21247, 5.29279, 4.10488 | 36 | 479, 517 | 96, 429 |
| bauble-3 | -4.16562, 4.21566, 3.79474 | -4.26228, 4.11826, 3.69965 | -4.06895, 4.31305, 3.88983 | 44 | 516, 558 | 111, 446 |
| bauble-4 | -5.24294, 6.10585, 3.71307 | -5.33811, 6.00845, 3.61788 | -5.14776, 6.20324, 3.80826 | 16 | 486, 484 | 99, 416 |
| bauble-5 | -4.28779, 5.19539, 3.68378 | -4.38446, 5.098, 3.58869 | -4.19113, 5.29279, 3.77887 | 26 | 513, 523 | 110, 432 |

The pixels are projected centers measured at the original overview after fitting the complete scene. Each center passed a nearest-triangle raycast against the full environment at both viewport sizes. The layout screenshot uses a camera close-up and research annotations. The initial portrait view fits the entire property and the baubles occupy only a few pixels there. Use a tree-centered camera and check practical touch sizes when wiring gameplay.

## Surface extraction

[The layout module](../../../src/ornament-layout.js) stores the measured anchors and complete face lists. Its source is `public/models/pack01/environment.obj`, SHA-256 `df33692b8e22977d638cf1a968d735fbf27b96c5ed013feb78651e68147dd753`. These lists depend on the checked-in OBJ face order and OBJLoader triangulation.

1. Parse the source with OBJLoader and inspect the 1,440 nonindexed triangles in the chosen toys mesh. Weld vertex positions within a Euclidean distance of `1e-5`, checking adjacent spatial cells, then union triangles that share a welded vertex.
2. The resulting 36 components contain 40 triangles each. Eighteen use the Candy material in faces 0–719 and eighteen use Garland in faces 720–1439. The five selected Candy components each span roughly 0.19 units on all three axes, and each uses a single atlas coordinate near `(0.0340, 0.1055)`. The close-up shows their round red surfaces between the yellow bulbs.
3. For each `anchors[i].id`, use `surfaces[id].triangleIndices` to copy the corresponding complete surface. Each index `i` addresses the three original vertices beginning at `3*i`, including position, normal and UV. Faces are interleaved within the material group, so a range from first to last would include pieces of other ornaments. Keep each face in exactly one rendered surface to avoid overlapping geometry.
4. Use the toys mesh's `localToWorld` on the local center when projecting or casting. For a child with a different parent, use that parent's `worldToLocal` on the resulting point. Do not apply model fitting a second time. The five centers round-trip through the fitted mesh within `1e-10` units using full-precision component bounds.

## Picking and play views

Chrome measured the actual visible triangle spans at the existing minimum orbit radius of 8 world units. The orbit target is the center of the fitted tree body at `(-5.25439, 5.43914, 3.06563)`. These views use an elevation of 7.12° above horizontal, with positive azimuth measured from +Z toward +X. Each table entry shows the projected center and width × height across that center in CSS pixels. Browser mouse clicks and touchscreen taps reached each bauble at its listed view.

| ID | Azimuth | 1440×1000 center and span | 390×844 center and span |
| --- | ---: | --- | --- |
| bauble-1 | 30° | (766, 351), 37×35 | (234, 296), 31×30 |
| bauble-2 | 35° | (566, 530), 35×34 | (65, 447), 30×29 |
| bauble-3 | 40° | (754, 745), 39×38 | (224, 629), 33×32 |
| bauble-4 | 45° | (597, 350), 32×31 | (91, 295), 27×26 |
| bauble-5 | 50° | (711, 540), 39×37 | (188, 456), 33×32 |

All five also have clear sightlines from the common 38.66° azimuth. At 390×844 there, visible spans range from 28–33 px wide and 27–32 px tall. Picking uses the visible surfaces at the actual canvas coordinates. Gameplay can center orbit on this tree to make the close-up available. Shorter viewports reduce the projected spans at the same camera distance.

The five play materials sample the Candy atlas through the original UVs and apply the same unlit color treatment. At both Chrome test sizes, the default red rendered as `#c92737` and the target rendered as `#c92770`. The remaining 520 Candy triangles and all 720 Garland triangles keep their original materials.
