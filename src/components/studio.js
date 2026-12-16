import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import decoder from "three/addons/libs/draco/gltf/draco_decoder.wasm?url";
import wrapper from "three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url";
import model from "../assets/ferrari.glb?url";
import contact from "../assets/ferrari_ao.png";
function lighting(renderer) {
  const room = new T.Scene();
  room.background = new T.Color(0x21262a);
  const box = new T.BoxGeometry();
  function strip(x, y, z, w, h, d, power, tint = 0xffffff) {
    const mesh = new T.Mesh(
      box,
      new T.MeshBasicMaterial({
        color: new T.Color(tint).multiplyScalar(power),
      }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    room.add(mesh);
  }
  strip(0, -3, 0, 45, 1, 45, 0.18, 0xa7afbb);
  strip(-7, 6, 1, 4, 0.2, 19, 6);
  strip(6, 7, 0, 2, 0.1, 20, 7);
  strip(0, 8, 0, 8, 0.2, 5, 1.5);
  strip(0, 3, -9, 18, 2, 0.1, 5, 0xd4eaff);
  strip(-8, 1.4, 0, 0.1, 1, 16, 2);
  strip(8, 1.7, 0, 0.1, 1, 16, 2);
  strip(0, 4, 9, 14, 2, 0.2, 4);
  strip(0, 0.3, 9, 15, 0.8, 0.2, 0.55);
  const generator = new T.PMREMGenerator(renderer);
  const map = generator.fromScene(room, 0.015, 0.1, 70).texture;
  generator.dispose();
  box.dispose();
  room.children.forEach((c) => c.material.dispose());
  return map;
}
async function vehicle() {
  const lib = new T.LoadingManager();
  lib.setURLModifier((url) => (url.endsWith("wasm") ? decoder : wrapper));
  const draco = new DRACOLoader(lib).setWorkerLimit(1);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const [{ scene: car }, ao] = await Promise.all([
    loader.loadAsync(model),
    new T.TextureLoader().loadAsync(contact),
  ]);
  draco.dispose();
  const paint = new T.MeshPhysicalMaterial({
    color: "#b3bbc2",
    metalness: 0.84,
    roughness: 0.235,
    clearcoat: 1,
    clearcoatRoughness: 0.13,
  });
  const rim = new T.MeshStandardMaterial({
    color: "#777b81",
    metalness: 0.95,
    roughness: 0.27,
  });
  car.traverse((m) => {
    if (!m.isMesh) return;
    if (m.name.match(/^(brake|wheel|metal)/) && m.name !== "brakes")
      m.material = new T.MeshStandardMaterial({
        color: 0x383a40,
        roughness: 0.4,
        metalness: 0.85,
      });
    if (m.name.match(/^(leather|interior|carpet|carbon|plastic|tire|grill)/))
      m.material = new T.MeshStandardMaterial({
        color: 0x17191b,
        roughness: 0.77,
        metalness: 0.08,
      });
    if (m.name === "lights")
      m.material = new T.MeshPhysicalMaterial({
        color: 0x293344,
        metalness: 0.55,
        roughness: 0.1,
        clearcoat: 1,
        transparent: true,
        opacity: 0.65,
      });
    if (m.name === "body") m.material = paint;
    if (m.name.startsWith("rim_")) m.material = rim;
    if (m.name === "glass")
      m.material = new T.MeshPhysicalMaterial({
        color: 0x1f2931,
        metalness: 0.3,
        roughness: 0.08,
        clearcoat: 1,
        transparent: true,
        opacity: 0.78,
      });
    if (m.name === "leds")
      m.material = new T.MeshBasicMaterial({ color: 0xe0f0ff });
    if (m.name === "trim")
      m.material = new T.MeshStandardMaterial({
        color: 0x282b2e,
        metalness: 0.6,
        roughness: 0.4,
      });
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.62, 5.2),
    new T.ShaderMaterial({
      uniforms: { shadowMapAO: { value: ao } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 tex;uniform sampler2D shadowMapAO;void main(){float a=texture2D(shadowMapAO,tex).r; gl_FragColor=vec4(0.0,0.0,0.0,1.0-pow(a,1.75));}",
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  const group = new T.Group();
  group.add(car, shadow);
  return group;
}
export async function studio(signal) {
  const el = document.querySelector(".stage"),
    canvas = el.querySelector("canvas");
  const play = document.querySelector("#motion");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let running = !reduce.matches;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.setPixelRatio(Math.min(2, Math.max(1.35, window.devicePixelRatio)));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 0.1, 40);
  const car = await vehicle();
  function dispose() {
    car.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        m.material.uniforms?.shadowMapAO?.value.dispose();
        m.material.dispose();
      }
    });
    scene.environment?.dispose();
    renderer.dispose();
  }
  if (signal.aborted) {
    dispose();
    return;
  }
  scene.add(car);
  scene.environment = lighting(renderer);
  const key = new T.DirectionalLight(0xfff7ee, 1.23);
  key.position.set(-3, 6, 3);
  scene.add(key, new T.HemisphereLight(0xe0ebff, 0x484b54, 0.32));
  let angle = 2.32,
    visible = true,
    start = null,
    last = 0,
    frame = 0;
  function draw() {
    car.rotation.y = angle;
    renderer.render(scene, camera);
    document.querySelector("#deg").textContent =
      String(
        Math.round((((((angle - 2.32) * 180) / Math.PI) % 360) + 360) % 360) %
          360,
      ).padStart(3, "0") + "°";
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 1.77, 7.1);
    camera.fov =
      (2 * Math.atan(Math.max(2.53 / camera.aspect, 1.18) / 7.1) * 180) /
      Math.PI;
    camera.lookAt(0, 0.59, 0);
    camera.updateProjectionMatrix();
    draw();
  }
  function animate(t) {
    if (t - last >= 1000 / 35) {
      angle += (Math.min(0.12, (t - last) / 1000) * Math.PI * 2) / 52;
      last = t;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    play.setAttribute("aria-label", running ? "Pausar giro" : "Iniciar giro");
    play.classList.toggle("paused", !running);
    if (running && visible && !document.hidden && start === null) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  view.observe(el);
  document.addEventListener("visibilitychange", update, { signal });
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      view.disconnect();
      dispose();
    },
    { once: true },
  );
  reduce.addEventListener(
    "change",
    () => {
      running = !reduce.matches;
      update();
    },
    { signal },
  );
  play.onclick = () => {
    running = !running;
    update();
  };
  function rotate(delta) {
    running = false;
    angle += delta;
    update();
    draw();
  }
  document.querySelector("#prev").onclick = () => rotate(-Math.PI / 8);
  document.querySelector("#next").onclick = () => rotate(Math.PI / 8);
  canvas.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      rotate(e.key === "ArrowLeft" ? -0.15 : 0.15);
    }
  };
  canvas.onpointerdown = (e) => {
    start = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    update();
  };
  canvas.onpointermove = (e) => {
    if (start !== null) {
      angle += (e.clientX - start) * 0.009;
      start = e.clientX;
      draw();
    }
  };
  canvas.onlostpointercapture = () => {
    start = null;
    update();
  };
  canvas.onwebglcontextlost = () => {
    running = false;
    update();
    canvas.tabIndex = -1;
    el.classList.remove("loaded");
  };
  resize();
  el.classList.add("loaded");
  update();
}
