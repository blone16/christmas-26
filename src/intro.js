import { createFestiveDecor } from "./festive-decor.js";

const FADE_DURATION_MS = 450;

/**
 * Create the blurred full-viewport intro overlay.
 * @param {{ root: Element, reducedMotion?: boolean, onEnter?: () => void }} options
 * @returns {{ show(): void, hide(): void, dispose(): void }}
 */
export function createIntro({ root, reducedMotion = false, onEnter }) {
  const document = root.ownerDocument;
  const overlay = document.createElement("div");
  overlay.classList.add("christmas-intro");
  if (reducedMotion) overlay.classList.add("christmas-intro--reduced");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "christmas-intro-title");
  overlay.tabIndex = -1;
  overlay.lang = "en";
  overlay.hidden = true;

  const decor = createFestiveDecor({ document, variant: "intro" });

  const stack = document.createElement("div");
  stack.classList.add("christmas-intro__stack");

  const eyebrow = document.createElement("p");
  eyebrow.classList.add("christmas-intro__eyebrow");
  eyebrow.textContent = "A WINTER WONDERLAND";

  const title = document.createElement("h1");
  title.id = "christmas-intro-title";
  title.classList.add("christmas-intro__title");
  title.textContent = "CHRISTMAS";

  const subtitle = document.createElement("p");
  subtitle.classList.add("christmas-intro__subtitle");
  subtitle.textContent = "A little snowy village and five holiday wishes";

  const cta = document.createElement("p");
  cta.classList.add("christmas-intro__cta");
  cta.textContent = "Tap to explore";

  stack.append(eyebrow, title, subtitle, cta);
  overlay.append(decor, stack);
  root.append(overlay);

  const listeners = new AbortController();
  const listenerOptions = { signal: listeners.signal };
  let hideTimeout;
  let leaving = false;
  let entered = false;
  let disposed = false;

  function finishHide() {
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    leaving = false;
    overlay.classList.remove("christmas-intro--leaving");
    overlay.hidden = true;
    document.querySelector?.("#world")?.focus?.({ preventScroll: true });
  }

  function hide() {
    if (disposed || overlay.hidden || leaving) return;
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    if (reducedMotion) {
      finishHide();
      return;
    }
    leaving = true;
    overlay.classList.add("christmas-intro--leaving");
    hideTimeout = setTimeout(finishHide, FADE_DURATION_MS + 50);
  }

  function enter() {
    if (disposed || overlay.hidden || leaving || entered) return;
    entered = true;
    hide();
    onEnter?.();
  }

  function show() {
    if (disposed) return;
    clearTimeout(hideTimeout);
    hideTimeout = undefined;
    leaving = false;
    entered = false;
    overlay.classList.remove("christmas-intro--leaving");
    overlay.hidden = false;
    overlay.focus?.({ preventScroll: true });
  }

  function handleKeyDown(event) {
    if (disposed || overlay.hidden || leaving) return;
    if (event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      overlay.focus?.({ preventScroll: true });
      return;
    }
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "Spacebar"
    ) {
      event.preventDefault();
      event.stopPropagation();
      enter();
    }
  }

  for (const eventType of ["pointerdown", "pointerup"]) {
    overlay.addEventListener(
      eventType,
      (event) => event.stopPropagation(),
      listenerOptions,
    );
  }

  overlay.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();
      enter();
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
    listeners.abort();
    overlay.remove();
  }

  return { show, hide, dispose };
}
