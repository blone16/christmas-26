import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { chromium } from "@playwright/test";

let browser, page;
before(async () => {
  browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-webgl",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
});
after(() => browser.close());
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 320, height: 240 } });
  await page.route("**/world-lifecycle", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<body></body>",
    }),
  );
  await page.goto(
    new URL("/world-lifecycle", process.env.SITE_URL || "http://127.0.0.1:5173")
      .href,
  );
  await page.evaluate(async () => {
    const { createWorld } = await import("/src/world.js");
    window.makeWorld = () =>
      createWorld(document.body.appendChild(document.createElement("canvas")));
  });
});
afterEach(() => page.close());

test("every active render including the first loaded environment runs a frame callback", async () => {
  const result = await page.evaluate(async () => {
    const world = makeWorld();
    const renders = [];
    let callbacks = 0;
    world.onFrame(() => callbacks++);
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (...args) => {
      renders.push({
        callbacks,
        loaded: world.scene.children.some((child) => child.isGroup),
      });
      callbacks = 0;
      render(...args);
    };
    world.setAnimationActive("test", true);
    await world.ready;
    world.dispose();
    return renders;
  });
  assert.ok(
    result.some((frame) => frame.loaded),
    "readiness paints the fitted environment",
  );
  assert.deepEqual(
    result.map((frame) => frame.callbacks),
    result.map(() => 1),
  );
});

for (const disposalPoint of ["frame", "controls change"]) {
  test(`disposal from a ${disposalPoint} listener ends the current frame`, async () => {
    const result = await page.evaluate(async (point) => {
      const world = makeWorld();
      await world.ready;
      let disposed = false,
        updatesAfterDisposal = 0,
        rendersAfterDisposal = 0;
      const update = world.controls.update.bind(world.controls);
      const render = world.renderer.render.bind(world.renderer);
      world.controls.update = (...args) => {
        if (disposed) updatesAfterDisposal++;
        return update(...args);
      };
      world.renderer.render = (...args) => {
        if (disposed) rendersAfterDisposal++;
        else render(...args);
      };
      function dispose() {
        disposed = true;
        world.dispose();
      }
      if (point === "frame") world.onFrame(dispose);
      else {
        world.controls.addEventListener("change", dispose);
        world.onFrame(() => {
          world.camera.position.x += 1;
        });
      }
      world.setAnimationActive("test", true);
      await new Promise(requestAnimationFrame);
      return { disposed, updatesAfterDisposal, rendersAfterDisposal };
    }, disposalPoint);
    assert.deepEqual(result, {
      disposed: true,
      updatesAfterDisposal: 0,
      rendersAfterDisposal: 0,
    });
  });
}

test("disposing the first world keeps the other world's shared MTL request alive", async () => {
  const pending = Promise.withResolvers();
  await page.route("**/environment.mtl", (route) => pending.resolve(route));
  await page.evaluate(() => {
    const first = makeWorld();
    const second = makeWorld();
    window.disposeFirst = first.dispose;
    window.results = Promise.allSettled([first.ready, second.ready]).then(
      ([a, b]) => {
        const state = second.renderer.domElement.dataset.sceneState;
        second.dispose();
        return [a.status, a.reason?.name, b.status, state];
      },
    );
  });
  const request = await pending.promise;
  await page.evaluate(() => window.disposeFirst());
  await request.continue();
  assert.deepEqual(await page.evaluate(() => window.results), [
    "rejected",
    "AbortError",
    "fulfilled",
    "ready",
  ]);
});

test("a throwing frame listener reports its error and preserves the loaded environment", async () => {
  const result = await page.evaluate(async () => {
    const world = makeWorld();
    const error = new Error("Frame listener failed");
    const observed = [];
    window.addEventListener("error", (event) => {
      if (event.error === error) {
        observed.push(event.message);
        event.preventDefault();
      }
    });
    let geometryDisposals = 0;
    const unsubscribe = world.onFrame(() => {
      const environment = world.scene.children.find((child) => child.isGroup);
      if (!environment) return;
      unsubscribe();
      const mesh = environment.getObjectByProperty("isMesh", true);
      mesh.geometry.addEventListener("dispose", () => geometryDisposals++);
      throw error;
    });
    world.setAnimationActive("test", true);
    const { environment } = await world.ready;
    world.setAnimationActive("test", false);
    const rendered = world.renderer.info.render.triangles > 0;
    const attached = environment.parent === world.scene;
    const state = world.renderer.domElement.dataset.sceneState;
    const prematureDisposals = geometryDisposals;
    world.dispose();
    return {
      rendered,
      attached,
      state,
      prematureDisposals,
      geometryDisposals,
      reported: observed.length,
    };
  });
  assert.deepEqual(result, {
    rendered: true,
    attached: true,
    state: "ready",
    prematureDisposals: 0,
    geometryDisposals: 1,
    reported: 1,
  });
});
