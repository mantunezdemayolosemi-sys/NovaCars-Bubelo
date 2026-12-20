import { repair, exitTime, orbit, turnSpeed } from "./studio/repair";
import { uniform } from "./studio/uniform";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import decoder from "three/addons/libs/draco/gltf/draco_decoder.wasm?url";
import wrapper from "three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url";
import model from "../assets/ferrari.glb?url";
import contact from "../assets/ferrari_ao.png";
function lighting(renderer) {
  const room = new T.Scene();
  room.background = new T.Color(0x11161c);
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
    color: "#9a9fa4",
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
        color: 0x1a1d20,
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
  const [car, mechanic] = await Promise.all([
    vehicle(),
    uniform()
      .then(repair)
      .catch(() => null),
  ]);
  if (mechanic) {
    mechanic.root.position.set(-0.956, 0, 1.495);
    mechanic.root.rotation.y = Math.PI;
    car.add(mechanic.root);
  }
  let floor;

  function dispose() {
    car.traverse((m) => {
      if (m.isMesh) {
        m.skeleton?.dispose();
        m.geometry.dispose();
        m.material.uniforms?.shadowMapAO?.value.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      }
    });
    scene.environment?.dispose();
    if (floor) {
      floor.geometry.dispose();
      floor.material.dispose();
    }
    renderer.dispose();
  }
  if (signal.aborted) {
    dispose();
    return;
  }
  scene.add(car);
  scene.environment = lighting(renderer);
  // A low, textured pool of light under the wheels. Its outer edge dissolves into the stage.
  floor = new T.Mesh(
    new T.PlaneGeometry(12, 10),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        spot: { value: 0 },
        power: { value: 1 },
        screen: { value: new T.Vector2() },
      },
      vertexShader: `varying vec2 pos;
       void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 pos;uniform float spot; uniform float power;uniform vec2 screen;
       void main(){
         vec2 d=(pos-vec2(spot,0.)) / vec2(2.94,2.53);
         float pool=pow(max(0.,1.-dot(d,d)*.58),2.);
         vec2 uv=gl_FragCoord.xy/screen;
         vec2 fade=smoothstep(vec2(0.),vec2(.14,.13),min(uv,1.-uv));
         pool*=fade.x*fade.y;
         float grain=fract(sin(dot(floor(pos*vec2(93.,260.)),vec2(12.98,78.23)))*43758.54);
         gl_FragColor=vec4(vec3(.38,.395,.415),pool*power*(.84+.14*grain));
       }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  scene.add(floor);
  const key = new T.DirectionalLight(0xf1f6ff, 1.42);
  key.position.set(-3, 6, 3);
  const glint = new T.PointLight(0xfff4df, 0, 4, 2);
  // Keep the light count stable across the handoff to the vehicle.
  const rimLight = new T.PointLight(0xfff0e2, 0, 2.8, 2);
  car.add(rimLight);
  rimLight.position.set(-2.01, 2.04, 2.37);
  const workLamp = new T.PointLight(0xffe6c5, 0, 1.3, 2);
  scene.add(
    key,
    glint,
    workLamp,
    new T.HemisphereLight(0xe0ebff, 0x484b54, 0.3),
  );
  const paint = car.getObjectByName("body").material;
  const led = car.getObjectByName("leds").material;
  const work = el.querySelector("#work"),
    finish = el.querySelector("#finish");
  const wheel = new T.Vector3(),
    lampOffset = new T.Vector3(-0.085, 0.06, 0.32);
  const controls = [el.querySelector("#prev"), el.querySelector("#next")];
  const ease = T.MathUtils.smoothstep,
    mix = T.MathUtils.lerp;
  const duration = exitTime + 2.25,
    home = 2.32;
  work.disabled = !mechanic;
  let elapsed = reduce.matches || !mechanic ? duration : 0,
    angle = elapsed ? home : orbit(0),
    visible = true,
    start = null,
    last = 0,
    frame = 0,
    pan = 0,
    targetPan = 0,
    width = 0,
    height = 0,
    replay = null,
    fastForward = false;

  function labelPlay() {
    const intro = elapsed < exitTime && !reduce.matches;
    const label = intro
      ? running
        ? "Pausar animación"
        : "Reanudar animación"
      : running
        ? "Pausar giro"
        : "Iniciar giro";
    play.setAttribute("aria-label", label);
  }
  function draw() {
    const sweep = ease(elapsed, exitTime, duration);
    const polished = ease(elapsed, exitTime + 0.15, duration);
    const lamp = 1 - ease(elapsed, 3.4, 4.32);
    const approach = ease(elapsed, 0, 5.55);
    const travel = Math.sin(sweep * Math.PI);
    const active = elapsed < exitTime || !!replay;
    const focus = mix(65, 49, polished) + pan * 6;
    el.style.setProperty("--phase", elapsed / duration);
    el.style.setProperty("--hot", focus + "%");
    work.setAttribute("aria-pressed", String(active));
    finish.setAttribute("aria-pressed", String(!active));
    const clear = ease(elapsed, 4.26, 6.62);
    const framing = mix(2.83 - 0.11 * approach + 0.37 * clear, 2.54, polished);
    const lens = Math.max(framing / camera.aspect, 1.19);
    camera.position.set(0, 1.43 + 0.09 * polished + 0.22 * approach, 7.1);
    camera.fov = (2 * Math.atan(lens / 7.1) * 180) / Math.PI;
    camera.lookAt(
      0,
      0.59 + 0.13 * ease(elapsed, 3.52, 5.43) * (1 - polished),
      0,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    car.position.x = mix(-0.39, 0, ease(elapsed, 6.54, duration));
    car.rotation.y = angle;
    car.updateMatrixWorld();
    const warm = 1 - polished;
    scene.environmentIntensity = 0.64 + 0.32 * polished + 0.13 * travel;
    scene.environmentRotation.y = 0.19 * warm + pan * 0.075 - 0.17 * travel;
    key.position.x = -2.65 + pan * 1.7;
    floor.material.uniforms.spot.value = warm * 0.64 + pan * 0.24;
    floor.material.uniforms.power.value = 0.89 + 0.12 * travel;
    paint.roughness = 0.222 + 0.2 * warm;
    paint.clearcoat = 0.35 + 0.65 * polished;
    led.color.setScalar(0.19 + polished * 1.55);
    glint.position.set(2.65 - 5.3 * sweep, 1.94, 1.05);
    glint.intensity = travel * 7;
    rimLight.intensity = mechanic ? 5.2 * (1 - ease(elapsed, 6.16, 7.73)) : 0;
    mechanic?.pose(elapsed);
    const phase =
      elapsed < 3.45
        ? "repair"
        : elapsed < 5.48
          ? "rise"
          : elapsed < exitTime
            ? "exit"
            : "ready";
    if (el.dataset.phase !== phase) {
      el.dataset.phase = phase;
      labelPlay();
      for (const button of controls)
        button.disabled = phase !== "ready" && !reduce.matches;
      canvas.setAttribute(
        "aria-label",
        {
          repair:
            "El técnico ajusta la rueda trasera con una llave de impacto.",
          rise: "El técnico retira la herramienta y se pone de pie.",
          exit: "El técnico sale del taller.",
          ready: "Vehículo en 3D. Usa las flechas para girar.",
        }[phase],
      );
    }
    wheel.set(-0.96, 0.39, 1.5).applyMatrix4(car.matrixWorld);
    workLamp.position.copy(wheel).add(lampOffset);
    workLamp.intensity = lamp * (0.092 + 0.016 * Math.sin(elapsed * 3));
    canvas.style.opacity = replay
      ? String(1 - ease(replay.time, 0, 0.32))
      : "1";
    renderer.render(scene, camera);
    el.querySelector("#deg").textContent =
      String(
        Math.round((((((angle - home) * 180) / Math.PI) % 360) + 360) % 360) %
          360,
      ).padStart(3, "0") + "°";
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(floor.material.uniforms.screen.value);
    camera.aspect = width / height;
    draw();
  }
  function animate(t) {
    if (t - last >= 1000 / 60 - 1) {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      pan = mix(pan, targetPan, 1 - Math.exp(-dt * 4));
      if (replay) {
        replay.time += dt;
        if (replay.time >= 0.32) {
          angle = orbit(0);
          elapsed = 0;
          replay = null;
          canvas.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 410,
            easing: "ease-out",
          });
        }
      } else if (elapsed < duration) {
        elapsed = Math.min(
          duration,
          elapsed + dt * (fastForward && elapsed < exitTime ? 2.15 : 1),
        );
        angle = orbit(elapsed);
      } else angle -= dt * turnSpeed;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    labelPlay();
    play.classList.toggle("paused", !running);
    if (running && visible && !document.hidden && start === null) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  function skip() {
    replay = null;
    fastForward = false;
    if (reduce.matches && elapsed < duration) angle = home;
    elapsed = duration;
  }
  work.onclick = () => {
    if (replay) return;
    if (reduce.matches) {
      angle = orbit(0);
      elapsed = 0;
      running = false;
    } else {
      replay = { time: 0 };
      running = true;
    }
    fastForward = false;
    draw();
    update();
  };
  finish.onclick = () => {
    if (reduce.matches || elapsed >= duration) skip();
    else {
      replay = null;
      fastForward = true;
      running = true;
    }
    draw();
    update();
  };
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
      delete el.dataset.phase;
      if (!running) {
        skip();
        draw();
      }
      update();
    },
    { signal },
  );
  play.onclick = () => {
    if (reduce.matches) skip();
    running = !running;
    update();
  };
  function rotate(delta) {
    if (elapsed < exitTime && !reduce.matches) return;
    running = false;
    skip();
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
    if (elapsed < exitTime && !reduce.matches) return;
    start = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    update();
  };
  canvas.onpointermove = (e) => {
    if (start !== null) {
      if (Math.abs(e.clientX - start) < 1) return;
      skip();
      angle += (e.clientX - start) * 0.009;
      start = e.clientX;
      draw();
    } else if (e.pointerType === "mouse" && !reduce.matches)
      targetPan = (e.offsetX / width) * 2 - 1;
  };
  canvas.onpointerleave = () => {
    targetPan = 0;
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
    el.classList.add("fallback");
  };
  resize();
  el.classList.add("loaded");
  update();
}
