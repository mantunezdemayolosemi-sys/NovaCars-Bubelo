import * as T from "three";
import { uniform } from "./uniform";

export const exitTime = 8.05;
const V = (...a) => new T.Vector3(...a);
const { sin, cos, PI } = Math,
  up = V(0, 1, 0);
const ease = T.MathUtils.smoothstep,
  mix = T.MathUtils.lerp;
const orient = (node, x, y, z, yaw, tilt = 0) => {
  node.position.set(x, y, z);
  node.rotation.set(0, yaw, tilt, "YXZ");
};
const local = (node, x, y, z) =>
  V(x, y, z).applyQuaternion(node.quaternion).add(node.position);

// Two-bone solver. Endpoints remain on the floor or the tool, and the pole
// controls which way the knee or elbow bends.
function joint(a, b, pole, upper, lower) {
  const axis = b.clone().sub(a),
    d = axis.length();
  axis.normalize();
  const along = (d * d + upper * upper - lower * lower) / (2 * d);
  const lift = Math.sqrt(Math.max(0, upper * upper - along * along));
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  return a.clone().addScaledVector(axis, along).addScaledVector(pole, lift);
}
function segment(mesh, a, b, length, side) {
  const axis = b.clone().sub(a);
  mesh.position.copy(a);
  mesh.scale.y = axis.length() / length;
  axis.normalize();
  const x = V().crossVectors(axis, side).normalize();
  mesh.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, axis, V().crossVectors(x, axis)),
  );
}
function shadow(root, x, z) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(x, z),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){gl_FragColor=vec4(0.,0.,0.,.83*pow(max(0.,1.-dot(p,p)),2.));}",
    }),
  );
  mesh.rotation.x = -PI / 2;
  root.add(mesh);
  return mesh;
}
// Each stride moves only the free foot. Start, end, landing X/Z and yaw.
const steps = [
  [
    [5.47, 6.12, 1.02, -0.31, -1.91],
    [6.58, 7.29, 1.99, -0.74, -2.75],
    [7.59, 8.31, 3.21, -1.23, -2.75],
  ],
  [
    [4.43, 5.22, 0.73, 0.133, -0.67],
    [6.0, 6.72, 1.31, -0.78, -2.68],
    [7.13, 7.84, 2.58, -1.21, -2.75],
    [8.12, 8.84, 3.8, -1.7, -2.75],
  ],
];
function plant(t, i) {
  let x = i ? 0.973 : 0.5,
    z = i ? 0.16 : -0.17,
    yaw = i ? 0.12 : -0.25,
    roll = i ? 1.15 : 0,
    air = 0;
  for (const [a, b, u, v, heading] of steps[i]) {
    if (t <= a) break;
    const f = ease(t, a, b);
    x = mix(x, u, f);
    z = mix(z, v, f);
    yaw = mix(yaw, heading, f);
    air = sin(PI * f) * 0.098;
    roll = mix(roll, 0, f) + 0.36 * sin(2 * PI * f) * sin(PI * f);
  }
  if (!i) yaw -= 0.51 * ease(t, 5.1, 5.46) * (1 - ease(t, 5.47, 6.12));
  else yaw -= 1.05 * ease(t, 5.46, 6.08) * (1 - ease(t, 6, 6.72));
  const y = 0.099 * cos(roll) + (roll > 0 ? 0.201 : -0.083) * sin(roll) + air;
  return { x, y, z, yaw, roll };
}

export async function repair() {
  const { root, torso, hips, skull, limbs, driver } = await uniform();
  const feet = limbs.map(() => shadow(root, 0.61, 0.37)),
    contact = shadow(root, 1.35, 0.92),
    pad = shadow(root, 0.47, 0.36);
  const keyframes = [
    [0, 0.836, 0.43, 0],
    [3.46, 0.836, 0.43, 0],
    [3.98, 0.85, 0.474, -0.018],
    [4.35, 0.707, 0.558, -0.07],
    [4.83, 0.597, 0.828, -0.103],
    [5.25, 0.603, 0.934, -0.035],
    [5.58, 0.694, 0.947, 0.007],
    [5.93, 0.8, 0.923, -0.026],
    [6.19, 0.903, 0.926, -0.16],
    [6.48, 1.065, 0.94, -0.356],
    [6.75, 1.25, 0.91, -0.55],
    [7.01, 1.558, 0.946, -0.684],
    [7.27, 1.854, 0.909, -0.777],
    [7.54, 2.16, 0.94, -0.873],
    [7.8, 2.49, 0.908, -1.096],
    [8.07, 2.8, 0.941, -1.18],
    [8.34, 3.12, 0.91, -1.3],
    [8.72, 3.59, 0.947, -1.52],
  ];
  const path = new T.VectorKeyframeTrack(
    "hips",
    keyframes.map((k) => k[0]),
    keyframes.flatMap((k) => k.slice(1)),
    T.InterpolateSmooth,
  ).createInterpolant();
  function pose(t) {
    root.visible = t < exitTime;
    if (!root.visible) return;
    const s = (a, b) => ease(t, a, b);
    const lift = s(4.19, 5.4),
      withdraw = s(3.4, 4.05),
      walk = s(5.92, 6.93);
    const pace = ((t - 6.74) * 2 * PI) / 1.07;
    const yaw = -1.31 * s(5.16, 6.05) - 1.43 * s(5.83, 6.91);
    const lean = 0.82 - 0.22 * withdraw + 0.18 * s(3.99, 4.35) - 0.71 * lift;
    // Three sockets. Pull off the wheel before reaching across to the next bolt.
    const offset = s(0.96, 1.53) * 2.52 + s(2.04, 2.61) * 2.51;
    const release = sin(PI * s(0.76, 1.66)) + sin(PI * s(1.88, 2.76));
    const press =
      s(0.12, 0.33) -
      s(0.68, 0.84) +
      s(1.54, 1.76) -
      s(1.95, 2.11) +
      s(2.63, 2.85) -
      s(3.21, 3.45);
    const [x, y, z] = path.evaluate(t);
    const stroke = (0.028 * release - 0.018 * press) * (1 - withdraw);
    orient(hips, x, y, z, yaw);
    const twist =
      yaw - 0.13 * s(5, 5.72) * (1 - walk) + 0.09 * walk * cos(pace);
    const back = lean + 0.06 * sin(t * 3.3) * (1 - withdraw) - stroke;
    orient(torso, x + stroke, y, z, twist, back);
    const neck = local(torso, -0.047, 0.652, 0);
    const look = 0.71 + 0.105 * sin(3 * t) + 0.06 * press;
    orient(
      skull,
      neck.x,
      neck.y,
      neck.z,
      yaw - 0.48 * s(4.9, 5.72) * (1 - walk),
      mix(look, 0.08, lift) + 0.023 * walk * sin(pace * 2),
    );
    const plane = V(0, 0, 1).applyAxisAngle(up, yaw);
    const front = V(-1, 0, 0).applyAxisAngle(up, yaw);
    const knees = limbs.map(({ side, thigh, calf, boot }, i) => {
      const foot = plant(t, i);
      orient(boot, foot.x, foot.y, foot.z, foot.yaw, foot.roll);
      const a = local(hips, 0, 0, 0.099 * side),
        b = boot.position;
      const pole = front
        .clone()
        .applyAxisAngle(up, (foot.yaw - yaw) * 0.44)
        .addScaledVector(plane, side * 0.18);
      const knee = joint(a, b, pole, 0.445, 0.434);
      if (i) {
        const unload = s(3.52, 4.36);
        knee.lerp(V(0.562, 0.082, 0.185), 1 - unload);
        pad.position.set(knee.x, 0.006, knee.z);
        pad.scale.setScalar(1 - unload);
      }
      segment(thigh, a, knee, 0.44, plane);
      segment(calf, knee, b, 0.43, plane);
      feet[i].position.set(
        foot.x - 0.055 * cos(foot.yaw),
        0.007,
        foot.z + 0.055 * sin(foot.yaw),
      );
      feet[i].scale.setScalar(0.96 - 0.34 * smoothAir(foot.y));
      return knee;
    });
    contact.position.set(x - 0.093, 0.006, z);
    const tip = V(
      -0.017 +
        0.158 * release +
        0.068 * (1 - s(0.02, 0.32)) +
        0.0016 * press * sin(77 * t),
      0.357 + 0.058 * cos(offset),
      0.056 * sin(offset),
    );
    const carry = local(hips, -0.36, -0.074 - 0.077 * lift, 0.254);
    const free = local(hips, -0.039 + 0.139 * cos(pace) * walk, -0.105, 0.263);
    // Raise the socket clear of the rim, then let the wrench hang from the hand.
    const tilt =
      0.055 +
      0.12 * release +
      0.022 * press * sin(55 * t) +
      1.15 * s(3.65, 4.67) +
      0.19 * walk * sin(pace);
    driver.rotation.set(0, twist, tilt, "YXZ");
    const hand = carry.lerp(free, s(4.02, 5.25));
    const grip = V(0.212, -0.073, 0.02).applyQuaternion(driver.quaternion);
    driver.position.copy(tip).lerp(hand.sub(grip), withdraw);
    driver.position.y += 0.072 * sin(PI * withdraw);
    limbs.forEach(({ side, sleeve, arm, glove }, i) => {
      const shoulder = local(torso, 0, 0.486, 0.194 * side);
      const palm = i
        ? local(driver, 0.212, -0.073, 0.02)
        : local(driver, 0.109, -0.026, -0.018);
      if (!i) {
        const brace = knees[0].clone().add(V(0.057, 0.103, 0));
        const swing = local(
          hips,
          -0.073 - 0.173 * walk * cos(pace),
          -0.106,
          -0.256,
        );
        palm.lerp(brace, s(3.29, 3.99)).lerp(swing, s(4.4, 5.35));
      }
      glove.position.copy(palm);
      glove.rotation.set(0, twist, i ? tilt * 0.64 : 0.33, "YXZ");
      const elbow = joint(
        shoulder,
        palm,
        plane
          .clone()
          .multiplyScalar(side * 0.68)
          .addScaledVector(front, -1)
          .addScaledVector(up, -0.65),
        0.311,
        0.325,
      );
      segment(sleeve, shoulder, elbow, 0.314, plane);
      segment(arm, elbow, palm, 0.313, plane);
    });
  }
  return { root, pose };
}
function smoothAir(y) {
  return ease(y, 0.1, 0.25);
}
