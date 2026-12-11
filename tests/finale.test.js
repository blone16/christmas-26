import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import {
  FINALE_SECONDS,
  createFinale,
  createFinaleTimeline,
  getVortexPhaseWeights,
} from "../src/finale.js";

function createMockWorld({
  width = 1440,
  height = 1000,
  aspect = width / height,
} = {}) {
  const camera = new PerspectiveCamera(40, aspect, 0.1, 250);
  camera.position.set(10, 10, 15);
  const controls = { enabled: true, target: new Vector3(0, 2, 0) };
  camera.lookAt(controls.target);
  camera.updateMatrixWorld(true);

  const overview = {
    position: new Vector3(24, 21, 30),
    target: new Vector3(0, 5, 0),
  };

  const frameCallbacks = new Set();
  const activeAnimations = new Set();
  const activeStates = [];
  const moods = [];
  let invalidations = 0;

  const world = {
    camera,
    controls,
    scene: new Scene(),
    renderer: {
      getPixelRatio: () => 2,
      getSize(target) {
        return target.set(width, height);
      },
    },
    invalidate() {
      invalidations += 1;
    },
    setMood(mood) {
      moods.push(mood);
    },
    setAnimationActive(key, active) {
      if (active) activeAnimations.add(key);
      else activeAnimations.delete(key);
      activeStates.push({ key, active });
    },
    onFrame(cb) {
      frameCallbacks.add(cb);
      return () => frameCallbacks.delete(cb);
    },
    getOverviewPose: () => overview,
    get moods() {
      return moods;
    },
    get activeStates() {
      return activeStates;
    },
    get activeCount() {
      return activeAnimations.size;
    },
    get frameSubscriberCount() {
      return frameCallbacks.size;
    },
    get invalidations() {
      return invalidations;
    },
  };

  return { world, camera, controls, overview };
}

test("FINALE_SECONDS equals 4.2", () => {
  assert.equal(FINALE_SECONDS, 4.2);
});

test("createFinaleTimeline clamps negative and non-finite updates, ignores duplicate start, and completes at 4.2s once", () => {
  let completions = 0;
  const timeline = createFinaleTimeline({ onComplete: () => completions++ });

  timeline.update(1);
  assert.equal(timeline.progress, 0);

  timeline.start();
  timeline.update(-1);
  timeline.update(Number.NaN);
  timeline.update(Number.POSITIVE_INFINITY);
  assert.equal(timeline.progress, 0);

  for (let i = 0; i < 21; i++) timeline.update(0.1);
  timeline.start();
  assert.ok(Math.abs(timeline.progress - 0.5) < 1e-6);
  assert.equal(completions, 0);

  for (let i = 0; i < 21; i++) timeline.update(0.1);
  assert.equal(timeline.finished, true);
  assert.equal(timeline.progress, 1);
  assert.equal(completions, 1);

  timeline.start();
  timeline.update(1);
  assert.equal(timeline.progress, 1);
  assert.equal(completions, 1);
});

test("createFinaleTimeline completes immediately once under reducedMotion", () => {
  let completions = 0;
  const timeline = createFinaleTimeline({
    reducedMotion: true,
    onComplete: () => completions++,
  });
  timeline.start();
  timeline.start();
  timeline.update(1);
  assert.equal(timeline.finished, true);
  assert.equal(timeline.progress, 1);
  assert.equal(completions, 1);
});

test("getVortexPhaseWeights clamps [0, 1], zeroes non-finite inputs, and shapes Beat 1/2/3 envelopes", () => {
  for (const invalid of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ]) {
    assert.deepEqual(getVortexPhaseWeights(invalid), {
      vortexOpacity: 0,
      orbitProgress: 0,
      overflowOpacity: 0,
      bokehOpacity: 0,
      swellTriggered: false,
    });
  }

  assert.deepEqual(getVortexPhaseWeights(-2), getVortexPhaseWeights(0));
  assert.deepEqual(getVortexPhaseWeights(3), getVortexPhaseWeights(1));

  const start = getVortexPhaseWeights(0);
  assert.equal(start.vortexOpacity, 0);
  assert.equal(start.orbitProgress, 0);
  assert.equal(start.overflowOpacity, 0);
  assert.equal(start.bokehOpacity, 0);
  assert.equal(start.swellTriggered, false);

  const early = getVortexPhaseWeights(0.1);
  assert.ok(early.vortexOpacity > 0 && early.vortexOpacity < 1);
  assert.equal(early.orbitProgress, 0);
  assert.equal(early.overflowOpacity, 0);
  assert.equal(early.bokehOpacity, 0);
  assert.equal(early.swellTriggered, true);

  const beat2 = getVortexPhaseWeights(0.45);
  assert.equal(beat2.vortexOpacity, 1);
  assert.ok(beat2.orbitProgress > 0 && beat2.orbitProgress < 1);
  assert.ok(beat2.overflowOpacity > 0 && beat2.overflowOpacity < 1);
  assert.ok(beat2.bokehOpacity > 0 && beat2.bokehOpacity < 1);

  const end = getVortexPhaseWeights(1);
  assert.equal(end.vortexOpacity, 1);
  assert.equal(end.orbitProgress, 1);
  assert.equal(end.overflowOpacity, 1);
  assert.equal(end.bokehOpacity, 1);
  assert.equal(end.swellTriggered, true);
});

test("createFinale (reducedMotion: false) drives vortex, full-screen overflow dust, camera orbit, bokeh, ambient drift, stop, and dispose", () => {
  globalThis.window = new EventTarget();
  globalThis.window.innerWidth = 1440;
  globalThis.window.innerHeight = 1000;

  const { world, camera, controls, overview } = createMockWorld();
  const finale = createFinale({ world, reducedMotion: false });
  const disposals = [];

  try {
    const pointsObjects = world.scene.children.filter((obj) => obj.isPoints);
    assert.equal(pointsObjects.length, 3);

    const vortexPoints = pointsObjects.find(
      (p) => p.name === "FinaleStardustVortex",
    );
    const overflowPoints = pointsObjects.find(
      (p) => p.name === "FinaleStardustOverflow",
    );
    const bokehPoints = pointsObjects.find((p) => p.name === "FinaleWarmBokeh");
    assert.ok(vortexPoints && overflowPoints && bokehPoints);
    assert.ok(vortexPoints.geometry.getAttribute("position").count >= 3500);
    assert.ok(overflowPoints.geometry.getAttribute("position").count >= 1500);
    assert.ok(bokehPoints.geometry.getAttribute("position").count >= 60);

    for (const obj of [vortexPoints, overflowPoints, bokehPoints]) {
      assert.equal(obj.frustumCulled, false);
      assert.equal(obj.visible, false);
      const raycaster = new Raycaster();
      raycaster.setFromCamera({ x: 0, y: 0 }, camera);
      assert.deepEqual(raycaster.intersectObject(obj, true), []);

      const origGeoDispose = obj.geometry.dispose.bind(obj.geometry);
      obj.geometry.dispose = () => {
        disposals.push("geo");
        origGeoDispose();
      };
      const origMatDispose = obj.material.dispose.bind(obj.material);
      obj.material.dispose = () => {
        disposals.push("mat");
        origMatDispose();
      };
    }

    let completions = 0;
    finale.play({ onComplete: () => completions++ });
    finale.play({
      onComplete: () =>
        assert.fail("duplicate play callback should be ignored"),
    });

    assert.equal(controls.enabled, false);
    assert.deepEqual(world.moods, ["swell"]);
    assert.equal(world.activeCount, 1);
    assert.equal(vortexPoints.visible, true);
    assert.equal(overflowPoints.visible, true);
    assert.equal(bokehPoints.visible, true);

    // Large delta clamps to 0.5s.
    assert.equal(finale.update(10), true);
    assert.equal(completions, 0);

    // Advance into Beat 2 (orbit pullback): camera moves smoothly with azimuth sweep.
    for (let i = 0; i < 4; i++) finale.update(0.5);
    assert.equal(completions, 0);
    assert.ok(camera.position.distanceTo(overview.position) > 1);
    const expectedLookDir = overview.target
      .clone()
      .lerp(controls.target, 1)
      .sub(camera.position)
      .normalize();
    const actualLookDir = new Vector3();
    camera.getWorldDirection(actualLookDir);
    assert.ok(actualLookDir.distanceTo(expectedLookDir) < 1e-4);

    // Finish remaining time to reach 4.2s (0.5 + 2.0 + 1.7 = 4.2s).
    for (let i = 0; i < 3; i++) finale.update(0.5);
    assert.equal(completions, 0);
    assert.equal(finale.update(0.25), true);
    assert.equal(completions, 1);
    assert.ok(camera.position.distanceTo(overview.position) < 1e-5);
    assert.ok(controls.target.distanceTo(overview.target) < 1e-5);
    assert.ok(overflowPoints.material.uniforms.uOpacity.value > 0.9);

    // Ambient bokeh and GPU overflow dust uniforms keep advancing after 4.2s without re-firing onComplete.
    const bokehAttr = bokehPoints.geometry.getAttribute("position");
    const firstOrbBefore = new Vector3(
      bokehAttr.getX(0),
      bokehAttr.getY(0),
      bokehAttr.getZ(0),
    );
    const overflowTimeBefore = overflowPoints.material.uniforms.uTime.value;
    assert.equal(finale.update(0.4), true);
    assert.equal(completions, 1);
    assert.equal(bokehPoints.visible, true);
    assert.equal(overflowPoints.visible, true);
    const firstOrbAfter = new Vector3(
      bokehAttr.getX(0),
      bokehAttr.getY(0),
      bokehAttr.getZ(0),
    );
    assert.ok(firstOrbBefore.distanceTo(firstOrbAfter) > 1e-4);
    assert.ok(
      overflowPoints.material.uniforms.uTime.value > overflowTimeBefore,
    );

    // Resize updates viewport scaling and aspect uniforms cleanly across desktop and mobile.
    const desktopPointScale = bokehPoints.material.uniforms.uMinDim.value;
    globalThis.window.innerWidth = 390;
    globalThis.window.innerHeight = 844;
    camera.aspect = 390 / 844;
    globalThis.window.dispatchEvent(new Event("resize"));
    const mobilePointScale = bokehPoints.material.uniforms.uMinDim.value;
    assert.ok(mobilePointScale < desktopPointScale);
    assert.ok(
      Math.abs(overflowPoints.material.uniforms.uAspect.value - 390 / 844) <
        1e-5,
    );

    // stop() hides all 3 particle groups and deactivates animation key without destroying buffers.
    finale.stop();
    assert.equal(vortexPoints.visible, false);
    assert.equal(overflowPoints.visible, false);
    assert.equal(bokehPoints.visible, false);
    assert.equal(world.activeCount, 0);
    assert.equal(finale.update(0.1), false);
    assert.equal(world.scene.children.length, 3);
  } finally {
    finale.dispose();
    delete globalThis.window;
  }

  assert.equal(world.scene.children.length, 0);
  assert.equal(world.frameSubscriberCount, 0);
  assert.equal(world.activeCount, 0);
  assert.equal(controls.enabled, true);
  assert.equal(disposals.filter((d) => d === "geo").length, 3);
  assert.equal(disposals.filter((d) => d === "mat").length, 3);
});

test("createFinale (reducedMotion: true) snaps immediately to overview pose, keeps static overflow dust & bokeh, and disposes cleanly", () => {
  globalThis.window = new EventTarget();
  globalThis.window.innerWidth = 390;
  globalThis.window.innerHeight = 844;

  const { world, camera, controls, overview } = createMockWorld({
    width: 390,
    height: 844,
  });
  const finale = createFinale({ world, reducedMotion: true });

  try {
    const pointsObjects = world.scene.children.filter((obj) => obj.isPoints);
    assert.equal(pointsObjects.length, 3);
    const vortexPoints = pointsObjects.find(
      (p) => p.name === "FinaleStardustVortex",
    );
    const overflowPoints = pointsObjects.find(
      (p) => p.name === "FinaleStardustOverflow",
    );
    const bokehPoints = pointsObjects.find((p) => p.name === "FinaleWarmBokeh");

    let completions = 0;
    finale.play({ onComplete: () => completions++ });
    finale.play({
      onComplete: () =>
        assert.fail("duplicate play callback should be ignored"),
    });

    assert.equal(completions, 1);
    assert.equal(controls.enabled, false);
    assert.deepEqual(world.moods, ["swell"]);
    assert.equal(world.activeCount, 0);
    assert.ok(camera.position.distanceTo(overview.position) < 1e-6);
    assert.ok(controls.target.distanceTo(overview.target) < 1e-6);
    assert.equal(vortexPoints.visible, false);
    assert.equal(overflowPoints.visible, true);
    assert.equal(overflowPoints.material.uniforms.uOpacity.value, 1);
    assert.equal(overflowPoints.material.uniforms.uTime.value, 0);
    assert.equal(bokehPoints.visible, true);
    assert.equal(bokehPoints.material.uniforms.uOpacity.value, 1);

    const bokehAttr = bokehPoints.geometry.getAttribute("position");
    const orbBefore = new Vector3(
      bokehAttr.getX(0),
      bokehAttr.getY(0),
      bokehAttr.getZ(0),
    );
    assert.equal(finale.update(0.5), false);
    assert.equal(completions, 1);
    const orbAfter = new Vector3(
      bokehAttr.getX(0),
      bokehAttr.getY(0),
      bokehAttr.getZ(0),
    );
    assert.deepEqual(orbAfter, orbBefore);

    finale.stop();
    assert.equal(bokehPoints.visible, false);
    assert.equal(overflowPoints.visible, false);
  } finally {
    finale.dispose();
    delete globalThis.window;
  }

  assert.equal(controls.enabled, true);
  assert.equal(world.scene.children.length, 0);
  assert.equal(world.frameSubscriberCount, 0);
});
