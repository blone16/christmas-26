import { readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const fixture = new URL(
  "/tests/fixtures/cards.html",
  process.env.SITE_URL || "http://127.0.0.1:5173",
).href;
const content = JSON.parse(
  await readFile(
    new URL("../public/content/christmas.json", import.meta.url),
    "utf8",
  ),
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

try {
  await verifySnowTitles();
  const page = await browser.newPage({ viewport: { width: 980, height: 760 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });

  const openCard = page.getByRole("button", { name: "Open card" });
  const dialog = page.getByRole("dialog");
  const closeButton = () =>
    dialog.getByRole("button", { name: "Close", exact: true });
  const cardCloses = page.locator("#card-closes");
  const canvas = page.locator("#world");

  await page.goto(fixture);
  await openCard.click();
  await expect(
    dialog,
    "opening a fixture card shows its named dialog",
  ).toHaveAccessibleName(content.cards[0].title, { timeout: 3000 });
  await expect(
    dialog.getByText(content.cards[0].body, { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveCount(1);

  for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    expect(
      await dialog.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    ).toBe(true);
  }
  await page.mouse.click(4, 260);
  await expect(dialog).toBeVisible();
  await expect(page.locator("#canvas-clicks")).toHaveText("0");

  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(cardCloses).toHaveText("1");
  await expect(canvas).toBeFocused();

  await openCard.click();
  await closeButton().dblclick();
  await expect(dialog).toBeHidden();
  await expect(cardCloses).toHaveText("2");
  await expect(canvas).toBeFocused();

  await openCard.click();
  await page.evaluate(() => window.cardHarness.close());
  await expect(dialog).toBeHidden();
  await expect(cardCloses).toHaveText("2");

  await page.evaluate(() => window.cardHarness.showGreeting(false));
  await expect(dialog).toHaveAccessibleName(content.finale.title);
  await expect(dialog.getByRole("button")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(page.locator("#greeting-closes")).toHaveText("0");

  await page.evaluate(() => window.cardHarness.setGreetingClosable(true));
  await expect(closeButton()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("#greeting-closes")).toHaveText("1");
  await expect(cardCloses).toHaveText("2");

  await page.evaluate(() => window.cardHarness.showInstruction());
  const instruction = page.getByText(
    "Find the bauble with a different shade.",
    {
      exact: true,
    },
  );
  await expect(instruction).toBeVisible();
  await expect(instruction).toBeHidden();
  await page.evaluate(() => window.cardHarness.showError());
  await expect(
    page.getByText("Unable to load holiday messages.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.locator("#reloads")).toHaveText("1");

  const longTitle =
    "Warmest Christmas wishes, dear friend, a gentle greeting across a long winter night";
  const literalMarkup =
    '<img src=x onerror="document.body.dataset.markupRan=1">';
  const lastLine = "This is the final line of the card.";
  const longBody = `${Array.from(
    { length: 20 },
    (_, index) =>
      `Paragraph ${index + 1} · The Christmas season brings golden lights, crisp white snow, and tiny blossoms beside the window.`,
  ).join("\n\n")}\n\n${literalMarkup}\n\n${lastLine}`;
  content.cards[0] = { ...content.cards[0], title: longTitle, body: longBody };

  await page.route("**/content/christmas.json", (route) =>
    route.fulfill({ json: content }),
  );

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 360, height: 640 },
  ]) {
    await page.setViewportSize(viewport);
    await page.reload();
    await openCard.click();
    await expect(dialog).toHaveAccessibleName(longTitle);
    const message = dialog.getByText(lastLine, { exact: false });
    expect(await message.textContent()).toBe(longBody);
    expect(
      await message.evaluate((element) => getComputedStyle(element).whiteSpace),
    ).toBe("pre-wrap");
    await expect(dialog.locator("img")).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveAttribute("data-markup-ran");
    await expectReadableEnd(page, dialog, message, lastLine);
    await expect(closeButton()).toBeInViewport();

    await page.setViewportSize({
      width: viewport.height,
      height: viewport.width,
    });
    await expect(dialog).toHaveAccessibleName(longTitle);
    await expectReadableEnd(page, dialog, message, lastLine);
    await expect(closeButton()).toBeInViewport();
    await closeButton().click();
    await expect(dialog).toBeHidden();
    await expect(cardCloses).toHaveText("1");
  }

  await openCard.click();
  await page.evaluate(() => window.cardHarness.dispose());
  await expect(dialog).toBeHidden();
  await expect(cardCloses).toHaveText("1");
  expect(errors).toEqual([]);
  console.log(
    "PASS: linked snow shader, glyph pixels, English font coverage, animation and reduced motion, font/shader/context fallbacks, card focus, single close callbacks, greeting lock, notices, and responsive English content.",
  );
} finally {
  await browser.close();
}

async function expectReadableEnd(page, dialog, message, lastLine) {
  const viewport = page.viewportSize();
  const bounds = await dialog.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(15);
  expect(bounds.y).toBeGreaterThanOrEqual(15);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width - 15);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height - 15);

  await message.hover();
  await page.mouse.wheel(0, 5000);
  await expect
    .poll(() =>
      message.evaluate((element, line) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        range.setStart(
          element.firstChild,
          element.textContent.length - line.length,
        );
        const lineBounds = range.getBoundingClientRect();
        const scrollport = element.parentElement.getBoundingClientRect();
        return (
          lineBounds.top >= scrollport.top &&
          lineBounds.bottom <= scrollport.bottom
        );
      }, lastLine),
    )
    .toBe(true);
}

async function verifySnowTitles() {
  const title = "Warmest Christmas wishes, dear friend";
  const accents = "Joyful Greetings & Peace";
  for (const [width, height, reducedMotion] of [
    [1440, 1000, "no-preference"],
    [390, 844, "reduce"],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion,
    });
    const diagnostics = [];
    page.on("pageerror", (error) => diagnostics.push(error.message));
    page.on("console", (message) => {
      // Chrome reports a driver performance message when a screenshot reads the GPU surface.
      const readback =
        message.type() === "warning" &&
        /GL Driver Message .*GPU stall due to ReadPixels(?: \(this message will no longer repeat\))?$/.test(
          message.text(),
        );
      if (["error", "warning"].includes(message.type()) && !readback)
        diagnostics.push(message.text());
    });
    await page.addInitScript(() => {
      // Count actual GPU submissions in this isolated fixture, which has no scene renderer.
      window.titleDraws = 0;
      const original = WebGL2RenderingContext.prototype.drawElements;
      WebGL2RenderingContext.prototype.drawElements = function (...args) {
        window.titleDraws++;
        return original.apply(this, args);
      };
    });
    const card = structuredClone(content);
    card.cards[0].title = title;
    card.finale.title = accents;
    await page.route("**/content/christmas.json", (route) =>
      route.fulfill({ json: card }),
    );
    await page.goto(fixture);
    await page.getByRole("button", { name: "Open card" }).click();
    const dialog = page.getByRole("dialog");
    const canvas = dialog.locator('canvas[aria-hidden="true"]');
    await expect(dialog.getByRole("heading", { name: title })).toHaveCount(1);
    await expect(
      canvas,
      "the heading has a visible WebGL snow layer",
    ).toBeVisible({ timeout: 3000 });
    await expect
      .poll(() => page.evaluate(() => window.titleDraws))
      .toBeGreaterThan(0);
    await expectSettledTitle(canvas);
    const total = await page.evaluate(() => window.titleDraws);
    if (reducedMotion === "reduce") expect(total).toBe(1);
    else expect(total).toBeGreaterThan(1);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.titleDraws)).toBe(total);
    const linked = await canvas.evaluate((el) => {
      const gl = el.getContext("webgl2");
      const program = gl?.getParameter(gl.CURRENT_PROGRAM);
      return Boolean(
        program && gl.getProgramParameter(program, gl.LINK_STATUS),
      );
    });
    expect(linked).toBe(true);
    await expectSnowPixels(page, canvas);
    await dialog.screenshot({
      path: `.superpowers/sdd/christmas-bauble-cards/title-card-${width}x${height}.png`,
    });
    await page.evaluate(() => window.cardHarness.showGreeting(true));
    await expect(dialog.getByRole("heading", { name: accents })).toHaveCount(1);
    await expect
      .poll(() => page.evaluate(() => window.titleDraws))
      .toBeGreaterThan(total);
    await expectSettledTitle(canvas);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "#christmas-card-title",
    });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts).toHaveLength(1);
    expect(fonts[0]).toMatchObject({
      familyName: "Spectral SemiBold",
      isCustomFont: true,
    });
    await cdp.detach();
    await expectSnowPixels(page, canvas);
    await canvas.screenshot({
      path: `.superpowers/sdd/christmas-bauble-cards/title-accents-${width}x${height}.png`,
    });
    if (reducedMotion === "no-preference") {
      await dialog.getByRole("button", { name: "Close" }).click();
      await page.emulateMedia({ reducedMotion: "reduce" });
      const before = await page.evaluate(() => window.titleDraws);
      await page.getByRole("button", { name: "Open card" }).click();
      await expect(canvas).toBeVisible();
      await expectSettledTitle(canvas);
      await page.waitForTimeout(150);
      expect(
        (await page.evaluate(() => window.titleDraws)) - before,
        "enabling reduced motion before opening a card renders one static title frame",
      ).toBe(1);
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    const originalCanvas = await canvas.elementHandle();
    for (let i = 0; i < 5; i++) {
      await dialog.getByRole("button", { name: "Close" }).click();
      const before = await page.evaluate(() => window.titleDraws);
      await page.getByRole("button", { name: "Open card" }).click();
      await expect
        .poll(() => page.evaluate(() => window.titleDraws))
        .toBeGreaterThan(before);
      expect(
        await originalCanvas.evaluate(
          (el) => el === document.querySelector("dialog canvas"),
        ),
      ).toBe(true);
    }
    await canvas.evaluate((el) =>
      el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
    );
    await expect(canvas).toBeHidden();
    await expect(dialog.getByRole("heading", { name: title })).toHaveCSS(
      "opacity",
      "1",
    );
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    expect(diagnostics).toEqual([]);
    await page.close();
  }

  const broken = await browser.newPage();
  let shaderAttempted = false;
  await broken.route("**/src/shaders/snow-text.frag.glsl?*", (route) => {
    shaderAttempted = true;
    return route.fulfill({
      contentType: "application/javascript",
      body: 'export default "invalid shader";',
    });
  });
  await broken.goto(fixture);
  await broken.getByRole("button", { name: "Open card" }).click();
  await broken.evaluate(() =>
    document.fonts.ready.then(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    ),
  );
  expect(shaderAttempted).toBe(true);
  await expect(
    broken.getByRole("heading", { name: content.cards[0].title }),
  ).toHaveCSS("opacity", "1");
  await expect(broken.locator("dialog canvas")).toBeHidden();
  await broken.getByRole("button", { name: "Close" }).click();
  await expect(broken.getByRole("dialog")).toBeHidden();
  await broken.close();

  const page = await browser.newPage();
  let blockedFonts = 0;
  await page.route("**/fonts/**", (route) => {
    blockedFonts++;
    return route.abort();
  });
  await page.goto(fixture);
  await page.getByRole("button", { name: "Open card" }).click();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(blockedFonts).toBeGreaterThan(0);
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: content.cards[0].title }),
  ).toHaveCSS("opacity", "1");
  await expect(dialog.locator("canvas")).toBeHidden();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.close();
}

async function expectSettledTitle(canvas) {
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const gl = element.getContext("webgl2");
        const program = gl?.getParameter(gl.CURRENT_PROGRAM);
        if (!program) return null;
        const reveal = gl.getUniformLocation(program, "uReveal");
        return gl.getUniform(program, reveal);
      }),
    )
    .toBe(1);
}

async function expectSnowPixels(page, canvas) {
  const png = (await canvas.screenshot()).toString("base64");
  const colors = await page.evaluate(async (encoded) => {
    const image = new Image();
    image.src = "data:image/png;base64," + encoded;
    await image.decode();
    const raster = document.createElement("canvas");
    raster.width = image.width;
    raster.height = image.height;
    const ctx = raster.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, image.width, image.height);
    let ink = 0,
      frost = 0,
      borderInk = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3);
      if (r < 155 && g < 100 && b < 110) {
        ink++;
        const y = Math.floor(i / 4 / image.width);
        if (y === 0 || y === image.height - 1) borderInk++;
      }
      if (b > r + 6 && g > r && b > 150) frost++;
    }
    return { ink, frost, borderInk };
  }, png);
  expect(colors.ink, "readable burgundy letterforms").toBeGreaterThan(30);
  expect(colors.frost, "icy snow visible on letters").toBeGreaterThan(15);
  expect(colors.borderInk, "accents and descenders fit inside texture").toBe(0);
}
