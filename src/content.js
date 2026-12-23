import { assetUrl } from "./asset-url.js";
const allowedOrnamentIds = new Set([
  "bauble-1",
  "bauble-2",
  "bauble-3",
  "bauble-4",
  "bauble-5",
]);

/**
 * @typedef {{ title: string, body: string }} Greeting
 * @typedef {Greeting & { id: string, ornamentId: string }} Card
 * @typedef {{ version: 1, cards: Card[], finale: Greeting }} ChristmasContent
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @param {string} field
 * @returns {string}
 */
function requireText(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${field} must be a non-empty string`);
  }
  return value;
}

/**
 * @param {unknown} input
 * @returns {ChristmasContent}
 */
export function validateContent(input) {
  if (!isObject(input)) {
    throw new Error("Christmas content must be an object");
  }
  if (input.version !== 1) {
    throw new Error("Christmas content version must be 1");
  }
  if (
    !Array.isArray(input.cards) ||
    input.cards.length !== allowedOrnamentIds.size
  ) {
    throw new Error(
      "Christmas content cards must contain exactly five entries",
    );
  }

  const cardIds = new Set();
  const ornamentIds = new Set();
  for (const [index, card] of input.cards.entries()) {
    const field = `cards[${index}]`;
    if (!isObject(card)) {
      throw new Error(`${field} must be an object`);
    }

    const id = requireText(card.id, `${field}.id`);
    const ornamentId = requireText(card.ornamentId, `${field}.ornamentId`);
    if (cardIds.has(id)) {
      throw new Error(`Duplicate card id at ${field}.id: ${id}`);
    }
    if (!allowedOrnamentIds.has(ornamentId)) {
      throw new Error(`Unknown ${field}.ornamentId: ${ornamentId}`);
    }
    if (ornamentIds.has(ornamentId)) {
      throw new Error(`Duplicate ${field}.ornamentId: ${ornamentId}`);
    }

    requireText(card.title, `${field}.title`);
    requireText(card.body, `${field}.body`);
    cardIds.add(id);
    ornamentIds.add(ornamentId);
  }

  if (!isObject(input.finale)) {
    throw new Error("Christmas content finale must be an object");
  }
  requireText(input.finale.title, "finale.title");
  requireText(input.finale.body, "finale.body");

  return /** @type {ChristmasContent} */ (input);
}

/**
 * @param {string} [url]
 * @returns {Promise<ChristmasContent>}
 */
export async function loadContent(url = assetUrl("content/christmas.json")) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Failed to load Christmas content (HTTP ${response.status})`,
    );
  }

  let input;
  try {
    input = await response.json();
  } catch (error) {
    throw new Error("Christmas content is not valid JSON", { cause: error });
  }
  return validateContent(input);
}
