import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  createTreeHighlight,
  getLanternFlickerFactor,
  getMoodTargets,
} from "../src/world.js";

test("getMoodTargets returns exact presets for warm, spotlight, and swell", () => {
  const warm = getMoodTargets("warm");
  const spot = getMoodTargets("spotlight");
  const swell = getMoodTargets("swell");

  assert.deepEqual(warm, {
    hemiIntensity: 0.85,
    keyIntensity: 1.15,
    rimIntensity: 0.55,
    warmPointIntensity: 36,
    lanternSpotIntensity: 34,
    treeSpotIntensity: 0,
  });

  assert.deepEqual(spot, {
    hemiIntensity: 0.25,
    keyIntensity: 0.28,
    rimIntensity: 0.25,
    warmPointIntensity: 6,
    lanternSpotIntensity: 18,
    treeSpotIntensity: 52,
  });
  assert.ok(spot.hemiIntensity < warm.hemiIntensity * 0.35);
  assert.ok(spot.keyIntensity < warm.keyIntensity * 0.35);
  assert.ok(spot.treeSpotIntensity > 40);

  assert.deepEqual(swell, {
    hemiIntensity: 1.15,
    keyIntensity: 1.4,
    rimIntensity: 0.65,
    warmPointIntensity: 75,
    lanternSpotIntensity: 48,
    treeSpotIntensity: 12,
  });
  assert.ok(swell.warmPointIntensity > warm.warmPointIntensity);
  assert.ok(swell.lanternSpotIntensity > warm.lanternSpotIntensity);

  assert.throws(() => getMoodTargets("invalid"), RangeError);
});

test("getLanternFlickerFactor returns safe clamped values and varies across time and seeds", () => {
  assert.equal(getLanternFlickerFactor(NaN, 1), 1);
  assert.equal(getLanternFlickerFactor(Infinity, 2), 1);
  assert.equal(getLanternFlickerFactor(1, NaN), 1);
  assert.equal(getLanternFlickerFactor(1, -Infinity), 1);

  const negativeTime = getLanternFlickerFactor(-5);
  assert.ok(Number.isFinite(negativeTime));
  assert.ok(negativeTime >= 0.78 && negativeTime <= 1.22);

  const samplesA = [];
  const samplesB = [];
  for (let i = 0; i < 60; i++) {
    const t = i * 0.15;
    const a = getLanternFlickerFactor(t, 0);
    const b = getLanternFlickerFactor(t, 2.3);
    assert.ok(a >= 0.78 && a <= 1.22);
    assert.ok(b >= 0.78 && b <= 1.22);
    samplesA.push(a);
    samplesB.push(b);
  }

  const minA = Math.min(...samplesA);
  const maxA = Math.max(...samplesA);
  assert.ok(
    maxA - minA > 0.05,
    `Expected dynamic variation > 0.05, got ${maxA - minA}`,
  );
  assert.ok(
    samplesA.some((value, index) => Math.abs(value - samplesB[index]) > 0.01),
    "Expected distinct seeds to produce different flicker curves",
  );
});

test("tree highlight BackSide outline and crown aura do not intercept raycasts on occluded baubles", () => {
  const treeGeometry = new THREE.ConeGeometry(2, 5, 12);
  const treeMaterial = new THREE.MeshStandardMaterial();
  const tree = new THREE.Mesh(treeGeometry, treeMaterial);
  const resources = new Set();

  const highlight = createTreeHighlight(tree, resources);
  tree.add(highlight.group);
  tree.updateMatrixWorld(true);

  assert.equal(highlight.outlineMesh.geometry, treeGeometry);
  assert.equal(highlight.outlineMesh.material.side, THREE.BackSide);
  assert.equal(resources.has(treeGeometry), false);
  assert.equal(resources.has(highlight.outlineMaterial), true);
  assert.equal(resources.has(highlight.auraMaterial), true);
  assert.equal(resources.has(highlight.auraTexture), true);

  const bauble = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 12, 12),
    new THREE.MeshStandardMaterial(),
  );
  bauble.position.set(0, 0, -0.5);
  bauble.updateMatrixWorld(true);

  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(0, 0, 5),
    new THREE.Vector3(0, 0, -1),
  );
  assert.deepEqual(raycaster.intersectObject(highlight.group, true), []);

  const hits = raycaster.intersectObjects([highlight.group, bauble], true);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].object, bauble);

  for (const resource of resources) resource.dispose();
  treeGeometry.dispose();
  treeMaterial.dispose();
  bauble.geometry.dispose();
  bauble.material.dispose();
});
