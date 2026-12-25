/* The data hall: lighting, floor, camera work, and pinning the HTML console
   to the LCD so its text stays sharp, selectable and clickable. */
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Leds, buildCables, buildDoor, buildDrawer, buildEquipment, buildFrame, buildNeighbours, buildOverhead, DRAWER, uY } from "./hardware.js";

const FOV = 32, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const FOG = 0x0a0a0c;                                    // the landing page background
export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  settle: (t) => 1 + 1.9 * Math.pow(t - 1, 3) + 0.9 * Math.pow(t - 1, 2)
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createScene(canvas, lcdEl, { reduced, onServer, onHover, onKey, onScreenTap }) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.Fog(FOG, 4.2, 11);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);

  /* ---- reflections for the metal: a hall with ceiling strips, seen once ---- */
  {
    const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    env.background = new THREE.Color(0x0c0d0e);
    const strip = (w, h, d, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); };
    strip(12, 0.1, 0.35, 0, 4, 2.4, 0xe2efe9, 14);
    strip(12, 0.1, 0.2, 0, 4, 6, 0xe2efe9, 7);
    strip(0.2, 3, 1.2, 6, 1.5, 2.5, 0x5f8f80, 4);
    strip(0.2, 3, 1.2, -7, 1.5, 3, 0x1f7a55, 4);
    strip(14, 0.1, 10, 0, -1.2, 4, 0x1c1e20, 1);
    scene.environment = pm.fromScene(env, 0.03).texture;
    pm.dispose();
  }

  /* ---- lights ---- */
  scene.add(new THREE.HemisphereLight(0xa9bdb8, 0x121214, 0.55));
  const key = new THREE.SpotLight(0xe6f0ec, 62, 9, 0.52, 0.75, 1.7);
  key.position.set(1.5, 3.3, 3.1); key.target.position.set(0, 0.95, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004; key.shadow.radius = 5;
  key.shadow.camera.near = 1; key.shadow.camera.far = 7;
  scene.add(key, key.target);
  const rim = new THREE.SpotLight(0x00e68a, 22, 12, 0.6, 0.9, 1.6);
  rim.position.set(-4.4, 2.5, 2.6); rim.target.position.set(0.2, 1.1, 0); scene.add(rim, rim.target);
  // warm work light inside the cabinet, off until the door opens
  const work = [1.72, 0.72].map((y) => { const l = new THREE.PointLight(0xffdcae, 0, 2.6, 1.7); l.position.set(0.1, y, 0.42); scene.add(l); return l; });
  const lcdLight = new THREE.PointLight(0x88aaff, 0, 1.3, 1.6); scene.add(lcdLight);

  /* ---- hardware ---- */
  const leds = new Leds();
  const rack = new THREE.Group(); scene.add(rack);
  rack.add(buildFrame());
  const servers = buildEquipment(rack, leds);
  buildCables(rack);
  const door = buildDoor(leds); rack.add(door.group);
  const kvm = buildDrawer(leds); rack.add(kvm.group);
  const near = coarse ? [-1, 1, -2, 2] : [-1, 1, -2, 2, -3, 3, -4, -5, -6];
  scene.add(buildNeighbours(leds, near.map((n) => n * 0.603)));
  scene.add(buildOverhead(14));
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.006, 1.86, 0.004), stripMat); m.position.set(s * 0.2845, 1.02, 0.03); rack.add(m); }

  /* ---- raised floor, with a soft reflection ---- */
  const floor = new Reflector(new THREE.PlaneGeometry(16, 9), {
    textureWidth: coarse ? 512 : 1024, textureHeight: coarse ? 512 : 1024, clipBias: 0.002, multisample: 0,
    shader: {
      name: "RaisedFloor",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, warm: { value: 0 }, fogColor2: { value: new THREE.Color(FOG) } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix * vec4(position,1.); vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float warm; uniform vec3 fogColor2; varying vec4 vUv; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          vec2 p = vec2(vW.x + .3, vW.z - .07) / .6, c = floor(p), f = fract(p), fw = fwidth(p);
          vec2 e = min(f, 1. - f);
          float seam = 1. - smoothstep(.0025, .0025 + max(fw.x, fw.y) * 1.2, min(e.x, e.y));
          float speck = h(floor(vW.xz * 420.)) * .5 + h(floor(vW.xz * 150.)) * .5;
          vec3 base = vec3(.112,.115,.119) * (.86 + .1 * h(c) + .1 * speck);
          // perforated supply tiles directly in front of the row
          float vent = step(0., p.y) * step(p.y, 1.) * step(.5, h(c + 3.1) + step(abs(c.x), .1));
          vec2 g = fract(f * 34.) - .5; float gf = max(fw.x, fw.y) * 34.;
          float hole = mix(1. - smoothstep(.3 - gf, .3 + gf, length(g)), .28, smoothstep(.35, 1.1, gf));
          hole *= vent * step(.07, e.x) * step(.07, e.y);
          base *= 1. - .82 * hole;
          float pool = exp(-dot(vW.xz - vec2(.15,1.15), (vW.xz - vec2(.15,1.15)) * vec2(.42,.5)));
          float wm = exp(-dot(vW.xz - vec2(0.,.35), (vW.xz - vec2(0.,.35)) * vec2(2.6,1.7)));
          float ao = smoothstep(-.02, .3, vW.z);
          vec3 col = base * (vec3(.10,.125,.12) + vec3(.86,.93,.92) * pool * .95 + vec3(1.2,.86,.52) * wm * warm * .9) * mix(.3, 1., ao);
          vec2 uv = vUv.xy / vUv.w; float r = .0035 + .012 * clamp(length(cameraPosition - vW) / 6., 0., 1.);
          float a = h(gl_FragCoord.xy) * 6.283; vec3 refl = vec3(0.);
          for (int i = 0; i < 12; i++) { float t = float(i) + .5; float an = a + t * 2.4; refl += min(texture2D(tDiffuse, uv + vec2(cos(an) * .7, sin(an) * 1.6) * r * sqrt(t / 12.)).rgb, vec3(2.5)); }
          refl /= 12.;
          vec3 v = normalize(cameraPosition - vW); float fr = mix(.1, .62, pow(1. - v.y, 3.));
          col += refl * fr * (1. - .8 * hole) * (1. - .7 * seam);
          col *= 1. - .62 * seam;
          col = mix(col, fogColor2, smoothstep(4.2, 9.5, length(cameraPosition - vW)));
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 3.4); scene.add(floor);

  /* ---- post ---- */
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.4, 1.05); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 q = vUv - .5;
        c *= 1. - dot(q, q) * .85; c += (h(gl_FragCoord.xy + time) - .5) * .022; gl_FragColor = vec4(c, 1.); }`
  });
  composer.addPass(finish);

  /* ---- tweens ---- */
  const tweens = new Set(); let fast = reduced;
  const tween = (dur, fn, e = ease.inOut) => new Promise((done) => {
    const tw = { t: 0, dur, fn, e, done }; tweens.add(tw);
  });
  const runTweens = (dt) => {
    for (const tw of [...tweens]) {
      tw.t = fast ? tw.dur : Math.min(tw.dur, tw.t + dt);
      const k = tw.dur ? tw.t / tw.dur : 1;
      tw.fn(k >= 1 ? tw.e(1) : tw.e(k));
      if (k >= 1) { tweens.delete(tw); tw.done(); }
    }
  };
  const wait = (s) => tween(s, () => {});

  /* ---- camera ---- */
  let drawerK = 0;
  const cam = { pos: V(0, 1, 5), at: V(0, 1, 0), sway: 1 };
  let width = 1, height = 1, aspect = 1, poseNow = "hero", revealId = null;
  const hingeAt = () => V(0, uY(19) + DRAWER.hingeY, kvm.travel - DRAWER.depth + 0.02);
  const a = DRAWER.lean, up = V(0, Math.cos(a), -Math.sin(a)), nrm = V(0, Math.sin(a), Math.cos(a));
  const lcdCentre = () => hingeAt().addScaledVector(up, 0.03 + kvm.SH / 2).addScaledVector(nrm, 0.0083);
  const pose = {
    hero() {
      const d = Math.max(1.3 / TAN, 0.5 / (TAN * aspect)), th = aspect > 1 ? 0.42 : 0.3;
      return { pos: V(Math.sin(th) * d, 1.3, Math.cos(th) * d), at: V(0, 1.06, 0), sway: 1 };
    },
    mid: () => ({ pos: V(0.42, 1.5, 2.7), at: V(0, 1.08, 0), sway: 0.5 }),
    rack() {
      const d = Math.max(1.24 / TAN, 0.46 / (TAN * aspect));
      return { pos: V(0.55, 1.42, d), at: V(aspect > 1 ? -0.06 : 0, 1.12, 0.1), sway: 0.8 };
    },
    console() {
      const phone = aspect < 0.6;
      const d = Math.max(kvm.SH / (0.66 * 2 * TAN), kvm.SW / ((phone ? 0.96 : 0.88) * 2 * TAN * aspect));
      const at = lcdCentre().addScaledVector(up, (phone ? -0.035 : -0.012) * d);
      return { pos: at.clone().addScaledVector(nrm, d).addScaledVector(up, 0.12 * d), at, sway: 0 };
    },
    reveal() {
      const y = servers[revealId].y, c = lcdCentre(), lo = Math.min(y - 0.07, c.y - 0.12), hi = Math.max(y + 0.1, c.y + 0.12);
      const d = Math.max((hi - lo) / (2 * TAN * 0.86), 0.3 / (TAN * aspect), 1.15), my = (lo + hi) / 2;
      return { pos: V(0.34 * Math.min(1, aspect), my + 0.24, d + 0.15), at: V(0, my, 0.1), sway: 0 };
    }
  };
  const setPose = (p) => { cam.pos.copy(p.pos); cam.at.copy(p.at); cam.sway = p.sway; };
  let flight = 0;
  const flyTo = (name, dur, e = ease.inOut) => {
    poseNow = name;
    const p0 = cam.pos.clone(), t0 = cam.at.clone(), s0 = cam.sway, p = pose[name]();
    const mine = ++flight;                                  // a newer move takes over from an older one
    return tween(dur, (k) => { if (mine !== flight) return; cam.pos.lerpVectors(p0, p.pos, k); cam.at.lerpVectors(t0, p.at, k); cam.sway = s0 + (p.sway - s0) * k; }, e);
  };

  /* ---- pin the HTML to the LCD ---- */
  let lcdW = 800, lcdH = 560;
  const sizeLcd = () => {
    const p = pose.console(), d = p.pos.distanceTo(lcdCentre());
    lcdH = Math.round(kvm.SH / (2 * TAN * d) * height); lcdW = Math.round(lcdH * kvm.SW / kvm.SH);
    lcdEl.style.width = lcdW + "px"; lcdEl.style.height = lcdH + "px";
    lcdEl.style.setProperty("--w", lcdW);
  };
  const corner = V(0, 0, 0);
  const pin = () => {
    if (lcdEl.hidden) return;
    const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => {
      corner.set(sx * kvm.SW / 2, sy * kvm.SH / 2, 0); kvm.screen.localToWorld(corner).project(camera);
      return [(corner.x + 1) / 2 * width, (1 - corner.y) / 2 * height];
    });
    // projective map from the element's box to the four projected corners
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    const A = (x1 - x0 + g * x1) / lcdW, B = (x3 - x0 + h * x3) / lcdH, D = (y1 - y0 + g * y1) / lcdW, E = (y3 - y0 + h * y3) / lcdH;
    lcdEl.style.transform = `matrix3d(${A},${D},0,${g / lcdW},${B},${E},0,${h / lcdH},0,0,1,0,${x0},${y0},0,1)`;
  };

  /* ---- pointer ---- */
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null, interactive = false;
  const hits = Object.values(servers).map((s) => s.hit);
  const cast = (e) => {
    ndc.set(e.clientX / width * 2 - 1, 1 - e.clientY / height * 2);
    ray.setFromCamera(ndc, camera);
    const keyHit = ray.intersectObject(kvm.keyboard.caps)[0];
    if (keyHit) return { code: kvm.keyboard.codeAt(keyHit.instanceId) };
    if (ray.intersectObject(kvm.screen)[0]) return { screen: true };
    const s = ray.intersectObjects(hits)[0];
    return s ? { id: s.object.userData.id } : {};
  };
  const hover = (id) => {
    if (id === hovered) return;
    if (hovered) servers[hovered].goal = servers[hovered].held || 0;
    hovered = id;
    if (id) servers[id].goal = Math.max(0.022, servers[id].held || 0);
    onHover(id);
  };
  addEventListener("pointermove", (e) => {
    ptr.x = e.clientX / width * 2 - 1; ptr.y = e.clientY / height * 2 - 1;
    if (!interactive || e.target !== canvas) { hover(null); canvas.classList.remove("is-hot"); return; }
    const h = cast(e); hover(h.id || null);
    canvas.classList.toggle("is-hot", !!(h.id || h.code || h.screen));
  }, { passive: true });
  canvas.addEventListener("click", (e) => {
    if (!interactive) return;
    const h = cast(e);
    if (h.code) { kvm.keyboard.press(h.code); onKey(h.code); } else if (h.screen) onScreenTap(); else if (h.id) onServer(h.id);
  });

  const light = (id, on) => { const u = servers[id].uid; u.lit = on; u.dirty = true; };
  const hold = (id, out) => { const s = servers[id]; s.held = out; s.goal = out; light(id, out > 0); };

  /* ---- frame ---- */
  const applyResize = () => {
    width = innerWidth; height = innerHeight; aspect = width / height;
    const pr = Math.min(devicePixelRatio, coarse ? 1.6 : 2);
    renderer.setPixelRatio(pr); renderer.setSize(width, height, false);
    composer.setPixelRatio(pr); composer.setSize(width, height);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    kvm.setPhone(aspect < 0.6); kvm.slide.position.z = drawerK * kvm.travel; sizeLcd();
    if (![...tweens].length) setPose(pose[poseNow]());
  };
  addEventListener("resize", applyResize);

  const clock = new THREE.Clock(); let t = 0;
  const labelPos = V(0, 0, 0);
  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05); t += dt;
    runTweens(dt);
    ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 3); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 3);
    const sway = reduced ? 0 : cam.sway;
    camera.position.set(cam.pos.x + ptr.sx * 0.16 * sway + Math.sin(t * 0.23) * 0.02 * sway, cam.pos.y - ptr.sy * 0.07 * sway + Math.sin(t * 0.31) * 0.01 * sway, cam.pos.z);
    camera.lookAt(cam.at); camera.updateMatrixWorld();
    for (const id in servers) {
      const s = servers[id];
      s.out += (s.goal - s.out) * (reduced ? 1 : Math.min(1, dt * 7)); s.group.position.z = s.out;
      if (id === hovered) { labelPos.set(0.25, s.y, s.out + 0.02).project(camera); }
    }
    leds.update(t, dt, reduced); kvm.keyboard.update(dt);
    finish.uniforms.time.value = reduced ? 0 : (t * 60 | 0) % 97;
    composer.render(); pin();
    if (hovered) api.labelAt?.((labelPos.x + 1) / 2 * width, (1 - labelPos.y) / 2 * height);
  };

  /* ---- what the page can ask for ---- */
  const setDrawer = (k) => { drawerK = k; kvm.slide.position.z = k * kvm.travel; };
  const setLid = (k) => { kvm.lid.rotation.x = Math.PI / 2 - k * (Math.PI / 2 + DRAWER.lean); };
  const setDoor = (k) => { door.group.rotation.y = -k * 2.15; };
  const setWork = (k) => { work.forEach((l) => { l.intensity = k * 0.75; }); stripMat.color.setRGB(1.25 * k, 0.92 * k, 0.56 * k); floor.material.uniforms.warm.value = k; };
  setDrawer(0); setLid(0); setDoor(0); setWork(0);
  applyResize(); setPose(pose.hero());

  const api = {
    skip() { fast = true; },
    async open(cue) {
      cue("unlock"); door.lock.c = "green"; door.lock.dirty = true;
      await tween(0.34, (k) => { door.lever.rotation.z = k * 1.25; }, ease.out);
      cue("door"); flyTo("mid", 2.5);
      const swing = tween(1.9, setDoor, ease.inOut);
      await wait(0.75);
      tween(0.55, (k) => setWork(k > 0.12 && k < 0.24 ? 0.1 : k > 0.42 && k < 0.5 ? 0.35 : k), (x) => x);
      await wait(0.7);
      cue("slide");
      await tween(0.95, setDrawer, ease.inOut);
      flyTo("console", 1.7);
      cue("lid"); await Promise.all([tween(1, setLid, ease.settle), swing]);
      await wait(0.3); interactive = true;
    },
    async settle() { while ([...tweens].length) await new Promise((r) => setTimeout(r, 30)); fast = reduced; },
    lcd(color, strength = 0.35) { const c = new THREE.Color(color); kvm.screen.material.color.copy(c); lcdLight.color.copy(c).lerp(new THREE.Color(0xffffff), 0.25); lcdLight.position.copy(lcdCentre()).addScaledVector(nrm, 0.16); lcdLight.intensity = strength; },
    async reveal(id) {
      Object.keys(servers).forEach((k) => { if (servers[k].held) hold(k, 0); });
      revealId = id; hold(id, 0.09);
      if (reduced) return;
      await flyTo("reveal", 0.8); await wait(0.42);
    },
    release() { Object.keys(servers).forEach((k) => { if (servers[k].held) hold(k, 0); }); },
    toConsole: (d = 0.85) => flyTo("console", d),
    toRack: () => flyTo("rack", 1.3),
    press: (code) => kvm.keyboard.press(code),
    labelAt: null
  };
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(frame);
  return api;
}
