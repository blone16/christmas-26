import { createSnowText } from "./snow-text.js";

const defaultNoticeDurationMs = 5000;

export function createCards({ root, onCloseCard, onCloseGreeting }) {
  const document = root.ownerDocument;
  const dialog = document.createElement("dialog");
  dialog.className = "christmas-card";
  dialog.setAttribute("aria-labelledby", "christmas-card-title");
  dialog.lang = "en";

  const content = document.createElement("div");
  content.className = "christmas-card__content";
  content.tabIndex = 0;

  const heading = document.createElement("h2");
  heading.id = "christmas-card-title";
  heading.tabIndex = -1;

  const body = document.createElement("p");
  body.className = "christmas-card__body";
  const title = document.createElement("div");
  title.className = "snow-text";
  title.append(heading);
  content.append(title, body);
  const snow = createSnowText({
    container: title,
    fallbackHeading: heading,
  });

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "christmas-card__close";
  closeButton.textContent = "Close";
  dialog.append(content, closeButton);

  const notice = document.createElement("div");
  notice.className = "christmas-notice";
  notice.hidden = true;
  notice.lang = "en";

  const noticeMessage = document.createElement("p");
  noticeMessage.setAttribute("role", "status");
  const reloadButton = document.createElement("button");
  reloadButton.type = "button";
  reloadButton.textContent = "Reload";
  notice.append(noticeMessage, reloadButton);
  root.append(dialog, notice);

  const listeners = new AbortController();
  const listenerOptions = { signal: listeners.signal };
  let noticeTimeout;
  let kind;
  let disposed = false;

  function openDialog(modal) {
    if (dialog.open && dialog.matches(":modal") === modal) return;
    if (dialog.open) dialog.close();
    if (modal) dialog.showModal();
    else dialog.show();
  }

  function show(message, nextKind, canClose) {
    if (disposed) return;
    kind = nextKind;
    dialog.dataset.kind = nextKind;
    body.textContent = message.body;
    closeButton.hidden = !canClose;
    openDialog(nextKind === "card" || canClose);
    snow.setText(message.title);
    content.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  function showCard(card) {
    show(card, "card", true);
  }

  function showGreeting(finale, { canClose = true } = {}) {
    show(finale, "greeting", canClose);
  }

  function setGreetingClosable(canClose) {
    if (kind !== "greeting") return;
    if (!canClose && document.activeElement === closeButton) {
      heading.focus({ preventScroll: true });
    }
    closeButton.hidden = !canClose;
    if (dialog.open && dialog.matches(":modal") !== canClose) {
      openDialog(canClose);
      heading.focus({ preventScroll: true });
      snow.resize();
    }
  }

  function close() {
    if (!dialog.open) return;
    kind = undefined;
    dialog.close();
    snow.setText("");
    document.querySelector("#world")?.focus({ preventScroll: true });
  }

  function closeFromUser() {
    if (!dialog.open || closeButton.hidden) return;
    const onClose = kind === "card" ? onCloseCard : onCloseGreeting;
    close();
    onClose?.();
  }

  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      closeFromUser();
    },
    listenerOptions,
  );

  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      const active = document.activeElement;
      const focusClose =
        !closeButton.hidden &&
        (event.shiftKey ? active !== closeButton : active === content);
      (focusClose ? closeButton : content).focus();
    },
    listenerOptions,
  );

  for (const eventType of ["pointerdown", "pointerup", "click"]) {
    dialog.addEventListener(
      eventType,
      (event) => event.stopPropagation(),
      listenerOptions,
    );
  }
  closeButton.addEventListener("click", closeFromUser, listenerOptions);

  function hideNotice() {
    clearTimeout(noticeTimeout);
    notice.hidden = true;
    noticeMessage.textContent = "";
    reloadButton.onclick = null;
  }

  function showNotice(
    message,
    { durationMs = defaultNoticeDurationMs, reloadAction } = {},
  ) {
    if (disposed) return;
    clearTimeout(noticeTimeout);
    reloadButton.hidden = !reloadAction;
    reloadButton.onclick = reloadAction ?? null;
    notice.hidden = false;
    noticeMessage.textContent = message;
    noticeTimeout = setTimeout(hideNotice, durationMs);
  }

  function dispose() {
    disposed = true;
    close();
    hideNotice();
    listeners.abort();
    snow.dispose();
    dialog.remove();
    notice.remove();
  }

  return {
    showCard,
    showGreeting,
    setGreetingClosable,
    close,
    showNotice,
    hideNotice,
    dispose,
  };
}
