// The doors. Joined the way a carpenter joins them (stiles, rails, raised panels), hung on brass hinges in a moulded frame
// with a threshold, a lever on its plate and a key in the lock. Each one swings away from whoever opens it:
//   walking   a hand on the lever, the leaf goes ahead of you, and it is drawn shut behind you
//   sneaking  it is eased open a crack, without a sound, and no further than you push it
//   running   the shoulder: it flies open, bangs against its stop and stays that way for dad to find
// Nobody walks through a leaf: it is pushed along by whoever leans on it. Light shows underneath when somebody is up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texMat, flatMat } from './assets.js';
import { U } from './light.js';

const T = 0.042, LH = 2.026, Y0 = 0.02, WT = 0.16, OPEN = 1.5, MAXA = 1.72, HY = 1.04;      // leaf thickness and height, the gap under it, the wall, how far it opens
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const plain = (g) => (g.index ? g.toNonIndexed() : g);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const P0 = V(), P1 = V(), P2 = V();

// ---------------------------------------------------------------- joinery
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const grey = (k) => [k, k, k];
const only = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };
let grain = 0;
// a board: slightly eased edges, so two of them meeting show a joint; the grain along its length
function board(w, h, d, x, y, z, { flat = false, shade = 1, size = 1.1, r = 0.0022 } = {}) {
  const g = plain(new RoundedBoxGeometry(w, h, d, 1, r)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; grain += 0.37;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), side = Math.abs(n.getX(i)) > 0.7; const across = side ? pz : px, a = across / size + grain, b = py / size + grain * 0.6; if (flat) uv.setXY(i, py / size + grain, px / size + grain * 0.6); else uv.setXY(i, a, b); }
  return tint(g.translate(x, y, z), grey(shade));
}
// a closed line (counter-clockwise) and the same line drawn in by d
function loop(pts) {
  const n = pts.length, M = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d0 = Math.hypot(b[0] - a[0], b[1] - a[1]), d1 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n0 = [-(b[1] - a[1]) / d0, (b[0] - a[0]) / d0], n1 = [-(c[1] - b[1]) / d1, (c[0] - b[0]) / d1], k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
    M.push([(n0[0] + n1[0]) / k, (n0[1] + n1[1]) / k]);
  }
  return (d) => pts.map((p, i) => [p[0] + M[i][0] * d, p[1] + M[i][1] * d]);
}
// an opening: straight, or with an arched head that rises by `arch` in the middle
function opening(x0, x1, y0, y1, arch = 0, seg = 14) {
  const p = [[x0, y0], [x1, y0]];
  if (!arch) p.push([x1, y1], [x0, y1]); else for (let i = 0; i <= seg; i++) { const t = i / seg, u = 1 - 2 * t; p.push([x0 + (x1 - x0) * (1 - t), y1 - arch * u * u]); }
  return p;
}
// what fills an opening: moulding stepping down to a groove, then the raised field. steps: [in, depth below the face, shade]
const OGEE = [[0, 0, 0.92], [0.003, 0.0012, 0.7], [0.007, 0.0016, 1.06], [0.014, 0.0062, 0.9], [0.018, 0.0118, 0.5], [0.022, 0.0128, 0.42], [0.03, 0.0122, 0.72], [0.052, 0.0048, 1.05], [0.056, 0.0040, 1.0]];
function panel(pts, steps, side, size = 1.1, base = 1) {
  const L = loop(pts), n = pts.length, pos = [], col = [], uvs = []; grain += 0.41;
  const put = (p, z, s) => { pos.push(p[0], p[1], side * (T / 2 - z)); col.push(s * base, s * base, s * base); uvs.push(p[0] / size + grain, p[1] / size + grain * 0.7); };
  const quad = (a, b, c, d, za, zb, sa, sb) => { const v = [[a, za, sa], [b, za, sa], [c, zb, sb], [a, za, sa], [c, zb, sb], [d, zb, sb]]; for (const q of side > 0 ? v : [v[0], v[2], v[1], v[3], v[5], v[4]]) put(...q); };
  for (let k = 0; k + 1 < steps.length; k++) { const A = L(steps[k][0]), B = L(steps[k + 1][0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(A[i], A[j], B[j], B[i], steps[k][1], steps[k + 1][1], (steps[k][2] + steps[k + 1][2]) / 2, (steps[k][2] + steps[k + 1][2]) / 2); } }
  const last = steps[steps.length - 1], R = L(last[0]);
  if (!last[3]) for (const f of THREE.ShapeUtils.triangulateShape(R.map((p) => new THREE.Vector2(p[0], p[1])), [])) for (const i of side > 0 ? f : [f[0], f[2], f[1]]) put(R[i], last[1], last[2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// a rail whose lower edge is the arch over the panel below it
function archRail(x0, x1, y0, y1, arch, seg = 14, size = 1.1) {
  const s = new THREE.Shape(); s.moveTo(x0, y1); s.lineTo(x0, y0 - arch); for (let i = 1; i <= seg; i++) { const t = i / seg, u = 1 - 2 * t; s.lineTo(x0 + (x1 - x0) * t, y0 - arch * u * u); } s.lineTo(x1, y1); s.closePath();
  const g = plain(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false })).translate(0, 0, -T / 2), p = g.attributes.position, uv = g.attributes.uv; grain += 0.3; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i) / size + grain, p.getX(i) / size + grain); return tint(g, grey(0.97));
}
const merged = (gs) => mergeGeometries(gs.map((g) => only(plain(g))));

// a moulding (its section as [out from the opening, up from the wall]) run up one side, over the head and down the other
function casing(half, top, sec, size = 1.1) {
  const pos = [], uvs = [], at = (o) => [[-(half + o), 0], [-(half + o), top + o], [half + o, top + o], [half + o, 0]]; grain += 0.21;
  const put = (p, z, u, v) => { pos.push(p[0], p[1], z); uvs.push(u / size + grain, v / size + grain); };
  let run = 0;
  for (let k = 0; k + 1 < sec.length; k++) {
    const [o0, z0] = sec[k], [o1, z1] = sec[k + 1], A = at(o0), B = at(o1), r1 = run + Math.hypot(o1 - o0, z1 - z0);
    for (let i = 0; i < 3; i++) { const a = A[i], b = A[i + 1], c = B[i + 1], d = B[i], l = (p) => (i === 1 ? p[0] : p[1]); for (const [p, z, u] of [[a, z0, run], [b, z0, run], [c, z1, r1], [a, z0, run], [c, z1, r1], [d, z1, r1]]) put(p, z, u, l(p) + i * 0.7); }
    run = r1;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals(); return g;
}
const SECTION = [[0, 0], [0, 0.011], [0.004, 0.0145], [0.012, 0.0155], [0.017, 0.0125], [0.021, 0.0105], [0.052, 0.0125], [0.058, 0.0165], [0.066, 0.0215], [0.076, 0.0225], [0.082, 0.0195], [0.082, 0]];

// ---------------------------------------------------------------- brass
const cylZ = (r, l, x, y, z, seg = 14) => new THREE.CylinderGeometry(r, r, l, seg).rotateX(Math.PI / 2).translate(x, y, z);
const tubeG = (pts, r, seg = 10, rad = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, rad);
function plate(w, h, t, x, y, side) {          // a long plate with rounded ends, screwed at both
  const s = new THREE.Shape(), r = w / 2; s.absarc(0, -h / 2 + r, r, Math.PI, Math.PI * 2); s.absarc(0, h / 2 - r, r, 0, Math.PI);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0018, bevelSegments: 1, curveSegments: 7 }); if (side < 0) g.rotateY(Math.PI); return [g.translate(x, y, side * (T / 2 + 0.0004)), cylZ(0.0036, 0.004, x, y + h / 2 - 0.016, side * (T / 2 + t + 0.002), 8), cylZ(0.0036, 0.004, x, y - h / 2 + 0.016, side * (T / 2 + t + 0.002), 8)];
}
function key(dark) {       // the key left in the lock, on its ring with a tag
  const g = [new THREE.TorusGeometry(0.012, 0.0024, 6, 14).translate(0, 0, 0.03), cylZ(0.0026, 0.026, 0, 0, 0.012, 8), new THREE.TorusGeometry(0.013, 0.0012, 5, 14).rotateY(Math.PI / 2).translate(0, -0.022, 0.03), dark]; return g.filter(Boolean);
}

// ---------------------------------------------------------------- paper
// everything written on the doors comes off one sheet
const HAND = '"Aref Ruqaa","Segoe Print","Segoe UI",sans-serif', BOLD = '"Cairo","Segoe UI",sans-serif', LAL = '"Lalezar","Cairo",sans-serif';
let sheet = null;
const SLOT = { boys: [0, 0, 300, 380], sis: [300, 0, 420, 250], sis2: [300, 250, 210, 130], bath: [510, 250, 210, 130], bath2: [720, 0, 300, 200], salon: [720, 200, 300, 200], main: [0, 380, 300, 320], home: [300, 400, 440, 200], masha: [740, 400, 284, 284], glass: [0, 704, 320, 320] };
function prints(low) {
  if (sheet) return sheet;
  const S = 1024, k = low ? 0.75 : 1, c = document.createElement('canvas'); c.width = c.height = S * k; const g = c.getContext('2d'); g.scale(k, k);
  const paint = () => {
    g.clearRect(0, 0, S, S);
    const at = (id, f) => { const [x, y, w, h] = SLOT[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; f(w, h); g.restore(); };
    const lined = (w, h, bg = '#fbf8ee') => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,120,190,.35)'; g.lineWidth = 1.4; for (let y = 34; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = 'rgba(210,60,60,.5)'; g.beginPath(); g.moveTo(w - 36, 0); g.lineTo(w - 36, h); g.stroke(); };
    const t = (s, x, y, size, col, font = BOLD, wt = 900, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.font = `${wt} ${size}px ${font}`; g.fillText(s, 0, 0); g.restore(); };
    const tape = (x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(235,222,170,.85)'; g.fillRect(-34, -11, 68, 22); g.restore(); };
    at('boys', (w, h) => {            // Saif's notice, and what his little brother added to it
      lined(w, h); t('غرفة سيف', w / 2, 76, 62, '#1b2a55', LAL, 400, -0.03); g.strokeStyle = '#1b2a55'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 116); g.quadraticCurveTo(w / 2, 106, w - 46, 114); g.stroke();
      t('+ حمودة', w / 2 - 10, 160, 54, '#e2572b', LAL, 400, 0.09); t('ممنوع الدخول', w / 2, 238, 44, '#c01a22', LAL, 400, -0.02); t('بدون دقّ', w / 2, 284, 34, '#c01a22', LAL, 400, 0.01);
      g.lineCap = 'round'; const f = (x, y, s, col) => { g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(x, y, s, 0, 7); g.moveTo(x - s * 0.4, y - s * 0.2); g.lineTo(x - s * 0.4, y - s * 0.1); g.moveTo(x + s * 0.4, y - s * 0.2); g.lineTo(x + s * 0.4, y - s * 0.1); g.moveTo(x - s * 0.5, y + s * 0.3); g.quadraticCurveTo(x, y + s * 0.75, x + s * 0.5, y + s * 0.3); g.stroke(); };
      f(74, 336, 24, '#2b8a3e'); f(132, 340, 18, '#e2572b'); t('⚽', 214, 338, 40, '#222', BOLD, 400); tape(w / 2, 9, 0.04); tape(26, 20, -0.7);
    });
    at('sis', (w, h) => {
      const G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#fbe3ea'); G.addColorStop(1, '#f3c3d2'); g.fillStyle = G; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(12, 12, w - 24, h - 24); g.strokeStyle = '#d98aa4'; g.lineWidth = 2.5; g.strokeRect(22, 22, w - 44, h - 44);
      t('سلمى', w / 2, h / 2 - 4, 118, '#a03d63', LAL, 400);
      const fl = (x, y, r, a, b) => { g.fillStyle = a; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.047) * r * 0.62, y + Math.sin(i * 1.047) * r * 0.62, r * 0.5, r * 0.36, i * 1.047, 0, 7); g.fill(); } g.fillStyle = b; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill(); };
      for (const [x, y, r, a] of [[54, 58, 30, '#fff'], [96, 40, 18, '#f7a9bf'], [w - 58, h - 56, 32, '#fff'], [w - 104, h - 40, 19, '#f7a9bf'], [48, 104, 16, '#e98bb0'], [w - 44, h - 106, 16, '#e98bb0']]) fl(x, y, r, a, '#f0c24a');
      g.strokeStyle = '#7fa06a'; g.lineWidth = 4; for (const [a, b, c2, d] of [[74, 86, 120, 112], [w - 80, h - 88, w - 124, h - 112]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c2) / 2, b + (d > b ? 24 : -24), c2, d); g.stroke(); }
    });
    at('sis2', (w, h) => { g.fillStyle = '#fff6b8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, h - 16, w, 16); t('دقّ الباب', w / 2, 44, 36, '#6b2b4a', LAL, 400, -0.03); t('أوّل يا سيف!', w / 2, 88, 30, '#6b2b4a', LAL, 400, 0.02); });
    at('bath', (w, h) => { g.fillStyle = '#0f4c81'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); t('الحمّام', w / 2, h / 2 + 2, 58, '#fff', LAL, 400); });
    at('bath2', (w, h) => { lined(w, h, '#fffdf4'); t('سكّر المي', w / 2, 46, 40, '#123c8a', LAL, 400, -0.02); t('اطفي الضو والسخّان', w / 2, 96, 32, '#123c8a', LAL, 400, 0.01); t('مش أبوي شركة كهربا', w / 2, 140, 27, '#c01a22', LAL, 400, -0.015); t('— أبوكم', 66, 178, 24, '#123c8a', LAL, 400); tape(w / 2, 6, 0.02); });
    at('salon', (w, h) => { g.fillStyle = '#fdf7ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b98a3a'; g.lineWidth = 4; g.strokeRect(9, 9, w - 18, h - 18); t('الصالون', w / 2, 44, 42, '#7a5212', LAL, 400); t('للضيوف وبس', w / 2, 96, 40, '#a3221d', LAL, 400); t('شفت عليكم رمل كنب!!', w / 2, 142, 0.01, '#7a5212'); t('— ماما', w / 2, 152, 30, '#7a5212', LAL, 400); });
    at('main', (w, h) => { lined(w, h); t('قبل ما تطلع:', w / 2, 40, 34, '#1b2a55', LAL, 400); ['الغاز', 'الضو', 'المكيّف', 'المفتاح'].forEach((s, i) => { const y = 94 + i * 48; g.strokeStyle = '#1b2a55'; g.lineWidth = 3.4; g.strokeRect(w - 78, y - 15, 28, 28); if (i !== 3) { g.strokeStyle = '#1d8a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(w - 76, y - 2); g.lineTo(w - 66, y + 10); g.lineTo(w - 44, y - 20); g.stroke(); } t(s, w / 2 - 14, y, 36, '#1b2a55', LAL, 400); }); t('— بابا', 58, h - 26, 26, '#c01a22', LAL, 400); tape(w / 2, 8, -0.03); });
    at('home', (w, h) => { const G = g.createLinearGradient(0, 0, w, h); G.addColorStop(0, '#caa04a'); G.addColorStop(0.45, '#f3dc97'); G.addColorStop(0.6, '#d8b25c'); G.addColorStop(1, '#a87d2c'); g.fillStyle = G; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a340e'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28); t('منزل', w / 2, 58, 40, '#3a2708', '"Amiri",serif', 700); t('أبو سيف', w / 2, 126, 78, '#3a2708', '"Amiri",serif', 700); });
    at('masha', (w, h) => { const G = g.createRadialGradient(w * 0.4, h * 0.35, 10, w / 2, h / 2, w / 2); G.addColorStop(0, '#2f7fc4'); G.addColorStop(1, '#0d3f7a'); g.fillStyle = G; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3, 0, 7); g.fill(); g.strokeStyle = '#e6c56a'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, 7); g.stroke(); t('ما شاء', w / 2, h / 2 - 40, 72, '#f6e3a8', '"Amiri",serif', 700); t('الله', w / 2, h / 2 + 44, 84, '#f6e3a8', '"Amiri",serif', 700); });
    at('glass', (w, h) => {        // etched glass: small lozenges with a flower in each
      g.fillStyle = 'rgba(232,240,240,.62)'; g.fillRect(0, 0, w, h); const n = 5, s = w / n; g.lineWidth = 2; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) for (const o of [0, 0.5]) { const cx = (x + o) * s, cy = (y + o) * s; g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(cx + Math.cos(i * 0.785) * s * 0.11, cy + Math.sin(i * 0.785) * s * 0.11, s * 0.1, s * 0.045, i * 0.785, 0, 7); g.fill(); } }
      g.strokeStyle = 'rgba(255,255,255,.85)'; for (let i = -n; i <= n * 2; i++) { g.beginPath(); g.moveTo(i * s + s / 2, 0); g.lineTo(i * s + s / 2 + h, h); g.moveTo(i * s + s / 2, 0); g.lineTo(i * s + s / 2 - h, h); g.stroke(); }
    });
  };
  paint(); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  if (document.fonts && document.fonts.load) Promise.all(['40px Lalezar', '900 40px Cairo', '700 40px Amiri'].map((f) => document.fonts.load(f, 'أبجد'))).then(() => { paint(); tex.needsUpdate = true; }).catch(() => {});
  return (sheet = { tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, alphaTest: 0.35 }) });
}
// a print cut from the sheet, on the face of the leaf
function print(id, w, h, x, y, side, rot = 0, lift = 0.0015) {
  const g = plain(new THREE.PlaneGeometry(w, h)), u = g.attributes.uv, [a, b, c, d] = SLOT[id]; for (let i = 0; i < u.count; i++) u.setXY(i, (a + 1 + u.getX(i) * (c - 2)) / 1024, 1 - (b + 1 + (1 - u.getY(i)) * (d - 2)) / 1024);
  if (rot) g.rotateZ(rot); if (side < 0) g.rotateY(Math.PI); return g.translate(x, y, side * (T / 2 + lift));
}
// something hung from a hook: gathered at the top, falling in folds and opening towards the hem. (x: across, z: out from the door)
export function hung(w, len, { top = 0.16, depth = 0.05, folds = 5, phase = 0, hem = 0.02, sleeve = 0, collar = 0 } = {}) {
  const out = [], loft = (cx, y0, y1, r0, r1, d0, d1, n, ph, seg = 26, rows = 11, lean = 0) => {
    const pos = [], ix = []; for (let j = 0; j <= rows; j++) { const t = j / rows, e = Math.pow(t, 0.6), rx = r0 + (r1 - r0) * e, rz = d0 + (d1 - d0) * e; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, f = 1 + 0.22 * e * Math.sin(a * n + ph) + 0.09 * e * Math.sin(a * (n * 2 + 1) - ph), x = cx + lean * t * t + Math.cos(a) * rx * f, z = 0.012 + rz + Math.sin(a) * rz * f, y = y0 + (y1 - y0) * t + (j === rows ? hem * Math.sin(a * 2 + ph) : 0); pos.push(x, y, Math.max(0.004, z)); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); out.push(g.toNonIndexed());
  };
  loft(0, 0, -len, w * top, w * 0.5, 0.014, depth, folds, phase); if (sleeve) for (const d of [-1, 1]) loft(d * w * 0.24, -0.05, -0.05 - sleeve, 0.03, 0.045, 0.016, 0.022, 3, phase + d, 12, 7, d * w * 0.2);
  if (collar) out.push(new THREE.TorusGeometry(w * top * 0.62, 0.008, 6, 14).scale(1, 0.75, 1).translate(0, 0.012, 0.024).toNonIndexed());
  return mergeGeometries(out.map(only));
}
const hue = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---------------------------------------------------------------- the light under a door
let glowTex = null;
function glow() {
  if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'), im = g.createImageData(64, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const e = Math.min(1, Math.min(i, 63 - i) / 7), v = j < 4 ? 1 : Math.pow(1 - (j - 4) / 60, 2.6) * 0.62, o = (j * 64 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * v * (j < 4 ? 1 : e * e * (3 - 2 * e)); }
  g.putImageData(im, 0, 0); glowTex = new THREE.CanvasTexture(c); return glowTex;
}

// ---------------------------------------------------------------- one door
export class Door {
  constructor(w, id, x, z, alongX, width, { room, swing = 1, hinge = -1, wood, frame, auto = true, style = 'panel', signs = [], glassTop = false, double = false, n = 0 } = {}) {
    Object.assign(this, { w, id, x, z, alongX, width, hinge, room, auto, n, locked: false, swing: swing * hinge, open: 0, a: 0, v: 0, to: 0, sign: 1, hold: 0, press: 0, mode: 'shut', style: 'walk', left: false, doorV: 0, wait: 0 });
    this.L = double ? (width - 0.054) / 2 - 0.0015 : width - 0.054; this.base = alongX ? 0 : -Math.PI / 2;
    const low = w.low, M = w.M, brass = this.brass = flatMat(0xb8925c, { rough: 0.3, metal: 0.92 }), L = this.L;
    this.pivot = this.leaf(wood, L, style, glassTop, low, brass, signs); this.lever = this.pivot.userData.lever; this.handleX = this.pivot.userData.hx;
    const at = (s) => (alongX ? [x + s, z] : [x, z + s]), [px, pz] = at(-(width / 2 - 0.027));
    this.pivot.position.set(px, 0, pz); this.pivot.rotation.y = this.base; w.live(this.pivot);
    if (double) { const q = this.pivot2 = this.leaf(wood, L, style, glassTop, low, brass, [], true), [qx, qz] = at(width / 2 - 0.027); q.position.set(qx, 0, qz); q.rotation.y = this.base; w.live(q); }
    this.surround(w, M, frame || wood, brass);
    this.slits(w);
    this.hx = px; this.hz = pz;
    this.sides = [this.at(this.L / 2, 0.5), this.at(this.L / 2, -0.5)].map(([ax, az]) => w.roomAt(ax, az));        // [the +normal side, the other]
  }
  // the leaf: x runs from the hinge edge (0) to the lock edge (L); `mirror` hangs the other way round
  leaf(wood, L, style, glassTop, low, brass, signs, mirror = false) {
    const G = new THREE.Group(), W = [], B = [], sw = style === 'glazed' ? 0.085 : 0.115, y1 = Y0 + LH, x0 = 0.002, x1 = L - 0.002;
    const glass = [];
    W.push(board(sw, LH, T, x0 + sw / 2, Y0 + LH / 2, 0), board(sw, LH, T, x1 - sw / 2, Y0 + LH / 2, 0, { shade: 1.03 }));
    const a = x0 + sw, b = x1 - sw, rail = (p, q, sh = 0.97) => W.push(board(b - a, q - p, T, (a + b) / 2, (p + q) / 2, 0, { flat: true, shade: sh }));
    const fill = (p, q, arch = 0) => { for (const s of [1, -1]) W.push(panel(opening(a, b, p, q, arch), OGEE, s)); };
    const light = (p, q, arch = 0) => { for (const s of [1, -1]) W.push(panel(opening(a, b, p, q, arch), [[0, 0, 0.92], [0.003, 0.0012, 0.72], [0.009, 0.003, 1.05], [0.016, 0.0125, 0.8], [0.017, 0.0165, 0.45, true]], s)); const g = new THREE.ShapeGeometry(new THREE.Shape(opening(a, b, p, q, arch).map((r) => new THREE.Vector2(...r)))); const uv = g.attributes.uv, ps = g.attributes.position, S = SLOT.glass; for (let i = 0; i < uv.count; i++) { const u = (ps.getX(i) - a) / 0.5 % 1, v = (ps.getY(i) - p) / 0.5 % 1; uv.setXY(i, ps.getX(i) / 0.42, ps.getY(i) / 0.42); void u; void v; void S; } glass.push(plain(g)); };
    if (style === 'panel') {
      rail(Y0, Y0 + 0.2); fill(Y0 + 0.2, 0.86); rail(0.86, 1.0, 1.0); const t0 = y1 - 0.12;
      if (glassTop) { fill(1.0, 1.42); rail(1.42, 1.53, 0.98); light(1.53, t0); rail(t0, y1); } else { fill(1.0, t0 + 0.05 - 0.05, 0.09); W.push(archRail(a, b, t0, y1, 0.09)); }
    } else if (style === 'glazed') {
      rail(Y0, Y0 + 0.17); fill(Y0 + 0.17, 0.74); rail(0.74, 0.86, 1.0); const t0 = y1 - 0.1; light(0.86, t0, 0.12); W.push(archRail(a, b, t0, y1, 0.12));
      // brass grille over the glass
      const cx = (a + b) / 2; for (const s of [1, -1]) { const z = s * 0.012; B.push(tubeG([[cx, 0.87, z], [cx, 1.4, z], [cx, t0 - 0.004, z]], 0.003, 6, 5)); for (const [y, r] of [[1.1, 0.06], [1.42, 0.085], [1.72, 0.06]]) B.push(new THREE.TorusGeometry(r, 0.0028, 5, 22).translate(cx, y, z)); for (const y of [1.1, 1.72]) for (const d of [-1, 1]) B.push(tubeG([[cx + d * 0.06, y, z], [cx + d * 0.1, y + 0.05, z], [d > 0 ? b - 0.008 : a + 0.008, y, z]], 0.0026, 8, 5)); }
    } else {                             // the front door: heavy, six fields, a brass kick plate, studs
      const m = (a + b) / 2, mw = 0.075; rail(Y0, Y0 + 0.2);
      W.push(board(mw, 0.5, T, m, Y0 + 0.2 + 0.25, 0), board(mw, 0.62, T, m, 1.35, 0));
      for (const [p, q] of [[a, m - mw / 2], [m + mw / 2, b]]) for (const s of [1, -1]) W.push(panel(opening(p, q, Y0 + 0.2, Y0 + 0.7), OGEE, s), panel(opening(p, q, 1.04, 1.66), OGEE, s));
      rail(Y0 + 0.7, 1.04, 1.02); rail(1.66, 1.75); fill(1.75, y1 - 0.09, 0.045); W.push(archRail(a, b, y1 - 0.09, y1, 0.045));
    }
    { const top = style === 'glazed' ? 0.8 : glassTop ? 1.47 : y1 - 0.03; W.push(tint(plain(new THREE.BoxGeometry(L - 0.05, top - Y0 - 0.02, 0.006)).translate(L / 2, (top + Y0 + 0.02) / 2, 0), grey(0.35))); }      // (nothing shows through a joint)
    const hx = x1 - (style === 'glazed' ? 0.045 : 0.06), metal = style === 'glazed' ? null : 1, leverG = [];
    for (const s of [1, -1]) {
      const pw = style === 'main' ? 0.05 : style === 'glazed' ? 0.03 : 0.04, ph = style === 'main' ? 0.32 : 0.235; B.push(...plate(pw, ph, 0.004, hx, HY - 0.03, s), cylZ(0.0155, 0.012, hx, HY, s * (T / 2 + 0.009)));
      B.push(cylZ(0.0052, 0.0016, hx, HY - 0.085, s * (T / 2 + 0.0068), 10));
      // the lever: out from the spindle and along towards the hinges, curling at its end
      const z0 = s * (T / 2 + 0.008), z1 = s * (T / 2 + 0.052), g = [tubeG([[0, 0, z0], [0, 0, z1 * 0.82], [-0.012, 0.0015, z1], [-0.045, 0.003, z1 + s * 0.002], [-0.09, 0, z1], [-0.112, -0.004, z1 - s * 0.007], [-0.12, -0.0025, z1 - s * 0.016]], 0.0082, 18, 8), new THREE.SphereGeometry(0.0086, 8, 6).translate(-0.121, -0.0025, z1 - s * 0.017)];
      leverG.push(...g);
    }
    void metal;
    // butts: three knuckles on the hinge edge, and what is screwed to the leaf
    for (const y of [0.24, 1.05, 1.84]) { B.push(new THREE.CylinderGeometry(0.0068, 0.0068, 0.092, 10).translate(-0.001, y, T / 2 + 0.003), new THREE.SphereGeometry(0.0074, 8, 6).translate(-0.001, y + 0.049, T / 2 + 0.003), new THREE.SphereGeometry(0.0074, 8, 6).translate(-0.001, y - 0.049, T / 2 + 0.003), new THREE.BoxGeometry(0.02, 0.09, 0.0014).translate(0.011, y, T / 2 + 0.0006)); }
    B.push(new THREE.BoxGeometry(0.0016, 0.16, 0.024).translate(x1 + 0.0004, HY - 0.03, 0), new THREE.BoxGeometry(0.009, 0.018, 0.013).translate(x1 + 0.0035, HY, 0));      // the lock's front, the latch
    const cloths = [], soft = [];
    if (this.id === 'main') {
      const s = -1;                                    // (that side is outdoors: a knocker, the name of the house, a bell of a bolt; indoors a peephole, a bolt and a chain)
      B.push(new THREE.BoxGeometry(L - 0.06, 0.2, 0.002).translate(L / 2, Y0 + 0.12, 0 - (T / 2 + 0.001)), new THREE.BoxGeometry(L - 0.06, 0.2, 0.002).translate(L / 2, Y0 + 0.12, T / 2 + 0.001));
      B.push(new THREE.TorusGeometry(0.045, 0.0075, 8, 20).translate(L / 2, 1.36, s * (T / 2 + 0.026)), new THREE.SphereGeometry(0.02, 10, 8).translate(L / 2, 1.408, s * (T / 2 + 0.014)), cylZ(0.03, 0.006, L / 2, 1.41, s * (T / 2 + 0.003), 18), new THREE.SphereGeometry(0.013, 10, 8).translate(L / 2, 1.312, s * (T / 2 + 0.026)));
      for (const q of [1, -1]) B.push(cylZ(0.012, 0.008, L / 2, 1.53, q * (T / 2 + 0.003), 14), cylZ(0.021, 0.012, hx, 1.27, q * (T / 2 + 0.006), 16));
      B.push(new THREE.BoxGeometry(0.03, 0.012, 0.012).translate(hx, 1.27, T / 2 + 0.02), new THREE.BoxGeometry(0.09, 0.034, 0.012).translate(x1 - 0.055, 1.47, T / 2 + 0.006), new THREE.CylinderGeometry(0.0055, 0.0055, 0.08, 8).rotateZ(Math.PI / 2).translate(x1 - 0.045, 1.47, T / 2 + 0.015), new THREE.SphereGeometry(0.008, 8, 6).translate(x1 - 0.075, 1.47, T / 2 + 0.023));
      const ch = []; for (let i = 0; i < 9; i++) { const t = i / 8; ch.push(new THREE.TorusGeometry(0.0085, 0.0017, 5, 9).scale(1, 1.35, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(x1 - 0.03 - Math.sin(t * 2.6) * 0.022, 1.62 - t * 0.14, T / 2 + 0.012)); } B.push(...ch, new THREE.BoxGeometry(0.05, 0.022, 0.006).translate(x1 - 0.045, 1.625, T / 2 + 0.003));
    }
    if (!mirror && this.id !== 'salon' && this.id !== 'salon2' && this.id !== 'bath') { const s = this.id === 'main' ? 1 : -1; for (const g of key()) { if (s < 0) g.rotateY(Math.PI); B.push(g.translate(hx, HY - 0.085, s * (T / 2 + 0.004))); } }
    // hooks on the bedroom side, and what is always hanging there
    const hang = { parents: [[0xefeadd, 0.26, [0.36, 1.18, { folds: 6, sleeve: 0.62, collar: 1, phase: 1 }]], [0x5b4634, 0.55, [0.32, 0.74, { folds: 5, depth: 0.06, sleeve: 0.5, phase: 3 }]]],
      sis: [[0xd48ca8, 0.27, [0.34, 0.92, { folds: 6, sleeve: 0.5, collar: 1, phase: 2 }]], [0x9db9cf, 0.55, [0.17, 0.72, { folds: 3, depth: 0.03, phase: 4 }]]],
      boys: [[0x24508f, 0.27, [0.36, 0.62, { folds: 5, sleeve: 0.36, collar: 1, phase: 2 }]], [0x43474d, 0.55, [0.26, 0.86, { folds: 4, depth: 0.045, phase: 5 }]]],
      bath: [[0x8fbcc4, 0.42, [0.36, 0.66, { folds: 6, top: 0.12, depth: 0.045, phase: 1 }]]] }[this.id];
    if (hang && !mirror) {
      const wd = this.id === 'bath' ? 0.24 : 0.52; soft.push([plain(new RoundedBoxGeometry(wd, 0.055, 0.014, 1, 0.005)).translate(L / 2, 1.755, -(T / 2 + 0.007)), [0.36, 0.24, 0.15]]);
      for (const [col, hx2, a2] of hang) { B.push(tubeG([[hx2, 1.76, -(T / 2 + 0.012)], [hx2, 1.743, -(T / 2 + 0.045)], [hx2, 1.767, -(T / 2 + 0.06)]], 0.0045, 7, 6)); const q = hung(...a2).rotateY(Math.PI).translate(hx2, 1.75, -(T / 2 + 0.004)); cloths.push(tint(q, hue(col))); }
    }
    if (this.id === 'parents' && !mirror) {      // the blue bead against envy
      const c = [[0.03, 0x1450a8], [0.02, 0xf4f4f0], [0.012, 0x59b4e6], [0.006, 0x101014]]; c.forEach(([r, col], i) => soft.push([cylZ(r, 0.008, L / 2, 1.355, T / 2 + 0.003 + i * 0.0012, 20), hue(col)])); soft.push([tubeG([[L / 2, 1.385, T / 2 + 0.004], [L / 2 + 0.004, 1.41, T / 2 + 0.004], [L / 2, 1.43, T / 2 + 0.004]], 0.0014, 6, 4), hue(0x1450a8)]);
    }
    if (this.id === 'sis' && !mirror) for (const d of [-1, 1]) soft.push([tubeG([[L / 2 + d * 0.13, 1.63, T / 2 + 0.006], [L / 2 + d * 0.06, 1.72, T / 2 + 0.007], [L / 2, 1.76, T / 2 + 0.006]], 0.0042, 9, 5), hue(0xe58fae)]);
    const add = (geo, mat, shadow = true) => { if (mirror) { geo.scale(-1, 1, 1); const ix = geo.attributes; for (const k of Object.keys(ix)) { const at2 = ix[k], s = at2.itemSize, A = at2.array; for (let t = 0; t < A.length; t += 3 * s) for (let c = 0; c < s; c++) { const o = A[t + s + c]; A[t + s + c] = A[t + 2 * s + c]; A[t + 2 * s + c] = o; } } } const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; G.add(m); return m; };
    const shell = merged(W); add(shell, wood);
    add(mergeGeometries(B.map((g) => only(plain(g)))), brass);
    const lv = add(mergeGeometries(leverG.map((g) => only(plain(g)))), brass); lv.position.set(mirror ? -hx : hx, HY, 0);
    if (glass.length) { const gm = add(mergeGeometries(glass), this.pane || (this.pane = glassMat(low).clone()), false); gm.renderOrder = 2; }
    if (soft.length) add(merged(soft.map(([g, c]) => tint(only(plain(g)), c))), paintMat());
    if (cloths.length) add(merged(cloths), clothMat());
    if (signs.length) add(mergeGeometries(signs.map((s) => print(...s))), prints(low).mat, false);
    G.userData = { lever: lv, hx };
    return G;
  }
  // lining, casing, threshold, strike plate, stop: they stand still, so they go into the house's batches
  surround(w, M, wood, brass) {
    const half = this.width / 2, top = 2.055, lin = 0.026, out = this.id === 'main', back = out ? 0.075 : 0, D = WT + 0.004 + back, F = frameMat(wood);
    const put = (mat, g) => { g = only(plain(g)); if (g.attributes.color) g.deleteAttribute('color'); if (!this.alongX) g.rotateY(-Math.PI / 2); g.translate(this.x, 0, this.z); w.push(mat, g); };
    // (outdoors is the -normal side)
    const c = -back / 2;
    // The lining in two halves that meet under the seal, one for each room: a pixel is lit once, at its middle, and seen from low down
    // across the room the middle of the last one lies past the door. (Sharp edges, too: a rounding a hair wide glitters.)
    for (const s of [1, -1]) { const h = D / 2 + s * c, z = s * h / 2, r = 0.0004; put(F, board(lin, top, h, -half + lin / 2, top / 2, z, { r })); put(F, board(lin, top, h, half - lin / 2, top / 2, z, { r })); put(F, board(half * 2, lin, h, 0, top + lin / 2, z, { flat: true, r })); }
    for (const s of [1, -1]) { const g = casing(half - lin + 0.006, top + 0.006, SECTION); if (s < 0) g.rotateY(Math.PI); g.translate(0, 0, s * (WT / 2) + (s < 0 ? -back : 0)); put(F, g); }
    // plinth blocks at the foot of each casing
    for (const s of [1, -1]) for (const e of [-1, 1]) put(F, board(0.092, 0.13, 0.027, e * (half - lin + 0.006 + 0.041), 0.065, s * (WT / 2 + 0.0125) + (s < 0 ? -back : 0)));
    put(M.skirt, board(half * 2 - lin * 2 + 0.002, 0.012, D + 0.03, 0, 0.006, c, { r: 0.004 }));
    put(brass, new THREE.BoxGeometry(half * 2 - lin * 2, 0.0025, 0.012).translate(0, 0.0128, 0));
    // the strike: a brass plate with the hole the latch drops into
    const e = this.pivot2 ? 0 : half - lin; if (e) { put(brass, new THREE.BoxGeometry(0.0016, 0.15, 0.034).translate(e - 0.0006, HY - 0.02, 0)); put(M.black, new THREE.BoxGeometry(0.0018, 0.026, 0.016).translate(e - 0.0011, HY, 0)); }
    // a soft black seal in the gap round the leaf: light comes in under a door, not over it
    const gap = (h, y, s) => put(M.rubber, new THREE.BoxGeometry(0.0034, h, 0.013).translate(s * (half - lin - 0.0015), y, 0));
    put(M.rubber, new THREE.BoxGeometry((half - lin) * 2, 0.0105, 0.013).translate(0, top - 0.0048, 0)); gap(top - 0.02, (top + 0.02) / 2, -1);
    if (this.pivot2) gap(top - 0.02, (top + 0.02) / 2, 1); else { gap(HY - 0.115, 0.02 + (HY - 0.115) / 2, 1); gap(top - HY - 0.065, (top + HY + 0.065) / 2, 1); }
    // a rubber stop on the floor where the leaf ends up
    const L = this.L; for (const q of [1, -1]) { if (this.pivot2 || (out && q < 0)) continue; const a = MAXA * -q, x = -half + 0.027 + Math.cos(a) * L * 0.86, z = -Math.sin(a) * L * 0.86; if (out) continue; put(brass, new THREE.CylinderGeometry(0.018, 0.021, 0.008, 14).translate(x - 0.035, 0.004, z)); put(M.rubber, new THREE.SphereGeometry(0.017, 10, 6, 0, 6.2832, 0, Math.PI / 2).scale(1, 1.5, 1).translate(x - 0.035, 0.008, z)); }
    void P0;
  }
  // light under the door, one strip each side
  slits(w) {
    const len = this.width - 0.054; this.glow = [1, -1].map((s) => {
      const back = this.id === 'main' && s < 0 ? 0.075 : 0, zf = WT / 2 + 0.017 + back, m = new THREE.MeshBasicMaterial({ map: glow(), color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true });
      const f = plain(new THREE.PlaneGeometry(len, 0.42).rotateX(-Math.PI / 2)), u = f.attributes.uv; if (s < 0) f.rotateY(Math.PI); f.translate(0, 0.0165, s * (T / 2 + 0.21)); for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 0.93);
      const p = plain(new THREE.PlaneGeometry(len, 0.011)); if (s < 0) p.rotateY(Math.PI); p.translate(0, 0.0165, s * 0.0195); const pu = p.attributes.uv; for (let i = 0; i < pu.count; i++) pu.setY(i, 0.985);
      const g = mergeGeometries([f, p]); if (!this.alongX) g.rotateY(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.set(this.x, 0, this.z); o.visible = false; o.renderOrder = 1; w.live(o); void zf; return o;
    });
  }
  // a point on the floor in the door's own terms (u from the hinge along the wall, n out from it) -> world, and back
  at(u, n) { const s = u - this.width / 2 + 0.027; return this.alongX ? [this.x + s, this.z + n] : [this.x - n, this.z + s]; }
  uv(x, z) { const s = this.width / 2 - 0.027; return this.alongX ? [x - this.x + s, z - this.z] : [z - this.z + s, -(x - this.x)]; }
  // where a hand goes on the lever, on that side of the leaf (1: the +normal side)
  grip(side, out = new THREE.Vector3()) { this.pivot.updateMatrixWorld(); const p = this.press; return this.pivot.localToWorld(out.set(this.handleX - 0.07, HY + 0.012 - 0.035 * p, side * (T / 2 + 0.056))); }

  begin(who, side, v) {
    const running = who.running && v > 1.4, sneaking = !!who.sneaking;
    this.style = running ? 'bang' : sneaking ? 'sneak' : 'walk'; this.sign = Math.abs(this.a) > 0.12 ? Math.sign(this.a) : side; this.mode = 'opening'; this.to = this.sign * (sneaking ? 0.2 : OPEN); this.wait = running ? 0 : sneaking ? 0.28 : 0.13; this.press = 0; this.who = who; this.left = this.banged = this.gone = this.again = false; this.passer = null; this.crept = 0;
    if (running) this.v = this.sign * Math.min(11, 5 + v * 1.3);
    if (this.w.onDoor) this.w.onDoor(this, true, who, this.style);
    // a hand to the lever: whichever is on that side of you
    this.hand = null;
    if (!running && who.char && !who.carrying && !who.phoneOut && !who.pose) {
      const c = who.char, h = c.root.rotation.y, g = this.grip(side, P1), r = (g.x - c.pos.x) * -Math.cos(h) + (g.z - c.pos.z) * Math.sin(h), s = r >= -0.02 ? 'R' : 'L';
      if (!c.reach[s].on) this.hand = { c, s, side, t: sneaking ? 1.6 : 0.62 };
    }
  }
  close(by) { if (this.mode === 'shut' || this.mode === 'closing') return; this.mode = 'closing'; this.to = 0; this.closer = by || null; this.left = false; }

  update(dt, actors, view, W) {
    let near = null, keep = false, other = null, back = false; const L = this.L, mid = L / 2;
    for (const a of actors) {
      const [u, n] = this.uv(a.x, a.z), perp = Math.abs(n), off = this.pivot2 ? Math.abs(u - (this.width / 2 - 0.027)) : Math.abs(u - mid), D = a.doorWas || (a.doorWas = {}), was = D[this.id]; D[this.id] = perp;
      if (perp > 2.2 || off > 1.7) continue;
      const v = was == null ? 0 : (was - perp) / Math.max(dt, 1e-3); a.doorV = v;
      if (off < this.width / 2 + 0.12) { if (perp < 0.62 && (perp < 0.42 || this.mode !== 'shut')) keep = true; if (!near && !this.locked && this.auto && (perp < 0.44 || (v > 0.15 && perp < Math.min(a.running ? 1.05 : 0.95, 0.52 + 0.24 * v)))) near = [a, n > 0 ? 1 : -1, v]; }
      if (perp < 1.15 && off < 0.8) { if (a === this.who) back = true; else if (!a.running) other = a; }
    }
    if (view && this.auto && !this.locked) {        // (the camera behind you looking through it)
      const [ax, az, bx, bz] = view, p = this.uv(ax, az), q = this.uv(bx, bz); if (p[1] * q[1] < 0) { const t = p[1] / (p[1] - q[1]), u = p[0] + (q[0] - p[0]) * t; if (u > -0.2 && u < this.width + 0.2) {
        if (!near) { keep = true; if (this.mode === 'shut' || this.mode === 'closing') { this.mode = 'open'; this.style = 'walk'; this.sign = p[1] > 0 ? 1 : -1; this.to = this.sign * OPEN; } }
        if (this.style === 'sneak' && this.mode === 'opening') this.to = this.sign * Math.min(OPEN, Math.abs(this.to) + dt * 1.3);      // (eased the rest of the way, or you would be looking at the leaf)
      } }
    }
    if (near && (this.mode === 'shut' || (this.mode === 'closing' && Math.abs(this.a) < 1.1))) this.begin(near[0], near[1], near[2]);
    if (near || keep) this.hold = this.style === 'sneak' ? 0.5 : 0.75;
    // eased open a crack it waits for you: go on and it goes with you, and once you are in the doorway it is pushed the rest of the way
    if (this.style === 'sneak' && this.mode === 'opening' && near && near[2] > 0.25) { this.crept += dt; if (this.crept > 0.35) this.to = this.sign * Math.min(OPEN, Math.abs(this.to) + dt * 1.5); }
    if ((this.mode === 'open' || this.mode === 'opening') && !near && !keep) {
      if (this.left) {                       // thrown open and left: whoever comes by next, and is not running, draws it to
        if (other) { this.passer = other; this.pt = 0; } else if (this.passer) { this.pt += dt; if (this.pt > 0.25) { const b = this.passer; this.passer = null; if (this.w.onDoorLeft) this.w.onDoorLeft(this, b); this.close(b); } }
        else if (back && !this.who.running && this.gone) this.again = true; else if (!back) { this.gone = true; if (this.again) { this.again = false; this.close(this.who); } }
      } else { this.hold -= dt; if (this.hold <= 0) this.close(this.who); }
    }
    // ---- the lever, then the leaf
    if (this.wait > 0) { this.wait -= dt; this.press = Math.min(1, this.press + dt * (this.style === 'sneak' ? 5 : 9)); if (this.wait <= 0 && this.w.onLatch) this.w.onLatch(this); } else {
      if (this.press > 0 && Math.abs(this.a) > 0.25) this.press = Math.max(0, this.press - dt * 4); if (this.mode === 'shut' || this.mode === 'closing') this.press = Math.max(0, this.press - dt * 5);
      const E = this.to - this.a; let acc;
      if (this.style === 'bang' && this.mode === 'opening') { acc = -this.v * 0.6; }
      else { const k = this.mode === 'closing' ? (this.style === 'sneak' ? 5 : 11) : this.style === 'sneak' ? 9 : 26, z = this.mode === 'closing' ? 1.25 : 1; acc = E * k - this.v * 2 * z * Math.sqrt(k); }
      if (this.mode !== 'shut') this.v += acc * Math.min(dt, 0.04);
      const cap = this.style === 'sneak' ? 0.9 : this.mode === 'closing' ? 2.3 : 12; this.v = clamp(this.v, -cap, cap); this.a += this.v * Math.min(dt, 0.04);
      // the end of its swing
      if (Math.abs(this.a) > (this.style === 'bang' ? MAXA : OPEN + 0.12)) { const hit = Math.abs(this.v); this.a = Math.sign(this.a) * (this.style === 'bang' ? MAXA : OPEN + 0.12); if (this.style === 'bang' && !this.banged) { this.banged = true; this.v = -this.v * 0.28; this.to = this.sign * 1.52; this.style = 'walk'; this.mode = 'open'; this.left = true; if (this.w.onBang) this.w.onBang(this, this.who, hit); } else this.v = 0; }
      if (this.mode === 'opening' && Math.abs(E) < 0.03 && Math.abs(this.v) < 0.1 && this.style !== 'sneak') this.mode = 'open';
      if (this.mode === 'closing' && Math.abs(this.a) < 0.012) { this.a = 0; this.v = 0; this.mode = 'shut'; if (this.w.onDoor) this.w.onDoor(this, false, this.closer, this.style); this.style = 'walk'; }
    }
    // ---- nobody goes through it: the leaf gives way, and when it cannot, you do
    if (this.wait <= 0 && this.mode !== 'shut') for (const a of actors) {
      if (this.pivot2) { this.push(a, dt, true); } this.push(a, dt, false);
    }
    // ---- the hand rides on the lever until the leaf is out of reach
    const H = this.hand; if (H) {
      H.t -= dt; const g = this.grip(H.side, P1), far = Math.hypot(g.x - H.c.pos.x, g.z - H.c.pos.z);
      if (H.t <= 0 || far > 0.92 || Math.abs(this.a) > 1.05 || H.c.down) { H.c.reachTo(H.s, null); this.hand = null; } else { H.on = true; H.c.reachTo(H.s, g, 0.82); }
    }
    this.open = Math.min(1, Math.abs(this.a) / 1.4); this.target = this.mode === 'opening' || this.mode === 'open' ? 1 : 0;
    this.pivot.rotation.y = this.base + this.a; if (this.pivot2) { const k = this.style === 'bang' ? 14 : 7; this.b = (this.b || 0) + (this.a - (this.b || 0)) * Math.min(1, dt * k); if (this.mode === 'shut') this.b = 0; this.pivot2.rotation.y = this.base - this.b; }
    this.lever.rotation.z = 0.52 * this.press;
    void W;
  }
  push(a, dt, second) {
    const c = a.char; let [u, n] = this.uv(a.x, a.z); const L = this.L, sg = second ? -1 : 1; if (second) u = 2 * (this.width / 2 - 0.027) - u;
    const v = -n, R = Math.hypot(u, v), r = 0.235, ang = second ? (this.b || 0) : this.a; if (R > L + r || R < 0.02) return;
    const along = u * Math.cos(ang) + v * Math.sin(ang); if (along < 0 || along > L + 0.06) return;
    const s = u * Math.sin(ang) - v * Math.cos(ang), phi = Math.atan2(v, u), gap = Math.asin(Math.min(1, r / R)); if (Math.abs(s) >= r) return;
    const want = s >= 0 ? phi + gap : phi - gap, lim = OPEN + 0.12, to = clamp(want, -lim, lim);
    if (Math.abs(to - ang) > 1.4) return;
    const step = to - ang; if (second) this.b = to; else { this.a = to; if (dt > 0) this.v = clamp(step / dt * 0.6, -3.2, 3.2); }
    if (Math.abs(want) > lim && c && a.vx !== undefined) {       // it is against its stop: you are the one who moves
      const nx = Math.sin(to), nv = -Math.cos(to), d = u * nx + v * nv, k = (s >= 0 ? r : -r) - d; u += nx * k; const v2 = v + nv * k, [wx, wz] = this.at(second ? 2 * (this.width / 2 - 0.027) - u : u, -v2); c.pos.x = wx; c.pos.z = wz;
    }
    void sg; void P2;
  }
  // under the door: is the other side lit while this one is not?
  shine(dt, lit, feet) {
    const D = this.w.dark ? 1 : 0; for (let i = 0; i < 2; i++) { const o = this.glow[i], m = o.material, me = lit(this.sides[i]), other = lit(this.sides[1 - i]), to = Math.max(0, other - me * 0.92) * (1 - Math.min(1, Math.abs(this.a) * 3)); m.opacity += (to - m.opacity) * Math.min(1, dt * 8); o.visible = m.opacity > 0.01; m.color.setRGB(1, 0.69, 0.35).multiplyScalar(clamp(1.7 / (this.w.eye || 1), 0.2, 1)); }      // (lamp light, not white, however wide the eye is open)
    if (this.pane) this.pane.emissiveIntensity += (0.5 * Math.abs(lit(this.sides[0]) - lit(this.sides[1])) - this.pane.emissiveIntensity) * Math.min(1, dt * 8);      // (frosted glass glows on the dark side of a lit room)
    void D; void feet;
  }
}

// ---------------------------------------------------------------- what they are made of
let GM = null, PM = null, CM = null; const FM = new Map();
function glassMat(low) { if (GM) return GM; const { tex } = prints(low), S = SLOT.glass, k = low ? 0.75 : 1, c = document.createElement('canvas'); c.width = c.height = 256; const cut = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 256, 256); g.drawImage(tex.image, S[0] * k, S[1] * k, S[2] * k, S[3] * k, 0, 0, 256, 256); }; cut(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; GM = new THREE.MeshStandardMaterial({ map: t, color: 0xf4fbfa, roughness: 0.22, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffe2b4, emissiveMap: t, emissiveIntensity: 0 }); return GM; }
function paintMat() { return PM || (PM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); }
function clothMat() { return CM || (CM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); }
export function doorWood(name, color, rough) { const m = texMat(name, { size: 1, rough, color }).clone(); m.vertexColors = true; m.userData = { uvSize: 1, tone: [name, color, rough] }; return m; }
function frameMat(wood) { if (!FM.has(wood)) { const t = wood.userData.tone || ['walnut', 0xffffff, 0.5], m = texMat(t[0], { size: 1, rough: t[2] + 0.04, color: new THREE.Color(t[1]).multiplyScalar(0.94).getHex() }); FM.set(wood, m); } return FM.get(wood); }

// ---------------------------------------------------------------- all of them
export class Doors {
  constructor(w) { this.w = w; this.t = 0; const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }); this.feet = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.4).rotateX(-Math.PI / 2), m); o.visible = false; o.renderOrder = 3; w.live(o); return o; }); this.leafU = U.giLeaf ? U.giLeaf.value : null; }
  update(dt, actors, view) {
    const w = this.w; for (const d of w.doors) d.update(dt, actors, view, w);
    // for the light: where each leaf is standing just now (js/light.js lets a lamp through only past its edge)
    if (U.giLeaf) w.doors.forEach((d, i) => { const h = d.base + d.a, c = Math.cos(h), s = -Math.sin(h); U.giLeaf.value[i].set(d.hx, d.hz, d.hx + c * d.L, d.hz + s * d.L); U.giDoor.value[i] = d.pivot2 ? Math.min(1, Math.abs(d.a) / 1.1) : Math.min(1, Math.abs(d.a) / 1.25); });
    this.t -= dt; if (this.t > 0 && dt > 0) return; const step = 0.05; this.t = step;
    const night = w.tod === 'night' ? 1 : w.tod === 'evening' ? 0.75 : 0.12, lit = (r) => { if (!r) return 0; if (r === 'yard') return w.tod === 'night' ? 0 : w.tod === 'evening' ? 0.12 : 0.55; const q = w.devices['light_' + r]; return q && q.on ? night : r === 'hall' ? 0.0 : w.tod === 'day' || w.tod === 'morning' ? (r === 'hall' ? 0 : 0.13) : 0; };
    for (const d of w.doors) d.shine(step, lit);
    // two feet standing on the far side of a lit door
    const dad = this.dad, m = this.feet[0].material; let on = false;
    if (dad && dad.visible) for (const d of w.doors) {
      const [u, n] = d.uv(dad.pos.x, dad.pos.z); if (Math.abs(n) > 0.95 || u < 0.05 || u > d.L - 0.05 || Math.abs(d.a) > 0.1) continue; const i = n > 0 ? 1 : 0, g = d.glow[i]; if (!g.visible) continue;
      ['L', 'R'].forEach((s, k) => { const f = dad.bones[s + '_Foot'].getWorldPosition(P0), [fu] = d.uv(f.x, f.z), [wx, wz] = d.at(fu, (i ? -1 : 1) * 0.225); this.feet[k].position.set(wx, 0.0175, wz); this.feet[k].rotation.y = d.alongX ? 0 : Math.PI / 2; }); m.opacity = Math.min(0.9, g.material.opacity * 1.2) * clamp(1.4 - Math.abs(n) * 1.3, 0, 1); on = true; break;
    }
    for (const f of this.feet) f.visible = on;
  }
}
