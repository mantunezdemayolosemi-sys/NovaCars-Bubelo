import * as T from "three";

export const exitTime = 8.05;
export const turnSpeed = (2 * Math.PI) / 52;
// Integrate a quadratic speed ramp. Wheel, tool and feet all share this orbit.
export function orbit(t) {
  const intro = Math.min(t, exitTime);
  const startSpeed = 0.068;
  return (
    2.92 -
    intro *
      (startSpeed + ((turnSpeed - startSpeed) * (intro / exitTime) ** 2) / 3) -
    (t - intro) * turnSpeed
  );
}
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
  // Round off the last centimetre of extension to avoid snapping the joint straight.
  const spare = upper * upper - along * along;
  const lift = Math.sqrt((spare + Math.hypot(spare, 0.005)) / 2);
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
// Half-angle bones preserve the volume of the kneecap and elbow even
// when the two adjacent segments are folded nearly back on themselves.
function bend(joint, upper, lower) {
  joint.position.copy(lower.position);
  joint.quaternion.slerpQuaternions(upper.quaternion, lower.quaternion, 0.5);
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
// Alternate support and swing with a brief double support between strides.
// Each landing specifies time off/on the floor, ankle x/z, and heading.
const steps = [
  [
    [5.36, 5.92, 0.823, -0.287, -1.91],
    [6.54, 7.02, 1.59, -0.363, -3.04],
    [7.58, 8.06, 2.7, -0.462, -3.04],
  ],
  [
    [4.36, 5.12, 0.738, 0.101, -0.83],
    [5.99, 6.47, 1.09, -0.536, -2.81],
    [7.06, 7.54, 2.124, -0.626, -3.04],
  ],
];
function plant(t, i) {
  let x = i ? 0.973 : 0.5,
    z = i ? 0.16 : -0.17,
    yaw = i ? 0.12 : -0.25,
    roll = i ? 1.15 : 0,
    air = 0;
  for (const [a, b, u, v, heading] of steps[i]) {
    const first = a < 5;
    if (!first) {
      // Lift the heel about the planted toe before pushing away.
      roll += (a < 6 ? 0.17 : 0.31) * ease(t, a - 0.15, a);
    }
    if (t <= a) break;
    const phase = T.MathUtils.clamp((t - a) / (b - a), 0, 1);
    const f = ease(phase, 0, 1);
    const arc = sin(PI * f);
    const lateral = (i ? 1 : -1) * (first ? 0.038 : 0.045) * arc;
    x = mix(x, u, f) + lateral * sin(heading);
    z = mix(z, v, f) + lateral * cos(heading);
    yaw = mix(yaw, heading, ease(phase, 0.05, 0.91));
    air = arc * (first ? 0.046 : 0.054);
    roll =
      mix(roll, 0, ease(phase, 0.07, 0.81)) -
      (first ? 0 : 0.1) * ease(phase, 0.53, 0.94) * (1 - ease(t, b, b + 0.12));
  }
  // Swivel on the balls of the feet as the shoulders lead the turn.
  if (!i) yaw -= 0.42 * ease(t, 5, 5.36) * (1 - ease(t, 5.36, 5.92));
  else yaw -= 0.69 * ease(t, 5.48, 5.99) * (1 - ease(t, 5.99, 6.47));
  const rad = roll > 0 ? 0.201 : -0.083;
  const y = 0.099 * cos(roll) + rad * sin(roll) + air;
  const pivot = rad * (cos(roll) - 1) - 0.099 * sin(roll);
  const shift = pivot * (i ? ease(t, 4.36, 5.12) : 1);
  return { x: x + shift * cos(yaw), y, z: z - shift * sin(yaw), yaw, roll };
}

export function repair({ root, torso, hips, skull, limbs, driver }) {
  const feet = limbs.map(() => shadow(root, 0.61, 0.37)),
    contact = shadow(root, 1.35, 0.92),
    pad = shadow(root, 0.47, 0.36);
  const keyframes = [
    [0, 0.836, 0.43, 0],
    [3.46, 0.836, 0.43, 0],
    [3.85, 0.865, 0.45, 0.008],
    [4.12, 0.779, 0.485, -0.04],
    [4.45, 0.618, 0.62, -0.111],
    [4.83, 0.578, 0.841, -0.117],
    [5.14, 0.625, 0.919, -0.055],
    [5.38, 0.698, 0.928, 0.018],
    [5.68, 0.751, 0.919, -0.036],
    [5.95, 0.796, 0.911, -0.114],
    [6.19, 0.89, 0.935, -0.263],
    [6.48, 1.002, 0.912, -0.39],
    [6.74, 1.165, 0.936, -0.486],
    [7.02, 1.382, 0.912, -0.441],
    [7.28, 1.646, 0.933, -0.414],
    [7.54, 1.916, 0.906, -0.482],
    [7.8, 2.196, 0.936, -0.551],
    [8.06, 2.472, 0.911, -0.537],
    [8.32, 2.752, 0.932, -0.492],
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
    const lift = s(4.35, 5.36),
      withdraw = s(3.4, 4.05),
      walk = s(5.65, 6.66);
    const pace = ((t - 6.5) * 2 * PI) / 1.045;
    const turn = (lead) =>
      -1.55 * s(5.03 - lead, 6.17 - lead) - 1.49 * s(5.84 - lead, 6.75 - lead);
    const yaw = turn(0) + 0.081 * walk * cos(pace);
    const lean =
      0.86 -
      0.23 * withdraw +
      0.29 * s(3.86, 4.39) -
      0.89 * lift +
      0.068 * s(5.32, 6.18) -
      0.025 * walk * sin(2 * pace);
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
      turn(0.144) -
      0.11 * walk * cos(pace - 0.19) +
      0.046 * sin(3 * t) * (1 - withdraw);
    const back = lean + 0.06 * sin(t * 3.3) * (1 - withdraw) - stroke;
    orient(torso, x + stroke, y, z, twist, back);
    torso.rotation.x =
      0.082 * sin(PI * s(3.86, 5.3)) + 0.046 * walk * sin(pace);
    const neck = local(torso, -0.047, 0.652, 0);
    const look = 0.71 + 0.105 * sin(3 * t) + 0.06 * press;
    orient(
      skull,
      neck.x,
      neck.y,
      neck.z,
      turn(0.32) + 0.048 * sin(2.7 * t),
      mix(look, 0.045, s(4.24, 5.23)) +
        0.078 * sin(PI * s(5.07, 6.23)) +
        0.022 * walk * sin(pace * 2 - 0.28),
    );
    const plane = V(0, 0, 1).applyAxisAngle(up, yaw);
    const front = V(-1, 0, 0).applyAxisAngle(up, yaw);
    const knees = limbs.map(({ side, thigh, calf, kneeBend, boot }, i) => {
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
      segment(thigh, a, knee, 0.429, plane);
      segment(calf, knee, b, 0.449, plane);
      bend(kneeBend, thigh, calf);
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
    const free = local(
      hips,
      -0.039 + 0.148 * cos(pace - 0.24) * walk,
      -0.105 - 0.022 * walk * cos(pace - 0.24),
      0.263,
    );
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
    limbs.forEach(({ side, sleeve, arm, elbowBend, glove }, i) => {
      const shoulder = local(torso, 0, 0.486, 0.194 * side);
      const palm = i
        ? local(driver, 0.212, -0.073, 0.02)
        : local(driver, 0.109, -0.026, -0.018);
      if (!i) {
        const brace = knees[0].clone().add(V(0.057, 0.103, 0));
        const swing = local(
          hips,
          -0.073 - 0.168 * walk * cos(pace - 0.24),
          -0.106 + walk * (0.031 * cos(pace - 0.24) - 0.009),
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
      segment(sleeve, shoulder, elbow, 0.257, plane);
      segment(arm, elbow, palm, 0.31, plane);
      bend(elbowBend, sleeve, arm);
    });
  }
  return { root, pose };
}
function smoothAir(y) {
  return ease(y, 0.1, 0.25);
}
