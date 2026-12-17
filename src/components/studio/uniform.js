import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import head from "../../assets/rostro.glb?url";

// Profiles in metres, around each joint's local Y axis. The seam offsets keep
// cloth folds fixed to the fabric as the elbow or knee flexes.
function profile(rows, fold = 0) {
  const vertices = [],
    indices = [],
    n = 28;
  rows.forEach(([y, x, z = x, offset = 0], i) => {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n;
      const dr =
        1 +
        fold *
          (0.42 * Math.sin(7 * a + i * 0.4) +
            0.62 * Math.sin(i * 2.5 + 2 * a) +
            0.24 * Math.cos(11 * a - i));
      vertices.push(
        offset + x * Math.cos(a) * dr,
        y + fold * 0.14 * Math.sin(a * 2 + i * 0.84),
        z * Math.sin(a) * dr,
      );
      const k = i * n + j,
        l = i * n + ((j + 1) % n);
      if (i) indices.push(k - n, k, l, l, l - n, k - n);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export async function uniform() {
  const face = await new GLTFLoader().loadAsync(head);
  const root = new T.Group();
  const textile = 0x292c32,
    pants = 0x22252a,
    leather = 0x17191d,
    sole = 0x101114,
    skin = 0xa76f50,
    gold = 0xd8ac6d;
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.79,
  });
  const steel = new T.MeshStandardMaterial({
    color: 0xbcc2cf,
    roughness: 0.26,
    metalness: 0.86,
  });
  // Batch the details into a single draw call per moving segment.
  function part(make) {
    const group = new T.Group(),
      shapes = [];
    const add = (g, col, x = 0, y = 0, z = 0, roll = 0) => {
      const geom = g.index ? g.toNonIndexed() : g;
      geom.deleteAttribute("uv");
      geom.rotateZ(roll).translate(x, y, z);
      const c = new T.Color(col),
        colors = new Float32Array(geom.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      geom.setAttribute("color", new T.BufferAttribute(colors, 3));
      shapes.push(geom);
    };
    const oval = (c, x, y, z, w, h, d, a = 0) =>
      add(new T.SphereGeometry(1, 18, 12).scale(w, h, d), c, x, y, z, a);
    const block = (c, x, y, z, w, h, d, r = 0.006, a = 0) =>
      add(new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, a);
    const cloth = (c, points, wrinkle = 0.055) =>
      add(profile(points, wrinkle), c);
    make({ add, oval, block, cloth, group });
    group.add(new T.Mesh(mergeGeometries(shapes), fabric));
    root.add(group);
    return group;
  }
  const torso = part(({ cloth, oval, block }) => {
    cloth(
      textile,
      [
        [-0.065, 0.09, 0.144],
        [0, 0.129, 0.17],
        [0.08, 0.123, 0.16],
        [0.096, 0.136, 0.175],
        [0.109, 0.14, 0.164],
        [0.13, 0.129, 0.159],
        [0.151, 0.131, 0.161],
        [0.164, 0.119, 0.158],
        [0.184, 0.129, 0.161],
        [0.223, 0.124, 0.163],
        [0.24, 0.126, 0.164],
        [0.276, 0.134, 0.169],
        [0.32, 0.132, 0.176],
        [0.345, 0.13, 0.18],
        [0.396, 0.14, 0.19],
        [0.45, 0.136, 0.205],
        [0.495, 0.12, 0.217],
        [0.53, 0.101, 0.21],
        [0.556, 0.082, 0.159],
        [0.58, 0.072, 0.081],
        [0.586, 0.001],
      ],
      0.04,
    );
    cloth(
      0x17191e,
      [
        [0.535, 0.084, 0.095],
        [0.56, 0.082, 0.09],
        [0.6, 0.084, 0.088],
        [0.612, 0.078, 0.082],
      ],
      0.014,
    );
    oval(skin, -0.015, 0.609, 0, 0.069, 0.111, 0.072);
    block(0x16171a, -0.134, 0.418, 0, 0.012, 0.168, 0.013);
    block(gold, -0.135, 0.449, 0.095, 0.011, 0.011, 0.07);
    for (const s of [-1, 1])
      block(0x363940, -0.126, 0.409, s * 0.086, 0.014, 0.069, 0.086);
  });
  const hips = part(({ oval, cloth, block }) => {
    oval(pants, 0.009, 0.004, 0, 0.14, 0.133, 0.182);
    cloth(
      leather,
      [
        [0.029, 0.144, 0.18],
        [0.067, 0.14, 0.177],
      ],
      0,
    );
    block(0x4b4d52, -0.144, 0.045, 0, 0.014, 0.034, 0.061);
  });
  const skull = part(({ group, oval, block, cloth }) => {
    const mesh = face.scene.children[0];
    mesh.geometry.computeVertexNormals();
    mesh.material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
    });
    group.add(mesh);
    for (const s of [-1, 1]) {
      oval(0x312118, -0.09, 0.096, s * 0.033, 0.012, 0.01, 0.019);
      oval(0x211913, -0.102, 0.108, s * 0.034, 0.005, 0.005, 0.022);
      oval(0x181514, 0.037, 0.108, s * 0.053, 0.034, 0.045, 0.019);
    }
    // Short hair and a low work cap.
    oval(0x211c1a, 0.049, 0.107, 0, 0.061, 0.086, 0.078);
    cloth(
      0x1b1e24,
      [
        [0.117, 0.113, 0.082],
        [0.131, 0.116, 0.087],
        [0.164, 0.111, 0.084],
        [0.19, 0.095, 0.07],
        [0.208, 0.067, 0.054],
        [0.22, 0.01, 0.012],
      ],
      0.015,
    );
    oval(0x121419, -0.111, 0.123, 0, 0.066, 0.006, 0.08, 0.09);
    block(gold, -0.112, 0.147, 0, 0.005, 0.008, 0.034);
  });
  const limbs = [-1, 1].map((side) => {
    const thigh = part(({ cloth, oval, block }) => {
      cloth(
        pants,
        [
          [-0.035, 0.084],
          [0, 0.108],
          [0.055, 0.111],
          [0.118, 0.106],
          [0.165, 0.103],
          [0.21, 0.094],
          [0.25, 0.091],
          [0.287, 0.084],
          [0.319, 0.078],
          [0.339, 0.084],
          [0.365, 0.078],
          [0.398, 0.081],
          [0.44, 0.075],
        ],
        0.052,
      );
      oval(pants, 0, 0.43, 0, 0.082, 0.081, 0.079);
      block(0x272a30, 0, 0.215, side * 0.086, 0.128, 0.136, 0.022, 0.011);
      block(0x1b1d20, 0, 0.17, side * 0.103, 0.134, 0.029, 0.009);
    });
    const calf = part(({ cloth }) => {
      cloth(
        pants,
        [
          [-0.018, 0.077],
          [0.022, 0.082],
          [0.05, 0.076],
          [0.065, 0.078],
          [0.082, 0.069],
          [0.105, 0.078],
          [0.153, 0.08],
          [0.191, 0.074],
          [0.256, 0.062],
          [0.29, 0.058],
          [0.322, 0.064],
          [0.338, 0.06],
          [0.362, 0.067],
          [0.384, 0.058],
          [0.398, 0.065],
          [0.416, 0.057],
          [0.428, 0.056],
        ],
        0.068,
      );
    });
    const boot = part(({ oval, block }) => {
      block(sole, -0.059, -0.079, 0, 0.284, 0.041, 0.115, 0.019);
      oval(leather, -0.077, -0.048, 0, 0.133, 0.043, 0.06);
      block(leather, 0.009, -0.012, 0, 0.141, 0.152, 0.119, 0.036);
      oval(0x191a1d, -0.068, -0.015, 0, 0.084, 0.039, 0.057, 0.46);
      for (let j = 0; j < 4; j++)
        block(
          0x36373a,
          -0.11 + 0.016 * j,
          0.001 + 0.01 * j,
          0,
          0.008,
          0.007,
          0.07,
        );
    });
    const sleeve = part(({ oval, cloth, block }) => {
      oval(textile, 0, 0, 0, 0.082, 0.085, 0.08);
      cloth(
        textile,
        [
          [0, 0.082],
          [0.044, 0.083],
          [0.078, 0.075],
          [0.098, 0.079],
          [0.132, 0.071],
          [0.149, 0.075],
          [0.18, 0.069],
          [0.203, 0.069],
          [0.218, 0.071],
        ],
        0.055,
      );
      cloth(
        0x17191e,
        [
          [0.202, 0.074],
          [0.217, 0.073],
          [0.222, 0.069],
        ],
        0.012,
      );
      cloth(
        skin,
        [
          [0.157, 0.056],
          [0.199, 0.061],
          [0.228, 0.056],
          [0.27, 0.047],
          [0.315, 0.04],
        ],
        0.012,
      );
      oval(skin, 0, 0.31, 0, 0.043, 0.046, 0.042);
      block(0x16171a, 0, 0.103, side * 0.075, 0.079, 0.062, 0.011);
      block(gold, 0, 0.103, side * 0.082, 0.049, 0.008, 0.003);
    });
    const arm = part(({ cloth }) => {
      cloth(
        skin,
        [
          [-0.01, 0.039],
          [0.027, 0.046],
          [0.077, 0.05],
          [0.112, 0.048],
          [0.162, 0.042],
          [0.245, 0.031],
          [0.284, 0.031],
        ],
        0.008,
      );
      cloth(
        leather,
        [
          [0.232, 0.037],
          [0.239, 0.04],
          [0.25, 0.036],
          [0.283, 0.034],
          [0.305, 0.033],
        ],
        0.032,
      );
    });
    const glove = part(({ oval }) => {
      oval(leather, 0, 0, 0, 0.054, 0.052, 0.043);
      for (let j = 0; j < 4; j++)
        oval(0x22252a, -0.035, -0.026 + 0.018 * j, 0, 0.017, 0.012, 0.036);
      oval(0x202227, -0.009, 0.034, -side * 0.028, 0.032, 0.021, 0.018);
    });
    return { side, thigh, calf, boot, sleeve, arm, glove };
  });
  const driver = part(({ oval, block, group }) => {
    const socket = new T.Mesh(
      new T.CylinderGeometry(0.013, 0.014, 0.091, 16),
      steel,
    );
    socket.rotation.z = Math.PI / 2;
    socket.position.x = 0.042;
    group.add(socket);
    oval(0x656972, 0.104, 0, 0, 0.044, 0.035, 0.035);
    block(0x141519, 0.179, 0, 0, 0.163, 0.082, 0.079, 0.027);
    block(0x373a41, 0.18, 0.007, 0, 0.094, 0.079, 0.082, 0.015);
    block(0xd59237, 0.18, 0.009, 0, 0.053, 0.014, 0.085);
    block(leather, 0.208, -0.075, 0, 0.05, 0.117, 0.046, 0.009, -0.12);
    block(0x17191b, 0.203, -0.144, 0, 0.099, 0.047, 0.072, 0.01);
    block(0x6e7478, 0.202, -0.129, 0, 0.073, 0.008, 0.074);
  });
  return { root, torso, hips, skull, limbs, driver };
}
