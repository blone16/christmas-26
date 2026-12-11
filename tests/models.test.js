import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
const { fitModel } = await import("../src/models.js").catch(() => ({
  fitModel: () => new THREE.Group(),
}));
test("a flat cookie stands upright at the requested height and rests on the ground", () => {
  const cookie = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.73));
  const fitted = fitModel(cookie, 1.2, -Math.PI / 2);
  const bounds = new THREE.Box3().setFromObject(fitted),
    size = bounds.getSize(new THREE.Vector3());
  assert.ok(
    Math.abs(size.y - 1.2) < 0.001,
    "Model must have the requested height",
  );
  assert.ok(size.x < 1, "Cookie should not become a giant floor-sized model");
  assert.ok(Math.abs(bounds.min.y) < 0.001, "Model should rest on the ground");
  assert.ok(Math.abs(bounds.getCenter(new THREE.Vector3()).x) < 0.001);
});
