import { assetUrl } from "./asset-url.js";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { fitModel } from "./models.js";

const MOOD_TARGETS = {
  warm: {
    hemiIntensity: 0.85,
    keyIntensity: 1.15,
    rimIntensity: 0.55,
    warmPointIntensity: 36,
    lanternSpotIntensity: 34,
    treeSpotIntensity: 0,
  },
  spotlight: {
    hemiIntensity: 0.25,
    keyIntensity: 0.28,
    rimIntensity: 0.25,
    warmPointIntensity: 6,
    lanternSpotIntensity: 18,
    treeSpotIntensity: 52,
  },
  swell: {
    hemiIntensity: 1.15,
    keyIntensity: 1.4,
    rimIntensity: 0.65,
    warmPointIntensity: 75,
    lanternSpotIntensity: 48,
    treeSpotIntensity: 12,
  },
};

const TREE_HIGHLIGHT_STATIC = { outline: 0.65, aura: 0.4 };

export function getMoodTargets(mood) {
  const targets = MOOD_TARGETS[mood];
  if (!targets) {
    throw new RangeError(`Unknown lighting mood: ${mood}`);
  }
  return { ...targets };
}

export function getLanternFlickerFactor(elapsedSeconds, seed = 0) {
  if (!Number.isFinite(elapsedSeconds) || !Number.isFinite(seed)) return 1;
  const raw =
    1 +
    0.09 * Math.sin(elapsedSeconds * 2.7 + seed) +
    0.06 * Math.sin(elapsedSeconds * 6.1 + seed * 1.9) +
    0.03 * Math.sin(elapsedSeconds * 11.3 + seed * 3.1);
  return THREE.MathUtils.clamp(raw, 0.78, 1.22);
}

function createTreeAuraTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const falloff = Math.max(0, 1 - Math.hypot(dx, dy));
      const offset = (y * size + x) * 4;
      data[offset] = 255;
      data[offset + 1] = 255;
      data[offset + 2] = 255;
      data[offset + 3] = Math.round(falloff * falloff * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}

export function createTreeHighlight(tree, resources) {
  if (!tree.geometry.boundingBox) tree.geometry.computeBoundingBox();
  const localBox = tree.geometry.boundingBox;
  const localSize = localBox.getSize(new THREE.Vector3());
  const localCenter = localBox.getCenter(new THREE.Vector3());
  // Extrusion is in tree.geometry local units because environmentRoot scales the tree mesh.
  const maxLocalDim = Math.max(localSize.x, localSize.y, localSize.z, 1e-3);

  const outlineMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOffset: { value: maxLocalDim * 0.012 },
      uColor: { value: new THREE.Color("#ffd98a") },
      uIntensity: { value: TREE_HIGHLIGHT_STATIC.outline },
    },
    vertexShader: [
      "uniform float uOffset;",
      "void main() {",
      "  vec3 displaced = position + normal * uOffset;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uColor;",
      "uniform float uIntensity;",
      "void main() {",
      "  gl_FragColor = vec4(uColor, uIntensity);",
      "}",
    ].join("\n"),
  });
  resources?.add(outlineMaterial);

  const outlineMesh = new THREE.Mesh(tree.geometry, outlineMaterial);
  outlineMesh.name = "TreeHighlightOutline";
  outlineMesh.raycast = () => {};

  const auraTexture = createTreeAuraTexture();
  resources?.add(auraTexture);
  const auraMaterial = new THREE.SpriteMaterial({
    map: auraTexture,
    color: new THREE.Color("#ffd98a"),
    transparent: true,
    opacity: TREE_HIGHLIGHT_STATIC.aura,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  resources?.add(auraMaterial);

  const auraSprite = new THREE.Sprite(auraMaterial);
  auraSprite.name = "TreeHighlightAura";
  auraSprite.position.copy(localCenter);
  const auraDiameter = maxLocalDim * 1.35;
  auraSprite.scale.set(auraDiameter, auraDiameter, 1);
  auraSprite.raycast = () => {};

  const group = new THREE.Group();
  group.name = "TreeHighlight";
  group.raycast = () => {};
  group.add(outlineMesh, auraSprite);

  return {
    group,
    outlineMesh,
    outlineMaterial,
    auraSprite,
    auraMaterial,
    auraTexture,
  };
}

const LANTERN_PLACEMENTS = [
  { model: "Light_001", height: 1.55, x: -1.35, z: 6.8, rotationY: 0.35 },
  { model: "Light_002", height: 0.52, x: 0.95, z: 3.4, rotationY: -0.4 },
  { model: "Light_001", height: 1.55, x: 3.85, z: 0.45, rotationY: -1.1 },
  { model: "Light_002", height: 0.52, x: -3.25, z: 4.55, rotationY: 0.9 },
];

const TREE_MESH_NAME = "Christmass_tree_outdoor_001.001";

function lightScene(scene) {
  const initial = getMoodTargets("warm");
  const hemi = new THREE.HemisphereLight(
    "#8aa4d6",
    "#5a3c2a",
    initial.hemiIntensity,
  );
  scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffd29a", initial.keyIntensity);
  key.position.set(-8, 18, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -15,
    right: 15,
    top: 15,
    bottom: -15,
    near: 1,
    far: 60,
  });
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  const rim = new THREE.DirectionalLight("#b6bcff", initial.rimIntensity);
  rim.position.set(9, 10, -12);
  scene.add(rim);
  const warm = new THREE.PointLight(
    "#ffb967",
    initial.warmPointIntensity,
    20,
    2,
  );
  warm.position.set(0, 6, 0);
  scene.add(warm);
  const treeSpot = new THREE.SpotLight(
    "#ffdfaa",
    initial.treeSpotIntensity,
    28,
    Math.PI / 5.5,
    0.55,
    1.5,
  );
  treeSpot.position.set(-2.5, 13.5, 7.5);
  scene.add(treeSpot);
  scene.add(treeSpot.target);
  return { hemi, key, rim, warm, treeSpot };
}

function standardMaterial(material, { lanternEmission = false } = {}) {
  const isLanternGlow = lanternEmission && material.name === "Emission";
  return new THREE.MeshStandardMaterial({
    name: material.name,
    color: material.color,
    map: material.map,
    roughness: 0.85,
    metalness: 0,
    transparent: material.transparent,
    opacity: material.opacity,
    side: material.side,
    emissive: isLanternGlow
      ? new THREE.Color("#ffb35c")
      : material.emissiveMap
        ? 0xffffff
        : 0x000000,
    emissiveMap: material.emissiveMap,
    emissiveIntensity: isLanternGlow ? 1.65 : 0.65,
  });
}

async function loadObjAsset(
  baseName,
  resources,
  signal,
  { lanternEmission = false } = {},
) {
  const manager = new THREE.LoadingManager();
  const path = assetUrl("models/pack01/");
  const library = await new MTLLoader(manager)
    .setPath(path)
    .loadAsync(`${baseName}.mtl`);
  signal.throwIfAborted();
  const assetsReady = new Promise((resolve, reject) => {
    manager.onLoad = resolve;
    manager.onError = (url) => reject(new Error(`Could not load ${url}`));
  });
  // A texture can fail before the OBJ finishes parsing.
  assetsReady.catch(() => {});
  library.preload();
  for (const material of Object.values(library.materials)) {
    resources.add(material);
    for (const value of Object.values(material)) {
      if (value?.isTexture) resources.add(value);
    }
  }
  const source = await new OBJLoader(manager)
    .setPath(path)
    .setMaterials(library)
    .loadAsync(`${baseName}.obj`);
  const converted = new Map();
  function materialFor(material) {
    if (!converted.has(material)) {
      const standard = standardMaterial(material, { lanternEmission });
      resources.add(material);
      resources.add(standard);
      converted.set(material, standard);
    }
    return converted.get(material);
  }
  source.traverse((mesh) => {
    if (!mesh.isMesh) return;
    resources.add(mesh.geometry);
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(materialFor)
      : materialFor(mesh.material);
  });
  await assetsReady;
  return source;
}

async function loadEnvironment(resources, signal) {
  const source = await loadObjAsset("environment", resources, signal);
  return fitModel(source, 12);
}

async function loadLanternModels(resources, signal) {
  const entries = await Promise.all(
    ["Light_001", "Light_002"].map(async (name) => {
      try {
        const model = await loadObjAsset(name, resources, signal, {
          lanternEmission: true,
        });
        return [name, model];
      } catch (error) {
        if (signal.aborted) throw error;
        return [name, null];
      }
    }),
  );
  return new Map(entries);
}

function sampleSurfaceY(environment, x, z, fallbackY = 3.35) {
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(x, 12, z),
    new THREE.Vector3(0, -1, 0),
  );
  const hits = raycaster.intersectObject(environment, true);
  return hits.length ? hits[0].point.y : fallbackY;
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#151a2d");
  const lights = lightScene(scene);
  const lanternEntries = [];
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 250);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reducedMotion();
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 8;
  controls.maxDistance = 90;

  let bounds, environmentRoot, portrait, frameId, previousTime;
  let currentMood = getMoodTargets("warm");
  let targetMood = getMoodTargets("warm");
  let cameraGlide = null;
  let flickerElapsed = 0;
  let treeHighlightElapsed = 0;
  let treeHighlight = null;
  let treeHighlightActive = false;
  // FileLoader shares fetches by URL. This signal belongs only to this world.
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const animations = new Set();
  const callbacks = new Set();
  const MOOD_ANIMATION = Symbol("mood");
  const GLIDE_ANIMATION = Symbol("glide");
  const FLICKER_ANIMATION = Symbol("flicker");
  const TREE_HIGHLIGHT_ANIMATION = Symbol("treeHighlight");

  function applyLanternValues(values) {
    const animateFlicker =
      !reducedMotion() && animations.has(FLICKER_ANIMATION);
    for (const entry of lanternEntries) {
      const factor = animateFlicker
        ? getLanternFlickerFactor(flickerElapsed, entry.seed)
        : 1;
      entry.spot.intensity = values.lanternSpotIntensity * factor;
      for (const material of entry.emissionMaterials) {
        material.emissiveIntensity = entry.baseEmissiveIntensity * factor;
      }
    }
  }

  function applyMoodValues(values) {
    lights.hemi.intensity = values.hemiIntensity;
    lights.key.intensity = values.keyIntensity;
    lights.rim.intensity = values.rimIntensity;
    lights.warm.intensity = values.warmPointIntensity;
    lights.treeSpot.intensity = values.treeSpotIntensity;
    applyLanternValues(values);
  }

  function setTreeHighlightIntensity(outlineIntensity, auraOpacity) {
    if (!treeHighlight) return;
    treeHighlight.outlineMaterial.uniforms.uIntensity.value = outlineIntensity;
    treeHighlight.auraMaterial.opacity = auraOpacity;
  }

  function applyTreeHighlight() {
    if (signal.aborted) return;
    if (!environmentRoot) return;
    const tree = environmentRoot.getObjectByName(TREE_MESH_NAME);
    if (!tree) return;
    if (treeHighlightActive) {
      if (!treeHighlight) {
        treeHighlight = createTreeHighlight(tree, resources);
        tree.add(treeHighlight.group);
      }
      treeHighlight.group.visible = true;
      if (reducedMotion()) {
        setTreeHighlightIntensity(
          TREE_HIGHLIGHT_STATIC.outline,
          TREE_HIGHLIGHT_STATIC.aura,
        );
        setAnimationActive(TREE_HIGHLIGHT_ANIMATION, false);
      } else {
        setAnimationActive(TREE_HIGHLIGHT_ANIMATION, true);
      }
    } else {
      if (treeHighlight) treeHighlight.group.visible = false;
      setAnimationActive(TREE_HIGHLIGHT_ANIMATION, false);
    }
    invalidate();
  }

  function setTreeHighlight(active) {
    if (signal.aborted) return;
    treeHighlightActive = Boolean(active);
    applyTreeHighlight();
  }

  function setMood(mood, { immediate = false } = {}) {
    if (signal.aborted) return;
    targetMood = getMoodTargets(mood);
    if (immediate || reducedMotion()) {
      currentMood = { ...targetMood };
      applyMoodValues(currentMood);
      setAnimationActive(MOOD_ANIMATION, false);
      invalidate();
      return;
    }
    setAnimationActive(MOOD_ANIMATION, true);
  }

  function getTreeTarget() {
    if (!environmentRoot) return null;
    const tree = environmentRoot.getObjectByName(TREE_MESH_NAME);
    if (!tree) return null;
    environmentRoot.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(tree).getCenter(new THREE.Vector3());
  }

  function startCameraGlide(
    endPosition,
    endTarget,
    { immediate = false } = {},
  ) {
    if (immediate || reducedMotion()) {
      cameraGlide = null;
      camera.position.copy(endPosition);
      controls.target.copy(endTarget);
      controls.update();
      setAnimationActive(GLIDE_ANIMATION, false);
      invalidate();
      return;
    }
    cameraGlide = {
      startPosition: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPosition: endPosition.clone(),
      endTarget: endTarget.clone(),
      progress: 0,
      duration: 0.85,
    };
    setAnimationActive(GLIDE_ANIMATION, true);
  }

  let activeFocus = "overview";
  function glideToTree(boundsCenter, options = {}) {
    if (signal.aborted) return;
    if (!boundsCenter) return;
    activeFocus = "tree";
    const target = boundsCenter.clone();
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov =
      2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const distance =
      (2.8 / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.15;
    const direction = new THREE.Vector3(0.75, 0.35, 1).normalize();
    const position = target.clone().addScaledVector(direction, distance);
    startCameraGlide(position, target, options);
  }

  function glideToOverview(options = {}) {
    if (signal.aborted) return;
    activeFocus = "overview";
    const { position, target } = getOverviewPose();
    startCameraGlide(position, target, options);
  }

  function cancelCameraGlide() {
    if (!cameraGlide) return;
    cameraGlide = null;
    setAnimationActive(GLIDE_ANIMATION, false);
  }

  function invalidate() {
    if (!signal.aborted && !document.hidden && frameId === undefined)
      frameId = requestAnimationFrame(frame);
  }
  function frame() {
    frameId = undefined;
    paint();
  }
  function paint() {
    if (signal.aborted || document.hidden) return;
    if (animations.size) {
      const time = performance.now();
      const deltaSeconds =
        previousTime === undefined ? 0 : (time - previousTime) / 1000;
      previousTime = time;
      for (const callback of callbacks) {
        try {
          callback(deltaSeconds);
        } catch (error) {
          window.reportError(error);
        }
        if (signal.aborted) return;
      }
    }
    controls.update();
    if (signal.aborted) return;
    renderer.render(scene, camera);
    if (animations.size) invalidate();
  }
  function setAnimationActive(key, active) {
    if (active) animations.add(key);
    else animations.delete(key);
    if (!animations.size) previousTime = undefined;
    invalidate();
  }
  function onFrame(callback) {
    callbacks.add(callback);
    return () => callbacks.delete(callback);
  }
  function visibilityChanged() {
    previousTime = undefined;
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      frameId = undefined;
    } else invalidate();
  }

  function getOverviewPose() {
    if (!bounds)
      return {
        position: camera.position.clone(),
        target: controls.target.clone(),
      };
    const target = bounds.getCenter(new THREE.Vector3());
    const radius = bounds.getSize(new THREE.Vector3()).length() / 2;
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov =
      2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const distance =
      (radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 0.95;
    const direction = new THREE.Vector3(1, 0.72, 1.25).normalize();
    return {
      target,
      position: target.clone().addScaledVector(direction, distance),
    };
  }
  function frameWorld() {
    if (!bounds) return;
    const { position, target } = getOverviewPose();
    controls.maxDistance = Math.max(90, position.distanceTo(target) * 1.8);
    controls.target.copy(target);
    camera.position.copy(position);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const nextPortrait = innerWidth < innerHeight;
    if (portrait !== nextPortrait) {
      if (activeFocus === "tree") {
        const treeTarget = getTreeTarget();
        if (treeTarget) glideToTree(treeTarget, { immediate: true });
        else frameWorld();
      } else {
        frameWorld();
      }
    }
    portrait = nextPortrait;
    invalidate();
  }
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", visibilityChanged);
  controls.addEventListener("change", invalidate);
  controls.addEventListener("start", cancelCameraGlide);
  onFrame((deltaSeconds) => {
    const dt = Math.min(deltaSeconds, 0.1);
    if (animations.has(MOOD_ANIMATION)) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      let settled = true;
      for (const prop of Object.keys(targetMood)) {
        const next = THREE.MathUtils.lerp(
          currentMood[prop],
          targetMood[prop],
          alpha,
        );
        if (Math.abs(next - targetMood[prop]) > 0.01) {
          currentMood[prop] = next;
          settled = false;
        } else {
          currentMood[prop] = targetMood[prop];
        }
      }
      applyMoodValues(currentMood);
      if (settled) setAnimationActive(MOOD_ANIMATION, false);
    }
    if (animations.has(GLIDE_ANIMATION) && cameraGlide) {
      cameraGlide.progress = Math.min(
        1,
        cameraGlide.progress + dt / cameraGlide.duration,
      );
      const p = cameraGlide.progress;
      const t = p * p * (3 - 2 * p);
      camera.position.lerpVectors(
        cameraGlide.startPosition,
        cameraGlide.endPosition,
        t,
      );
      controls.target.lerpVectors(
        cameraGlide.startTarget,
        cameraGlide.endTarget,
        t,
      );
      camera.lookAt(controls.target);
      camera.updateMatrixWorld(true);
      if (p >= 1) {
        cameraGlide = null;
        setAnimationActive(GLIDE_ANIMATION, false);
      }
    }
    if (animations.has(FLICKER_ANIMATION)) {
      if (reducedMotion()) {
        setAnimationActive(FLICKER_ANIMATION, false);
        applyLanternValues(currentMood);
      } else {
        flickerElapsed += dt;
        applyLanternValues(currentMood);
      }
    }
    if (animations.has(TREE_HIGHLIGHT_ANIMATION) && treeHighlight) {
      if (reducedMotion()) {
        setTreeHighlightIntensity(
          TREE_HIGHLIGHT_STATIC.outline,
          TREE_HIGHLIGHT_STATIC.aura,
        );
        setAnimationActive(TREE_HIGHLIGHT_ANIMATION, false);
      } else {
        treeHighlightElapsed += dt;
        const pulse = 0.5 + 0.5 * Math.sin(treeHighlightElapsed * 2.2);
        setTreeHighlightIntensity(0.48 + pulse * 0.34, 0.28 + pulse * 0.24);
      }
    }
  });
  resize();

  const resources = new Set();
  function releaseResources() {
    for (const resource of resources) resource.dispose();
    resources.clear();
  }
  function cloneLanternEmissionMaterials(lantern) {
    const clonedBySource = new Map();
    const emissionMaterials = [];
    function cloneIfEmission(material) {
      if (material?.name !== "Emission") return material;
      if (!clonedBySource.has(material)) {
        const cloned = material.clone();
        resources.add(cloned);
        clonedBySource.set(material, cloned);
        emissionMaterials.push(cloned);
      }
      return clonedBySource.get(material);
    }
    lantern.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneIfEmission)
        : cloneIfEmission(mesh.material);
    });
    return emissionMaterials;
  }
  function addLanterns(environment, lanternModels) {
    environment.updateMatrixWorld(true);
    for (const [index, placement] of LANTERN_PLACEMENTS.entries()) {
      const prototype = lanternModels.get(placement.model);
      if (!prototype) continue;
      const groundY = sampleSurfaceY(environment, placement.x, placement.z);
      const lantern = fitModel(prototype.clone(), placement.height);
      lantern.position.set(placement.x, groundY - 0.02, placement.z);
      lantern.rotation.y = placement.rotationY;
      const emissionMaterials = cloneLanternEmissionMaterials(lantern);
      scene.add(lantern);

      const spot = new THREE.SpotLight(
        "#ffb35c",
        currentMood.lanternSpotIntensity,
        10,
        Math.PI / 2.6,
        0.75,
        1.4,
      );
      spot.position.set(
        placement.x,
        groundY + placement.height * 0.85,
        placement.z,
      );
      spot.target.position.set(placement.x, groundY, placement.z);
      scene.add(spot);
      scene.add(spot.target);
      lanternEntries.push({
        spot,
        emissionMaterials,
        baseEmissiveIntensity: 1.65,
        seed: index * 2.17 + 0.5,
      });
    }
    if (lanternEntries.length > 0 && !reducedMotion()) {
      setAnimationActive(FLICKER_ANIMATION, true);
    } else {
      applyLanternValues(currentMood);
    }
  }
  canvas.dataset.sceneState = "loading";
  async function prepareWorld() {
    let environment, lanternModels;
    try {
      [environment, lanternModels] = await Promise.all([
        loadEnvironment(resources, signal),
        loadLanternModels(resources, signal),
      ]);
      signal.throwIfAborted();
      bounds = new THREE.Box3().setFromObject(environment);
    } catch (error) {
      releaseResources();
      signal.throwIfAborted();
      canvas.dataset.sceneState = "error";
      throw error;
    }

    environmentRoot = environment;
    scene.add(environment);
    addLanterns(environment, lanternModels);
    if (treeHighlightActive) applyTreeHighlight();
    const treeTarget = getTreeTarget();
    if (treeTarget) {
      lights.treeSpot.position.set(
        treeTarget.x + 2.5,
        treeTarget.y + 8.5,
        treeTarget.z + 4.5,
      );
      lights.treeSpot.target.position.copy(treeTarget);
    }
    frameWorld();
    // A listener or renderer error during the first paint is separate from asset readiness.
    try {
      paint();
    } catch (error) {
      window.reportError(error);
    }
    signal.throwIfAborted();
    canvas.dataset.sceneState = "ready";
    return { environment, bounds };
  }
  const ready = prepareWorld();

  function dispose() {
    if (signal.aborted) return;
    lifetime.abort();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", visibilityChanged);
    controls.removeEventListener("change", invalidate);
    controls.removeEventListener("start", cancelCameraGlide);
    controls.dispose();
    cancelAnimationFrame(frameId);
    animations.clear();
    callbacks.clear();
    lanternEntries.length = 0;
    treeHighlight = null;
    environmentRoot = null;
    releaseResources();
    scene.clear();
    lights.key.shadow.dispose();
    renderer.dispose();
  }
  return {
    ready,
    scene,
    camera,
    controls,
    renderer,
    invalidate,
    setAnimationActive,
    onFrame,
    getOverviewPose,
    setMood,
    setTreeHighlight,
    glideToTree,
    glideToOverview,
    getTreeTarget,
    dispose,
  };
}
