import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadContent, validateContent } from "../src/content.js";

function validContent() {
  return {
    version: 1,
    cards: [
      {
        id: "card-1",
        ornamentId: "bauble-3",
        title: "  Thiệp đầu  ",
        body: "Dòng một\nDòng hai với <strong>chữ</strong> & ký tự.\n",
      },
      { id: "card-2", ornamentId: "bauble-1", title: "Thiệp hai", body: "Hai" },
      { id: "card-3", ornamentId: "bauble-2", title: "Thiệp ba", body: "Ba" },
      { id: "card-4", ornamentId: "bauble-4", title: "Thiệp tư", body: "Tư" },
      { id: "card-5", ornamentId: "bauble-5", title: "Thiệp năm", body: "Năm" },
    ],
    finale: { title: "Lời chúc cuối", body: "Giáng sinh" },
  };
}

test("validation preserves the JSON card order without changing the input", () => {
  const input = validContent();
  const expected = structuredClone(input);
  for (const card of input.cards) Object.freeze(card);
  Object.freeze(input.cards);
  Object.freeze(input.finale);
  Object.freeze(input);

  assert.deepEqual(validateContent(input), expected);
  assert.deepEqual(input, expected);
});

test("validation keeps card text, line breaks, and markup as literal strings", () => {
  const { cards } = validateContent(validContent());

  assert.equal(cards[0].title, "  Thiệp đầu  ");
  assert.equal(
    cards[0].body,
    "Dòng một\nDòng hai với <strong>chữ</strong> & ký tự.\n",
  );
});

test("validation rejects unsupported versions", () => {
  assert.throws(
    () => validateContent({ ...validContent(), version: 2 }),
    /version/i,
  );
  assert.throws(
    () => validateContent({ ...validContent(), version: "1" }),
    /version/i,
  );
});

test("validation requires exactly five cards", () => {
  const input = validContent();
  assert.throws(
    () => validateContent({ ...input, cards: input.cards.slice(0, 4) }),
    /cards.*five/i,
  );
  assert.throws(
    () =>
      validateContent({ ...input, cards: [...input.cards, input.cards[0]] }),
    /cards.*five/i,
  );
});

test("validation rejects duplicate and blank card identifiers", () => {
  const input = validContent();
  input.cards[1].id = input.cards[0].id;
  assert.throws(() => validateContent(input), /duplicate.*card.*id/i);

  input.cards[1].id = " ";
  assert.throws(() => validateContent(input), /cards\[1\]\.id/i);
});

test("validation rejects duplicate ornament identifiers", () => {
  const input = validContent();
  input.cards[1].ornamentId = input.cards[0].ornamentId;

  assert.throws(() => validateContent(input), /duplicate.*ornamentId/i);
});

test("validation rejects unknown ornament identifiers", () => {
  const input = validContent();
  input.cards[0].ornamentId = "bauble-6";

  assert.throws(() => validateContent(input), /ornamentId.*bauble-6/i);
});

for (const [field, invalidValues] of [
  ["title", ["", 123]],
  ["body", [" \n ", { text: "Lời nhắn" }]],
]) {
  test(`validation requires a nonblank string for each card ${field}`, () => {
    const input = validContent();
    for (const invalidValue of invalidValues) {
      input.cards[0][field] = invalidValue;
      assert.throws(
        () => validateContent(input),
        new RegExp(`cards\\[0\\]\\.${field}`, "i"),
      );
    }
  });

  test(`validation requires a nonblank string for the finale ${field}`, () => {
    const input = validContent();
    for (const invalidValue of invalidValues) {
      input.finale[field] = invalidValue;
      assert.throws(
        () => validateContent(input),
        new RegExp(`finale\\.${field}`, "i"),
      );
    }
  });
}

test("validation requires a finale object", () => {
  const input = validContent();
  delete input.finale;

  assert.throws(() => validateContent(input), /finale/i);
});

test("validation reports malformed root and card entries", () => {
  assert.throws(() => validateContent(null), /content.*object/i);

  const input = validContent();
  input.cards[2] = null;
  assert.throws(() => validateContent(input), /cards\[2\].*object/i);
});

test("loadContent fetches JSON and validates the result", async () => {
  const input = validContent();
  const contentUrl = (value) =>
    `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;

  assert.deepEqual(await loadContent(contentUrl(input)), input);
  await assert.rejects(
    loadContent(contentUrl({ ...input, version: 0 })),
    /version/i,
  );
});

test("the checked-in content has Vietnamese reminder cards and the approved finale message", async () => {
  const raw = await readFile(
    new URL("../public/content/christmas.json", import.meta.url),
    "utf8",
  );

  const content = validateContent(JSON.parse(raw));
  assert.deepEqual(content.finale, {
    title: "Merry Christmas",
    body: "Gửi chị một chút không khí Giáng sinh giữa những ngày cuối năm bận rộn. Với em, chị là người mà chỉ cần nhìn thấy thôi cũng thấy nhẹ lòng hơn. Cảm ơn chị vì sự dịu dàng và năng lượng tích cực chị mang đến. Mong những điều tốt đẹp cũng sẽ tìm đến chị, để chị luôn cảm thấy bình yên và được trân trọng, không chỉ trong mùa Noel này. Giáng sinh vui vẻ nhé chị!",
  });
  assert.equal(content.cards[0].title, "Nước");
  assert.equal(content.cards[4].title, "Giấc ngủ");
  assert.deepEqual(
    content.cards.map((card) => card.illustration),
    [0, 1, 2, 3, 4],
  );
  assert.ok(content.cards.every((card) => card.language === "vi"));
});
