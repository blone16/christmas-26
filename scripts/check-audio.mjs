import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeAudioContext = window.AudioContext;
    window.audioChecks = {
      oscillators: 0,
      gains: [],
      context: null,
      media: null,
    };
    window.AudioContext = class extends NativeAudioContext {
      constructor(...args) {
        super(...args);
        window.audioChecks.context = this;
      }
      createOscillator() {
        window.audioChecks.oscillators++;
        return super.createOscillator();
      }
      createGain() {
        const gain = super.createGain();
        window.audioChecks.gains.push(gain);
        return gain;
      }
      createMediaElementSource(element) {
        window.audioChecks.media = element;
        return super.createMediaElementSource(element);
      }
    };
  });
  await page.goto("http://127.0.0.1:5173/tests/fixtures/audio.html");
  await page.waitForFunction(() => Boolean(window.audioHarness));
  expect(await page.evaluate(() => window.audioChecks.context)).toBeNull();
  await page.locator("#enter").click();
  await expect(page.locator(".christmas-audio")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => window.audioChecks.context.state)).toBe(
    "running",
  );
  const notes = await page.evaluate(() => window.audioChecks.oscillators);
  expect(notes).toBe(0);
  expect(await page.evaluate(() => window.audioChecks.media.paused)).toBe(
    false,
  );
  expect(await page.evaluate(() => window.audioChecks.media.loop)).toBe(true);
  await expect
    .poll(() => page.evaluate(() => window.audioChecks.media.currentTime))
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(() => window.audioChecks.media.duration),
  ).toBeGreaterThan(240);
  await expect(page.locator(".christmas-audio-credit")).toBeVisible();
  await page.locator("#effect").click();
  expect(
    await page.evaluate(() => window.audioChecks.oscillators),
  ).toBeGreaterThan(notes);
  await page.locator(".christmas-audio").click();
  await expect(page.locator(".christmas-audio")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.waitForTimeout(500);
  expect(
    await page.evaluate(() => window.audioChecks.gains[0].gain.value),
  ).toBeLessThan(0.01);
  await page.reload();
  await page.locator("#enter").click();
  expect(await page.evaluate(() => window.audioChecks.context)).toBeNull();
  await page.locator(".christmas-audio").click();
  await expect(page.locator(".christmas-audio")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.evaluate(() => window.audioChecks.context.state))
    .toBe("suspended");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.evaluate(() => window.audioChecks.context.state))
    .toBe("running");
  await page.evaluate(() => window.audioHarness.dispose());
  await expect
    .poll(() => page.evaluate(() => window.audioChecks.context.state))
    .toBe("closed");
  await expect(page.locator(".christmas-audio")).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log(
    "PASS: music starts only after input, effects schedule, mute persists, hidden tabs suspend, and dispose releases audio.",
  );
} finally {
  await browser.close();
}
