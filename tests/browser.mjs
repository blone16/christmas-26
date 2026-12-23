import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const SITE_URL = process.env.SITE_URL || "http://127.0.0.1:5173";
const SCREENSHOT_DIR = new URL(
  "../test-results/browser/",
  import.meta.url,
);
const CONTENT = JSON.parse(
  await readFile(
    new URL("../public/content/christmas.json", import.meta.url),
    "utf8",
  ),
);

function screenshotPath(filename) {
  return fileURLToPath(new URL(filename, SCREENSHOT_DIR));
}

await mkdir(SCREENSHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-webgl",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

try {
  await runHappyPath();
  await runMobileAndRotationScenario();
  await runReducedMotionScenario();
  await runContentErrorScenarios();
  console.log(
    "PASS: intro -> exploring -> minigame prompt -> 5-round 3D card flow, stardust & bokeh finale, English overlay & decor layout (desktop & mobile), orbit/zoom, drag/pinch/cancel/occlusion guards, reload reset, mobile touch & rotation, reduced motion, accessibility, screenshots, and error fallbacks.",
  );
} finally {
  await browser.close();
}

async function waitForReady(page) {
  await expect(page.locator("#world")).toHaveAttribute(
    "data-scene-state",
    "ready",
    { timeout: 60000 },
  );
}

async function settleReducedMotion(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.waitForTimeout(150);
}

async function expectFinaleOverlay(page, { timeout = 15000 } = {}) {
  const finaleDialog = page.locator(".christmas-finale");
  await expect(finaleDialog).toBeVisible({ timeout });
  await expect(finaleDialog).toHaveClass(/christmas-finale--revealed/, {
    timeout,
  });
  await expect(finaleDialog).toHaveAccessibleName(CONTENT.finale.title);
  expect(await finaleDialog.getAttribute("aria-modal")).toBe("true");
  await expect(
    finaleDialog.getByText(CONTENT.finale.body, { exact: true }),
  ).toBeVisible();
  const finaleClose = finaleDialog.locator(".christmas-finale__close");
  await expect(finaleClose).toBeVisible();
  await expect(finaleClose).toHaveText("Explore again");
  await assertOverlayDecorAndLayout(page, {
    overlaySelector: ".christmas-finale",
    decorSelector: ".christmas-decor--finale",
    stackSelector: ".christmas-finale__stack",
    interactiveSelector: ".christmas-finale__close",
  });
  return { finaleDialog, finaleClose };
}

async function assertOverlayDecorAndLayout(
  page,
  { overlaySelector, decorSelector, stackSelector, interactiveSelector },
) {
  const overlay = page.locator(overlaySelector);
  const decor = overlay.locator(decorSelector);
  await expect(decor).toHaveCount(1);
  await expect(decor).toHaveAttribute("aria-hidden", "true");
  expect(await decor.locator("svg").count()).toBeGreaterThan(0);
  expect(await decor.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe(
    "none",
  );

  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth > window.innerWidth,
    y: document.documentElement.scrollHeight > window.innerHeight,
  }));
  expect(overflow).toEqual({ x: false, y: false });

  const viewport = page.viewportSize();
  for (const selector of [stackSelector, interactiveSelector]) {
    const box = await overlay.locator(selector).boundingBox();
    expect(box, `${selector} has bounding box`).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 0.5);
  }

  const interactive = overlay.locator(interactiveSelector);
  const box = await interactive.boundingBox();
  const hitSelf = await interactive.evaluate(
    (el, { x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return Boolean(hit && (hit === el || el.contains(hit)));
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(hitSelf, `${interactiveSelector} is unobstructed at its center`).toBe(
    true,
  );
}

async function enterSearching(
  page,
  {
    useTouch = false,
    reducedMotion = false,
    introScreenshot = null,
    exploringScreenshot = null,
  } = {},
) {
  const intro = page.locator(".christmas-intro");
  await expect(intro).toBeVisible({ timeout: 5000 });
  await expect(intro).toHaveAccessibleName("CHRISTMAS");
  await assertOverlayDecorAndLayout(page, {
    overlaySelector: ".christmas-intro",
    decorSelector: ".christmas-decor--intro",
    stackSelector: ".christmas-intro__stack",
    interactiveSelector: ".christmas-intro__cta",
  });

  if (introScreenshot) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: screenshotPath(introScreenshot) });
  }

  if (useTouch) await intro.tap();
  else await intro.click();
  await expect(intro).toBeHidden({ timeout: 3000 });

  const promptButton = page.locator(".christmas-minigame-prompt");
  await expect(promptButton).toBeVisible({ timeout: 14000 });
  await expect(promptButton).toHaveText("Play mini-game");
  await expect(promptButton).toBeInViewport();

  if (exploringScreenshot) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: screenshotPath(exploringScreenshot) });
  }

  if (useTouch) await promptButton.tap();
  else await promptButton.click();
  await expect(promptButton).toBeHidden();

  if (reducedMotion) {
    await settleReducedMotion(page);
  } else {
    // Allow glideToTree camera transition (0.85s clamped at 0.1s/frame) to settle under SwiftShader.
    await page.waitForTimeout(3500);
  }
}

async function findTargetHuePixel(page) {
  const png = await page.locator("#world").screenshot();
  const base64 = png.toString("base64");
  return page.evaluate(async (encoded) => {
    const img = new Image();
    img.src = "data:image/png;base64," + encoded;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);
    const matches = [];
    const bins = new Map();
    const binSize = 16;
    for (let y = 0; y < img.height; y += 1) {
      for (let x = 0; x < img.width; x += 1) {
        const i = (y * img.width + x) * 4;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        // Target bauble renders with 1.65x unlit boost + additive halo bloom, distinct from #c92737 red decoys.
        if (r > 180 && b > g + 45 && b > r * 0.42 && b < r * 0.85) {
          const score = b - g;
          matches.push([x, y, score]);
          const bx = Math.floor(x / binSize);
          const by = Math.floor(y / binSize);
          const key = `${bx},${by}`;
          const bin = bins.get(key) ?? {
            bx,
            by,
            count: 0,
            sumX: 0,
            sumY: 0,
            sumScore: 0,
          };
          bin.count += 1;
          bin.sumX += x;
          bin.sumY += y;
          bin.sumScore += score;
          bins.set(key, bin);
        }
      }
    }
    if (!matches.length) return null;
    // Pick the densest 3x3 bin neighborhood so single-pixel outliers cannot hijack the target.
    let bestBin = null;
    let bestWeight = -1;
    for (const bin of bins.values()) {
      let neighborhoodCount = 0;
      let neighborhoodScore = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const neighbor = bins.get(`${bin.bx + dx},${bin.by + dy}`);
          if (neighbor) {
            neighborhoodCount += neighbor.count;
            neighborhoodScore += neighbor.sumScore;
          }
        }
      }
      const weight = neighborhoodCount * 1000 + neighborhoodScore;
      if (weight > bestWeight) {
        bestWeight = weight;
        bestBin = bin;
      }
    }
    if (!bestBin) return null;
    const anchorX = bestBin.sumX / bestBin.count;
    const anchorY = bestBin.sumY / bestBin.count;
    let sumX = 0,
      sumY = 0,
      count = 0;
    for (const [x, y] of matches) {
      if (Math.hypot(x - anchorX, y - anchorY) <= 24) {
        sumX += x;
        sumY += y;
        count++;
      }
    }
    return count >= 8
      ? [Math.round(sumX / count), Math.round(sumY / count), count]
      : null;
  }, base64);
}

async function clickRoundAndClose(
  page,
  round,
  {
    useTouch = false,
    doubleClose = false,
    checkCard5Holds = false,
    reducedMotion = false,
  } = {},
) {
  const closeButton = page.locator(".christmas-card3d__close");
  const target = await findTargetHuePixel(page);
  expect(
    target,
    `target bauble visible in viewport for round ${round + 1}`,
  ).not.toBeNull();
  const [x, y] = target;

  // Clicking empty sky away from the tree must not open a card.
  if (useTouch) {
    await page.touchscreen.tap(20, 20);
    await page.waitForTimeout(100);
  } else {
    await page.mouse.click(20, 20);
  }
  await expect(closeButton).toBeHidden();

  if (useTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(closeButton).toBeVisible({ timeout: 3000 });
  await expect(closeButton).toHaveText("Close");
  if (!useTouch) {
    await expect(closeButton).toBeFocused();
  }

  if (checkCard5Holds && round === CONTENT.cards.length - 1) {
    // Finale must not start while card 5 is still open.
    await page.waitForTimeout(300);
    await expect(closeButton).toBeVisible();
    await expect(page.locator(".christmas-finale")).toBeHidden();
  }

  if (doubleClose) {
    await closeButton.dblclick();
  } else if (useTouch) {
    await closeButton.tap();
  } else {
    await closeButton.click();
  }

  await expect(closeButton).toBeHidden();
  await expect(page.locator('.sr-only[role="status"]')).toHaveAttribute(
    "hidden",
    "",
    { timeout: 10000 },
  );
  if (reducedMotion) {
    await settleReducedMotion(page);
  }

  if (round < CONTENT.cards.length - 1) {
    await expect(page.locator("#world")).toBeFocused();
  }
}

async function runHappyPath() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  const modelRequests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
    if (response.url().includes("/models/")) modelRequests.push(response.url());
  });

  try {
    await page.goto(SITE_URL);
    await waitForReady(page);

    expect(modelRequests.length).toBeGreaterThan(1);
    expect(modelRequests.every((url) => url.includes("/models/pack01/"))).toBe(
      true,
    );

    await enterSearching(page, {
      introScreenshot: "intro-1440x1000.png",
      exploringScreenshot: "exploring-1440x1000.png",
    });

    const closeButton = page.locator(".christmas-card3d__close");
    const notice = page.locator(".christmas-notice");
    await expect(notice).toContainText("Find the bauble");
    await expect(notice).toBeHidden({ timeout: 8000 });
    await page.screenshot({ path: screenshotPath("searching-1440x1000.png") });

    // Empty click and drag across target do not open a card.
    const initial = await page.locator("#world").screenshot();
    await page.mouse.click(20, 20);
    await expect(closeButton).toBeHidden();

    const target1 = await findTargetHuePixel(page);
    expect(target1).not.toBeNull();
    const [target1X, target1Y] = target1;

    // Drag crossing directly over bauble-1 must not select it.
    await page.mouse.move(target1X - 40, target1Y);
    await page.mouse.down();
    await page.mouse.move(target1X, target1Y, { steps: 4 });
    await page.mouse.move(target1X + 40, target1Y, { steps: 4 });
    await page.mouse.up();
    await expect(closeButton).toBeHidden();

    // Orbit 180 degrees behind the house: clicking the previous target coords must not select.
    await page.mouse.move(720, 500);
    await page.mouse.down();
    await page.mouse.move(1120, 500, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const orbited = await page.locator("#world").screenshot();
    expect(orbited.equals(initial)).toBe(false);
    await page.mouse.click(target1X, target1Y);
    await expect(closeButton).toBeHidden();

    await page.mouse.wheel(0, -450);
    await page.waitForTimeout(600);
    const zoomed = await page.locator("#world").screenshot();
    expect(zoomed.equals(orbited)).toBe(false);

    // Reload resets to intro & round 1.
    await page.reload();
    await waitForReady(page);
    await enterSearching(page);

    // Round 1 with card screenshot.
    const r1Target = await findTargetHuePixel(page);
    expect(r1Target).not.toBeNull();
    await page.mouse.click(r1Target[0], r1Target[1]);
    await expect(closeButton).toBeVisible({ timeout: 3000 });
    await expect(closeButton).toHaveText("Close");
    await expect(closeButton).toBeFocused();
    await page.waitForTimeout(750);
    await page.screenshot({ path: screenshotPath("card-1440x1000.png") });
    await closeButton.dblclick();
    await expect(closeButton).toBeHidden();
    await expect(page.locator('.sr-only[role="status"]')).toHaveAttribute(
      "hidden",
      "",
      { timeout: 10000 },
    );

    // Rounds 2-5 (doubleClose on round 2, checkCard5Holds on round 5).
    for (let round = 1; round < CONTENT.cards.length; round++) {
      await clickRoundAndClose(page, round, {
        doubleClose: round === 1,
        checkCard5Holds: round === CONTENT.cards.length - 1,
      });
    }

    // After closing the 5th card, Beat 1/2/3 overflowing stardust & bokeh finale plays before UI assembly.
    await expect(page.locator(".christmas-finale")).toBeHidden();
    await page.waitForTimeout(2800);
    await page.screenshot({
      path: screenshotPath("stardust-overflow-1440x1000.png"),
    });

    const finaleOverlay = page.locator(".christmas-finale");
    await expect(finaleOverlay).toHaveClass(/christmas-finale--assembling/, {
      timeout: 12000,
    });
    await expect(page.locator(".christmas-finale__morph")).toBeVisible();
    await page.waitForTimeout(1600);
    await expect(page.locator(".christmas-finale__title")).toHaveCSS(
      "opacity",
      "0",
    );
    await page.screenshot({
      path: screenshotPath("stardust-morph-1440x1000.png"),
    });

    const { finaleDialog, finaleClose } = await expectFinaleOverlay(page);

    await page.waitForTimeout(300);
    await page.screenshot({ path: screenshotPath("finale-1440x1000.png") });

    await finaleClose.click();
    await expect(finaleDialog).toBeHidden({ timeout: 3000 });
    await expect(page.locator("#world")).toBeFocused();
    await expect(page.getByRole("button")).toHaveCount(1);
    await expect(page.locator(".christmas-audio")).toBeVisible();
    await expect(page.locator(".christmas-audio")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.waitForTimeout(600);
    await page.screenshot({ path: screenshotPath("complete-1440x1000.png") });

    // Complete phase ignores further bauble clicks, while orbit & zoom remain active.
    await page.mouse.click(target1X, target1Y);
    await expect(closeButton).toBeHidden();
    await expect(finaleDialog).toBeHidden();

    const afterComplete = await page.locator("#world").screenshot();
    await page.mouse.move(720, 500);
    await page.mouse.down();
    await page.mouse.move(980, 520, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const completeOrbited = await page.locator("#world").screenshot();
    expect(completeOrbited.equals(afterComplete)).toBe(false);

    await page.mouse.wheel(0, -350);
    await page.waitForTimeout(500);
    const completeZoomed = await page.locator("#world").screenshot();
    expect(completeZoomed.equals(completeOrbited)).toBe(false);

    // Wide 1920x1080 check.
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    // Narrow 360x640 check.
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

async function runMobileAndRotationScenario() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });

  try {
    await page.goto(SITE_URL);
    await waitForReady(page);
    await enterSearching(page, {
      useTouch: true,
      introScreenshot: "intro-390x844.png",
    });
    await expect(page.locator(".christmas-notice")).toBeHidden({
      timeout: 8000,
    });
    await page.screenshot({ path: screenshotPath("searching-390x844.png") });

    const closeButton = page.locator(".christmas-card3d__close");
    const target1 = await findTargetHuePixel(page);
    expect(target1).not.toBeNull();
    const [b1x, b1y] = target1;

    // Real touchCancel (pointercancel) over bauble-1 must not select it.
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: b1x, y: b1y, id: 1 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    await expect(closeButton).toBeHidden();

    // Real two-finger pinch over bauble-1 must not select it.
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: b1x - 15, y: b1y, id: 1 },
        { x: b1x + 15, y: b1y, id: 2 },
      ],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: b1x - 45, y: b1y, id: 1 },
        { x: b1x + 45, y: b1y, id: 2 },
      ],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await cdp.detach();
    await expect(closeButton).toBeHidden();

    // Reload to reset camera before tapping mobile baubles.
    await page.reload();
    await waitForReady(page);
    await enterSearching(page, { useTouch: true });

    // Tap bauble-1 on mobile, check card screenshot & rotation while open.
    const r1Mobile = await findTargetHuePixel(page);
    expect(r1Mobile).not.toBeNull();
    await page.touchscreen.tap(r1Mobile[0], r1Mobile[1]);
    await expect(closeButton).toBeVisible({ timeout: 3000 });
    await page.waitForTimeout(750);
    await page.screenshot({ path: screenshotPath("card-390x844.png") });

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    await expect(closeButton).toBeVisible();
    await expect(closeButton).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await closeButton.tap();
    await expect(closeButton).toBeHidden();
    await expect(page.locator('.sr-only[role="status"]')).toHaveAttribute(
      "hidden",
      "",
      { timeout: 10000 },
    );

    for (let round = 1; round < CONTENT.cards.length; round++) {
      await clickRoundAndClose(page, round, { useTouch: true });
    }

    // Finale overlay on mobile & landscape rotation.
    const { finaleDialog, finaleClose } = await expectFinaleOverlay(page);

    await page.waitForTimeout(300);
    await page.screenshot({ path: screenshotPath("finale-390x844.png") });

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    await expect(finaleDialog).toBeVisible();
    await expect(finaleClose).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await finaleClose.tap();
    await expect(finaleDialog).toBeHidden({ timeout: 3000 });
    await expect(page.locator("#world")).toBeFocused();
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
}

async function runReducedMotionScenario() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });

  try {
    await page.goto(SITE_URL);
    await waitForReady(page);
    await enterSearching(page, { reducedMotion: true });

    for (let round = 0; round < CONTENT.cards.length; round++) {
      await clickRoundAndClose(page, round, { reducedMotion: true });
    }

    // Reduced motion completes finale immediately without waiting 4.8 seconds.
    const { finaleDialog } = await expectFinaleOverlay(page, { timeout: 1500 });

    await page.keyboard.press("Escape");
    await expect(finaleDialog).toBeHidden({ timeout: 1000 });
    await expect(page.locator("#world")).toBeFocused();

    // Interactive orbit works after dismissing finale via Escape.
    const beforeOrbit = await page.locator("#world").screenshot();
    await page.mouse.move(720, 500);
    await page.mouse.down();
    await page.mouse.move(940, 520, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const afterOrbit = await page.locator("#world").screenshot();
    expect(afterOrbit.equals(beforeOrbit)).toBe(false);

    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
}

async function runContentErrorScenarios() {
  const scenarios = [
    {
      name: "content 404",
      expectedStatus: 404,
      testReload: true,
      fulfill: (route) =>
        route.fulfill({
          status: 404,
          contentType: "text/plain",
          body: "Not found",
        }),
    },
    {
      name: "invalid JSON",
      expectedStatus: null,
      testReload: false,
      fulfill: (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "{broken json",
        }),
    },
    {
      name: "schema error",
      expectedStatus: null,
      testReload: false,
      fulfill: (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ version: 1, cards: [] }),
        }),
    },
  ];

  for (const scenario of scenarios) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const pageErrors = [];
    const unexpectedHttpErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400) {
        const expectedContent404 =
          scenario.expectedStatus === 404 &&
          response.url().includes("/content/christmas.json") &&
          response.status() === 404;
        if (!expectedContent404) {
          unexpectedHttpErrors.push(`${response.status()} ${response.url()}`);
        }
      }
    });

    try {
      await page.route("**/content/christmas.json", scenario.fulfill);
      await page.goto(SITE_URL);
      await waitForReady(page);

      const notice = page.locator(".christmas-notice");
      const reloadButton = page.getByRole("button", { name: "Reload" });
      await expect(notice).toBeVisible({ timeout: 5000 });
      await expect(notice).toContainText("Unable to read holiday wishes.");
      await expect(reloadButton).toBeVisible();

      if (scenario.testReload) {
        await page.unroute("**/content/christmas.json", scenario.fulfill);
        await reloadButton.click();
        await waitForReady(page);
        await enterSearching(page);
        const target = await findTargetHuePixel(page);
        expect(target).not.toBeNull();
        await page.mouse.click(target[0], target[1]);
        await expect(page.locator(".christmas-card3d__close")).toBeVisible({
          timeout: 3000,
        });
      } else {
        // Controls stay active in the error scene.
        const beforeOrbit = await page.locator("#world").screenshot();
        await page.mouse.move(720, 500);
        await page.mouse.down();
        await page.mouse.move(900, 540, { steps: 8 });
        await page.mouse.up();
        await page.waitForTimeout(400);
        const afterOrbit = await page.locator("#world").screenshot();
        expect(afterOrbit.equals(beforeOrbit), scenario.name).toBe(false);
        await expect(notice).toBeHidden({ timeout: 8000 });
      }

      expect(pageErrors, scenario.name).toEqual([]);
      expect(unexpectedHttpErrors, scenario.name).toEqual([]);
    } finally {
      await page.close();
    }
  }
}
