import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createMinigamePrompt } from "../src/minigame-prompt.js";
import { createOrnaments, createTapTracker } from "../src/ornaments.js";

function pointer(pointerId, clientX = 110, clientY = 120, button = 0) {
  return { pointerId, clientX, clientY, button };
}

function canvasEvent(canvas, type, details) {
  canvas.dispatchEvent(Object.assign(new Event(type), details));
}

function fixture({
  withPulse = false,
  reducedMotion = false,
  extraCandy = false,
  withOtherTree = false,
} = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0.5, 0, 8);
  const canvas = new EventTarget();
  canvas.ownerDocument = canvas;
  canvas.getBoundingClientRect = () => ({
    left: 10,
    top: 20,
    right: 210,
    bottom: 220,
    width: 200,
    height: 200,
  });

  const front = new THREE.SphereGeometry(0.65, 12, 8).toNonIndexed();
  const rear = front.clone().translate(0, 0, -2);
  const garland = front.clone().translate(extraCandy ? 1.8 : 3, 0, 0);
  const geometry = mergeGeometries([front, rear, garland], true);
  // A single Candy group contains both native baubles.
  geometry.groups[0].count += geometry.groups[1].count;
  geometry.groups.splice(1, 1);
  geometry.groups[1].materialIndex = 1;
  const candy = new THREE.MeshStandardMaterial({
    name: "Candy",
    color: "#b62236",
    map: new THREE.Texture(),
  });
  const garlandMaterial = new THREE.MeshStandardMaterial({
    name: extraCandy ? "Candy" : "Garland",
  });
  const toys = new THREE.Mesh(geometry, [candy, garlandMaterial]);
  toys.name = "toys";
  toys.position.x = 0.5;
  scene.add(toys);
  let otherTree;
  if (withOtherTree) {
    otherTree = new THREE.Mesh(
      front.clone(),
      new THREE.MeshStandardMaterial({ name: "Candy", color: "#b62236" }),
    );
    otherTree.name = "Christmass_tree_outdoor_002_toys.001";
    otherTree.position.set(2.3, 0, 0);
    scene.add(otherTree);
  }
  const triangleCount = front.getAttribute("position").count / 3;
  const indices = (start) =>
    Array.from({ length: triangleCount }, (_, i) => start + i);
  const layout = {
    treeMeshNames: ["tree", "toys"],
    anchors: [
      { id: "front", position: [0, 0, 0] },
      { id: "rear", position: [0, 0, -2] },
    ],
    surfaces: {
      front: { materialName: "Candy", triangleIndices: indices(0) },
      rear: { materialName: "Candy", triangleIndices: indices(triangleCount) },
    },
  };
  const selected = [];
  const tapped = [];
  const frameCallbacks = new Set();
  const activeAnimations = new Set();
  let invalidations = 0;
  const world = {
    scene,
    camera,
    renderer: { domElement: canvas },
    invalidate() {
      invalidations += 1;
    },
  };
  if (withPulse) {
    Object.defineProperties(world, {
      onFrame: {
        value(cb) {
          frameCallbacks.add(cb);
          return () => frameCallbacks.delete(cb);
        },
      },
      setAnimationActive: {
        value(key, active) {
          if (active) activeAnimations.add(key);
          else activeAnimations.delete(key);
        },
      },
      step: {
        value(dt) {
          for (const cb of frameCallbacks) cb(dt);
        },
      },
      activeCount: {
        get() {
          return activeAnimations.size;
        },
      },
      frameSubscriberCount: {
        get() {
          return frameCallbacks.size;
        },
      },
      invalidations: {
        get() {
          return invalidations;
        },
      },
    });
  }
  const ornaments = createOrnaments({
    world,
    layout,
    reducedMotion,
    onSelect: (id) => selected.push(id),
    onTap: (id) => tapped.push(id),
  });
  ornaments.setEnabled(true);

  function tap(x = 110, y = 120, button = 0) {
    canvasEvent(canvas, "pointerdown", pointer(1, x, y, button));
    canvasEvent(canvas, "pointerup", pointer(1, x, y, button));
  }

  return {
    otherTree,
    tapped,
    canvas,
    candy,
    garlandMaterial,
    geometry,
    garland,
    ornaments,
    scene,
    selected,
    tap,
    toys,
    world,
  };
}

for (const target of ["front", "rear"]) {
  test(`tapping a ${target === "front" ? "correct" : "wrong"} bauble shakes around its own anchor and settles after selection disables`, () => {
    const { ornaments, world, tap } = fixture({ withPulse: true });
    ornaments.setTarget(target);
    const mesh = ornaments.getObject("front");
    const position = mesh.position.clone();
    const quaternion = mesh.quaternion.clone();
    tap();
    world.step(0.05);
    assert.ok(mesh.quaternion.angleTo(quaternion) > 0.01);
    assert.ok(mesh.position.distanceTo(position) > 0.001);
    ornaments.setEnabled(false);
    for (let i = 0; i < 8; i++) world.step(0.1);
    assert.ok(mesh.position.distanceTo(position) < 1e-9);
    assert.ok(mesh.quaternion.angleTo(quaternion) < 1e-9);
    assert.equal(world.activeCount, 0);
    ornaments.dispose();
  });
}

test("baubles still shake when game selection is off, but modal interaction blocking stops new taps", () => {
  const { ornaments, world, tap, selected, tapped } = fixture({
    withPulse: true,
  });
  ornaments.setEnabled(false);
  const mesh = ornaments.getObject("front");
  tap();
  world.step(0.05);
  assert.ok(Math.abs(mesh.rotation.z) > 0.01);
  assert.deepEqual(selected, []);
  assert.deepEqual(tapped, ["front"]);
  for (let i = 0; i < 8; i++) world.step(0.1);
  ornaments.setInteractive(false);
  tap();
  world.step(0.05);
  assert.ok(Math.abs(mesh.rotation.z) < 1e-9);
  assert.deepEqual(tapped, ["front"]);
  ornaments.dispose();
});

test("a bauble on another tree shakes outside the game and releases its cloned geometry", () => {
  const { ornaments, world, tap, selected, tapped, otherTree } = fixture({
    withPulse: true,
    withOtherTree: true,
  });
  ornaments.setEnabled(false);
  const clone = otherTree.geometry;
  const positions = Array.from(clone.getAttribute("position").array);
  const material = otherTree.material;
  tap(172, 120);
  world.step(0.05);
  assert.notDeepEqual(
    Array.from(clone.getAttribute("position").array),
    positions,
  );
  assert.deepEqual(selected, []);
  assert.deepEqual(tapped, [null]);
  assert.equal(otherTree.material, material);
  for (let i = 0; i < 8; i++) world.step(0.1);
  assert.deepEqual(Array.from(clone.getAttribute("position").array), positions);
  let released = 0;
  clone.addEventListener("dispose", () => released++);
  ornaments.dispose();
  assert.notEqual(otherTree.geometry, clone);
  assert.deepEqual(
    Array.from(otherTree.geometry.getAttribute("position").array),
    positions,
  );
  assert.equal(released, 1);
});

test("a decorative bauble also shakes without moving the rest of the tree or selecting a target", () => {
  const { ornaments, world, tap, toys, selected } = fixture({
    withPulse: true,
    extraCandy: true,
  });
  const attribute = toys.geometry.getAttribute("position");
  const original = Array.from(attribute.array);
  const position = toys.position.clone();
  ornaments.setTarget("front");
  tap(172, 120);
  assert.deepEqual(selected, [null]);
  world.step(0.05);
  assert.notDeepEqual(Array.from(attribute.array), original);
  assert.ok(toys.position.equals(position));
  for (let i = 0; i < 8; i++) world.step(0.1);
  assert.deepEqual(Array.from(attribute.array), original);
  assert.equal(world.activeCount, 0);
  ornaments.dispose();
});

function addBlocker(scene) {
  const blocker = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 0.2),
    new THREE.MeshBasicMaterial(),
  );
  blocker.position.set(0.5, 0, 2);
  scene.add(blocker);
  return blocker;
}

test("an unobstructed native bauble is selected by its actual triangles", () => {
  const { ornaments, selected, tap } = fixture();
  ornaments.getObject("rear").visible = false;
  tap();
  assert.deepEqual(selected, ["front"]);
});

test("a nearer scene box occludes the baubles", () => {
  const { scene, selected, tap } = fixture();
  addBlocker(scene);
  tap();
  assert.deepEqual(selected, []);
});

test("overlapping baubles report the front visible surface regardless of target", () => {
  const { ornaments, selected, tap } = fixture();
  ornaments.setTarget("rear");
  tap();
  assert.deepEqual(selected, ["front"]);
});

test("an invisible bauble is skipped while picking the visible bauble behind it", () => {
  const { ornaments, selected, tap } = fixture();
  ornaments.getObject("front").visible = false;
  tap();
  assert.deepEqual(selected, ["rear"]);
});

test("a mesh beneath a hidden group does not occlude visible baubles", () => {
  const { scene, selected, tap } = fixture();
  const group = new THREE.Group();
  group.visible = false;
  group.add(addBlocker(scene));
  scene.add(group);
  tap();
  assert.deepEqual(selected, ["front"]);
});

test("a blocker clipped by the camera near plane does not occlude a bauble", () => {
  const { scene, selected, tap } = fixture();
  const blocker = addBlocker(scene);
  blocker.position.z = 7.94;
  blocker.scale.z = 0.2;
  tap();
  assert.deepEqual(selected, ["front"]);
});

test("disabled ornaments and non-primary mouse buttons do not select", () => {
  const { ornaments, selected, tap } = fixture();
  tap(110, 120, 2);
  ornaments.setEnabled(false);
  tap();
  assert.deepEqual(selected, []);
});

test("a captured pointerup outside the canvas rectangle does not select", () => {
  const { canvas, ornaments, selected } = fixture();
  // The edge point overlaps the visible bauble silhouette.
  ornaments.getObject("front").position.x = 2.9;
  canvasEvent(canvas, "pointerdown", pointer(1, 208, 120));
  canvasEvent(canvas, "pointerup", pointer(1, 211, 120));
  assert.deepEqual(selected, []);
});

test("extracting play surfaces retains native positions, UVs and the original Garland group", () => {
  const { garland, garlandMaterial, geometry, ornaments, toys } = fixture();
  const played = ornaments.getObject("front").geometry;
  for (const attribute of ["position", "normal", "uv"]) {
    const extracted = played.getAttribute(attribute).array;
    assert.deepEqual(
      extracted,
      geometry.getAttribute(attribute).array.slice(0, extracted.length),
    );
  }
  assert.deepEqual(
    toys.geometry.getAttribute("position").array,
    garland.getAttribute("position").array,
  );
  assert.deepEqual(toys.geometry.groups, [
    {
      start: 0,
      count: garland.getAttribute("position").count,
      materialIndex: 1,
    },
  ]);
  assert.equal(toys.material[1], garlandMaterial);
});

test("every play surface keeps its own unlit material and uses a consistent target hue", () => {
  const { candy, ornaments } = fixture();
  const front = ornaments.getObject("front").material;
  const rear = ornaments.getObject("rear").material;
  const base = front.color.clone();
  assert.equal(front.isMeshBasicMaterial, true);
  assert.equal(front.toneMapped, false);
  assert.equal(front.map, candy.map);
  assert.notEqual(front, rear);
  assert.notEqual(front, candy);
  assert.ok(rear.color.equals(base));

  ornaments.setTarget("front");
  const target = front.color.clone();
  assert.ok(!target.equals(base));
  assert.ok(rear.color.equals(base));
  ornaments.setTarget("rear");
  assert.ok(front.color.equals(base));
  assert.ok(rear.color.equals(target));
  ornaments.setTarget(null);
  assert.ok(rear.color.equals(base));
  assert.equal(candy.color.getHexString(), "b62236");
});

test("dispose restores the source geometry and releases only the extracted resources", () => {
  const { candy, geometry, ornaments, selected, tap, toys } = fixture();
  const front = ornaments.getObject("front");
  const resources = [front.geometry, front.material, toys.geometry];
  const disposed = [];
  for (const resource of [...resources, geometry, candy.map, candy]) {
    resource.addEventListener("dispose", () => disposed.push(resource));
  }

  ornaments.dispose();
  ornaments.dispose();
  tap();
  assert.deepEqual(new Set(disposed), new Set(resources));
  assert.equal(disposed.length, resources.length);
  assert.equal(front.parent, null);
  assert.equal(toys.geometry, geometry);
  assert.deepEqual(selected, []);
});

for (const { name, steps, selected } of [
  {
    name: "a tap accepts displacement of six CSS pixels",
    steps: [
      ["Down", 1],
      ["Move", 1, 114],
      ["Up", 1, 116],
    ],
    selected: [1],
  },
  {
    name: "moving farther than six pixels invalidates a tap even after returning",
    steps: [
      ["Down", 1],
      ["Move", 1, 115, 125],
      ["Up", 1],
    ],
    selected: [],
  },
  {
    name: "a far pointerup rejects a tap without intervening move events",
    steps: [
      ["Down", 1],
      ["Up", 1, 117],
    ],
    selected: [],
  },
  {
    name: "pointercancel clears the pending tap",
    steps: [
      ["Down", 1],
      ["Cancel", 1],
      ["Up", 1],
    ],
    selected: [],
  },
  {
    name: "a pointerup from a different pointer cannot select",
    steps: [
      ["Down", 1],
      ["Up", 2],
    ],
    selected: [],
  },
  {
    name: "a second pointer blocks selection until every pointer has left",
    steps: [
      ["Down", 1],
      ["Down", 2],
      ["Up", 2],
      ["Down", 3],
      ["Cancel", 3],
      ["Up", 1],
      ["Down", 4],
      ["Up", 4],
    ],
    selected: [4],
  },
]) {
  test(name, () => {
    const events = [];
    const tracker = createTapTracker({
      thresholdPx: 6,
      onTap: (event) => events.push(event.pointerId),
    });
    for (const [type, ...details] of steps)
      tracker["pointer" + type](pointer(...details));
    assert.deepEqual(events, selected);
  });
}

test("disabling selection invalidates a tap already in progress", () => {
  const { canvas, ornaments, selected } = fixture();
  canvasEvent(canvas, "pointerdown", pointer(1));
  ornaments.setEnabled(false);
  ornaments.setEnabled(true);
  canvasEvent(canvas, "pointerup", pointer(1));
  assert.deepEqual(selected, []);
});

test("losing pointer capture keeps a held pinch contact active until release", () => {
  const { canvas, selected, tap } = fixture();
  canvasEvent(canvas, "pointerdown", pointer(1));
  canvasEvent(canvas, "pointerdown", pointer(2));
  canvasEvent(canvas, "lostpointercapture", pointer(1));
  canvasEvent(canvas, "pointerup", pointer(2));
  canvasEvent(canvas, "pointerdown", pointer(3));
  canvasEvent(canvas, "pointerup", pointer(3));
  assert.deepEqual(selected, []);

  canvasEvent(canvas, "pointerup", pointer(1));
  tap();
  assert.deepEqual(selected, ["front"]);
});

test("a coalesced pointer move rejects a drag that returned to its starting point", () => {
  const { canvas, selected } = fixture();
  canvasEvent(canvas, "pointerdown", pointer(1));
  canvasEvent(canvas, "pointermove", {
    ...pointer(1),
    getCoalescedEvents: () => [pointer(1, 117), pointer(1)],
  });
  canvasEvent(canvas, "pointerup", pointer(1));
  assert.deepEqual(selected, []);
});

test("setGlow(true) boosts bauble glow to 1.65 and reveals dual matching color halos while keeping target distinct", () => {
  const { ornaments } = fixture();
  const front = ornaments.getObject("front");
  const rear = ornaments.getObject("rear");
  const frontHalos = front.children.filter((child) => child.isSprite);
  const rearHalos = rear.children.filter((child) => child.isSprite);

  assert.equal(frontHalos.length, 2, "front bauble should have 2 halo sprites");
  assert.equal(rearHalos.length, 2, "rear bauble should have 2 halo sprites");

  const [frontInner, frontOuter] = frontHalos.sort(
    (a, b) => a.scale.x - b.scale.x,
  );
  const [rearInner, rearOuter] = rearHalos.sort(
    (a, b) => a.scale.x - b.scale.x,
  );

  for (const sprite of [...frontHalos, ...rearHalos]) {
    assert.equal(sprite.visible, false);
    assert.equal(sprite.material.blending, THREE.AdditiveBlending);
    assert.equal(sprite.material.depthWrite, false);
    assert.equal(sprite.material.toneMapped, false);
    assert.notEqual(sprite.raycast, THREE.Sprite.prototype.raycast);
    const hits = [];
    sprite.raycast({}, hits);
    assert.equal(hits.length, 0);
  }

  const haloTexture = frontInner.material.map;
  assert.equal(frontOuter.material.map, haloTexture);
  assert.equal(haloTexture.image.width, 64);
  assert.equal(haloTexture.image.height, 64);
  const centerIdx = (32 * 64 + 32) * 4;
  const edgeIdx = 0;
  assert.equal(haloTexture.image.data[centerIdx], 255);
  assert.equal(haloTexture.image.data[centerIdx + 1], 255);
  assert.equal(haloTexture.image.data[centerIdx + 2], 255);
  assert.ok(haloTexture.image.data[centerIdx + 3] > 230);
  assert.equal(haloTexture.image.data[edgeIdx + 3], 0);

  assert.equal(front.material.userData.glowUniform.value, 1);

  ornaments.setTarget("front");
  const baseColor = rear.material.color.clone();
  const targetColor = front.material.color.clone();
  assert.ok(!targetColor.equals(baseColor));

  ornaments.setGlow(true);
  assert.equal(front.material.userData.glowUniform.value, 1.65);
  for (const sprite of [...frontHalos, ...rearHalos]) {
    assert.equal(sprite.visible, true);
  }
  assert.ok(frontInner.material.color.equals(targetColor));
  assert.ok(frontOuter.material.color.equals(targetColor));
  assert.ok(rearInner.material.color.equals(baseColor));
  assert.ok(rearOuter.material.color.equals(baseColor));
  assert.ok(front.material.color.equals(targetColor));
  assert.ok(rear.material.color.equals(baseColor));
  assert.ok(frontOuter.scale.x > frontInner.scale.x);
  assert.ok(frontInner.material.opacity > frontOuter.material.opacity);

  ornaments.setGlow(false);
  assert.equal(front.material.userData.glowUniform.value, 1);
  for (const sprite of [...frontHalos, ...rearHalos]) {
    assert.equal(sprite.visible, false);
  }
});

test("setGlow(true) pulses glowUniform and both halos identically across target and decoy baubles", () => {
  const { ornaments, world } = fixture({
    withPulse: true,
    reducedMotion: false,
  });
  const front = ornaments.getObject("front");
  const rear = ornaments.getObject("rear");
  const [frontInner, frontOuter] = front.children
    .filter((child) => child.isSprite)
    .sort((a, b) => a.scale.x - b.scale.x);
  const [rearInner, rearOuter] = rear.children
    .filter((child) => child.isSprite)
    .sort((a, b) => a.scale.x - b.scale.x);

  const innerBaseScale = frontInner.scale.x;
  const outerBaseScale = frontOuter.scale.x;
  const rearInnerBaseScale = rearInner.scale.x;
  const rearOuterBaseScale = rearOuter.scale.x;
  const innerBaseOpacity = frontInner.material.opacity;
  const outerBaseOpacity = frontOuter.material.opacity;

  assert.equal(world.activeCount, 0);
  ornaments.setTarget("front");
  ornaments.setGlow(true);
  assert.equal(world.activeCount, 1);
  assert.equal(front.material.userData.glowUniform.value, 1.65);

  world.step(0.25);
  world.step(0.25);
  const expectedPulse = 1 + 0.08 * Math.sin(0.5 * 2.4);
  assert.ok(
    Math.abs(front.material.userData.glowUniform.value - 1.65 * expectedPulse) <
      1e-6,
  );
  assert.equal(
    front.material.userData.glowUniform.value,
    rear.material.userData.glowUniform.value,
  );

  // Target and decoy receive identical scale and opacity modulation.
  assert.ok(
    Math.abs(frontInner.scale.x / innerBaseScale - expectedPulse) < 1e-6,
  );
  assert.ok(
    Math.abs(
      frontInner.scale.x / innerBaseScale -
        rearInner.scale.x / rearInnerBaseScale,
    ) < 1e-9,
  );
  assert.ok(
    Math.abs(
      frontOuter.scale.x / outerBaseScale -
        rearOuter.scale.x / rearOuterBaseScale,
    ) < 1e-9,
  );
  assert.notEqual(frontOuter.scale.x, outerBaseScale);
  assert.equal(frontInner.material.opacity, rearInner.material.opacity);
  assert.equal(frontOuter.material.opacity, rearOuter.material.opacity);
  assert.notEqual(frontInner.material.opacity, innerBaseOpacity);
  assert.notEqual(frontOuter.material.opacity, outerBaseOpacity);

  ornaments.setGlow(false);
  assert.equal(world.activeCount, 0);
  assert.equal(front.material.userData.glowUniform.value, 1);
  assert.equal(frontInner.scale.x, innerBaseScale);
  assert.equal(frontOuter.scale.x, outerBaseScale);
  assert.equal(frontInner.material.opacity, innerBaseOpacity);
  assert.equal(frontOuter.material.opacity, outerBaseOpacity);

  // Stepping after glow is turned off does not re-apply pulse.
  world.step(0.3);
  assert.equal(front.material.userData.glowUniform.value, 1);
  assert.equal(frontInner.visible, false);
});

test("with reducedMotion: true, setGlow(true) sets glowUniform to 1.65 without activating pulse animation", () => {
  const { ornaments, world } = fixture({
    withPulse: true,
    reducedMotion: true,
  });
  const front = ornaments.getObject("front");
  const [frontInner, frontOuter] = front.children
    .filter((child) => child.isSprite)
    .sort((a, b) => a.scale.x - b.scale.x);
  const innerBaseScale = frontInner.scale.x;
  const outerBaseScale = frontOuter.scale.x;

  ornaments.setGlow(true);
  assert.equal(front.material.userData.glowUniform.value, 1.65);
  assert.equal(world.activeCount, 0);
  assert.equal(frontInner.visible, true);
  assert.equal(frontOuter.visible, true);

  world.step(0.5);
  assert.equal(front.material.userData.glowUniform.value, 1.65);
  assert.equal(frontInner.scale.x, innerBaseScale);
  assert.equal(frontOuter.scale.x, outerBaseScale);
});

test("dispose() removes both halo sprites, disposes sprite materials and haloTexture, and unsubscribes onFrame", () => {
  const { ornaments, world } = fixture({
    withPulse: true,
    reducedMotion: false,
  });
  const front = ornaments.getObject("front");
  const rear = ornaments.getObject("rear");
  const sprites = [
    ...front.children.filter((c) => c.isSprite),
    ...rear.children.filter((c) => c.isSprite),
  ];
  assert.equal(sprites.length, 4);
  const haloTexture = sprites[0].material.map;

  const disposedResources = [];
  for (const sprite of sprites) {
    sprite.material.addEventListener("dispose", () =>
      disposedResources.push(sprite.material),
    );
  }
  haloTexture.addEventListener("dispose", () =>
    disposedResources.push(haloTexture),
  );

  ornaments.setGlow(true);
  assert.equal(world.activeCount, 1);
  assert.equal(world.frameSubscriberCount, 1);

  ornaments.dispose();
  assert.equal(world.activeCount, 0);
  assert.equal(world.frameSubscriberCount, 0);
  for (const sprite of sprites) {
    assert.equal(sprite.parent, null);
  }
  assert.equal(disposedResources.length, 5);
  assert.equal(new Set(disposedResources).size, 5);

  world.step(0.5);
});

function createMockPromptRoot() {
  const doc = new EventTarget();
  doc.createElement = (tagName) => {
    const el = new EventTarget();
    el.tagName = tagName.toUpperCase();
    el.ownerDocument = doc;
    el.children = [];
    el.parentNode = null;
    const classes = new Set();
    el.classList = {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      contains: (n) => classes.has(n),
    };
    el.hidden = false;
    el.textContent = "";
    el.type = "";
    el.lang = "";
    el.append = (...nodes) => {
      for (const node of nodes) {
        node.parentNode = el;
        el.children.push(node);
      }
    };
    el.remove = () => {
      if (!el.parentNode) return;
      el.parentNode.children = el.parentNode.children.filter(
        (child) => child !== el,
      );
      el.parentNode = null;
    };
    return el;
  };
  return doc.createElement("div");
}

test("createMinigamePrompt reveals the button after delayMs and triggers onStart on click", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const root = createMockPromptRoot();
  let starts = 0;
  const prompt = createMinigamePrompt({
    root,
    delayMs: 10000,
    onStart() {
      starts += 1;
    },
  });

  const button = root.children[0];
  assert.ok(button);
  assert.equal(button.hidden, true);
  assert.equal(button.lang, "en");
  assert.equal(button.textContent, "Play mini-game");

  prompt.arm();
  t.mock.timers.tick(9999);
  assert.equal(button.hidden, true);

  t.mock.timers.tick(1);
  assert.equal(button.hidden, false);

  button.dispatchEvent(new Event("click"));
  assert.equal(starts, 1);
  assert.equal(button.hidden, true);

  prompt.dispose();
});

test("createMinigamePrompt hide() and dispose() cancel pending timers", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const root = createMockPromptRoot();
  let starts = 0;
  const prompt = createMinigamePrompt({
    root,
    delayMs: 10000,
    onStart() {
      starts += 1;
    },
  });
  const button = root.children[0];

  prompt.arm();
  t.mock.timers.tick(5000);
  prompt.hide();
  t.mock.timers.tick(6000);
  assert.equal(button.hidden, true);

  prompt.arm();
  t.mock.timers.tick(5000);
  prompt.dispose();
  t.mock.timers.tick(6000);
  assert.equal(root.children.length, 0);
  button.dispatchEvent(new Event("click"));
  assert.equal(starts, 0);
});

test("remaining un-extracted Candy baubles share unlit BASE_COLOR glow and dual halos without mutating original material", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0, 8);
  const canvas = new EventTarget();
  canvas.ownerDocument = canvas;
  canvas.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    right: 200,
    bottom: 200,
    width: 200,
    height: 200,
  });

  const front = new THREE.SphereGeometry(0.5, 10, 6).toNonIndexed();
  const rear = front.clone().translate(0, 0, -2);
  const ambientCandy = front.clone().translate(-1.5, 0.8, 0);
  const garland = front.clone().translate(2, 0, 0);
  const geometry = mergeGeometries([front, rear, ambientCandy, garland], true);
  geometry.groups[0].count +=
    geometry.groups[1].count + geometry.groups[2].count;
  geometry.groups.splice(1, 2);
  geometry.groups[1].materialIndex = 1;

  const candy = new THREE.MeshStandardMaterial({
    name: "Candy",
    color: "#b62236",
  });
  const garlandMaterial = new THREE.MeshStandardMaterial({ name: "Garland" });
  const originalMaterials = [candy, garlandMaterial];
  const toys = new THREE.Mesh(geometry, originalMaterials);
  toys.name = "toys";
  scene.add(toys);

  const triCount = front.getAttribute("position").count / 3;
  const indices = (start) =>
    Array.from({ length: triCount }, (_, i) => start + i);
  const layout = {
    treeMeshNames: ["tree", "toys"],
    anchors: [
      { id: "front", position: [0, 0, 0] },
      { id: "rear", position: [0, 0, -2] },
    ],
    surfaces: {
      front: { materialName: "Candy", triangleIndices: indices(0) },
      rear: { materialName: "Candy", triangleIndices: indices(triCount) },
    },
  };

  const frameCallbacks = new Set();
  const ornaments = createOrnaments({
    world: {
      scene,
      camera,
      renderer: { domElement: canvas },
      invalidate() {},
      onFrame(cb) {
        frameCallbacks.add(cb);
        return () => frameCallbacks.delete(cb);
      },
      setAnimationActive() {},
    },
    layout,
    onSelect() {},
    reducedMotion: false,
  });

  const frontMesh = ornaments.getObject("front");
  assert.notEqual(toys.material, originalMaterials);
  assert.equal(toys.material[1], garlandMaterial);
  assert.equal(toys.material[0].isMeshBasicMaterial, true);
  assert.equal(toys.material[0].toneMapped, false);
  assert.ok(toys.material[0].color.equals(frontMesh.material.color));
  assert.equal(
    toys.material[0].userData.glowUniform,
    frontMesh.material.userData.glowUniform,
  );
  assert.equal(candy.color.getHexString(), "b62236");

  const extraSprites = toys.children.filter((child) => child.isSprite);
  assert.equal(extraSprites.length, 2);
  assert.equal(extraSprites[0].visible, false);
  assert.equal(extraSprites[1].visible, false);
  assert.deepEqual(extraSprites[0].raycast(), undefined);

  ornaments.setTarget("front");
  assert.ok(
    toys.material[0].color.equals(ornaments.getObject("rear").material.color),
  );
  assert.ok(extraSprites[0].material.color.equals(toys.material[0].color));
  assert.ok(extraSprites[1].material.color.equals(toys.material[0].color));

  ornaments.setGlow(true);
  assert.equal(extraSprites[0].visible, true);
  assert.equal(extraSprites[1].visible, true);
  const baseOpacity = extraSprites[0].material.opacity;
  for (const cb of frameCallbacks) cb(Math.PI / (2 * 2.4));
  assert.ok(extraSprites[0].material.opacity > baseOpacity);

  ornaments.setGlow(false);
  assert.equal(extraSprites[0].visible, false);
  assert.equal(extraSprites[1].visible, false);

  ornaments.dispose();
  assert.equal(toys.material, originalMaterials);
  assert.equal(toys.children.filter((child) => child.isSprite).length, 0);
});
