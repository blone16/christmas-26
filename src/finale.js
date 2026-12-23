import * as THREE from "three";

export const FINALE_SECONDS = 4.2;

const VORTEX_COUNT = 1500;
const OVERFLOW_COUNT = 900;
const BOKEH_COUNT = 64;
const CAMERA_AZIMUTH_SWEEP_RAD = 0.42;
const clamp = THREE.MathUtils.clamp;
const smoothstep = THREE.MathUtils.smoothstep;

const VORTEX_PALETTE = [
  new THREE.Color("#fff8ec"),
  new THREE.Color("#ffd98a"),
  new THREE.Color("#ffb35c"),
];

const BOKEH_PALETTE = [
  new THREE.Color("#fff8ec"),
  new THREE.Color("#ffd98a"),
  new THREE.Color("#d5bc86"),
  new THREE.Color("#ffb35c"),
];

/**
 * Deterministic [0, 1) hash so particle geometry builds identically across runs.
 * @param {number} index
 * @param {number} salt
 * @returns {number}
 */
function seededUnit(index, salt) {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Create a monotonic finale timeline over FINALE_SECONDS.
 * @param {{ reducedMotion?: boolean, onComplete?: () => void }} [options]
 */
export function createFinaleTimeline({
  reducedMotion = false,
  onComplete,
} = {}) {
  let started = false;
  let completed = false;
  let elapsed = 0;

  function advance(seconds) {
    elapsed = Math.min(FINALE_SECONDS, elapsed + seconds);
    if (FINALE_SECONDS - elapsed <= 1e-9) {
      elapsed = FINALE_SECONDS;
    }
    if (elapsed >= FINALE_SECONDS && !completed) {
      completed = true;
      onComplete?.();
    }
  }

  return {
    start() {
      if (started) return;
      started = true;
      if (reducedMotion) advance(FINALE_SECONDS);
    },
    update(seconds) {
      if (!started || completed || !Number.isFinite(seconds)) return;
      advance(Math.max(0, seconds));
    },
    get progress() {
      return elapsed / FINALE_SECONDS;
    },
    get finished() {
      return elapsed >= FINALE_SECONDS;
    },
  };
}

/**
 * Compute smooth Beat 1/2/3 phase weights for normalized finale progress [0, 1].
 * @param {number} progress
 * @returns {{ vortexOpacity: number, orbitProgress: number, bokehOpacity: number, swellTriggered: boolean }}
 */
export function getVortexPhaseWeights(progress) {
  if (!Number.isFinite(progress)) {
    return {
      vortexOpacity: 0,
      orbitProgress: 0,
      overflowOpacity: 0,
      bokehOpacity: 0,
      swellTriggered: false,
    };
  }
  const p = clamp(progress, 0, 1);
  return {
    vortexOpacity: smoothstep(p, 0, 0.18),
    orbitProgress: smoothstep(p, 0.15, 0.78),
    overflowOpacity: smoothstep(p, 0.18, 0.72),
    bokehOpacity: smoothstep(p, 0.42, 0.95),
    swellTriggered: p > 0,
  };
}

/**
 * Build gently orbiting golden stardust centered on the island.
 */
function createVortexPoints() {
  const positions = new Float32Array(VORTEX_COUNT * 3);
  const phases = new Float32Array(VORTEX_COUNT);
  const radii = new Float32Array(VORTEX_COUNT);
  const angles = new Float32Array(VORTEX_COUNT);
  const speeds = new Float32Array(VORTEX_COUNT);
  const sizes = new Float32Array(VORTEX_COUNT);
  const colors = new Float32Array(VORTEX_COUNT * 3);
  const color = new THREE.Color();

  for (let i = 0; i < VORTEX_COUNT; i++) {
    const phase = seededUnit(i, 1);
    const radius = 1.6 + Math.pow(seededUnit(i, 2), 0.72) * 9.9;
    const angle = seededUnit(i, 3) * Math.PI * 2;
    const speed = 0.55 + seededUnit(i, 4) * 0.75;
    const size = 0.8 + seededUnit(i, 5) * 1.45;
    const height = 0.4 + phase * 15.5;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = height;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    phases[i] = phase;
    radii[i] = radius;
    angles[i] = angle;
    speeds[i] = speed;
    sizes[i] = size;

    const paletteIndex = Math.floor(seededUnit(i, 6) * VORTEX_PALETTE.length);
    color.copy(VORTEX_PALETTE[paletteIndex]);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
  geometry.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uSpawnExtent: { value: 20 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 },
      uMinDim: { value: 720 },
      uViewportHeight: { value: 720 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aRadius;
      attribute float aAngle;
      attribute float aSpeed;
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uSpawnExtent;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMinDim;
      uniform float uViewportHeight;
      varying vec3 vColor;
      varying float vEdgeFade;

      void main() {
        float cycle = fract(aPhase + uTime * 0.14 * aSpeed);
        vEdgeFade = smoothstep(0.0, 0.14, cycle) * (1.0 - smoothstep(0.82, 1.0, cycle));
        float y = mix(-uSpawnExtent, uSpawnExtent * 1.5, aPhase);
        float angle = aAngle + uTime * (0.3 + aSpeed * 0.08);
        float radius = aRadius / 11.5 * uSpawnExtent;
        vec3 worldPos = vec3(
          cos(angle) * radius,
          y,
          sin(angle) * radius
        );
        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float scale = mix(uViewportHeight, uMinDim, 0.35) * 0.42 * uPixelRatio;
        float pointSize = aSize * scale / max(-mvPosition.z, 1.0);
        gl_PointSize = clamp(pointSize, 2.0 * uPixelRatio, 26.0 * uPixelRatio);
        vColor = aColor;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vEdgeFade;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 3.8);
        float halo = (1.0 - smoothstep(0.0, 1.0, d)) * 0.55;
        float alpha = (core + halo) * vEdgeFade * uOpacity;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = "FinaleStardustVortex";
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => {};
  return { points, geometry, material };
}

/**
 * Build camera-facing stardust that streams across [-1.35, 1.35] viewport coordinates
 * cleanly on the GPU so sparkles overflow all four edges with zero CPU buffer uploads.
 */
function createOverflowDustPoints() {
  const positions = new Float32Array(OVERFLOW_COUNT * 3);
  const baseNorms = new Float32Array(OVERFLOW_COUNT * 2);
  const motions = new Float32Array(OVERFLOW_COUNT * 2);
  const swirls = new Float32Array(OVERFLOW_COUNT * 2);
  const sizes = new Float32Array(OVERFLOW_COUNT);
  const alphas = new Float32Array(OVERFLOW_COUNT);
  const colors = new Float32Array(OVERFLOW_COUNT * 3);
  const color = new THREE.Color();

  for (let i = 0; i < OVERFLOW_COUNT; i++) {
    baseNorms[i * 2] = seededUnit(i, 31) * 2.7 - 1.35;
    baseNorms[i * 2 + 1] = seededUnit(i, 32) * 2.7 - 1.35;
    motions[i * 2] = seededUnit(i, 33);
    motions[i * 2 + 1] = 0.14 + seededUnit(i, 34) * 0.22;
    swirls[i * 2] = 0.35 + seededUnit(i, 35) * 0.55;
    swirls[i * 2 + 1] = seededUnit(i, 36) * Math.PI * 2;

    sizes[i] = 0.55 + seededUnit(i, 37) * 1.35;
    alphas[i] = 0.45 + seededUnit(i, 38) * 0.55;

    const paletteIndex = Math.floor(seededUnit(i, 39) * VORTEX_PALETTE.length);
    color.copy(VORTEX_PALETTE[paletteIndex]);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aBaseNorm", new THREE.BufferAttribute(baseNorms, 2));
  geometry.setAttribute("aMotion", new THREE.BufferAttribute(motions, 2));
  geometry.setAttribute("aSwirl", new THREE.BufferAttribute(swirls, 2));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(20)) },
      uAspect: { value: 1 },
      uPixelRatio: { value: 1 },
      uMinDim: { value: 720 },
      uViewportHeight: { value: 720 },
    },
    vertexShader: `
      attribute vec2 aBaseNorm;
      attribute vec2 aMotion;
      attribute vec2 aSwirl;
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uTanHalfFov;
      uniform float uAspect;
      uniform float uPixelRatio;
      uniform float uMinDim;
      uniform float uViewportHeight;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float cycle = fract(aMotion.x + uTime * aMotion.y);
        float depth = 18.0 - cycle * 14.5;
        float expand = 1.0 + cycle * 0.28;
        float halfH = depth * uTanHalfFov;
        float halfW = halfH * uAspect;
        float lx = (aBaseNorm.x * expand + sin(uTime * aSwirl.x + aSwirl.y) * 0.08) * halfW;
        float ly = (aBaseNorm.y * expand + cos(uTime * aSwirl.x + aSwirl.y * 1.2) * 0.08) * halfH;
        vec4 viewPos = vec4(lx, ly, -depth, 1.0);
        // Position directly in viewport space with overscan on every edge.
        gl_Position = vec4(lx / halfW, ly / halfH, 0.0, 1.0);
        float scale = mix(uViewportHeight, uMinDim, 0.45) * 0.26 * uPixelRatio;
        float pointSize = aSize * scale / max(depth, 2.5);
        gl_PointSize = clamp(pointSize, 2.5 * uPixelRatio, 34.0 * uPixelRatio);
        float nearFade = smoothstep(3.2, 5.0, depth);
        float farFade = 1.0 - smoothstep(15.5, 18.5, depth);
        vColor = aColor;
        vAlpha = aAlpha * nearFade * farFade;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 3.6);
        float halo = (1.0 - smoothstep(0.0, 1.0, d)) * 0.6;
        gl_FragColor = vec4(vColor, (core + halo) * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = "FinaleStardustOverflow";
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => {};

  function syncCamera(camera, time, opacity) {
    const fovDeg = camera.getEffectiveFOV?.() ?? camera.fov ?? 40;
    material.uniforms.uTanHalfFov.value = Math.tan(
      THREE.MathUtils.degToRad(fovDeg * 0.5),
    );
    material.uniforms.uAspect.value = camera.aspect || 1;
    material.uniforms.uTime.value = time;
    if (opacity !== undefined) {
      material.uniforms.uOpacity.value = opacity;
    }
  }

  return { points, geometry, material, syncCamera };
}

/**
 * Build the camera-facing soft-focus warm bokeh orb particle system.
 */
function createBokehPoints() {
  const positions = new THREE.BufferAttribute(
    new Float32Array(BOKEH_COUNT * 3),
    3,
  );
  positions.setUsage(THREE.DynamicDrawUsage);
  const sizes = new Float32Array(BOKEH_COUNT);
  const alphas = new Float32Array(BOKEH_COUNT);
  const colors = new Float32Array(BOKEH_COUNT * 3);
  const specs = [];
  const color = new THREE.Color();

  for (let i = 0; i < BOKEH_COUNT; i++) {
    const baseNormX = seededUnit(i, 11) * 2.1 - 1.05;
    const baseNormY = seededUnit(i, 12) * 1.9 - 0.95;
    const depth = 8 + seededUnit(i, 13) * 10;
    const driftSpeedX = 0.22 + seededUnit(i, 14) * 0.25;
    const driftSpeedY = 0.18 + seededUnit(i, 15) * 0.22;
    const driftPhase = seededUnit(i, 16) * Math.PI * 2;

    specs.push({
      baseNormX,
      baseNormY,
      depth,
      driftSpeedX,
      driftSpeedY,
      driftPhase,
    });

    sizes[i] = 0.075 + seededUnit(i, 17) * 0.105;
    alphas[i] = 0.2 + seededUnit(i, 18) * 0.24;

    const paletteIndex = Math.floor(seededUnit(i, 19) * BOKEH_PALETTE.length);
    color.copy(BOKEH_PALETTE[paletteIndex]);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 },
      uMinDim: { value: 720 },
      uViewportHeight: { value: 720 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      uniform float uMinDim;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float depthFactor = 12.0 / max(-mvPosition.z, 4.0);
        float pointSize = aSize * uMinDim * uPixelRatio * depthFactor;
        gl_PointSize = clamp(pointSize, 16.0 * uPixelRatio, min(180.0 * uPixelRatio, 256.0));
        vColor = aColor;
        vAlpha = aAlpha;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float disc = 1.0 - smoothstep(0.15, 1.0, d);
        float ring = exp(-pow((d - 0.72) / 0.16, 2.0)) * 0.55;
        float feather = 1.0 - smoothstep(0.84, 1.0, d);
        float falloff = clamp(disc * 0.65 + ring, 0.0, 1.0) * feather;
        gl_FragColor = vec4(vColor, falloff * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = "FinaleWarmBokeh";
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => {};

  const tempVec = new THREE.Vector3();

  function updatePositions(camera, driftTime) {
    camera.updateMatrixWorld(true);
    const fovDeg = camera.getEffectiveFOV?.() ?? camera.fov ?? 40;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const aspect = camera.aspect || 1;

    for (let i = 0; i < BOKEH_COUNT; i++) {
      const spec = specs[i];
      const halfH = spec.depth * tanHalfFov;
      const halfW = halfH * aspect;
      const lx =
        spec.baseNormX * halfW +
        Math.sin(driftTime * spec.driftSpeedX + spec.driftPhase) * 0.45;
      const ly =
        spec.baseNormY * halfH +
        Math.cos(driftTime * spec.driftSpeedY + spec.driftPhase * 1.3) * 0.35;
      tempVec.set(lx, ly, -spec.depth).applyMatrix4(camera.matrixWorld);
      positions.setXYZ(i, tempVec.x, tempVec.y, tempVec.z);
    }
    positions.needsUpdate = true;
  }

  return { points, geometry, material, updatePositions };
}

/**
 * Create the Beat 1/2/3 stardust vortex and warm bokeh finale controller.
 * @param {{ world: any, reducedMotion?: boolean }} options
 */
export function createFinale({ world, reducedMotion = false }) {
  const { camera, scene, controls, renderer } = world;
  const animationKey = Symbol("Stardust vortex finale");

  const vortex = createVortexPoints();
  const overflowDust = createOverflowDustPoints();
  const bokeh = createBokehPoints();
  scene.add(vortex.points);
  scene.add(overflowDust.points);
  scene.add(bokeh.points);

  const rendererSize = new THREE.Vector2();
  const offset = new THREE.Vector3();
  const endOrbit = new THREE.Spherical();
  const startOrbit = new THREE.Spherical();
  let startTarget = new THREE.Vector3();

  let timeline = null;
  let onCompleteCallback = null;
  let active = false;
  let completed = false;
  let disposed = false;
  let elapsedTime = 0;

  function syncViewportUniforms() {
    let width = 1280;
    let height = 720;
    if (
      typeof window !== "undefined" &&
      Number.isFinite(window.innerWidth) &&
      Number.isFinite(window.innerHeight) &&
      window.innerWidth > 0 &&
      window.innerHeight > 0
    ) {
      width = window.innerWidth;
      height = window.innerHeight;
    } else if (typeof renderer?.getSize === "function") {
      renderer.getSize(rendererSize);
      if (rendererSize.x > 0 && rendererSize.y > 0) {
        width = rendererSize.x;
        height = rendererSize.y;
      }
    }

    const pixelRatio =
      typeof renderer?.getPixelRatio === "function"
        ? renderer.getPixelRatio()
        : typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1;
    const minDim = Math.min(width, height);

    for (const mat of [
      vortex.material,
      overflowDust.material,
      bokeh.material,
    ]) {
      mat.uniforms.uPixelRatio.value = pixelRatio;
      mat.uniforms.uMinDim.value = minDim;
      mat.uniforms.uViewportHeight.value = height;
    }
  }

  function applyCameraOrbit(orbitProgress) {
    const overview = world.getOverviewPose();
    endOrbit.setFromVector3(
      offset.subVectors(overview.position, overview.target),
    );
    const turn =
      THREE.MathUtils.euclideanModulo(
        endOrbit.theta - startOrbit.theta + Math.PI,
        2 * Math.PI,
      ) - Math.PI;
    const sweep = CAMERA_AZIMUTH_SWEEP_RAD * Math.sin(orbitProgress * Math.PI);
    const theta = startOrbit.theta + turn * orbitProgress + sweep;
    const phi = THREE.MathUtils.lerp(
      startOrbit.phi,
      endOrbit.phi,
      orbitProgress,
    );
    const radius = THREE.MathUtils.lerp(
      startOrbit.radius,
      endOrbit.radius,
      orbitProgress,
    );

    controls.target.lerpVectors(startTarget, overview.target, orbitProgress);
    offset.setFromSphericalCoords(radius, phi, theta);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld(true);
  }

  function snapToOverview() {
    const overview = world.getOverviewPose();
    controls.target.copy(overview.target);
    camera.position.copy(overview.position);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld(true);
  }

  function syncEffects({ time, vortexOpacity, overflowOpacity, bokehOpacity }) {
    // Expand the original rising volume beyond the current camera frustum.
    const distance = camera.position.distanceTo(vortex.points.position);
    const halfHeight =
      distance *
      Math.tan(
        THREE.MathUtils.degToRad(
          (camera.getEffectiveFOV?.() ?? camera.fov) * 0.5,
        ),
      );
    vortex.material.uniforms.uSpawnExtent.value =
      Math.max(halfHeight, halfHeight * camera.aspect) * 1.6;
    vortex.material.uniforms.uTime.value = time;
    vortex.material.uniforms.uOpacity.value = vortexOpacity;
    overflowDust.syncCamera(camera, time, overflowOpacity);
    bokeh.material.uniforms.uTime.value = time;
    bokeh.material.uniforms.uOpacity.value = bokehOpacity;
    bokeh.updatePositions(camera, time);
  }

  function finish() {
    if (completed || disposed) return;
    completed = true;
    if (!reducedMotion) {
      const weights = getVortexPhaseWeights(1);
      applyCameraOrbit(weights.orbitProgress);
      syncEffects({
        time: elapsedTime,
        vortexOpacity: weights.vortexOpacity,
        overflowOpacity: weights.overflowOpacity,
        bokehOpacity: weights.bokehOpacity,
      });
    }
    onCompleteCallback?.();
  }

  function update(deltaSeconds) {
    if (
      !active ||
      disposed ||
      reducedMotion ||
      !Number.isFinite(deltaSeconds)
    ) {
      return false;
    }

    const seconds = clamp(deltaSeconds, 0, 0.5);
    elapsedTime += seconds;
    syncViewportUniforms();

    if (timeline && !timeline.finished) {
      timeline.update(seconds);
      if (!active || disposed) return false;
      if (completed) return active;
      const weights = getVortexPhaseWeights(timeline.progress);
      applyCameraOrbit(weights.orbitProgress);
      syncEffects({
        time: elapsedTime,
        vortexOpacity: weights.vortexOpacity,
        overflowOpacity: weights.overflowOpacity,
        bokehOpacity: weights.bokehOpacity,
      });
    } else {
      // Continue overflowing stardust and bokeh drift while greeting overlay is active.
      syncEffects({
        time: elapsedTime,
        vortexOpacity: 0.65,
        overflowOpacity: 1,
        bokehOpacity: 1,
      });
    }

    return active;
  }

  function play(options = {}) {
    if (disposed || active) return;
    active = true;
    completed = false;
    elapsedTime = 0;
    onCompleteCallback = options.onComplete ?? null;

    if (controls) controls.enabled = false;
    world.setMood?.("swell");
    syncViewportUniforms();

    const overview = world.getOverviewPose();
    vortex.points.position.set(overview.target.x, 0, overview.target.z);

    startTarget = controls.target.clone();
    startOrbit.setFromVector3(offset.subVectors(camera.position, startTarget));

    timeline = createFinaleTimeline({ reducedMotion, onComplete: finish });

    if (reducedMotion) {
      snapToOverview();
      vortex.points.visible = false;
      overflowDust.points.visible = true;
      bokeh.points.visible = true;
      syncEffects({
        time: 0,
        vortexOpacity: 0,
        overflowOpacity: 1,
        bokehOpacity: 1,
      });
      timeline.start();
      world.invalidate();
      return;
    }

    vortex.points.visible = true;
    overflowDust.points.visible = true;
    bokeh.points.visible = true;
    syncEffects({
      time: 0,
      vortexOpacity: 0,
      overflowOpacity: 0,
      bokehOpacity: 0,
    });

    timeline.start();
    world.setAnimationActive(animationKey, true);
    world.invalidate();
  }

  function stop() {
    if (disposed) return;
    active = false;
    completed = false;
    timeline = null;
    onCompleteCallback = null;
    vortex.points.visible = false;
    overflowDust.points.visible = false;
    bokeh.points.visible = false;
    world.setAnimationActive(animationKey, false);
    world.invalidate();
  }

  function resize() {
    if (disposed) return;
    syncViewportUniforms();
    if (!active) return;
    if (reducedMotion) {
      snapToOverview();
      overflowDust.syncCamera(camera, 0);
      bokeh.updatePositions(camera, 0);
    } else if (timeline && !timeline.finished) {
      const weights = getVortexPhaseWeights(timeline.progress);
      applyCameraOrbit(weights.orbitProgress);
      overflowDust.syncCamera(camera, elapsedTime);
      bokeh.updatePositions(camera, elapsedTime);
    } else {
      overflowDust.syncCamera(camera, elapsedTime);
      bokeh.updatePositions(camera, elapsedTime);
    }
    world.invalidate();
  }

  const unsubscribe = world.onFrame(update);
  if (
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function"
  ) {
    window.addEventListener("resize", resize);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    timeline = null;
    onCompleteCallback = null;
    unsubscribe();
    if (
      typeof window !== "undefined" &&
      typeof window.removeEventListener === "function"
    ) {
      window.removeEventListener("resize", resize);
    }
    world.setAnimationActive(animationKey, false);
    if (controls) controls.enabled = true;
    vortex.points.removeFromParent();
    overflowDust.points.removeFromParent();
    bokeh.points.removeFromParent();
    vortex.geometry.dispose();
    vortex.material.dispose();
    overflowDust.geometry.dispose();
    overflowDust.material.dispose();
    bokeh.geometry.dispose();
    bokeh.material.dispose();
  }

  return { play, stop, update, dispose };
}
