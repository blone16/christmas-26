import assert from "node:assert/strict";
import test from "node:test";
import { createGameState, getTargetId, reduceGame } from "../src/game.js";

const ornamentOrder = [
  "bauble-3",
  "bauble-5",
  "bauble-1",
  "bauble-4",
  "bauble-2",
];
const content = {
  version: 1,
  cards: ornamentOrder.map((ornamentId, round) => ({
    id: `card-${round + 1}`,
    ornamentId,
    title: `Card ${round + 1}`,
    body: "Card body",
  })),
  finale: { title: "Final greeting", body: "Greeting body" },
};

function dispatch(state, type, payload) {
  return reduceGame(Object.freeze(state), { type, ...payload }, content);
}

function enterIntro() {
  return dispatch(createGameState(), "READY");
}

function enterExploring() {
  return dispatch(enterIntro(), "ENTER_SCENE");
}

function startSearching() {
  return dispatch(enterExploring(), "START_GAME");
}

function openLastCard() {
  let state = startSearching();
  for (const ornamentId of ornamentOrder.slice(0, -1)) {
    state = dispatch(state, "SELECT", { ornamentId });
    state = dispatch(state, "CLOSE_CARD");
  }
  return dispatch(state, "SELECT", { ornamentId: "bauble-2" });
}

test("a fresh game starts loading with no target", () => {
  const loading = createGameState();
  assert.deepEqual(loading, { phase: "loading", round: 0, error: null });
  assert.equal(getTargetId(loading, content), null);
  assert.strictEqual(
    dispatch(loading, "SELECT", { ornamentId: "bauble-3" }),
    loading,
  );
  assert.strictEqual(dispatch(loading, "ENTER_SCENE"), loading);
  assert.strictEqual(dispatch(loading, "START_GAME"), loading);
  assert.strictEqual(dispatch(loading, "FINALE_DONE"), loading);
});

test("READY transitions loading to intro with no target", () => {
  const intro = enterIntro();
  assert.deepEqual(intro, { phase: "intro", round: 0, error: null });
  assert.equal(getTargetId(intro, content), null);
  assert.strictEqual(dispatch(intro, "READY"), intro);
  assert.strictEqual(dispatch(intro, "START_GAME"), intro);
  assert.strictEqual(
    dispatch(intro, "SELECT", { ornamentId: "bauble-3" }),
    intro,
  );
  assert.strictEqual(dispatch(intro, "CLOSE_CARD"), intro);
  assert.strictEqual(dispatch(intro, "FINALE_DONE"), intro);
});

test("ENTER_SCENE transitions intro to exploring and is a no-op elsewhere", () => {
  const intro = enterIntro();
  const exploring = dispatch(intro, "ENTER_SCENE");
  assert.deepEqual(exploring, { phase: "exploring", round: 0, error: null });
  assert.equal(getTargetId(exploring, content), null);
  assert.strictEqual(dispatch(exploring, "READY"), exploring);
  assert.strictEqual(dispatch(exploring, "ENTER_SCENE"), exploring);
  assert.strictEqual(
    dispatch(exploring, "SELECT", { ornamentId: "bauble-3" }),
    exploring,
  );
  assert.strictEqual(dispatch(exploring, "CLOSE_CARD"), exploring);
  assert.strictEqual(dispatch(exploring, "FINALE_DONE"), exploring);
});

test("START_GAME transitions exploring to searching and is a no-op elsewhere", () => {
  const exploring = enterExploring();
  const searching = dispatch(exploring, "START_GAME");
  assert.deepEqual(searching, { phase: "searching", round: 0, error: null });
  assert.equal(getTargetId(searching, content), "bauble-3");
  assert.strictEqual(dispatch(searching, "READY"), searching);
  assert.strictEqual(dispatch(searching, "ENTER_SCENE"), searching);
  assert.strictEqual(dispatch(searching, "START_GAME"), searching);
  assert.strictEqual(dispatch(searching, "CLOSE_CARD"), searching);
  assert.strictEqual(dispatch(searching, "FINALE_DONE"), searching);
});

test("a wrong ornament leaves the searching snapshot untouched", () => {
  const searching = startSearching();
  assert.strictEqual(
    dispatch(searching, "SELECT", { ornamentId: "bauble-1" }),
    searching,
  );
});

test("the next round starts only after closing the current card", () => {
  const searching = startSearching();
  const card = dispatch(searching, "SELECT", { ornamentId: "bauble-3" });
  assert.deepEqual(card, { phase: "card", round: 0, error: null });
  assert.equal(getTargetId(card, content), null);
  assert.strictEqual(
    dispatch(card, "SELECT", { ornamentId: "bauble-5" }),
    card,
  );
  assert.strictEqual(
    dispatch(card, "SELECT", { ornamentId: "bauble-3" }),
    card,
  );
  assert.strictEqual(dispatch(card, "READY"), card);
  assert.strictEqual(dispatch(card, "ENTER_SCENE"), card);
  assert.strictEqual(dispatch(card, "START_GAME"), card);
  assert.strictEqual(dispatch(card, "FINALE_DONE"), card);

  const next = dispatch(card, "CLOSE_CARD");
  assert.deepEqual(next, { phase: "searching", round: 1, error: null });
  assert.equal(getTargetId(next, content), "bauble-5");
  assert.strictEqual(dispatch(next, "CLOSE_CARD"), next);
});

test("closing the fifth card starts the finale once", () => {
  const finalCard = openLastCard();
  assert.deepEqual(finalCard, { phase: "card", round: 4, error: null });
  assert.strictEqual(dispatch(finalCard, "FINALE_DONE"), finalCard);

  const finale = dispatch(finalCard, "CLOSE_CARD");
  assert.deepEqual(finale, { phase: "finale", round: 4, error: null });
  assert.equal(getTargetId(finale, content), null);
  assert.strictEqual(dispatch(finale, "ENTER_SCENE"), finale);
  assert.strictEqual(dispatch(finale, "START_GAME"), finale);
  assert.strictEqual(dispatch(finale, "CLOSE_CARD"), finale);
  assert.strictEqual(dispatch(finale, "CLOSE_GREETING"), finale);
});

test("finale completion activates the greeting once", () => {
  const finale = dispatch(openLastCard(), "CLOSE_CARD");
  const greeting = dispatch(finale, "FINALE_DONE");
  assert.deepEqual(greeting, { phase: "greeting", round: 4, error: null });
  assert.equal(getTargetId(greeting, content), null);
  assert.strictEqual(dispatch(greeting, "ENTER_SCENE"), greeting);
  assert.strictEqual(dispatch(greeting, "START_GAME"), greeting);
  assert.strictEqual(dispatch(greeting, "FINALE_DONE"), greeting);
});

test("closing the greeting completes the game until a fresh state is created", () => {
  const finale = dispatch(openLastCard(), "CLOSE_CARD");
  const greeting = dispatch(finale, "FINALE_DONE");
  const complete = dispatch(greeting, "CLOSE_GREETING");
  assert.deepEqual(complete, { phase: "complete", round: 4, error: null });
  assert.equal(getTargetId(complete, content), null);
  assert.strictEqual(dispatch(complete, "READY"), complete);
  assert.strictEqual(dispatch(complete, "ENTER_SCENE"), complete);
  assert.strictEqual(dispatch(complete, "START_GAME"), complete);
  assert.strictEqual(
    dispatch(complete, "SELECT", { ornamentId: "bauble-3" }),
    complete,
  );
  assert.strictEqual(dispatch(complete, "CLOSE_CARD"), complete);
  assert.strictEqual(dispatch(complete, "FINALE_DONE"), complete);
  assert.strictEqual(dispatch(complete, "CLOSE_GREETING"), complete);
  assert.strictEqual(
    dispatch(complete, "ERROR", { message: "Late error" }),
    complete,
  );

  const fresh = createGameState();
  assert.deepEqual(fresh, { phase: "loading", round: 0, error: null });
  assert.notStrictEqual(fresh, createGameState());
  const intro = dispatch(fresh, "READY");
  assert.equal(intro.phase, "intro");
  const exploring = dispatch(intro, "ENTER_SCENE");
  assert.equal(exploring.phase, "exploring");
  assert.equal(
    getTargetId(dispatch(exploring, "START_GAME"), content),
    "bauble-3",
  );
});

test("ERROR preserves the current round from loading, intro, exploring, and searching", () => {
  const message = "Could not load Christmas content";
  const failedLoad = reduceGame(
    createGameState(),
    { type: "ERROR", message },
    null,
  );
  assert.deepEqual(failedLoad, { phase: "error", round: 0, error: message });
  assert.equal(getTargetId(failedLoad, null), null);
  assert.strictEqual(dispatch(failedLoad, "ENTER_SCENE"), failedLoad);
  assert.strictEqual(dispatch(failedLoad, "START_GAME"), failedLoad);
  assert.strictEqual(dispatch(failedLoad, "FINALE_DONE"), failedLoad);

  const failedIntro = dispatch(enterIntro(), "ERROR", { message });
  assert.deepEqual(failedIntro, { phase: "error", round: 0, error: message });

  const failedExploring = dispatch(enterExploring(), "ERROR", { message });
  assert.deepEqual(failedExploring, {
    phase: "error",
    round: 0,
    error: message,
  });

  const firstCard = dispatch(startSearching(), "SELECT", {
    ornamentId: "bauble-3",
  });
  const nextSearch = dispatch(firstCard, "CLOSE_CARD");
  const failedSearch = dispatch(nextSearch, "ERROR", { message });
  assert.deepEqual(failedSearch, { phase: "error", round: 1, error: message });
  assert.equal(getTargetId(failedSearch, content), null);
  assert.strictEqual(dispatch(failedSearch, "READY"), failedSearch);
  assert.strictEqual(dispatch(failedSearch, "FINALE_DONE"), failedSearch);
});
