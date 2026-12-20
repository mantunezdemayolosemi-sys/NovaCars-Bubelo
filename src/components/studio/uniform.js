import * as T from "three";
import { workwear } from "./workwear";
import { workGlove } from "./gloves";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import portrait from "../../assets/taller.webp";
import head from "../../assets/rostro.glb?url";
import suit from "../../assets/uniforme.glb?url";

// Cross sections of the boot from toe to heel. Each step contains
// longitudinal position, half-width, sole height and top of the upper.
function bootUpper() {
  const sections = [
    [-0.199, 0.002, -0.059, -0.055],
    [-0.191, 0.036, -0.074, -0.031],
    [-0.168, 0.053, -0.076, -0.018],
    [-0.128, 0.058, -0.077, -0.012],
    [-0.103, 0.057, -0.076, -0.004],
    [-0.082, 0.054, -0.075, 0.014],
    [-0.065, 0.053, -0.074, 0.043],
    [-0.054, 0.055, -0.074, 0.072],
    [-0.035, 0.061, -0.077, 0.082],
    [-0.008, 0.061, -0.078, 0.081],
    [0.028, 0.058, -0.078, 0.081],
    [0.052, 0.052, -0.078, 0.074],
    [0.066, 0.04, -0.074, 0.048],
    [0.076, 0.026, -0.066, 0.013],
    [0.079, 0.001, -0.047, -0.044],
  ];
  const points = [],
    indices = [],
    n = 20;
  const round = (x) => Math.sign(x) * Math.abs(x) ** 0.68;
  sections.forEach(([x, width, base, top], i) => {
    for (let j = 0; j < n; j++) {
      const angle = (j * 2 * Math.PI) / n;
      points.push(
        x,
        (top + base) / 2 + (round(Math.cos(angle)) * (top - base)) / 2,
        width * round(Math.sin(angle)),
      );
      const a = i * n + j,
        b = i * n + ((j + 1) % n);
      if (i) indices.push(a - n, b - n, a, b - n, b, a);
    }
  });
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}
export async function uniform() {
  const loader = new GLTFLoader();
  const [face, body, texture] = await Promise.all([
    loader.loadAsync(head),
    loader.loadAsync(suit),
    new T.TextureLoader().loadAsync(portrait).catch(() => null),
  ]);
  const root = new T.Group();
  const leather = 0x17191d,
    sole = 0x101114;
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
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
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      geom.setAttribute("color", new T.BufferAttribute(colors, 3));
      shapes.push(geom);
    };
    const oval = (c, x, y, z, w, h, d, a = 0) =>
      add(new T.SphereGeometry(1, 18, 12).scale(w, h, d), c, x, y, z, a);
    const block = (c, x, y, z, w, h, d, r = 0.006, a = 0) =>
      add(new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, a);
    make({ add, oval, block, group });
    group.add(new T.Mesh(mergeGeometries(shapes), fabric));
    root.add(group);
    return group;
  }
  // The whole coverall, arms and neck are a single weighted surface. Its
  // bones are driven in the same space as the wrench and planted boots.
  root.add(body.scene);
  const mesh = body.scene.getObjectByName("uniform");
  mesh.geometry.computeVertexNormals();
  mesh.material = workwear();
  mesh.frustumCulled = false;
  const bone = (name) => mesh.skeleton.getBoneByName(name);
  const hips = bone("hips"),
    torso = bone("torso");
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
      roughness: 0.82,
      envMapIntensity: 0.89,
      color: texture ? new T.Color(1.26, 1.21, 1.17) : 0xffffff,
    });
    group.add(mesh);
    for (const s of [-1, 1]) {
      oval(0x261611, -0.092, 0.096, s * 0.033, 0.011, 0.006, 0.016);
      oval(0x211919, -0.096, 0.106, s * 0.035, 0.005, 0.003, 0.02);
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
    add(hair, 0x171517);
    // Sweep short locks over the crown rather than a uniform silhouette.
    let seed = 641;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let j = 0; j < 205; j++) {
      const azimuth = random() * Math.PI * 2;
      const polar = 0.16 + 1.12 * random();
      const x = 0.104 * Math.sin(polar) * Math.cos(azimuth) - 0.009;
      const y = 0.116 + 0.113 * Math.cos(polar);
      const z = 0.078 * Math.sin(polar) * Math.sin(azimuth);
      const strand = new T.SphereGeometry(1, 6, 4).scale(
        0.015 + random() * 0.011,
        0.007 + random() * 0.005,
        0.007,
      );
      strand
        .rotateZ(-0.66 * Math.cos(azimuth) * polar - 0.18)
        .rotateY(0.28 * Math.sin(azimuth));
      add(strand, [0x141211, 0x221e1b, 0x191717][j % 3], x, y, z);
    }
    oval(0x151416, 0.064, 0.083, 0, 0.037, 0.054, 0.061);
  });
  const limbs = [-1, 1].map((side) => {
    const thigh = bone("thigh" + side),
      calf = bone("calf" + side),
      sleeve = bone("sleeve" + side),
      arm = bone("arm" + side),
      kneeBend = bone("knee" + side),
      elbowBend = bone("elbow" + side);
    const boot = part(({ add, oval, block }) => {
      add(bootUpper(), leather);
      block(sole, -0.058, -0.084, 0, 0.281, 0.031, 0.113, 0.015);
      oval(0x191b1e, -0.032, 0.041, 0, 0.046, 0.04, 0.051, -0.32);
      for (let j = 0; j < 5; j++)
        block(
          0x333438,
          -0.106 + 0.011 * j,
          0.001 + 0.009 * j,
          0,
          0.006,
          0.006,
          0.074,
        );
    });
    const glove = workGlove(side);
    root.add(glove);
    return { side, thigh, calf, kneeBend, boot, sleeve, arm, elbowBend, glove };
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
    block(0xb49463, 0.18, 0.009, 0, 0.053, 0.012, 0.085);
    for (let j = 0; j < 4; j++)
      block(0x101215, 0.227 + j * 0.006, 0.014, 0, 0.003, 0.022, 0.079, 0.001);
    block(leather, 0.208, -0.075, 0, 0.05, 0.117, 0.046, 0.009, -0.12);
    block(0x17191b, 0.203, -0.144, 0, 0.099, 0.047, 0.072, 0.01);
    block(0x6e7478, 0.202, -0.129, 0, 0.073, 0.008, 0.074);
  });
  // Attach head and hair to the neck transform rather than posing them twice.
  const neck = bone("neck");
  neck.add(skull);
  return { root, torso, hips, skull: neck, limbs, driver };
}
