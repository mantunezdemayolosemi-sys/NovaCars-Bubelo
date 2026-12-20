import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The handle runs along local Y. Fingers close around it from the outside,
// with a separate opposing thumb. Bend at the knuckles changes with the grip.
function handShape(side, open) {
  const pieces = [];
  function palm(x, y, z, w, h, d, tilt = 0) {
    const g = new T.SphereGeometry(1, 18, 12);
    g.scale(w, h, d)
      .rotateZ(tilt)
      .translate(x, y, z * side);
    pieces.push(g);
  }
  palm(0.016, 0, 0.017, 0.043, 0.043, 0.026);
  palm(0.032, -0.004, 0.006, 0.031, 0.035, 0.031, -0.24);
  palm(0.007, 0.021, 0.008, 0.031, 0.019, 0.024);
  for (let i = 0; i < 4; i++) {
    const y = 0.03 - i * 0.019;
    const span = [0.96, 1, 0.94, 0.79][i];
    const pad = side < 0 ? 0.026 : 0.021;
    const spread = (1.45 - i) * open * 0.008;
    const x = -0.012 + 0.003 * i;
    const nodes = [new T.Vector3(x + 0.013, y, side * (pad + 0.006))];
    let u = x,
      z = pad + 0.007;
    for (const [j, angle] of [0.47, 1.62, 2.8].entries()) {
      const a = T.MathUtils.lerp(
        angle,
        [0.12, 0.36, 0.65][j] + 0.075 * i,
        open,
      );
      const length = [0.03, 0.025, 0.018][j] * span;
      u -= Math.cos(a) * length;
      z -= Math.sin(a) * length;
      nodes.push(new T.Vector3(u, y + (spread * (j + 1)) / 3, z * side));
    }
    const r = 0.0106 - 0.00051 * i;
    pieces.push(
      new T.TubeGeometry(new T.CatmullRomCurve3(nodes), 10, r, 8, false),
    );
    const tip = nodes.at(-1);
    palm(tip.x, tip.y, tip.z * side, r, r, r);
  }
  const thumb = new T.CatmullRomCurve3([
    new T.Vector3(0.032, 0.012, 0.015 * side),
    new T.Vector3(0.024, 0.036, -0.003 * side),
    new T.Vector3(0.009, 0.041 + 0.008 * open, -0.021 * side),
    new T.Vector3(-0.015, 0.03 + 0.02 * open, -0.026 * side),
  ]);
  pieces.push(new T.TubeGeometry(thumb, 10, 0.013, 8, false));
  palm(-0.015, 0.03 + 0.02 * open, -0.026, 0.013, 0.013, 0.013);
  return mergeGeometries(pieces);
}
export function workGlove(side) {
  const closed = handShape(side, 0);
  const relaxed = handShape(side, 1);
  for (const attr of ["position", "normal"])
    closed.morphAttributes[attr] = [relaxed.getAttribute(attr)];
  return new T.Mesh(
    closed,
    new T.MeshStandardMaterial({
      color: 0x22252a,
      roughness: 0.69,
      envMapIntensity: 0.52,
    }),
  );
}
