import "./style.css";
import { createCard3D } from "./card3d.js";
import { createCards } from "./cards.js";
import { loadContent } from "./content.js";
import { createFinale } from "./finale.js";
import { createGameState, getTargetId, reduceGame } from "./game.js";
import { createFinaleOverlay } from "./finale-overlay.js";
import { createIntro } from "./intro.js";
import { createMinigamePrompt } from "./minigame-prompt.js";
import { ORNAMENT_LAYOUT } from "./ornament-layout.js";
import { createOrnaments } from "./ornaments.js";
import { createWorld } from "./world.js";
import { createSnowfall } from "./snow.js";
import { createAudio } from "./audio.js";

const INITIAL_HINT =
  "Find the bauble with a slightly different shade. Drag to orbit, scroll or pinch to zoom.";

const canvas = document.querySelector("#world");
const cardsRoot = document.querySelector("#cards-ui");
const world = createWorld(canvas);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const snowfall = createSnowfall({ world, reducedMotion });
const audio = createAudio({ root: cardsRoot });
let selectionTimer;

let state = createGameState();
let content = null;
let ornaments = null;
let disposed = false;
let dispatching = false;
const queue = [];

const cards = createCards({
  root: cardsRoot,
  onCloseCard() {
    if (state.phase === "card") dispatch({ type: "CLOSE_CARD" });
  },
  onCloseGreeting() {
    if (state.phase === "greeting") dispatch({ type: "CLOSE_GREETING" });
  },
});

const finale = createFinale({ world, reducedMotion });

const card3d = createCard3D({
  world,
  root: cardsRoot,
  reducedMotion,
  onClose() {
    if (state.phase === "card") dispatch({ type: "CLOSE_CARD" });
  },
  onCloseStart() {
    audio.play("close");
  },
});

const finaleOverlay = createFinaleOverlay({
  root: cardsRoot,
  reducedMotion,
  onClose() {
    if (state.phase === "greeting") dispatch({ type: "CLOSE_GREETING" });
  },
});

const intro = createIntro({
  root: cardsRoot,
  reducedMotion,
  onEnter() {
    audio.play("enter");
    if (state.phase === "intro") dispatch({ type: "ENTER_SCENE" });
  },
});

const minigamePrompt = createMinigamePrompt({
  root: cardsRoot,
  onStart() {
    if (state.phase === "exploring") dispatch({ type: "START_GAME" });
  },
});

function applyPhaseTransition(prevPhase, nextState) {
  ornaments?.setInteractive(
    ["exploring", "searching", "complete"].includes(nextState.phase),
  );
  switch (nextState.phase) {
    case "intro":
      world.setTreeHighlight(false);
      world.controls.enabled = false;
      ornaments?.setEnabled(false);
      ornaments?.setGlow(false);
      intro.show();
      break;
    case "exploring":
      intro.hide();
      world.setTreeHighlight(false);
      world.setMood("warm");
      world.controls.enabled = true;
      ornaments?.setEnabled(false);
      ornaments?.setGlow(false);
      minigamePrompt.arm();
      break;
    case "searching": {
      if (prevPhase === "card") card3d.close();
      minigamePrompt.hide();
      world.controls.enabled = true;
      world.setMood("spotlight");
      world.setTreeHighlight(true);
      if (prevPhase === "exploring") {
        const treeTarget = world.getTreeTarget();
        if (treeTarget) {
          world.glideToTree(treeTarget, { immediate: reducedMotion });
        }
        cards.showNotice(INITIAL_HINT);
      }
      ornaments?.setEnabled(true);
      ornaments?.setGlow(true);
      ornaments?.setTarget(getTargetId(nextState, content));
      world.invalidate();
      break;
    }
    case "card":
      audio.play("paper");
      cards.hideNotice();
      world.setTreeHighlight(true);
      world.controls.enabled = false;
      ornaments?.setEnabled(false);
      ornaments?.setTarget(null);
      card3d.show(content.cards[nextState.round]);
      break;
    case "finale":
      audio.play("sparkle");
      if (prevPhase === "card") card3d.close();
      cards.hideNotice();
      finaleOverlay.hide();
      world.setTreeHighlight(false);
      world.controls.enabled = false;
      ornaments?.setEnabled(false);
      ornaments?.setGlow(false);
      ornaments?.setTarget(null);
      finale.play({
        onComplete() {
          if (state.phase === "finale") dispatch({ type: "FINALE_DONE" });
        },
      });
      break;
    case "greeting":
      cards.hideNotice();
      world.setTreeHighlight(false);
      world.controls.enabled = false;
      ornaments?.setEnabled(false);
      ornaments?.setTarget(null);
      finaleOverlay.show(content.finale);
      break;
    case "complete":
      if (prevPhase === "card") card3d.close();
      cards.hideNotice();
      minigamePrompt.hide();
      finaleOverlay.hide();
      cards.close();
      finale.stop();
      ornaments?.setEnabled(false);
      ornaments?.setGlow(false);
      ornaments?.setTarget(null);
      world.setTreeHighlight(false);
      world.setMood("warm");
      world.glideToOverview({ immediate: reducedMotion });
      world.controls.enabled = true;
      world.invalidate();
      break;
    case "error":
      if (prevPhase === "card") card3d.close();
      cards.hideNotice();
      intro.hide();
      minigamePrompt.hide();
      finaleOverlay.hide();
      cards.close();
      finale.stop();
      ornaments?.setEnabled(false);
      ornaments?.setGlow(false);
      ornaments?.setTarget(null);
      world.setTreeHighlight(false);
      world.setMood("warm");
      world.controls.enabled = true;
      world.invalidate();
      cards.showNotice(nextState.error ?? "Unable to load holiday messages.", {
        reloadAction: () => window.location.reload(),
      });
      break;
  }
}

function dispatch(event) {
  if (disposed) return;
  queue.push(event);
  if (dispatching) return;
  dispatching = true;
  try {
    while (queue.length > 0 && !disposed) {
      const nextEvent = queue.shift();
      const prevPhase = state.phase;
      const nextState = reduceGame(state, nextEvent, content);
      if (nextState === state) continue;
      state = nextState;
      applyPhaseTransition(prevPhase, state);
    }
  } finally {
    dispatching = false;
  }
}

async function start() {
  const contentPromise = loadContent();
  const [worldResult, contentResult] = await Promise.allSettled([
    world.ready,
    contentPromise,
  ]);
  if (disposed) return;

  if (worldResult.status === "rejected") {
    const error = worldResult.reason;
    if (error?.name !== "AbortError") {
      console.error("The pack 1 environment could not load.", error);
      dispatch({
        type: "ERROR",
        message: "Unable to load the Christmas scene.",
      });
    }
    return;
  }

  if (contentResult.status === "rejected") {
    console.error("Christmas content could not load.", contentResult.reason);
    dispatch({
      type: "ERROR",
      message: "Unable to read holiday wishes.",
    });
    return;
  }

  content = contentResult.value;
  try {
    ornaments = createOrnaments({
      world,
      layout: ORNAMENT_LAYOUT,
      reducedMotion,
      onTap() {
        if (state.phase === "exploring" || state.phase === "complete")
          audio.play("tap");
      },
      onSelect(ornamentId) {
        if (state.phase !== "searching" || selectionTimer !== undefined) return;
        const correct = ornamentId === getTargetId(state, content);
        audio.play(correct ? "correct" : "tap");
        if (!correct || reducedMotion) {
          dispatch({ type: "SELECT", ornamentId });
          return;
        }
        // Let the tapped bauble move before the card covers the tree.
        ornaments.setEnabled(false);
        selectionTimer = setTimeout(() => {
          selectionTimer = undefined;
          if (!disposed && state.phase === "searching")
            dispatch({ type: "SELECT", ornamentId });
        }, 260);
      },
    });
  } catch (error) {
    console.error("Could not initialize ornaments.", error);
    dispatch({
      type: "ERROR",
      message: "Unable to prepare the ornaments.",
    });
    return;
  }

  dispatch({ type: "READY" });
}

start();

function dispose() {
  if (disposed) return;
  disposed = true;
  clearTimeout(selectionTimer);
  audio.dispose();
  window.removeEventListener("pagehide", pageHidden);
  intro.dispose();
  minigamePrompt.dispose();
  card3d.dispose();
  snowfall.dispose();
  finaleOverlay.dispose();
  cards.dispose();
  finale.dispose();
  ornaments?.dispose();
  world.dispose();
}
function pageHidden(event) {
  if (!event.persisted) dispose();
}
window.addEventListener("pagehide", pageHidden);
if (import.meta.hot) import.meta.hot.dispose(dispose);
