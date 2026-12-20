import departure from "./departure.json" with { type: "json" };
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
// The last ten channels describe the ankle paths and sole clearance.
// Reconstruct the boot height after interpolating so that a planted sole
// stays flush even when a heel is raised.
function bootPose(channels, i) {
  const j = 12 + 5 * i;
  const x = channels[j],
    z = channels[j + 1],
    yaw = channels[j + 2],
    roll = channels[j + 3];
  const clearance = Math.max(0, channels[j + 4]);
  const y =
    0.099 * cos(roll) + (roll > 0 ? 0.201 : -0.083) * sin(roll) + clearance;
  return { x, y, z, yaw, roll };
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
    [4.19, 0.796, 0.476, 0],
  ];
  const path = new T.VectorKeyframeTrack(
    "hips",
    keyframes.map((k) => k[0]),
    keyframes.flatMap((k) => k.slice(1)),
    T.InterpolateSmooth,
  ).createInterpolant();
  // CMU 23_03 and 69_13, retargeted offline by scripts/mocap.mjs.
  const capture = new T.CubicInterpolant(
    departure.map((_, i) => 3.6 + i / 30),
    departure.flat().map((n) => n / 1000),
    departure[0].length,
  );
  function pose(t) {
    root.visible = t < exitTime;
    if (!root.visible) return;
    const s = (a, b) => ease(t, a, b);
    const stand = s(4.2, 5.08),
      withdraw = s(3.39, 4.03),
      walk = s(4.89, 5.4);
    const motion = capture.evaluate(t);
    const [
      mx,
      my,
      mz,
      heading,
      bank,
      chest,
      lean,
      roll,
      lookYaw,
      lookPitch,
      right,
      left,
    ] = motion;
    const blend = (a, b) => mix(a, b, s(3.79, 4.19));
    const yaw = blend(0, heading);
    const armSwing = walk * right;
    const toolSwing = walk * left;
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
    const [px, py, pz] = path.evaluate(t);
    const x = blend(px, mx),
      y = blend(py, my),
      z = blend(pz, mz);
    const effort = (0.037 * press - 0.048 * release) * (1 - withdraw);
    orient(hips, x, y, z, yaw);
    hips.rotation.x = blend(0, bank);
    const back = blend(0.875 - 0.29 * withdraw + effort + 0.024 * breath, lean);
    const twist = blend(
      (0.091 * sin(offset) - 0.053 * release) * (1 - withdraw) -
        0.132 * sin(PI * s(3.39, 5.12)),
      chest,
    );
    orient(
      torso,
      x - effort * 0.3,
      y + 0.003 * breath * (1 - stand),
      z,
      twist,
      back,
    );
    torso.rotation.x = blend(0.045 * sin(offset) * (1 - withdraw), roll);
    const neck = local(torso, -0.054, 0.643, 0);
    // The eyes acquire the next bolt before the hands move, then check
    // the wheel once more before turning towards the exit.
    const target = socket(0.22);
    const inspect = 1 - s(3.29, 4.06);
    const gazePitch =
      Math.atan2(neck.y - 0.357 - 0.058 * cos(target), Math.max(0.16, neck.x)) -
      0.12;
    orient(
      skull,
      neck.x,
      neck.y,
      neck.z,
      blend(
        inspect *
          Math.atan2(0.056 * sin(target) - neck.z, Math.max(0.27, neck.x)),
        lookYaw,
      ),
      blend(
        mix(0.74, gazePitch, inspect) +
          0.103 * sin(PI * s(3.62, 4.39)) +
          0.019 * breath +
          0.023 * press,
        lookPitch,
      ),
    );
    skull.rotation.x =
      0.073 * sin(target + 0.5) * inspect + 0.046 * sin(PI * s(5.03, 6.04));
    const plane = V(0, 0, 1).applyAxisAngle(up, yaw);
    const front = V(-1, 0, 0).applyAxisAngle(up, yaw);
    const knees = limbs.map(({ side, thigh, calf, kneeBend, boot }, i) => {
      const foot = bootPose(motion, i);
      orient(boot, foot.x, foot.y, foot.z, foot.yaw, foot.roll);
      const a = local(hips, 0, 0, 0.099 * side),
        b = boot.position;
      const pole = front
        .clone()
        .applyAxisAngle(up, (foot.yaw - yaw) * 0.44)
        .addScaledVector(plane, side * 0.18);
      const knee = joint(a, b, pole, 0.445, 0.434);
      if (i) {
        const unload = s(4.045, 4.48);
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
      -0.054 + 1.6 * toolSwing,
      -0.108 + 1.25 * toolSwing ** 2,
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
      1.2 * toolSwing +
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
        0.482 + 0.007 * breath - (i ? 0.013 : 0) * drop,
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
          -0.072 + 2.5 * armSwing,
          -0.099 + 4.2 * armSwing ** 2,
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
          0.17 + 0.79 * s(3.27, 3.63) - 0.42 * off + 0.85 * armSwing;
        glove.rotation.set(
          0.96 * (1 - support) + 1.38 * support * (1 - off) + 0.13 * off,
          twist,
          mix(
            tilt * (1 - support) + 0.18 * support,
            1.34 + 2.6 * armSwing,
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
