import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-webgl",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on("pageerror", (e) => console.log("SOURCE ERROR", e.message));
await page.goto("https://christmas-scene.vercel.app/", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(6000);
await page.screenshot({
  path: "docs/research/christmas-scene/source-desktop.png",
});
console.log(await page.locator("body").innerText());
await fs.writeFile(
  "docs/research/christmas-scene/source-styles.txt",
  await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((s) => {
        try {
          return [...s.cssRules].map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join("\n"),
  ),
);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
await page.screenshot({
  path: "docs/research/christmas-scene/source-mobile.png",
});
await browser.close();
