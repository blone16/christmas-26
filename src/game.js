/**
 * @typedef {"loading" | "intro" | "exploring" | "searching" | "card" | "finale" | "greeting" | "complete" | "error"} GamePhase
 * @typedef {{ phase: GamePhase, round: number, error: string | null }} GameState
 * @typedef {import("./content.js").ChristmasContent} ChristmasContent
 * @typedef {
 *   { type: "READY" | "ENTER_SCENE" | "START_GAME" | "CLOSE_CARD" | "FINALE_DONE" | "CLOSE_GREETING" } |
 *   { type: "SELECT", ornamentId: string } |
 *   { type: "ERROR", message: string }
 * } GameEvent
 */

/** @returns {GameState} */
export function createGameState() {
  return { phase: "loading", round: 0, error: null };
}

/**
 * @param {GameState} state
 * @param {ChristmasContent | null} content
 * @returns {string | null}
 */
export function getTargetId(state, content) {
  if (state.phase !== "searching") return null;
  return content?.cards[state.round]?.ornamentId ?? null;
}

/**
 * @param {GameState} state
 * @param {GameEvent} event
 * @param {ChristmasContent | null} content
 * @returns {GameState}
 */
export function reduceGame(state, event, content) {
  switch (event.type) {
    case "READY":
      if (state.phase === "loading") return { ...state, phase: "intro" };
      break;
    case "ENTER_SCENE":
      if (state.phase === "intro") return { ...state, phase: "exploring" };
      break;
    case "START_GAME":
      if (state.phase === "exploring") return { ...state, phase: "searching" };
      break;
    case "SELECT": {
      const targetId = getTargetId(state, content);
      if (targetId !== null && event.ornamentId === targetId) {
        return { ...state, phase: "card" };
      }
      break;
    }
    case "CLOSE_CARD":
      if (state.phase === "card" && content) {
        const nextRound = state.round + 1;
        if (nextRound === content.cards.length)
          return { ...state, phase: "finale" };
        return { ...state, phase: "searching", round: nextRound };
      }
      break;
    case "FINALE_DONE":
      if (state.phase === "finale") return { ...state, phase: "greeting" };
      break;
    case "CLOSE_GREETING":
      if (state.phase === "greeting") return { ...state, phase: "complete" };
      break;
    case "ERROR":
      if (
        state.phase === "loading" ||
        state.phase === "intro" ||
        state.phase === "exploring" ||
        state.phase === "searching"
      ) {
        return { ...state, phase: "error", error: event.message };
      }
      break;
  }

  return state;
}
