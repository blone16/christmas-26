const DEFAULT_DELAY_MS = 10000;

/**
 * Create the delayed corner button that invites the visitor to start the ornament mini-game.
 * @param {{ root: Element, delayMs?: number, onStart?: () => void }} options
 * @returns {{ arm(): void, hide(): void, dispose(): void }}
 */
export function createMinigamePrompt({
  root,
  delayMs = DEFAULT_DELAY_MS,
  onStart,
}) {
  const document = root.ownerDocument;
  const button = document.createElement("button");
  button.type = "button";
  button.classList.add("christmas-minigame-prompt");
  button.lang = "en";
  button.textContent = "Play mini-game";
  button.hidden = true;
  root.append(button);

  const listeners = new AbortController();
  let timerId;
  let disposed = false;

  function clearTimer() {
    if (timerId !== undefined) {
      clearTimeout(timerId);
      timerId = undefined;
    }
  }

  function hide() {
    clearTimer();
    if (!disposed) button.hidden = true;
  }

  function arm() {
    if (disposed) return;
    hide();
    timerId = setTimeout(() => {
      timerId = undefined;
      if (disposed) return;
      button.hidden = false;
    }, delayMs);
  }

  button.addEventListener(
    "click",
    (event) => {
      event.stopPropagation?.();
      if (disposed || button.hidden) return;
      hide();
      onStart?.();
    },
    { signal: listeners.signal },
  );

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimer();
    button.hidden = true;
    listeners.abort();
    button.remove();
  }

  return { arm, hide, dispose };
}
