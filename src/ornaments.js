import * as THREE from "three";

const TAP_THRESHOLD_PX = 6;
const GLOW_BRIGHTNESS_BOOST = 1.65;
const GLOW_PULSE_ANIM = "ornaments-glow-pulse";
const GLOW_PULSE_AMPLITUDE = 0.08;
const GLOW_PULSE_SPEED = 2.4;
const INNER_HALO_SCALE = 1.9;
const OUTER_HALO_SCALE = 3.5;
const INNER_HALO_OPACITY = 0.72;
const OUTER_HALO_OPACITY = 0.36;
// The red texel sampled by the five original Candy surfaces.
const BASE_COLOR = new THREE.Color("#c92737");
const TARGET_HUE_OFFSET = -0.058;
const baseHsl = BASE_COLOR.getHSL({}, THREE.SRGBColorSpace);
const TARGET_COLOR = new THREE.Color().setHSL(
  baseHsl.h + TARGET_HUE_OFFSET,
  baseHsl.s,
  baseHsl.l,
  THREE.SRGBColorSpace,
);

export function createTapTracker({ thresholdPx = TAP_THRESHOLD_PX, onTap }) {
  const active = new Set();
  let candidate;

  function withinThreshold(event) {
    return (
      Math.hypot(event.clientX - candidate.x, event.clientY - candidate.y) <=
      thresholdPx
    );
  }

  return {
    pointerDown(event, eligible = true) {
      active.add(event.pointerId);
      candidate =
        active.size === 1 && eligible && event.button === 0
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : undefined;
    },
    pointerMove(event) {
      if (candidate?.id !== event.pointerId) return;
      if (
        !withinThreshold(event) ||
        event.getCoalescedEvents?.().some((sample) => !withinThreshold(sample))
      ) {
        candidate = undefined;
      }
    },
    pointerUp(event) {
      active.delete(event.pointerId);
      if (candidate?.id !== event.pointerId) return;
      const tap = withinThreshold(event);
      candidate = undefined;
      if (tap) onTap(event);
    },
    pointerCancel(event) {
      active.delete(event.pointerId);
      if (candidate?.id === event.pointerId) candidate = undefined;
    },
    pointerLostCapture(event) {
      // The contact stays active until its pointerup or pointercancel arrives.
      if (candidate?.id === event.pointerId) candidate = undefined;
    },
    invalidate() {
      candidate = undefined;
    },
    reset() {
      active.clear();
      candidate = undefined;
    },
  };
}

function copyTriangles(source, triangles) {
  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const array = new attribute.array.constructor(
      triangles.length * 3 * attribute.itemSize,
    );
    const copy = new THREE.BufferAttribute(
      array,
      attribute.itemSize,
      attribute.normalized,
    );
    copy.name = attribute.name;
    copy.setUsage(attribute.usage);
    copy.gpuType = attribute.gpuType;
    triangles.forEach((triangle, index) => {
      for (let vertex = 0; vertex < 3; vertex++) {
        copy.copyAt(index * 3 + vertex, attribute, triangle * 3 + vertex);
      }
    });
    result.setAttribute(name, copy);
  }
  return result;
}

function createHaloTexture() {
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
      // Cubic radial falloff keeps a bright core with smooth edge fade.
      data[offset + 3] = Math.round(falloff * falloff * falloff * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}

/** Creates one non-pickable additive halo sprite centered on a bauble. */
function createHaloSprite({ haloTexture, center, scale, opacity, layersMask }) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTexture,
      color: BASE_COLOR,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sprite.position.copy(center);
  sprite.scale.setScalar(scale);
  sprite.visible = false;
  sprite.layers.mask = layersMask;
  sprite.raycast = () => {};
  return sprite;
}

/**
 * Groups remaining non-extracted triangles belonging to `"Candy"` material slots
 * into connected bauble clusters by quantized vertex position so each red
 * bauble gets matching dual halo sprites.
 */
function extractRemainingCandyClusters(geometry, candyMaterialIndices) {
  if (!candyMaterialIndices.size) return [];
  const position = geometry.getAttribute("position");
  const groups = geometry.groups.length
    ? geometry.groups
    : [{ start: 0, count: position.count, materialIndex: 0 }];

  const candyTriangles = [];
  const vertexToTris = new Map();
  const quantKey = (vIndex) =>
    `${Math.round(position.getX(vIndex) * 1e4)},${Math.round(position.getY(vIndex) * 1e4)},${Math.round(position.getZ(vIndex) * 1e4)}`;

  for (const { start, count, materialIndex } of groups) {
    if (!candyMaterialIndices.has(materialIndex)) continue;
    for (let v = start; v < start + count; v += 3) {
      const triId = candyTriangles.length;
      const keys = [quantKey(v), quantKey(v + 1), quantKey(v + 2)];
      candyTriangles.push({ v, keys });
      for (const k of keys) {
        let list = vertexToTris.get(k);
        if (!list) {
          list = [];
          vertexToTris.set(k, list);
        }
        list.push(triId);
      }
    }
  }

  const visited = new Uint8Array(candyTriangles.length);
  const clusters = [];
  const box = new THREE.Box3();
  const pt = new THREE.Vector3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  for (let i = 0; i < candyTriangles.length; i++) {
    if (visited[i]) continue;
    visited[i] = 1;
    const queue = [i];
    box.makeEmpty();
    for (let q = 0; q < queue.length; q++) {
      const tri = candyTriangles[queue[q]];
      for (let offset = 0; offset < 3; offset++) {
        pt.fromBufferAttribute(position, tri.v + offset);
        box.expandByPoint(pt);
      }
      for (const k of tri.keys) {
        for (const neighbor of vertexToTris.get(k)) {
          if (!visited[neighbor]) {
            visited[neighbor] = 1;
            queue.push(neighbor);
          }
        }
      }
    }
    box.getCenter(center);
    box.getSize(size);
    clusters.push({
      center: center.clone(),
      maxDim: Math.max(size.x, size.y, size.z, 0.1),
      bounds: box.clone(),
      vertices: queue.flatMap((triId) => {
        const first = candyTriangles[triId].v;
        return [first, first + 1, first + 2];
      }),
    });
  }
  return clusters;
}

function createHaloPair({ haloTexture, center, maxDim, layersMask }) {
  const innerBaseScale = maxDim * INNER_HALO_SCALE;
  const outerBaseScale = maxDim * OUTER_HALO_SCALE;
  const inner = createHaloSprite({
    haloTexture,
    center,
    scale: innerBaseScale,
    opacity: INNER_HALO_OPACITY,
    layersMask,
  });
  const outer = createHaloSprite({
    haloTexture,
    center,
    scale: outerBaseScale,
    opacity: OUTER_HALO_OPACITY,
    layersMask,
  });
  return {
    inner,
    outer,
    innerBaseScale,
    outerBaseScale,
    innerOpacity: INNER_HALO_OPACITY,
    outerOpacity: OUTER_HALO_OPACITY,
  };
}

function createCandyShaderModifier(glowUniform) {
  return function useCandyAtlasBrightness(shader) {
    // Retain native UVs and texel brightness while giving all five the same hue treatment.
    shader.uniforms.uGlowBoost = glowUniform;
    shader.fragmentShader =
      "uniform float uGlowBoost;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        [
          "#ifdef USE_MAP",
          "vec4 candyTexel = texture2D(map, vMapUv);",
          "diffuseColor *= vec4(vec3(candyTexel.r / " +
            BASE_COLOR.r.toFixed(8) +
            "), candyTexel.a);",
          "#endif",
          "diffuseColor.rgb *= uGlowBoost;",
        ].join("\n"),
      );
  };
}

function extractSurfaces(toys, layout, glowUniform) {
  const source = toys.geometry;
  if (source.index) throw new Error("Expected nonindexed pack 1 toy geometry.");

  const materials = Array.isArray(toys.material)
    ? toys.material
    : [toys.material];
  const vertexCount = source.getAttribute("position").count;
  const groups = source.groups.length
    ? source.groups
    : [{ start: 0, count: vertexCount, materialIndex: 0 }];
  const triangleMaterials = new Map();
  const remainingTriangles = [];
  const remainingGroups = [];
  const selectedTriangles = new Set();

  for (const { id } of layout.anchors) {
    for (const triangle of layout.surfaces[id].triangleIndices) {
      if (selectedTriangles.has(triangle)) {
        throw new Error("Pack 1 bauble surfaces must have disjoint triangles.");
      }
      selectedTriangles.add(triangle);
    }
  }

  for (const { start, count, materialIndex } of groups) {
    const first = remainingTriangles.length * 3;
    for (let vertex = start; vertex < start + count; vertex += 3) {
      const triangle = vertex / 3;
      if (selectedTriangles.has(triangle)) {
        triangleMaterials.set(triangle, materials[materialIndex]);
      } else {
        remainingTriangles.push(triangle);
      }
    }
    const remaining = remainingTriangles.length * 3 - first;
    if (remaining)
      remainingGroups.push({ start: first, count: remaining, materialIndex });
  }

  const surfaces = layout.anchors.map(({ id }) => {
    const { triangleIndices, materialName } = layout.surfaces[id];
    const nativeMaterial = triangleMaterials.get(triangleIndices[0]);
    if (
      nativeMaterial?.name !== materialName ||
      triangleIndices.some(
        (triangle) => triangleMaterials.get(triangle) !== nativeMaterial,
      )
    ) {
      throw new Error(
        "Missing original " + materialName + " surface for " + id + ".",
      );
    }
    return { id, triangleIndices, nativeMaterial };
  });

  const remaining = copyTriangles(source, remainingTriangles);
  for (const { start, count, materialIndex } of remainingGroups) {
    remaining.addGroup(start, count, materialIndex);
  }

  const unlitByMaterial = new Map();
  const objects = new Map();
  const shaderModifier = createCandyShaderModifier(glowUniform);
  function getUnlitCandyMaterial(nativeMaterial) {
    if (!unlitByMaterial.has(nativeMaterial)) {
      unlitByMaterial.set(
        nativeMaterial,
        new THREE.MeshBasicMaterial({
          color: BASE_COLOR,
          map: nativeMaterial.map,
          side: nativeMaterial.side,
          toneMapped: false,
          transparent: nativeMaterial.transparent,
          opacity: nativeMaterial.opacity,
          alphaTest: nativeMaterial.alphaTest,
        }),
      );
    }
    const material = unlitByMaterial.get(nativeMaterial).clone();
    material.onBeforeCompile = shaderModifier;
    material.userData.glowUniform = glowUniform;
    return material;
  }

  for (const { id, triangleIndices, nativeMaterial } of surfaces) {
    const material = getUnlitCandyMaterial(nativeMaterial);
    const mesh = new THREE.Mesh(
      copyTriangles(source, triangleIndices),
      material,
    );
    mesh.name = id;
    mesh.castShadow = toys.castShadow;
    mesh.layers.mask = toys.layers.mask;
    objects.set(id, mesh);
  }
  for (const baseMat of unlitByMaterial.values()) baseMat.dispose();

  return { objects, remaining, getUnlitCandyMaterial };
}

export function createOrnaments({
  world,
  layout,
  onSelect,
  onTap,
  reducedMotion = false,
}) {
  const { scene, camera, renderer } = world;
  const canvas = renderer.domElement;
  const document = canvas.ownerDocument;
  const toys = scene.getObjectByName(layout.treeMeshNames[1]);
  if (!toys?.isMesh) throw new Error("The pack 1 tree toys mesh is missing.");

  const source = toys.geometry;
  const originalToysMaterial = toys.material;
  const glowUniform = { value: 1 };
  const { objects, remaining, getUnlitCandyMaterial } = extractSurfaces(
    toys,
    layout,
    glowUniform,
  );
  const haloTexture = createHaloTexture();
  toys.geometry = remaining;

  // Replace remaining Candy material slots with the exact unlit BASE_COLOR shader
  // so every red bauble (playable decoy or decorative) shares one red tone.
  const replacedRemainingCandyMaterials = [];
  const candyMaterialIndices = new Set();
  const toysMats = Array.isArray(originalToysMaterial)
    ? originalToysMaterial
    : [originalToysMaterial];
  const updatedToysMats = toysMats.map((mat, index) => {
    if (mat?.name === "Candy") {
      candyMaterialIndices.add(index);
      const unlit = getUnlitCandyMaterial(mat);
      replacedRemainingCandyMaterials.push(unlit);
      return unlit;
    }
    return mat;
  });
  toys.material = Array.isArray(originalToysMaterial)
    ? updatedToysMats
    : updatedToysMats[0];

  const extraHalos = [];
  const extraBaubles = [];
  for (const cluster of extractRemainingCandyClusters(
    remaining,
    candyMaterialIndices,
  )) {
    const pair = createHaloPair({
      haloTexture,
      center: cluster.center,
      maxDim: cluster.maxDim,
      layersMask: toys.layers.mask,
    });
    toys.add(pair.inner, pair.outer);
    extraHalos.push(pair);
    registerBauble(toys, remaining, cluster, [pair.inner, pair.outer]);
  }

  function registerBauble(owner, geometry, cluster, sprites = []) {
    const proxy = new THREE.Object3D();
    proxy.geometry = { boundingBox: cluster.bounds };
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const original = cluster.vertices.map((index) =>
      new THREE.Vector3().fromBufferAttribute(positions, index),
    );
    const originalNormals = normals
      ? cluster.vertices.map((index) =>
          new THREE.Vector3().fromBufferAttribute(normals, index),
        )
      : null;
    const point = new THREE.Vector3();
    extraBaubles.push({
      owner,
      proxy,
      vertices: new Set(cluster.vertices),
      apply(resting = false) {
        cluster.vertices.forEach((index, i) => {
          point.copy(original[i]);
          if (!resting)
            point.applyQuaternion(proxy.quaternion).add(proxy.position);
          positions.setXYZ(index, point.x, point.y, point.z);
          if (normals) {
            point.copy(originalNormals[i]);
            if (!resting) point.applyQuaternion(proxy.quaternion);
            normals.setXYZ(index, point.x, point.y, point.z);
          }
        });
        positions.needsUpdate = true;
        if (normals) normals.needsUpdate = true;
        for (const sprite of sprites)
          sprite.position
            .copy(cluster.center)
            .applyQuaternion(proxy.quaternion)
            .add(proxy.position);
      },
    });
  }

  // Every other tree retains its original colors and materials. Clone only its
  // geometry, so moving a decoration never changes a shared model resource.
  const decorativeTrees = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh || mesh === toys || !/tree.*toys/i.test(mesh.name)) return;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    const indices = new Set(
      materials.flatMap((material, index) =>
        material?.name === "Candy" ? [index] : [],
      ),
    );
    if (!indices.size) return;
    const original = mesh.geometry;
    const geometry = original.index
      ? original.toNonIndexed()
      : original.clone();
    const clusters = extractRemainingCandyClusters(geometry, indices);
    if (!clusters.length) {
      geometry.dispose();
      return;
    }
    mesh.geometry = geometry;
    decorativeTrees.push({ mesh, original, geometry });
    for (const cluster of clusters) registerBauble(mesh, geometry, cluster);
  });

  const idsByObject = new Map();
  const halos = new Map();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  for (const [id, mesh] of objects) {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getCenter(center);
    mesh.geometry.boundingBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.1);
    const pair = createHaloPair({
      haloTexture,
      center,
      maxDim,
      layersMask: mesh.layers.mask,
    });
    mesh.add(pair.inner, pair.outer);
    halos.set(id, pair);
    toys.add(mesh);
    idsByObject.set(mesh, id);
  }
  world.invalidate();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const canPulse =
    !reducedMotion &&
    typeof world.onFrame === "function" &&
    typeof world.setAnimationActive === "function";
  let enabled = false;
  let interactive = true;
  let disposed = false;
  let glowActive = false;
  let pulseElapsed = 0;
  const shakes = new Map();
  const shakeAnimation = Symbol("ornament tap shake");
  const shakeAxis = new THREE.Vector3(0, 0, 1);
  const shakeOffset = new THREE.Vector3();

  function shake(mesh, apply) {
    if (!canPulse) return;
    const previous = shakes.get(mesh);
    if (previous) {
      mesh.position.copy(previous.position);
      mesh.quaternion.copy(previous.quaternion);
    }
    const anchor = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    anchor.y = mesh.geometry.boundingBox.max.y;
    shakes.set(mesh, {
      anchor,
      position: mesh.position.clone(),
      quaternion: mesh.quaternion.clone(),
      elapsed: 0,
      apply,
    });
    world.setAnimationActive(shakeAnimation, true);
  }

  function applyGlowState(active, pulse = 1) {
    glowUniform.value = active ? GLOW_BRIGHTNESS_BOOST * pulse : 1;
    const outerScaleFactor = 1 + 1.25 * (pulse - 1);
    const updatePair = (halo) => {
      halo.inner.visible = active;
      halo.outer.visible = active;
      halo.inner.scale.setScalar(halo.innerBaseScale * (active ? pulse : 1));
      halo.outer.scale.setScalar(
        halo.outerBaseScale * (active ? outerScaleFactor : 1),
      );
      halo.inner.material.opacity = halo.innerOpacity * (active ? pulse : 1);
      halo.outer.material.opacity = halo.outerOpacity * (active ? pulse : 1);
    };
    for (const halo of halos.values()) updatePair(halo);
    for (const halo of extraHalos) updatePair(halo);
  }

  const unsubscribeFrame = canPulse
    ? world.onFrame((deltaSeconds) => {
        if (disposed) return;
        if (!Number.isFinite(deltaSeconds)) return;
        if (glowActive) {
          pulseElapsed += Math.max(0, Math.min(deltaSeconds, 0.5));
          const pulse =
            1 +
            GLOW_PULSE_AMPLITUDE * Math.sin(pulseElapsed * GLOW_PULSE_SPEED);
          applyGlowState(true, pulse);
        }
        for (const [mesh, motion] of shakes) {
          motion.elapsed += Math.max(0, Math.min(deltaSeconds, 0.1));
          const angle =
            0.14 *
            Math.sin(motion.elapsed * 24) *
            Math.exp(-motion.elapsed * 5) *
            Math.max(0, 1 - motion.elapsed / 0.65);
          mesh.quaternion
            .copy(motion.quaternion)
            .multiply(
              new THREE.Quaternion().setFromAxisAngle(shakeAxis, angle),
            );
          mesh.position
            .copy(motion.position)
            .add(
              shakeOffset
                .copy(motion.anchor)
                .applyQuaternion(motion.quaternion),
            );
          mesh.position.sub(
            shakeOffset.copy(motion.anchor).applyQuaternion(mesh.quaternion),
          );
          if (motion.elapsed >= 0.65) {
            mesh.position.copy(motion.position);
            mesh.quaternion.copy(motion.quaternion);
            shakes.delete(mesh);
          }
          motion.apply?.(motion.elapsed >= 0.65);
        }
        world.setAnimationActive(shakeAnimation, shakes.size > 0);
      })
    : null;

  function tap(event) {
    if (disposed || !interactive) return;
    const rect = canvas.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX >= rect.right ||
      event.clientY < rect.top ||
      event.clientY >= rect.bottom
    )
      return;

    ndc.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    );
    scene.updateMatrixWorld();
    camera.updateWorldMatrix(true, false);
    raycaster.layers.mask = camera.layers.mask;
    raycaster.setFromCamera(ndc, camera);

    const visibleMeshes = [];
    scene.traverseVisible((object) => {
      if (object.isMesh) visibleMeshes.push(object);
    });
    const firstVisibleHit = raycaster
      .intersectObjects(visibleMeshes, false)
      .find((hit) => {
        const material = Array.isArray(hit.object.material)
          ? hit.object.material[hit.face.materialIndex]
          : hit.object.material;
        if (
          !material?.visible ||
          (material.transparent && material.opacity <= 0)
        )
          return false;
        const clipZ = projected.copy(hit.point).project(camera).z;
        return clipZ >= -1 && clipZ <= 1;
      });

    const id = idsByObject.get(firstVisibleHit?.object);
    if (id !== undefined) {
      shake(firstVisibleHit.object);
      onTap?.(id);
      if (enabled) onSelect(id);
    } else if (firstVisibleHit) {
      const extra = extraBaubles.find(
        (bauble) =>
          bauble.owner === firstVisibleHit.object &&
          bauble.vertices.has(firstVisibleHit.faceIndex * 3),
      );
      if (extra) {
        shake(extra.proxy, extra.apply);
        onTap?.(null);
        if (enabled) onSelect(null);
      }
    }
  }

  const tracker = createTapTracker({ onTap: tap });
  function pointerDown(event) {
    tracker.pointerDown(
      event,
      !disposed && interactive && event.target === canvas,
    );
  }
  // Observe the whole gesture, including other touches and releases outside the canvas.
  document.addEventListener("pointerdown", pointerDown, true);
  document.addEventListener("pointermove", tracker.pointerMove, true);
  document.addEventListener("pointerup", tracker.pointerUp, true);
  document.addEventListener("pointercancel", tracker.pointerCancel, true);
  canvas.addEventListener("lostpointercapture", tracker.pointerLostCapture);
  document.defaultView?.addEventListener("blur", tracker.reset);

  return {
    setTarget(id) {
      if (disposed) return;
      for (const [objectId, mesh] of objects) {
        const color = objectId === id ? TARGET_COLOR : BASE_COLOR;
        mesh.material.color.copy(color);
        const halo = halos.get(objectId);
        if (halo) {
          halo.inner.material.color.copy(color);
          halo.outer.material.color.copy(color);
        }
      }
      world.invalidate();
    },
    setGlow(value) {
      if (disposed) return;
      glowActive = Boolean(value);
      pulseElapsed = 0;
      applyGlowState(glowActive, 1);
      if (canPulse) {
        world.setAnimationActive(GLOW_PULSE_ANIM, glowActive);
      }
      world.invalidate();
    },
    setEnabled(value) {
      enabled = !disposed && value;
      if (!enabled) tracker.invalidate();
    },
    setInteractive(value) {
      interactive = !disposed && Boolean(value);
      if (!interactive) tracker.invalidate();
    },
    getObject(id) {
      return objects.get(id);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      interactive = false;
      glowActive = false;
      if (canPulse) {
        world.setAnimationActive(GLOW_PULSE_ANIM, false);
        world.setAnimationActive(shakeAnimation, false);
      }
      shakes.clear();
      extraBaubles.length = 0;
      unsubscribeFrame?.();
      tracker.reset();
      document.removeEventListener("pointerdown", pointerDown, true);
      document.removeEventListener("pointermove", tracker.pointerMove, true);
      document.removeEventListener("pointerup", tracker.pointerUp, true);
      document.removeEventListener(
        "pointercancel",
        tracker.pointerCancel,
        true,
      );
      canvas.removeEventListener(
        "lostpointercapture",
        tracker.pointerLostCapture,
      );
      document.defaultView?.removeEventListener("blur", tracker.reset);
      for (const { inner, outer } of halos.values()) {
        inner.removeFromParent();
        outer.removeFromParent();
        inner.material.dispose();
        outer.material.dispose();
      }
      halos.clear();
      for (const { inner, outer } of extraHalos) {
        inner.removeFromParent();
        outer.removeFromParent();
        inner.material.dispose();
        outer.material.dispose();
      }
      extraHalos.length = 0;
      haloTexture.dispose();
      for (const mesh of objects.values()) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      objects.clear();
      idsByObject.clear();
      toys.material = originalToysMaterial;
      for (const mat of replacedRemainingCandyMaterials) mat.dispose();
      replacedRemainingCandyMaterials.length = 0;
      toys.geometry = source;
      remaining.dispose();
      for (const { mesh, original, geometry } of decorativeTrees) {
        mesh.geometry = original;
        geometry.dispose();
      }
      decorativeTrees.length = 0;
      world.invalidate();
    },
  };
}
