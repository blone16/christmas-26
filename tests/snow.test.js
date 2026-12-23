import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createSnowfall } from "../src/snow.js";

for (const reducedMotion of [false, true]) {
  test(`snowfall renders, respects reduced motion (${reducedMotion}), and releases resources`, () => {
    let callback;
    let active = false;
    let unsubscribed = false;
    const world = {
      scene: new THREE.Scene(),
      renderer: { domElement: { height: 1000 } },
      onFrame(fn) {
        callback = fn;
        return () => {
          unsubscribed = true;
        };
      },
      setAnimationActive(_key, value) {
        active = value;
      },
      invalidate() {},
    };
    const snow = createSnowfall({ world, reducedMotion });
    const points = world.scene.getObjectByName("SceneSnowfall");
    assert.equal(points.geometry.attributes.position.count, 650);
    assert.equal(active, !reducedMotion);
    callback(0.016);
    assert.equal(
      points.material.uniforms.uTime.value,
      reducedMotion ? 0 : 0.016,
    );
    let released = 0;
    points.geometry.addEventListener("dispose", () => released++);
    points.material.addEventListener("dispose", () => released++);
    snow.dispose();
    assert.equal(unsubscribed, true);
    assert.equal(active, false);
    assert.equal(world.scene.children.length, 0);
    assert.equal(released, 2);
  });
}
