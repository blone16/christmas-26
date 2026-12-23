import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/bauble-check", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<body style="margin:0"><canvas id="world" style="width:100vw;height:100vh"></canvas></body>',
    }),
  );
  await page.goto("http://127.0.0.1:5173/bauble-check");
  const result = await page.evaluate(async () => {
    const THREE = await import("/node_modules/three/build/three.module.js");
    const { createWorld } = await import("/src/world.js");
    const { createOrnaments } = await import("/src/ornaments.js");
    const { ORNAMENT_LAYOUT } = await import("/src/ornament-layout.js");
    const world = createWorld(document.querySelector("#world"));
    await world.ready;
    world.controls.enabled = false;
    const trees = [];
    world.scene.traverse((mesh) => {
      if (mesh.isMesh && /tree.*toys/i.test(mesh.name))
        trees.push({ mesh, original: mesh.geometry });
    });
    const selected = [];
    let taps = 0;
    const ornaments = createOrnaments({
      world,
      layout: ORNAMENT_LAYOUT,
      reducedMotion: false,
      onSelect(id) {
        selected.push(id);
      },
      onTap() {
        taps++;
      },
    });
    ornaments.setEnabled(false);
    ornaments.setInteractive(true);
    world.scene.updateMatrixWorld(true);
    world.camera.updateMatrixWorld(true);
    const meshes = [];
    world.scene.traverseVisible((object) => {
      if (object.isMesh) meshes.push(object);
    });
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector3();
    const vertex = new THREE.Vector3();
    const candidates = [];
    for (const { mesh } of trees) {
      if (mesh.name === ORNAMENT_LAYOUT.treeMeshNames[1]) continue;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      const positions = mesh.geometry.getAttribute("position");
      let found = false;
      for (const group of mesh.geometry.groups) {
        if (materials[group.materialIndex]?.name !== "Candy") continue;
        for (let i = group.start; i < group.start + group.count; i += 3) {
          point.set(0, 0, 0);
          for (let j = 0; j < 3; j++)
            point.add(vertex.fromBufferAttribute(positions, i + j));
          point
            .multiplyScalar(1 / 3)
            .applyMatrix4(mesh.matrixWorld)
            .project(world.camera);
          if (
            Math.abs(point.x) > 0.95 ||
            Math.abs(point.y) > 0.95 ||
            Math.abs(point.z) > 1
          )
            continue;
          ray.setFromCamera(point, world.camera);
          const hit = ray
            .intersectObjects(meshes, false)
            .find((hit) => hit.object.material?.visible !== false);
          if (
            hit?.object === mesh &&
            materials[hit.face.materialIndex]?.name === "Candy"
          ) {
            candidates.push({
              name: mesh.name,
              x: ((point.x + 1) * innerWidth) / 2,
              y: ((1 - point.y) * innerHeight) / 2,
            });
            found = true;
            break;
          }
        }
        if (found) break;
      }
    }
    window.baubleChecks = {
      world,
      ornaments,
      trees,
      selected,
      get taps() {
        return taps;
      },
      baseline: null,
      active: null,
    };
    return {
      trees: trees.length,
      prepared: trees.filter(({ mesh, original }) => mesh.geometry !== original)
        .length,
      candidates,
    };
  });
  expect(result.prepared).toBe(result.trees);
  expect(result.trees).toBeGreaterThan(1);
  expect(result.candidates.length).toBeGreaterThan(0);
  for (const candidate of result.candidates.slice(0, 3)) {
    await page.evaluate((name) => {
      const data = window.baubleChecks;
      data.active = data.trees.find(({ mesh }) => mesh.name === name).mesh;
      data.baseline = Array.from(
        data.active.geometry.getAttribute("position").array,
      );
    }, candidate.name);
    await page.mouse.click(candidate.x, candidate.y);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const data = window.baubleChecks;
          return Array.from(
            data.active.geometry.getAttribute("position").array,
          ).some(
            (value, index) => Math.abs(value - data.baseline[index]) > 1e-6,
          );
        }),
      )
      .toBe(true);
    expect(await page.evaluate(() => window.baubleChecks.selected)).toEqual([]);
  }
  await page.evaluate(() => {
    window.baubleChecks.ornaments.dispose();
    window.baubleChecks.world.dispose();
  });
  expect(errors).toEqual([]);
  console.log(
    `PASS: ${result.trees} real trees prepared; ${Math.min(3, result.candidates.length)} other-tree baubles visibly animate with game selection off and no game callbacks.`,
  );
} finally {
  await browser.close();
}
