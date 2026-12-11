import { createFestiveDecor } from "./festive-decor.js";
import { createStardustMorph } from "./stardust-morph.js";

const FADE_DURATION_MS = 450;

/**
 * Create the blurred full-viewport finale greeting overlay.
 * @param {{ root: Element, reducedMotion?: boolean, onClose?: () => void }} options
 * @returns {{ show(finale: { title?: string, body?: string }): void, hide(): void, dispose(): void }}
 */
export function createFinaleOverlay({ root, reducedMotion = false, onClose }) {
  const document = root.ownerDocument;
  const overlay = document.createElement("div");
  overlay.classList.add("christmas-finale");
  if (reducedMotion) overlay.classList.add("christmas-finale--reduced");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "christmas-finale-title");
  overlay.tabIndex = -1;
  overlay.lang = "en";
  overlay.hidden = true;

  const decor = createFestiveDecor({ document, variant: "finale" });

  const stack = document.createElement("div");
  stack.classList.add("christmas-finale__stack");

  const eyebrow = document.createElement("p");
  eyebrow.classList.add("christmas-finale__eyebrow");
  eyebrow.textContent = "SEASON'S GREETINGS";

  const title = document.createElement("h1");
  title.id = "christmas-finale-title";
  title.classList.add("christmas-finale__title");

  const body = document.createElement("p");
  body.classList.add("christmas-finale__body");

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.classList.add("christmas-finale__close");
  closeButton.textContent = "Explore again";

  stack.append(eyebrow, title, body, closeButton);
  overlay.append(decor, stack);
  root.append(overlay);

  const stardustMorph = createStardustMorph({ overlay, reducedMotion });

  const listeners = new AbortController();
  const listenerOptions = { signal: listeners.signal };
  let hideTimeout;
  let leaving = false;
  let closed = false;
  let disposed = false;

  function clearAssemblyClasses() {
    overlay.classList.remove(
      "christmas-finale--assembling",
      "christmas-finale--decor-in",
      "christmas-finale--text-in",
      "christmas-finale--button-in",
      "christmas-finale--revealed",
    );
  }

  function finishHide() {
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    leaving = false;
    stardustMorph.stop();
    clearAssemblyClasses();
    overlay.classList.remove("christmas-finale--leaving");
    overlay.hidden = true;
    document.querySelector?.("#world")?.focus?.({ preventScroll: true });
  }

  function hide() {
    if (disposed || overlay.hidden || leaving) return;
    stardustMorph.stop();
    if (reducedMotion) {
      finishHide();
      return;
    }
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    leaving = true;
    overlay.classList.add("christmas-finale--leaving");
    hideTimeout = setTimeout(finishHide, FADE_DURATION_MS + 50);
  }

  function close() {
    if (disposed || overlay.hidden || leaving || closed) return;
    closed = true;
    hide();
    onClose?.();
  }

  function show(finale = {}) {
    if (disposed) return;
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    leaving = false;
    closed = false;
    stardustMorph.stop();
    clearAssemblyClasses();
    title.textContent = String(finale?.title ?? "");
    body.textContent = String(finale?.body ?? "");
    overlay.classList.remove("christmas-finale--leaving");
    overlay.hidden = false;
    overlay.classList.add("christmas-finale--assembling");
    overlay.focus?.({ preventScroll: true });

    stardustMorph.play({
      onProgress(progress) {
        if (disposed || overlay.hidden || leaving) return;
        if (progress >= 0.42) {
          overlay.classList.add("christmas-finale--decor-in");
        }
        if (progress >= 0.54) {
          overlay.classList.add("christmas-finale--text-in");
        }
        if (progress >= 0.68) {
          overlay.classList.add("christmas-finale--button-in");
        }
      },
      onComplete() {
        if (disposed || overlay.hidden || leaving) return;
        overlay.classList.remove("christmas-finale--assembling");
        overlay.classList.add(
          "christmas-finale--decor-in",
          "christmas-finale--text-in",
          "christmas-finale--button-in",
          "christmas-finale--revealed",
        );
      },
    });
  }

  function handleKeyDown(event) {
    if (disposed || overlay.hidden || leaving) return;
    if (event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      if (document.activeElement === closeButton) {
        overlay.focus?.({ preventScroll: true });
      } else {
        closeButton.focus?.({ preventScroll: true });
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  for (const eventType of ["pointerdown", "pointerup", "click"]) {
    overlay.addEventListener(
      eventType,
      (event) => event.stopPropagation(),
      listenerOptions,
    );
  }

  closeButton.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();
      close();
    },
    listenerOptions,
  );

  overlay.addEventListener("keydown", handleKeyDown, listenerOptions);
  if (typeof document.addEventListener === "function") {
    document.addEventListener("keydown", handleKeyDown, listenerOptions);
  }

  overlay.addEventListener(
    "transitionend",
    (event) => {
      if (event.target !== overlay || event.propertyName !== "opacity") return;
      finishHide();
    },
    listenerOptions,
  );

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    stardustMorph.dispose();
    listeners.abort();
    overlay.remove();
  }

  return { show, hide, dispose };
}
