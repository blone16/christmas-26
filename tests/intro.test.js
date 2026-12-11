import assert from "node:assert/strict";
import test from "node:test";
import { createIntro } from "../src/intro.js";

function createClassList() {
  const classes = new Set();
  return {
    add: (...names) => names.forEach((name) => classes.add(name)),
    remove: (...names) => names.forEach((name) => classes.delete(name)),
    contains: (name) => classes.has(name),
    toString: () => [...classes].join(" "),
  };
}

function createMockElement(tagName, ownerDocument) {
  const el = new EventTarget();
  el.tagName = tagName.toUpperCase();
  el.ownerDocument = ownerDocument;
  el.children = [];
  el.parentNode = null;
  el.attributes = new Map();
  el.classList = createClassList();
  el.style = {};
  el.dataset = {};
  el.hidden = false;
  el.tabIndex = 0;
  el.textContent = "";
  el.id = "";
  el.lang = "";
  el.focused = false;
  el.setAttribute = (name, value) => {
    el.attributes.set(name, String(value));
  };
  el.getAttribute = (name) => el.attributes.get(name) ?? null;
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
  el.focus = () => {
    el.focused = true;
    if (ownerDocument) ownerDocument.activeElement = el;
  };
  return el;
}

function createMockRoot() {
  const doc = new EventTarget();
  const world = createMockElement("canvas", doc);
  world.id = "world";
  doc.activeElement = null;
  doc.createElement = (tag) => createMockElement(tag, doc);
  doc.createElementNS = (_ns, tag) => createMockElement(tag, doc);
  doc.querySelector = (selector) => (selector === "#world" ? world : null);
  const root = createMockElement("div", doc);
  return { doc, root, world };
}

function collectText(node) {
  if (node.getAttribute?.("aria-hidden") === "true") return "";
  const parts = [];
  if (node.textContent) parts.push(node.textContent);
  for (const child of node.children) {
    const childText = collectText(child);
    if (childText) parts.push(childText);
  }
  return parts.join(" ").trim();
}

function findNode(node, predicate) {
  if (predicate(node)) return node;
  for (const child of node.children) {
    const found = findNode(child, predicate);
    if (found) return found;
  }
  return null;
}

function collectNodes(node, predicate, out = []) {
  if (predicate(node)) out.push(node);
  for (const child of node.children) {
    collectNodes(child, predicate, out);
  }
  return out;
}

test("createIntro builds a hidden accessible dialog with the 4-tier English copy and festive decor", () => {
  const { root } = createMockRoot();
  const intro = createIntro({ root, reducedMotion: false, onEnter() {} });

  assert.equal(root.children.length, 1);
  const overlay = root.children[0];
  assert.equal(overlay.getAttribute("role"), "dialog");
  assert.equal(overlay.getAttribute("aria-modal"), "true");
  assert.equal(
    overlay.getAttribute("aria-labelledby"),
    "christmas-intro-title",
  );
  assert.equal(overlay.tabIndex, -1);
  assert.equal(overlay.lang, "en");
  assert.equal(overlay.hidden, true);

  const text = collectText(overlay);
  assert.match(text, /A WINTER WONDERLAND/);
  assert.match(text, /CHRISTMAS/);
  assert.match(text, /A little snowy village and five holiday wishes/);
  assert.match(text, /Tap to explore/);

  const decor = findNode(overlay, (node) =>
    node.classList.contains("christmas-decor--intro"),
  );
  assert.ok(decor);
  assert.equal(decor.getAttribute("aria-hidden"), "true");
  const svgs = collectNodes(decor, (node) => node.tagName === "SVG");
  assert.ok(svgs.length > 0);

  intro.dispose();
});

test("show reveals and focuses the overlay, and click snaps closed under reducedMotion", () => {
  const { root } = createMockRoot();
  let enters = 0;
  const intro = createIntro({
    root,
    reducedMotion: true,
    onEnter() {
      enters += 1;
    },
  });
  const overlay = root.children[0];

  intro.show();
  assert.equal(overlay.hidden, false);
  assert.equal(overlay.focused, true);

  overlay.dispatchEvent(new Event("click"));
  overlay.dispatchEvent(new Event("click"));
  assert.equal(overlay.hidden, true);
  assert.equal(enters, 1);

  intro.dispose();
});

test("Enter and Space fade out the overlay and call onEnter once", () => {
  const { root } = createMockRoot();
  let enters = 0;
  const intro = createIntro({
    root,
    reducedMotion: false,
    onEnter() {
      enters += 1;
    },
  });
  const overlay = root.children[0];

  intro.show();
  const enterEvent = Object.assign(new Event("keydown"), {
    key: "Enter",
    preventDefault() {},
    stopPropagation() {},
  });
  overlay.dispatchEvent(enterEvent);

  assert.equal(enters, 1);
  assert.equal(overlay.classList.contains("christmas-intro--leaving"), true);

  // Additional triggers during fade-out do not fire onEnter again.
  const spaceEvent = Object.assign(new Event("keydown"), {
    key: " ",
    preventDefault() {},
    stopPropagation() {},
  });
  overlay.dispatchEvent(spaceEvent);
  assert.equal(enters, 1);

  const transitionEnd = Object.assign(new Event("transitionend"), {
    propertyName: "opacity",
  });
  overlay.dispatchEvent(transitionEnd);
  assert.equal(overlay.hidden, true);
  assert.equal(overlay.classList.contains("christmas-intro--leaving"), false);

  // Re-showing allows Spacebar entry too.
  intro.show();
  assert.equal(overlay.hidden, false);
  overlay.dispatchEvent(spaceEvent);
  assert.equal(enters, 2);

  intro.dispose();
});

test("hide suppresses onEnter and dispose removes the overlay cleanly", () => {
  const { root } = createMockRoot();
  let enters = 0;
  const intro = createIntro({
    root,
    reducedMotion: false,
    onEnter() {
      enters += 1;
    },
  });
  const overlay = root.children[0];

  intro.show();
  intro.hide();
  assert.equal(enters, 0);
  assert.equal(overlay.classList.contains("christmas-intro--leaving"), true);

  // Calling show cancels the leaving state.
  intro.show();
  assert.equal(overlay.hidden, false);
  assert.equal(overlay.classList.contains("christmas-intro--leaving"), false);

  intro.dispose();
  assert.equal(root.children.length, 0);

  intro.show();
  overlay.dispatchEvent(new Event("click"));
  assert.equal(enters, 0);
});
