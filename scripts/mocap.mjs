// Offline retargeting for the Bubelo mechanic. BVH sources and credits in docs/diseno.md.
import { readFileSync, writeFileSync } from "node:fs";
import { BVHLoader } from "three/addons/loaders/BVHLoader.js";
import * as T from "three";

const V = (...a) => new T.Vector3(...a);
function load(name) {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(name, "utf8"));
  const bones = skeleton.bones.filter((b) => b.name !== "ENDSITE"),
    root = bones[0];
  if (Math.abs(clip.tracks[0].times[1] * 120 - 1) > 0.001)
    throw new Error("Se requiere BVH a 120 Hz");
  // Skip the reference pose at frame zero.
  const frames = [];
  for (let n = 1; n < clip.tracks[0].times.length; n++) {
    const p = {};
    for (let [j, b] of bones.entries()) {
      b.position.fromArray(clip.tracks[j * 2].values, n * 3);
      b.quaternion.fromArray(clip.tracks[j * 2 + 1].values, n * 4);
    }
    root.updateMatrixWorld(true);
    for (const b of bones) p[b.name] = V().setFromMatrixPosition(b.matrixWorld);
    p.hip = p.LeftUpLeg.clone().lerp(p.RightUpLeg, 0.5);
    p.chest = p.LeftArm.clone().lerp(p.RightArm, 0.5);
    p.headQ = skeleton
      .getBoneByName("Head")
      .getWorldQuaternion(new T.Quaternion());
    frames.push(p);
  }
  const h = frames[0];
  const scale =
    0.879 /
    (h.LeftUpLeg.distanceTo(h.LeftLeg) + h.LeftLeg.distanceTo(h.LeftFoot));
  for (let p of frames)
    for (let value of Object.values(p))
      if (value.isVector3) value.multiplyScalar(scale);
  return frames;
}
const { sin, cos, atan2, asin, PI } = Math;
const { lerp, smoothstep, clamp } = T.MathUtils;
const [kneeling, walking] = process.argv.slice(2);
if (!walking)
  throw new Error("Uso: node scripts/mocap.mjs 23_03.bvh 69_13.bvh");
// Both actors lead with the opposite leg. Reflect the skeleton and align
// the planted right foot with the technician's boot in the wheel frame.
function take(file, anchor, sign) {
  const poses = load(file);
  const origin = poses[anchor].hip.clone().setY(0);
  return (frame) => {
    const p = poses[frame];
    const transform = (v) => V(sign * v.z, v.y, sign * v.x);
    const position = (v) => transform(v.clone().sub(origin));
    const hip = position(p.hip);
    const across = (bone) =>
      transform(p["Right" + bone].clone().sub(p["Left" + bone]));
    const heading = (a) => (a > 1.6 ? a - 2 * PI : a);
    const yaw = (d) => heading(atan2(d.x, d.z));
    const slope = (d) => asin(-d.y / d.length());
    const pelvis = across("UpLeg"),
      shoulders = across("Arm");
    const spine = position(p.chest).sub(hip);
    const face = transform(V(0, 0, 1).applyQuaternion(p.headQ));
    const lean = atan2(
      -spine.x * cos(yaw(shoulders)) + spine.z * sin(yaw(shoulders)),
      spine.y,
    );
    function limb(side) {
      const ankle = position(p[side + "Foot"]);
      const toes = position(p[side + "ToeBase"]).sub(ankle);
      const hand = position(p[side + "Hand"]).sub(hip);
      return {
        ankle,
        yaw: heading(atan2(toes.z, -toes.x)),
        roll: slope(toes),
        swing: hand.x * cos(yaw(pelvis)) - hand.z * sin(yaw(pelvis)),
      };
    }
    return {
      hip,
      yaw: yaw(pelvis),
      bank: slope(pelvis),
      twist: yaw(shoulders),
      lean,
      roll: slope(shoulders),
      look: heading(atan2(face.z, -face.x)),
      pitch: slope(face),
      right: limb("Left"),
      left: limb("Right"),
    };
  };
}
const rise = take(kneeling, 480, 1);
const walk = take(walking, 1450, -1);
// Ground contacts measured in 69_13. Each row is the last moving frame,
// the first push-off frame and the fixed ankle transform during support.
const contacts = [
  [
    [1200, 1490, 0.5, -0.17, -0.25],
    [1556, 1630, 0.44, -0.05, -2.94],
    [1725, 1770, 1.48, -0.315, -2.1],
    [1862, 1950, 1.88, -1.32, -1.42],
  ],
  [
    [1494, 1568, 0.253, 0.026, -1.59],
    [1650, 1717, 1.005, -0.187, -3.045],
    [1790, 1846, 1.69, -0.8, -1.84],
  ],
];
// Heel contact and toe-off bracket the flight intervals. Keep double
// support through the weight transfers even after filtering and resampling.
const flights = [
  [
    [1508, 1547],
    [1656, 1708],
    [1797, 1850],
  ],
  [
    [1380, 1486],
    [1580, 1637],
    [1730, 1778],
    [1871, 1918],
  ],
];
function step(n, i, limb) {
  const { ankle, yaw, roll } = limb;
  let x = 0.63 + ankle.x,
    z = -0.133 + ankle.z,
    angle = yaw;
  let lift = 1;
  const airborne = flights[i].reduce(
    (a, [start, end]) =>
      a + smoothstep(n, start, start + 9) * (1 - smoothstep(n, end - 10, end)),
    0,
  );
  // When the toe points down its horizontal projection is too small to
  // estimate heading reliably. Interpolate through the vertical part.
  if (i && n >= 1730 && n <= 1766)
    angle = lerp(-3.04, -2.02, smoothstep(n, 1730, 1766));
  if (!i && n >= 1655 && n <= 1695)
    angle = lerp(-2.85, -2.75, smoothstep(n, 1655, 1695));
  for (const [a, b, u, v, h] of contacts[i]) {
    const lock = smoothstep(n, a - 17, a) * (1 - smoothstep(n, b, b + 21));
    x = lerp(x, u, lock);
    z = lerp(z, v, lock);
    angle = lerp(angle, h, lock);
    lift *= 1 - lock;
  }
  // Calibrate toe pitch against the sole of the work boot. A little
  // clearance at mid-swing keeps its longer toe from grazing the floor.
  const pitch = clamp((roll - 0.343) * 0.86, -0.24, 0.98);
  const sole = 0.099 * cos(pitch) + (pitch > 0 ? 0.201 : -0.083) * sin(pitch);
  return [
    x,
    z,
    angle,
    pitch * lift,
    Math.max(0.013, ankle.y + 0.018 - sole) * airborne,
  ];
}
function retarget(t) {
  // Accelerate from the turn into a normal walking cadence, integrating
  // the rate so no frames jump when the tempo changes.
  const dt = Math.max(0, t - 5.74);
  const n =
    1450 + Math.round((t - 5.1) * 120 + 34 * (dt < 0.5 ? dt ** 2 : dt - 0.25));
  const w = walk(Math.max(1415, n)),
    r = rise(Math.min(634, 480 + Math.round((t - 4.1) * 120)));
  // Match the two actors as the trailing leg passes the planted ankle.
  const blend = (a, b) => lerp(a, b, smoothstep(t, 4.85, 5.32));
  const drive = smoothstep(t, 4.025, 4.76);
  // The source walker has empty hands. Counterbalance the tool with
  // the free arm in time with the opposite leg, retaining wrist asymmetry.
  const stride = w.right.ankle.clone().sub(w.left.ankle);
  const reach =
    (stride.x * cos(w.yaw) - stride.z * sin(w.yaw)) * smoothstep(n, 1550, 1620);
  const free = 0.68 * w.right.swing - 0.32 * w.left.swing - 0.064 * reach;
  const loaded = 0.64 * w.left.swing - 0.36 * w.right.swing + 0.033 * reach;
  // Let the gaze lead the change of direction by a tenth of a second.
  const gaze = walk(Math.max(1415, n + 12));
  const body = [
    blend(0.798 + r.hip.x - 0.103 * drive, 0.63 + w.hip.x),
    blend(0.47 + (r.hip.y - 0.51) * 1.095, 0.949 + (w.hip.y - 0.932)),
    blend(0.008 + r.hip.z * 0.87, -0.133 + w.hip.z),
    blend(0.51 * r.yaw, w.yaw),
    blend(0.5 * r.bank, w.bank),
    blend(0.68 * r.twist, w.twist - 0.75 * free),
    blend(0.366 * (1 - drive) + 0.83 * r.lean, w.lean + 0.166),
    blend(0.45 * r.roll, w.roll),
    blend(0.1 * r.look, gaze.look),
    blend(0.72 - 0.46 * drive, 0.085 + 0.62 * (w.pitch - 0.62)),
    free,
    loaded,
  ];
  const rear = r.left.ankle;
  const swing = smoothstep(t, 4.43, 5.03);
  const trailing = [
    0.973 + (0.9 * rear.x - 0.34) * swing,
    0.16 + (0.8 * rear.z - 0.19) * swing,
    0.12 * (1 - swing),
    1.15 - 0.51 * swing,
    Math.max(0, rear.y - 0.2) * swing,
  ];
  const left = step(n, 1, w.left).map((v, i) =>
    lerp(trailing[i], v, smoothstep(t, 4.9, 5.2)),
  );
  return [...body, ...step(n, 0, w.right), ...left];
}
// Apply a symmetric low-pass filter before sampling at 30 Hz. Millimetres
// and milliradians fit the rig's precision without shipping either BVH.
const samples = [];
for (let frame = 0; frame <= 135; frame++) {
  const t = 3.6 + frame / 30;
  const window = Array.from({ length: 13 }, (_, j) =>
    retarget(t + (j - 6) / 120),
  );
  samples.push(
    window[0].map((_, i) =>
      Math.round(
        (window.reduce(
          (sum, row, j) => sum + row[i] * (7 - Math.abs(j - 6)),
          0,
        ) *
          1000) /
          49,
      ),
    ),
  );
}
writeFileSync(
  new URL("../src/components/studio/departure.json", import.meta.url),
  JSON.stringify(samples) + "\n",
);
