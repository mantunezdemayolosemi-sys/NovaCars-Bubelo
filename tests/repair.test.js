import { expect, it, vi } from "vitest";
import { TextureLoader, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { readFile } from "node:fs/promises";
import {
  repair,
  exitTime,
  orbit,
  turnSpeed,
} from "../src/components/studio/repair";
import { uniform } from "../src/components/studio/uniform";

// Exercise the production skeleton and skin weights without a browser or GPU.
it("apoya la rodilla, ajusta tres pernos, se incorpora y sale caminando a la derecha", async () => {
  const loader = vi
    .spyOn(GLTFLoader.prototype, "loadAsync")
    .mockImplementation(async function (url) {
      const asset = url.includes("uniforme") ? "uniforme.glb" : "rostro.glb";
      const bytes = await readFile(
        new URL("../src/assets/" + asset, import.meta.url),
      );
      return this.parseAsync(Uint8Array.from(bytes).buffer, "");
    });
  const image = vi
    .spyOn(TextureLoader.prototype, "loadAsync")
    .mockResolvedValue(null);
  const rig = await uniform().finally(() => {
    loader.mockRestore();
    image.mockRestore();
  });
  const { driver, hips, limbs } = rig;
  const { root, pose } = repair(rig);
  const mesh = root.getObjectByName("uniform");
  expect(mesh.isSkinnedMesh).toBe(true);
  // Detect spikes caused by vertices assigned to the wrong limb at a bend.
  const points = Array.from(
    { length: mesh.geometry.attributes.position.count },
    () => new Vector3(),
  );
  const faces = mesh.geometry.index.array;
  for (const t of [0.54, 3.96, 4.57, 5.42, 6.5, 7.05]) {
    pose(t);
    root.updateMatrixWorld(true);
    points.forEach((point, i) => mesh.getVertexPosition(i, point));
    let longest = 0;
    for (let i = 0; i < faces.length; i += 3) {
      const a = points[faces[i]],
        b = points[faces[i + 1]],
        c = points[faces[i + 2]];
      longest = Math.max(
        longest,
        a.distanceTo(b),
        b.distanceTo(c),
        c.distanceTo(a),
      );
    }
    expect(longest).toBeLessThan(0.16);
  }
  const bolts = [0.54, 1.82, 3.02].map((t) => {
    pose(t);
    expect(limbs[1].calf.position.y).toBeCloseTo(0.082);
    expect(driver.position.x).toBeLessThan(0);
    return driver.position.clone();
  });
  expect(bolts[0].distanceTo(bolts[1])).toBeGreaterThan(0.08);
  expect(bolts[1].distanceTo(bolts[2])).toBeGreaterThan(0.08);
  pose(3.32);
  const knee = limbs[1].calf.position.clone();
  const ankle = limbs[0].boot.position.clone();
  pose(4.85);
  expect(limbs[1].calf.position.y).toBeGreaterThan(knee.y + 0.2);
  expect(limbs[0].boot.position.distanceTo(ankle)).toBeLessThan(0.001);
  pose(5.36);
  expect(hips.position.y).toBeGreaterThan(0.9);
  // At least one boot is grounded even when the other foot is in the air.
  for (let frame = 0; frame < exitTime * 60; frame++) {
    const t = frame / 60;
    pose(t);
    const height = limbs.map(({ boot }) => {
      const roll = boot.rotation.z;
      return (
        boot.position.y -
        0.099 * Math.cos(roll) -
        (roll > 0 ? 0.201 : -0.083) * Math.sin(roll)
      );
    });
    expect(Math.min(...height)).toBeCloseTo(0, 5);
  }
  pose(exitTime - 0.01);
  expect(root.visible).toBe(true);
  expect(hips.position.x).toBeGreaterThan(2.4);
  pose(exitTime);
  expect(root.visible).toBe(false);
  pose(0);
  expect(root.visible).toBe(true);
});

it("gira durante el ajuste, la incorporación y la entrega sin cambiar de sentido ni saltar", () => {
  const dt = 1 / 60;
  for (let frame = 0; frame < 660; frame++) {
    const t = frame * dt;
    const speed = (orbit(t) - orbit(t + dt)) / dt;
    expect(speed).toBeGreaterThan(0.06);
    expect(speed).toBeLessThan(turnSpeed + 0.00001);
  }
  expect((orbit(exitTime - dt) - orbit(exitTime)) / dt).toBeCloseTo(
    turnSpeed,
    3,
  );
  expect(orbit(exitTime) - orbit(exitTime + 52)).toBeCloseTo(2 * Math.PI);
});
