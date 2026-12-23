// Things that grow: crowns made of real leaves (drawn once on a small sheet, then hung by the hundred on cards that all
// face out from the middle of the crown, so it lights like one soft mass) and a breeze through them.
import * as THREE from 'three';
import { patch, U } from './light.js';

const rng = (seed) => { let s = seed * 16807 % 2147483647 || 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
function sheet(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  // colour bled under the edges, so leaves do not get a dark rim when they are far away
  const im = g.getImageData(0, 0, size, size), d = im.data; let r = 0, gr = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 20) { d[i] = r / n; d[i + 1] = gr / n; d[i + 2] = b / n; d[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}
function leaf(g, x, y, a, L, W, col, vein = 'rgba(255,255,220,0.28)') {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -W, L * 0.75, -W * 0.8, L, 0); g.bezierCurveTo(L * 0.75, W * 0.8, L * 0.25, W, 0, 0); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.13)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, W, L * 0.75, W * 0.8, L, 0); g.closePath(); g.fill();
  if (vein) { g.strokeStyle = vein; g.lineWidth = Math.max(1, W * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0); g.stroke(); } g.restore();
}
const twigs = (cols, { n = 30, L = 0.19, W = 0.055, tw = 5, stem = '#5d4a30', seed = 3 } = {}) => (g, S) => {
  const r = rng(seed); g.lineCap = 'round';
  for (let k = 0; k < tw; k++) {
    const a0 = -Math.PI / 2 + (k / (tw - 1) - 0.5) * 2.7, x0 = S / 2, y0 = S * 0.62, len = S * (0.30 + r() * 0.12), bend = (r() - 0.5) * 0.8;
    g.strokeStyle = stem; g.lineWidth = S * 0.008; g.beginPath(); g.moveTo(x0, y0); const px = (t) => x0 + Math.cos(a0 + bend * t) * len * t, py = (t) => y0 + Math.sin(a0 + bend * t) * len * t + len * 0.22 * t * t; for (let t = 0; t <= 1; t += 0.1) g.lineTo(px(t), py(t)); g.stroke();
    const m = Math.round(n / tw); for (let i = 0; i < m; i++) { const t = 0.18 + 0.82 * (i / (m - 1)), s = i % 2 ? 1 : -1, a = a0 + bend * t + s * (0.55 + r() * 0.55) * (i === m - 1 ? 0.1 : 1); leaf(g, px(t), py(t), a, S * L * (0.75 + r() * 0.45), S * W * (0.8 + r() * 0.4), cols[Math.floor(r() * cols.length)]); }
  }
};
function material(tex, { rough = 0.6, sway = 0.03, color = 0xffffff, glow = 0.35, test = 0.42 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, color, alphaTest: test, roughness: rough, metalness: 0, side: THREE.FrontSide }); m.alphaToCoverage = true; m.userData.uvSize = 1;
  m.onBeforeCompile = (sh) => {
    patch(sh); sh.uniforms.leafT = U.giTime;
    sh.vertexShader = 'uniform float leafT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 w = position; float g = sin( leafT * 0.7 + w.x * 0.21 + w.z * 0.17 ) * 0.5 + 0.7; transformed += vec3( sin( leafT * 1.9 + w.x * 2.1 + w.y * 1.3 ), sin( leafT * 2.6 + w.z * 3.1 ) * 0.4, cos( leafT * 1.6 + w.z * 2.3 + w.y ) ) * ${sway.toFixed(3)} * g; }`);
    // the sun through a leaf
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_SUN_LIGHTS > 0
      { vec3 L = sunLights[ 0 ].direction; float b = pow( max( dot( -L, geometryViewDir ), 0.0 ), 3.0 ) * ${glow.toFixed(2)} + ${(glow * 0.3).toFixed(2)} * max( -dot( normal, L ), 0.0 ); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 1.1, 1.15, 0.5 ) * sunLights[ 0 ].color * b * 0.32 * giLeafSun; }
      #endif`).replace('void main() {', 'float giLeafSun = 1.0;\nvoid main() {');
  };
  m.customProgramCacheKey = () => 'leaf' + sway + glow; return m;
}
let M = null;
export function leaves() {
  if (M) return M;
  M = {
    ficus: material(sheet(256, twigs(['#3f7d2c', '#4f9435', '#356b27', '#64a63f', '#477f30'], { n: 34, L: 0.17, W: 0.062 }))),
    citrus: material(sheet(256, twigs(['#2f7327', '#3f8c30', '#286322', '#57a03a'], { n: 26, L: 0.21, W: 0.066, tw: 4, seed: 9 })), { rough: 0.38 }),
    olive: material(sheet(256, twigs(['#7d8f62', '#93a27a', '#68794f', '#a8b38f'], { n: 44, L: 0.17, W: 0.026, tw: 5, stem: '#6d6250', seed: 5 })), { rough: 0.7 }),
    pine: material(sheet(256, (g, S) => { const r = rng(4); g.lineCap = 'round'; for (let k = 0; k < 9; k++) { const x = S * (0.2 + r() * 0.6), y = S * (0.25 + r() * 0.55); for (let i = 0; i < 46; i++) { const a = r() * 6.283, L = S * (0.10 + r() * 0.10); g.strokeStyle = ['#2f5a2b', '#3f6f33', '#264a25', '#557f3c'][i % 4]; g.lineWidth = S * 0.009; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * 0.8 - L * 0.2); g.stroke(); } } }), { rough: 0.85 }),
    flower: material(sheet(256, (g, S) => { twigs(['#3f7d2c', '#4f9435'], { n: 14, L: 0.13, W: 0.05, seed: 8 })(g, S); const r = rng(6); for (let i = 0; i < 40; i++) { const x = S * (0.2 + r() * 0.6), y = S * (0.2 + r() * 0.6), a = r() * 6.28; for (let k = 0; k < 3; k++) leaf(g, x, y, a + k * 2.09, S * 0.062, S * 0.034, ['#d6277f', '#e8489a', '#b81a68', '#f06ab0'][Math.floor(r() * 4)], 'rgba(255,220,240,0.4)'); g.fillStyle = '#fff2c8'; g.beginPath(); g.arc(x, y, S * 0.007, 0, 7); g.fill(); } }), { glow: 0.5 }),
    hedge: material(sheet(256, twigs(['#3c6f2b', '#4d8736', '#2f5c24'], { n: 60, L: 0.09, W: 0.036, tw: 6, seed: 12 })), { sway: 0.008 }),
    frond: material(sheet(256, (g, S) => { g.strokeStyle = '#8a8a4a'; g.lineWidth = S * 0.012; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 0); g.stroke(); const r = rng(2); for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const t = i / 44, y = S * (1 - t * 0.98), L = S * 0.47 * Math.sin(Math.min(1, t * 2.4 + 0.18) * 1.57) * (1 - t * 0.55); leaf(g, S / 2, y, s > 0 ? -0.62 - r() * 0.12 : Math.PI + 0.62 + r() * 0.12, L, S * 0.0115, ['#5d8f38', '#6fa044', '#4d7c30'][i % 3], null); } }), { sway: 0.05, rough: 0.5 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x6b5842, roughness: 1 }), grass: null,
  };
  return M;
}

// cards hung through a crown. blobs: [x, y, z, r] balls it is made of; size: of one card
export function crown(blobs, count, size, seed = 1) {
  const r = rng(seed), P = [], N = [], T = [], V = (x, y, z) => new THREE.Vector3(x, y, z), tot = blobs.reduce((s, b) => s + b[3] ** 2, 0);
  let cx = 0, cy = 0, cz = 0, w = 0; for (const b of blobs) { cx += b[0] * b[3]; cy += b[1] * b[3]; cz += b[2] * b[3]; w += b[3]; } const C = V(cx / w, cy / w - blobs[0][3] * 0.35, cz / w);
  for (const b of blobs) {
    const n = Math.max(3, Math.round(count * b[3] ** 2 / tot));
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + r() * 0.6, q = Math.sqrt(1 - y * y), rad = b[3] * (0.62 + r() * 0.42), d = V(Math.cos(a) * q, y * 0.92, Math.sin(a) * q), p = V(b[0], b[1], b[2]).addScaledVector(d, rad);
      const nrm = p.clone().sub(C).normalize().lerp(d, 0.35).normalize(), s = size * (0.75 + r() * 0.5);
      const f = d.clone().add(V((r() - 0.5) * 1.3, (r() - 0.5) * 1.3 + 0.25, (r() - 0.5) * 1.3)).normalize(), up = V(0, 1, 0).applyAxisAngle(f, (r() - 0.5) * 2.4), X = up.cross(f).normalize(), Y = f.clone().cross(X);
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + (X.x * u + Y.x * v) * s / 2, p.y + (X.y * u + Y.y * v) * s / 2, p.z + (X.z * u + Y.z * v) * s / 2, (u + 1) / 2, (v + 1) / 2]);
      for (const o of [[0, 1, 2, 0, 2, 3], [2, 1, 0, 3, 2, 0]]) for (const k of o) { P.push(c[k][0], c[k][1], c[k][2]); N.push(nrm.x, nrm.y, nrm.z); T.push(c[k][3], c[k][4]); }
    }
  }
  return geo(P, N, T);
}
const geo = (P, N, T) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); return g; };
// a palm's crown: arching fronds, the old ones hanging
export function palmCrown(x, y, z, n, len, seed) {
  const r = rng(seed), P = [], N = [], T = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 * 2.0 + r() * 0.4, up = 1.05 - (i / n) * 1.35 + r() * 0.15, L = len * (0.85 + r() * 0.3), ca = Math.cos(a), sa = Math.sin(a), W = 0.42, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, h = Math.cos(up) * 0, el = up - t * 1.5; void h; const px = pts.length ? pts[k - 1][0] + Math.cos(el) * L / 5 : 0.08, py = pts.length ? pts[k - 1][1] + Math.sin(el) * L / 5 : 0.05; pts.push([px, py, t]); }
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
      const q = (j, e) => { const [d, h, t] = pts[j]; return [x + ca * d - sa * W * e, y + h - Math.abs(e) * 0.16, z + sa * d + ca * W * e, 0.5 + e * 0.5, t]; }, A = q(k, 0), B = q(k + 1, 0), C = q(k + 1, s), D = q(k, s), o = s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
      for (const l of [o, [...o].reverse()]) for (const v of l) { P.push(v[0], v[1], v[2]); const nx = ca * 0.35, nz = sa * 0.35; N.push(nx, 0.88, nz); T.push(v[3], v[4]); }
    }
  }
  return geo(P, N, T);
}
// trunk and limbs: a tapered tube through points
export function limb(pts, r0, r1, seg = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(4, pts.length * 3), g = new THREE.TubeGeometry(c, n, 1, seg), p = g.attributes.position, q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const r = r0 + (r1 - r0) * (i / n); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } }
  return g.toNonIndexed();
}
