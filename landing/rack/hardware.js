/* Procedural models for the rack and everything in it. No external assets:
   faceplates are drawn to canvas, metal and plastic come from materials.
   Units are metres; faceplate drawing is in millimetres. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const U = 0.04445;
export const BASE = 0.09;
export const uY = (u) => BASE + (u - 1) * U;
const PANEL_W = 482.6;
const PX = 3.4;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

/* Small deterministic random so the hall looks the same on every visit. */
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const LED = {
  green: [0.25, 3.2, 0.9], amber: [3.4, 1.5, 0.12], blue: [0.35, 1.3, 4.6],
  white: [2.2, 2.4, 2.6], red: [3.6, 0.2, 0.15], off: [0.012, 0.014, 0.016]
};
export const ledColor = (n) => LED[n];

const metal = (color, roughness = 0.5, metalness = 0.55) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const MAT = {
  frame: metal(0x1d2228, 0.48, 0.5),
  chassis: metal(0x2a2f35, 0.5, 0.7),
  zinc: metal(0x9aa3aa, 0.36, 0.9),
  dark: metal(0x0d1013, 0.75, 0.2),
  plastic: metal(0x15181c, 0.6, 0.05),
  key: metal(0x1b1e23, 0.66, 0.02),
  screw: metal(0xb9c0c6, 0.3, 1)
};

/* ---------------------------------------------------------------- faceplates */
class Face {
  constructor(w, h, base) {
    this.w = w; this.h = h;
    [this.c, this.b] = [0, 1].map(() => {
      const cv = document.createElement("canvas");
      cv.width = Math.round(w * PX); cv.height = Math.round(h * PX);
      const g = cv.getContext("2d");
      g.scale(PX, PX);
      return g;
    });
    this.c.fillStyle = base; this.c.fillRect(0, 0, w, h);
    this.b.fillStyle = "#808080"; this.b.fillRect(0, 0, w, h);
    const r = rng(w * 7 + h * 13);
    for (let i = 0; i < w * h * 0.05; i++) {           // powder-coat speckle
      this.c.fillStyle = r() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.09)";
      this.c.fillRect(r() * w, r() * h, 0.5, 0.5);
    }
  }
  rect(x, y, w, h, col, depth = 128, r = 0.6) {
    for (const [g, f] of [[this.c, col], [this.b, `rgb(${depth},${depth},${depth})`]]) {
      if (!f) continue;
      g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    }
  }
  vent(x, y, w, h, p = 4.2, col = "#040506") {          // honeycomb perforation
    const r = p * 0.4;
    for (let j = 0, yy = y + r; yy <= y + h - r + 0.01; yy += p * 0.866, j++)
      for (let xx = x + r + (j % 2 ? p / 2 : 0); xx <= x + w - r; xx += p)
        for (const [g, f] of [[this.c, col], [this.b, "#101010"]]) {
          g.fillStyle = f; g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k + 0.5) * Math.PI / 3;
            g.lineTo(xx + Math.cos(a) * r, yy + Math.sin(a) * r);
          }
          g.fill();
        }
  }
  rj45(x, y, s = 1) {
    this.rect(x, y, 13 * s, 11 * s, "#3d444b", 150, 0.8);
    this.rect(x + 1 * s, y + 1 * s, 11 * s, 8.4 * s, "#050607", 10, 0.5);
    this.rect(x + 4 * s, y + 8.6 * s, 5 * s, 1.6 * s, "#050607", 10, 0.2);
    this.c.fillStyle = "#a88a3c";
    for (let i = 0; i < 8; i++) this.c.fillRect(x + (2.4 + i * 1.08) * s, y + 1.2 * s, 0.45 * s, 2.2 * s);
  }
  sfp(x, y) {
    this.rect(x, y, 14.5, 10, "#767f86", 160, 0.6);
    this.rect(x + 1, y + 1, 12.5, 8, "#07090a", 8, 0.3);
  }
  text(s, x, y, size, col, align = "left", weight = 600) {
    this.c.fillStyle = col; this.c.font = `${weight} ${size}px ${FONT}`;
    this.c.textAlign = align; this.c.textBaseline = "alphabetic"; this.c.fillText(s, x, y);
  }
  tape(s, x, y, h = 9) {                                // label-maker tape
    this.c.font = `600 ${h * 0.86}px ${FONT}`;
    const w = this.c.measureText(s).width + h * 0.9;
    this.rect(x, y, w, h, "#eceee6", 150, 0.7);
    this.text(s, x + w / 2, y + h * 0.8, h * 0.86, "#111417", "center");
    return w;
  }
  ears() {
    for (const x of [0, this.w - 17]) {
      this.rect(x, 0, 17, this.h, "rgba(255,255,255,.03)", 122, 0);
      this.rect(x ? x - 0.4 : 16.6, 0, 0.8, this.h, "#0a0c0e", 60, 0);
      const n = Math.max(1, Math.round(this.h / 44.45));
      for (const cy of n === 1 ? [this.h / 2] : [22.2, this.h - 22.2]) {
        this.rect(x + 4.5, cy - 4, 8, 8, "#0b0d0f", 70, 4);
        this.rect(x + 5.4, cy - 3.1, 6.2, 6.2, "#aab1b7", 200, 3.1);
        this.rect(x + 6.6, cy - 0.5, 3.8, 1, "#30363b", 60, 0);
        this.rect(x + 8, cy - 1.9, 1, 3.8, "#30363b", 60, 0);
      }
    }
  }
  material(opts = {}) {
    const tex = (g, srgb) => {
      const t = new THREE.CanvasTexture(g.canvas);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    return new THREE.MeshStandardMaterial({
      map: tex(this.c, true), bumpMap: tex(this.b), bumpScale: 1.6,
      roughness: 0.5, metalness: 0.35, ...opts
    });
  }
}

/* Drive carrier front, shared by every server. */
let caddyMats;
function caddyMaterials() {
  if (caddyMats) return caddyMats;
  const make = (w, h, vertical) => {
    const f = new Face(w, h, "#2b3036");
    if (vertical) {
      f.rect(1, 1, w - 2, h - 2, "#23282d", 118, 1);
      f.vent(1.6, 12, w - 3.2, h - 24, 3.1);
      f.rect(w * 0.24, h - 8.6, w * 0.52, 4.6, "#23694c", 175, 1);
      f.rect(w * 0.22, 3, w * 0.56, 5, "#454c53", 170, 0.8);
    } else {
      f.rect(1, 1, w - 2, h - 2, "#23282d", 118, 1);
      f.vent(20, 2.6, w - 30, h - 5.2, 3.6);
      f.rect(5, h * 0.26, 7, h * 0.48, "#23694c", 175, 1);
      f.rect(w - 7, h * 0.24, 3.6, h * 0.52, "#454c53", 170, 0.8);
    }
    return f.material({ bumpScale: 1.2 });
  };
  caddyMats = { v: make(15, 70, true), h: make(98, 22, false) };
  return caddyMats;
}

/* ---------------------------------------------------------------------- LEDs */
export class Leds {
  constructor() { this.sets = []; this.acc = 0; }
  /* list: { x, y, z, c, mode, s } with metre positions relative to parent */
  add(parent, list, seed = 1) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.003, 0.0024, 0.0012),
      new THREE.MeshBasicMaterial({ toneMapped: false }), list.length);
    const m = new THREE.Matrix4(), r = rng(seed);
    list.forEach((l, i) => {
      const s = l.s || 1;
      m.makeScale(s, s, 1).setPosition(l.x, l.y, l.z || 0);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, new THREE.Color().fromArray(LED[l.c]));
      l.ph = r() * 9; l.rate = 0.6 + r() * 3.4; l.on = null;
    });
    mesh.frustumCulled = false;
    parent.add(mesh);
    const set = { mesh, list };
    this.sets.push(set);
    return set;
  }
  update(t, dt, still) {
    this.acc += dt;
    if (this.acc < 0.07) return;
    this.acc = 0;
    const col = new THREE.Color();
    for (const { mesh, list } of this.sets) {
      let dirty = false;
      list.forEach((l, i) => {
        let on = true;
        if (l.mode === "act" && !still) {               // bursts, like real disk and link activity
          const burst = Math.sin(t * l.rate * 0.35 + l.ph) > -0.25;
          on = !(burst && Math.sin(t * l.rate * 23 + l.ph * 7) > 0.1);
        } else if (l.mode === "uid") on = !!l.lit;
        if (on !== l.on || l.dirty) {
          l.on = on; l.dirty = false; dirty = true;
          mesh.setColorAt(i, col.fromArray(on ? LED[l.c] : LED.off));
        }
      });
      if (dirty) mesh.instanceColor.needsUpdate = true;
    }
  }
}

/* ----------------------------------------------------------------- equipment */
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  return m;
};
const rbox = (w, h, d, r, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  return m;
};

/* Origin: bottom centre of the front panel. */
function unit(face, hU, leds, ledList, seed, { depth = 0.72, protrude = 0 } = {}) {
  const g = new THREE.Group(), h = hU * U - 0.0008, front = 0.003 + protrude;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W / 1000, h, 0.003 + protrude),
    [MAT.chassis, MAT.chassis, MAT.chassis, MAT.chassis, face.material(), MAT.chassis]);
  plate.position.set(0, h / 2, front / 2);
  plate.castShadow = plate.receiveShadow = true;
  g.add(plate);
  if (depth) g.add(box(0.436, h - 0.002, depth, MAT.chassis, 0, h / 2, -depth / 2));
  const set = leds.add(g, ledList.map((l) => ({
    ...l, x: (l.x - PANEL_W / 2) / 1000, y: h - l.y / 1000, z: front + 0.0004 + (l.z || 0)
  })), seed);
  g.userData = { h, leds: set, front };
  return g;
}

function caddies(g, spec, rows, cols, x0, y0, dx, dy) {
  const { front, h } = g.userData;
  const v = spec === "v", w = v ? 0.0146 : 0.0965, ch = v ? 0.069 : 0.0212;
  const mats = caddyMaterials();
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(w, ch, 0.006),
    [MAT.dark, MAT.dark, MAT.dark, MAT.dark, mats[spec], MAT.dark], rows * cols);
  const m = new THREE.Matrix4();
  for (let r = 0, i = 0; r < rows; r++)
    for (let c = 0; c < cols; c++, i++)
      inst.setMatrixAt(i, m.makeTranslation(
        (x0 + c * dx - PANEL_W / 2) / 1000 + w / 2, h - (y0 + r * dy) / 1000 - ch / 2, front + 0.002));
  inst.castShadow = inst.receiveShadow = true;
  g.add(inst);
}

function handles(g) {
  const { h, front } = g.userData;
  for (const s of [-1, 1]) {
    const hh = Math.min(h * 0.72, 0.07);
    g.add(rbox(0.007, hh, 0.022, 0.003, MAT.zinc, s * 0.2335, h / 2, front + 0.011));
  }
}

const uidLed = (x, y) => ({ x, y, c: "blue", mode: "uid", s: 1.8 });

const build = {
  server1(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#23282e"); f.ears();
    f.rect(20, 3, 330, 38.4, "#0b0d0f", 60, 1);
    f.vent(356, 5, 62, 34, 4);
    f.rect(424, 5, 34, 34, "#1a1e22", 112, 1.5);
    f.rect(429, 9, 9, 9, "#5b646c", 170, 4.5);
    f.text("UID", 446, 34, 5, "#8b949c", "center");
    f.tape(o.host, 362, 31);
    const L = [{ x: 433.5, y: 26, c: "green" }, uidLed(446, 13)];
    for (let r = 0; r < 1; r++) for (let c = 0; c < 3; c++)
      for (const [k, yy] of [[0, 13], [1, 33]]) L.push({ x: 26 + c * 110 + 91.5, y: yy, c: k ? "green" : "green", mode: k ? "act" : "", z: 0.0055 });
    const g = unit(f, 1, leds, L, o.seed);
    // three wide bays, two high reads as a dense 1U
    caddies(g, "h", 1, 3, 23, 11.5, 110, 0); handles(g);
    return g;
  },
  server2(leds, o) {
    const f = new Face(PANEL_W, 2 * U * 1000, "#23282e"); f.ears();
    f.rect(20, 4, 392, 80.9, "#0b0d0f", 60, 1);
    f.rect(418, 4, 42, 80.9, "#1a1e22", 112, 1.5);
    f.rect(425, 11, 10, 10, "#5b646c", 170, 5);
    f.vent(421, 40, 36, 24, 4);
    f.tape(o.host, 420, 69);
    const L = [{ x: 430, y: 29, c: "green" }, uidLed(447, 16)];
    for (let c = 0; c < 24; c++) L.push({ x: 23.6 + c * 16.1 + 7.3, y: 76.5, c: c % 9 === 5 ? "amber" : "green", mode: "act", z: 0.0055, s: 0.8 });
    const g = unit(f, 2, leds, L, o.seed);
    caddies(g, "v", 1, 24, 23.6, 9, 16.1, 0); handles(g);
    return g;
  },
  server4(leds, o) {
    const f = new Face(PANEL_W, 4 * U * 1000, "#23282e"); f.ears();
    f.rect(20, 4, 414, 146, "#0b0d0f", 60, 1);
    f.vent(22, 153, 330, 21, 4.2);
    if (o.host) f.tape(o.host, 366, 156, 14);
    f.rect(440, 8, 20, 60, "#1a1e22", 112, 1.5);
    f.rect(445, 14, 10, 10, "#5b646c", 170, 5);
    const L = [{ x: 450, y: 34, c: "green" }, uidLed(450, 46)];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++)
      L.push({ x: 24 + c * 103 + 92.5, y: 9 + r * 23.4 + 5, c: "green", z: 0.0055, s: 0.8 },
             { x: 24 + c * 103 + 92.5, y: 9 + r * 23.4 + 16, c: (r * 4 + c) % 11 === 6 ? "amber" : "blue", mode: "act", z: 0.0055, s: 0.8 });
    const g = unit(f, 4, leds, L, o.seed);
    caddies(g, "h", 6, 4, 24, 9, 103, 23.4); handles(g);
    return g;
  },
  firewall(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#cfd3d2"); f.ears();
    f.rect(17, 0, 8, 44.4, "#b3261e", 135, 0);
    f.tape(o.host, 34, 6);
    f.text("POWER   STATUS   HA", 34, 36, 5.4, "#4a5157");
    const L = [{ x: 40, y: 27, c: "green" }, { x: 59, y: 27, c: "green", mode: "act" }, uidLed(76, 27)];
    f.rect(112, 4, 250, 36.4, "#2a2f34", 100, 1.5);
    for (let c = 0; c < 16; c++) for (let r = 0; r < 2; r++) {
      f.rj45(117 + c * 15.2, 7 + r * 16.4, 1.02);
      L.push({ x: 119 + c * 15.2, y: 6.2 + r * 32.4, c: c % 5 === 3 ? "amber" : "green", mode: c % 3 ? "act" : "", s: 0.55 });
    }
    for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) f.sfp(374 + c * 17.5, 9 + r * 14);
    const g = unit(f, 1, leds, L, o.seed);
    return g;
  },
  console(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#30363c"); f.ears();
    f.tape(o.host, 26, 6);
    f.text("SERIAL CONSOLE", 26, 36, 6, "#9aa3aa");
    const L = [{ x: 88, y: 12, c: "amber" }, uidLed(97, 12)];
    f.rect(112, 4, 252, 36.4, "#1b1f23", 100, 1.5);
    for (let c = 0; c < 16; c++) for (let r = 0; r < 2; r++) {
      f.rj45(118 + c * 15.2, 7 + r * 16.4, 1.02);
      if ((c * 3 + r) % 4 < 2) L.push({ x: 120 + c * 15.2, y: 6.2 + r * 32.4, c: "amber", mode: "act", s: 0.55 });
    }
    f.vent(376, 8, 82, 29, 4.2);
    return unit(f, 1, leds, L, o.seed);
  },
  switch(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#2b3a42"); f.ears();
    const L = [{ x: 26, y: 12, c: "green" }, { x: 26, y: 20, c: "green", mode: "act" }];
    f.text("SW01", 22, 35, 8, "#c8d0d6");
    for (let c = 0; c < 24; c++) for (let r = 0; r < 2; r++) {
      f.rj45(44 + c * 14.3 + Math.floor(c / 6) * 4, 7 + r * 16.4, 0.98);
      L.push({ x: 46 + c * 14.3 + Math.floor(c / 6) * 4, y: 5.6 + r * 33.6, c: "green", mode: (c + r) % 4 ? "act" : "", s: 0.55 });
    }
    for (let c = 0; c < 2; c++) for (let r = 0; r < 2; r++) f.sfp(420 + c * 17, 9 + r * 14);
    return unit(f, 1, leds, L, o.seed);
  },
  patch(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#14171a"); f.ears();
    for (let c = 0; c < 24; c++) {
      const x = 32 + c * 17.2 + Math.floor(c / 6) * 3;
      f.rj45(x, 17, 1.05);
      f.text(String(c + 1), x + 7, 12, 6, "#d7dbde", "center");
    }
    return unit(f, 1, leds, [], o.seed, { depth: 0.1 });
  },
  brush(leds, o) {
    const f = new Face(PANEL_W, U * 1000, "#1c2025"); f.ears();
    f.rect(40, 12, 402, 20, "#050607", 20, 2);
    const r = rng(5);
    for (let i = 0; i < 900; i++) { f.c.fillStyle = `rgba(${90 + r() * 40},${95 + r() * 40},100,.35)`; f.c.fillRect(41 + r() * 400, 13 + (i % 2) * 9, 0.35, 9); }
    return unit(f, 1, leds, [], o.seed, { depth: 0 });
  },
  blank(leds, o) {
    const f = new Face(PANEL_W, o.h * U * 1000, "#20252a"); f.ears();
    return unit(f, o.h, leds, [], o.seed, { depth: 0 });
  },
  vented(leds, o) {
    const f = new Face(PANEL_W, o.h * U * 1000, "#1f2429"); f.ears();
    f.vent(34, 7, 414, o.h * U * 1000 - 14, 5.4);
    return unit(f, o.h, leds, [], o.seed, { depth: 0 });
  },
  ups(leds, o) {
    const H = 3 * U * 1000, f = new Face(PANEL_W, H, "#191d21"); f.ears();
    f.vent(26, 12, 150, H - 24, 6); f.vent(306, 12, 150, H - 24, 6);
    f.rect(188, 22, 106, 62, "#0a0c0e", 95, 3);
    f.rect(195, 28, 92, 40, "#0b2419", 80, 1);
    f.text("ON LINE", 241, 46, 13, "#49ffb2", "center"); f.text("BATTERY FULL", 241, 61, 9, "#2fb980", "center");
    f.text("UPS", 241, 108, 12, "#8b949c", "center");
    const L = [{ x: 206, y: 77, c: "green" }, { x: 216, y: 77, c: "off" }, { x: 226, y: 77, c: "off" }];
    return unit(f, 3, leds, L, o.seed);
  }
};

/* Top to bottom. `id` marks the machines wired to the console. */
export const LAYOUT = [
  { u: 42, h: 1, t: "patch" }, { u: 41, h: 1, t: "switch" }, { u: 40, h: 1, t: "brush" },
  { u: 39, h: 1, t: "server1", id: "mgmt01" },
  { u: 37, h: 2, t: "server2", id: "dc01" },
  { u: 35, h: 2, t: "server2", id: "sync01" },
  { u: 34, h: 1, t: "server1", id: "ca01" },
  { u: 33, h: 1, t: "firewall", id: "fw01" },
  { u: 32, h: 1, t: "vented" },
  { u: 28, h: 4, t: "server4", id: "eve01" },
  { u: 26, h: 2, t: "vented" }, { u: 22, h: 4, t: "server4" }, { u: 20, h: 2, t: "blank" },
  /* U19 is the console drawer */
  { u: 17, h: 2, t: "vented" },
  { u: 15, h: 2, t: "server2", id: "5gc01" },
  { u: 14, h: 1, t: "blank" },
  { u: 13, h: 1, t: "server1", id: "web01" },
  { u: 12, h: 1, t: "server1", id: "docs01" },
  { u: 11, h: 1, t: "console", id: "oob01" },
  { u: 7, h: 4, t: "vented" }, { u: 4, h: 3, t: "ups" }, { u: 1, h: 3, t: "ups" }
];

export function buildEquipment(parent, leds) {
  const servers = {};
  LAYOUT.forEach((o, i) => {
    const g = build[o.t](leds, { ...o, host: o.id?.toUpperCase(), seed: i * 31 + 7 });
    g.position.set(0, uY(o.u), 0);
    parent.add(g);
    if (o.id) {
      const h = o.h * U;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0, h / 2, 0.01); hit.userData.id = o.id;
      g.add(hit);
      servers[o.id] = { group: g, hit, y: uY(o.u) + h / 2, uid: g.userData.leds.list.find((l) => l.mode === "uid"), out: 0, goal: 0 };
    }
  });
  return servers;
}

/* --------------------------------------------------------------- patch leads */
export function buildCables(parent) {
  const r = rng(42), groups = {};
  const jack = { green: 0x0c9a62, grey: 0x7e858b, white: 0xd9dedb };
  const add = (color, pts, rad = 0.0026) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 22, rad, 6);
    (groups[color] ||= []).push(geo);
  };
  const plug = (color, x, y) => { const g = new THREE.BoxGeometry(0.0105, 0.0085, 0.018); g.translate(x, y, 0.012); (groups[color] ||= []).push(g.toNonIndexed()); };
  const yP = uY(42) + U - 0.0225, ySw = uY(41) + U;
  for (let c = 0; c < 24; c++) {
    if (c === 7 || c === 16 || c === 21) continue;
    const color = c % 7 === 2 ? "white" : c % 3 === 1 ? "grey" : "green";
    const x = (32 + c * 17.2 + Math.floor(c / 6) * 3 + 6.8 - PANEL_W / 2) / 1000;
    const row = c % 2, x2 = (44 + c * 14.3 + Math.floor(c / 6) * 4 + 6.4 - PANEL_W / 2) / 1000;
    const y2 = ySw - (7 + row * 16.4 + 5) / 1000, bow = 0.045 + r() * 0.016;
    add(color, [[x, yP, 0.012], [x, yP - 0.001, 0.03], [(x + x2) / 2 + (r() - 0.5) * 0.006, (yP + y2) / 2 - 0.004, bow], [x2, y2, 0.03], [x2, y2, 0.012]]);
    plug(color, x, yP); plug(color, x2, y2);
  }
  // firewall and console server leads, dressed into the side managers
  const side = (x, y, dir, color, i) => {
    const sx = dir * (0.262 + (i % 3) * 0.005), top = uY(40) + 0.02;
    add(color, [[x, y, 0.012], [x, y - 0.002, 0.03], [x + dir * 0.03, y - 0.012, 0.042 + i * 0.002],
      [dir * 0.235, y - 0.006 + i * 0.001, 0.036], [sx, y + 0.03, 0.02], [sx, (y + top) / 2, 0.014], [sx, top, 0.014]]);
    plug(color, x, y);
  };
  const port = (c, row) => [(117 + c * 15.2 + 6.6 - PANEL_W / 2) / 1000, -(7 + row * 16.4 + 5) / 1000];
  [[12, 1], [13, 1], [14, 1], [15, 1]].forEach(([c, row], i) => { const [x, y] = port(c, row); side(x, uY(33) + U + y, 1, i % 2 ? "white" : "green", i); });
  [[0, 1], [1, 1], [2, 1]].forEach(([c, row], i) => { const [x, y] = port(c, row); side(x, uY(33) + U + y, -1, "grey", i); });
  [[0, 1], [1, 1], [2, 1], [4, 1]].forEach(([c, row], i) => { const [x, y] = port(c, row); side(x, uY(11) + U + y, -1, i % 2 ? "grey" : "green", i); });
  // vertical bundles
  for (let i = 0; i < 7; i++) {
    const x = -0.258 - (i % 4) * 0.0055, z = 0.004 - Math.floor(i / 4) * 0.006;
    add(i % 3 ? "green" : "grey", [[x, uY(1), z], [x + 0.002, uY(12), z], [x - 0.001, uY(24), z], [x + 0.001, uY(33), z], [x, uY(42) + 0.03, z]], 0.0027);
  }
  for (const [color, list] of Object.entries(groups)) {
    const mesh = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), metal(jack[color], 0.55, 0));
    mesh.castShadow = true;
    parent.add(mesh);
  }
}

/* --------------------------------------------------------------------- frame */
const perforated = (() => {
  let tex;
  return (w, h) => {
    if (!tex) {
      const cv = document.createElement("canvas"); cv.width = 64; cv.height = 110;
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 110); g.fillStyle = "#000";
      for (const [x, y] of [[32, 27.5], [0, 82.5], [64, 82.5]]) {
        g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + 28 * Math.cos((k + 0.5) * Math.PI / 3), y + 28 * Math.sin((k + 0.5) * Math.PI / 3)); g.fill();
      }
      tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 16;
    }
    const t = tex.clone(); t.repeat.set(w / 0.0066, h / 0.01134); t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.45, metalness: 0.6, alphaMap: t, transparent: true, side: THREE.DoubleSide });
  };
})();

const RW = 0.6, RH = 2.05, RD = 1.05;

export function buildFrame() {
  const g = new THREE.Group();
  g.add(box(0.012, RH, RD, MAT.frame, -RW / 2 + 0.006, RH / 2, -RD / 2 + 0.04));
  g.add(box(0.012, RH, RD, MAT.frame, RW / 2 - 0.006, RH / 2, -RD / 2 + 0.04));
  g.add(box(RW, 0.05, RD, MAT.frame, 0, RH - 0.025, -RD / 2 + 0.04));
  g.add(box(RW, BASE - 0.012, RD, MAT.frame, 0, (BASE - 0.012) / 2, -RD / 2 + 0.04));
  g.add(box(RW - 0.02, RH - 0.1, 0.01, MAT.dark, 0, RH / 2, -RD + 0.06));
  for (const s of [-1, 1]) {
    g.add(box(0.03, 42 * U, 0.02, MAT.zinc, s * 0.2285, BASE + 21 * U, -0.0115));        // mounting rail
    g.add(box(0.036, 42 * U, 0.004, MAT.dark, s * 0.27, BASE + 21 * U, -0.03));           // cable manager back
    // U numbers, printed beside the rail as on a real cabinet
    const cv = document.createElement("canvas"); cv.width = 32; cv.height = 3734;
    const c = cv.getContext("2d");
    c.fillStyle = "#15191d"; c.fillRect(0, 0, 32, 3734);
    c.fillStyle = "#c4cbd1"; c.textAlign = "center"; c.font = `600 21px ${FONT}`;
    for (let u = 1; u <= 42; u++) { const y = 3734 - (u - 0.5) * 88.9; c.fillText(u, 16, y + 7); c.fillRect(2, y + 43, 28, 1.5); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.011, 42 * U), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
    strip.position.set(s * 0.2475, BASE + 21 * U, 0.0005); g.add(strip);
  }
  return g;
}

function doorFrameGeometry(w, h) {
  const b = 0.034, d = 0.022, parts = [
    [b, h, b / 2, 0], [b, h, w - b / 2, 0], [w, b, w / 2, h / 2 - b / 2], [w, b, w / 2, -h / 2 + b / 2]
  ].map(([gw, gh, x, y]) => new RoundedBoxGeometry(gw, gh, d, 2, 0.004).translate(x, y, 0));
  return mergeGeometries(parts);
}

export function buildDoor(leds) {
  const w = RW - 0.004, h = RH - 0.075, g = new THREE.Group();
  g.position.set(-RW / 2 + 0.002, 0.03 + h / 2, 0.064);
  const fr = new THREE.Mesh(doorFrameGeometry(w, h), MAT.frame);
  fr.castShadow = fr.receiveShadow = true; g.add(fr);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), perforated(w - 0.06, h - 0.06));
  mesh.position.x = w / 2; mesh.renderOrder = 2; g.add(mesh);
  // label tape at eye level
  const f = new Face(130, 17, "#eceee6");
  f.text("MAHMUD'S RACK", 65, 13.4, 14.5, "#111417", "center");
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.017), f.material({ metalness: 0, roughness: 0.55 }));
  tag.position.set(w / 2, h / 2 - 0.017, 0.0118); g.add(tag);
  // swing handle and lock
  const lock = new THREE.Group(); lock.position.set(w - 0.017, 0.05, 0.011);
  lock.add(rbox(0.026, 0.19, 0.012, 0.004, MAT.plastic, 0, 0, 0.005));
  const lever = rbox(0.016, 0.125, 0.012, 0.005, MAT.zinc, 0, -0.055, 0.004);
  const pivot = new THREE.Group(); pivot.position.set(0, 0.03, 0.012); pivot.add(lever); lock.add(pivot);
  const set = leds.add(lock, [{ x: 0, y: 0.074, z: 0.0118, c: "red", s: 2.4 }], 3);
  g.add(lock);
  return { group: g, lever: pivot, lock: set.list[0] };
}

/* -------------------------------------------------- the rest of the row, dim */
export function buildNeighbours(leds, xs) {
  const g = new THREE.Group(), h = RH - 0.075, w = RW - 0.004;
  const inner = [11, 12].map((seed) => {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 1024;
    const c = cv.getContext("2d"), r = rng(seed);
    c.fillStyle = "#040506"; c.fillRect(0, 0, 256, 1024);
    for (let y = 8; y < 1010;) {
      const n = r() > 0.6 ? 2 : r() > 0.85 ? 4 : 1, hh = n * 23.6, v = 14 + r() * 26;
      c.fillStyle = `rgb(${v},${v + 3},${v + 7})`; c.fillRect(16, y, 224, hh - 2);
      if (r() > 0.4) { c.fillStyle = "rgba(0,0,0,.55)"; for (let x = 24; x < 200; x += 8) c.fillRect(x, y + 3, 6, hh - 8); }
      y += hh;
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.3 });
  });
  const sideGeo = mergeGeometries([
    new THREE.BoxGeometry(0.012, RH, RD).translate(-RW / 2 + 0.006, RH / 2, -RD / 2 + 0.04),
    new THREE.BoxGeometry(0.012, RH, RD).translate(RW / 2 - 0.006, RH / 2, -RD / 2 + 0.04),
    new THREE.BoxGeometry(RW, 0.05, RD).translate(0, RH - 0.025, -RD / 2 + 0.04),
    new THREE.BoxGeometry(RW, 0.078, RD).translate(0, 0.039, -RD / 2 + 0.04)
  ]);
  const dg = doorFrameGeometry(w, h), pg = new THREE.PlaneGeometry(w - 0.06, h - 0.06), pm = perforated(w - 0.06, h - 0.06);
  const lockGeo = new RoundedBoxGeometry(0.026, 0.19, 0.02, 2, 0.004);
  xs.forEach((x, i) => {
    const n = new THREE.Group(); n.position.x = x;
    n.add(new THREE.Mesh(sideGeo, MAT.frame));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, RH - 0.14), inner[i % 2]); face.position.set(0, RH / 2, 0); n.add(face);
    const d = new THREE.Mesh(dg, MAT.frame); d.position.set(-w / 2, 0.03 + h / 2, 0.064); d.castShadow = d.receiveShadow = true; n.add(d);
    const p = new THREE.Mesh(pg, pm); p.position.set(0, 0.03 + h / 2, 0.064); p.renderOrder = 2; n.add(p);
    const l = new THREE.Mesh(lockGeo, MAT.plastic); l.position.set(w / 2 - 0.017, 0.03 + h / 2 + 0.05, 0.08); n.add(l);
    const r = rng(i * 17 + 3), list = [{ x: w / 2 - 0.017, y: 0.03 + h / 2 + 0.124, z: 0.0905, c: "red", s: 2 }];
    for (let k = 0; k < 13; k++) {
      const y = 0.16 + Math.floor(r() * 40) * U, c = r() > 0.82 ? "amber" : r() > 0.72 ? "blue" : "green";
      const wide = r() > 0.55, n2 = wide ? 14 : 3;
      for (let j = 0; j < n2; j++) list.push({ x: (wide ? -0.2 : 0.16) + j * (wide ? 0.026 : 0.012), y, z: 0.003, c, mode: "act", s: 1.15 });
    }
    leds.add(n, list, i + 50);
    g.add(n);
  });
  return g;
}

/* Overhead: ladder tray, cable bundles and the fibre duct. */
export function buildOverhead(len) {
  const g = new THREE.Group(), y = 2.36, z = -0.28;
  const rail = [];
  for (const s of [-1, 1]) rail.push(new THREE.BoxGeometry(len, 0.05, 0.012).translate(0, y, z + s * 0.17));
  for (let x = -len / 2; x < len / 2; x += 0.3) rail.push(new THREE.BoxGeometry(0.025, 0.012, 0.34).translate(x, y - 0.018, z));
  for (let x = -len / 2; x < len / 2; x += 1.5) for (const s of [-1, 1]) rail.push(new THREE.BoxGeometry(0.012, 1.4, 0.012).translate(x, y + 0.7, z + s * 0.17));
  g.add(new THREE.Mesh(mergeGeometries(rail), MAT.zinc));
  const r = rng(9), runs = [];
  for (let i = 0; i < 16; i++) {
    const pts = []; for (let k = 0; k <= 10; k++) pts.push(new THREE.Vector3(-len / 2 + k * len / 10, y + 0.012 + (i % 3) * 0.016 + r() * 0.006, z - 0.13 + (i / 16) * 0.26 + (r() - 0.5) * 0.02));
    runs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.011, 6));
  }
  g.add(new THREE.Mesh(mergeGeometries(runs), metal(0x0b6b46, 0.6, 0)));
  const duct = metal(0x2c2c31, 0.5, 0.2);
  g.add(box(len, 0.1, 0.12, duct, 0, 2.31, 0.06));
  for (let x = -len / 2 + 0.75; x < len / 2; x += 1.2) g.add(box(0.05, 0.112, 0.132, duct, x, 2.31, 0.06));
  const drop = box(0.07, 0.24, 0.07, duct, 0.2, 2.16, 0.0); g.add(drop);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  return g;
}

/* ---------------------------------------------------------------- KVM drawer */
const ROWS = [
  [["Escape", "Esc"], 1, ["F1", "F1"], ["F2", "F2"], ["F3", "F3"], ["F4", "F4"], 0.5, ["F5", "F5"], ["F6", "F6"], ["F7", "F7"], ["F8", "F8"], 0.5, ["F9", "F9"], ["F10", "F10"], ["F11", "F11"], ["F12", "F12"], 0.25, ["PrintScreen", "PrtSc"], ["ScrollLock", "ScrLk"], ["Pause", "Pause"]],
  [["Backquote", "`"], ..."1234567890".split("").map((d) => ["Digit" + d, d]), ["Minus", "-"], ["Equal", "="], ["Backspace", "Backspace", 2], 0.25, ["Insert", "Ins"], ["Home", "Home"], ["PageUp", "PgUp"]],
  [["Tab", "Tab", 1.5], ..."QWERTYUIOP".split("").map((k) => ["Key" + k, k]), ["BracketLeft", "["], ["BracketRight", "]"], ["Backslash", "\\", 1.5], 0.25, ["Delete", "Del"], ["End", "End"], ["PageDown", "PgDn"]],
  [["CapsLock", "Caps", 1.75], ..."ASDFGHJKL".split("").map((k) => ["Key" + k, k]), ["Semicolon", ";"], ["Quote", "'"], ["Enter", "Enter", 2.25]],
  [["ShiftLeft", "Shift", 2.25], ..."ZXCVBNM".split("").map((k) => ["Key" + k, k]), ["Comma", ","], ["Period", "."], ["Slash", "/"], ["ShiftRight", "Shift", 2.75], 1.25, ["ArrowUp", "\u2191"]],
  [["ControlLeft", "Ctrl", 1.25], ["MetaLeft", "", 1.25], ["AltLeft", "Alt", 1.25], ["Space", "", 6.25], ["AltRight", "Alt", 1.25], ["MetaRight", "", 1.25], ["ContextMenu", "", 1.25], ["ControlRight", "Ctrl", 1.25], 0.25, ["ArrowLeft", "\u2190"], ["ArrowDown", "\u2193"], ["ArrowRight", "\u2192"]]
];

function buildKeyboard() {
  const g = new THREE.Group(), P = 0.0212, W = 18.25 * P, keys = [];
  ROWS.forEach((row, r) => {
    let x = 0; const z = r * P + (r ? P * 0.3 : 0);
    row.forEach((k) => { if (typeof k === "number") { x += k; return; } const w = k[2] || 1; keys.push({ code: k[0], label: k[1], x: (x + w / 2) * P - W / 2, z, w: w * P - 0.0026 }); x += w; });
  });
  const D = 6.3 * P, caps = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 0.007, P - 0.0026, 2, 0.0016), MAT.key, keys.length);
  const cv = document.createElement("canvas"); cv.width = 2048; cv.height = Math.round(2048 * D / W);
  const c = cv.getContext("2d"), S = 2048 / W;
  c.fillStyle = "#e4e8ec"; c.textAlign = "left"; c.textBaseline = "top";
  const pos = [], uv = [], idx = [], m = new THREE.Matrix4(), index = {};
  const place = (i, down) => { const k = keys[i]; caps.setMatrixAt(i, m.makeScale(k.w, 1, 1).setPosition(k.x, 0.0095 - down, k.z)); };
  keys.forEach((k, i) => {
    index[k.code] = i; place(i, 0);
    const d = P - 0.0026, px = (k.x - k.w / 2 + W / 2) * S, pz = (k.z + P / 2 - d / 2) * S;
    const big = k.label.length === 1;
    c.font = `600 ${big ? 50 : 34}px ${FONT}`; c.fillText(k.label, px + 17, pz + 12);
    const x0 = k.x - k.w / 2, x1 = k.x + k.w / 2, z0 = k.z - d / 2, z1 = k.z + d / 2, y = 0.0132;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    const u0 = px / 2048, u1 = (px + k.w * S) / 2048, v0 = 1 - pz / cv.height, v1 = 1 - (pz + d * S) / cv.height;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    const b = i * 4; idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const legends = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  caps.castShadow = caps.receiveShadow = true;
  g.add(caps, legends);
  g.add(box(W + 0.014, 0.004, D + 0.014, MAT.dark, 0, 0.003, D / 2 - P / 2));
  const travel = keys.map(() => 0), goal = keys.map(() => 0);
  return {
    group: g, caps, codeAt: (i) => keys[i]?.code,
    press(code) { const i = index[code]; if (i != null) goal[i] = 0.12; },
    update(dt) {
      let dirty = false;
      for (let i = 0; i < keys.length; i++) {
        if (goal[i] <= 0 && travel[i] < 1e-5) continue;
        goal[i] -= dt;
        travel[i] += ((goal[i] > 0 ? 0.0034 : 0) - travel[i]) * Math.min(1, dt * 40);
        place(i, travel[i]);
        for (let v = 0; v < 4; v++) geo.attributes.position.setY(i * 4 + v, 0.0132 - travel[i]);
        dirty = true;
      }
      if (dirty) { caps.instanceMatrix.needsUpdate = true; geo.attributes.position.needsUpdate = true; }
    }
  };
}

export const DRAWER = { depth: 0.52, hingeY: 0.03, lean: 0.27 };

export function buildDrawer(leds) {
  const g = new THREE.Group(); g.position.set(0, uY(19), 0);
  const slide = new THREE.Group(); g.add(slide);
  const f = new Face(PANEL_W, U * 1000, "#262b31"); f.ears();
  f.rect(150, 14, 182, 17, "#0d1012", 40, 4);
  f.tape("CONSOLE", 32, 17.5);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W / 1000, U - 0.001, 0.014),
    [MAT.frame, MAT.frame, MAT.frame, MAT.frame, f.material(), MAT.frame]);
  bezel.position.set(0, U / 2, 0.007); bezel.castShadow = bezel.receiveShadow = true;
  slide.add(bezel);
  leds.add(slide, [{ x: 0.178, y: U / 2, z: 0.0146, c: "green", s: 1.3 }, { x: 0.19, y: U / 2, z: 0.0146, c: "green", mode: "act", s: 1.3 }], 8);
  slide.add(box(0.436, 0.003, DRAWER.depth, MAT.chassis, 0, 0.006, -DRAWER.depth / 2));
  for (const s of [-1, 1]) slide.add(box(0.003, 0.028, DRAWER.depth, MAT.chassis, s * 0.2165, 0.018, -DRAWER.depth / 2));
  const deck = box(0.43, 0.006, DRAWER.depth - 0.03, MAT.plastic, 0, 0.011, -DRAWER.depth / 2 + 0.005); slide.add(deck);
  const kb = buildKeyboard(); kb.group.position.set(0, 0.011, -0.448); slide.add(kb.group);
  slide.add(rbox(0.104, 0.002, 0.062, 0.001, MAT.dark, 0, 0.0145, -0.225));
  for (const s of [-1, 1]) slide.add(rbox(0.05, 0.004, 0.02, 0.0015, MAT.key, s * 0.027, 0.0155, -0.176));
  // outer slides, fixed to the rack
  for (const s of [-1, 1]) { const r = box(0.005, 0.018, 0.86, MAT.zinc, s * 0.2215, 0.018, -0.43); slide.add(r); }

  const lid = new THREE.Group(); lid.position.set(0, DRAWER.hingeY, -DRAWER.depth + 0.02); slide.add(lid);
  const state = { group: g, slide, lid, keyboard: kb, screen: null, SW: 0, SH: 0 };
  let parts = [];
  state.setPhone = (phone) => {
    parts.forEach((p) => { lid.remove(p); p.geometry?.dispose(); });
    const SW = 0.405, SH = phone ? 0.324 : 0.288,      // 5:4 or 7:5, like the real thing
       LW = 0.434, LH = SH + 0.046;
    const screenMat = state.screen?.material || new THREE.MeshBasicMaterial({ color: 0x020304 });
    const shell = rbox(LW, LH, 0.016, 0.005, MAT.plastic, 0, LH / 2, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat); scr.position.set(0, 0.03 + SH / 2, 0.0083);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.36, 20).rotateZ(Math.PI / 2), MAT.zinc); hinge.castShadow = true;
    const bf = new Face(LW * 1000 - 20, 14, "#15181c");
    ["Menu", "\u2212", "+", "Auto"].forEach((s, i) => { bf.rect(250 + i * 32, 3, 22, 7, "#22272c", 150, 2); bf.text(s, 261 + i * 32, 8.6, 5, "#98a1a9", "center"); });
    const buttons = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.02, 0.014), bf.material({ roughness: 0.6, metalness: 0.05 })); buttons.position.set(0, 0.0165, 0.0084);
    const pwr = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.0022), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.4, 0.8), toneMapped: false })); pwr.position.set(LW / 2 - 0.026, 0.0165, 0.0088);
    parts = [shell, scr, hinge, buttons, pwr]; lid.add(...parts);
    // pull the drawer far enough that the leaning lid clears the servers behind it
    Object.assign(state, { screen: scr, SW, SH, LH, travel: DRAWER.depth - 0.02 + LH * Math.sin(DRAWER.lean) + 0.05 });
  };
  return state;
}
