import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCard3D, getCardFoldAngles } from "../src/card3d.js";

test("getCardFoldAngles animates cover from closed (0) to open (-Math.PI * 0.85)", () => {
  const closed = getCardFoldAngles(0);
  const mid = getCardFoldAngles(0.5);
  const open = getCardFoldAngles(1);
  assert.equal(closed.coverRotationY, 0);
  assert.ok(mid.coverRotationY < 0 && mid.coverRotationY > -Math.PI * 0.85);
  assert.ok(open.coverRotationY <= -Math.PI * 0.84);
  assert.ok(open.cardScale >= 0.99);

  // Clamping & non-finite safety
  assert.equal(getCardFoldAngles(-1).coverRotationY, 0);
  assert.equal(getCardFoldAngles(NaN).coverRotationY, 0);
  assert.equal(getCardFoldAngles(2).coverRotationY, open.coverRotationY);
});

function createMockCanvasContext() {
  const fillTextCalls = [];
  return {
    fillTextCalls,
    font: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "left",
    textBaseline: "alphabetic",
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    fillText(text) {
      fillTextCalls.push(text);
    },
    measureText(text) {
      return { width: String(text).length * 16 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
  };
}

function createMockEnvironment() {
  const doc = new EventTarget();
  const view = new EventTarget();
  doc.defaultView = view;
  doc.canvases = [];
  doc.querySelector = () => null;
  doc.createElement = (tag) => {
    const el = new EventTarget();
    el.tagName = tag.toUpperCase();
    el.ownerDocument = doc;
    el.hidden = false;
    el.textContent = "";
    el.className = "";
    el.type = "";
    el.width = 0;
    el.height = 0;
    el.parentNode = null;
    el.children = [];
    el.focused = false;
    el.focus = () => {
      el.focused = true;
    };
    el.append = (...nodes) => {
      for (const n of nodes) {
        n.parentNode = el;
        el.children.push(n);
      }
    };
    el.remove = () => {
      if (!el.parentNode) return;
      el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
      el.parentNode = null;
    };
    if (tag === "canvas") {
      const ctx = createMockCanvasContext();
      el.getContext = () => ctx;
      doc.canvases.push(el);
    }
    return el;
  };
  const root = doc.createElement("div");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1440 / 1000, 0.1, 250);
  camera.position.set(0, 5, 12);
  camera.lookAt(0, 2, 0);

  const frameCallbacks = new Set();
  const activeAnimations = new Set();
  let invalidations = 0;

  const world = {
    scene,
    camera,
    onFrame(cb) {
      frameCallbacks.add(cb);
      return () => frameCallbacks.delete(cb);
    },
    setAnimationActive(key, active) {
      if (active) activeAnimations.add(key);
      else activeAnimations.delete(key);
    },
    invalidate() {
      invalidations += 1;
    },
    step(dt) {
      for (const cb of frameCallbacks) cb(dt);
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

  return { doc, view, root, world };
}

test("createCard3D snaps open/closed under reducedMotion and fires onClose once", () => {
  const { root, world } = createMockEnvironment();
  let closeCount = 0;
  const card3d = createCard3D({
    world,
    root,
    reducedMotion: true,
    onClose() {
      closeCount += 1;
    },
  });

  const [closeBtn, srCard] = root.children;
  assert.equal(closeBtn.textContent, "Close");
  assert.equal(closeBtn.lang, "en");
  assert.equal(srCard.lang, "en");
  assert.equal(closeBtn.hidden, true);
  assert.equal(world.scene.children.length, 1);
  assert.equal(world.scene.children[0].visible, false);

  card3d.show({
    title: "Peaceful Christmas",
    body: "Wishing you a joyful holiday season!",
  });
  assert.equal(world.scene.children[0].visible, true);
  assert.equal(closeBtn.hidden, false);
  assert.equal(closeBtn.focused, true);
  assert.equal(world.activeCount, 0);

  closeBtn.dispatchEvent(new Event("click"));
  assert.equal(world.scene.children[0].visible, false);
  assert.equal(closeBtn.hidden, true);
  assert.equal(closeCount, 1);

  // Calling close again when already hidden is a no-op
  card3d.close();
  assert.equal(closeCount, 1);

  card3d.dispose();
  assert.equal(root.children.length, 0);
  assert.equal(world.scene.children.length, 0);
  assert.equal(world.frameSubscriberCount, 0);
});

test("createCard3D animates open and closes on Escape key", () => {
  const { view, root, world } = createMockEnvironment();
  let closeCount = 0;
  const card3d = createCard3D({
    world,
    root,
    reducedMotion: false,
    onClose() {
      closeCount += 1;
    },
  });

  card3d.show({ title: "Christmas Card", body: "Line 1\nLine 2" });
  const cardGroup = world.scene.children[0];
  const coverPivot = cardGroup.children[0].children[1];
  assert.equal(world.activeCount, 1);
  assert.equal(cardGroup.visible, true);

  // Advance past open duration (0.65s)
  world.step(0.4);
  assert.equal(world.activeCount, 1);
  world.step(0.4);
  assert.equal(world.activeCount, 0);

  // Press Escape to close
  const esc = new Event("keydown");
  esc.key = "Escape";
  esc.preventDefault = () => {};
  view.dispatchEvent(esc);
  assert.equal(world.activeCount, 1);
  assert.equal(closeCount, 0);

  // At 0.45s, card should still be visible and mid-close (CLOSE_DURATION = 0.95s)
  world.step(0.45);
  assert.equal(cardGroup.visible, true);
  assert.ok(coverPivot.rotation.y < -0.1);
  assert.equal(world.activeCount, 1);
  assert.equal(closeCount, 0);

  // Duplicate close() during "closing" is a safe idempotent no-op
  const midCloseRotation = coverPivot.rotation.y;
  card3d.close();
  assert.equal(coverPivot.rotation.y, midCloseRotation);
  assert.equal(cardGroup.visible, true);
  assert.equal(world.activeCount, 1);
  assert.equal(closeCount, 0);

  // Folding finishes first; the closed card remains visible while it shrinks.
  world.step(0.5);
  assert.equal(coverPivot.rotation.y, 0);
  assert.equal(cardGroup.visible, true);
  assert.equal(closeCount, 0);
  const foldedScale = cardGroup.scale.x;
  world.step(0.2);
  assert.ok(cardGroup.scale.x > 0 && cardGroup.scale.x < foldedScale);
  assert.equal(cardGroup.visible, true);
  assert.equal(closeCount, 0);
  card3d.close(); // Duplicate close must not restart the shrink.
  world.step(0.3);
  assert.equal(world.activeCount, 0);
  assert.equal(cardGroup.visible, false);
  assert.equal(closeCount, 1);

  card3d.dispose();
});

test("createCard3D renders English cover copy and cleanly resets when show() is called mid-close", () => {
  const { doc, root, world } = createMockEnvironment();
  let closeCount = 0;
  const card3d = createCard3D({
    world,
    root,
    reducedMotion: false,
    onClose() {
      closeCount += 1;
    },
  });

  const [closeBtn, srCard] = root.children;
  const cardGroup = world.scene.children[0];
  const coverPivot = cardGroup.children[0].children[1];

  const coverCanvas = doc.canvases.find((canvas) =>
    canvas.getContext("2d").fillTextCalls.includes("CHRISTMAS"),
  );
  assert.ok(coverCanvas);
  const coverFrontTexts = coverCanvas.getContext("2d").fillTextCalls;
  assert.ok(coverFrontTexts.includes("CHRISTMAS"));
  assert.equal(coverFrontTexts.includes("GIÁNG SINH"), false);

  card3d.show({ title: "Card One", body: "First holiday wish" });
  world.step(0.4);
  world.step(0.4);
  assert.equal(world.activeCount, 0);

  card3d.close();
  world.step(0.45);
  assert.equal(cardGroup.visible, true);
  assert.ok(coverPivot.rotation.y < -0.1);
  assert.equal(world.activeCount, 1);

  // Re-open with a second card while the first card is still mid-close
  card3d.show({ title: "Card Two", body: "Second holiday wish" });
  assert.equal(cardGroup.visible, true);
  assert.equal(closeBtn.hidden, false);
  assert.equal(world.activeCount, 1);
  assert.equal(closeCount, 0);
  assert.equal(srCard.children[0].textContent, "Card Two");
  assert.equal(srCard.children[1].textContent, "Second holiday wish");

  // Finish opening Card Two
  world.step(0.4);
  world.step(0.4);
  assert.equal(world.activeCount, 0);
  assert.equal(cardGroup.visible, true);
  assert.ok(coverPivot.rotation.y <= -Math.PI * 0.84);
  assert.equal(closeCount, 0);

  // Close Card Two completely
  card3d.close();
  world.step(0.5);
  world.step(0.5);
  world.step(0.42);
  assert.equal(world.activeCount, 0);
  assert.equal(cardGroup.visible, false);
  assert.equal(closeCount, 1);

  card3d.dispose();
});
