const SVG_NS = "http://www.w3.org/2000/svg";

const PALETTE = {
  night: "#151a2d",
  wave: "#1b2440",
  cream: "#fff8ec",
  gold: "#d5bc86",
  pine: "#2e6b4f",
  pineDark: "#214f3a",
  berry: "#c94a3c",
  crimson: "#71302f",
  amber: "#f4a842",
};

function createSvgNode(document, tag, attrs = {}) {
  const node =
    typeof document.createElementNS === "function"
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") {
      node.setAttribute("class", value);
      node.classList?.add?.(...String(value).split(/\s+/u).filter(Boolean));
    } else {
      node.setAttribute(key, String(value));
    }
  }
  return node;
}

function createSvgElement(document, viewBox, className, children, extra = {}) {
  const svg = createSvgNode(document, "svg", {
    class: className,
    viewBox,
    fill: "none",
    "aria-hidden": "true",
    focusable: "false",
    ...extra,
  });
  svg.append(...children);
  return svg;
}

function makeSparkle(
  document,
  cx,
  cy,
  size,
  fill = PALETTE.gold,
  opacity = 0.85,
) {
  const inner = size * 0.24;
  const d = [
    `M ${cx} ${cy - size}`,
    `Q ${cx + inner} ${cy - inner} ${cx + size} ${cy}`,
    `Q ${cx + inner} ${cy + inner} ${cx} ${cy + size}`,
    `Q ${cx - inner} ${cy + inner} ${cx - size} ${cy}`,
    `Q ${cx - inner} ${cy - inner} ${cx} ${cy - size} Z`,
  ].join(" ");
  return createSvgNode(document, "path", { d, fill, opacity });
}

function makeSnowflake(
  document,
  cx,
  cy,
  r,
  stroke = PALETTE.cream,
  opacity = 0.78,
) {
  const nodes = [];
  for (let i = 0; i < 3; i += 1) {
    const angle = (i * Math.PI) / 3;
    const dx = Math.cos(angle) * r;
    const dy = Math.sin(angle) * r;
    nodes.push(
      createSvgNode(document, "line", {
        x1: (cx - dx).toFixed(1),
        y1: (cy - dy).toFixed(1),
        x2: (cx + dx).toFixed(1),
        y2: (cy + dy).toFixed(1),
        stroke,
        "stroke-width": 1.8,
        "stroke-linecap": "round",
        opacity,
      }),
    );
  }
  nodes.push(
    createSvgNode(document, "circle", {
      cx,
      cy,
      r: (r * 0.2).toFixed(1),
      fill: PALETTE.gold,
      opacity,
    }),
  );
  return nodes;
}

const HOLLY_LEAF_PATH =
  "M 0 0 C 16 -14 34 -12 44 -20 C 42 -4 50 6 60 8 C 46 18 42 30 46 42 C 30 34 16 36 0 24 C -6 14 -6 6 0 0 Z";

function makeHollyLeaf(document, transform, fill, veinOpacity = 0) {
  const leaf = createSvgNode(document, "g", { transform });
  leaf.append(createSvgNode(document, "path", { d: HOLLY_LEAF_PATH, fill }));
  if (veinOpacity > 0) {
    leaf.append(
      createSvgNode(document, "path", {
        d: "M 4 12 L 46 8",
        stroke: PALETTE.gold,
        "stroke-width": 1.4,
        "stroke-opacity": veinOpacity,
        "stroke-linecap": "round",
      }),
    );
  }
  return leaf;
}

function makeWrappedGift(
  document,
  { transform, width, height, lidHeight = 14, boxColor, lidColor },
) {
  const gift = createSvgNode(document, "g", { transform });
  const ribbonW = 12;
  const cx = (width + 8) / 2;
  gift.append(
    createSvgNode(document, "rect", {
      x: 4,
      y: lidHeight,
      width,
      height,
      rx: 6,
      fill: boxColor,
    }),
    createSvgNode(document, "rect", {
      x: 0,
      y: 8,
      width: width + 8,
      height: lidHeight,
      rx: 4,
      fill: lidColor,
    }),
    createSvgNode(document, "rect", {
      x: cx - ribbonW / 2,
      y: 8,
      width: ribbonW,
      height: height + lidHeight - 8,
      fill: PALETTE.gold,
    }),
    createSvgNode(document, "path", {
      d: `M ${cx} 8 C ${cx - 14} -6 ${cx - 26} 4 ${cx - 14} 10 Z M ${cx} 8 C ${cx + 14} -6 ${cx + 26} 4 ${cx + 14} 10 Z`,
      fill: PALETTE.gold,
    }),
  );
  return gift;
}

function makeMiniBell(document, transform, fill) {
  const bell = createSvgNode(document, "g", { transform });
  bell.append(
    createSvgNode(document, "circle", {
      cx: 24,
      cy: 52,
      r: 5.5,
      fill: PALETTE.crimson,
    }),
    createSvgNode(document, "path", {
      d: "M 24 8 C 12 8 7 22 6 38 L 1 48 L 47 48 L 42 38 C 41 22 36 8 24 8 Z",
      fill,
    }),
  );
  return bell;
}

function buildHollySprig(document) {
  const leaf1 = makeHollyLeaf(
    document,
    "translate(36 42) rotate(-18)",
    PALETTE.pine,
    0.45,
  );
  const leaf2 = makeHollyLeaf(
    document,
    "translate(18 82) rotate(24)",
    PALETTE.pineDark,
    0.35,
  );
  const leaf3 = makeHollyLeaf(
    document,
    "translate(94 14) rotate(52) scale(0.85)",
    PALETTE.pine,
  );

  const berries = [
    [42, 48, 9],
    [57, 56, 8.5],
    [45, 65, 8],
  ].flatMap(([cx, cy, r]) => [
    createSvgNode(document, "circle", { cx, cy, r, fill: PALETTE.berry }),
    createSvgNode(document, "circle", {
      cx: cx - r * 0.32,
      cy: cy - r * 0.32,
      r: (r * 0.26).toFixed(1),
      fill: PALETTE.cream,
      opacity: 0.85,
    }),
  ]);

  const branch = createSvgNode(document, "path", {
    d: "M -8 -6 Q 34 38 112 72",
    stroke: PALETTE.gold,
    "stroke-width": 2.4,
    "stroke-opacity": 0.55,
    "stroke-linecap": "round",
  });

  return createSvgElement(
    document,
    "0 0 240 220",
    "christmas-decor__piece christmas-decor__piece--tl",
    [
      branch,
      leaf3,
      leaf2,
      leaf1,
      ...berries,
      makeSparkle(document, 146, 44, 9, PALETTE.gold, 0.8),
      makeSparkle(document, 28, 152, 7, PALETTE.cream, 0.65),
    ],
  );
}

function buildPineAndOrnaments(document) {
  const bough = createSvgNode(document, "path", {
    d: "M 250 -4 C 210 28 168 42 108 46",
    stroke: PALETTE.pine,
    "stroke-width": 7,
    "stroke-linecap": "round",
  });
  const needles = [
    "M 232 10 L 210 38",
    "M 216 18 L 196 48",
    "M 196 26 L 178 58",
    "M 176 34 L 160 66",
    "M 154 40 L 142 70",
    "M 134 44 L 122 72",
    "M 206 16 L 228 -4",
    "M 180 28 L 198 6",
    "M 152 36 L 166 14",
  ].map((d, idx) =>
    createSvgNode(document, "path", {
      d,
      stroke: idx % 2 === 0 ? PALETTE.pine : PALETTE.pineDark,
      "stroke-width": 4.5,
      "stroke-linecap": "round",
    }),
  );

  // Hanging round crimson ornament
  const cord1 = createSvgNode(document, "line", {
    x1: 186,
    y1: 32,
    x2: 186,
    y2: 96,
    stroke: PALETTE.gold,
    "stroke-width": 1.6,
  });
  const cap1 = createSvgNode(document, "rect", {
    x: 179,
    y: 94,
    width: 14,
    height: 8,
    rx: 2,
    fill: PALETTE.gold,
  });
  const ball1 = createSvgNode(document, "circle", {
    cx: 186,
    cy: 126,
    r: 26,
    fill: PALETTE.berry,
  });
  const ball1Band = createSvgNode(document, "path", {
    d: "M 162 126 Q 186 135 210 126",
    stroke: PALETTE.gold,
    "stroke-width": 2.4,
    "stroke-linecap": "round",
  });
  const ball1Shine = createSvgNode(document, "circle", {
    cx: 176,
    cy: 115,
    r: 4.5,
    fill: PALETTE.cream,
    opacity: 0.72,
  });

  // Hanging gold teardrop ornament
  const cord2 = createSvgNode(document, "line", {
    x1: 132,
    y1: 44,
    x2: 132,
    y2: 128,
    stroke: PALETTE.gold,
    "stroke-width": 1.5,
  });
  const cap2 = createSvgNode(document, "rect", {
    x: 126,
    y: 126,
    width: 12,
    height: 7,
    rx: 2,
    fill: PALETTE.gold,
  });
  const drop = createSvgNode(document, "path", {
    d: "M 132 133 C 148 148 152 168 132 184 C 112 168 116 148 132 133 Z",
    fill: PALETTE.amber,
  });
  const dropShine = createSvgNode(document, "circle", {
    cx: 126,
    cy: 155,
    r: 3.5,
    fill: PALETTE.cream,
    opacity: 0.78,
  });

  return createSvgElement(
    document,
    "0 0 240 240",
    "christmas-decor__piece christmas-decor__piece--tr",
    [
      cord1,
      cord2,
      ...needles,
      bough,
      cap1,
      ball1,
      ball1Band,
      ball1Shine,
      cap2,
      drop,
      dropShine,
      makeSparkle(document, 88, 86, 8, PALETTE.gold, 0.85),
    ],
  );
}

function buildBerryAndGiftPeek(document) {
  const branch = createSvgNode(document, "path", {
    d: "M -6 176 Q 58 146 116 168",
    stroke: PALETTE.pine,
    "stroke-width": 6,
    "stroke-linecap": "round",
  });
  const leaves = [
    "M 18 164 Q 36 132 54 146 Q 42 166 18 164 Z",
    "M 56 158 Q 76 128 96 144 Q 82 164 56 158 Z",
  ].map((d, idx) =>
    createSvgNode(document, "path", {
      d,
      fill: idx === 0 ? PALETTE.pine : PALETTE.pineDark,
    }),
  );

  const berries = [
    [48, 152, 7.5],
    [64, 146, 6.5],
    [102, 164, 7],
  ].flatMap(([cx, cy, r]) => [
    createSvgNode(document, "circle", { cx, cy, r, fill: PALETTE.berry }),
    createSvgNode(document, "circle", {
      cx: cx - 2,
      cy: cy - 2,
      r: 2,
      fill: PALETTE.cream,
      opacity: 0.8,
    }),
  ]);

  const giftGroup = makeWrappedGift(document, {
    transform: "translate(16 134) rotate(-8)",
    width: 78,
    height: 68,
    lidHeight: 16,
    boxColor: PALETTE.crimson,
    lidColor: PALETTE.berry,
  });

  return createSvgElement(
    document,
    "0 0 240 220",
    "christmas-decor__piece christmas-decor__piece--bl",
    [
      branch,
      ...leaves,
      ...berries,
      giftGroup,
      makeSparkle(document, 134, 132, 8, PALETTE.gold, 0.78),
    ],
  );
}

function buildBellAndCandyCane(document) {
  // Candy cane
  const caneGroup = createSvgNode(document, "g", {
    transform: "translate(148 54) rotate(14)",
  });
  caneGroup.append(
    createSvgNode(document, "path", {
      d: "M 18 118 L 18 34 A 20 20 0 0 1 58 34 L 58 46",
      stroke: PALETTE.cream,
      "stroke-width": 16,
      "stroke-linecap": "round",
    }),
    createSvgNode(document, "path", {
      d: "M 10 98 L 26 88 M 10 74 L 26 64 M 10 50 L 26 40 M 24 18 L 36 28 M 46 20 L 58 32",
      stroke: PALETTE.berry,
      "stroke-width": 6,
      "stroke-linecap": "round",
    }),
  );

  // Golden bell
  const bellGroup = createSvgNode(document, "g", {
    transform: "translate(74 106) rotate(-14)",
  });
  bellGroup.append(
    createSvgNode(document, "circle", {
      cx: 40,
      cy: 80,
      r: 8,
      fill: PALETTE.crimson,
    }),
    createSvgNode(document, "path", {
      d: "M 40 14 C 22 14 14 34 12 58 L 4 74 L 76 74 L 68 58 C 66 34 58 14 40 14 Z",
      fill: PALETTE.amber,
    }),
    createSvgNode(document, "path", {
      d: "M 8 74 L 72 74",
      stroke: PALETTE.gold,
      "stroke-width": 6,
      "stroke-linecap": "round",
    }),
    createSvgNode(document, "path", {
      d: "M 26 26 C 22 36 20 46 18 56",
      stroke: PALETTE.cream,
      "stroke-width": 3,
      "stroke-opacity": 0.65,
      "stroke-linecap": "round",
    }),
    createSvgNode(document, "path", {
      d: "M 40 12 C 26 0 14 10 28 18 Z M 40 12 C 54 0 66 10 52 18 Z",
      fill: PALETTE.berry,
    }),
    createSvgNode(document, "circle", {
      cx: 40,
      cy: 13,
      r: 4.5,
      fill: PALETTE.gold,
    }),
  );

  return createSvgElement(
    document,
    "0 0 240 240",
    "christmas-decor__piece christmas-decor__piece--br",
    [
      caneGroup,
      bellGroup,
      makeSparkle(document, 68, 86, 9, PALETTE.gold, 0.88),
      makeSparkle(document, 198, 178, 6, PALETTE.cream, 0.68),
    ],
  );
}

function buildFinaleTopLeftGarland(document) {
  const garland = createSvgNode(document, "path", {
    d: "M -8 46 Q 68 88 156 26 Q 204 -6 248 18",
    stroke: PALETTE.pine,
    "stroke-width": 16,
    "stroke-linecap": "round",
  });
  const garlandHighlight = createSvgNode(document, "path", {
    d: "M 8 52 Q 74 86 154 28",
    stroke: PALETTE.pineDark,
    "stroke-width": 8,
    "stroke-linecap": "round",
  });
  const ribbonSwag = createSvgNode(document, "path", {
    d: "M 18 56 Q 82 106 164 34",
    stroke: PALETTE.berry,
    "stroke-width": 3,
    "stroke-dasharray": "8 8",
    "stroke-linecap": "round",
  });
  const cord = createSvgNode(document, "line", {
    x1: 92,
    y1: 68,
    x2: 92,
    y2: 118,
    stroke: PALETTE.gold,
    "stroke-width": 1.6,
  });
  const ornament = createSvgNode(document, "circle", {
    cx: 92,
    cy: 138,
    r: 20,
    fill: PALETTE.gold,
  });
  const ornamentShine = createSvgNode(document, "circle", {
    cx: 85,
    cy: 130,
    r: 4,
    fill: PALETTE.cream,
    opacity: 0.78,
  });

  return createSvgElement(
    document,
    "0 0 260 220",
    "christmas-decor__piece christmas-decor__piece--tl",
    [
      cord,
      garland,
      garlandHighlight,
      ribbonSwag,
      ornament,
      ornamentShine,
      ...makeSnowflake(document, 184, 86, 16),
      makeSparkle(document, 40, 126, 8, PALETTE.gold, 0.9),
    ],
  );
}

function buildFinaleTopRightBells(document) {
  const garland = createSvgNode(document, "path", {
    d: "M 268 48 Q 190 92 106 28 Q 58 -4 14 18",
    stroke: PALETTE.pine,
    "stroke-width": 16,
    "stroke-linecap": "round",
  });
  const cord = createSvgNode(document, "line", {
    x1: 68,
    y1: 24,
    x2: 68,
    y2: 88,
    stroke: PALETTE.gold,
    "stroke-width": 1.5,
  });
  const ornament = createSvgNode(document, "circle", {
    cx: 68,
    cy: 104,
    r: 16,
    fill: PALETTE.gold,
  });

  const bellLeft = makeMiniBell(
    document,
    "translate(128 62) rotate(-18)",
    PALETTE.amber,
  );
  const bellRight = makeMiniBell(
    document,
    "translate(172 52) rotate(18)",
    PALETTE.gold,
  );

  const bow = createSvgNode(document, "path", {
    d: "M 176 58 C 158 40 144 52 162 64 Z M 176 58 C 194 40 208 52 190 64 Z",
    fill: PALETTE.berry,
  });
  const bowKnot = createSvgNode(document, "circle", {
    cx: 176,
    cy: 60,
    r: 5,
    fill: PALETTE.crimson,
  });

  return createSvgElement(
    document,
    "0 0 260 220",
    "christmas-decor__piece christmas-decor__piece--tr",
    [
      cord,
      garland,
      ornament,
      bellLeft,
      bellRight,
      bow,
      bowKnot,
      ...makeSnowflake(document, 128, 152, 14),
      makeSparkle(document, 224, 134, 9, PALETTE.gold, 0.9),
    ],
  );
}

function buildFinaleBottomLeftGifts(document) {
  const pine = createSvgNode(document, "path", {
    d: "M 10 150 Q 48 110 86 142",
    stroke: PALETTE.pine,
    "stroke-width": 10,
    "stroke-linecap": "round",
  });

  const baseGift = createSvgNode(document, "g", {
    transform: "translate(18 134)",
  });
  baseGift.append(
    createSvgNode(document, "rect", {
      x: 0,
      y: 12,
      width: 96,
      height: 76,
      rx: 6,
      fill: PALETTE.pine,
    }),
    createSvgNode(document, "rect", {
      x: 42,
      y: 12,
      width: 12,
      height: 76,
      fill: PALETTE.gold,
    }),
    createSvgNode(document, "rect", {
      x: 0,
      y: 44,
      width: 96,
      height: 10,
      fill: PALETTE.gold,
    }),
  );

  const topGift = makeWrappedGift(document, {
    transform: "translate(46 92) rotate(-7)",
    width: 62,
    height: 46,
    lidHeight: 12,
    boxColor: PALETTE.crimson,
    lidColor: PALETTE.berry,
  });

  return createSvgElement(
    document,
    "0 0 260 220",
    "christmas-decor__piece christmas-decor__piece--bl",
    [
      pine,
      baseGift,
      topGift,
      ...makeSnowflake(document, 152, 126, 15),
      makeSparkle(document, 134, 178, 8, PALETTE.gold, 0.88),
    ],
  );
}

function buildFinaleBottomRightCluster(document) {
  const gift = makeWrappedGift(document, {
    transform: "translate(132 130) rotate(6)",
    width: 82,
    height: 68,
    lidHeight: 14,
    boxColor: PALETTE.crimson,
    lidColor: PALETTE.berry,
  });

  const sprig = createSvgNode(document, "path", {
    d: "M 118 188 Q 92 152 68 176",
    stroke: PALETTE.pine,
    "stroke-width": 7,
    "stroke-linecap": "round",
  });
  const berries = [
    [98, 172, 6.5],
    [110, 180, 6],
  ].map(([cx, cy, r]) =>
    createSvgNode(document, "circle", { cx, cy, r, fill: PALETTE.berry }),
  );

  return createSvgElement(
    document,
    "0 0 260 220",
    "christmas-decor__piece christmas-decor__piece--br",
    [
      sprig,
      ...berries,
      gift,
      ...makeSnowflake(document, 186, 84, 17),
      makeSparkle(document, 108, 120, 9, PALETTE.gold, 0.92),
    ],
  );
}

function buildBackgroundWave(document) {
  const waveTop = createSvgNode(document, "path", {
    d: "M 0 0 L 1440 0 L 1440 310 C 1180 220 920 340 620 200 C 380 88 180 180 0 110 Z",
    fill: PALETTE.wave,
    opacity: 0.42,
  });
  const waveBottom = createSvgNode(document, "path", {
    d: "M 0 1000 L 1440 1000 L 1440 760 C 1160 880 940 690 640 830 C 390 945 190 820 0 880 Z",
    fill: PALETTE.night,
    opacity: 0.48,
  });
  return createSvgElement(
    document,
    "0 0 1440 1000",
    "christmas-decor__piece christmas-decor__piece--wave",
    [waveTop, waveBottom],
    { preserveAspectRatio: "none" },
  );
}

function buildSparklesLayer(document, variant) {
  const baseSparkles = [
    [230, 120, 9, PALETTE.gold, 0.82],
    [1220, 136, 10, PALETTE.gold, 0.85],
    [140, 480, 7, PALETTE.cream, 0.6],
    [1310, 520, 7, PALETTE.cream, 0.62],
    [250, 860, 8, PALETTE.gold, 0.78],
    [1190, 850, 9, PALETTE.gold, 0.82],
  ];
  const finaleExtraSparkles = [
    [360, 84, 7, PALETTE.gold, 0.82],
    [1080, 92, 7, PALETTE.gold, 0.82],
    [120, 310, 8, PALETTE.gold, 0.78],
    [1330, 330, 8, PALETTE.gold, 0.78],
    [370, 916, 7, PALETTE.gold, 0.82],
    [1070, 910, 7, PALETTE.gold, 0.82],
  ];
  const dots = [
    [310, 150, 3],
    [1130, 168, 3.5],
    [96, 630, 3],
    [1352, 660, 3],
    [320, 842, 3.2],
    [1120, 824, 3],
  ];

  const coords =
    variant === "finale"
      ? [...baseSparkles, ...finaleExtraSparkles]
      : baseSparkles;
  const children = [
    ...coords.map(([cx, cy, size, fill, opacity]) =>
      makeSparkle(document, cx, cy, size, fill, opacity),
    ),
    ...dots.map(([cx, cy, r]) =>
      createSvgNode(document, "circle", {
        cx,
        cy,
        r,
        fill: PALETTE.cream,
        opacity: 0.62,
      }),
    ),
  ];

  return createSvgElement(
    document,
    "0 0 1440 1000",
    "christmas-decor__piece christmas-decor__piece--sparkles",
    children,
    { preserveAspectRatio: "xMidYMid slice" },
  );
}

/**
 * Create shared festive corner & perimeter SVG illustrations for overlays.
 * @param {{ document: Document, variant?: "intro" | "finale" }} options
 * @returns {HTMLElement}
 */
export function createFestiveDecor({ document, variant = "intro" }) {
  const container = document.createElement("div");
  container.classList.add("christmas-decor", `christmas-decor--${variant}`);
  container.setAttribute("aria-hidden", "true");

  const corners =
    variant === "finale"
      ? [
          buildFinaleTopLeftGarland(document),
          buildFinaleTopRightBells(document),
          buildFinaleBottomLeftGifts(document),
          buildFinaleBottomRightCluster(document),
        ]
      : [
          buildHollySprig(document),
          buildPineAndOrnaments(document),
          buildBerryAndGiftPeek(document),
          buildBellAndCandyCane(document),
        ];

  container.append(
    buildBackgroundWave(document),
    buildSparklesLayer(document, variant),
    ...corners,
  );
  return container;
}
