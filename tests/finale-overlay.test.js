import assert from "node:assert/strict";
import test from "node:test";
import { createFinaleOverlay } from "../src/finale-overlay.js";

function createClassList() {
  const classes = new Set();
  return {
    add: (...names) => names.forEach((name) => classes.add(name)),
    remove: (...names) => names.forEach((name) => classes.delete(name)),
    contains: (name) => classes.has(name),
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
  el.type = "";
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

test("createFinaleOverlay starts hidden with accessible dialog attributes and finale decor", () => {
  const { root } = createMockRoot();
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {},
  });

  assert.equal(root.children.length, 1);
  const overlay = root.children[0];
  assert.equal(overlay.hidden, true);
  assert.equal(overlay.getAttribute("role"), "dialog");
  assert.equal(overlay.getAttribute("aria-modal"), "true");
  assert.equal(overlay.lang, "en");

  const labelId = overlay.getAttribute("aria-labelledby");
  assert.ok(labelId);
  const heading = findNode(overlay, (node) => node.id === labelId);
  assert.ok(heading);
  assert.equal(heading.tagName, "H1");

  const decor = findNode(overlay, (node) =>
    node.classList.contains("christmas-decor--finale"),
  );
  assert.ok(decor);
  assert.equal(decor.getAttribute("aria-hidden"), "true");
  const svgs = collectNodes(decor, (node) => node.tagName === "SVG");
  assert.ok(svgs.length > 0);

  finale.dispose();
});

test("show populates English copy, reveals overlay, and focuses heading or overlay", () => {
  const { doc, root } = createMockRoot();
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {},
  });
  const overlay = root.children[0];
  const labelId = overlay.getAttribute("aria-labelledby");
  const heading = findNode(overlay, (node) => node.id === labelId);

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });

  assert.equal(overlay.hidden, false);
  const text = collectText(overlay);
  assert.match(text, /SEASON'S GREETINGS/);
  assert.match(text, /Merry Christmas/);
  assert.match(text, /Wishing you a joyful season\./);
  assert.match(text, /Explore again/);

  const closeButton = findNode(overlay, (node) =>
    node.classList.contains("christmas-finale__close"),
  );
  assert.ok(closeButton);
  assert.equal(closeButton.type, "button");
  assert.equal(closeButton.textContent, "Explore again");

  assert.ok(overlay.focused || heading.focused);
  assert.ok(doc.activeElement === overlay || doc.activeElement === heading);

  finale.dispose();
});

test("clicking Explore again snaps closed under reducedMotion, calls onClose once, and restores focus to #world", () => {
  const { root, world } = createMockRoot();
  let closes = 0;
  const finale = createFinaleOverlay({
    root,
    reducedMotion: true,
    onClose() {
      closes += 1;
    },
  });
  const overlay = root.children[0];
  const closeButton = findNode(overlay, (node) =>
    node.classList.contains("christmas-finale__close"),
  );

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });
  assert.equal(world.focused, false);

  closeButton.dispatchEvent(new Event("click"));
  closeButton.dispatchEvent(new Event("click"));

  assert.equal(overlay.hidden, true);
  assert.equal(closes, 1);
  assert.equal(world.focused, true);

  finale.dispose();
});

test("Escape fades out the overlay, ignores duplicates, restores focus to #world, and supports Tab trapping", () => {
  const { doc, root, world } = createMockRoot();
  let closes = 0;
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {
      closes += 1;
    },
  });
  const overlay = root.children[0];
  const closeButton = findNode(overlay, (node) =>
    node.classList.contains("christmas-finale__close"),
  );

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });

  // Tab traps focus between overlay and closeButton.
  let tabPrevented = false;
  overlay.dispatchEvent(
    Object.assign(new Event("keydown"), {
      key: "Tab",
      preventDefault() {
        tabPrevented = true;
      },
      stopPropagation() {},
    }),
  );
  assert.equal(tabPrevented, true);
  assert.equal(doc.activeElement, closeButton);

  overlay.dispatchEvent(
    Object.assign(new Event("keydown"), {
      key: "Tab",
      preventDefault() {},
      stopPropagation() {},
    }),
  );
  assert.equal(doc.activeElement, overlay);

  const escapeEvent = Object.assign(new Event("keydown"), {
    key: "Escape",
    preventDefault() {},
    stopPropagation() {},
  });
  overlay.dispatchEvent(escapeEvent);
  overlay.dispatchEvent(escapeEvent);

  assert.equal(closes, 1);
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), true);

  overlay.dispatchEvent(
    Object.assign(new Event("transitionend"), { propertyName: "opacity" }),
  );
  assert.equal(overlay.hidden, true);
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), false);
  assert.equal(world.focused, true);

  finale.dispose();
});

test("repeated show() cancels leaving state, hide() suppresses onClose, and dispose() cleans up", () => {
  const { root, world } = createMockRoot();
  let closes = 0;
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {
      closes += 1;
    },
  });
  const overlay = root.children[0];
  const closeButton = findNode(overlay, (node) =>
    node.classList.contains("christmas-finale__close"),
  );

  finale.show({
    title: "First Title",
    body: "First Body",
  });
  finale.hide();
  assert.equal(closes, 0);
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), true);

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });
  assert.equal(overlay.hidden, false);
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), false);
  assert.match(collectText(overlay), /Merry Christmas/);

  finale.dispose();
  assert.equal(root.children.length, 0);

  finale.show({ title: "After Dispose", body: "Ignored" });
  closeButton.dispatchEvent(new Event("click"));
  assert.equal(closes, 0);
  assert.equal(world.focused, false);
});

test("Tab stops propagation so bubbling to document does not bounce focus back", () => {
  const { doc, root } = createMockRoot();
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {},
  });
  const overlay = root.children[0];
  const closeButton = findNode(overlay, (node) =>
    node.classList.contains("christmas-finale__close"),
  );

  function dispatchBubblingKey(key) {
    let stopped = false;
    const makeEvent = () =>
      Object.assign(new Event("keydown"), {
        key,
        preventDefault() {},
        stopPropagation() {
          stopped = true;
        },
      });
    overlay.dispatchEvent(makeEvent());
    if (!stopped) {
      doc.dispatchEvent(makeEvent());
    }
  }

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });
  assert.equal(doc.activeElement, overlay);

  dispatchBubblingKey("Tab");
  assert.equal(doc.activeElement, closeButton);

  dispatchBubblingKey("Tab");
  assert.equal(doc.activeElement, overlay);

  finale.dispose();
});

test("duplicate hide() during fade-out preserves the fallback timer", async () => {
  const { root, world } = createMockRoot();
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {},
  });
  const overlay = root.children[0];

  finale.show({
    title: "Merry Christmas",
    body: "Wishing you a joyful season.",
  });
  finale.hide();
  // Calling hide() again while leaving must not cancel the existing fallback timer.
  finale.hide();
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), true);

  await new Promise((resolve) => setTimeout(resolve, 550));
  assert.equal(overlay.hidden, true);
  assert.equal(overlay.classList.contains("christmas-finale--leaving"), false);
  assert.equal(world.focused, true);

  finale.dispose();
});

test("show sets revealed class immediately under reducedMotion/mock DOM and cleans up on hide/dispose", () => {
  const { root } = createMockRoot();
  const finale = createFinaleOverlay({
    root,
    reducedMotion: false,
    onClose() {},
  });
  const overlay = root.children[0];

  finale.show({ title: "Merry Christmas", body: "Warm wishes." });
  assert.equal(overlay.classList.contains("christmas-finale--revealed"), true);
  assert.equal(
    overlay.classList.contains("christmas-finale--assembling"),
    false,
  );

  finale.hide();
  assert.equal(
    overlay.classList.contains("christmas-finale--assembling"),
    false,
  );
  finale.dispose();
});
