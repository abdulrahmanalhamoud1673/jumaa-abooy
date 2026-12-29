// Clothes as cloth, not cut-outs. Every piece is made of lengths of fabric closed all round: held at the top, they hang in folds
// that start at nothing and deepen towards the hem, darker in the valleys; a seam is a thin dark row. Crumpled, the same pieces are
// what lies on the floor. Origin: the middle of the top edge, front towards +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const G = (x, w) => Math.exp(-(x * x) / (w * w)), sp = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p), mix = (a, b, t) => a + (b - a) * t;
const wave = (u, y, k, ph) => Math.sin(k * u + ph + y * 2.3) * 0.6 + Math.sin(k * 1.83 * u - ph * 1.7 + y * 4.1) * 0.4;
const NECK = (u) => 0.0035 + 0.032 * G(u, 0.075), DROP = (u, front, low) => (front ? 0.05 * low : 0.012) * G(u, 0.062);

// one length of cloth. rows, from the top: [x, y, half width, half depth, shade, how open the neck is, across x, across y]
function piece(rows, { seg = 24, fold = 0.012, k = 24, ph = 0, low = 1, paint = null } = {}) {
  const R = rows.length, pos = [], col = [], ix = [];
  rows.forEach(([cx, cy, a, b, s = 1, neck = 0, nx = 1, ny = 0], j) => {
    const F = fold * Math.pow(j / (R - 1), 0.8);
    for (let i = 0; i < seg; i++) {
      const th = i / seg * Math.PI * 2, si = Math.sin(th), u = sp(Math.cos(th), 0.8) * a, front = si >= 0, w = wave(u, cy, k, ph), d = neck ? mix(b, NECK(u), neck) : b;
      const y = cy + ny * u - neck * DROP(u, front, low), v = s * (1 + 0.16 * w * (front ? 1 : -1) * Math.min(1, F / 0.008)), c = paint ? paint(cx + nx * u, y, j) : null;
      pos.push(cx + nx * u, y, sp(si, 0.7) * d + F * w); if (c) col.push(c.r * v, c.g * v, c.b * v); else col.push(v, v, v);
      if (j) { const p = (j - 1) * seg + i, q = (j - 1) * seg + (i + 1) % seg; ix.push(p, q, p + seg, q, q + seg, p + seg); }
    }
  });
  return made(pos, col, ix);
}
function made(pos, col, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// how far out the front of a piece stands at (x, y)
function face(rows, { fold = 0.012, k = 24, ph = 0 } = {}) {
  return (x, y) => { let j = 0; while (j < rows.length - 2 && rows[j + 1][1] > y) j++; const A = rows[j], B = rows[j + 1], t = Math.min(1, Math.max(0, (A[1] - y) / (A[1] - B[1]))), a = mix(A[2], B[2], t), c = sp(Math.min(1, Math.abs(x / a)), 1 / 0.8); return Math.pow(Math.sqrt(Math.max(0, 1 - c * c)), 0.7) * mix(A[3], B[3], t) + fold * Math.pow((j + t) / (rows.length - 1), 0.8) * wave(x, y, k, ph); };
}
// something sewn on: a flat bit that follows the cloth under it
function sewn(z, x0, x1, y0, y1, shade, lift = 0.0022, nx = 3, ny = 8) {
  const pos = [], col = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), y = mix(y0, y1, j / ny), s = i === 0 || i === nx || j === 0 || j === ny ? shade * 0.72 : shade; pos.push(x, y, z(x, y) + lift); col.push(s, s, s); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, c, b, b, c, d); } return made(pos, col, ix);
}
const plain = (g, s) => { g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Array.isArray(s) ? s[i % 3] : s; g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cord = (pts, r, s, closed = false, n = pts.length * 2) => plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), n, r, 5, closed), s);
const button = (x, y, z, r, s) => plain(new THREE.SphereGeometry(r, 8, 5).scale(1, 1, 0.45).translate(x, y, z), s);
const ring = (low, up, r, s) => { const p = []; for (let i = 0; i < 20; i++) { const t = i / 20 * Math.PI * 2, si = Math.sin(t), u = 0.08 * sp(Math.cos(t), 0.9); p.push([u, up - DROP(u, si >= 0, low), sp(si, 0.7) * NECK(u)]); } return cord(p, r, s, true, 34); };
// rows along a slanting line, for a sleeve or a leg: from (x0, y0) to (x1, y1), sx = -1 for the other side
function along(sx, x0, y0, x1, y1, W, D, marks) { const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L; return marks.map(([t, s = 1]) => [sx * mix(x0, x1, t), mix(y0, y1, t), mix(W[0], W[1], t), mix(D[0], D[1], t), s, 0, -dy, sx * dx]); }
const HEM = [[0], [0.3], [0.62], [0.88], [0.9, 0.6], [0.92], [1]];

const KINDS = {
  shirt(o = {}) {
    const rows = [[0, 0, 0.205, 0.004, 1, 1], [0, -0.018, 0.212, 0.012, 1, 0.8], [0, -0.045, 0.206, 0.02, 1, 0.5], [0, -0.085, 0.194, 0.025, 1, 0.15], [0, -0.14, 0.188, 0.027], [0, -0.2, 0.186, 0.027], [0, -0.262, 0.186, 0.026], [0, -0.33, 0.188, 0.025], [0, -0.4, 0.191, 0.023], [0, -0.455, 0.195, 0.021], [0, -0.482, 0.197, 0.02], [0, -0.4845, 0.197, 0.02, 0.6], [0, -0.487, 0.197, 0.02], [0, -0.503, 0.199, 0.019]], q = { fold: 0.014, k: 23, ph: 0.8, paint: o.paint, seg: o.seg };
    if (o.cuts) for (const y of o.cuts) { const j = rows.findIndex((r) => r[1] < y), A = rows[j - 1], B = rows[j], t = (A[1] - y) / (A[1] - B[1]); rows.splice(j, 0, A.map((v, i) => (i === 1 ? y : mix(v ?? 1, B[i] ?? 1, t))).slice(0, 5)); }
    const g = [piece(rows, q), ring(1, 0.001, 0.0058, o.trim || 0.86)]; for (const s of [1, -1]) g.push(piece(along(s, 0.15, -0.066, 0.318, -0.148, [0.08, 0.063], [0.024, 0.018], HEM), { seg: 14, fold: 0.006, k: 40, ph: 2 + s, paint: o.sleeve })); return g;
  },
  thobe() {
    const rows = [[0, 0, 0.2, 0.004, 1, 1], [0, -0.018, 0.207, 0.012, 1, 0.8], [0, -0.045, 0.202, 0.02, 1, 0.5], [0, -0.085, 0.192, 0.026, 1, 0.15], [0, -0.15, 0.186, 0.03], [0, -0.24, 0.188, 0.032], [0, -0.36, 0.195, 0.034], [0, -0.5, 0.207, 0.035], [0, -0.64, 0.222, 0.035], [0, -0.77, 0.238, 0.034], [0, -0.838, 0.247, 0.033], [0, -0.841, 0.247, 0.033, 0.66], [0, -0.844, 0.248, 0.033], [0, -0.865, 0.25, 0.032]], q = { fold: 0.021, k: 21, ph: 2.1, low: 0.45 }, z = face(rows, q);
    const g = [piece(rows, { ...q, seg: 28 }), ring(0.45, 0.003, 0.0055, 0.97), ring(0.45, 0.012, 0.0055, 1), ring(0.45, 0.02, 0.005, 0.94), sewn(z, -0.0135, 0.0135, -0.03, -0.3, 0.97, 0.003, 3, 12), sewn(z, 0.05, 0.128, -0.165, -0.255, 0.95, 0.0026, 4, 4)];
    for (const y of [-0.05, -0.11, -0.17, -0.23]) g.push(button(0, y, z(0, y) + 0.005, 0.0055, 0.9)); for (const s of [1, -1]) g.push(piece(along(s, 0.158, -0.066, 0.268, -0.5, [0.074, 0.052], [0.022, 0.017], [[0], [0.2], [0.42], [0.65], [0.84], [0.88], [0.888, 0.62], [0.896], [1]]), { seg: 14, fold: 0.008, k: 36, ph: 1 + s })); return g;
  },
  pants() {
    const rows = [[0, 0, 0.17, 0.016], [0, -0.012, 0.171, 0.023], [0, -0.034, 0.172, 0.025], [0, -0.0365, 0.172, 0.025, 0.6], [0, -0.039, 0.173, 0.025], [0, -0.09, 0.18, 0.031], [0, -0.15, 0.187, 0.035], [0, -0.21, 0.19, 0.034], [0, -0.24, 0.17, 0.03]], q = { fold: 0.005, k: 26, ph: 1 }, z = face(rows, q), g = [piece(rows, q), sewn(z, -0.004, 0.016, -0.04, -0.15, 0.94, 0.002, 2, 6), button(0, -0.02, z(0, -0.02) + 0.003, 0.0075, 0.45)];
    for (const s of [1, -1]) { g.push(piece(along(s, 0.093, -0.15, 0.116, -0.64, [0.095, 0.08], [0.033, 0.023], [[0], [0.16], [0.34], [0.52], [0.7], [0.86], [0.945], [0.95, 0.6], [0.955], [1]]), { seg: 18, fold: 0.011, k: 33, ph: 2 + s })); g.push(cord([[0.155, -0.043], [0.128, -0.07], [0.112, -0.112]].map(([x, y]) => [s * x, y, z(s * x, y) + 0.002]), 0.0016, 0.55)); } return g;
  },
  towel() {
    const B = [0, -0.43, -0.4315, -0.462, -0.4635, -0.482, -0.4835, -0.494, -0.4955], rows = [[0, 0.004, 0.2, 0.002], [0, -0.002, 0.2, 0.006], [0, -0.05, 0.2, 0.008], [0, -0.13, 0.199, 0.009], [0, -0.22, 0.198, 0.01], [0, -0.32, 0.198, 0.011]]; B.slice(1).forEach((y, i) => rows.push([0, y, 0.198, 0.011, i === 1 || i === 2 || i === 5 || i === 6 ? 0.7 : 1])); rows.push([0, -0.55, 0.199, 0.01], [0, -0.552, 0.199, 0.01, 0.7], [0, -0.562, 0.199, 0.009]);
    return [piece(rows, { seg: 28, fold: 0.017, k: 19, ph: 0.4 })];
  },
  scarf() { const rows = [[0, 0.003, 0.17, 0.002], [0, -0.004, 0.17, 0.005], [0, -0.06, 0.168, 0.006]]; for (let i = 0; i < 8; i++) { const y = -0.11 - i * 0.048; rows.push([0, y, 0.163, 0.006, i % 2 ? 0.74 : 1], [0, y - 0.0015, 0.163, 0.006, i % 2 ? 1 : 0.74]); } rows.push([0, -0.5, 0.162, 0.005]); const g = [piece(rows, { seg: 26, fold: 0.02, k: 22, ph: 3 })]; for (let i = -7; i <= 7; i++) g.push(cord([[i * 0.021, -0.495, 0.02 * wave(i * 0.021, -0.5, 22, 3)], [i * 0.0215, -0.515, 0.02 * wave(i * 0.021, -0.5, 22, 3) + 0.001], [i * 0.022, -0.535, 0.018 * wave(i * 0.021, -0.5, 22, 3)]], 0.0022, 0.9, false, 3)); return g; },
  sock() {
    const P = [[0, 0, 0.036, 1], [0, -0.009, 0.036, 0.8], [0, -0.018, 0.035, 1], [0, -0.027, 0.035, 0.8], [0, -0.036, 0.034, 1], [0, -0.1, 0.034, 1], [0.001, -0.15, 0.035, 1], [0.01, -0.186, 0.041, 0.78], [0.034, -0.214, 0.039, 0.78], [0.066, -0.23, 0.033, 1], [0.1, -0.237, 0.029, 1], [0.12, -0.238, 0.022, 0.78], [0.132, -0.238, 0.006, 0.78]];
    return [piece(P.map(([x, y, a, s], j) => { const A = P[Math.max(0, j - 1)], B = P[Math.min(P.length - 1, j + 1)], L = Math.hypot(B[0] - A[0], B[1] - A[1]); return [x, y, a, 0.011, s, 0, -(B[1] - A[1]) / L, (B[0] - A[0]) / L]; }), { seg: 14, fold: 0.004, k: 50, ph: 1 })];
  },
};

// thrown down: pushed together, twisted a little, standing up in ridges
function crumple(g, s) {
  const p = g.attributes.position, c = g.attributes.color, R = (v) => 1 - Math.abs(Math.sin(v));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = x * 0.84 + 0.045 * Math.sin(y * 8.5 + s) + 0.018 * Math.sin(y * 19 + s * 2), Y = y * 0.76 + 0.04 * Math.sin(x * 10 + s * 1.3), h = 0.05 * R(X * 11 + Math.sin(Y * 6 + s) * 1.4) ** 2 + 0.034 * R(Y * 9 + X * 5 + s * 2) ** 2; p.setXYZ(i, X, Y, Math.max(0.003, 0.02 + z * 0.65 + h)); const k = 0.7 + 0.4 * Math.min(1, h / 0.05); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
// in a heap: the same piece drawn together into a mound no wider than r
function wad(g, r, s) {
  g.computeBoundingBox(); const p = g.attributes.position, b = g.boundingBox, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) - cx, y = p.getY(i) - cy, d = Math.hypot(x, y) || 1e-6, q = r * Math.tanh(d / r * 0.75), a = Math.atan2(y, x) + 0.9 * (1 - q / r) + 0.25 * Math.sin(d * 14 + s); p.setXYZ(i, Math.cos(a) * q, Math.sin(a) * q, p.getZ(i) * 0.9 + 0.075 * (1 - (q / r) ** 2)); }
  g.computeVertexNormals(); return g;
}
// a shirt half in a basket: over the rim (a circle of radius R, the rim at y 0) neck and one sleeve dangling outside, gathered in folds
function over(g, R) {
  const p = g.attributes.position, S = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i), out = Math.max(0, Math.abs(x0) - 0.17), l = 0.225 + p.getY(i) + out * 0.75, x = Math.sign(x0) * (Math.min(0.17, Math.abs(x0)) * (0.52 + 0.3 * S(0.02, 0.24, l) + 0.2 * S(0.05, 0.25, -l)) + out * 0.3);
    const a = Math.min(Math.PI / 2, Math.max(0, l / 0.034)), k = Math.max(0, l - 0.0534), fold = (0.5 + 0.5 * Math.sin(x0 * 44 + 1.4 * Math.sin(l * 11))) * (0.012 + 0.02 * S(-0.05, 0.12, l)), t = 0.006 + (p.getZ(i) + 0.03) * 0.35 + fold;
    const h = l < 0 ? 0.045 * Math.sin(Math.min(1, -l / 0.13) * Math.PI / 2) - 0.5 * Math.max(0, -l - 0.15) : -(1 - Math.cos(a)) * 0.034 - k, r = R + (l < 0 ? l : Math.sin(a) * 0.034 * 0.6) - (R - Math.sqrt(Math.max(0, R * R - x * x)));
    p.setXYZ(i, x, h + Math.cos(a) * t, r + Math.sin(a) * t);
  }
  g.computeVertexNormals(); return g;
}
const cache = new Map();
export function clothGeo(kind, lie = false) { const id = kind + (lie ? '~' : ''); if (!cache.has(id)) { const g = mergeGeometries(KINDS[kind]()); cache.set(id, lie ? crumple(g, kind.length * 1.7) : g); } return cache.get(id); }
export function heapGeo(kind) { const id = kind + '*'; if (!cache.has(id)) cache.set(id, wad(clothGeo(kind, true).clone(), 0.17, kind.length)); return cache.get(id); }
export function rimGeo(kind, R) { const id = kind + '|' + R; if (!cache.has(id)) cache.set(id, over(mergeGeometries(KINDS[kind]({ seg: 44, cuts: Array.from({ length: 26 }, (_, i) => -0.1 - i * 0.0137) })), R)); return cache.get(id); }
// a football shirt: its own colours, a band across the chest, trim at the neck
export function jersey(main, band, trim) {
  const M = new THREE.Color(main), B = new THREE.Color(band), t = new THREE.Color(trim);
  return mergeGeometries(KINDS.shirt({ trim: [t.r, t.g, t.b], cuts: [-0.196, -0.198, -0.256, -0.258], paint: (x, y) => (y < -0.197 && y > -0.257 ? B : M), sleeve: (x, y, j) => (j > 3 ? t : M) }));
}
const mats = new Map();
export function fabric(color, wet = false) { const id = color + (wet ? 'w' : ''); if (!mats.has(id)) { const c = new THREE.Color(color); if (wet) c.multiplyScalar(0.72); mats.set(id, new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: wet ? 0.58 : 0.95, side: THREE.DoubleSide })); } return mats.get(id); }
export const dyed = (g) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
