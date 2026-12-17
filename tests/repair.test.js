import { expect, it, vi } from "vitest";
import { Group } from "three";
import { repair, exitTime } from "../src/components/studio/repair";
import { uniform } from "../src/components/studio/uniform";

// Keep the real joint solver, replacing only the geometry and network load.
vi.mock("../src/components/studio/uniform", () => ({ uniform: vi.fn() }));
it("apoya la rodilla, ajusta tres pernos, se levanta y sale antes del giro", async () => {
  const node = () => new Group();
  const limbs = [-1, 1].map((side) => ({
    side,
    thigh: node(),
    calf: node(),
    boot: node(),
    sleeve: node(),
    arm: node(),
    glove: node(),
  }));
  const driver = node(),
    hips = node();
  uniform.mockResolvedValue({
    root: node(),
    torso: node(),
    skull: node(),
    hips,
    driver,
    limbs,
  });
  const { root, pose } = await repair();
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
  pose(exitTime - 0.01);
  expect(root.visible).toBe(true);
  expect(hips.position.x).toBeGreaterThan(2.6);
  pose(exitTime);
  expect(root.visible).toBe(false);
  pose(0);
  expect(root.visible).toBe(true);
});
