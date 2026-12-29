// The neighbourhood: everything past the wall and the view from the roof. A main road to the north with a median of
// palms and a junction run by real signals (the countdown beside the heads, a red and a green man at the crossings);
// our quiet one-way lane down past the gate; a side street at the bottom of it and a quiet one to the west. Limestone
// blocks of flats, three to seven floors, with their balconies, shutters, split units, and tanks and solar heaters on
// every roof; the corner supermarket across the lane, a pharmacy, a bakery, a falafel place; a mosque to the north
// through the empty plot; trees, lamps, parked cars, and the hills of Amman white with houses behind it all.
// Life: cars on the main road that keep their distance and stop at red, now and then one out of the side road, and a
// few people on the pavements who wait for the green man. Nothing here can be walked into: you only ever look at it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { A, texMat, flatMat } from './assets.js';
import { makeCar } from './cars.js';
import { Character } from './char.js';
import { Outfit } from './outfit.js';
import { sfx } from './audio.js';
import { patch as lightPatch } from './light.js';
import { leaves, crown, palmCrown, limb } from './plants.js';
import { buildMarket } from './market.js';

// ================================================================ the plan
// x runs east, z south. Our house is x 0..16, z 0..12 with the yard to x 22; the lane is east of the yard wall.
export const LANE_X = 23.92;                     // where things drive down our lane (= world.street.x)
const KW = 22.85, KE = 28.6;                     // the lane's kerbs: ours (the narrow pavement) and the far one
const MN = -31, MS = -19, MED0 = -25.6, MED1 = -24.4;   // the main road's kerbs and its median
const SN = 43, SSO = 49;                         // the side street at the bottom of the lane
const WSW = -24.5, WSE = -18.5;                  // the quiet street to the west
const RK = 5;                                    // kerb radius at the corners
const CX = KW - RK;                              // (17.85) the centre of both our corners: in from the main road, out at the bottom
export const Z_IN = MS + RK, Z_OUT = SN - RK;    // (-14, 38) the lane proper, between its two corners
const STOP_EB = 14.6, STOP_WB = 37.0, STOP_SB = -39.4;
const EB_Z = -22.9, WB_Z = [-26.9, -29.55];      // the main road's lanes (the kerb lane eastbound is for whatever turns into ours)
const SIDE_X = 24.3;                             // southbound in the road north of the junction
const ROAD_Y = -0.07;

// The one way in for anything coming to our gate: along the main road from the west (stopping at its light), right
// into the lane, down past the gate, right again at the bottom and away behind the houses. s is metres along it, and in
// the lane s is simply z. X: how far out from the kerb the thing drives (a scooter hugs it, a truck does not).
export function lanePos(s, X, o = {}) {
  const R = X - CX, q = R * Math.PI / 2;
  if (s < Z_IN) {
    const back = Z_IN - s;
    if (back < q) { const f = back / R; o.x = CX + R * Math.cos(f); o.z = Z_IN - R * Math.sin(f); o.h = f; } else { o.x = CX - (back - q); o.z = Z_IN - R; o.h = Math.PI / 2; }
  } else if (s > Z_OUT) {
    const on = s - Z_OUT;
    if (on < q) { const f = on / R; o.x = CX + R * Math.cos(f); o.z = Z_OUT + R * Math.sin(f); o.h = -f; } else { o.x = CX - (on - q); o.z = Z_OUT + R; o.h = -Math.PI / 2; }
  } else { o.x = X; o.z = s; o.h = 0; }
  return o;
}
export const laneStart = (X) => Z_IN - (X - CX) * Math.PI / 2 - (CX + 42);     // (x -42 on the main road: behind the houses)
export const laneEnd = (X) => Z_OUT + (X - CX) * Math.PI / 2 + 26;             // (round the bottom corner and out of sight)
// put a thing that drives the lane where s says, facing the way it goes
export function lanePut(obj, s, X, y) { const P = lanePos(s, X, LP); obj.position.set(P.x, y ?? obj.position.y, P.z); obj.rotation.y = P.h; return P; }
const LP = {};

// ================================================================ small builders
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rand() * (b - a);
const pick = (a) => a[Math.min(a.length - 1, Math.floor(rand() * a.length))];
const rnd = (a, b) => a + Math.random() * (b - a);

function uvBox(w, h, d, size) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / size, uv.getY(k) * dims[f][1] / size); }
  return g;
}
function std(o, size = 1) { const m = new THREE.MeshStandardMaterial(o); m.userData.uvSize = size; return m; }
function ctex(w, h, draw, { wrap = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.userData.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  return t;
}
const speckle = (g, w, h, base, n, cols, s = 1) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };

// Geometry gathered by material and merged at the end: a few dozen draw calls for the whole town.
// Anything near the house goes in one lot (it shows through the windows), the rest in another that is only drawn when
// you are out in the yard or up on the roof.
const NEAR = (x, z) => x > -9 && x < 37 && z > -9 && z < 23;
class Kit {
  constructor() { this.b = new Map(); this.f = new Map(); this.bb = new THREE.Box3(); this.c = new THREE.Vector3(); }
  add(mat, g) {
    const p = g.index ? g.toNonIndexed() : g; if (p !== g) g.dispose();
    p.computeBoundingBox(); p.boundingBox.getCenter(this.c);
    const to = NEAR(this.c.x, this.c.z) ? this.b : this.f;
    if (!to.has(mat)) to.set(mat, []); to.get(mat).push(p); return this;
  }
  geo(mat, g, x = 0, y = 0, z = 0, ry = 0) { if (ry) g.rotateY(ry); g.translate(x, y, z); return this.add(mat, g); }
  box(mat, w, h, d, x, y, z, ry = 0, plainUv = false) { return this.geo(mat, plainUv ? new THREE.BoxGeometry(w, h, d) : uvBox(w, h, d, mat.userData.uvSize || 1), x, y, z, ry); }
  cyl(mat, rt, rb, h, x, y, z, seg = 12, rx = 0, rz = 0, ry = 0) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return this.geo(mat, g, x, y, z, ry); }
  sph(mat, r, x, y, z, sy = 1, seg = 10) { const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)); g.scale(1, sy, 1); return this.geo(mat, g, x, y, z); }
  lathe(mat, pts, x, y, z, seg = 14, sx = 1, sz = 1) { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg); g.scale(sx, 1, sz); return this.geo(mat, g, x, y, z); }
  // a segment from a to b, w wide and h tall, lying on the ground at y (kerbs, walls along a curve)
  bar(mat, ax, az, bx, bz, w, h, y) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) return this; return this.box(mat, L, h, w, (ax + bx) / 2, y, (az + bz) / 2, Math.atan2(-dz, dx)); }
  build(parent, far = parent) {
    const lots = [...[...this.b].map(([m, gs]) => [m, gs, parent]), ...[...this.f].map(([m, gs]) => [m, gs, far])];
    for (const [m, gs, into] of lots) {
      let g = null;
      try { g = mergeGeometries(gs, false); } catch (e) { g = null; }
      if (g) { gs.forEach((q) => q.dispose()); const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = !m.transparent; mesh.matrixAutoUpdate = false; into.add(mesh); }
      else for (const q of gs) { const mesh = new THREE.Mesh(q, m); mesh.matrixAutoUpdate = false; into.add(mesh); }
    }
    this.b.clear(); this.f.clear();
  }
}

// ================================================================ textures and materials
const AR = (px, wt = 900) => `${wt} ${px}px Cairo, "Noto Kufi Arabic", "Noto Naskh Arabic", Tahoma, "Segoe UI", sans-serif`;
function fit(g, text, maxW, px, wt = 900) { let s = px; g.font = AR(s, wt); while (g.measureText(text).width > maxW && s > 8) { s -= 2; g.font = AR(s, wt); } return s; }
const SIGNS = [];          // (redrawn once the Arabic web font has arrived)

function signTex(o, W = 1024, H = 150) {
  const t = ctex(W, H, (g) => {
    if (o.grad) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, o.grad[0]); gr.addColorStop(1, o.grad[1]); g.fillStyle = gr; } else g.fillStyle = o.bg;
    g.fillRect(0, 0, W, H);
    if (o.band) { g.fillStyle = o.band; g.fillRect(0, H * 0.74, W, H * 0.26); }
    g.strokeStyle = o.edge || 'rgba(255,255,255,0.55)'; g.lineWidth = 5; g.strokeRect(4, 4, W - 8, H - 8);
    const left = o.icon ? H * 1.05 : 0;
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.fg;
    fit(g, o.text, W - 70 - left, Math.round(H * (o.sub ? 0.5 : 0.64)));
    if (o.shadow) { g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowOffsetY = 3; g.shadowBlur = 4; }
    g.fillText(o.text, (W + left) / 2, H * (o.sub ? 0.37 : 0.53));
    g.shadowColor = 'transparent';
    if (o.sub) { g.fillStyle = o.subFg || o.fg; fit(g, o.sub, W - 90 - left, Math.round(H * 0.17), 700); g.fillText(o.sub, (W + left) / 2, H * 0.875); }
    if (o.icon) o.icon(g, H * 0.58, H * 0.5, H * 0.36);
  }, { wrap: false });
  SIGNS.push(t);
  return t;
}
const glowMat = (map, k = 0.45) => { const m = std({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: k, roughness: 0.4 }); m.userData.glow = k; return m; };

// What is behind each shop window: drawn once, lit from inside.
const PROD = ['#d23b2f', '#f2c12e', '#2f7fd1', '#2fa35a', '#f07b22', '#ffffff', '#8e44ad', '#e84d8a', '#1d3d6b', '#c7a15a', '#6bc1e8', '#a8d05a'];
function interior(kind) {
  return ctex(512, 256, (g, W, H) => {
    const wall = { super: '#f1ede4', pharm: '#f6f7f4', bakery: '#ead2a8', barber: '#e9e3d8', food: '#f0e0c0', phone: '#eef2f8', shaw: '#f2dfc0' }[kind] || '#eee';
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d3cbbb'; g.fillRect(0, H * 0.84, W, H * 0.16);
    for (let x = 0; x < W; x += 34) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x, H * 0.84, 2, H * 0.16); }
    g.fillStyle = '#fffdf2'; for (let x = 24; x < W; x += 110) g.fillRect(x, 4, 64, 7);
    const shelves = (x0, w, rows, y0, rh, cols, bright = 1) => {
      for (let r = 0; r < rows; r++) {
        const y = y0 + r * rh; g.fillStyle = '#8f8f8f'; g.fillRect(x0, y + rh - 6, w, 5);
        for (let k = 0, x = x0 + 2; x < x0 + w - 8; k++) { const bw = 6 + ((k * 7 + r * 3) % 5) * 2, bh = rh * (0.45 + ((k * 5 + r) % 4) * 0.1); g.fillStyle = cols[(k * 3 + r * 5 + x0) % cols.length]; g.globalAlpha = bright; g.fillRect(x, y + rh - 6 - bh, bw - 1, bh); g.globalAlpha = 1; x += bw; }
      }
    };
    if (kind === 'super') {
      shelves(8, 150, 4, 26, 44, PROD); shelves(176, 140, 4, 26, 44, PROD);
      // the drinks fridge, lit from inside, and the till by the door
      g.fillStyle = '#dfe9ef'; g.fillRect(332, 22, 108, 190); g.fillStyle = '#b8c7d1'; g.fillRect(385, 22, 3, 190);
      for (let r = 0; r < 5; r++) for (let k = 0; k < 12; k++) { g.fillStyle = PROD[(k + r * 2) % PROD.length]; g.fillRect(338 + k * 8.4, 34 + r * 36, 6, 24); }
      g.fillStyle = '#5b4636'; g.fillRect(450, 140, 62, 76); g.fillStyle = '#222'; g.fillRect(468, 118, 24, 22);
      g.fillStyle = '#c8b28c'; for (let k = 0; k < 6; k++) g.fillRect(452 + k * 10, 128, 8, 12);
    } else if (kind === 'pharm') {
      shelves(10, 300, 5, 24, 34, ['#ffffff', '#2fa35a', '#d9e8f5', '#f2c12e', '#e84d8a', '#7fc4e8', '#ffffff']);
      g.fillStyle = '#2e8b57'; g.fillRect(330, 150, 182, 66); g.fillStyle = '#fff'; g.fillRect(340, 160, 162, 6);
      g.fillStyle = '#2fa35a'; g.fillRect(400, 40, 40, 100); g.fillRect(370, 70, 100, 40);
    } else if (kind === 'bakery') {
      for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) { g.fillStyle = (k + r) % 3 ? '#d9a65f' : '#c48a43'; g.beginPath(); g.ellipse(24 + k * 34, 46 + r * 40, 15, 9, 0, 0, 7); g.fill(); }
      g.fillStyle = '#7a5235'; g.fillRect(0, 200, W, 16); g.fillStyle = '#e8c27d'; for (let k = 0; k < 20; k++) g.fillRect(10 + k * 25, 186, 20, 12);
    } else if (kind === 'barber') {
      g.fillStyle = '#a9c4cf'; g.fillRect(20, 30, 470, 110); g.fillStyle = '#c9dbe2'; for (let k = 0; k < 4; k++) g.fillRect(36 + k * 118, 40, 96, 90);
      g.fillStyle = '#7a1f22'; for (let k = 0; k < 4; k++) { g.fillRect(62 + k * 118, 150, 50, 40); g.fillRect(56 + k * 118, 120, 62, 34); }
      g.fillStyle = '#222'; for (let k = 0; k < 4; k++) g.fillRect(82 + k * 118, 190, 10, 22);
    } else if (kind === 'food' || kind === 'shaw') {
      g.fillStyle = '#1e1e1e'; g.fillRect(40, 24, 432, 64); g.fillStyle = '#ffd34d'; g.font = AR(26); g.textAlign = 'center'; g.direction = 'rtl';
      g.fillText(kind === 'shaw' ? 'شاورما  •  عربي  •  صاروخ' : 'فلافل  •  حمص  •  فول', 256, 58);
      g.fillStyle = '#b8b8b8'; g.fillRect(0, 150, W, 70); g.fillStyle = '#8d8d8d'; g.fillRect(0, 150, W, 8);
      if (kind === 'shaw') { for (const x of [150, 330]) { g.fillStyle = '#8a4b22'; g.beginPath(); g.moveTo(x - 26, 100); g.lineTo(x + 26, 100); g.lineTo(x + 16, 150); g.lineTo(x - 16, 150); g.fill(); g.fillStyle = '#c9752e'; g.fillRect(x - 3, 92, 6, 60); } }
      else { g.fillStyle = '#444'; g.fillRect(120, 110, 90, 40); g.fillStyle = '#c99a3c'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(132 + k * 8, 124, 4, 0, 7); g.fill(); } g.fillStyle = '#e9e1cf'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(300 + k * 34, 140, 12, 0, 7); g.fill(); } }
    } else if (kind === 'phone') {
      g.fillStyle = '#26314a'; g.fillRect(20, 30, 472, 120);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 14; k++) { g.fillStyle = '#0d0d10'; g.fillRect(34 + k * 32, 40 + r * 36, 18, 30); g.fillStyle = PROD[(k + r) % PROD.length]; g.fillRect(36 + k * 32, 43 + r * 36, 14, 22); }
      g.fillStyle = '#f2f2f2'; g.fillRect(300, 160, 200, 56);
    }
    // a little glare across the glass
    const gl = g.createLinearGradient(0, 0, W, H); gl.addColorStop(0, 'rgba(255,255,255,0.0)'); gl.addColorStop(0.45, 'rgba(255,255,255,0.12)'); gl.addColorStop(0.55, 'rgba(255,255,255,0.0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  }, { wrap: false });
}

function materials(w) {
  const M = { low: w.low, world: w };
  M.asphalt = std({ map: ctex(256, 256, (g, W, H) => { speckle(g, W, H, '#4a4a4c', 9000, ['#3d3d3f', '#58585a', '#444446', '#626264', '#525254']); g.globalAlpha = 0.07; g.fillStyle = '#222'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 20 + Math.random() * 40, 8 + Math.random() * 20, Math.random() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; }), roughness: 0.95 }, 6);
  M.pave = texMat('pavers', { size: 1.5, color: 0xd6d0c6 });
  M.paveRed = texMat('pavers', { size: 1.5, color: 0xc89880 });
  const stripes = (a, b) => std({ map: ctex(64, 8, (g) => { g.fillStyle = a; g.fillRect(0, 0, 32, 8); g.fillStyle = b; g.fillRect(32, 0, 32, 8); }), roughness: 0.75 }, 1.2);
  M.kerb = flatMat(0xb9b4aa, { rough: 0.9 }); M.kerbYB = stripes('#d9ae1a', '#202124'); M.kerbBW = stripes('#ecebe6', '#202124');
  M.kerbY = flatMat(0xd9ae1a, { rough: 0.75 }); M.kerbB = flatMat(0x202124, { rough: 0.75 }); M.kerbW = flatMat(0xecebe6, { rough: 0.75 });
  M.paint = flatMat(0xe2dfd6, { rough: 0.9 }); M.paintY = flatMat(0xe0b82a, { rough: 0.9 });
  M.soil = std({ map: ctex(128, 128, (g, W, H) => speckle(g, W, H, '#6e5a40', 2500, ['#5a4a34', '#7d6a4c', '#4f6b32', '#647d3b'], 2)), roughness: 1 }, 2);
  M.dirt = std({ map: ctex(128, 128, (g, W, H) => speckle(g, W, H, '#a08566', 3000, ['#8f765a', '#b39a7a', '#7d684f', '#9c8f6a', '#c2ad8c'], 2)), roughness: 1 }, 3);
  M.stone = [0xf4efe4, 0xebe2cf, 0xe1d6bf, 0xf7f3ea, 0xd9ccb2].map((c) => texMat('stone', { size: 2.4, color: c }));
  M.trim = flatMat(0xefe9dc, { rough: 0.75 }); M.band = flatMat(0xe5dcc8, { rough: 0.8 }); M.slab = flatMat(0xdcd5c6, { rough: 0.85 });
  M.alu = flatMat(0xd9dad6, { rough: 0.35, metal: 0.4 }); M.iron = flatMat(0x2a2c2f, { rough: 0.45, metal: 0.5 }); M.steel = flatMat(0xa3a7ab, { rough: 0.35, metal: 0.7 });
  M.ac = flatMat(0xefefea, { rough: 0.4 }); M.grille = flatMat(0x34373a, { rough: 0.6 });
  M.shutBox = flatMat(0xd8d2c4, { rough: 0.5 }); M.fascia = flatMat(0x3a3d40, { rough: 0.5 });
  M.white = flatMat(0xf0f0ec, { rough: 0.45 }); M.dark = flatMat(0x1d1e20, { rough: 0.5 }); M.red = flatMat(0xb8322a, { rough: 0.55 });
  M.tankB = flatMat(0x1c1d1f, { rough: 0.55 }); M.tankW = flatMat(0xe6e3da, { rough: 0.5 }); M.tankY = flatMat(0xd8ccb2, { rough: 0.55 });
  M.solar = std({ color: 0x1b3552, roughness: 0.12, metalness: 0.5 }); M.dish = flatMat(0xe9e9e6, { rough: 0.5 });
  M.trunk = flatMat(0x5c4a38, { rough: 1 }); M.palmTrunk = flatMat(0x7d6a52, { rough: 1 });
  M.leaf = [flatMat(0x3d6b31, { rough: 0.9 }), flatMat(0x4f7f38, { rough: 0.9 }), flatMat(0x34592b, { rough: 0.9 })];
  M.olive = flatMat(0x6f7d55, { rough: 0.95 }); M.pine = flatMat(0x2e4f2c, { rough: 0.95 }); M.frond = flatMat(0x557d34, { rough: 0.85 }); M.hedge = flatMat(0x3f6a2f, { rough: 0.95 });
  M.flower = flatMat(0xc2337a, { rough: 0.9 }); M.dry = flatMat(0xb9a36a, { rough: 1 });
  M.rock = flatMat(0xa89c88, { rough: 1 }); M.rubber = flatMat(0x18181a, { rough: 0.9 });
  M.terracotta = flatMat(0xb5633c, { rough: 0.9 }); M.wood = flatMat(0x8a6a45, { rough: 0.9 }); M.plastic = flatMat(0xf2f2ee, { rough: 0.5 }); M.plasticRed = flatMat(0xc23a2c, { rough: 0.5 });
  M.domeMat = std({ color: 0x3f8a72, roughness: 0.35, metalness: 0.35 }); M.gold = flatMat(0xd4b25a, { rough: 0.3, metal: 0.9 });
  // four rooms seen from a window, painted flat: a sitting room, a kitchen, a bedroom, a room full of books
  const rooms = ctex(512, 512, (g) => {
    const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const room = (ox, oy, wall, draw) => { g.save(); g.beginPath(); g.rect(ox, oy, 256, 256); g.clip(); g.translate(ox, oy); R(wall, 0, 0, 256, 256); draw(); R('#8a7560', 0, 246, 256, 10); R('rgba(255,255,255,.5)', 0, 0, 256, 7); g.restore(); };
    room(0, 0, '#d9c6a2', () => { for (const [x, y, w, h] of [[60, 50, 40, 30], [112, 38, 56, 44], [180, 52, 34, 28]]) { R('#6b4526', x - 4, y - 4, w + 8, h + 8); R('#c9b48c', x, y, w, h); R('#7d8f8a', x + 6, y + 8, w - 12, h - 16); } R('#7c1f22', 40, 158, 176, 60); R('#8f2a2c', 30, 176, 26, 52); R('#8f2a2c', 200, 176, 26, 52); for (const x of [62, 116, 166]) R('#a13a38', x, 164, 44, 30); R('#3a2415', 40, 226, 176, 12); R('#c9a45a', 18, 120, 10, 110); R('#fff0c8', 4, 92, 38, 32); });
    room(256, 0, '#e7e2d2', () => { g.strokeStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 104); g.lineTo(x, 160); g.stroke(); } for (let y = 104; y < 160; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } R('#a9713f', 0, 34, 186, 66); R('#a9713f', 0, 166, 186, 82); for (let i = 0; i < 4; i++) { g.strokeStyle = '#6f4523'; g.strokeRect(4 + i * 46, 38, 40, 58); g.strokeRect(4 + i * 46, 174, 40, 70); } R('#d9d3c4', 0, 158, 190, 9); R('#f2f2ee', 196, 60, 54, 190); R('#c9c9c4', 196, 124, 54, 3); R('#3a3d40', 70, 134, 34, 24); R('#cc3b2d', 24, 142, 12, 16); });
    room(0, 256, '#b9cbd4', () => { R('#7a4c2a', 10, 40, 82, 210); g.strokeStyle = '#4d2e18'; g.strokeRect(12, 44, 38, 200); g.strokeRect(52, 44, 38, 200); R('#5d3a22', 120, 120, 122, 60); R('#e8e4da', 112, 176, 140, 34); R('#5f7fb0', 112, 198, 140, 46); R('#f7f4ec', 126, 162, 44, 20); R('#f7f4ec', 190, 162, 44, 20); R('#6b4526', 156, 44, 52, 40); R('#d6b98a', 160, 48, 44, 32); });
    room(256, 256, '#e2d4ba', () => { R('#6b4526', 24, 30, 208, 220); const C = ['#8a2f2a', '#2f5a8a', '#3f7a4a', '#c79a3a', '#5b4a7a', '#d8d0bc', '#274050']; let s = 5; for (let j = 0; j < 5; j++) { R('#3a2415', 32, 38 + j * 42, 192, 36); let x = 34; while (x < 216) { s = (s * 137 + 11) % 997; const w = 5 + s % 8, h = 22 + s % 12; if (s % 9) R(C[s % 7], x, 74 + j * 42 - h, w, h); x += w + 1; } } });
  }, { wrap: false });
  const roomK = M.roomK = { value: new THREE.Vector3(0.16, 0.16, 0.17) };
  // what stands behind a pane: the ray goes on into the room and stops at a wall, the floor or the ceiling
  const behind = (m) => {
    m.onBeforeCompile = (sh) => {
      lightPatch(sh); sh.uniforms.tRoom = { value: rooms }; sh.uniforms.uRoomK = roomK;
      sh.fragmentShader = 'uniform sampler2D tRoom; uniform vec3 uRoomK;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 cu = texture2D( map, vMapUv ); vec3 rmE = vec3( 0.0 );
        {
          vec3 P = giWorld( -vViewPosition ), N = normalize( ( vec4( normalize( vNormal ), 0.0 ) * viewMatrix ).xyz ), X = normalize( cross( vec3( 0.0, 1.0, 0.0 ), N ) ), px = dFdx( P ), py = dFdy( P );
          vec2 ux = vec2( dFdx( vMapUv.x ), dFdy( vMapUv.x ) ), uy = vec2( dFdx( vMapUv.y ), dFdy( vMapUv.y ) ), ax = vec2( dot( px, X ), dot( py, X ) ), ay = vec2( px.y, py.y );
          float W = clamp( length( ax ) / max( length( ux ), 1e-6 ), 0.4, 6.0 ), H = clamp( length( ay ) / max( length( uy ), 1e-6 ), 0.4, 6.0 ), sx = dot( ax, ux ) < 0.0 ? -1.0 : 1.0;
          vec2 q = vec2( ( vMapUv.x - 0.5 ) * W * sx, ( vMapUv.y - 0.5 ) * H ); vec3 c = P - X * q.x - vec3( 0.0, q.y, 0.0 ); float id = fract( sin( dot( floor( c * 1.3 + 0.5 ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
          vec3 e = normalize( P - cameraPosition ), d = vec3( dot( e, X ), e.y, max( -dot( e, N ), 0.02 ) ), o = vec3( q, 0.0 ); float hw = W * 0.5 + 0.55 + id * 0.5, fl = -H * 0.5 - 0.85, ce = H * 0.5 + 0.5, D = 2.6 + id * 1.4;
          float tx = ( ( d.x > 0.0 ? hw : -hw ) - o.x ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x ), ty = ( ( d.y > 0.0 ? ce : fl ) - o.y ) / ( abs( d.y ) < 1e-4 ? 1e-4 : d.y ), tz = D / d.z, t = min( tz, min( tx, ty ) ); vec3 h = o + d * t, k = vec3( 0.80, 0.70, 0.54 ) + ( fract( id * vec3( 7.0, 13.0, 19.0 ) ) - 0.5 ) * 0.2;
          if ( t == tz ) { vec2 r = vec2( ( h.x + hw ) / ( 2.0 * hw ), ( h.y - fl ) / ( ce - fl ) ) * 0.49 + 0.005; r += vec2( step( 0.5, fract( id * 4.0 ) ), step( 0.5, id ) ) * 0.5; k = texture2D( tRoom, r ).rgb; k *= k; }
          else if ( t == ty ) k = d.y > 0.0 ? vec3( 0.86, 0.84, 0.78 ) : mix( vec3( 0.36, 0.25, 0.17 ), vec3( 0.42, 0.12, 0.10 ), step( abs( h.x ), hw * 0.6 ) * step( abs( h.z - D * 0.5 ), D * 0.28 ) );
          vec3 lp = vec3( 0.0, ce - 0.25, D * 0.55 ); float dl = length( h - lp ), on = max( emissive.r, max( emissive.g, emissive.b ) );
          // by day the window is what lights it, after dark its own lamp, or only the television
          rmE = k * ( uRoomK * mix( 1.7, 0.45, clamp( h.z / D, 0.0, 1.0 ) ) + ( id > 0.72 ? vec3( 0.25, 0.42, 0.9 ) * on * ( 0.55 + 0.45 * sin( giTime * 7.0 + id * 90.0 ) * sin( giTime * 2.3 ) ) : emissive ) * 1.5 / ( 0.35 + dl * dl * 0.55 ) );
          rmE += on * ( id > 0.72 ? 0.0 : 1.0 ) * emissive * smoothstep( 0.2, 0.0, length( cross( d, lp - o ) ) ) * step( 0.0, dot( d, lp - o ) ) * 1.6;
        }
        diffuseColor.rgb *= cu.rgb * cu.a; rmE = mix( rmE, cu.rgb * emissive * 0.30, cu.a );`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = rmE;').replace('void main() {', 'uniform float giTime;\nvoid main() {');
    };
    m.customProgramCacheKey = () => 'room'; return m;
  };
  // glass: curtains behind it (cream, white, rose, grey-blue), and between them the room; a lit window glows through its curtains
  const curtain = (col, sheer) => ctex(64, 64, (g, W, H) => {
    g.clearRect(0, 0, W, H); g.fillStyle = sheer; g.globalAlpha = 0.16; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    // two curtains, drawn in folds and caught at the sides
    for (const s of [0, 1]) for (let x = 0; x < 19; x++) { const f = 0.8 + 0.2 * Math.sin(x * 1.35), X = s ? W - 1 - x : x; g.fillStyle = col; g.fillRect(X, 0, 1, H * (x < 13 ? 1 : 0.42 - (x - 13) * 0.05)); g.fillStyle = `rgba(0,0,0,${(0.42 * (1 - f)).toFixed(3)})`; g.fillRect(X, 0, 1, H); }
  }, { wrap: false });
  const cur = [['#d8cab0', '#efe8da'], ['#ecebe5', '#f5f5f2'], ['#c4a196', '#e8d8d0'], ['#9eabb8', '#dfe5ea'], ['#b59f78', '#e9e0cc']].map(([a, b]) => curtain(a, b));
  M.glass = cur.map((t) => behind(std({ map: t, emissive: 0x000000, roughness: 0.1, metalness: 0.2 })));
  M.glassLit = cur.map((t, i) => { const m = behind(std({ map: t, emissive: i === 3 ? 0xcfdcff : 0xffc27c, emissiveIntensity: 0, roughness: 0.1, metalness: 0.2 })); m.userData.night = 0.5; return m; });
  M.stairLit = std({ color: 0x3a4550, emissive: 0xfff1d0, emissiveIntensity: 0, roughness: 0.2 }); M.stairLit.userData.night = 0.9;
  M.door = std({ color: 0x2b3238, roughness: 0.15, metalness: 0.5 });
  M.shutter = std({ map: ctex(32, 64, (g, W, H) => { g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); }), roughness: 0.6 });
  M.rollShut = std({ map: ctex(32, 64, (g, W, H) => { g.fillStyle = '#9a9ea2'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); g.fillStyle = 'rgba(255,255,255,0.15)'; for (let y = 1; y < H; y += 3) g.fillRect(0, y, W, 1); }), roughness: 0.4, metalness: 0.5 });
  M.rail = std({ map: ctex(64, 64, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#26282b'; for (let x = 2; x < W; x += 8) g.fillRect(x, 0, 2, H); g.fillRect(0, 0, W, 4); g.fillRect(0, H - 4, W, 4); }), transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 });
  M.awning = std({ map: ctex(64, 8, (g) => { g.fillStyle = '#1f6b3b'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#f2efe6'; g.fillRect(32, 0, 32, 8); }), side: THREE.DoubleSide, roughness: 0.85 });
  M.water = std({ color: 0x9fd2f0, roughness: 0.15, transparent: true, opacity: 0.8 });
  M.road = flatMat(0x45464a, { rough: 0.95 });
  // lights that come on at night
  M.lampLens = std({ color: 0xe8e8e2, emissive: 0xffe4b5, emissiveIntensity: 0, roughness: 0.3 }); M.lampLens.userData.night = 2.2;
  M.entrance = std({ color: 0xf3efe2, emissive: 0xffe0a8, emissiveIntensity: 0, roughness: 0.3 }); M.entrance.userData.night = 1.8;
  M.minaretLight = std({ color: 0x2f8a4a, emissive: 0x39ff6a, emissiveIntensity: 0.0, roughness: 0.3 }); M.minaretLight.userData.night = 2.4;
  M.pool = new THREE.MeshBasicMaterial({ map: ctex(64, 64, (g, W, H) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 10; i++) { const t = i / 10; r.addColorStop(t, `rgba(255,206,142,${(0.95 * Math.pow(1 - t * t, 2.4)).toFixed(3)})`); } g.fillStyle = r; g.fillRect(0, 0, W, H); }, { wrap: false }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  M.pool.userData.night = 0.012;
  M.interiors = {}; for (const k of ['super', 'pharm', 'bakery', 'barber', 'food', 'phone', 'shaw']) M.interiors[k] = glowMat(interior(k), 0.55);
  M.night = [...M.glassLit, M.stairLit, M.lampLens, M.entrance, M.minaretLight];
  M.glows = Object.values(M.interiors);
  return M;
}

// ================================================================ ground, kerbs, markings
// A block of town: paved to its kerbs, rounded at the corners. Returned outline: the kerb line, clockwise from the
// north-east corner (seen from above, north up).
function outline(x0, z0, x1, z1, r = {}) {
  const pts = [], arc = (cx, cz, rad, a0, a1) => { const n = Math.max(3, Math.ceil(rad * 2.4)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + rad * Math.cos(a), cz + rad * Math.sin(a), true]); } };
  const { nw = 0, ne = 0, se = 0, sw = 0 } = r;
  if (ne) arc(x1 - ne, z0 + ne, ne, -Math.PI / 2, 0); else pts.push([x1, z0]);
  if (se) arc(x1 - se, z1 - se, se, 0, Math.PI / 2); else pts.push([x1, z1]);
  if (sw) arc(x0 + sw, z1 - sw, sw, Math.PI / 2, Math.PI); else pts.push([x0, z1]);
  if (nw) arc(x0 + nw, z0 + nw, nw, Math.PI, Math.PI * 1.5); else pts.push([x0, z0]);
  return pts;
}
function block(K, M, b, paint) {
  const pts = outline(b.x0, b.z0, b.x1, b.z1, b.r);
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of b.holes || []) shape.holes.push(new THREE.Path([[h[0], h[1]], [h[2], h[1]], [h[2], h[3]], [h[0], h[3]]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(shape, 4); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv, p = g.attributes.position, sz = M.pave.userData.uvSize;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / sz, p.getZ(i) / sz);
  K.add(M.pave, g);
  // the kerb stones along the edge (out of the way of the house: our own stretch was laid with the house)
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    const nx = dz / L, nz = -dx / L, curved = a[2] && c[2];
    const n = curved ? 1 : Math.max(1, Math.ceil(L / (Math.abs(a[0]) > 90 || Math.abs(a[1]) > 100 ? 24 : 6)));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, ax = a[0] + dx * t0 - nx * 0.08, az = a[1] + dz * t0 - nz * 0.08, bx = a[0] + dx * t1 - nx * 0.08, bz = a[1] + dz * t1 - nz * 0.08;
      const kind = paint((ax + bx) / 2, (az + bz) / 2);
      const mat = curved ? (kind === 'yb' ? (i % 2 ? M.kerbY : M.kerbB) : kind === 'bw' ? (i % 2 ? M.kerbW : M.kerbB) : M.kerb) : kind === 'yb' ? M.kerbYB : kind === 'bw' ? M.kerbBW : M.kerb;
      K.bar(mat, ax, az, bx, bz, 0.16, 0.11, -0.025);
    }
  }
}
const mark = (K, M, x, z, w, d, ry = 0, mat) => K.box(mat || M.paint, w, 0.012, d, x, ROAD_Y + 0.004, z, ry);

function roads(K, M) {
  // the main road: lane lines, a solid line by the median, stop lines, arrows, crossings
  for (const [z, x0, x1] of [[-21.5, -230, 13.8], [-21.5, 37.6, 230], [-28.2, -230, 13.8], [-28.2, 37.6, 230]])
    for (let x = x0; x < x1 - 1; x += 9) mark(K, M, x + 1.5, z, 3, 0.12);
  for (const z of [MED0 + 0.25, MED1 - 0.25]) { mark(K, M, (-230 + STOP_EB) / 2, z, 230 + STOP_EB, 0.12); mark(K, M, (STOP_WB + 230) / 2, z, 230 - STOP_WB, 0.12); }
  mark(K, M, STOP_EB, (MS + MED1) / 2, 0.4, MS - MED1 - 0.1); mark(K, M, STOP_WB, (MN + MED0) / 2, 0.4, MED0 - MN - 0.1);
  // arrows before the line: straight on, and right (the kerb lane, into our lane)
  const arrow = (x, z, dir, right) => {
    const s = dir; mark(K, M, x - s * 1.2, z, 2.4, 0.18);
    const head = new THREE.Shape([new THREE.Vector2(0, 0.45), new THREE.Vector2(0.9, 0), new THREE.Vector2(0, -0.45)]);
    const g = new THREE.ShapeGeometry(head); g.rotateX(-Math.PI / 2); if (s < 0) g.rotateY(Math.PI);
    if (right) { g.rotateY(-Math.PI / 2 * s); K.geo(M.paint, g, x - s * 0.1, ROAD_Y + 0.005, z + 0.5 * s); mark(K, M, x - s * 0.15, z + 0.2 * s, 0.18, 0.5); }
    else K.geo(M.paint, g, x, ROAD_Y + 0.005, z);
  };
  arrow(STOP_EB - 6, EB_Z, 1, false); arrow(STOP_EB - 6, -20.1, 1, true); arrow(STOP_WB + 6, WB_Z[0], -1, false); arrow(STOP_WB + 6, WB_Z[1], -1, false);
  // zebras: bars along the traffic, half a metre apart
  for (let z = MN + 0.6; z < MS - 0.4; z += 1.0) { mark(K, M, 16.4, z, 2.4, 0.5); mark(K, M, 35.2, z, 2.4, 0.5); }
  for (let x = KW + 0.5; x < KE - 0.3; x += 1.0) { mark(K, M, x, -37.6, 0.5, 2.4); mark(K, M, x, -12.5, 0.5, 2.4); }
  // the road north of the junction: a centre line and its own stop line; the side street's centre line
  for (let z = -45; z > -230; z -= 9) mark(K, M, (KW + KE) / 2, z, 0.12, 3);
  mark(K, M, (KW + KE) / 2 - 1.45, STOP_SB, (KE - KW) / 2 - 0.1, 0.4);
  for (let x = -225; x < 228; x += 9) if (x < KW - 2 || x > KE + 2) mark(K, M, x, (SN + SSO) / 2, 3, 0.12);
  for (let z = -15; z < 40; z += 9) mark(K, M, (WSW + WSE) / 2, z, 0.12, 3);
  // one way: the arrow painted at the top of our lane
  mark(K, M, 25.9, -8.5, 0.18, 2.2); { const g = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, -0.9)])); g.rotateX(-Math.PI / 2); K.geo(M.paint, g, 25.9, ROAD_Y + 0.005, -7.4 + 0.9); }
  // the median: a raised strip of soil behind black-and-yellow kerbs, hedged, its noses rounded at the junction
  for (const [x0, x1] of [[-230, 13.6], [37.6, 230]]) {
    const L = x1 - x0, cx = (x0 + x1) / 2;
    K.box(M.soil, L, 0.18, MED1 - MED0 - 0.2, cx, 0.02, (MED0 + MED1) / 2);
    for (const z of [MED0 + 0.08, MED1 - 0.08]) for (let x = x0; x < x1; x += 6) K.box(Math.abs(x - 25) < 60 ? M.kerbYB : M.kerb, Math.min(6, x1 - x), 0.2, 0.16, x + Math.min(6, x1 - x) / 2, 0.02, z);
    const nose = x0 < 0 ? x1 : x0; K.cyl(M.kerbY, 0.6, 0.6, 0.2, nose, 0.02, (MED0 + MED1) / 2, 14);
    for (let x = x0 + 1; x < x1 - 1; x += 3.2) if (Math.abs(x - 25) < 110) { if (Math.abs(x - 20) < 45) hedge(K, M, x + 1.3, (MED0 + MED1) / 2, 2.6, 0.55 + rr(-0.05, 0.07), 0.62); else K.box(M.hedge, 2.6, 0.55, 0.62, x + 1.3, 0.38, (MED0 + MED1) / 2); }
  }
}

// ================================================================ trees and lamps
const seedOf = (x, z) => 1 + Math.abs(Math.round(x * 131 + z * 57)) % 9973;
function ficus(K, M, x, z, s = 1) {
  const L = leaves(), n = M.low ? 46 : 120, k = seedOf(x, z), h = 2.5 * s, B = [];
  K.geo(L.bark, limb([[x, 0, z], [x + rr(-0.06, 0.06), h * 0.5, z + rr(-0.06, 0.06)], [x, h, z]], 0.13 * s, 0.085 * s));
  for (let i = 0; i < 6; i++) { const a = i / 5 * 6.28 + rr(0, 1), d = i ? rr(0.55, 0.95) * s : 0, bx = x + Math.cos(a) * d, by = (3.2 + (i ? rr(-0.25, 0.75) : 0.7)) * s, bz = z + Math.sin(a) * d; B.push([bx, by, bz, rr(0.72, 1.0) * s]); if (i && !M.low) K.geo(L.bark, limb([[x, h * 0.9, z], [(x + bx) / 2, (h + by) / 2, (z + bz) / 2], [bx, by, bz]], 0.05 * s, 0.018 * s, 5)); }
  K.geo(L.ficus, crown(B, n, 0.62 * s * (M.low ? 1.45 : 1), k));
  K.box(M.kerb, 1.1, 0.06, 1.1, x, 0.01, z); K.box(M.soil, 0.9, 0.02, 0.9, x, 0.025, z);
}
function olive(K, M, x, z) {
  const L = leaves(), B = [], k = seedOf(x, z);
  K.geo(L.bark, limb([[x, 0, z], [x - 0.12, 0.4, z + 0.08], [x + 0.06, 0.8, z - 0.05], [x + 0.02, 1.2, z]], 0.2, 0.12)); K.geo(L.bark, limb([[x + 0.1, 0, z - 0.05], [x + 0.22, 0.5, z], [x + 0.4, 1.3, z + 0.2]], 0.13, 0.05));
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + rr(0, 0.6), d = i ? rr(0.4, 0.8) : 0, b = [x + Math.cos(a) * d, rr(1.7, 2.3), z + Math.sin(a) * d, rr(0.5, 0.72)]; B.push(b); K.geo(L.bark, limb([[x, 1.1, z], [b[0], b[1], b[2]]], 0.05, 0.015, 5)); }
  K.geo(L.olive, crown(B, M.low ? 44 : 110, M.low ? 0.72 : 0.52, k));
}
function pine(K, M, x, z, h = 8) {
  const L = leaves(), B = []; K.geo(L.bark, limb([[x, 0, z], [x + 0.2, h * 0.4, z - 0.1], [x - 0.05, h * 0.75, z + 0.1], [x + 0.15, h, z]], 0.24, 0.08));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i > 6 ? 0.4 : rr(1.0, 1.9), y = h - 0.2 - i * 0.12 + rr(-0.7, 0.7); B.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, rr(0.7, 1.1)]); K.geo(L.bark, limb([[x, y - 0.9, z], [x + Math.cos(a) * d, y, z + Math.sin(a) * d]], 0.05, 0.02, 5)); }
  K.geo(L.pine, crown(B, M.low ? 70 : 170, M.low ? 1.0 : 0.75, seedOf(x, z)));
}
function palm(K, M, x, z, h = 7) {
  const L = leaves(), lx = rr(-0.35, 0.35), lz = rr(-0.35, 0.35);
  const t = limb([[x, 0, z], [x + lx * 0.3, h * 0.5, z + lz * 0.3], [x + lx, h, z + lz]], 0.24, 0.17, 9); K.geo(M.palmTrunk, t);
  for (let i = 0; i < (M.low ? 0 : 14); i++) { const k = 0.5 + i / 14 * (h - 0.7), u = k / h; K.cyl(M.palmTrunk, 0.25 - u * 0.06, 0.21 - u * 0.05, 0.12, x + lx * (u < 0.5 ? u * 0.6 : 0.3 + (u - 0.5) * 1.4), k, z + lz * (u < 0.5 ? u * 0.6 : 0.3 + (u - 0.5) * 1.4), 9); }
  K.geo(L.frond, palmCrown(x + lx, h, z + lz, M.low ? 13 : 22, 2.5, seedOf(x, z)));
}
function shrub(K, M, x, y, z, r, mat = 'hedge', n = 16) { K.geo(leaves()[mat], crown([[x, y, z, r]], M.low ? Math.ceil(n / 2) : n, r * 1.25, seedOf(x + y, z))); }
// a clipped hedge: a dark core with leaves standing out of it
function hedge(K, M, x, z, L, h, w) { K.box(M.hedge, L, h - 0.06, w - 0.1, x, 0.1 + h / 2, z); const B = [], n = Math.round(L / 0.42); for (let i = 0; i < n; i++) B.push([x - L / 2 + (i + 0.5) * L / n, 0.12 + h * 0.62, z, w * 0.56]); K.geo(leaves().hedge, crown(B, n * (M.low ? 5 : 13), 0.34, seedOf(x, z))); }
function lampPost(K, M, x, z, dirs, h = 8.5, pools) {
  K.cyl(M.steel, 0.07, 0.12, h, x, h / 2, z, 8); K.cyl(M.steel, 0.16, 0.18, 0.4, x, 0.2, z, 8);
  for (const [dx, dz] of dirs) {
    const ex = x + dx * 1.7, ez = z + dz * 1.7;
    K.bar(M.steel, x, z, ex, ez, 0.06, 0.06, h - 0.15); K.bar(M.steel, x + dx * 0.2, z + dz * 0.2, x + dx * 1.1, z + dz * 1.1, 0.04, 0.04, h - 0.45);
    K.box(M.dark, Math.abs(dx) ? 0.7 : 0.26, 0.1, Math.abs(dx) ? 0.26 : 0.7, ex, h - 0.18, ez); K.box(M.lampLens, Math.abs(dx) ? 0.6 : 0.2, 0.02, Math.abs(dx) ? 0.2 : 0.6, ex, h - 0.24, ez);
    if (M.world) M.world.glows.push({ p: [ex, h - 0.3, ez], c: 0xffc070, r: 2.1, k: { night: 1.3 } });
    if (pools) { const g = new THREE.PlaneGeometry(13, 13); g.rotateX(-Math.PI / 2); pools.geo(M.pool, g, ex, ROAD_Y + 0.03 + Math.random() * 0.004, ez); }
  }
}

// ================================================================ buildings
const VIEW = [[8, 6], [14, 1], [2, 11], [12, 11], [20.5, 6], [19, 2]];     // where anyone ever looks from (roof and yard)
function seen(side, b) {
  const n = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[side], ew = side === 'e' || side === 'w';
  const pl = side === 'e' ? b.x1 : side === 'w' ? b.x0 : side === 'n' ? b.z0 : b.z1;
  for (const [vx, vz] of VIEW) for (const t of [0.1, 0.5, 0.9]) {
    const px = ew ? pl : b.x0 + (b.x1 - b.x0) * t, pz = ew ? b.z0 + (b.z1 - b.z0) * t : pl, dx = vx - px, dz = vz - pz;
    if ((dx * n[0] + dz * n[1]) / Math.hypot(dx, dz) > 0.12) return true;
  }
  return false;
}
function face(K, side, plane) {
  const ew = side === 'e' || side === 'w', s = side === 'e' || side === 's' ? 1 : -1;
  const at = (u, d) => (ew ? [plane + s * d, u] : [u, plane + s * d]);
  const yaw = { e: Math.PI / 2, w: -Math.PI / 2, n: Math.PI, s: 0 }[side];
  return {
    side, ew, yaw, at, s,
    box(mat, u, y, d, bw, bh, bd, plainUv) { const [x, z] = at(u, d); K.box(mat, ew ? bd : bw, bh, ew ? bw : bd, x, y, z, 0, plainUv); },
    out(mat, r, len, u, y, d, seg = 12) { const [x, z] = at(u, d), g = new THREE.CylinderGeometry(r, r, len, seg); if (ew) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); K.geo(mat, g, x, y, z); },
    plane(mat, u, y, d, w, h) { const [x, z] = at(u, d), g = new THREE.PlaneGeometry(w, h); g.rotateY(yaw); K.geo(mat, g, x, y, z); },
  };
}
// one window: a dressed stone surround, the glass a little back in it, the sliding frame, the shutter, maybe iron and
// a split unit under the sill
function windowAt(M, F, u, cy, ww, wh, o = {}) {
  F.box(M.trim, u - ww / 2 - 0.065, cy, 0.045, 0.13, wh + 0.26, 0.09); F.box(M.trim, u + ww / 2 + 0.065, cy, 0.045, 0.13, wh + 0.26, 0.09);
  F.box(M.trim, u, cy + wh / 2 + 0.07, 0.045, ww + 0.26, 0.14, 0.09); F.box(M.trim, u, cy - wh / 2 - 0.045, 0.075, ww + 0.42, 0.09, 0.15);
  F.box(o.glass, u, cy, 0.012, ww, wh, 0.02, true);
  F.box(M.alu, u, cy, 0.03, 0.05, wh, 0.02); F.box(M.alu, u, cy - wh / 2 + 0.03, 0.03, ww, 0.05, 0.02); F.box(M.alu, u, cy + wh / 2 - 0.03, 0.03, ww, 0.05, 0.02);
  if (o.shutter > 0.04) { const sh = wh * o.shutter; F.box(M.shutter, u, cy + wh / 2 - sh / 2, 0.036, ww - 0.02, sh, 0.012, true); }
  if (o.bars) F.box(M.rail, u, cy, 0.1, ww + 0.12, wh + 0.12, 0.012, true);
  if (o.ac) { const y = cy - wh / 2 - 0.5; F.box(M.ac, u, y, 0.17, 0.82, 0.56, 0.3); F.out(M.grille, 0.19, 0.02, u - 0.12, y, 0.33, 14); F.box(M.grille, u + 0.28, y, 0.33, 0.18, 0.4, 0.02); }
}
function balcony(K, M, F, u, yb, bw, wall, o) {
  const dep = 1.15;
  F.box(M.slab, u, yb + 0.07, dep / 2, bw, 0.14, dep);
  if (o.stone) {
    F.box(wall, u, yb + 0.55, dep - 0.07, bw, 0.82, 0.14); for (const e of [-1, 1]) F.box(wall, u + e * (bw / 2 - 0.07), yb + 0.55, dep / 2, 0.14, 0.82, dep);
    F.box(M.trim, u, yb + 0.99, dep - 0.07, bw + 0.04, 0.06, 0.2);
  } else {
    F.box(M.rail, u, yb + 0.6, dep - 0.03, bw - 0.04, 0.86, 0.012, true); for (const e of [-1, 1]) F.box(M.rail, u + e * (bw / 2 - 0.03), yb + 0.6, dep / 2, 0.012, 0.86, dep, true);
    F.box(M.iron, u, yb + 1.04, dep - 0.03, bw, 0.05, 0.05); for (const e of [-1, 1]) F.box(M.iron, u + e * (bw / 2 - 0.03), yb + 1.04, dep / 2, 0.05, 0.05, dep);
  }
  // the door out on to it: tall sliding glass; the shutter half down against the sun
  windowAt(M, F, u - 0.35, yb + 1.22, 1.6, 2.1, { glass: o.glass, shutter: o.shutter });
  if (M.low) return;
  const [cx, cz] = F.at(u + bw / 2 - 0.55, 0.55);
  if (o.item === 0) { K.box(M.plastic, 0.44, 0.04, 0.44, cx, yb + 0.58, cz); K.box(M.plastic, 0.44, 0.42, 0.04, cx, yb + 0.86, cz + (F.ew ? 0 : 0.2 * F.s)); for (const e of [-1, 1]) K.box(M.plastic, 0.04, 0.44, 0.4, cx + e * 0.2, yb + 0.36, cz); }
  else if (o.item === 1) { K.cyl(M.terracotta, 0.2, 0.15, 0.36, cx, yb + 0.32, cz, 10); shrub(K, M, cx, yb + 0.72, cz, 0.3, 'citrus', 10); }
  else if (o.item === 2) {        // the clothes rack
    const [ax, az] = F.at(u - bw / 2 + 0.5, 0.6), [bx, bz] = F.at(u + bw / 2 - 1.0, 0.6);
    K.bar(M.alu, ax, az, bx, bz, 0.03, 0.03, yb + 1.1); K.bar(M.alu, ax, az, bx, bz, 0.03, 0.03, yb + 0.95);
    const cols = [M.plasticRed, M.white, M.leaf[0], M.tankY, M.dish];
    for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4, x = ax + (bx - ax) * t, z = az + (bz - az) * t; K.box(cols[((i + Math.floor(u)) % cols.length + cols.length) % cols.length], F.ew ? 0.02 : 0.32, 0.45, F.ew ? 0.32 : 0.02, x, yb + 0.88, z); }
  }
  else if (o.item === 3) { const [ax, az] = F.at(u + bw / 2 - 0.5, 0.3); K.box(M.ac, F.ew ? 0.3 : 0.82, 0.56, F.ew ? 0.82 : 0.3, ax, yb + 0.42, az); }
}
function roofStuff(K, M, b, top) {
  const { x0, z0, x1, z1 } = b, w = x1 - x0, d = z1 - z0, wall = b.mat;
  // parapet
  K.box(wall, w, 1.0, 0.2, (x0 + x1) / 2, top + 0.5, z0 + 0.1); K.box(wall, w, 1.0, 0.2, (x0 + x1) / 2, top + 0.5, z1 - 0.1);
  K.box(wall, 0.2, 1.0, d - 0.4, x0 + 0.1, top + 0.5, (z0 + z1) / 2); K.box(wall, 0.2, 1.0, d - 0.4, x1 - 0.1, top + 0.5, (z0 + z1) / 2);
  K.box(M.slab, w - 0.36, 0.04, d - 0.36, (x0 + x1) / 2, top + 0.02, (z0 + z1) / 2);
  K.box(M.trim, w + 0.1, 0.08, 0.3, (x0 + x1) / 2, top + 1.04, z0 + 0.1); K.box(M.trim, w + 0.1, 0.08, 0.3, (x0 + x1) / 2, top + 1.04, z1 - 0.1);
  // the stair head with its door, in a corner
  const sx = b.stairs === 'e' ? x1 - 2.0 : x0 + 2.0, sz = z0 + 2.0;
  K.box(wall, 3.0, 2.7, 3.2, sx, top + 1.35, sz); K.box(M.trim, 3.2, 0.12, 3.4, sx, top + 2.75, sz); K.box(M.door, 0.9, 2.0, 0.05, sx, top + 1.0, sz + 1.62);
  // a row of tanks on their steel stand, one or two for every flat
  const n = Math.min(10, b.fl * 2), tx0 = b.stairs === 'e' ? x0 + 1.2 : x0 + 4.2, room = (b.stairs === 'e' ? x1 - 4.0 : x1 - 1.0) - tx0, step = Math.min(1.35, room / n), tz = z0 + 1.6;
  K.box(M.steel, step * n, 0.08, 1.5, tx0 + step * n / 2 - step / 2, top + 0.42, tz); for (let i = 0; i <= n; i += 2) for (const e of [-0.6, 0.6]) K.box(M.steel, 0.06, 0.42, 0.06, tx0 + i * step - step / 2, top + 0.21, tz + e);
  for (let i = 0; i < n; i++) { const m = pick([M.tankB, M.tankB, M.tankY, M.tankW]), r = rr(0.5, 0.6), h = rr(1.2, 1.5); K.cyl(m, r, r, h, tx0 + i * step, top + 0.46 + h / 2, tz, 12); K.cyl(m, r * 0.35, r * 0.35, 0.12, tx0 + i * step, top + 0.5 + h, tz, 8); }
  // solar heaters along the south edge, tilted to the sun; dishes, all looking the same way
  const ns = M.low ? 1 : Math.min(3, Math.max(1, Math.floor(w / 6)));
  for (let i = 0; i < ns; i++) {
    const cx = x0 + 2 + i * (w - 4) / Math.max(1, ns), cz = z1 - 1.6;
    const p = new THREE.BoxGeometry(1.9, 0.06, 1.1); p.rotateX(0.6); K.geo(M.solar, p, cx, top + 0.7, cz);
    K.cyl(M.tankW, 0.26, 0.26, 2.0, cx, top + 1.2, cz - 0.55, 12, 0, Math.PI / 2);
    for (const e of [-0.85, 0.85]) K.box(M.steel, 0.05, 1.0, 0.05, cx + e, top + 0.5, cz - 0.5);
  }
  const nd = M.low ? 1 : 2 + Math.floor(rand() * 3);
  for (let i = 0; i < nd; i++) {
    const g = new THREE.LatheGeometry([[0, 0], [0.25, 0.03], [0.42, 0.1], [0.46, 0.14], [0.44, 0.15], [0.25, 0.05], [0, 0.02]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    g.rotateX(0.85); g.rotateY(-0.35); K.geo(M.dish, g, x1 - 1.0 - i * 1.1, top + 1.25, (z0 + z1) / 2 + rr(-1, 1)); K.cyl(M.steel, 0.025, 0.025, 1.0, x1 - 1.0 - i * 1.1, top + 0.65, (z0 + z1) / 2, 5);
  }
}

// b: { x0, z0, x1, z1, fl (floors, the ground one too), mat, front (side of the balconies and the door), shops: { side:
//   [[kind, from, to] ...] }, door: bay index on the front, stairs: corner of the roof room }
function building(K, M, b, S) {
  const { x0, z0, x1, z1, fl } = b, shopped = !!b.shops, g0 = shopped ? 4.3 : 3.4, fh = 3.1, top = g0 + (fl - 1) * fh;
  b.mat = b.mat || pick(M.stone); b.top = top;
  if (b.hollow) {        // a ground floor you can walk into (js/market.js): walls round it, the flats on top
    const hx = b.hollow; K.box(b.mat, x1 - x0, top - 3.42, z1 - z0, (x0 + x1) / 2, (top + 3.42) / 2, (z0 + z1) / 2); K.box(b.mat, x1 - hx, 3.42, z1 - z0, (x1 + hx) / 2, 1.71, (z0 + z1) / 2);
    K.box(b.mat, hx - x0, 3.42, 0.16, (x0 + hx) / 2, 1.71, z0 + 0.08); K.box(b.mat, hx - x0, 3.42, 0.16, (x0 + hx) / 2, 1.71, z1 - 0.08);
  } else K.box(b.mat, x1 - x0, top, z1 - z0, (x0 + x1) / 2, top / 2, (z0 + z1) / 2);
  roofStuff(K, M, b, top);
  for (const side of ['n', 's', 'e', 'w']) if (seen(side, b)) facade(K, M, b, side, g0, fh, top, S);
}
function facade(K, M, b, side, g0, fh, top, S) {
  const ew = side === 'e' || side === 'w', plane = side === 'e' ? b.x1 : side === 'w' ? b.x0 : side === 'n' ? b.z0 : b.z1;
  const u0 = ew ? b.z0 : b.x0, u1 = ew ? b.z1 : b.x1, L = u1 - u0, F = face(K, side, plane), front = b.front === side;
  const nb = Math.max(1, Math.floor((L - 0.6) / 3.2)), bw = (L - 0.6) / nb, bay = (i) => u0 + 0.3 + bw * (i + 0.5);
  const door = front && !(b.shops && b.shops[side]) ? (b.door ?? Math.floor(nb / 2)) : -1;
  for (let f = 1; f < b.fl; f++) F.box(M.band, (u0 + u1) / 2, g0 + (f - 1) * fh, 0.035, L + 0.07, 0.16, 0.07);
  F.box(M.band, (u0 + u1) / 2, top + 0.02, 0.06, L + 0.12, 0.2, 0.12);
  // ground floor
  if (b.shops && b.shops[side]) for (const [kind, a, c] of b.shops[side]) shopUnit(K, M, F, u0 + a * L, u0 + c * L, kind, S, b);
  else for (let i = 0; i < nb; i++) {
    const u = bay(i);
    if (i === door) entrance(K, M, F, u, b);
    else windowAt(M, F, u, 1.75, 1.3, 1.3, { glass: pick(M.glass), bars: true, shutter: rr(0, 0.6) });
  }
  // the floors above
  for (let f = 1; f < b.fl; f++) {
    const yb = g0 + (f - 1) * fh;
    for (let i = 0; i < nb; i++) {
      const u = bay(i), lit = rand() < 0.42, glass = lit ? pick(M.glassLit) : pick(M.glass);
      if (i === door) { windowAt(M, F, u, yb + fh / 2 + 0.55, 0.7, 1.5, { glass: M.stairLit }); continue; }           // the stairwell, at the half landing
      if (front && bw > 2.6 && (i + (door < 0 ? 0 : door + 1)) % 2 === 0) balcony(K, M, F, u, yb, bw - 0.3, b.mat, { stone: b.stoneBalc ?? (Math.floor(u0) % 2 === 0), glass, shutter: rr(0, 0.5), item: Math.floor(rand() * 5) });
      else windowAt(M, F, u, yb + 1.62, bw > 3 ? 1.5 : 1.3, 1.35, { glass, shutter: rand() < 0.6 ? rr(0.1, 0.85) : 0, ac: !M.low && rand() < 0.3 });
    }
  }
}
function entrance(K, M, F, u, b) {
  F.box(M.trim, u, 1.35, 0.05, 2.0, 2.9, 0.1);
  F.box(M.door, u, 1.3, 0.11, 1.6, 2.5, 0.03, true); F.box(M.alu, u, 1.3, 0.13, 0.06, 2.5, 0.03);
  for (const e of [-1, 1]) F.box(M.alu, u + e * 0.8, 1.3, 0.13, 0.06, 2.5, 0.03); F.box(M.alu, u, 2.55, 0.13, 1.66, 0.06, 0.03);
  F.box(M.slab, u, 2.95, 0.55, 2.4, 0.12, 1.1); F.box(M.entrance, u, 2.87, 0.55, 0.5, 0.03, 0.2);
  F.box(M.trim, u, 0.08, 0.5, 2.2, 0.16, 1.0);
  const plate = numberPlate(b.no || (12 + Math.floor(rand() * 60))); F.plane(plate, u + 1.25, 2.2, 0.03, 0.32, 0.22);
}
const PLATES = new Map();
function numberPlate(n) {
  if (PLATES.has(n)) return PLATES.get(n);
  const m = std({ map: ctex(96, 64, (g, W, H) => { g.fillStyle = '#1b4f9c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(4, 4, W - 8, H - 8); g.fillStyle = '#fff'; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), W / 2, H / 2 + 2); }, { wrap: false }), roughness: 0.5 });
  PLATES.set(n, m); return m;
}
// a shop: the glass and what is behind it (or the shutter down), the box the shutter rolls into, the sign over it
function shopUnit(K, M, F, a, c, kind, S, b) {
  const w = c - a, u = (a + c) / 2, sh = 3.0;
  F.box(b.mat, a + 0.12, 2.15, 0.06, 0.24, 4.3, 0.12); F.box(b.mat, c - 0.12, 2.15, 0.06, 0.24, 4.3, 0.12);
  if (kind === 'shut' || kind === 'rent') F.box(M.rollShut, u, 0.08 + sh / 2, 0.05, w - 0.3, sh, 0.04, true);
  else {
    F.box(M.interiors[kind === 'super2' ? 'super' : kind], u, 0.08 + sh / 2, 0.012, w - 0.3, sh, 0.02, true);
    const n = Math.max(2, Math.round((w - 0.3) / 1.3)); for (let i = 0; i <= n; i++) F.box(M.alu, a + 0.15 + (w - 0.3) * i / n, 0.08 + sh / 2, 0.04, 0.06, sh, 0.05);
    F.box(M.alu, u, 0.1, 0.04, w - 0.3, 0.06, 0.05); F.box(M.alu, u, 2.35, 0.04, w - 0.3, 0.05, 0.05);
  }
  F.box(M.shutBox, u, 3.25, 0.14, w - 0.24, 0.32, 0.28);
  const sign = S[kind];
  if (sign && !sign.wide) { F.box(M.fascia, u, 3.82, 0.08, w - 0.2, 0.78, 0.16); F.plane(sign, u, 3.82, 0.165, w - 0.3, 0.7); }
  if (kind === 'rent') { F.plane(S.rent, u, 1.7, 0.08, 1.1, 0.55); }
}

// ================================================================ the town itself
export function buildCity(w) {
  seed = 11;
  const M = materials(w), K = new Kit(), P = new Kit(), group = new THREE.Group(), farG = new THREE.Group(); group.name = 'city'; farG.name = 'city-far'; group.add(farG);
  w.scene.add(group);
  // the ground everywhere (roads are what is not paved)
  { const g = new THREE.PlaneGeometry(1000, 1000); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1000 / 6, uv.getY(i) * 1000 / 6); K.geo(M.asphalt, g, 11, ROAD_Y, 6); }
  // ---- blocks: paved, kerbed (black and white along the main road, black and yellow at the corners and outside our gate)
  const paint = (x, z) => {
    if (Math.abs(x - KW) < 0.4 && z > -10.7 && z < 22.9) return 'yb';
    if (Math.hypot(x - CX, z - Z_IN) < 5.6 || Math.hypot(x - (KE + RK), z - Z_IN) < 5.6 || Math.hypot(x - CX, z - (MN - RK)) < 5.6 || Math.hypot(x - (KE + RK), z - (MN - RK)) < 5.6) return 'yb';
    if ((Math.abs(z - MS) < 0.5 || Math.abs(z - MN) < 0.5) && Math.abs(x - 25) < 120) return 'bw';
    return null;
  };
  const BLOCKS = [
    { x0: WSE, z0: MS, x1: KW, z1: SN, r: { nw: RK, ne: RK, se: RK, sw: RK }, holes: [[-0.22, -0.22, 22.15, 12.2]] },
    { x0: KE, z0: MS, x1: 230, z1: SN, r: { nw: RK, sw: RK } },
    { x0: -230, z0: -260, x1: KW, z1: MN, r: { se: RK } },
    { x0: KE, z0: -260, x1: 230, z1: MN, r: { sw: RK } },
    { x0: -230, z0: MS, x1: WSW, z1: SN, r: { ne: RK, se: RK } },
    { x0: -230, z0: SSO, x1: 230, z1: 260, r: {} },
  ];
  for (const b of BLOCKS) block(K, M, b, paint);
  roads(K, M);

  // ---- signs for the shops
  const cart = (g, x, y, r) => { g.strokeStyle = '#fff'; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(x - r, y - r * 0.6); g.lineTo(x - r * 0.6, y - r * 0.6); g.lineTo(x - r * 0.3, y + r * 0.35); g.lineTo(x + r * 0.8, y + r * 0.35); g.lineTo(x + r, y - r * 0.35); g.lineTo(x - r * 0.45, y - r * 0.35); g.stroke(); g.fillStyle = '#fff'; for (const dx of [-0.2, 0.6]) { g.beginPath(); g.arc(x + dx * r, y + r * 0.7, r * 0.14, 0, 7); g.fill(); } };
  const cross = (g, x, y, r) => { g.fillStyle = '#ffffff'; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = '#18a24a'; g.fillRect(x - r * 0.3, y - r * 0.85, r * 0.6, r * 1.7); g.fillRect(x - r * 0.85, y - r * 0.3, r * 1.7, r * 0.6); };
  const S = {
    super: glowMat(signTex({ grad: ['#14864a', '#0b5c31'], fg: '#ffffff', text: 'سوبر ماركت أبو العبد', sub: 'مواد غذائية  •  ألبان وأجبان  •  خضار وفواكه', band: '#c8281f', subFg: '#fff', icon: cart, shadow: true }, 1024, 170), 0.5),
    pharm: glowMat(signTex({ bg: '#ffffff', fg: '#13853f', text: 'صيدلية الشفاء', sub: 'PHARMACY', icon: cross, edge: '#13853f' }), 0.5),
    bakery: glowMat(signTex({ grad: ['#8a4a1c', '#6a3510'], fg: '#ffd88a', text: 'مخبز ومعجنات الأصيل', sub: 'خبز عربي  •  كعك  •  معجنات' }), 0.45),
    barber: glowMat(signTex({ bg: '#1d2a44', fg: '#ffffff', text: 'صالون الأناقة للرجال', sub: 'حلاقة  •  تجميل' }), 0.45),
    food: glowMat(signTex({ bg: '#f2c318', fg: '#b3201a', text: 'فلافل وحمص أبو محمود', sub: 'سندويشات  •  فول  •  فتة', edge: '#b3201a' }), 0.5),
    shaw: glowMat(signTex({ grad: ['#b51e1e', '#7d1212'], fg: '#ffe9a8', text: 'شاورما أبو سمير', sub: 'عربي  •  صاروخ  •  وجبات' }), 0.5),
    phone: glowMat(signTex({ bg: '#1f5fbf', fg: '#ffffff', text: 'اتصالات وموبايلات', sub: 'بطاقات شحن  •  إكسسوارات' }), 0.45),
    rent: std({ map: ctex(256, 128, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#c0261e'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = AR(62); g.fillText('للإيجار', W / 2, H / 2 + 4); }, { wrap: false }) }),
  };
  S.super.userData.glow = 0.5;
  w.citySigns = S;
  // ---- the buildings
  const B = [];
  const add = (b) => { B.push(b); building(K, M, b, S); return b; };
  // our block: the villa next door, the empty plot, the flats to the west and the south
  add({ x0: -15.5, z0: -14.0, x1: -2.0, z1: -2.2, fl: 3, front: 'n', mat: M.stone[1] });                                         // NW1
  add({ x0: -16.0, z0: 0.8, x1: -3.4, z1: 11.4, fl: 4, front: 'w', mat: M.stone[0] });                                           // W1
  add({ x0: -15.5, z0: 15.6, x1: 6.0, z1: 26.0, fl: 1, front: 's', mat: M.stone[3] });                                           // S1  (low, both of these: the sun comes over them and in at our south windows)
  add({ x0: 10.6, z0: 15.4, x1: 21.0, z1: 26.8, fl: 1, front: 'e', mat: M.stone[2], door: 1, stairs: 'e' });                     // S2
  add({ x0: -15.5, z0: 30.5, x1: 4.0, z1: 40.6, fl: 3, front: 's', mat: M.stone[4] });                                           // S3
  add({ x0: 8.4, z0: 30.4, x1: 20.6, z1: 38.6, fl: 3, front: 'e', mat: M.stone[0], shops: { e: [['food', 0, 0.62], ['shut', 0.62, 1]], n: [['phone', 0.55, 1]] } });   // S4, the falafel corner
  // across the lane: the supermarket on the corner, the flats opposite the gate, the barber
  const E1 = add({ x0: 31.4, z0: -16.2, x1: 46, z1: -3.0, fl: 3, front: 'w', mat: M.stone[3], stairs: 'e', hollow: 39.75, shops: { w: [], n: [['super2', 0, 0.7], ['pharm', 0.7, 1]] } });
  buildMarket(w);
  add({ x0: 33.4, z0: -0.8, x1: 45.5, z1: 11.8, fl: 4, front: 'w', mat: M.stone[1], door: 1, no: 17, stoneBalc: true });        // E2
  add({ x0: 31.4, z0: 13.8, x1: 45, z1: 27.2, fl: 3, front: 'w', mat: M.stone[2], stairs: 'e', shops: { w: [['barber', 0, 0.38], ['rent', 0.38, 0.62], ['phone', 0.62, 1]] } });   // E3
  add({ x0: 33.0, z0: 29.6, x1: 46, z1: 40.4, fl: 4, front: 'w', mat: M.stone[0], door: 1 });                                     // E4
  add({ x0: 50, z0: -16, x1: 64, z1: 0, fl: 6, front: 'w', mat: M.stone[4] });
  add({ x0: 50, z0: 4, x1: 64, z1: 20, fl: 5, front: 'w', mat: M.stone[2] });
  add({ x0: 50, z0: 24, x1: 66, z1: 40, fl: 6, front: 'w', mat: M.stone[1] });
  // over the main road
  add({ x0: -12, z0: -47, x1: 1.4, z1: -34.0, fl: 5, front: 's', mat: M.stone[0], shops: { s: [['pharm', 0.6, 1], ['bakery', 0, 0.6]] } });      // N3
  add({ x0: 31.6, z0: -48, x1: 47, z1: -34.0, fl: 4, front: 's', mat: M.stone[2], shops: { s: [['shaw', 0, 0.45], ['super2', 0.45, 1]], w: [['phone', 0.5, 1]] } });   // N4
  add({ x0: 50, z0: -48, x1: 70, z1: -34.0, fl: 3, front: 's', mat: M.stone[1] });
  add({ x0: -34, z0: -48, x1: -14, z1: -34.0, fl: 4, front: 's', mat: M.stone[3], shops: { s: [['bakery', 0, 0.5], ['shut', 0.5, 1]] } });
  add({ x0: -60, z0: -48, x1: -38, z1: -34.0, fl: 3, front: 's', mat: M.stone[4] });
  add({ x0: -30, z0: -78, x1: -10, z1: -56, fl: 6, front: 's', mat: M.stone[0] });
  add({ x0: 9, z0: -72, x1: 20.2, z1: -52, fl: 6, front: 's', mat: M.stone[2] });
  add({ x0: 31.6, z0: -72, x1: 46, z1: -52, fl: 7, front: 's', mat: M.stone[1] });
  add({ x0: 50, z0: -74, x1: 68, z1: -52, fl: 5, front: 's', mat: M.stone[3] });
  // beyond the side street and to the west
  add({ x0: -15, z0: 52, x1: 4, z1: 66, fl: 4, front: 'n', mat: M.stone[2] });
  add({ x0: 8, z0: 52, x1: 24, z1: 66, fl: 5, front: 'n', mat: M.stone[0] });
  add({ x0: 30, z0: 52, x1: 46, z1: 66, fl: 4, front: 'n', mat: M.stone[3] });
  add({ x0: -46, z0: -16, x1: -27, z1: 2, fl: 4, front: 'e', mat: M.stone[1] });
  add({ x0: -46, z0: 6, x1: -27, z1: 24, fl: 5, front: 'e', mat: M.stone[4] });
  w.cityBuildings = B;

  // ---- the supermarket's pavement: awning, crates of fruit and veg, the water, the gas cage, the freezer, his chair
  {
    const x = 31.4, F = face(K, 'w', x);
    const aw = new THREE.BufferGeometry(), a = -15.6, c = -3.6;
    const quad = (pts, uvs) => { const pos = [], uv = []; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...pts[i]); uv.push(...uvs[i]); } return { pos, uv }; };
    const q1 = quad([[x - 0.05, 3.05, a], [x - 0.05, 3.05, c], [x - 1.3, 2.55, c], [x - 1.3, 2.55, a]], [[0, 0], [(c - a) / 1.2, 0], [(c - a) / 1.2, 1], [0, 1]]);
    const q2 = quad([[x - 1.3, 2.55, a], [x - 1.3, 2.55, c], [x - 1.3, 2.3, c], [x - 1.3, 2.3, a]], [[0, 0], [(c - a) / 1.2, 0], [(c - a) / 1.2, 0.3], [0, 0.3]]);
    aw.setAttribute('position', new THREE.Float32BufferAttribute([...q1.pos, ...q2.pos], 3)); aw.setAttribute('uv', new THREE.Float32BufferAttribute([...q1.uv, ...q2.uv], 2)); aw.computeVertexNormals();
    K.add(M.awning, aw);
    F.box(M.fascia, (a + c) / 2, 3.85, 0.1, c - a + 0.6, 1.2, 0.2); F.plane(S.super, (a + c) / 2, 3.85, 0.205, c - a + 0.4, 1.1);
    // crates on a stepped stand
    for (let i = 0; i < 3; i++) {
      const cz = -14.6 + i * 1.1;
      K.box(M.wood, 0.9, 0.62, 0.95, 30.6, 0.31, cz);
      const tilt = new THREE.BoxGeometry(0.85, 0.06, 0.9); tilt.rotateZ(0.32); K.geo(M.wood, tilt, 30.55, 0.72, cz);
      const fruit = [flatMat(0xf08a1c, { rough: 0.6 }), flatMat(0xc8231b, { rough: 0.5 }), flatMat(0x6aa232, { rough: 0.6 })][i];
      for (let k = 0; k < (M.low ? 6 : 16); k++) { const g = new THREE.IcosahedronGeometry(0.06, 0); K.geo(fruit, g, 30.3 + (k % 4) * 0.16 + 0.05, 0.66 + (k % 4) * 0.055 + Math.floor(k / 4) * 0.012, cz - 0.33 + Math.floor(k / 4) * 0.2); }
    }
    for (let i = 0; i < 6; i++) K.box(M.water, 0.36, 0.33, 0.25, 30.75 + (i % 2) * 0.38, 0.17 + Math.floor(i / 2) * 0.34, -10.4);
    // the gas cage
    K.box(M.rail, 0.9, 1.5, 1.4, 30.88, 0.78, -5.5, 0, true); K.box(M.steel, 0.95, 0.05, 1.45, 30.88, 1.55, -5.5);
    for (let i = 0; i < 4; i++) K.cyl(flatMat(0x3c7f6e, { rough: 0.5 }), 0.17, 0.17, 0.6, 30.74 + (i % 2) * 0.3, 0.32, -5.95 + Math.floor(i / 2) * 0.5 + (i % 2) * 0.15, 10);
    K.box(M.white, 0.65, 0.85, 1.1, 30.85, 0.43, -7.0); K.box(M.door, 0.6, 0.02, 1.0, 30.85, 0.87, -7.0);
    // the plastic table and chairs where Abu al-Abd sits and watches the street
    K.cyl(M.plastic, 0.3, 0.3, 0.03, 30.6, 0.7, -3.55, 14); K.cyl(M.plastic, 0.04, 0.04, 0.7, 30.6, 0.35, -3.55, 6);
    w.citySeat = { x: 30.75, z: -4.3, h: -Math.PI / 2 + 0.25 };
    for (const [cx, cz] of [[30.75, -4.3], [30.75, -2.75]]) { K.box(M.plasticRed, 0.44, 0.04, 0.44, cx, 0.45, cz); K.box(M.plasticRed, 0.04, 0.45, 0.44, cx + 0.2, 0.68, cz); for (const e of [-1, 1]) K.box(M.plasticRed, 0.44, 0.45, 0.03, cx, 0.22, cz + e * 0.2); }
    void E1;
  }

  // ---- the empty corner plot north of us (the junction and the shop over it, seen from the roof): earth, stones,
  //      olives, a low wall, a sign
  {
    const lot = new THREE.Shape([[9.55, -0.3], [21.95, -0.3], [21.95, -13.0], [18.6, -16.38], [9.55, -16.38]].map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(lot); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    K.geo(M.dirt, g, 0, 0.012, 0);
    for (const [ax, az, bx, bz] of [[22.05, -0.14, 22.05, -13.0], [22.05, -13.0, 18.6, -16.5], [18.6, -16.5, 9.4, -16.5]]) { K.bar(M.stone[4], ax, az, bx, bz, 0.28, 0.75, 0.37); K.bar(M.trim, ax, az, bx, bz, 0.34, 0.06, 0.77); }
    K.box(M.stone[2], 0.25, 1.7, 16.4, 9.4, 0.85, -8.3);
    olive(K, M, 13.0, -5.0); olive(K, M, 18.4, -10.2); olive(K, M, 14.6, -13.2);
    for (let i = 0; i < (M.low ? 6 : 16); i++) { const r = new THREE.DodecahedronGeometry(rr(0.12, 0.35), 0); r.scale(1, 0.6, 1); K.geo(M.rock, r, rr(10.2, 20.8), 0.06, rr(-14.6, -1.0)); }
    if (!M.low) for (let i = 0; i < 22; i++) { const t = new THREE.IcosahedronGeometry(rr(0.25, 0.5), 0); t.scale(1, 0.22, 1); K.geo(i % 3 ? M.dry : M.olive, t, rr(10.2, 21.2), 0.05, rr(-15.2, -0.9)); }
    K.geo(M.rubber, new THREE.TorusGeometry(0.3, 0.11, 6, 12).rotateX(Math.PI / 2), 20.4, 0.12, -2.8);
    const sale = std({ map: ctex(512, 256, (q, W, H) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, W, H); q.fillStyle = '#c8261e'; q.fillRect(0, 0, W, 34); q.fillRect(0, H - 34, W, 34); q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; fit(q, 'أرض للبيع', W - 40, 120); q.fillText('أرض للبيع', W / 2, H / 2 + 6); }, { wrap: false }), side: THREE.DoubleSide });
    SIGNS.push(sale.map);
    for (const x of [13.2, 15.4]) K.box(M.iron, 0.07, 2.4, 0.07, x, 1.2, -15.7);
    { const a = new THREE.PlaneGeometry(2.6, 1.3); a.rotateY(Math.PI); K.geo(sale, a, 14.3, 1.85, -15.72); const b = new THREE.PlaneGeometry(2.6, 1.3); K.geo(sale, b, 14.3, 1.85, -15.68); }
  }
  // ---- the villa next door to the west of it, behind its wall: two floors, a garden with a pine, his car in the drive
  {
    add({ x0: 1.4, z0: -13.0, x1: 8.2, z1: -3.6, fl: 2, front: 'n', mat: M.stone[3], door: 0, stoneBalc: true });
    const wall = M.stone[1];
    for (const [ax, bx] of [[0.2, 5.0], [8.6, 9.4]]) { K.bar(wall, ax, -16.5, bx, -16.5, 0.18, 1.5, 0.75); K.bar(M.trim, ax, -16.5, bx, -16.5, 0.26, 0.06, 1.53); K.bar(M.rail, ax, -16.5, bx, -16.5, 0.02, 0.55, 1.83); }
    K.box(M.rollShut, 3.6, 1.9, 0.06, 6.8, 0.95, -16.5, 0, true);           // the car gate
    pine(K, M, 2.2, -15.0, 8.5); ficus(K, M, 8.4, -1.5, 0.8);
    for (let i = 0; i < (M.low ? 2 : 6); i++) shrub(K, M, 1.0 + i * 0.55, rr(1.5, 2.1), -16.3, rr(0.4, 0.6), 'flower', 26);
    K.box(M.pave, 3.0, 0.02, 3.2, 6.8, 0.012, -14.8);
  }
  // ---- walls between the plots that face us
  K.box(M.stone[1], 0.22, 1.9, 12.4, -1.1, 0.95, 6.0); K.box(M.trim, 0.3, 0.06, 12.5, -1.1, 1.93, 6.0);       // W1 and us
  K.box(M.stone[1], 22.2, 1.9, 0.22, 10.9, 0.95, 13.5); K.box(M.trim, 22.3, 0.06, 0.3, 10.9, 1.93, 13.5);     // the flats to the south and us
  // bougainvillea and jasmine over it, where our south windows look out
  for (const [x, y, r, k, n] of [[1.75, 1.85, 0.5, 'flower', 34], [2.7, 1.6, 0.4, 'hedge', 22], [3.5, 1.75, 0.46, 'flower', 28], [6.4, 1.9, 0.52, 'flower', 34], [7.3, 1.5, 0.36, 'hedge', 20], [8.4, 1.55, 0.36, 'flower', 24], [9.5, 1.85, 0.5, 'flower', 34], [12.8, 1.85, 0.5, 'flower', 30], [13.6, 1.5, 0.36, 'hedge', 20], [14.4, 1.75, 0.45, 'flower', 28]]) shrub(K, M, x, y, 13.34, r, k, n);
  K.bar(M.stone[2], 22.05, 13.6, 22.05, 28.4, 0.18, 1.4, 0.7); K.bar(M.rail, 22.05, 13.6, 22.05, 28.4, 0.02, 0.5, 1.65);    // S2 on the lane
  K.bar(M.stone[2], 31.05, -2.0, 31.05, 4.8, 0.18, 1.3, 0.65); K.bar(M.stone[2], 31.05, 6.2, 31.05, 8.2, 0.18, 1.3, 0.65); K.bar(M.stone[2], 31.05, 11.8, 31.05, 13.2, 0.18, 1.3, 0.65);   // E2's front wall, its gate, the car gate
  for (const [a, c] of [[-2.0, 4.8], [6.2, 8.2], [11.8, 13.2]]) { K.bar(M.trim, 31.05, a, 31.05, c, 0.24, 0.06, 1.33); K.bar(M.rail, 31.05, a, 31.05, c, 0.02, 0.5, 1.6); }
  K.box(M.iron, 0.05, 1.8, 3.6, 31.05, 0.9, 10.0); for (const z of [4.8, 6.2, 8.2, 11.8]) K.box(wall2(M), 0.4, 2.0, 0.4, 31.05, 1.0, z);
  ficus(K, M, 32.3, 1.2, 0.75); palm(K, M, 32.4, 12.4, 5.5);
  K.bar(M.stone[0], -18.3, -16.5, -0.1, -16.5, 0.18, 1.2, 0.6); K.bar(M.rail, -18.3, -16.5, -10.2, -16.5, 0.02, 0.5, 1.45); K.bar(M.rail, -7.3, -16.5, -0.1, -16.5, 0.02, 0.5, 1.45);

  // ---- the mosque over the main road: courtyard, prayer hall, green dome, the minaret with its lights
  {
    const st = M.stone[3];
    for (const [ax, bx] of [[2.4, 9.8], [12.6, 19.2]]) { K.bar(st, ax, -34.0, bx, -34.0, 0.25, 0.5, 0.25); K.bar(M.rail, ax, -34.0, bx, -34.0, 0.02, 1.2, 1.1); }
    K.bar(st, 20.2, -35.0, 20.2, -52, 0.25, 0.5, 0.25); K.bar(M.rail, 20.2, -35.0, 20.2, -52, 0.02, 1.2, 1.1);
    for (const x of [9.8, 12.6]) { K.box(st, 0.6, 2.4, 0.6, x, 1.2, -34.0); K.sph(M.entrance, 0.14, x, 2.55, -34.0); }
    K.box(st, 12, 7.5, 11, 10, 3.75, -46.5); K.box(M.trim, 12.4, 0.4, 11.4, 10, 7.6, -46.5);
    const F = face(K, 's', -41);
    for (let i = 0; i < 4; i++) { const u = 5.6 + i * 2.95; F.box(M.trim, u, 3.2, 0.05, 1.5, 3.6, 0.1); F.box(M.glassLit[0], u, 3.0, 0.11, 1.1, 2.8, 0.02, true); F.out(M.trim, 0.62, 0.12, u, 4.55, 0.06, 14); }
    for (let i = 0; i < 4; i++) K.cyl(M.trim, 0.22, 0.22, 4.2, 6.4 + i * 2.4, 2.1, -39.4, 10);
    K.box(M.slab, 9, 0.3, 2.2, 10, 4.3, -39.9);
    K.cyl(st, 4.0, 4.0, 1.3, 10, 8.35, -46.5, 24);
    { const g = new THREE.SphereGeometry(4.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 1.15, 1); K.geo(M.domeMat, g, 10, 9.0, -46.5); }
    K.cyl(M.gold, 0.06, 0.06, 1.4, 10, 14.3, -46.5, 6); K.sph(M.gold, 0.18, 10, 14.0, -46.5); K.geo(M.gold, new THREE.TorusGeometry(0.32, 0.06, 6, 16, Math.PI * 1.4).rotateZ(-0.2), 10, 15.2, -46.5);
    const mx = 16.5, mz = -38.0;
    K.box(st, 3.2, 6, 3.2, mx, 3, mz); K.box(M.trim, 3.4, 0.25, 3.4, mx, 6.1, mz);
    K.cyl(st, 1.15, 1.3, 16, mx, 14.2, mz, 8); K.cyl(st, 1.85, 1.35, 0.7, mx, 21.4, mz, 8); K.cyl(M.rail, 1.85, 1.85, 0.9, mx, 22.2, mz, 16, 0, 0);
    K.cyl(M.minaretLight, 1.87, 1.87, 0.08, mx, 22.6, mz, 16); K.cyl(M.minaretLight, 0.92, 0.92, 0.06, mx, 27.0, mz, 12);
    K.cyl(st, 0.85, 0.95, 5.2, mx, 24.6, mz, 8); K.cyl(M.domeMat, 0.0, 1.05, 3.0, mx, 28.7, mz, 8); K.cyl(M.gold, 0.05, 0.05, 1.2, mx, 30.6, mz, 6); K.geo(M.gold, new THREE.TorusGeometry(0.26, 0.05, 6, 14, Math.PI * 1.4).rotateZ(-0.2), mx, 31.5, mz);
    for (const a of [0, 1.6, 3.2, 4.7]) K.box(M.dark, 0.25, 0.25, 0.35, mx + Math.cos(a) * 1.0, 23.4, mz + Math.sin(a) * 1.0, -a);
    palm(K, M, 3.6, -36.6, 6); palm(K, M, 7.6, -36.4, 6.5);
  }

  // ---- trees on the pavements and palms down the median; lamps
  for (let x = -52; x < 12; x += 9) { ficus(K, M, x, -18.3); if (x + 3 < 8 || x + 3 > 13.5) ficus(K, M, x + 3, -31.7); }
  for (let x = 40; x < 80; x += 9) { ficus(K, M, x, -18.3); ficus(K, M, x + 2, -31.7); }
  for (const z of [1.0, 17.2, 25.6, 35.0]) ficus(K, M, 29.0, z, 0.9);
  for (const z of [-50, -64]) ficus(K, M, 29.2, z, 0.9);
  for (let x = -58; x < 12; x += 14) palm(K, M, x, (MED0 + MED1) / 2, rr(6.5, 8));
  for (let x = 44; x < 130; x += 14) palm(K, M, x, (MED0 + MED1) / 2, rr(6.5, 8));
  for (const x of [-62, -34, -6, 52, 80, 108]) lampPost(K, M, x, (MED0 + MED1) / 2, [[0, -1], [0, 1]], 9, M.low ? null : P);
  for (const z of [-6, 12, 30]) lampPost(K, M, 28.95, z, [[-1, 0]], 7.5, M.low ? null : P);
  for (const z of [-48, -66]) lampPost(K, M, 29.0, z, [[-1, 0]], 7.5, M.low ? null : P);
  for (const x of [0, 32]) lampPost(K, M, x, 49.4, [[0, -1]], 7.5, M.low ? null : P);

  // ---- the signals (js: City.signals switches them)
  w.citySig = signals(K, M);
  // ---- street names: the blue plates on the corners
  streetSign(K, M, 22.45, -16.2, 'شارع الياسمين', Math.PI / 2); streetSign(K, M, 30.9, -16.8, 'شارع الزيتون', 0);

  // ---- the parked cars (baked into the town: they never move)
  parked(K, w, M);

  // ---- far away: more of the same on the hills, white with houses, and the hills themselves
  far(w, farG, M);

  K.build(group, farG); P.build(group, farG);
  w.cityM = M; w.cityGroup = group; w.cityFarGroup = farG;
  // the shop signs again once the web font is here (the first drawing used whatever was at hand)
  if (document.fonts && document.fonts.load) document.fonts.load(AR(60)).then(() => { for (const t of SIGNS) t.userData.redraw && t.userData.redraw(); w.signsNew = true; }).catch(() => {});
}
const wall2 = (M) => M.stone[1];

function streetSign(K, M, x, z, name, yaw) {
  K.cyl(M.steel, 0.04, 0.04, 2.8, x, 1.4, z, 6);
  const m = std({ map: ctex(384, 96, (g, W, H) => { g.fillStyle = '#1d4e9e'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, name, W - 40, 56); g.fillText(name, W / 2, H / 2 + 3); }, { wrap: false }), side: THREE.DoubleSide, roughness: 0.5 });
  SIGNS.push(m.map);
  const g = new THREE.PlaneGeometry(1.0, 0.25); g.rotateY(yaw); K.geo(m, g, x, 2.65, z);
}

// Three lights for the cars, a red and a green man for the people: heads on galvanised poles at every corner, a
// countdown beside the main road's. Each set shares its lenses, so switching a whole direction is one material.
function signals(K, M) {
  const lens = (dim, on) => { const m = std({ color: dim, emissive: on, emissiveIntensity: 0, roughness: 0.25 }); m.userData.on = on; return m; };
  const set = () => ({ r: lens(0x3a0d0b, 0xff2a1a), y: lens(0x3a2a08, 0xffa810), g: lens(0x0b2e1a, 0x22ff88) });
  const icon = (walk) => ctex(64, 64, (g, W, H) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H); g.fillStyle = walk ? '#3dff8a' : '#ff3a2a';
    g.beginPath(); g.arc(32, 12, 6, 0, 7); g.fill();
    g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = g.fillStyle; g.beginPath();
    if (walk) { g.moveTo(32, 22); g.lineTo(29, 38); g.moveTo(29, 38); g.lineTo(20, 54); g.moveTo(29, 38); g.lineTo(39, 53); g.moveTo(31, 26); g.lineTo(21, 34); g.moveTo(31, 26); g.lineTo(41, 33); }
    else { g.moveTo(32, 22); g.lineTo(32, 40); g.moveTo(28, 40); g.lineTo(28, 56); g.moveTo(36, 40); g.lineTo(36, 56); g.moveTo(25, 24); g.lineTo(24, 40); g.moveTo(39, 24); g.lineTo(40, 40); }
    g.stroke();
  }, { wrap: false });
  const pedSet = () => { const s = icon(false), w = icon(true); return { stop: std({ map: s, emissiveMap: s, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }), walk: std({ map: w, emissiveMap: w, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }) }; };
  const cdTex = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.4 }); return { c, g: c.getContext('2d'), t, m, v: null }; };
  const sig = { A: set(), B: set(), PA: pedSet(), PB: pedSet(), cdA: cdTex(), cdB: cdTex() };
  const visor = std({ color: 0x151617, roughness: 0.5, side: THREE.DoubleSide });
  const pole = (x, z, h = 3.6) => { K.cyl(M.steel, 0.075, 0.085, h, x, h / 2, z, 10); K.cyl(M.steel, 0.15, 0.17, 0.1, x, 0.05, z, 10); K.sph(M.steel, 0.09, x, h, z, 1, 8); };
  const local = (x, z, yaw) => (mat, geo, lx, ly, lz) => { geo.translate(lx, ly, lz); geo.rotateY(yaw); K.geo(mat, geo, x, 0, z); };
  const head = (x, z, yaw, S, cd, y = 3.0) => {
    const L = local(x, z, yaw);
    L(M.steel, new THREE.BoxGeometry(0.07, 0.07, 0.3), 0, y, 0.15); L(M.steel, new THREE.BoxGeometry(0.07, 0.07, 0.3), 0, y - 0.4, 0.15);
    L(M.white, new THREE.BoxGeometry(0.58, 1.18, 0.012), 0, y, 0.3); L(M.dark, new THREE.BoxGeometry(0.52, 1.12, 0.02), 0, y, 0.31);
    L(M.dark, new THREE.BoxGeometry(0.33, 0.98, 0.22), 0, y, 0.43);
    [['r', 0.31], ['y', 0], ['g', -0.31]].forEach(([k, dy]) => {
      const c = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18); c.rotateX(Math.PI / 2); L(S[k], c, 0, y + dy, 0.545);
      const v = new THREE.CylinderGeometry(0.125, 0.125, 0.2, 12, 1, true, -Math.PI / 2, Math.PI); v.rotateX(-Math.PI / 2); L(visor, v, 0, y + dy + 0.005, 0.64);
    });
    if (cd) { L(M.dark, new THREE.BoxGeometry(0.4, 0.3, 0.12), 0.48, y - 0.28, 0.4); L(cd.m, new THREE.PlaneGeometry(0.34, 0.24), 0.48, y - 0.28, 0.462); }
  };
  const ped = (x, z, yaw, S, y = 2.35) => {
    const L = local(x, z, yaw);
    L(M.steel, new THREE.BoxGeometry(0.06, 0.06, 0.2), 0, y, 0.1); L(M.dark, new THREE.BoxGeometry(0.3, 0.62, 0.18), 0, y, 0.27);
    L(S.stop, new THREE.PlaneGeometry(0.24, 0.24), 0, y + 0.15, 0.362); L(S.walk, new THREE.PlaneGeometry(0.24, 0.24), 0, y - 0.15, 0.362);
  };
  const E = -Math.PI / 2, W = Math.PI / 2, N = Math.PI, So = 0;      // which way a head looks (towards whoever it is for)
  // eastbound: before the line on the kerb and on the median's nose, again after the junction
  pole(14.2, -18.4); head(14.2, -18.4, E, sig.A, sig.cdA); ped(14.2, -18.4, N, sig.PB, 2.2);
  pole(13.2, -25.0); head(13.2, -25.0, E, sig.A, sig.cdA);
  pole(32.6, -18.2, 3.6); head(32.6, -18.2, E, sig.A); head(32.6, -18.2, N, sig.B, null, 2.95);
  // westbound
  pole(37.6, -31.6); head(37.6, -31.6, W, sig.A, sig.cdA); ped(37.6, -31.6, So, sig.PB, 2.2);
  pole(38.2, -25.0); head(38.2, -25.0, W, sig.A, sig.cdA);
  pole(18.6, -31.8); head(18.6, -31.8, W, sig.A); ped(18.6, -31.8, So, sig.PB, 2.2);
  // from the road to the north
  pole(22.2, -39.8); head(22.2, -39.8, N, sig.B, sig.cdB); ped(22.2, -39.8, E, sig.PA, 2.2);
  pole(29.3, -39.8); ped(29.3, -39.8, W, sig.PA, 2.2); head(29.3, -39.8, N, sig.B, null, 3.0);
  // the crossings' far ends: west and east of the main road, and over the top of our lane
  pole(14.4, -32.0); ped(14.4, -32.0, So, sig.PB, 2.2); pole(36.8, -18.2); ped(36.8, -18.2, N, sig.PB, 2.2);
  pole(22.5, -11.2, 2.9); ped(22.5, -11.2, E, sig.PB, 2.3); pole(29.2, -11.2, 2.9); ped(29.2, -11.2, W, sig.PB, 2.3);
  return sig;
}

// Cars parked along the kerbs, merged into the town like the walls: the same bodies as the live ones, a handful of
// paints between them.
function parked(K, w, M) {
  const pal = new Map(), paintOf = (hex) => { if (!pal.has(hex)) pal.set(hex, std({ color: hex, metalness: 0.4, roughness: 0.32, envMapIntensity: 1.4 })); return pal.get(hex); };
  let shared = null;
  const SPOTS = [[27.6, 14.6, 0, 'sedan', 0xf2f2f0], [27.6, 21.4, 0, 'sedan', 0x1d1f22], [27.6, 30.4, 0, 'hatch', 0x8c2a26],
    [27.7, -46, Math.PI, 'sedan', 0xf2f2f0], [6.8, -14.6, Math.PI, 'sedan', 0x2a2d31, true]];
  for (const [x, z, h, kind, col, plot] of SPOTS) {
    if (M.low && kind === 'hatch' && x > 27) continue;
    const car = makeCar(kind, { color: col, low: true, plate: `${10 + Math.floor(Math.random() * 80)}-${10000 + Math.floor(Math.random() * 89999)}` });
    car.group.position.set(x, plot ? 0.01 : ROAD_Y, z); car.group.rotation.y = h; car.group.updateMatrixWorld(true);
    if (!shared) shared = { lens: car.lens.clone(), tail: car.tail.clone() };
    car.group.traverse((o) => {
      if (!o.isMesh || !o.visible || (o.parent && !o.parent.visible)) return;
      let m = o.material;
      if (m === car.paint) m = paintOf(col); else if (m === car.lens) m = shared.lens; else if (m === car.tail) m = shared.tail; else if (m.map && m.map.isCanvasTexture) { if (!shared.plate) shared.plate = m.clone(); m = shared.plate; }
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      const keep = ['position', 'normal', 'uv']; for (const k of Object.keys(g.attributes)) if (!keep.includes(k) && !(k === 'color' && m.vertexColors)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      K.add(m, g);
    });
    car.dispose();
  }
  w.cityPaints = [...pal.values()];
}

// The rest of Amman: hills all round, and on them, as far as the haze lets you see, more white boxes of flats.
function hill(x, z) {
  const dx = x - 11, dz = z - 6, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  if (r < 120) return 0;
  const k = (r - 120) * 0.1 * (0.75 + 0.25 * Math.sin(a * 3 + 1.3) + 0.15 * Math.sin(a * 7 + 0.4));
  const road = Math.min(1, Math.max(0, (Math.abs(z + 25) - 14) / 30));        // (the main road runs out along the valley)
  return k * road;
}
function far(w, group, M) {
  // the hills
  const g = new THREE.PlaneGeometry(1400, 1400, 90, 90); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 11, z = p.getZ(i) + 6, r = Math.hypot(x - 11, z - 6); p.setY(i, r < 118 ? -1 : hill(x, z) - 0.3); }
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, flatMat(0xb3a587, { rough: 1 })); ground.position.set(11, 0, 6); ground.matrixAutoUpdate = false; ground.updateMatrix(); group.add(ground);
  // the houses on them: one draw call; windows from where each face is in the world, some of them lit at night
  const cell = 64, N = 8;
  const winTex = ctex(cell * N, cell * N, (q) => { q.fillStyle = '#e9e1cf'; q.fillRect(0, 0, cell * N, cell * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = i * cell, y = j * cell; q.fillStyle = '#d9cfba'; q.fillRect(x, y + cell - 6, cell, 6); q.fillStyle = Math.random() < 0.2 ? '#cfc5b0' : '#3b4651'; q.fillRect(x + 18, y + 18, 28, 26); } });
  const litTex = ctex(cell * N, cell * N, (q) => { q.fillStyle = '#000'; q.fillRect(0, 0, cell * N, cell * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (Math.random() < 0.38) { q.fillStyle = Math.random() < 0.8 ? '#ffcf8a' : '#cfe0ff'; q.fillRect(i * cell + 18, j * cell + 18, 28, 26); } });
  const mat = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: litTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.9 });
  mat.userData.night = 1.4;
  mat.onBeforeCompile = (sh) => {
    lightPatch(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec4 wp = modelMatrix * instanceMatrix * vec4( position, 1.0 );
        vec3 wn = normalize( mat3( modelMatrix * instanceMatrix ) * normal );
        vec2 cuv = abs( wn.y ) > 0.5 ? vec2( 0.04, 0.02 ) : ( abs( wn.x ) > 0.5 ? vec2( wp.z, wp.y ) : vec2( wp.x, wp.y ) ) / vec2( ${(3.2 * N).toFixed(1)}, ${(3.1 * N).toFixed(1)} );
        #ifdef USE_MAP
        vMapUv = cuv;
        #endif
        #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv = cuv;
        #endif
      }`);
  };
  mat.customProgramCacheKey = () => 'cityfar';
  const count = M.low ? 260 : 560, box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(box, mat, count), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), tints = [0xffffff, 0xf3ecdf, 0xe7dcc6, 0xfaf6ee, 0xdcd0b8];
  let n = 0, guard = 0;
  while (n < count && guard++ < 20000) {
    const r = 92 + Math.pow(rand(), 0.8) * 330, a = rand() * Math.PI * 2, x = 11 + Math.cos(a) * r, z = 6 + Math.sin(a) * r;
    if (x > -66 && x < 84 && z > -82 && z < 72) continue;                              // the town we built by hand
    if (Math.abs(z + 25) < 12 || Math.abs(z - 46) < 7 || (z < -80 && Math.abs(x - 25.7) < 7)) continue;   // the roads that run out of it
    const wd = rr(9, 18), dp = rr(9, 16), fl = 2 + Math.floor(rand() * (r > 200 ? 5 : 4)), h = fl * 3.1 + 1.0, y = hill(x, z) - 0.6;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.round(rand() * 3) * Math.PI / 2 + rr(-0.06, 0.06));
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(wd, h, dp)); inst.setMatrixAt(n, m4); inst.setColorAt(n, col.setHex(pick(tints))); n++;
  }
  inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.frustumCulled = false; group.add(inst);
  w.cityFar = mat;
  // and a minaret or two among them
  const K = new Kit();
  for (const [x, z] of [[-120, -150], [180, -60], [60, 210], [-190, 120]]) { const y = hill(x, z); K.cyl(M.stone[0], 1.0, 1.2, 22, x, y + 11, z, 8); K.cyl(M.stone[0], 1.6, 1.2, 0.6, x, y + 18, z, 8); K.cyl(M.domeMat, 0, 0.95, 2.6, x, y + 23.3, z, 8); K.cyl(M.minaretLight, 1.62, 1.62, 0.1, x, y + 18.4, z, 12); }
  K.build(group);
}

// The time of day for the town: the sky, the haze, and the lights that come on after dark.
export function cityTime(w, tod) {
  const k = tod === 'night' ? 1 : tod === 'evening' ? 0.3 : 0, M = w.cityM;
  if (M) {
    for (const m of M.night) m.emissiveIntensity = (m.userData.night || 1) * k;
    M.pool.opacity = M.pool.userData.night * (tod === 'night' ? 1 : 0); M.roomK.value.set(...{ day: [0.17, 0.17, 0.18], morning: [0.14, 0.13, 0.13], evening: [0.07, 0.055, 0.05], night: [0.0006, 0.0008, 0.0014] }[tod]);
    for (const m of M.glows) m.emissiveIntensity = tod === 'night' ? 1.0 : 0.55;
  }
  if (w.citySigns) for (const m of Object.values(w.citySigns)) if (m.userData.glow) m.emissiveIntensity = tod === 'night' ? 1.1 : m.userData.glow;
  if (w.cityFar) w.cityFar.emissiveIntensity = w.cityFar.userData.night * k;
}

// ================================================================ life: signals, traffic, people
// The junction's cycle: the main road, its amber, all red; the road from the north (and the people over the main
// road and over the top of our lane), its amber, all red.
const CYCLE = [['A', 18], ['Ay', 3], ['AR', 2], ['B', 13], ['By', 3], ['BR', 2]];
const CYCLE_T = CYCLE.reduce((s, [, t]) => s + t, 0);
const KINDS = [['sedan', 0xf2c400, true], ['sedan', 0xf2f2f0], ['hatch', 0xb9bcc0], ['sedan', 0x1d1f22], ['hatch', 0x8c2a26], ['sedan', 0x2f4a6e], ['sedan', 0xf2c400, true], ['hatch', 0xf2f2f0], ['sedan', 0x6b6e72], ['hatch', 0x2c4a3a]];
const LANES = [
  { id: 'eb', dir: 1, z: EB_Z, from: -78, to: 140, stop: STOP_EB },
  { id: 'wb1', dir: -1, z: WB_Z[0], from: 135, to: -80, stop: STOP_WB },
  { id: 'wb2', dir: -1, z: WB_Z[1], from: 135, to: -80, stop: STOP_WB },
];
// the people: who walks where. A route goes from one door to another; 'wait' is the kerb before a crossing (and which
// green man it waits for), 'road' points are on the crossing itself.
const D = {
  E2: [[33.4, 5.5, 'door'], [31.0, 5.5], [29.8, 5.5]], SUPER: [[29.8, -8.5], [32.6, -8.5], [38.0, -8.1, 'door', 'shop']], E3: [[29.8, 20.5], [31.35, 20.5, 'door']],
  NW1: [[-8.75, -17.8], [-8.75, -16.4], [-8.75, -14.0, 'door']], N4: [[39.5, -32.2], [39.5, -34.0, 'door']], N5: [[60, -32.2], [60, -34.0, 'door']],
  MOSQUE: [[11.2, -32.2], [11.2, -34.0], [11.2, -38.0], [10.0, -40.9, 'door']],
};
const arcPts = (cx, cz, r0, r1, a0, a1, n = 6) => { const o = []; for (let i = 1; i < n; i++) { const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; };
const SE_ARC = arcPts(33.6, -14, 3.8, 3.8, Math.PI, Math.PI * 1.5);
const NE_ARC = arcPts(33.6, -36, 3.8, 3.8, Math.PI / 2, Math.PI);          // (from the main road round into the road north)
const NW_ARC = arcPts(17.85, -36, 3.8, 3.8, 0, Math.PI / 2);               // (from the road north round on to the main road)
const SW_ARC = arcPts(17.85, -14, 3.8, 4.65, -Math.PI / 2, 0);
const rev = (a) => a.slice().reverse();
const ROUTES = {
  shopper: [...D.E2, [29.8, -8.5], ...D.SUPER],
  mother: [[31.35, 20.5, 'door'], [29.8, 20.5], ...D.SUPER],
  commuter: [...rev(D.N4), [33.6, -32.2], ...rev(NE_ARC), [29.8, -36], [29.8, -37.6, 'wait', 'PA', -Math.PI / 2], [25.7, -37.6, 'road'], [21.65, -37.6], [21.65, -36], ...NW_ARC, [17.85, -32.2], [16.4, -32.2, 'wait', 'PB', 0], [16.4, -25, 'road'], [16.4, -17.8], ...D.NW1],
  teen: [...rev(D.NW1), [17.85, -17.8], ...SW_ARC, [22.5, -14], [22.5, -12.5, 'wait', 'PB', Math.PI / 2], [25.7, -12.5, 'road'], [29.8, -12.5], ...D.E3],
  oldman: [...rev(D.N5), [33.6, -32.2], ...rev(NE_ARC), [29.8, -36], [29.8, -37.6, 'wait', 'PA', -Math.PI / 2], [25.7, -37.6, 'road'], [21.65, -37.6], [21.65, -36], ...NW_ARC, [17.85, -32.2], ...D.MOSQUE],
};
// a route walked back the other way: its waits sit at the other kerb, looking the other way
function reverseRoute(r) {
  const out = [];
  for (let i = r.length - 1; i >= 0; i--) {
    const p = r[i];
    if (p[2] === 'wait') { out.push([p[0], p[1]]); continue; }
    if (p[2] === 'road') { out.push(p); continue; }
    out.push([p[0], p[1], p[2]]);
  }
  // the kerb on the far side becomes the waiting place
  for (let i = 0; i < out.length; i++) if (out[i][2] === 'road') { const fwd = r.find((q) => q[2] === 'wait' && Math.abs(q[0] - out[i][0]) + Math.abs(q[1] - out[i][1]) < 9.5); const k = i - 1; if (fwd && out[k]) { out[k] = [out[k][0], out[k][1], 'wait', fwd[3], fwd[4] + Math.PI]; } }
  return out;
}
const WHO = [
  // [route, model, walk speed, top, bottom, low-mode too, at night too]
  ['shopper', 'aunt', 1.1, 0x4a3b5c, 0x2a2a2e, true, true],
  ['commuter', 'uncle', 1.3, 0xdfe6ee, 0x2b2f36, true, false],
  ['teen', 'big', 1.35, 0xb8352e, 0x30405e, false, true],
  ['mother', 'aunt', 1.05, 0x2f4f63, 0x1f2124, false, false],
  ['oldman', 'uncle', 0.8, 0xe9e4d8, 0x5a5348, false, true],
];

export class City {
  constructor(game) {
    this.g = game; this.w = game.world; this.low = this.w.low;
    this.t = 0; this.ph = null; this.flash = 0; this.cars = []; this.side = []; this.peds = []; this.keeper = null;
    this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.v3 = new THREE.Vector3(); this.tod = null;
    this.spawnT = { eb: 1, wb1: 2, wb2: 4, side: 12 };
    try { this.makeCars(); } catch (e) { console.warn('city cars', e); }
    try { this.makePeople(); } catch (e) { console.warn('city people', e); }
    // a few cars already on the road when the day starts
    for (let i = 0; i < 260; i++) this.traffic(0.25, false, true);
  }
  reset() { this.t = Math.random() * CYCLE_T; }

  // ---------- the signals
  phase() { let t = this.t % CYCLE_T; for (const [ph, d] of CYCLE) { if (t < d) return { ph, into: t, left: d - t }; t -= d; } return { ph: 'A', into: 0, left: 1 }; }
  mainState() { const ph = this.phase().ph; return ph === 'A' ? 'g' : ph === 'Ay' ? 'y' : 'r'; }
  sideState() { const ph = this.phase().ph; return ph === 'B' ? 'g' : ph === 'By' ? 'y' : 'r'; }
  // the green man: 'walk', 'flash' (finish crossing, do not start) or 'stop'
  pedState(which) { const { ph, into } = this.phase(); const mine = which === 'PB' ? 'B' : 'A', walk = which === 'PB' ? 8 : 10, end = which === 'PB' ? 11.5 : 14; return ph === mine ? (into < walk ? 'walk' : into < end ? 'flash' : 'stop') : 'stop'; }
  // seconds until the main road goes green (or until its green ends)
  countdown(main) {
    const { ph, left } = this.phase(); const i = CYCLE.findIndex(([p]) => p === ph);
    const mine = main ? 'A' : 'B';
    if (ph === mine) return { n: Math.ceil(left), g: true };
    let s = left; for (let k = 1; k < CYCLE.length; k++) { const [p, d] = CYCLE[(i + k) % CYCLE.length]; if (p === mine) break; s += d; }
    return { n: Math.ceil(s), g: false };
  }
  signals(dt) {
    const S = this.w.citySig; if (!S) return;
    this.flash = (this.flash + dt) % 1;
    const set = (L, st) => { for (const k of ['r', 'y', 'g']) { const on = k === st; L[k].emissiveIntensity = on ? 3.2 : 0; } };
    set(S.A, this.mainState()); set(S.B, this.sideState());
    for (const k of ['PA', 'PB']) { const st = this.pedState(k), L = S[k]; L.walk.emissiveIntensity = st === 'walk' || (st === 'flash' && this.flash < 0.5) ? 2.4 : 0.05; L.stop.emissiveIntensity = st === 'stop' ? 2.4 : 0.05; }
    for (const [cd, main] of [[S.cdA, true], [S.cdB, false]]) {
      const c = this.countdown(main), key = c.n + (c.g ? 'g' : 'r');
      if (cd.v === key) continue; cd.v = key;
      const g = cd.g; g.fillStyle = '#050505'; g.fillRect(0, 0, 128, 64); g.fillStyle = c.g ? '#33ff88' : '#ff3322'; g.font = 'bold 52px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(Math.min(99, c.n)).padStart(2, '0'), 64, 35); cd.t.needsUpdate = true;
    }
  }

  // ---------- what drives down our lane (the visitors' car, the trucks, the scooter): how fast it may go here
  // s: its place along the way in (see lanePos); X its line; a how hard it brakes; v how fast it is going now
  laneCap(s, X, vmax, a = 2.5, v = 0) {
    const R = X - CX, aIn = Z_IN - R * Math.PI / 2, vc = Math.min(vmax, 4.2);
    let cap = s < aIn ? vmax * 1.5 : vmax;
    if (s < Z_IN) cap = Math.min(cap, Math.sqrt(vc * vc + 2 * a * Math.max(0, aIn - s)));
    if (s < Z_OUT + R * Math.PI / 2) cap = Math.min(cap, Math.sqrt(vc * vc + 2 * a * Math.max(0, Z_OUT - s)));
    // its light at the corner: wait behind the line at red, and at amber when there is room to stop
    const stop = aIn - (CX - STOP_EB) - 2.4;
    if (s < stop + 0.05) {
      const st = this.mainState(), room = stop - s;
      if (st === 'r' || (st === 'y' && room > v * v / (2 * 3.5) + 0.5)) cap = Math.min(cap, Math.sqrt(2 * a * Math.max(0, room)));
    }
    // you, standing in the road
    const me = this.g.player; if (me && me.level === 'ground' && me.x > 22.75 && Math.abs(me.x - X) < 1.7 && s > Z_IN - 2 && s < me.z - 1) { const room = me.z - 3.6 - s; cap = Math.min(cap, Math.sqrt(2 * a * Math.max(0, room))); if (room < 1.5 && this.t > (this.honkT || 0)) { this.honkT = this.t + 4; sfx.honk({ x: X, y: 0.7, z: s }, 0.5); } }
    // people on the crossing over the top of the lane: wait for them
    if (s > stop && s < -15.0 && this.peds.some((p) => p.crossing === 'lane')) cap = Math.min(cap, Math.sqrt(2 * a * Math.max(0, -15.0 - s)));
    return cap;
  }
  // something of ours is about to come round the corner or is on the crossing at the top of the lane
  laneBusy() {
    for (const m of [this.g.street, this.g.delivery, this.g.vendors]) {
      if (!m) continue; const s = m.car ? m.car.z : m.z;
      if (s != null && m.busy !== false && s > -40 && s < -9 && (m.state === 'arriving' || m.state === 'ride' || m.state === 'coming')) return true;
    }
    return false;
  }

  // ---------- traffic on the main road
  makeCars() {
    const n = this.low ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const [kind, color, taxi] = KINDS[i % KINDS.length];
      const car = makeCar(kind, { color, low: this.low, taxi, plate: `${10 + Math.floor(Math.random() * 80)}-${10000 + Math.floor(Math.random() * 89999)}` });
      car.group.visible = false; this.g.scene.add(car.group);
      this.cars.push({ car, on: false, lane: null, x: 0, z: 0, v: 0, L: car.L || 4.2, vd: rnd(8.5, 11.5), id: i });
    }
  }
  seenAt(x, y, z) {
    const cam = this.g.camera, d = cam.position.distanceTo(this.v3.set(x, y, z));
    if (d > 150) return false;
    return this.fr.containsPoint(this.v3) && d < 150;
  }
  traffic(dt, show, warm) {
    // spawn into each lane when there is room, and only where nobody is looking
    for (const L of LANES) {
      this.spawnT[L.id] -= dt; if (this.spawnT[L.id] > 0) continue;
      const free = this.cars.find((c) => !c.on); if (!free) break;
      const near = this.cars.some((c) => c.on && c.lane === L && Math.abs(c.x - L.from) < 16);
      if (near || (!warm && this.seenAt(L.from, 1, L.z))) { this.spawnT[L.id] = 0.6; continue; }
      Object.assign(free, { on: true, lane: L, x: L.from, z: L.z, v: free.vd * 0.8, h: L.dir > 0 ? Math.PI / 2 : -Math.PI / 2, brake: false });
      this.spawnT[L.id] = rnd(4, 13) * (this.g.world.dark ? 1.8 : 1);
    }
    // a car now and then out of the road to the north, turning right on to the main road on its green
    this.spawnT.side -= dt;
    if (this.spawnT.side <= 0 && this.side.length < 2) {
      const free = this.cars.find((c) => !c.on);
      if (free && (warm || !this.seenAt(SIDE_X, 1, -80))) { Object.assign(free, { on: true, lane: null, side: true, s: -80, x: SIDE_X, z: -80, v: 6, h: 0 }); this.side.push(free); this.spawnT.side = rnd(25, 60); }
      else this.spawnT.side = 2;
    }
    const mainSt = this.mainState(), sideSt = this.sideState();
    // the lanes: keep your distance (the car in front, or the line at a red light), and go at your own pace
    for (const L of LANES) {
      const list = this.cars.filter((c) => c.on && c.lane === L).sort((a, b) => (b.x - a.x) * L.dir);
      for (let i = 0; i < list.length; i++) {
        const c = list[i], lead = list[i - 1], u = c.x * L.dir, front = u + c.L / 2;
        let gap = Infinity, dv = 0;
        if (lead) { gap = lead.x * L.dir - lead.L / 2 - front; dv = c.v - lead.v; }
        const line = L.stop * L.dir;
        if (front < line + 0.2 && mainSt !== 'g') { const room = line - 0.6 - front; if (mainSt === 'r' || room > c.v * c.v / (2 * 3.5) + 1) { if (room < gap) { gap = room; dv = c.v; } } }
        // the junction itself: never on top of something of ours that is turning in from the kerb lane, or of a car from the north
        const s0 = 2.2, T = 1.25, aM = 1.6, b = 3.2, want = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(aM * b)));
        let acc = aM * (1 - Math.pow(c.v / c.vd, 4) - (gap < Infinity ? Math.pow(want / Math.max(0.1, gap), 2) : 0));
        acc = Math.max(-7, acc); c.v = Math.max(0, c.v + acc * dt); if (gap < 0.25) c.v = 0;
        c.x += c.v * dt * L.dir; c.brake = acc < -0.6 || c.v < 0.2;
        if ((c.x - L.to) * L.dir > 0 && (warm || !this.seenAt(c.x, 1, c.z) || (c.x - L.to) * L.dir > 60)) { c.on = false; c.car.group.visible = false; }
      }
    }
    // the ones from the north: down to their line, round the corner when it is green and the kerb lane is clear
    for (const c of this.side.slice()) {
      const stopS = STOP_SB - 2.4, R = SIDE_X - CX, arc0 = -36, q = R * Math.PI / 2;
      const ahead = this.side.find((o) => o !== c && o.s > c.s);
      let cap = Math.min(9, Math.sqrt(4.2 * 4.2 + 2 * 2.5 * Math.max(0, arc0 - c.s)));
      if (c.s < stopS + 0.05) {
        const room = stopS - c.s, clear = !this.cars.some((o) => o.on && o.lane === LANES[2] && o.x > 10 && o.x < 34);
        if (sideSt === 'r' || (sideSt === 'y' && room > c.v * c.v / 7 + 0.5) || !clear) cap = Math.min(cap, Math.sqrt(2 * 2.5 * Math.max(0, room)));
      }
      if (ahead) cap = Math.min(cap, Math.sqrt(2 * 2.5 * Math.max(0, ahead.s - ahead.L - 2.5 - c.s)));
      const was = c.v; c.v = Math.max(0, Math.min(cap, c.v + 1.8 * dt)); c.brake = c.v < was - 0.01 || c.v < 0.2;
      c.s += c.v * dt;
      if (c.s < arc0) { c.x = SIDE_X; c.z = c.s; c.h = 0; }
      else if (c.s < arc0 + q) { const f = (c.s - arc0) / R; c.x = CX + R * Math.cos(f); c.z = arc0 + R * Math.sin(f); c.h = -f; }
      else { c.side = false; c.lane = LANES[2]; c.x = CX - (c.s - arc0 - q); c.z = WB_Z[1]; c.h = -Math.PI / 2; this.side.splice(this.side.indexOf(c), 1); }
    }
    if (warm) return;
    const night = this.w.dark;
    for (const c of this.cars) {
      if (!c.on) continue;
      const gp = c.car.group;
      gp.visible = show; if (!show) continue;
      const z = c.lane ? c.lane.z : c.z, h = c.lane ? (c.lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : c.h;
      const dx = c.x - gp.position.x, dz = z - gp.position.z;
      gp.position.set(c.x, ROAD_Y, z); gp.rotation.y = h; c.car.roll(Math.hypot(dx, dz) < 5 ? Math.hypot(dx, dz) : 0);
      if (c.lit !== night) { c.lit = night; c.car.lights(night); }
      if (c.br !== c.brake) { c.br = c.brake; c.car.brake(c.brake); }
    }
  }

  // everybody you could walk into out there
  bodies() { const o = []; for (const P of this.peds) if (P.c.visible) { o.push(P.c.pos); if (P.child) o.push(P.child.pos); } if (this.abed) o.push(this.abed.char.pos); return o; }

  // ---------- the people
  makePeople() {
    const night = () => this.w.dark;
    for (const [route, model, speed, top, bottom, lowToo, nightToo] of WHO) {
      if (this.low && !lowToo) continue;
      const c = this.person(model, top, bottom); if (!c) continue;
      const fwd = ROUTES[route], back = reverseRoute(fwd);
      const P = { c, route, fwd, back, path: fwd, i: 0, speed, nightToo, inside: rnd(2, 30), state: 'in', female: model === 'aunt', crossing: null, night };
      if (route === 'mother') { P.child = this.person('kid', 0xe6b54a, 0x3a5a8a); }
      this.peds.push(P);
    }
    // Abu al-Abd behind his counter: somebody who can talk to you
    const a = this.person('uncle', 0x7a8f6a, 0x3d3a36);
    if (a) { a.place(33.7, -5.5, Math.PI); a.root.rotation.y = Math.PI; a.play('m_idle_neutral_01', { fade: 0 }); const g = this.g; this.abed = { char: a, key: 'abed', talkUntil: 0, get x() { return a.pos.x; }, get z() { return a.pos.z; }, get talking() { return g.now < this.talkUntil; } }; }
    // and an old friend of his on the chair outside
    const seat = this.w.citySeat;
    if (seat) { const k = this.person('uncle', 0xf0ece2, 0x3d3a36); if (k) { this.keeper = k; k.place(seat.x, seat.z, seat.h); k.pos.y = 0.0; k.play('m_sit_chair_idle_neutral_01', { fade: 0 }); } }
  }
  person(model, top, bottom) {
    const src = A.models[model]; if (!src || !A.avatars[model]) return null;
    const key = 'city_' + model + '_' + (this.nKey = (this.nKey || 0) + 1);
    const m = cloneSkinned(src);
    m.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((q) => q.clone()) : o.material.clone(); });
    A.models[key] = m; A.avatars[key] = A.avatars[model];
    const c = new Character(key);
    try { const o = new Outfit(c); if (o.ok) { o.U.oTop.value.setHex(top); o.U.oBot.value.setHex(bottom); o.U.oMix.value.set(1, 1, 0, 0); } } catch (e) { /* plain clothes, then */ }
    c.visible = false; c.root.visible = false; this.g.scene.add(c.root);
    return c;
  }
  walkers(dt, show) {
    const night = this.w.dark;
    for (const P of this.peds) {
      const c = P.c;
      if (P.state === 'in') {                          // indoors, for a while
        const sh = P.path[0][3] === 'shop' && P.was;         // (in the shop you can see them choosing)
        c.visible = !!sh && show; if (P.child) P.child.visible = !!sh && show;
        if (sh) { c.heading = Math.PI / 2 + Math.sin(this.t * 0.3) * 0.5; this.idle(P); }
        P.inside -= dt; if (P.inside > 0 || (night && !P.nightToo)) continue;
        const start = P.path[0]; if (show && this.seenAt(start[0], 1, start[1]) && Math.random() < 0.5) { P.inside = 0.5; }
        P.i = 1; P.state = 'walk'; if (!sh) c.place(start[0], start[1], 0); c.pos.y = 0; P.was = false; continue;
      }
      const tgt = P.path[P.i];
      if (!tgt) { P.state = 'in'; P.inside = rnd(15, 45); P.path = P.path === P.fwd ? P.back : P.fwd; continue; }
      const kind = tgt[2], from = P.path[P.i - 1];
      // waiting at the kerb for the green man (and for anything of ours coming round into the lane)
      if (kind === 'wait' && P.at === P.i) {
        const st = this.pedState(tgt[3]), lane = Math.abs(tgt[1] + 12.5) < 0.3;
        c.heading = tgt[4]; this.idle(P);
        if (st === 'walk' && this.phase().into > 1.0 && !(lane && this.laneBusy())) { P.at = -1; P.i++; P.crossing = lane ? 'lane' : 'main'; }
        continue;
      }
      // keep to the right of the pavement (so two people meeting pass each other), straight into a doorway
      const dx0 = tgt[0] - from[0], dz0 = tgt[1] - from[1], l0 = Math.hypot(dx0, dz0) || 1, off = kind === 'door' || (from[2] === 'door') ? 0 : 0.42;
      const tx = tgt[0] - dz0 / l0 * off, tz = tgt[1] + dx0 / l0 * off;
      const dx = tx - c.pos.x, dz = tz - c.pos.z, d = Math.hypot(dx, dz);
      let v = P.speed;
      for (const o of this.peds) { if (o === P || o.state !== 'walk') continue; const ox = o.c.pos.x - c.pos.x, oz = o.c.pos.z - c.pos.z, along = (ox * dx + oz * dz) / (d || 1), side = Math.abs(ox * dz - oz * dx) / (d || 1); if (along > 0 && along < 1.3 && side < 0.55) v = Math.min(v, o.speed * 0.9); }
      { const q = this.g.player, ox = q.x - c.pos.x, oz = q.z - c.pos.z, along = (ox * dx + oz * dz) / (d || 1), side = Math.abs(ox * dz - oz * dx) / (d || 1); if (q.x > 21.9 && q.level === 'ground' && along > 0 && along < 1.0 && side < 0.5) { this.idle(P); c.look = q.char.headPos(this.v4 || (this.v4 = new THREE.Vector3())); continue; } c.look = null; }      // (after you)
      const step = v * dt;
      if (d <= step + 0.02) {
        c.pos.x = tx; c.pos.z = tz; P.i++;
        if (kind === 'wait') { P.at = P.i - 1; P.i--; }
        if (from && from[2] === 'road' || kind === 'road') { /* still on the crossing */ } else P.crossing = null;
        if (kind === 'door' && P.i >= P.path.length) { P.state = 'in'; P.was = true; P.inside = rnd(18, 50); P.path = P.path === P.fwd ? P.back : P.fwd; }
      } else { c.pos.x += dx / d * step; c.pos.z += dz / d * step; c.heading = Math.atan2(dx, dz); }
      // down off the kerb on to the crossing, and up again
      const onRoad = kind === 'road' || (from && from[2] === 'road' && P.i < P.path.length);
      c.pos.y += ((onRoad ? ROAD_Y : 0) - c.pos.y) * Math.min(1, dt * 8);
      const anim = P.female ? 'f_walk_neutral_01' : 'm_walk_neutral_01', info = A.clips.get(anim, c.pelvis);
      c.play(anim, { speed: Math.max(0.5, v / ((info.speed || 1.3) * c.scale)), fade: 0.25 });
      c.visible = show;
      if (P.child) this.follow(P, dt, show);
    }
    if (this.keeper) this.keeper.visible = show;
  }
  idle(P) { const c = P.c; c.play(P.female ? 'f_idle_neutral_01' : 'm_idle_neutral_01', { fade: 0.3 }); if (P.child) { P.child.play('m_idle_neutral_01', { fade: 0.3 }); } }
  // the little one keeps to his mother's side
  follow(P, dt, show) {
    const m = P.c, k = P.child, h = m.heading, tx = m.pos.x - Math.cos(h) * 0.55 - Math.sin(h) * 0.15, tz = m.pos.z + Math.sin(h) * 0.55 - Math.cos(h) * 0.15;
    const dx = tx - k.pos.x, dz = tz - k.pos.z, d = Math.hypot(dx, dz);
    if (d > 3) { k.pos.x = tx; k.pos.z = tz; } else { k.pos.x += dx * Math.min(1, dt * 4); k.pos.z += dz * Math.min(1, dt * 4); }
    k.pos.y = m.pos.y; k.heading = h; k.visible = show;
    const info = A.clips.get('m_walk_neutral_01', k.pelvis); k.play('m_walk_neutral_01', { speed: Math.max(0.6, P.speed * 1.05 / ((info.speed || 1.1) * k.scale)), fade: 0.25 });
  }

  // the street going about its business while nobody plays (behind the menu)
  ambient(dt, cam, show) {
    this.t += dt; this.signals(dt); this.g.now += dt; cam.updateMatrixWorld(); this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m4); this.traffic(dt, show, false);
    for (const c of [this.keeper, this.abed && this.abed.char]) if (c) { c.visible = show; c.look = null; c.update(show ? dt : 0); }
    if (this.g.player) return; this.g.player = { x: 0, z: 0, level: 'roof', char: { pos: { x: 0, z: 0, y: 9 } } }; this.walkers(dt, show); this.g.player = null; if (show) for (const P of this.peds) { if (P.c.visible) P.c.update(dt); if (P.child && P.child.visible) P.child.update(dt); }
  }

  // ---------- each frame
  update(dt) {
    this.t += dt; this.signals(dt);
    const g = this.g, p = g.player, cam = g.camera;
    cam.updateMatrixWorld(); this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m4);
    // nobody sees the street from inside the house: then it all keeps going without being drawn
    const show = g.showOut = p.level !== 'ground' || p.char.pos.x > 15.9 || cam.position.x > 16 || cam.position.y > 3.3 || (g.street && g.street.pipOn);
    if (this.w.cityFarGroup) this.w.cityFarGroup.visible = show;
    this.traffic(dt, show, false);
    this.walkers(dt, show);
    if (show) { for (const P of this.peds) { if (P.c.visible) P.c.update(dt); if (P.child && P.child.visible) P.child.update(dt); } if (this.keeper) this.keeper.update(dt); }
    const ab = this.abed; if (ab && show) {
      const near = Math.hypot(p.x - ab.x, p.z - ab.z) < 7 && p.x > 31; ab.char.look = near ? p.char.headPos(this.v5 || (this.v5 = new THREE.Vector3())) : null; ab.char.talk = 0;
      if (ab.talking && !ab.ges) { ab.ges = true; ab.char.overlay(Math.random() < 0.5 ? 'm_gestic_talk_neutral_01' : 'm_gestic_talk_excited_01', { mask: 'upper' }); } else if (!ab.talking && ab.ges) { ab.ges = false; ab.char.overlay(null); }
      ab.char.update(dt);
    }
  }
}
