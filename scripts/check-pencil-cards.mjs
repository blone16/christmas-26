import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const output = "test-results/pencil-cards";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto("http://127.0.0.1:5173/tests/fixtures/card3d-pencil.html");
  await page.waitForFunction(() => Boolean(window.cardHarness), {
    timeout: 60000,
  });
  for (let index = 0; index < 5; index++) {
    await page.evaluate((i) => window.cardHarness.show(i), index);
    await expect(page.locator('.sr-only[role="status"]')).toHaveAttribute(
      "lang",
      "vi",
    );
    await expect(page.locator(".christmas-card3d__close")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${output}/card-${index + 1}-desktop.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${output}/card-5-mobile.png` });
  await page.evaluate(() => window.cardHarness.show(0));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${output}/card-1-mobile.png` });
  await page.locator(".christmas-card3d__close").dblclick();
  await expect(page.locator('.sr-only[role="status"]')).toHaveAttribute(
    "hidden",
    "",
    { timeout: 10000 },
  );
  expect(await page.evaluate(() => window.cardHarness.closes)).toBe(1);
  await expect(page.locator("#world")).toBeFocused();
  expect(errors).toEqual([]);
  console.log(
    "PASS: five real 3D pencil cards, mobile redraw, single close callback, restored focus, and no asset/page errors.",
  );
} finally {
  await browser.close();
}
