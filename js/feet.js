// What the kids have on their feet. At home it is socks (Saif's white sports ones, Salma's pink ones, Hammoudeh's two that
// never matched, his big toe looking out of one of them); slides over the socks to step outside; and the shoes they were
// modelled with when they are properly dressed. The shoes are part of the body, so its feet are left out while something
// else is worn, and a foot of our own is put there on the same bones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flatMat } from './assets.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// A foot as a run of slices from the toes back round the heel and up the leg, in centimetres on a grown boy's foot:
// [top f,z, bottom f,z, half width, sideways] with f forward of the ankle and z up from the floor
const SLICE = [
  [18.7, 1.9, 18.7, 1.3, 0.25, -0.9], [18.4, 2.7, 18.4, 0.5, 2.1, -0.75], [17.3, 3.3, 17.4, 0.12, 3.45, -0.5], [15.2, 3.75, 15.4, 0, 4.25, -0.2], [12.6, 4.5, 12.7, 0, 4.5, 0],
  [9.6, 5.8, 9.5, 0.12, 4.15, 0], [6.9, 7.5, 6.2, 0.3, 3.7, 0], [5.2, 9.0, 3.0, 0.25, 3.35, 0], [4.55, 9.9, 0.1, 0.05, 3.2, 0], [4.25, 10.6, -2.8, 0.15, 3.12, 0], [4.05, 11.3, -4.7, 1.3, 3.05, 0],
  [3.9, 12.0, -5.35, 3.4, 3.0, 0], [3.8, 12.9, -5.25, 6.2, 2.98, 0], [3.75, 14.2, -4.75, 9.5, 2.98, 0], [3.8, 16, -4.6, 13.4, 3.1, 0], [3.95, 18.2, -4.9, 17.4, 3.35, 0], [4.15, 20, -5.2, 19.8, 3.62, 0], [4.35, 22.6, -5.6, 22.6, 3.85, 0]];
const LIP = [[4.05, 22.8, -5.3, 22.8, 3.55, 0], [3.95, 21.4, -5.15, 21.4, 3.4, 0]];
const SEG = 22;

// ---------------------------------------------------------------- the pictures on the socks (across: round the foot, up: from toe to cuff)
const DRAW = {
  big: (g, w, h, y) => {
    g.fillStyle = '#eceae3'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9bcc0'; g.fillRect(0, y(0), w, y(3.2) - y(0)); heel(g, w, y, '#b9bcc0');
    for (const [a, b, c] of [[15.75, 16.0, '#1f3f7a'], [16.2, 16.45, '#b3202a'], [16.6, 16.8, '#1f3f7a']]) { g.fillStyle = c; g.fillRect(0, y(a), w, y(b) - y(a)); }
  },
  kidL: (g, w, h, y) => { g.fillStyle = '#3f8f5a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0c93a'; for (let k = 0; k < 16; k += 2) g.fillRect(0, y(3 + k * 0.85), w, 7); g.fillRect(0, y(0), w, y(2.9) - y(0)); heel(g, w, y, '#f0c93a'); },
  kidR: (g, w, h, y) => {
    g.fillStyle = '#e07a32'; g.fillRect(0, 0, w, h); heel(g, w, y, '#2f5fa8'); g.fillStyle = '#2f5fa8'; g.fillRect(0, y(15.8), w, h); g.fillStyle = '#fff'; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((i + (j % 2) * 0.5 + 0.25) * w / 6, y(4 + j * 2), 5.5, 0, 7); g.fill(); }
  },
  sis: (g, w, h, y) => {
    g.fillStyle = '#f0b9c9'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6f8'; g.fillRect(0, y(0), w, y(2.8) - y(0)); heel(g, w, y, '#fff6f8'); g.fillRect(0, y(15.8), w, h);
    g.fillStyle = '#d4567f'; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const x = (i + (j % 2) * 0.5 + 0.25) * w / 5, q = y(3.9 + j * 2.4), s = 6.5; g.beginPath(); g.moveTo(x, q + s); g.bezierCurveTo(x - s * 1.9, q - s * 0.2, x - s * 0.8, q - s * 1.5, x, q - s * 0.4); g.bezierCurveTo(x + s * 0.8, q - s * 1.5, x + s * 1.9, q - s * 0.2, x, q + s); g.fill(); }
  },
};
function heel(g, w, y, col) { g.fillStyle = col; for (const x of [0.5]) { g.beginPath(); g.ellipse(x * w, y(10.6), w * 0.2, (y(13) - y(8.3)) / 2, 0, 0, 7); g.fill(); } }
const texOf = {}; let knit = null;
function sockTex(id) {
  if (texOf[id]) return texOf[id]; const W = 256, Hh = 512, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'), y = (s) => s / 17 * Hh;
  DRAW[id](g, W, Hh, y);
  // worn grey under the sole, darkest at the heel and the ball; and the knit
  for (const [s0, s1, a] of [[2.5, 6, 0.2], [7.5, 9.8, 0.22], [2, 10, 0.1]]) { const G = g.createLinearGradient(0, y(s0), 0, y(s1)); G.addColorStop(0, 'rgba(70,62,52,0)'); G.addColorStop(0.5, `rgba(70,62,52,${a})`); G.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = G; g.fillRect(W * 0.36, y(s0), W * 0.28, y(s1) - y(s0)); }
  g.fillStyle = 'rgba(0,0,0,.055)'; for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1.4, Hh); g.fillStyle = 'rgba(255,255,255,.05)'; for (let q = 0; q < Hh; q += 4) g.fillRect(0, q, W, 1.4);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return (texOf[id] = t);
}
function knitTex() {
  if (knit) return knit; const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i % 8) / 8, v = ((j + (u < 0.5 ? u : 1 - u) * 10) % 8) / 8, k = 120 + 90 * Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(v * 6.283)), o = (j * n + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = k; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); knit = new THREE.CanvasTexture(c); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.repeat.set(5, 9); return knit;
}

// ---------------------------------------------------------------- one foot
// F: this avatar's own frame: where the ankle is, which way the toes point, its size
function frame(sk, side) {
  const at = (n) => { const i = sk.bones.findIndex((b) => b.name === `Bip01_${side}_${n}` || b.name === `Bip01 ${side} ${n}`); return { i, p: new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()) }; };
  const foot = at('Foot'), toe = at('Toe0'), calf = at('Calf'), dx = toe.p.x - foot.p.x, dy = toe.p.y - foot.p.y, d = Math.hypot(dx, dy), out = side === 'L' ? 1 : -1;
  return { foot, toe, calf, fx: dx / d, fy: dy / d, sx: -dy / d * out, sy: dx / d * out, out, k: d / 13.81, kz: foot.p.z / 10.16, lean: [(calf.p.x - foot.p.x) / (calf.p.z - foot.p.z), (calf.p.y - foot.p.y) / (calf.p.z - foot.p.z)] };
}
// (f forward, s outward, z up, in the slices' centimetres) -> the body's own space
function place(F, f, s, z, lift = 0) {
  const az = F.foot.p.z, zz = z <= 10.16 ? lift + z * F.kz * (az - lift) / az : az + (z - 10.16) * F.k, up = Math.max(0, zz - az);
  return [F.foot.p.x + (F.fx * f + F.sx * s) * F.k + F.lean[0] * up, F.foot.p.y + (F.fy * f + F.sy * s) * F.k + F.lean[1] * up, zz];
}
function skin(F, f, z) { const t = sm(11.8, 15.2, f), c = sm(11, 17.5, z) * (1 - t); return [[F.toe.i, F.foot.i, F.calf.i, 0], [t, Math.max(0, 1 - t - c), c, 0]]; }
function rim(sl, a, grow = 0) {          // a point on a slice: a = 0 the top, PI the sole or heel; flattish underneath
  const c = Math.cos(a), s = Math.sin(a), e = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p), under = c < 0 ? 0.8 : 1, side = c < 0 ? 0.78 : 0.94, u = e(c, under), w = (sl[4] + grow) * e(s, side), mf = (sl[0] + sl[2]) / 2, mz = (sl[1] + sl[3]) / 2, L = Math.hypot(sl[0] - sl[2], sl[1] - sl[3]) / 2 || 1, g = 1 + grow / L;
  return [mf + (sl[0] - sl[2]) / 2 * u * g, w + sl[5], mz + (sl[1] - sl[3]) / 2 * u * g];
}
function build(pos, uv, si, sw, ix) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const flip = (ix) => { for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return ix; };
function sock(F, lift) {
  const S = [...SLICE, ...LIP], pos = [], uv = [], si = [], sw = [], ix = [], n = SEG + 1;
  S.forEach((sl, j) => { for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, [f, s, z] = rim(sl, a), wr = j > 7 && j < 16 ? 0.05 * Math.sin(j * 2.1 + a * 2) : 0, p = place(F, f + wr, s * (1 + wr * 0.3), Math.max(0, z), lift), [I, W] = skin(F, (sl[0] + sl[2]) / 2, (sl[1] + sl[3]) / 2); pos.push(...p); uv.push(F.out > 0 ? i / SEG : 1 - i / SEG, Math.min(j, 17) / 17); si.push(...I); sw.push(...W); } });
  for (let j = 0; j + 1 < S.length; j++) for (let i = 0; i < SEG; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = build(pos, uv, si, sw, F.out > 0 ? ix : flip(ix)); weld(g, n, S.length); return g;
}
// the seam where the slices close: one normal on both sides of it; the tip of the toes closed
function weld(g, n, rows) { const N = g.attributes.normal; for (let j = 0; j < rows; j++) { const a = j * n, b = a + n - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
function blobAt(F, f, s, z, r, sx, sy, sz, lift, tilt = 0) {
  const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position, pos = [], uv = [], si = [], sw = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * r * sx, b = p.getY(i) * r * sy, c = p.getZ(i) * r * sz, q = place(F, f + a * Math.cos(tilt) - c * Math.sin(tilt), s + b, z + a * Math.sin(tilt) + c * Math.cos(tilt), lift); pos.push(...q); uv.push(0, 0); si.push(F.toe.i, 0, 0, 0); sw.push(1, 0, 0, 0); }
  const ix = [...g.index.array]; const q = build(pos, uv, si, sw, F.out > 0 ? ix : flip(ix)); return q;
}
// a slide: a thick moulded sole with a raised edge, and a broad strap over the foot
const between = (f) => { let j = 0; while (j < SLICE.length - 1 && SLICE[j + 1][0] > f) j++; const a = SLICE[j], b = SLICE[j + 1], t = clamp((a[0] - f) / (a[0] - b[0]), 0, 1); return a.map((v, i) => lerp(v, b[i], t)); };
const SOLE = [[-6.6, 0.5], [-6.3, 2.4], [-5, 3.6], [-2.5, 4.15], [1, 4.1], [5, 4.35], [9, 4.95], [12.5, 5.3], [15.5, 5.1], [18, 4.2], [19.7, 2.7], [20.3, 0.6]];
function slide(F, lift, rigid) {
  const parts = [], z0 = 0, z1 = lift / F.kz + 0.15, W = (f) => (rigid ? [[0, 0, 0, 0], [1, 0, 0, 0]] : (() => { const t = 0.75 * sm(12, 17, f); return [[F.toe.i, F.foot.i, 0, 0], [t, 1 - t, 0, 0]]; })());
  const at = (f, s, z) => (rigid ? [s * F.k * F.out, z * F.kz, f * F.k].map((v) => v * 0.01) : place(F, f, s, z, 0));
  { // the sole: rings at rising heights round the outline, then the footbed
    const line = []; for (const [f, w] of SOLE) line.push([f, w]); for (const [f, w] of [...SOLE].reverse()) line.push([f, -w * (f > 8 ? 0.98 : 1)]);
    const curve = new THREE.CatmullRomCurve3(line.map(([f, s]) => new THREE.Vector3(f, s, 0)), true, 'catmullrom', 0.5), N = 44, pt = curve.getPoints(N).slice(0, N), rings = [[0.93, z0], [0.985, z0 + 0.12], [1.0, z0 + 0.5], [0.985, z1 * 0.62], [1.005, z1 + 0.25], [0.985, z1 + 0.5], [0.93, z1 + 0.42], [0.88, z1 + 0.02], [0.5, z1 - 0.1], [0.02, z1 - 0.1]];
    const pos = [], uv = [], si = [], sw = [], ix = []; rings.forEach(([k, z]) => { pt.forEach((q, i) => { const f = 6.8 + (q.x - 6.8) * k, s = q.y * k, [I, w] = W(f); pos.push(...at(f, s - 0.15 * sm(10, 19, f), z)); uv.push(i / N, z); si.push(...I); sw.push(...w); }); });
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; ix.push(a, b, c, b, d, c); }
    const under = []; for (let i = 1; i + 1 < N; i++) under.push(0, i + 1, i); parts.push(build(pos, uv, si, sw, F.out > 0 ? [...ix, ...under] : flip([...ix, ...under])));
  }
  { // the strap: over the instep from one side of the sole to the other
    const rows = 7, cols = 18, f0 = 14.2, f1 = 6.6, pos = [], uv = [], si = [], sw = [], ix = [], put = (g0) => { for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const t = i / cols, a = lerp(-1.95, 1.95, t), edge = 0.7 * Math.abs(Math.cos(a)), f = lerp(f0 - edge * 0.8, f1 + 1.4 * Math.abs(Math.sin(a)), j / rows), sl = between(f), q = rim(sl, a, g0 + (Math.abs(a) > 1.3 ? 0.35 : 0)), zz = Math.max(z1 * 0.55, q[2] * (1 - z1 / 10.16) + z1), [I, w] = W(f); pos.push(...at(f, q[1] * 1.02, zz)); uv.push(t, j / rows); si.push(...I); sw.push(...w); } };
    put(0.55); put(0.2); const n = cols + 1, o = (rows + 1) * n;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * n + i; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); const b = a + o; ix.push(b, b + n, b + 1, b + 1, b + n, b + n + 1); }
    for (let i = 0; i < cols; i++) { ix.push(i, i + o, i + 1, i + 1, i + o, i + o + 1); const a = rows * n + i; ix.push(a, a + 1, a + o, a + 1, a + o + 1, a + o); }
    parts.push(build(pos, uv, si, sw, F.out > 0 ? ix : flip(ix)));
  }
  const g = mergeGeometries(parts); if (rigid) { g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); } return g;
}

export const SLIDES = { big: 0x24405f, kid: 0xb5442e, sis: 0xc06a8c };
const slideMat = (key) => flatMat(SLIDES[key] || 0x3b3b3f, { rough: 0.5 });
const sockMat = (id) => { const m = new THREE.MeshStandardMaterial({ map: sockTex(id), roughness: 0.96, bumpMap: knitTex(), bumpScale: 0.6 }); m.name = 'sock'; return m; };

export class Feet {
  constructor(char) {
    this.c = char; this.kind = 'shoes'; this.parts = { socks: [], slides: [] }; this.swap = [];
    const body = []; char.model.traverse((o) => { if (o.isSkinnedMesh && /_body$/.test([].concat(o.material)[0].name)) body.push(o); }); if (!body.length) return;
    this.F = ['L', 'R'].map((s) => frame(body[0].skeleton, s));
    for (const m of body) {                     // the same body without its shoes
      const g = m.geometry, ix = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, B = m.skeleton.bones, seen = new Int8Array(si.count), p = g.attributes.position, zc = this.F[0].foot.p.z;
      const foot = (i) => { if (seen[i]) return seen[i] > 0; let b = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > bw) { bw = w; b = si.getComponent(i, j); } } const y = char.key === 'big' ? p.getZ(i) < zc * 1.95 : /Foot|Toe/.test(B[b].name) && p.getZ(i) < zc * 1.22;      /* (bare shins: whatever the sock covers) */ seen[i] = y ? 1 : -1; return y; };
      const keep = []; let cut = 0; for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2); if (foot(a) && foot(b) && foot(d)) cut++; else keep.push(a, b, d); }
      if (cut) this.swap.push({ g, full: ix, bare: new THREE.BufferAttribute(ix.count > 0 && si.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1) });
    }
    const add = (geo, mat, kind) => { const o = new THREE.SkinnedMesh(geo, mat); o.bind(body[0].skeleton, body[0].bindMatrix); o.castShadow = true; o.frustumCulled = false; o.userData.feet = true; o.visible = false; body[0].parent.add(o); o.position.copy(body[0].position); o.quaternion.copy(body[0].quaternion); o.scale.copy(body[0].scale); this.parts[kind].push(o); return o; };
    const key = char.key, ids = key === 'kid' ? ['kidL', 'kidR'] : [key, key], mats = ids.map(sockMat), LIFT = 1.55;
    this.F.forEach((F, i) => {
      add(sock(F, 0), mats[i], 'socks'); add(sock(F, LIFT * F.k), mats[i], 'slides'); add(slide(F, LIFT * F.k, false), slideMat(key), 'slides');
      if (key === 'kid' && i === 1) for (const [l, kind] of [[0, 'socks'], [LIFT * F.k, 'slides']]) {         // the toe that got out
        add(mergeGeometries([blobAt(F, 18.35, -2.15, 1.75, 1.32, 1.25, 1, 0.95, l)]), flatMat(0xd9a07c, { rough: 0.55 }), kind); add(blobAt(F, 19.15, -2.15, 2.62, 0.72, 1.05, 1, 0.28, l, -0.5), flatMat(0xf0cdb8, { rough: 0.3 }), kind); add(blobAt(F, 17.35, -2.15, 1.75, 1.6, 0.5, 1.02, 0.98, l), flatMat(0x7a3512, { rough: 0.95 }), kind);
      }
    });
    this.wear('socks');
  }
  wear(kind) {
    if (this.kind === kind || !this.F) return; this.kind = kind; const bare = kind !== 'shoes';
    for (const s of this.swap) s.g.setIndex(bare ? s.bare : s.full);
    for (const k of ['socks', 'slides']) for (const o of this.parts[k]) o.visible = k === kind;
  }
  // a pair of them standing on the floor, toes towards +Z
  static pair(char) {
    const F = char.feet.F, g = new THREE.Group(); F.forEach((f, i) => { const m = new THREE.Mesh(slide(f, 1.55 * f.k, true), slideMat(char.key)); m.castShadow = true; m.position.x = (i ? -1 : 1) * 0.062; m.rotation.y = (i ? -1 : 1) * (0.05 + 0.07 * i); m.position.z = i * 0.035; g.add(m); }); return g;
  }
}
