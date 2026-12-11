import {
  Camera,
  CanvasTexture,
  LinearFilter,
  Mesh,
  NoBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";
import vertexShader from "./shaders/snow-text.vert.glsl?raw";
import fragmentShader from "./shaders/snow-text.frag.glsl?raw";

const fontFamily = '"Christmas Spectral"';
const padding = 4;
const revealSeconds = 0.48;

function wrapLines(ctx, text, width) {
  const lines = [];
  let current = "";
  for (const word of text.trim().split(/\s+/u)) {
    const candidate = current ? current + " " + word : word;
    if (ctx.measureText(candidate).width <= width) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (ctx.measureText(word).width > width) {
      current = "";
      // Keep combining marks on their base letter even in an unbroken title.
      const segments = new Intl.Segmenter("en", { granularity: "grapheme" });
      for (const { segment } of segments.segment(word)) {
        if (current && ctx.measureText(current + segment).width > width) {
          lines.push(current);
          current = "";
        }
        current += segment;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function createMask(document, text, width, size, dpr, maxTextureSize) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = `600 ${size}px ${fontFamily}`;
  ctx.font = font;
  const lines = wrapLines(ctx, text, width - 2 * padding);
  const metrics = lines.map((line) => ctx.measureText(line));
  let ascent = Math.ceil(size * 0.88);
  let descent = Math.ceil(size * 0.23);
  for (const line of metrics) {
    ascent = Math.max(ascent, Math.ceil(line.actualBoundingBoxAscent));
    descent = Math.max(descent, Math.ceil(line.actualBoundingBoxDescent));
  }
  const lineHeight = Math.max(Math.ceil(size * 1.23), ascent + descent + 2);
  const height =
    2 * padding + ascent + descent + (lines.length - 1) * lineHeight;
  if (Math.max(width, height) * dpr > maxTextureSize) return null;
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.font = font;
  ctx.fillStyle = "white";
  lines.forEach((line, index) =>
    ctx.fillText(line, padding, padding + ascent + index * lineHeight),
  );
  return { canvas, height };
}

export function createSnowText({ container, fallbackHeading, reducedMotion }) {
  const document = container.ownerDocument;
  const view = document.defaultView;
  const motionPreference = view.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  container.append(canvas);
  const observer = new ResizeObserver(resize);
  const scene = new Scene();
  const camera = new Camera();
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uGlyphs: { value: null },
      uPixel: { value: new Vector2() },
      uReveal: { value: 1 },
    },
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const geometry = new PlaneGeometry(2, 2);
  scene.add(new Mesh(geometry, material));

  let renderer,
    texture,
    frame,
    currentText = "",
    dimensions,
    startedAt;
  let fontReady = false,
    failed = false,
    disposed = false;
  let revealComplete = false;
  let revision = 0;

  function resetLayer() {
    view.cancelAnimationFrame(frame);
    texture?.dispose();
    texture = null;
    material.uniforms.uGlyphs.value = null;
    dimensions = undefined;
    canvas.hidden = true;
    container.classList.remove("snow-text--ready");
  }

  function fail() {
    failed = true;
    observer.disconnect();
    resetLayer();
  }

  function getRenderer() {
    if (!renderer) {
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        premultipliedAlpha: false,
      });
      renderer.debug.onShaderError = () => {
        throw new Error("Title shader did not link");
      };
    }
    return renderer;
  }

  function update(elapsedSeconds) {
    if (!texture || disposed || failed) return false;
    const reduceMotion = reducedMotion ?? motionPreference.matches;
    const progress =
      revealComplete || reduceMotion
        ? 1
        : Math.min(1, Math.max(0, elapsedSeconds / revealSeconds));
    revealComplete = progress === 1;
    material.uniforms.uReveal.value = 0.45 + 0.55 * (1 - (1 - progress) ** 2);
    try {
      renderer.render(scene, camera);
    } catch {
      fail();
      return false;
    }
    return !revealComplete;
  }

  function renderFrame(now) {
    if (update((now - startedAt) / 1000))
      frame = view.requestAnimationFrame(renderFrame);
  }

  function resize() {
    if (!fontReady || !currentText || failed || disposed) return;
    const width = Math.floor(container.clientWidth);
    if (width <= 2 * padding) return;
    const size = parseFloat(view.getComputedStyle(fallbackHeading).fontSize);
    const dpr = Math.min(view.devicePixelRatio || 1, 2);
    const key = [width, size, dpr].join("/");
    if (key === dimensions) return;
    try {
      const gl = getRenderer();
      const mask = createMask(
        document,
        currentText,
        width,
        size,
        dpr,
        gl.capabilities.maxTextureSize,
      );
      if (!mask) {
        resetLayer();
        return;
      }
      view.cancelAnimationFrame(frame);
      texture?.dispose();
      texture = new CanvasTexture(mask.canvas);
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      material.uniforms.uGlyphs.value = texture;
      material.uniforms.uPixel.value.set(1 / width, 1 / mask.height);
      gl.setDrawingBufferSize(width, mask.height, dpr);
      canvas.style.height = mask.height + "px";
      dimensions = key;
      const now = view.performance.now();
      startedAt ??= now;
      renderFrame(now);
      if (failed) return;
      canvas.hidden = false;
      container.classList.add("snow-text--ready");
    } catch {
      fail();
    }
  }

  async function setText(text) {
    if (disposed || (currentText === text && text)) return;
    currentText = text;
    fallbackHeading.textContent = text;
    const request = ++revision;
    resetLayer();
    observer.disconnect();
    startedAt = undefined;
    revealComplete = false;
    fontReady = false;
    if (!text || failed) return;
    try {
      const loaded = await document.fonts.load(`600 32px ${fontFamily}`, text);
      if (disposed || revision !== request || !loaded.length) return;
      fontReady = true;
      observer.observe(container);
      resize();
    } catch {
      // The accessible HTML heading is already visible while the font loads.
    }
  }

  canvas.addEventListener("webglcontextlost", fail);

  function dispose() {
    disposed = true;
    observer.disconnect();
    resetLayer();
    canvas.removeEventListener("webglcontextlost", fail);
    material.dispose();
    geometry.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    canvas.remove();
  }

  return { setText, resize, update, dispose };
}
