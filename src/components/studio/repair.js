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
    // The toe hangs back on push-off, then the lower leg swings through.
    const f = ease(phase, 0, 1) - 0.065 * sin(PI * phase) ** 2;

    const arc = sin(PI * f);
    const lateral = (i ? 1 : -1) * (first ? 0.038 : 0.045) * arc;
    x = mix(x, u, f) + lateral * sin(heading);
    z = mix(z, v, f) + lateral * cos(heading);
    yaw = mix(yaw, heading, ease(phase, 0.05, 0.91));
    air = arc * (first ? 0.043 : 0.045) * (1 + 0.36 * cos(phase * PI));
    roll =
      mix(roll, 0, ease(phase, 0.17, 0.82)) -
      (first ? 0 : 0.148) *
        ease(phase, 0.53, 0.94) *
        (1 - ease(t, b, b + 0.12));
  }
  // Keep the ball of the supporting foot fixed while the heel swivels,
  // releasing that anchor only when the corresponding boot leaves the floor.
  const fixedYaw = yaw;
  const pivotPhase = i
    ? 0.69 * ease(t, 5.48, 5.99) * (1 - ease(t, 5.99, 6.47))
    : 0.42 * ease(t, 5, 5.36) * (1 - ease(t, 5.36, 5.92));
  yaw -= pivotPhase;
  x += 0.147 * (cos(yaw) - cos(fixedYaw));
  z -= 0.147 * (sin(yaw) - sin(fixedYaw));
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
    [0, 0.834, 0.428, 0],
    [0.48, 0.822, 0.424, -0.012],
    [1.09, 0.85, 0.445, 0.004],
    [1.74, 0.826, 0.424, 0.031],
    [2.18, 0.842, 0.433, 0.016],
    [2.94, 0.818, 0.419, -0.027],
    [3.36, 0.825, 0.423, -0.024],
    [3.72, 0.857, 0.437, 0.004],
    [3.99, 0.821, 0.45, -0.014],
    [4.19, 0.742, 0.485, -0.067],
    [4.46, 0.627, 0.638, -0.111],
    [4.8, 0.593, 0.843, -0.109],
    [5.11, 0.62, 0.934, -0.059],
    [5.35, 0.692, 0.926, 0.028],
    [5.64, 0.752, 0.934, -0.021],
    [5.93, 0.786, 0.908, -0.123],
    [6.18, 0.881, 0.936, -0.268],
    [6.44, 0.988, 0.903, -0.383],
    [6.73, 1.16, 0.945, -0.476],
    [6.99, 1.362, 0.905, -0.447],
    [7.27, 1.648, 0.94, -0.402],
    [7.52, 1.921, 0.9, -0.483],
    [7.77, 2.195, 0.942, -0.566],
    [8.04, 2.483, 0.91, -0.537],
    [8.31, 2.783, 0.933, -0.493],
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
    const stand = s(4.29, 5.19),
      withdraw = s(3.39, 4.03),
      walk = s(5.56, 6.62);
    const pace = ((t - 6.46) * 2 * PI) / 1.055;
    const turn = (lead) =>
      -1.66 * s(5.06 - lead, 6.15 - lead) - 1.38 * s(5.92 - lead, 6.62 - lead);
    const yaw = turn(0) + 0.096 * walk * cos(pace);
    const breath = sin(2.14 * t + 0.44);
    // Withdraw along the socket axis, cross over, then seat each fastener.
    const socket = (lead) =>
      s(0.93 - lead, 1.32 - lead) * 2.513 + s(2.18 - lead, 2.59 - lead) * 2.514;
    const offset = socket(0);
    const release =
      s(0.71, 1.04) - s(1.22, 1.55) + s(1.96, 2.25) - s(2.52, 2.81);
    const press =
      s(0.16, 0.32) -
      s(0.59, 0.73) +
      s(1.51, 1.67) -
      s(1.85, 2.02) +
      s(2.78, 2.94) -
      s(3.19, 3.36);
    const [x, y, z] = path.evaluate(t);
    const effort = (0.037 * press - 0.048 * release) * (1 - withdraw);
    orient(hips, x, y, z, yaw);
    hips.rotation.x = 0.052 * walk * sin(pace - 0.4);
    // Unload the knee before the hips rise. The chest follows the hips and
    // settles once over the standing leg before the head leads the turn.
    const back =
      0.875 -
      0.29 * withdraw +
      0.216 * s(3.87, 4.29) -
      0.778 * stand +
      0.104 * s(5.21, 6.03) +
      effort +
      0.024 * breath -
      0.018 * walk * sin(2 * pace - 0.22);
    const twist =
      turn(0.126) -
      0.125 * walk * cos(pace - 0.27) +
      (0.091 * sin(offset) - 0.053 * release) * (1 - withdraw) -
      0.132 * sin(PI * s(3.39, 5.12));
    orient(torso, x - effort * 0.3, y + 0.003 * breath, z, twist, back);
    torso.rotation.x =
      0.09 * sin(PI * s(3.89, 5.29)) +
      0.058 * walk * sin(pace - 0.15) +
      0.045 * sin(offset) * (1 - withdraw);
    const neck = local(torso, -0.054, 0.643, 0);
    // The eyes acquire the next bolt before the hands move, then check
    // the wheel once more before turning towards the exit.
    const target = socket(0.22);
    const inspect = 1 - s(3.29, 4.06);
    const gazePitch =
      Math.atan2(neck.y - 0.357 - 0.058 * cos(target), Math.max(0.16, neck.x)) -
      0.12;
    const look =
      inspect * gazePitch +
      (1 - inspect) * (0.74 - 0.695 * s(4.29, 5.12)) +
      0.103 * sin(PI * s(3.62, 4.39)) +
      0.158 * sin(PI * s(4.9, 5.53)) +
      0.024 * walk;
    orient(
      skull,
      neck.x,
      neck.y,
      neck.z,
      turn(0.31) +
        inspect *
          Math.atan2(0.056 * sin(target) - neck.z, Math.max(0.27, neck.x)) +
        0.034 * walk * cos(pace - 0.65),
      look +
        0.019 * breath +
        0.023 * press +
        0.016 * walk * sin(2 * pace - 0.82),
    );
    skull.rotation.x =
      0.073 * sin(target + 0.5) * inspect + 0.046 * sin(PI * s(5.03, 6.04));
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
        const unload = s(3.92, 4.41);
        knee.lerp(V(0.562, 0.082, 0.185), 1 - unload);
        pad.position.set(knee.x, 0.006, knee.z);
        pad.scale.setScalar(1 - ease(knee.y, 0.082, 0.275));
      }
      segment(thigh, a, knee, 0.429, plane);
      segment(calf, knee, b, 0.449, plane);
      bend(kneeBend, thigh, calf);
      feet[i].position.set(
        foot.x - 0.055 * cos(foot.yaw),
        0.007,
        foot.z + 0.055 * sin(foot.yaw),
      );
      feet[i].scale.setScalar(0.96 - 0.37 * smoothAir(foot.y));
      return knee;
    });
    contact.position.set(x - 0.093, 0.006, z);
    const tip = V(
      -0.017 +
        0.134 * release +
        0.068 * (1 - s(0.02, 0.32)) +
        0.00065 * press * sin(67 * t),
      0.357 + 0.058 * cos(offset),
      0.056 * sin(offset),
    );
    const carry = local(hips, -0.379, -0.052 - 0.091 * stand, 0.242);
    const free = local(
      hips,
      -0.054 + 0.103 * cos(pace - 0.43) * walk,
      -0.108 - 0.021 * walk * cos(pace - 0.43),
      0.263,
    );
    // Resist a brief torque pulse at each squeeze. The socket stays
    // seated while the body and the battery recoil around its axis.
    const pulse = (start) =>
      t <= start ? 0 : Math.exp(-11 * (t - start)) * sin(35 * (t - start));
    const torque = 0.108 * (pulse(0.31) + pulse(1.655) + pulse(2.94));
    const drop = s(3.65, 4.84);
    const tilt =
      0.022 +
      0.124 * release +
      1.255 * drop +
      0.1 * walk * sin(pace - 0.64) +
      0.052 * sin(PI * s(4.49, 5.52));
    driver.rotation.set(
      torque + 0.062 * release - 0.055 * drop,
      twist * withdraw,
      tilt,
      "YXZ",
    );
    const hand = carry.lerp(free, s(4.09, 5.26));
    const grip = V(0.208, -0.07, 0.006).applyQuaternion(driver.quaternion);
    driver.position.copy(tip).lerp(hand.sub(grip), withdraw);
    driver.position.y += 0.098 * sin(PI * withdraw);
    limbs.forEach(({ side, sleeve, arm, elbowBend, glove }, i) => {
      const shoulder = local(
        torso,
        -0.015 * (1 - withdraw) - 0.009 * press,
        0.482 +
          0.007 * breath -
          (i ? 0.013 : 0) * drop +
          0.008 * walk * side * sin(pace),
        0.193 * side,
      );
      const palm = i
        ? local(driver, 0.208, -0.07, 0.006)
        : local(driver, 0.113, -0.032, -0.019);
      if (i) {
        glove.quaternion.copy(driver.quaternion);
        glove.morphTargetInfluences[0] = 0.07 * (1 - press) * (1 - withdraw);
      } else {
        const brace = knees[0].clone().add(V(0.058, 0.091, -0.016));
        const swing = local(
          hips,
          -0.072 - 0.184 * walk * cos(pace - 0.32),
          -0.099 + walk * (0.036 * cos(pace - 0.32) - 0.006),
          -0.263,
        );
        const support = s(3.26, 3.93),
          off = s(4.49, 5.28);
        palm.lerp(brace, support).lerp(swing, off);
        palm.y += 0.053 * sin(PI * support) + 0.04 * sin(PI * off);
        palm.z -= 0.047 * sin(PI * support);
        // Open the support hand as the palm braces on the thigh, then
        // allow the fingers to curl loosely as the arm swings free.
        glove.morphTargetInfluences[0] =
          0.17 + 0.79 * s(3.27, 3.63) - 0.42 * off + 0.075 * walk * sin(pace);
        glove.rotation.set(
          0.96 * (1 - support) + 1.38 * support * (1 - off) + 0.13 * off,
          twist,
          mix(
            tilt * (1 - support) + 0.18 * support,
            1.34 - 0.26 * walk * cos(pace - 0.54),
            off,
          ),
          "YXZ",
        );
      }
      glove.position.copy(palm);
      const elbow = joint(
        shoulder,
        palm,
        plane
          .clone()
          .multiplyScalar(side * (0.48 + 0.34 * (1 - stand)))
          .addScaledVector(front, -1)
          .addScaledVector(up, -0.69),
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
