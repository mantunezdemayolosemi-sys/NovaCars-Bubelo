import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import portrait from "../../assets/taller.webp";
import head from "../../assets/rostro.glb?url";

// Profiles in metres, around each joint's local Y axis. The seam offsets keep
// cloth folds fixed to the fabric as the elbow or knee flexes.
function profile(rows, fold = 0) {
  const vertices = [],
    indices = [],
    n = 36;
  rows.forEach(([y, x, z = x, offset = 0], i) => {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n;
      const dr =
        1 +
        fold *
          (0.38 * Math.sin(7 * a + i * 0.33) +
            0.48 * Math.sin(i * 2.65 + 2 * a + Math.sin(3 * a)) +
            0.28 * Math.cos(11 * a - i) +
            0.27 * Math.sin(i * 1.63 + 4 * a));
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
  const [face, texture] = await Promise.all([
    new GLTFLoader().loadAsync(head),
    new T.TextureLoader().loadAsync(portrait).catch(() => null),
  ]);
  const root = new T.Group();
  const textile = 0x23262b,
    pants = 0x1e2025,
    leather = 0x17191d,
    sole = 0x101114,
    skin = 0x935a3b;
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    envMapIntensity: 0.69,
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
      const pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        // Shade the underside of the sleeve, folds, seams and glove cuffs.
        let shade = 1;
        if (col === skin)
          shade =
            0.95 +
            0.075 * Math.sin(79 * x + 61 * y) * Math.cos(103 * z) -
            0.29 * Math.exp(-((y - 0.22) ** 2) / 0.0003);
        if (col === textile || col === pants) {
          const bias = 14 * x + 87 * y + 19 * z;
          shade =
            0.92 +
            0.16 * Math.sin(bias + Math.sin(53 * x + 23 * z)) +
            0.09 * Math.cos(144 * y - 30 * x);
          shade *= 1 - 0.33 * Math.exp(-((Math.abs(z) - 0.16) ** 2) / 0.0005);
        }
        colors[i * 3] = c.r * shade;
        colors[i * 3 + 1] = c.g * shade;
        colors[i * 3 + 2] = c.b * shade;
      }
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
  const skull = part(({ group, oval, add }) => {
    const mesh = face.scene.children[0];
    const geo = mesh.geometry;
    geo.computeVertexNormals();
    if (texture) {
      // Bilateral UVs anchored at the ear, brow and chin of the workshop portrait.
      // The nose, ears and jaw keep their full 3D profile throughout the turn.
      texture.colorSpace = T.SRGBColorSpace;
      const positions = geo.getAttribute("position"),
        uv = [];
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i),
          y = positions.getY(i) - 0.09;
        const u = 773 + 1180 * x - 650 * y;
        const v = 297 - 615 * x - 1300 * y;
        uv.push(u / 1536, 1 - v / 1024);
      }
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    }
    mesh.material = new T.MeshStandardMaterial({
      map: texture,
      vertexColors: !texture,
      roughness: 0.93,
      envMapIntensity: 0.89,
      color: texture ? new T.Color(1.26, 1.21, 1.17) : 0xffffff,
    });
    group.add(mesh);
    for (const s of [-1, 1]) {
      oval(0x261611, -0.092, 0.096, s * 0.033, 0.011, 0.006, 0.016);
      oval(0x181515, -0.098, 0.109, s * 0.035, 0.006, 0.004, 0.022);
    }
    // Build a swept hairline with shorter sides and a textured crown.
    const hair = new T.SphereGeometry(
      1,
      64,
      32,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const pos = hair.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const line = 0.111 - 0.054 * Math.cos(a) - 0.014 * Math.cos(2 * a);
      const curve =
        (Math.acos((line - 0.111) / 0.113) * Math.acos(y)) / (Math.PI / 2);
      const tuft =
        0.004 * Math.sin(27 * a + curve * 5) * Math.sin(11 * curve) +
        0.002 * Math.cos(37 * a - 7 * curve);
      const r = Math.sin(curve) * (1 + tuft * 9);
      pos.setXYZ(
        i,
        0.111 * r * Math.cos(a) - 0.012 * y,
        0.111 + (0.12 + tuft) * Math.cos(curve),
        0.083 * r * Math.sin(a),
      );
    }
    hair.computeVertexNormals();
    add(hair, 0x141316);
    oval(0x141316, -0.072, 0.184, 0, 0.046, 0.032, 0.065, -0.22);
    oval(0x151416, 0.064, 0.083, 0, 0.037, 0.054, 0.061);
  });
  const limbs = [-1, 1].map((side) => {
    const thigh = part(({ cloth, oval }) => {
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
    const sleeve = part(({ oval, cloth }) => {
      cloth(
        textile,
        [
          [-0.081, 0.006],
          [-0.071, 0.048],
          [-0.047, 0.074],
          [-0.018, 0.083],
          [0, 0.084],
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
