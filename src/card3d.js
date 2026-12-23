import { assetUrl } from "./asset-url.js";
import * as THREE from "three";

const PANEL_WIDTH = 1.0;
const PANEL_HEIGHT = 1.375;
const PANEL_THICKNESS = 0.016;
const CARD_DISTANCE = 2.6;
const OPEN_DURATION = 0.65;
const CLOSE_DURATION = 0.95;
const SHRINK_DURATION = 0.42;
const TEX_WIDTH = 1024;
const TEX_HEIGHT = 1408;
const FONT_FAMILY = '"Christmas Spectral", Georgia, serif';

const COLOR_SKY = "#151a2d";
const COLOR_CREAM = "#f3e8d3";
const COLOR_GOLD = "#ac9166";
const COLOR_TITLE = "#714b3c";
const COLOR_BODY = "#50402f";

function drawPaper(ctx, w, h) {
  ctx.fillStyle = COLOR_CREAM;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createRadialGradient(
    w / 2,
    h / 2,
    w * 0.2,
    w / 2,
    h / 2,
    h * 0.7,
  );
  shade.addColorStop(0, "rgba(153, 114, 57, 0)");
  shade.addColorStop(1, "rgba(153, 114, 57, 0.08)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(81, 59, 34, 0.055)";
  for (let i = 0; i < 1800; i++) {
    ctx.fillRect((i * 173.31) % w, (i * 97.73) % h, 1.3, 1.3);
  }
}

function drawClassicFrame(ctx, w, h, double = false) {
  ctx.save();
  ctx.strokeStyle = "rgba(162, 133, 91, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(65, 65, w - 130, h - 130);
  if (double) ctx.strokeRect(72, 72, w - 144, h - 144);
  ctx.restore();
}

/**
 * Computes the cover fold angle and card scale for a normalized animation progress [0, 1].
 * Pure function safe to call in Node without DOM or WebGL.
 * @param {number} progress
 * @returns {{ coverRotationY: number, cardScale: number }}
 */
export function getCardFoldAngles(progress) {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const eased = 1 - Math.pow(1 - t, 3);
  const coverRotationY = eased === 0 ? 0 : -Math.PI * 0.85 * eased;
  const cardScale = 0.78 + 0.22 * eased;
  return { coverRotationY, cardScale };
}

function wrapTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text ?? "").split(/\r?\n/u);
  const lines = [];
  const segmenter =
    typeof Intl !== "undefined" && Intl.Segmenter
      ? new Intl.Segmenter("en", { granularity: "grapheme" })
      : null;

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of trimmed.split(/\s+/u)) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = word;
      if (ctx.measureText(word).width > maxWidth) {
        current = "";
        const units = segmenter
          ? Array.from(segmenter.segment(word), (s) => s.segment)
          : Array.from(word);
        for (const unit of units) {
          if (current && ctx.measureText(current + unit).width > maxWidth) {
            lines.push(current);
            current = "";
          }
          current += unit;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawGoldStar(ctx, cx, cy, outerR, innerR, points = 8) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = COLOR_GOLD;
  ctx.fill();
  ctx.restore();
}

function drawGoldFrame(ctx, w, h, margin = 44) {
  ctx.save();
  ctx.strokeStyle = COLOR_GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);
  ctx.lineWidth = 1.5;
  const inner = margin + 12;
  ctx.strokeRect(inner, inner, w - inner * 2, h - inner * 2);

  // Corner diamond accents
  const corners = [
    [inner, inner],
    [w - inner, inner],
    [inner, h - inner],
    [w - inner, h - inner],
  ];
  ctx.fillStyle = COLOR_GOLD;
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCoverFront(canvas) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  drawPaper(ctx, w, h);
  drawClassicFrame(ctx, w, h, true);
  drawGoldStar(ctx, w * 0.5, h * 0.42, 64, 16, 4);

  ctx.save();
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `600 44px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CHRISTMAS", w * 0.5, h * 0.64);
  ctx.restore();
}

function drawCoverInside(canvas, card, image) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  drawPaper(ctx, w, h);

  // Subtle fold shadow on the right edge (the spine side when open)
  const spineGrad = ctx.createLinearGradient(w - 56, 0, w, 0);
  spineGrad.addColorStop(0, "rgba(40, 32, 25, 0)");
  spineGrad.addColorStop(1, "rgba(40, 32, 25, 0.14)");
  ctx.fillStyle = spineGrad;
  ctx.fillRect(w - 56, 0, 56, h);

  drawClassicFrame(ctx, w, h, true);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = COLOR_TITLE;
  ctx.font = `600 24px ${FONT_FAMILY}`;
  ctx.fillText("A LITTLE CHRISTMAS", w * 0.5, 165);
  const index = Math.max(0, Math.min(4, card?.illustration ?? 0));
  if (image?.complete && image.naturalWidth) {
    const tile = image.naturalWidth / 3;
    ctx.filter = "sepia(0.16) saturate(0.78)";
    ctx.drawImage(
      image,
      (index % 3) * tile,
      Math.floor(index / 3) * tile,
      tile,
      tile,
      w * 0.08,
      h * 0.22,
      w * 0.84,
      w * 0.84,
    );
    ctx.filter = "none";
  } else {
    drawGoldStar(ctx, w * 0.5, h * 0.5, 42, 12, 4);
  }
  ctx.font = `600 37px ${FONT_FAMILY}`;
  ctx.fillStyle = "#7d6347";
  ctx.fillText(card?.tag ?? "", w * 0.5, h * 0.82);
  ctx.font = `600 24px ${FONT_FAMILY}`;
  if (card)
    ctx.fillText(
      `${String(index + 1).padStart(2, "0")} / 05`,
      w * 0.5,
      h - 115,
    );
  ctx.restore();
}

function drawInsidePage(canvas, card, compact = false) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  drawPaper(ctx, w, h);

  // Subtle fold shadow along the left spine
  const spineGrad = ctx.createLinearGradient(0, 0, 64, 0);
  spineGrad.addColorStop(0, "rgba(40, 32, 25, 0.16)");
  spineGrad.addColorStop(1, "rgba(40, 32, 25, 0)");
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 64, h);

  drawClassicFrame(ctx, w, h);

  const padX = 112;
  const contentWidth = w - padX * 2;
  const topY = compact ? 260 : 390;
  const bottomY = h - 240;
  const maxHeight = bottomY - topY;

  const titleText = String(card?.title ?? "").trim();
  const bodyText = String(card?.body ?? "").trim();

  // Auto-fit title & body sizes so long messages fit cleanly
  let titleSize = compact ? 100 : 88;
  let bodySize = compact ? 76 : 48;
  let layout = null;

  for (let step = 0; step < 10; step += 1) {
    ctx.font = `600 ${titleSize}px ${FONT_FAMILY}`;
    const titleLines = titleText
      ? wrapTextLines(ctx, titleText, contentWidth)
      : [];
    const titleLineHeight = Math.round(titleSize * 1.28);

    ctx.font = `600 ${bodySize}px ${FONT_FAMILY}`;
    const bodyLines = bodyText
      ? wrapTextLines(ctx, bodyText, contentWidth)
      : [];
    const bodyLineHeight = Math.round(bodySize * 1.48);

    const dividerGap = titleLines.length && bodyLines.length ? 100 : 0;
    const totalHeight =
      titleLines.length * titleLineHeight +
      dividerGap +
      bodyLines.length * bodyLineHeight;

    layout = {
      titleSize,
      bodySize,
      titleLines,
      titleLineHeight,
      bodyLines,
      bodyLineHeight,
      dividerGap,
      totalHeight,
    };
    if (totalHeight <= maxHeight) break;
    titleSize = Math.max(30, Math.round(titleSize * 0.88));
    bodySize = Math.max(22, Math.round(bodySize * 0.88));
  }

  let cursorY = topY + Math.max(0, (maxHeight - layout.totalHeight) * 0.35);
  ctx.save();
  ctx.fillStyle = COLOR_TITLE;
  ctx.textAlign = "center";
  ctx.font = `600 ${compact ? 34 : 25}px ${FONT_FAMILY}`;
  ctx.fillText(
    card?.language === "vi" ? "MỘT LỜI NHẮC NHỎ" : "A LITTLE REMINDER",
    w * 0.5,
    cursorY - 105,
  );
  ctx.restore();

  if (layout.titleLines.length) {
    ctx.save();
    ctx.fillStyle = COLOR_TITLE;
    ctx.font = `600 ${layout.titleSize}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const line of layout.titleLines) {
      ctx.fillText(line, w * 0.5, cursorY);
      cursorY += layout.titleLineHeight;
    }
    ctx.restore();
  }

  if (layout.dividerGap > 0) {
    const ruleY = cursorY + layout.dividerGap * 0.45;
    ctx.save();
    ctx.strokeStyle = COLOR_GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.41, ruleY);
    ctx.lineTo(w * 0.48, ruleY);
    ctx.moveTo(w * 0.52, ruleY);
    ctx.lineTo(w * 0.59, ruleY);
    ctx.stroke();
    drawGoldStar(ctx, w * 0.5, ruleY, 7, 4, 4);
    ctx.restore();
    cursorY += layout.dividerGap;
  }

  if (layout.bodyLines.length) {
    ctx.save();
    ctx.fillStyle = COLOR_BODY;
    ctx.font = `600 ${layout.bodySize}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const line of layout.bodyLines) {
      if (line) {
        ctx.fillText(line, w * 0.5, cursorY);
      }
      cursorY += layout.bodyLineHeight;
    }
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#8a7357";
  ctx.font = `600 ${compact ? 38 : 30}px ${FONT_FAMILY}`;
  const noteLines = wrapTextLines(ctx, card?.note ?? "", contentWidth);
  const noteY = Math.min(cursorY + 80, h - 200 - noteLines.length * 44);
  noteLines.forEach((line, index) =>
    ctx.fillText(line, w / 2, noteY + index * 44),
  );
  ctx.font = `600 24px ${FONT_FAMILY}`;
  if (card?.language === "vi")
    ctx.fillText("12/2026", w / 2, h - 120);
  ctx.restore();
}

function createCanvasTexture(doc, width, height) {
  const canvas = doc.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

export function createCard3D({
  world,
  root,
  reducedMotion = false,
  onClose,
  onCloseStart,
}) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const listeners = new AbortController();
  const { signal } = listeners;
  const ANIM_KEY = Symbol("card3d");

  const closeButton = doc.createElement("button");
  closeButton.type = "button";
  closeButton.className = "christmas-card3d__close";
  closeButton.lang = "en";
  closeButton.textContent = "Close";
  closeButton.hidden = true;

  const srCard = doc.createElement("div");
  srCard.className = "sr-only";
  srCard.lang = "en";
  srCard.setAttribute?.("role", "status");
  srCard.hidden = true;
  const srTitle = doc.createElement("h2");
  const srBody = doc.createElement("p");
  srCard.append(srTitle, srBody);
  root.append(closeButton, srCard);

  // Build 3D card hierarchy
  const cardGroup = new THREE.Group();
  cardGroup.visible = false;
  world.scene.add(cardGroup);

  const spreadGroup = new THREE.Group();
  cardGroup.add(spreadGroup);

  const pageCanvasTex = createCanvasTexture(doc, TEX_WIDTH, TEX_HEIGHT);
  const coverFrontCanvasTex = createCanvasTexture(doc, TEX_WIDTH, TEX_HEIGHT);
  const coverInsideCanvasTex = createCanvasTexture(doc, TEX_WIDTH, TEX_HEIGHT);

  drawCoverFront(coverFrontCanvasTex.canvas);
  coverFrontCanvasTex.texture.needsUpdate = true;
  drawCoverInside(coverInsideCanvasTex.canvas);
  coverInsideCanvasTex.texture.needsUpdate = true;

  const goldEdgeMat = new THREE.MeshBasicMaterial({
    color: COLOR_GOLD,
    toneMapped: false,
  });
  const creamEdgeMat = new THREE.MeshBasicMaterial({
    color: COLOR_CREAM,
    toneMapped: false,
  });
  const skyEdgeMat = new THREE.MeshBasicMaterial({
    color: COLOR_SKY,
    toneMapped: false,
  });
  const pageFaceMat = new THREE.MeshBasicMaterial({
    map: pageCanvasTex.texture,
    toneMapped: false,
  });
  const coverFrontMat = new THREE.MeshBasicMaterial({
    map: coverFrontCanvasTex.texture,
    toneMapped: false,
  });
  const coverInsideMat = new THREE.MeshBasicMaterial({
    map: coverInsideCanvasTex.texture,
    toneMapped: false,
  });

  const panelGeometry = new THREE.BoxGeometry(
    PANEL_WIDTH,
    PANEL_HEIGHT,
    PANEL_THICKNESS,
  );

  // Inside-right page: spine at x = 0, front face at z = 0
  const pageMesh = new THREE.Mesh(panelGeometry, [
    goldEdgeMat, // +X
    creamEdgeMat, // -X
    goldEdgeMat, // +Y
    goldEdgeMat, // -Y
    pageFaceMat, // +Z (inside right face)
    creamEdgeMat, // -Z (back)
  ]);
  pageMesh.position.set(PANEL_WIDTH / 2, 0, -PANEL_THICKNESS / 2);
  spreadGroup.add(pageMesh);

  // Front cover hinged on the left spine at x = 0, slightly in front of z = 0
  const coverPivot = new THREE.Group();
  coverPivot.position.set(0, 0, 0.002);
  spreadGroup.add(coverPivot);

  const coverMesh = new THREE.Mesh(panelGeometry, [
    goldEdgeMat, // +X
    skyEdgeMat, // -X (spine)
    goldEdgeMat, // +Y
    goldEdgeMat, // -Y
    coverFrontMat, // +Z (outside front cover)
    coverInsideMat, // -Z (inside left lining)
  ]);
  coverMesh.position.set(PANEL_WIDTH / 2, 0, PANEL_THICKNESS / 2);
  coverPivot.add(coverMesh);

  let mode = "hidden"; // "hidden" | "opening" | "open" | "closing"
  let progress = 0;
  let closeElapsed = 0;
  let closeStartProgress = 0;
  let exitScale = 1;
  let currentCard = null;
  let disposed = false;
  const illustration =
    typeof view?.Image === "function" ? new view.Image() : null;
  if (illustration) {
    illustration.onload = () => {
      if (disposed || !currentCard || mode === "hidden") return;
      redrawTextures(currentCard);
      world.invalidate();
    };
    illustration.src = assetUrl("illustrations/pencil-cards.webp");
  }

  const forward = new THREE.Vector3();

  function updatePose() {
    const camera = world.camera;
    camera.updateMatrixWorld();
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    cardGroup.position
      .copy(camera.position)
      .addScaledVector(forward, CARD_DISTANCE);
    cardGroup.quaternion.copy(camera.quaternion);

    const { coverRotationY, cardScale } = getCardFoldAngles(progress);
    coverPivot.rotation.y = coverRotationY;

    // Keep the visible spread horizontally centered at every fold angle
    spreadGroup.position.x =
      -((1 + Math.min(0, Math.cos(coverRotationY))) * 0.5) * PANEL_WIDTH;

    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const visibleHeight = 2 * CARD_DISTANCE * Math.tan(vFov / 2);
    const visibleWidth = visibleHeight * camera.aspect;
    const fitScale = Math.min(
      (visibleWidth * 0.88) / (1.92 * PANEL_WIDTH),
      (visibleHeight * 0.78) / PANEL_HEIGHT,
    );
    cardGroup.scale.setScalar(fitScale * cardScale * exitScale);
  }

  function redrawTextures(card) {
    drawInsidePage(pageCanvasTex.canvas, card, world.camera.aspect < 0.8);
    pageCanvasTex.texture.needsUpdate = true;
    drawCoverFront(coverFrontCanvasTex.canvas);
    coverFrontCanvasTex.texture.needsUpdate = true;
    drawCoverInside(coverInsideCanvasTex.canvas, card, illustration);
    coverInsideCanvasTex.texture.needsUpdate = true;
  }

  function finishClose() {
    mode = "hidden";
    progress = 0;
    cardGroup.visible = false;
    closeButton.hidden = true;
    srCard.hidden = true;
    world.setAnimationActive(ANIM_KEY, false);
    world.invalidate();
    doc.querySelector("#world")?.focus?.({ preventScroll: true });
    onClose?.();
  }

  const unsubscribeFrame = world.onFrame((deltaSeconds) => {
    if (disposed || mode === "hidden") return;
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.5);

    if (mode === "opening") {
      progress = Math.min(1, progress + dt / OPEN_DURATION);
      updatePose();
      if (progress >= 1) {
        mode = "open";
        world.setAnimationActive(ANIM_KEY, false);
      }
      return;
    }

    if (mode === "closing") {
      closeElapsed += dt;
      const foldDuration = CLOSE_DURATION * closeStartProgress;
      const fold =
        foldDuration > 0
          ? THREE.MathUtils.smoothstep(closeElapsed / foldDuration, 0, 1)
          : 1;
      progress = closeStartProgress * (1 - fold);
      exitScale =
        1 -
        THREE.MathUtils.smoothstep(
          (closeElapsed - foldDuration) / SHRINK_DURATION,
          0,
          1,
        );
      updatePose();
      if (closeElapsed >= foldDuration + SHRINK_DURATION) {
        finishClose();
      }
      return;
    }

    // "open": keep aligned if camera/aspect changes
    updatePose();
  });

  function show(card) {
    if (disposed) return;
    exitScale = 1;
    currentCard = card;
    srCard.lang = card?.language ?? "en";
    srTitle.textContent = card?.title ?? "";
    srBody.textContent = card?.body ?? "";
    srCard.hidden = false;
    redrawTextures(card);
    if (doc.fonts?.ready) {
      doc.fonts.ready.then(() => {
        if (disposed || mode === "hidden" || currentCard !== card) return;
        redrawTextures(card);
        world.invalidate();
      });
    }

    cardGroup.visible = true;
    closeButton.hidden = false;
    closeButton.focus({ preventScroll: true });

    if (reducedMotion) {
      mode = "open";
      progress = 1;
      updatePose();
      world.setAnimationActive(ANIM_KEY, false);
      world.invalidate();
      return;
    }

    mode = "opening";
    progress = 0;
    updatePose();
    world.setAnimationActive(ANIM_KEY, true);
  }

  function close() {
    if (disposed || mode === "hidden" || mode === "closing") return;
    onCloseStart?.();
    closeButton.hidden = true;

    if (reducedMotion) {
      finishClose();
      return;
    }

    mode = "closing";
    closeElapsed = 0;
    closeStartProgress = progress;
    world.setAnimationActive(ANIM_KEY, true);
  }

  closeButton.addEventListener("click", () => close(), { signal });

  view?.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && (mode === "open" || mode === "opening")) {
        event.preventDefault();
        close();
      }
    },
    { signal },
  );

  view?.addEventListener(
    "resize",
    () => {
      if (!disposed && mode !== "hidden") {
        if (currentCard) redrawTextures(currentCard);
        updatePose();
        world.invalidate();
      }
    },
    { signal },
  );

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (illustration) illustration.onload = null;
    mode = "hidden";
    world.setAnimationActive(ANIM_KEY, false);
    unsubscribeFrame();
    listeners.abort();
    closeButton.remove();
    srCard.remove();
    cardGroup.removeFromParent();
    panelGeometry.dispose();
    goldEdgeMat.dispose();
    creamEdgeMat.dispose();
    skyEdgeMat.dispose();
    pageFaceMat.dispose();
    coverFrontMat.dispose();
    coverInsideMat.dispose();
    pageCanvasTex.texture.dispose();
    coverFrontCanvasTex.texture.dispose();
    coverInsideCanvasTex.texture.dispose();
  }

  return { show, close, dispose };
}
