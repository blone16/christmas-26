import assert from "node:assert/strict";
import test from "node:test";
import {
  MORPH_DURATION,
  createStardustMorph,
  getMorphParticleState,
  getMorphRevealProgress,
  sampleTargetLayout,
} from "../src/stardust-morph.js";

test("MORPH_DURATION equals 3.8", () => {
  assert.equal(MORPH_DURATION, 3.8);
});

test("getMorphParticleState clamps progress, surges size forward mid-flight, converges to target, and fades out at 1", () => {
  const particle = {
    kind: "text",
    startX: -40,
    startY: 900,
    targetX: 720,
    targetY: 450,
    startSize: 3.5,
    targetSize: 1.6,
    delay: 0.1,
    arcX: 80,
    arcY: -120,
  };

  const invalid = getMorphParticleState(Number.NaN, particle);
  assert.equal(invalid.x, particle.startX);
  assert.equal(invalid.y, particle.startY);
  assert.equal(invalid.alpha, 0);

  const start = getMorphParticleState(0, particle);
  assert.equal(start.x, particle.startX);
  assert.equal(start.y, particle.startY);

  const mid = getMorphParticleState(0.55, particle);
  assert.ok(mid.size > Math.max(particle.startSize, particle.targetSize));
  assert.ok(mid.alpha > 0.5);
  assert.ok(
    Math.hypot(mid.x - particle.startX, mid.y - particle.startY) > 10 &&
      Math.hypot(mid.x - particle.targetX, mid.y - particle.targetY) > 10,
  );

  const end = getMorphParticleState(1, particle);
  assert.ok(Math.abs(end.x - particle.targetX) < 1e-6);
  assert.ok(Math.abs(end.y - particle.targetY) < 1e-6);
  assert.equal(end.alpha, 0);

  const ambient = {
    kind: "ambient",
    startX: 100,
    startY: 100,
    targetX: 1600,
    targetY: -120,
    startSize: 3,
    targetSize: 2,
    delay: 0,
    arcX: 0,
    arcY: 0,
  };
  assert.equal(getMorphParticleState(1, ambient).alpha, 0);
});

test("sampleTargetLayout allocates overflowing start coords and text, button, decor, and ambient targets", () => {
  const particles = sampleTargetLayout({
    viewport: { width: 1440, height: 1000 },
    textPoints: [
      { x: 640, y: 420, color: "#fff8ec" },
      { x: 700, y: 450, color: "#d5bc86" },
    ],
    buttonRect: { left: 620, top: 610, width: 200, height: 48 },
    decorRects: [
      { role: "tl", left: 0, top: 0, width: 180, height: 150 },
      { role: "tr", left: 1260, top: 0, width: 180, height: 150 },
      { role: "bl", left: 0, top: 850, width: 180, height: 150 },
      { role: "br", left: 1260, top: 850, width: 180, height: 150 },
    ],
  });

  const kinds = new Set(particles.map((p) => p.kind));
  assert.ok(kinds.has("text"));
  assert.ok(kinds.has("button"));
  assert.ok(kinds.has("decor"));
  assert.ok(kinds.has("ambient"));
  assert.ok(particles.length >= 400);

  const outOfBoundsStarts = particles.filter(
    (p) => p.startX < 0 || p.startX > 1440 || p.startY < 0 || p.startY > 1000,
  );
  assert.ok(outOfBoundsStarts.length > 0);
});

test("UI crossfade starts after all delayed particles arrive and shares their fade clock", () => {
  const particles = sampleTargetLayout({
    viewport: { width: 1440, height: 1000 },
    textPoints: [{ x: 720, y: 450 }],
    buttonRect: { left: 620, top: 610, width: 200, height: 48 },
    decorRects: [{ role: "tl", left: 0, top: 0, width: 180, height: 150 }],
  }).filter((particle) => particle.kind !== "ambient");

  assert.equal(getMorphRevealProgress(0.8), 0);
  assert.equal(getMorphRevealProgress(0.84), 0);
  assert.equal(getMorphRevealProgress(1), 1);
  for (const particle of particles) {
    const arrival = getMorphParticleState(0.84, particle);
    assert.ok(Math.abs(arrival.x - particle.targetX) < 1e-6);
    assert.ok(Math.abs(arrival.y - particle.targetY) < 1e-6);
    assert.ok(arrival.alpha > 0.9);
    const handoff = getMorphParticleState(0.92, particle);
    assert.ok(
      Math.abs(
        handoff.alpha / arrival.alpha + getMorphRevealProgress(0.92) - 1,
      ) < 1e-6,
    );
  }
});

test("createStardustMorph completes synchronously under reducedMotion or mock DOM and cleans up canvas", () => {
  const doc = {
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        className: "",
        attributes: new Map(),
        style: {},
        parentNode: null,
        setAttribute(k, v) {
          this.attributes.set(k, String(v));
        },
        getAttribute(k) {
          return this.attributes.get(k) ?? null;
        },
        remove() {
          this.parentNode = null;
        },
      };
    },
  };
  const overlay = {
    ownerDocument: doc,
    children: [],
    append(node) {
      node.parentNode = overlay;
      overlay.children.push(node);
    },
  };

  const morph = createStardustMorph({ overlay, reducedMotion: true });
  assert.equal(overlay.children.length, 1);
  assert.equal(overlay.children[0].className, "christmas-finale__morph");
  assert.equal(overlay.children[0].getAttribute("aria-hidden"), "true");

  const progressValues = [];
  let completed = 0;
  morph.play({
    onProgress: (p) => progressValues.push(p),
    onComplete: () => completed++,
  });
  assert.deepEqual(progressValues, [1]);
  assert.equal(completed, 1);

  morph.stop();
  morph.dispose();
  assert.equal(overlay.children[0].parentNode, null);
});
