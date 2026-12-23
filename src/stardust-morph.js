export const MORPH_DURATION = 3.8;
const MORPH_ARRIVAL = 0.84;

// Share the final handoff between the particle renderer and the real UI.
export function getMorphRevealProgress(progress) {
  if (!Number.isFinite(progress)) return 0;
  return smoothstep01((progress - MORPH_ARRIVAL) / (1 - MORPH_ARRIVAL));
}

const TEXT_TARGET_BUDGET = 850;
const BUTTON_TARGET_COUNT = 220;
const DECOR_TARGET_COUNT = 240;
const AMBIENT_DUST_COUNT = 240;
const MAX_TRAIL_LENGTH_PX = 28;
const SPRITE_SIZE = 32;

const DECOR_PALETTE = ["#2e6b4f", "#d5bc86", "#c94a3c", "#f4a842", "#fff8ec"];
const AMBIENT_PALETTE = ["#fff8ec", "#ffd98a", "#ffb35c", "#d5bc86"];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep01(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function seededUnit(index, salt) {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Pure per-particle trajectory evaluator for converging & ambient stardust particles.
 * @param {number} progress Normalized morph progress [0, 1].
 * @param {{
 *   kind: "text" | "button" | "decor" | "ambient",
 *   startX: number,
 *   startY: number,
 *   targetX: number,
 *   targetY: number,
 *   startSize: number,
 *   targetSize: number,
 *   delay: number,
 *   arcX: number,
 *   arcY: number
 * }} particle
 */
export function getMorphParticleState(progress, particle) {
  if (!Number.isFinite(progress)) {
    return {
      x: particle.startX,
      y: particle.startY,
      size: particle.startSize,
      alpha: 0,
      tailX: particle.startX,
      tailY: particle.startY,
    };
  }
  const p = clamp(progress, 0, 1);

  if (particle.kind === "ambient") {
    const t = smoothstep01(p);
    const x = particle.startX + (particle.targetX - particle.startX) * t;
    const y = particle.startY + (particle.targetY - particle.startY) * t;
    const prevT = smoothstep01(Math.max(0, p - 0.04));
    const tailX =
      particle.startX + (particle.targetX - particle.startX) * prevT;
    const tailY =
      particle.startY + (particle.targetY - particle.startY) * prevT;
    const fadeIn = smoothstep01(p / 0.16);
    const fadeOut = 1 - smoothstep01((p - 0.55) / 0.45);
    return {
      x,
      y,
      size: particle.startSize * (1 - 0.3 * t),
      alpha: clamp(fadeIn * fadeOut * 0.85, 0, 1),
      tailX,
      tailY,
    };
  }

  const span = Math.max(0.05, MORPH_ARRIVAL - particle.delay);
  const localRaw = clamp((p - particle.delay) / span, 0, 1);
  const t = smoothstep01(localRaw);
  const tailRaw = clamp((p - 0.045 - particle.delay) / span, 0, 1);
  const tailT = smoothstep01(tailRaw);

  const midX = (particle.startX + particle.targetX) * 0.5 + particle.arcX;
  const midY = (particle.startY + particle.targetY) * 0.5 + particle.arcY;

  const evalX = (u) => {
    const inv = 1 - u;
    return (
      inv * inv * particle.startX +
      2 * inv * u * midX +
      u * u * particle.targetX
    );
  };
  const evalY = (u) => {
    const inv = 1 - u;
    return (
      inv * inv * particle.startY +
      2 * inv * u * midY +
      u * u * particle.targetY
    );
  };

  const x = evalX(t);
  const y = evalY(t);
  const tailX = evalX(tailT);
  const tailY = evalY(tailT);

  // Mid-flight size swell creates the sensation of stardust surging forward toward the UI plane.
  const baseSize =
    particle.startSize + (particle.targetSize - particle.startSize) * t;
  const forwardSurge = Math.sin(t * Math.PI) * particle.startSize * 0.95;
  const size = baseSize + forwardSurge;

  const entryFade = smoothstep01(p / 0.1);
  const arrivalSparkle =
    1 + 0.45 * Math.exp(-Math.pow((localRaw - 0.82) / 0.12, 2));
  const revealFade = 1 - getMorphRevealProgress(p);
  const alpha = clamp(entryFade * arrivalSparkle * revealFade * 0.95, 0, 1);

  return { x, y, size, alpha, tailX, tailY };
}

function makeOverflowStart(index, viewport, biasX = 0.5, biasY = 0.5) {
  const { width, height } = viewport;
  const edgeRoll = seededUnit(index, 101);
  let startX;
  let startY;
  if (edgeRoll < 0.7) {
    // Spawn around/beyond the viewport perimeter so stardust visibly pours inward & forward.
    const angle = seededUnit(index, 102) * Math.PI * 2;
    const radScale = 0.58 + seededUnit(index, 103) * 0.65;
    startX = width * biasX + Math.cos(angle) * width * radScale;
    startY = height * biasY + Math.sin(angle) * height * radScale;
  } else {
    startX = (seededUnit(index, 104) * 1.3 - 0.15) * width;
    startY = (seededUnit(index, 105) * 1.3 - 0.15) * height;
  }
  return { startX, startY };
}

function makeArcOffset(index, dx, dy) {
  const len = Math.max(1, Math.hypot(dx, dy));
  const perpX = -dy / len;
  const perpY = dx / len;
  const swing = (seededUnit(index, 106) - 0.5) * Math.min(260, len * 0.48);
  return {
    arcX: perpX * swing,
    arcY: perpY * swing - (30 + seededUnit(index, 107) * 55),
  };
}

/**
 * Allocate converging + overflowing ambient particles targeting text pixels, pill button,
 * and corner festive SVG bounding boxes.
 * @param {{
 *   viewport: { width: number, height: number },
 *   textPoints?: Array<{ x: number, y: number, color: string }>,
 *   buttonRect?: { left: number, top: number, width: number, height: number } | null,
 *   decorRects?: Array<{ role: string, left: number, top: number, width: number, height: number }>
 * }} layout
 */
export function sampleTargetLayout({
  viewport,
  textPoints = [],
  buttonRect = null,
  decorRects = [],
}) {
  const width = Math.max(1, viewport?.width ?? 1280);
  const height = Math.max(1, viewport?.height ?? 720);
  const particles = [];
  let idx = 0;

  // 1. Text targets (downsampled deterministically if needed).
  const textTargetCount = Math.min(TEXT_TARGET_BUDGET, textPoints.length);
  for (let i = 0; i < textTargetCount; i++) {
    const sampleIdx = Math.floor((i / textTargetCount) * textPoints.length);
    const pt = textPoints[sampleIdx];
    const { startX, startY } = makeOverflowStart(idx, { width, height });
    const { arcX, arcY } = makeArcOffset(idx, pt.x - startX, pt.y - startY);
    particles.push({
      kind: "text",
      startX,
      startY,
      targetX: pt.x,
      targetY: pt.y,
      startSize: 2.4 + seededUnit(idx, 111) * 2.4,
      targetSize: 1.4 + seededUnit(idx, 112) * 0.9,
      delay: seededUnit(idx, 113) * 0.24,
      arcX,
      arcY,
      color: pt.color ?? "#fff8ec",
    });
    idx++;
  }

  // 2. Pill button targets tracing border & shimmer core.
  if (buttonRect && buttonRect.width > 0 && buttonRect.height > 0) {
    const cx = buttonRect.left + buttonRect.width * 0.5;
    const cy = buttonRect.top + buttonRect.height * 0.5;
    const rx = buttonRect.width * 0.5;
    const ry = buttonRect.height * 0.5;
    for (let i = 0; i < BUTTON_TARGET_COUNT; i++) {
      const onRim = i < BUTTON_TARGET_COUNT * 0.68;
      let targetX;
      let targetY;
      if (onRim) {
        const theta = (i / (BUTTON_TARGET_COUNT * 0.68)) * Math.PI * 2;
        const r = ry;
        const straight = Math.max(0, rx - r);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        targetX = cx + Math.sign(c) * Math.min(rx, Math.abs(c) * rx) * 0.96;
        targetY =
          cy + s * ry * (Math.abs(targetX - cx) > straight ? 0.96 : 1.0);
      } else {
        targetX = buttonRect.left + seededUnit(idx, 121) * buttonRect.width;
        targetY = buttonRect.top + seededUnit(idx, 122) * buttonRect.height;
      }
      const { startX, startY } = makeOverflowStart(idx, { width, height });
      const { arcX, arcY } = makeArcOffset(
        idx,
        targetX - startX,
        targetY - startY,
      );
      particles.push({
        kind: "button",
        startX,
        startY,
        targetX,
        targetY,
        startSize: 2.4 + seededUnit(idx, 123) * 2.0,
        targetSize: 1.6 + seededUnit(idx, 124) * 0.8,
        delay: 0.08 + seededUnit(idx, 125) * 0.28,
        arcX,
        arcY,
        color: onRim ? "#d5bc86" : "#7ee0ab",
      });
      idx++;
    }
  }

  // 3. Corner SVG decoration targets.
  const activeDecors = decorRects.filter(
    (d) => d && d.width > 0 && d.height > 0,
  );
  if (activeDecors.length > 0) {
    const perCorner = Math.floor(DECOR_TARGET_COUNT / activeDecors.length);
    for (const decor of activeDecors) {
      for (let i = 0; i < perCorner; i++) {
        const targetX =
          decor.left + (0.15 + seededUnit(idx, 131) * 0.7) * decor.width;
        const targetY =
          decor.top + (0.15 + seededUnit(idx, 132) * 0.7) * decor.height;
        const { startX, startY } = makeOverflowStart(idx, { width, height });
        const { arcX, arcY } = makeArcOffset(
          idx,
          targetX - startX,
          targetY - startY,
        );
        const color =
          DECOR_PALETTE[
            Math.floor(seededUnit(idx, 133) * DECOR_PALETTE.length)
          ];
        particles.push({
          kind: "decor",
          startX,
          startY,
          targetX,
          targetY,
          startSize: 2.6 + seededUnit(idx, 134) * 2.4,
          targetSize: 1.7 + seededUnit(idx, 135) * 1.0,
          delay: seededUnit(idx, 136) * 0.22,
          arcX,
          arcY,
          color,
        });
        idx++;
      }
    }
  }

  // 4. Overflowing ambient stardust sweeping forward across edges.
  for (let i = 0; i < AMBIENT_DUST_COUNT; i++) {
    const startX = (seededUnit(idx, 141) * 1.36 - 0.18) * width;
    const startY = (seededUnit(idx, 142) * 1.36 - 0.18) * height;
    const angle = Math.atan2(startY - height * 0.5, startX - width * 0.5);
    const travel =
      Math.max(width, height) * (0.28 + seededUnit(idx, 143) * 0.32);
    const color =
      AMBIENT_PALETTE[
        Math.floor(seededUnit(idx, 144) * AMBIENT_PALETTE.length)
      ];
    particles.push({
      kind: "ambient",
      startX,
      startY,
      targetX: startX + Math.cos(angle) * travel,
      targetY: startY + Math.sin(angle) * travel,
      startSize: 2.2 + seededUnit(idx, 145) * 3.0,
      targetSize: 1.2,
      delay: 0,
      arcX: 0,
      arcY: 0,
      color,
    });
    idx++;
  }

  return particles;
}

function wrapLinesForCanvas(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? "").split(/\r?\n/u)) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    let current = "";
    for (const word of trimmed.split(/\s+/u)) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function collectDomTextSamples(overlay, viewport) {
  const doc = overlay.ownerDocument;
  const view = doc.defaultView;
  if (!view?.getComputedStyle) return [];

  const targets = [
    { selector: ".christmas-finale__eyebrow", color: "#d5bc86", step: 2 },
    { selector: ".christmas-finale__title", color: "#fff8ec", step: 3 },
    { selector: ".christmas-finale__body", color: "#fff8ec", step: 2 },
  ];

  const scratch = doc.createElement("canvas");
  const ctx = scratch.getContext?.("2d");
  if (!ctx) return [];

  const points = [];
  const scale = 0.5;
  scratch.width = Math.max(1, Math.ceil(viewport.width * scale));
  scratch.height = Math.max(1, Math.ceil(viewport.height * scale));
  ctx.save();
  ctx.scale(scale, scale);

  for (const { selector, color } of targets) {
    const el = overlay.querySelector?.(selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) continue;
    const style = view.getComputedStyle(el);
    const fontSize = parseFloat(style.fontSize) || 16;
    const fontWeight = style.fontWeight || "600";
    const fontFamily = style.fontFamily || "Georgia, serif";
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.25;
    const rawText = String(el.textContent ?? "").trim();
    const displayText =
      style.textTransform === "uppercase" ? rawText.toUpperCase() : rawText;
    if (!displayText) continue;

    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    if ("letterSpacing" in ctx) {
      ctx.letterSpacing = style.letterSpacing || "0px";
    }

    const lines = wrapLinesForCanvas(ctx, displayText, rect.width + 6);
    const totalH = lines.length * lineHeight;
    const startY = rect.top + (rect.height - totalH) * 0.5 + lineHeight * 0.5;
    const cx = rect.left + rect.width * 0.5;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cx, startY + i * lineHeight);
    }
  }
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, scratch.width, scratch.height).data;
  const hitRows = [];
  for (let y = 0; y < scratch.height; y += 2) {
    for (let x = 0; x < scratch.width; x += 2) {
      const a = imgData[(y * scratch.width + x) * 4 + 3];
      if (a > 75) {
        const screenX = x / scale;
        const screenY = y / scale;
        hitRows.push({
          x: screenX,
          y: screenY,
          color: "#fff8ec",
        });
      }
    }
  }

  // Tint points near eyebrow gold, rest cream.
  const eyebrowRect = overlay
    .querySelector?.(".christmas-finale__eyebrow")
    ?.getBoundingClientRect?.();
  for (const pt of hitRows) {
    if (
      eyebrowRect &&
      pt.y >= eyebrowRect.top - 4 &&
      pt.y <= eyebrowRect.bottom + 4
    ) {
      pt.color = "#d5bc86";
    }
    points.push(pt);
  }
  return points;
}

/**
 * Pre-render one 32x32 radial-glow sprite canvas per color so every frame uses fast drawImage
 * blits with soft luminous haloes instead of hard arc fills.
 */
function createGlowSprite(doc, color) {
  const sprite = doc.createElement("canvas");
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const sctx = sprite.getContext?.("2d");
  if (!sctx) return null;
  const half = SPRITE_SIZE * 0.5;
  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.28, color);
  grad.addColorStop(0.65, color);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite;
}

/**
 * Create the 2D canvas overlay particle morph that swirls overflowing stardust
 * onto the Finale UI elements and hands off cleanly to the real DOM.
 * @param {{ overlay: Element, reducedMotion?: boolean }} options
 */
export function createStardustMorph({ overlay, reducedMotion = false }) {
  const doc = overlay.ownerDocument;
  const view = doc.defaultView;
  const canvas = doc.createElement("canvas");
  canvas.className = "christmas-finale__morph";
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  overlay.append(canvas);

  const spriteCache = new Map();
  let rafId;
  let playing = false;
  let disposed = false;

  function getSprite(color) {
    if (!spriteCache.has(color)) {
      spriteCache.set(color, createGlowSprite(doc, color));
    }
    return spriteCache.get(color);
  }

  function stop() {
    playing = false;
    if (rafId !== undefined && view?.cancelAnimationFrame) {
      view.cancelAnimationFrame(rafId);
      rafId = undefined;
    }
    const ctx = canvas.getContext?.("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.hidden = true;
  }

  function play({ onProgress, onComplete } = {}) {
    if (disposed) return;
    stop();

    const canAnimate =
      !reducedMotion &&
      typeof overlay.getBoundingClientRect === "function" &&
      typeof view?.requestAnimationFrame === "function" &&
      typeof canvas.getContext === "function";

    if (!canAnimate) {
      onProgress?.(1);
      onComplete?.();
      return;
    }

    const ctx = canvas.getContext("2d");
    const width = Math.max(1, view.innerWidth || 1280);
    const height = Math.max(1, view.innerHeight || 720);
    const dpr = Math.min(view.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.hidden = false;

    const textPoints = collectDomTextSamples(overlay, { width, height });
    const btnRect = overlay
      .querySelector?.(".christmas-finale__close")
      ?.getBoundingClientRect?.();
    const decorRects = ["tl", "tr", "bl", "br"]
      .map((role) => {
        const rect = overlay
          .querySelector?.(`.christmas-decor__piece--${role}`)
          ?.getBoundingClientRect?.();
        return rect
          ? {
              role,
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }
          : null;
      })
      .filter(Boolean);

    const particles = sampleTargetLayout({
      viewport: { width, height },
      textPoints,
      buttonRect: btnRect
        ? {
            left: btnRect.left,
            top: btnRect.top,
            width: btnRect.width,
            height: btnRect.height,
          }
        : null,
      decorRects,
    });

    playing = true;
    let lastMs = view.performance?.now?.() ?? Date.now();
    let elapsedSec = 0;

    function frame(now) {
      if (!playing || disposed) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastMs) / 1000));
      lastMs = now;
      elapsedSec += dt;
      const progress = clamp(elapsedSec / MORPH_DURATION, 0, 1);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      for (const particle of particles) {
        const st = getMorphParticleState(progress, particle);
        if (st.alpha <= 0.01) continue;

        const dx = st.x - st.tailX;
        const dy = st.y - st.tailY;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const capped = Math.min(dist, MAX_TRAIL_LENGTH_PX);
          const scale = capped / dist;
          ctx.globalAlpha = st.alpha * 0.28;
          ctx.strokeStyle = particle.color;
          ctx.lineWidth = Math.max(0.8, st.size * 0.65);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(st.x - dx * scale, st.y - dy * scale);
          ctx.lineTo(st.x, st.y);
          ctx.stroke();
        }

        const sprite = getSprite(particle.color);
        const radius = st.size * 2.2;
        ctx.globalAlpha = st.alpha;
        if (sprite) {
          ctx.drawImage(
            sprite,
            st.x - radius,
            st.y - radius,
            radius * 2,
            radius * 2,
          );
        } else {
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      onProgress?.(progress);
      if (progress >= 1) {
        stop();
        onComplete?.();
        return;
      }
      rafId = view.requestAnimationFrame(frame);
    }

    onProgress?.(0);
    rafId = view.requestAnimationFrame(frame);
  }

  function dispose() {
    if (disposed) return;
    stop();
    disposed = true;
    spriteCache.clear();
    canvas.remove();
  }

  return { play, stop, dispose };
}
