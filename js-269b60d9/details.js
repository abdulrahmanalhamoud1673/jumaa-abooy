// The things that make it somebody's house: photographs of the family on the walls, slippers by the sofa, jars of pickles, the
// olive oil tins, posters, school bags, a canary. Thousands of small pieces, but only a handful of draws: everything here is
// painted with colours carried by the corners (three materials) or cut from one printed sheet (one more).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch, U } from './light.js';
import { jersey, fabric } from './cloth.js';

const F = '"Cairo","Segoe UI",sans-serif', AM = '"Amiri","Traditional Arabic","Segoe UI",serif';
let seed = 7; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const t = seed / 2147483647; return b === undefined ? t * a : a + t * (b - a); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- carpets
// Drawn as a weaver would: one quarter, mirrored twice. Vines, palmettes and little flowers on a deep ground, a lozenge in
// the middle, three borders, a fringe at both ends, and the slight streaks wool takes from the dye.
export function carpet({ ground = '#7a1c22', second = '#16294a', ivory = '#e9dcbd', gold = '#c08a3e', w = 768, h = 1152, medallion = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), fr = 26, W = w, H = h - fr * 2; seed = 11 + w + ground.charCodeAt(2);
  g.clearRect(0, 0, w, h); g.strokeStyle = '#e6dcc3'; g.lineWidth = 1.6; for (let x = 3; x < w; x += 5) for (const [a, b] of [[0, fr], [h - fr, h]]) { g.beginPath(); g.moveTo(x + rnd(-2, 2), a === 0 ? 2 + rnd(6) : b - 2 - rnd(6)); g.lineTo(x, a === 0 ? fr + 2 : a - 2); g.stroke(); }
  const q = document.createElement('canvas'); q.width = W / 2; q.height = H / 2; const t = q.getContext('2d'), qw = W / 2, qh = H / 2;      // the quarter: its corner (0,0) is the corner of the carpet
  const flower = (x, y, r, a = ivory, b = gold, n = 8) => { t.save(); t.translate(x, y); t.rotate(rnd(6)); for (const [k, col] of [[1, a], [0.62, b]]) { t.fillStyle = col; for (let i = 0; i < n; i++) { t.rotate(6.2832 / n); t.beginPath(); t.ellipse(r * k * 0.55, 0, r * k * 0.5, r * k * 0.24, 0, 0, 7); t.fill(); } } t.fillStyle = second; t.beginPath(); t.arc(0, 0, r * 0.18, 0, 7); t.fill(); t.restore(); };
  const leaf = (x, y, r, a, col) => { t.save(); t.translate(x, y); t.rotate(a); t.fillStyle = col; t.beginPath(); t.moveTo(0, 0); t.quadraticCurveTo(r * 0.5, -r * 0.42, r, 0); t.quadraticCurveTo(r * 0.5, r * 0.42, 0, 0); t.fill(); t.restore(); };
  const vine = (x0, y0, x1, y1, bow, col) => { const N = 14, dx = x1 - x0, dy = y1 - y0; t.strokeStyle = col; t.lineWidth = 2; t.beginPath(); for (let i = 0; i <= N; i++) { const k = i / N, s = Math.sin(k * Math.PI * 2) * bow, x = x0 + dx * k - dy / Math.hypot(dx, dy) * s, y = y0 + dy * k + dx / Math.hypot(dx, dy) * s; i ? t.lineTo(x, y) : t.moveTo(x, y); if (i % 2) { leaf(x, y, 13, Math.atan2(dy, dx) + (i % 4 === 1 ? 1 : -1), i % 3 ? col : gold); } } t.stroke(); };
  t.fillStyle = ground; t.fillRect(0, 0, qw, qh);
  const B = W * 0.135;
  // the field
  for (let i = 0; i < 9; i++) vine(B + rnd(qw - B), B + rnd(qh - B), B + rnd(qw - B), B + rnd(qh - B), 26, i % 2 ? '#5d7a55' : gold);
  for (let y = B + 26; y < qh; y += 48) for (let x = B + 26 + (Math.round(y / 48) % 2) * 24; x < qw; x += 48) { const r = 9 + rnd(9); flower(x + rnd(-7, 7), y + rnd(-7, 7), r, rnd() > 0.4 ? ivory : '#c9705a', rnd() > 0.5 ? gold : second, 6 + Math.floor(rnd(3))); }
  if (medallion) {
    const lob = (rx, ry, col, n = 7) => { t.fillStyle = col; t.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI / 2, k = 1 + 0.075 * Math.abs(Math.sin(a * n)), x = qw - Math.cos(a) * rx * k, y = qh - Math.sin(a) * ry * k; i ? t.lineTo(x, y) : t.moveTo(x, y); } t.lineTo(qw, qh); t.closePath(); t.fill(); };
    lob(qw * 0.60, qh * 0.62, gold); lob(qw * 0.585, qh * 0.605, second); for (let i = 0; i < 16; i++) { const a = rnd(Math.PI / 2), k = 0.5 + rnd(0.42); flower(qw - Math.cos(a) * qw * 0.54 * k, qh - Math.sin(a) * qh * 0.56 * k, 9 + rnd(6), i % 3 ? ivory : '#c9705a', gold); }
    lob(qw * 0.33, qh * 0.34, ivory, 5); lob(qw * 0.315, qh * 0.325, ground, 5); flower(qw * 0.84, qh * 0.84, 15); lob(qw * 0.13, qh * 0.13, gold, 3); flower(qw, qh, 24, ivory, ground, 12);
    // the corner pieces
    t.fillStyle = gold; t.beginPath(); t.moveTo(B, B); t.lineTo(qw * 0.63, B); t.bezierCurveTo(qw * 0.5, B + 40, qw * 0.36, qh * 0.24, B, qh * 0.46); t.fill(); t.fillStyle = second; t.beginPath(); t.moveTo(B, B); t.lineTo(qw * 0.60, B); t.bezierCurveTo(qw * 0.47, B + 36, qw * 0.34, qh * 0.225, B, qh * 0.44); t.fill();
    for (const [x, y, r] of [[0.33, 0.21, 17], [0.42, 0.185, 11], [0.31, 0.3, 11], [0.36, 0.245, 8], [0.5, 0.18, 8], [0.29, 0.37, 8]]) flower(qw * x, qh * y, r);
  }
  // the borders: a wide one of palmettes between two narrow ones
  const band = (a, b, col) => { t.fillStyle = col; t.fillRect(a, a, qw, b - a); t.fillRect(a, a, b - a, qh); };
  band(0, B, ivory); band(4, 14, ground); band(18, 30, gold); band(33, B - 24, second); band(B - 21, B - 9, ground); band(B - 6, B - 3, second);
  const m = (33 + B - 24) / 2, along = (len, f) => { const n = Math.round((len - m) / 46); for (let i = 0; i <= n; i++) f(m + (len - m) * i / n, i); };
  along(qw, (u, i) => { flower(u, m, i % 2 ? 15 : 10, i % 2 ? ivory : '#c9705a'); leaf(u + 14, m, 15, 0.5, '#5d7a55'); leaf(u + 14, m, 15, -0.5, '#5d7a55'); }); along(qh, (u, i) => { if (i) { flower(m, u, i % 2 ? 15 : 10, i % 2 ? ivory : '#c9705a'); leaf(m, u + 14, 15, 1.1, '#5d7a55'); leaf(m, u + 14, 15, 2.05, '#5d7a55'); } });
  for (let u = 24; u < Math.max(qw, qh); u += 13) for (const [k, col] of [[24, ground], [B - 15, ivory]]) { t.fillStyle = col; for (const [x, y] of [[u, k], [k, u]]) { t.beginPath(); t.arc(x, y, 2.6, 0, 7); t.fill(); } }
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(sx > 0 ? 0 : W, sy > 0 ? fr : fr + H); g.scale(sx, sy); g.drawImage(q, 0, 0); g.restore(); }
  // wool: streaks across, a thread every other row
  for (let y = fr; y < fr + H; y += 2) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,210' : '10,5,10'},${rnd(0.07).toFixed(3)})`; g.fillRect(0, y, W, 2); }
  g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = fr; y < fr + H; y += 4) g.fillRect(0, y, W, 1);
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}
let woolN = null;
export function carpetMesh(w, l, opt, low) {
  if (!woolN) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), im = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const y = i >> 6, x = i & 63, k = Math.sin((y % 4) / 4 * 6.283), j = Math.sin(((x + (y >> 2) % 2 * 3) % 6) / 6 * 6.283); im.data.set([128 + j * 34 + rnd(-14, 14), 128 + k * 46 + rnd(-14, 14), 235, 255], i * 4); } g.putImageData(im, 0, 0); woolN = new THREE.CanvasTexture(c); woolN.wrapS = woolN.wrapT = THREE.RepeatWrapping; }
  const n = woolN.clone(); n.repeat.set(w * 9, l * 9); n.needsUpdate = true;
  const k = low ? 0.67 : 1, m = new THREE.MeshStandardMaterial({ map: carpet({ ...opt, w: Math.round((opt.w || 768) * k / 2) * 2, h: Math.round((opt.h || 1152) * k / 2) * 2 }), normalMap: n, roughness: 1, alphaTest: 0.35 }); m.defines.SOAK = ''; m.normalScale.set(0.8, 0.8);
  // a little thickness and a slightly tired edge
  const g = new THREE.PlaneGeometry(w, l, 14, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / (w / 2), v = Math.abs(p.getY(i)) / (l / 2), e = Math.max(u, v); p.setZ(i, (e > 0.99 ? 0 : 0.007) + (e > 0.85 && e < 0.99 ? Math.max(0, Math.sin(p.getX(i) * 5.1 + p.getY(i) * 7.3)) * 0.004 : 0)); } g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.y = 0.004; o.receiveShadow = true; return o;
}

// a round shaggy rug: strands of two shades lying every which way
export function fluffy(r, a, b) {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), h = n / 2; seed = 91; const A = new THREE.Color(a), B = new THREE.Color(b), q = new THREE.Color();
  for (let i = 0; i < 15000; i++) { const t = rnd(6.283), k = Math.sqrt(rnd()) * 0.965, x = h + Math.cos(t) * k * h, y = h + Math.sin(t) * k * h, d = t + rnd(-1.1, 1.1), L = 7 + rnd(9), ring = Math.abs(k - 0.72) < 0.07 || k < 0.2 ? 1 : 0; q.copy(A).lerp(B, ring ? 0.9 : rnd(0.18)).multiplyScalar(rnd(0.62, 1.06)); g.strokeStyle = '#' + q.getHexString(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(d) * L, y + Math.sin(d) * L); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 1, alphaTest: 0.4 })); m.rotation.x = -Math.PI / 2; return m;
}

// ---------------------------------------------------------------- the printed sheet
class Sheet {
  constructor(low) { this.S = 2048; this.k = low ? 0.5 : 1; this.c = document.createElement('canvas'); this.c.width = this.c.height = this.S * this.k; this.g = this.c.getContext('2d'); this.g.scale(this.k, this.k); this.g.fillStyle = '#ddd'; this.g.fillRect(0, 0, this.S, this.S); this.x = this.y = this.row = 0; this.at = {}; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; }
  add(id, w, h, draw) { (this.q || (this.q = [])).push([id, w, h, draw]); }
  lay() { for (const a of this.q.sort((a, b) => b[2] - a[2])) this.fit(...a); this.q = null; }        // (tall ones first, so the rows pack tight)
  fit(id, w, h, draw) { if (this.x + w + 4 > this.S) { this.x = 0; this.y += this.row + 4; this.row = 0; } if (this.y + h > this.S) { console.warn('sheet full', id); return; } this.at[id] = [this.x, this.y, w, h]; this.x += w + 4; this.row = Math.max(this.row, h); this.draw(id, draw); }
  draw(id, f) { const [x, y, w, h] = this.at[id], g = this.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; f(g, w, h); g.restore(); this.t.needsUpdate = true; }
  uv(geo, id) { const [x, y, w, h] = this.at[id], u = geo.attributes.uv, S = this.S, e = 1; for (let i = 0; i < u.count; i++) u.setXY(i, (x + e + u.getX(i) * (w - 2 * e)) / S, 1 - (y + e + (1 - u.getY(i)) * (h - 2 * e)) / S); return geo; }
}
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
const text = (g, s, x, y, size, c, font = F, wt = 700) => { g.fillStyle = c; g.font = `${wt} ${size}px ${font}`; g.fillText(s, x, y); };

function prints(S) {
  const cloudy = (g, w, h, a, b) => { const r = g.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, w * 0.8); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, w, h); };
  S.add('family', 640, 460, (g, w, h) => cloudy(g, w, h, '#8f7a5e', '#3d2f22'));
  for (const k of ['dad', 'mom', 'big', 'kid', 'sis']) S.add('p_' + k, 200, 250, (g, w, h) => cloudy(g, w, h, '#9a8a70', '#4a3c2c'));
  S.add('wedding', 300, 390, (g, w, h) => cloudy(g, w, h, '#b09a78', '#59452f'));
  // paintings
  S.add('petra', 460, 340, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#d98f5a'); s.addColorStop(1, '#8f4a2c'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${90 + rnd(130)},${40 + rnd(60)},${25 + rnd(30)},.35)`; g.lineWidth = 2 + rnd(7); g.beginPath(); const y = rnd(h); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rnd(-40, 40), w * 0.6, y + rnd(-40, 40), w, y + rnd(-20, 20)); g.stroke(); }
    g.fillStyle = '#f0c28c'; g.fillRect(150, 26, 160, h); g.fillStyle = '#e2a06a'; g.fillRect(156, 40, 148, h);
    g.fillStyle = '#f3d3a4'; g.beginPath(); g.moveTo(146, 178); g.lineTo(230, 136); g.lineTo(314, 178); g.fill(); g.fillRect(150, 178, 160, 12); g.fillRect(150, 300, 160, 10);
    for (let i = 0; i < 6; i++) { const x = 158 + i * 27; g.fillStyle = '#f3d3a4'; g.fillRect(x, 190, 11, 112); g.fillStyle = 'rgba(90,40,20,.5)'; g.fillRect(x + 8, 190, 5, 112); }
    g.fillStyle = '#3a1a10'; g.fillRect(216, 214, 28, 88); g.fillStyle = '#f3d3a4'; for (const x of [166, 214, 266]) { g.fillRect(x, 80, 30, 54); g.fillStyle = 'rgba(70,30,15,.6)'; g.fillRect(x + 9, 92, 12, 34); g.fillStyle = '#f3d3a4'; } g.beginPath(); g.moveTo(208, 80); g.lineTo(229, 52); g.lineTo(250, 80); g.fill();
    g.fillStyle = '#5b2c1a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(112, h); g.lineTo(0, h); g.fill(); g.beginPath(); g.moveTo(w, 0); g.lineTo(318, 0); g.lineTo(356, h); g.lineTo(w, h); g.fill(); g.fillStyle = '#c98d5c'; g.fillRect(104, 310, 260, 30);
  });
  S.add('sea', 520, 300, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#4b5f8a'); s.addColorStop(0.35, '#e08a5c'); s.addColorStop(0.5, '#f6cf8a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 22, 0, 7); g.fill();
    g.fillStyle = '#7d6a80'; g.beginPath(); g.moveTo(0, 150); for (let x = 0; x <= w; x += 20) g.lineTo(x, 128 - Math.sin(x * 0.02) * 14 - rnd(6)); g.lineTo(w, 150); g.fill();
    for (let y = 148; y < h; y += 3) for (let x = 0; x < w; x += 26) { const k = Math.max(0, 1 - Math.abs(x - w * 0.62) / (40 + y * 0.7)); g.fillStyle = `rgba(${70 + k * 185},${90 + k * 110},${130 - k * 20},.9)`; g.fillRect(x + rnd(-10, 10), y, 28, 3); }
    g.fillStyle = '#efe6d6'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rnd(w), h - rnd(34), 10 + rnd(26), 4 + rnd(7), 0, 0, 7); g.fill(); }
  });
  S.add('olive', 300, 380, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#a9c6d8'); s.addColorStop(0.6, '#f0dfb8'); s.addColorStop(0.62, '#b89a5c'); s.addColorStop(1, '#8a6a3a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4f3c28'; g.lineCap = 'round'; for (const [a, b, c2, d, l] of [[150, 330, 140, 230, 34], [142, 250, 90, 170, 18], [142, 250, 200, 160, 20], [140, 240, 150, 130, 16]]) { g.lineWidth = l; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a - 14, (b + d) / 2, c2, d); g.stroke(); }
    for (let i = 0; i < 900; i++) { const a = rnd(6.283), r = Math.sqrt(rnd()), x = 148 + Math.cos(a) * 122 * r, y = 128 + Math.sin(a) * 84 * r; g.fillStyle = ['#5d7044', '#7f9160', '#9fae7c', '#46552f'][Math.floor(rnd(4))]; g.save(); g.translate(x, y); g.rotate(rnd(6)); g.beginPath(); g.ellipse(0, 0, 9, 2.8, 0, 0, 7); g.fill(); g.restore(); }
  });
  // the boys' walls
  S.add('team', 300, 420, (g, w, h) => {
    fill(g, w, h, '#0e2f55'); g.fillStyle = '#d9b13b'; g.beginPath(); g.moveTo(0, 300); g.lineTo(w, 190); g.lineTo(w, 250); g.lineTo(0, 360); g.fill(); g.fillStyle = '#c4302b'; g.beginPath(); g.moveTo(0, 368); g.lineTo(w, 258); g.lineTo(w, 274); g.lineTo(0, 384); g.fill();
    g.fillStyle = '#f4f1e6'; g.beginPath(); g.moveTo(150, 40); g.lineTo(226, 62); g.quadraticCurveTo(226, 170, 150, 206); g.quadraticCurveTo(74, 170, 74, 62); g.fill(); g.fillStyle = '#0e2f55'; g.beginPath(); g.moveTo(150, 54); g.lineTo(214, 73); g.quadraticCurveTo(212, 162, 150, 192); g.quadraticCurveTo(88, 162, 86, 73); g.fill();
    g.fillStyle = '#d9b13b'; g.beginPath(); g.moveTo(150, 150); g.quadraticCurveTo(96, 132, 100, 88); g.quadraticCurveTo(126, 104, 142, 104); g.lineTo(150, 84); g.lineTo(158, 104); g.quadraticCurveTo(174, 104, 200, 88); g.quadraticCurveTo(204, 132, 150, 150); g.fill(); text(g, 'نسور الحارة', w / 2, 328, 44, '#fff', F, 900); text(g, 'بطل الدوري… بالشارع', w / 2, 398, 22, '#f0d98a');
  });
  S.add('space', 300, 420, (g, w, h) => {
    cloudy(g, w, h, '#37306e', '#070716'); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.9)})`; g.fillRect(rnd(w), rnd(h), 1 + rnd(1.6), 1 + rnd(1.6)); }
    for (const [x, y, r, a, b] of [[96, 118, 54, '#e8a35a', '#7a3a1e'], [214, 236, 34, '#7fb8e8', '#1f3f6f'], [92, 300, 20, '#c9c9d4', '#4c4c5a']]) { const q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = '#f0cf9a'; g.lineWidth = 6; g.beginPath(); g.ellipse(96, 118, 84, 18, -0.35, 0.35, 2.8); g.stroke(); text(g, 'الفضاء', w / 2, 374, 46, '#fff', F, 900);
  });
  S.add('door', 260, 150, (g, w, h) => { fill(g, w, h, '#e8c21e'); g.fillStyle = '#141414'; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30 + 15, 0); g.lineTo(i * 30, 18); g.lineTo(i * 30 - 15, 18); g.fill(); g.beginPath(); g.moveTo(i * 30, h - 18); g.lineTo(i * 30 + 15, h - 18); g.lineTo(i * 30, h); g.lineTo(i * 30 - 15, h); g.fill(); } text(g, 'ممنوع الإزعاج', w / 2, 60, 33, '#141414', F, 900); text(g, '(إلا إذا في أكل)', w / 2, 100, 22, '#141414'); });
  S.add('table', 260, 190, (g, w, h) => { fill(g, w, h, '#fbfaf4'); text(g, 'برنامج الحصص', w / 2, 16, 18, '#a3232a'); const D = ['الأحد', 'الإثنين', 'الثلاثا', 'الأربعا', 'الخميس'], C = ['عربي', 'رياضيات', 'علوم', 'دين', 'إنجليزي', 'رياضة', 'وطنية']; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.fillStyle = c ? ['#dcebf7', '#f9e4d4', '#e3f2dc', '#f6e2ee'][(r + c) % 4] : '#eadfb8'; g.fillRect(w - 44 - c * 43 + (c ? 1 : 0), 32 + r * 31, 41, 29); text(g, c ? C[(r * 3 + c) % 7] : D[r], w - 23 - c * 43, 47 + r * 31, 11, '#222'); } });
  S.add('cert', 300, 210, (g, w, h) => { fill(g, w, h, '#fdf8e6'); g.strokeStyle = '#b8892e'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 2; g.strokeRect(18, 18, w - 36, h - 36); text(g, 'شهادة تقدير', w / 2, 52, 34, '#8a1f22', AM); text(g, 'للطالبة المجتهدة: سلمى', w / 2, 96, 20, '#222'); text(g, 'الأولى على الصف السادس', w / 2, 126, 18, '#444'); g.fillStyle = '#c4302b'; g.beginPath(); g.arc(64, 164, 18, 0, 7); g.fill(); text(g, 'مع تحيات المديرة', 200, 166, 15, '#555'); });
  // children's drawings
  const cray = (g, c, l = 4) => { g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = 'round'; };
  S.add('draw1', 210, 150, (g, w, h) => { fill(g, w, h, '#fffef8'); cray(g, '#e8b21e', 5); g.beginPath(); g.arc(176, 30, 15, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.beginPath(); g.moveTo(176 + Math.cos(a) * 20, 30 + Math.sin(a) * 20); g.lineTo(176 + Math.cos(a) * 29, 30 + Math.sin(a) * 29); g.stroke(); } cray(g, '#c4302b'); g.strokeRect(38, 66, 66, 56); g.beginPath(); g.moveTo(30, 68); g.lineTo(71, 32); g.lineTo(112, 68); g.stroke(); cray(g, '#2f6fd0'); g.strokeRect(62, 92, 17, 30); cray(g, '#3f8f3a', 5); g.beginPath(); for (let x = 6; x < 206; x += 7) g.lineTo(x, 126 + (x % 2 ? 0 : 7)); g.stroke(); cray(g, '#6b4423'); g.beginPath(); g.moveTo(148, 124); g.lineTo(148, 92); g.stroke(); cray(g, '#3f8f3a', 7); g.beginPath(); g.arc(148, 80, 14, 0, 7); g.stroke(); });
  S.add('draw2', 210, 150, (g, w, h) => { fill(g, w, h, '#fffdf4'); [['بابا', 48, 1.35, '#c4302b'], ['ماما', 96, 1.12, '#8a4aa0'], ['سيف', 134, 1.0, '#2f6fd0'], ['أنا', 172, 0.72, '#3f8f3a']].forEach(([n, x, s, c], i) => { cray(g, c, 4); const y = 118; g.beginPath(); g.arc(x, y - 62 * s, 11 * s, 0, 7); g.moveTo(x, y - 51 * s); g.lineTo(x, y - 22 * s); g.lineTo(x - 9 * s, y); g.moveTo(x, y - 22 * s); g.lineTo(x + 9 * s, y); g.moveTo(x - 14 * s, y - 40 * s); g.lineTo(x + 14 * s, y - 40 * s); g.stroke(); if (!i) { cray(g, '#111', 3); g.beginPath(); g.moveTo(x - 9, y - 92); g.lineTo(x - 2, y - 87); g.moveTo(x + 9, y - 92); g.lineTo(x + 2, y - 87); g.moveTo(x - 6, y - 74); g.quadraticCurveTo(x, y - 80, x + 6, y - 74); g.stroke(); } text(g, n, x, 136, 15, '#333'); }); });
  S.add('draw3', 210, 150, (g, w, h) => { fill(g, w, h, '#fffef8'); cray(g, '#c4302b', 6); g.beginPath(); g.moveTo(105, 118); g.bezierCurveTo(20, 62, 62, 14, 105, 48); g.bezierCurveTo(148, 14, 190, 62, 105, 118); g.stroke(); text(g, 'ماما', 105, 72, 28, '#c4302b', F, 900); });
  S.add('cal', 210, 280, (g, w, h) => { fill(g, w, h, '#fdfcf6'); g.fillStyle = '#1f6a4a'; g.fillRect(0, 0, w, 74); text(g, 'تقويم البيت', w / 2, 26, 24, '#fff'); text(g, 'محمص أبو سليم', w / 2, 54, 15, '#f3e2a0'); for (let i = 0; i < 31; i++) { const c = i % 7, r = Math.floor(i / 7); text(g, String(i + 1), w - 22 - c * 28, 102 + r * 32, 16, c === 6 ? '#c4302b' : '#222'); } g.strokeStyle = '#c4302b'; g.lineWidth = 3; g.beginPath(); g.arc(w - 22 - 6 * 28, 134, 14, 0, 7); g.stroke(); });
  S.add('list', 130, 180, (g, w, h) => { fill(g, w, h, '#fdf3a8'); ['خبز', 'لبنة', 'بندورة', 'بصل ٢ كيلو', 'زيت', 'لا شيبس!!'].forEach((s, i) => text(g, s, w / 2, 26 + i * 26, 17, i === 5 ? '#c4302b' : '#22306a')); });
  S.add('news', 270, 360, (g, w, h) => { fill(g, w, h, '#ece7da'); text(g, 'أخبار الحي', w / 2, 28, 38, '#111', AM); g.fillStyle = '#111'; g.fillRect(12, 50, w - 24, 2); text(g, 'أزمة خانقة على كيس شيبس', w / 2, 72, 19, '#111'); cloudy(g, 1, 1, '#999', '#777'); g.fillStyle = '#9a968c'; g.fillRect(140, 92, 116, 84); g.fillStyle = '#6a675f'; g.beginPath(); g.arc(198, 128, 18, 0, 7); g.fill(); g.fillRect(172, 146, 52, 30); g.fillStyle = '#8c887e'; for (let c = 0; c < 2; c++) for (let y = c ? 94 : 186; y < h - 14; y += 7) g.fillRect(c ? 14 : 140, y, 116 - rnd(20), 3); });
  S.add('mag', 170, 230, (g, w, h) => { cloudy(g, w, h, '#f5b7a0', '#b33a5a'); text(g, 'مطبخ حواء', w / 2, 30, 30, '#fff', F, 900); g.fillStyle = '#fff'; g.beginPath(); g.arc(85, 140, 58, 0, 7); g.fill(); g.fillStyle = '#d99a3a'; g.beginPath(); g.arc(85, 140, 44, 0, 7); g.fill(); for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#f7e6b8' : '#5a7a35'; g.beginPath(); g.arc(85 + rnd(-32, 32), 140 + rnd(-32, 32), 3 + rnd(3), 0, 7); g.fill(); } });
  // cross-stitch, the way the thobes are worked
  S.add('stitch', 128, 512, (g, w, h) => { fill(g, w, h, '#1a1414'); const P = ['...x....x...', '..xxx..xxx..', '.xxoxxxxoxx.', 'xxooxooxooxx', '.xxoxxxxoxx.', '..xxx..xxx..', '...x.oo.x...', '.....oo.....', 'g..gg..gg..g', '.gg..gg..gg.', 'g..gg..gg..g', '............'], s = 10; for (let y = 0; y < 52; y++) for (let x = 0; x < 12; x++) { const c = P[y % 12][x]; if (c === '.') continue; g.strokeStyle = c === 'x' ? '#c4232b' : c === 'o' ? '#e8b23a' : '#3f8f5a'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(5 + x * s, 2 + y * s); g.lineTo(13 + x * s, 10 + y * s); g.moveTo(13 + x * s, 2 + y * s); g.lineTo(5 + x * s, 10 + y * s); g.stroke(); } });
  S.add('crochet', 256, 256, (g, w, h) => { fill(g, w, h, '#efe6d2'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = 32 + x * 64, cy = 32 + y * 64; [['#2a2a34', 30], [['#b8323a', '#2f6a8a', '#d9942a', '#4f7a45'][(x + y * 3) % 4], 25], ['#efe0b8', 18], [['#d9942a', '#b8323a', '#4f7a45', '#2f6a8a'][(x * 2 + y) % 4], 12], ['#efe0b8', 5]].forEach(([c, r]) => { g.fillStyle = c; g.fillRect(cx - r, cy - r, r * 2, r * 2); }); } g.fillStyle = 'rgba(0,0,0,.13)'; for (let i = 0; i < 256; i += 4) for (let j = (i / 4) % 2 * 3; j < 256; j += 6) g.fillRect(j, i, 2, 2); });
  S.add('gingham', 96, 128, (g, w, h) => { fill(g, w, h, '#f5f2ea'); g.fillStyle = 'rgba(196,48,43,.5)'; for (let i = 0; i < w; i += 24) g.fillRect(i, 0, 12, h); for (let i = 0; i < h; i += 24) g.fillRect(0, i, w, 12); });
  S.add('lace', 128, 128, (g, w, h) => { fill(g, w, h, '#d9c49c'); g.strokeStyle = '#fbf6ea'; g.fillStyle = '#fbf6ea'; for (let r = 62; r > 6; r -= 9) { g.lineWidth = 2.4; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); const n = Math.round(r / 2.4); for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.beginPath(); g.arc(64 + Math.cos(a) * (r - 4), 64 + Math.sin(a) * (r - 4), 2, 0, 7); g.fill(); } } });
  S.add('kilim', 256, 150, (g, w, h) => { fill(g, w, h, '#8a2b2b'); const C = ['#e0a83a', '#1f3f5a', '#e8dcc0', '#3f6a45']; for (let r = 0; r < 5; r++) for (let x = -1; x < 9; x++) { g.fillStyle = C[(r + x + 8) % 4]; const y = r * 30, X = x * 32 + (r % 2) * 16; g.beginPath(); g.moveTo(X, y + 15); g.lineTo(X + 16, y + 2); g.lineTo(X + 32, y + 15); g.lineTo(X + 16, y + 28); g.fill(); } });
  S.add('mat', 256, 150, (g, w, h) => { fill(g, w, h, '#5a3a24'); g.strokeStyle = '#d9b26a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); text(g, 'أهلاً وسهلاً', w / 2, 62, 40, '#ecd9a8', AM); text(g, 'اشلح برا', w / 2, 108, 24, '#ecd9a8'); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.25)})`; g.fillRect(rnd(w), rnd(h), 2, 1); } });
  S.add('pray', 220, 380, (g, w, h) => { fill(g, w, h, '#1f5a46'); g.strokeStyle = '#d9b26a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48); g.fillStyle = '#174435'; g.beginPath(); g.moveTo(48, 340); g.lineTo(48, 150); g.quadraticCurveTo(52, 96, 110, 60); g.quadraticCurveTo(168, 96, 172, 150); g.lineTo(172, 340); g.fill(); g.stroke(); g.fillStyle = '#d9b26a'; g.fillRect(109, 62, 2, 60); g.beginPath(); g.ellipse(110, 140, 13, 20, 0, 0, 7); g.fill(); for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(60 + rnd(100), 200 + rnd(120), 3, 0, 7); g.fill(); } });
  S.add('quran', 120, 160, (g, w, h) => { fill(g, w, h, '#124a36'); g.strokeStyle = '#e0bb5a'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 2; g.strokeRect(15, 15, w - 30, h - 30); g.beginPath(); g.ellipse(60, 80, 36, 26, 0, 0, 7); g.stroke(); text(g, 'القرآن', 60, 70, 22, '#e0bb5a', AM); text(g, 'الكريم', 60, 92, 22, '#e0bb5a', AM); });
  // labels
  const lab = (id, w, h, bg, a, b, fg = '#fff', extra) => S.add(id, w, h, (g) => { fill(g, w, h, bg); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, w, h * 0.16); g.fillRect(0, h * 0.86, w, h * 0.14); if (extra) extra(g, w, h); text(g, a, w / 2, h * 0.42, Math.min(w / a.length * 1.75, h * 0.3), fg, F, 900); if (b) text(g, b, w / 2, h * 0.68, Math.min(w / b.length * 1.5, h * 0.14), fg); });
  lab('oil', 180, 240, '#c9a21e', 'زيت زيتون', 'بلدي - عجلون', '#123a1c', (g, w, h) => { for (let i = 0; i < 12; i++) { g.save(); g.translate(26 + rnd(w - 52), h * 0.12 + rnd(20)); g.rotate(rnd(3)); g.fillStyle = '#2f5a24'; g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); } });
  lab('ghee', 140, 110, '#f0d23a', 'سمنة', 'بلدية', '#a3232a'); lab('rice', 200, 250, '#f4efe2', 'رز', '١٠ كيلو', '#a3232a', (g, w, h) => { g.strokeStyle = '#a3232a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); });
  lab('tea', 110, 110, '#8a1f22', 'شاي', 'فرط'); lab('coffee', 110, 110, '#4a2c17', 'قهوة', 'بهيل'); lab('sugar', 110, 110, '#2f5a8a', 'سكر', ''); lab('zaatar', 110, 110, '#4f7a35', 'زعتر', 'نابلسي'); lab('sumac', 110, 110, '#7a1f3a', 'سماق', '');
  lab('corn', 160, 220, '#e0781e', 'كورن فليكس', 'مقرمش', '#fff', (g, w, h) => { g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(80, 168, 42, 0, 7); g.fill(); g.fillStyle = '#e8b23a'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(80 + rnd(-30, 30), 166 + rnd(-24, 24), 6, 4, rnd(3), 0, 7); g.fill(); } });
  lab('wash', 160, 200, '#1f6ad0', 'نظيف جداً', 'مسحوق غسيل'); lab('sham', 90, 130, '#2f8f7a', 'شامبو', 'للعيلة'); lab('sham2', 90, 130, '#b83a6a', 'بلسم', ''); lab('bleach', 90, 130, '#f4f4f4', 'كلور', 'للحمّام', '#1f5ad0'); lab('med', 90, 60, '#fff', 'مسكّن', '', '#1f6ad0');
  S.add('spines', 512, 128, (g, w, h) => { const C = ['#7a1f22', '#1f3f5a', '#c08a2e', '#2f5a3f', '#e6ddc6', '#4a2f5a', '#9a4a22', '#22262e']; let x = 0, i = 0; while (x < w) { const t = 22 + rnd(24); g.fillStyle = C[i++ % 8]; g.fillRect(x, 0, t, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + t - 2, 0, 2, h); g.fillStyle = i % 8 === 5 ? '#7a1f22' : '#e0c06a'; g.fillRect(x + 4, 14, t - 9, 3); g.fillRect(x + 4, h - 20, t - 9, 3); g.fillRect(x + t / 2 - 2, 34, 4, 44); x += t; } });
  S.add('socket', 80, 80, (g, w, h) => { fill(g, w, h, '#f6f4ee'); g.strokeStyle = '#cfcabd'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#e4e0d4'; g.beginPath(); g.arc(40, 40, 24, 0, 7); g.fill(); g.fillStyle = '#333'; for (const x of [31, 49]) { g.beginPath(); g.arc(x, 40, 4, 0, 7); g.fill(); } });
  S.add('face', 200, 200, (g, w) => { fill(g, w, w, '#7a4a28'); g.fillStyle = '#fbf7ea'; g.beginPath(); g.arc(100, 100, 96, 0, 7); g.fill(); g.fillStyle = '#222'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; g.beginPath(); g.arc(100 + Math.sin(a) * 88, 100 - Math.cos(a) * 88, i % 5 ? 1.2 : 3, 0, 7); g.fill(); } ['١٢', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١'].forEach((n, i) => text(g, n, 100 + Math.sin(i / 12 * 6.283) * 70, 101 - Math.cos(i / 12 * 6.283) * 70, 22, '#222')); });
}

// ---------------------------------------------------------------- putting it all in its place
export class Details {
  constructor(w) {
    this.w = w; this.low = w.low; this.S = new Sheet(this.low); prints(this.S); this.S.lay();
    const vc = (rough, metal = 0) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }); m.shadowSide = THREE.DoubleSide; return m; };
    this.mat = { m: vc(0.82), g: vc(0.22), k: vc(0.3, 0.85), p: new THREE.MeshStandardMaterial({ map: this.S.t, roughness: 0.62, side: THREE.DoubleSide }) }; this.bag = { m: [], g: [], k: [], p: [] };
    this.sheer = []; this.room();
    this.done();
  }
  // a local frame: x to the right, y up, z out of the wall or towards you
  on(ox, oy, oz, ry = 0) {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(ox, oy, oz), put = (kind, g, color, x, y, z, rx = 0, r2 = 0, rz = 0) => {
      if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (r2) g.rotateY(r2); g.translate(x, y, z); g.applyMatrix4(M); const q = g.index ? g.toNonIndexed() : g;
      if (kind !== 'p') { const c = new THREE.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); }
      this.bag[kind].push(q); return P;
    };
    const lo = this.low, P = {
      put, box: (c, w, h, d, x, y, z, o = {}) => put(o.k || 'm', new THREE.BoxGeometry(w, h, d), c, x, y, z, o.rx, o.ry, o.rz),
      r: (c, w, h, d, r, x, y, z, o = {}) => put(o.k || 'm', new RoundedBoxGeometry(w, h, d, lo ? 1 : 2, Math.min(r, w / 2, h / 2, d / 2)), c, x, y, z, o.rx, o.ry, o.rz),
      c: (c, a, b, h, x, y, z, o = {}) => put(o.k || 'm', new THREE.CylinderGeometry(a, b, h, o.n || 12), c, x, y, z, o.rx, o.ry, o.rz),
      l: (c, pts, x, y, z, o = {}) => put(o.k || 'm', new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.n || (lo ? 12 : 18)), c, x, y, z, o.rx, o.ry, o.rz),
      s: (c, r, x, y, z, o = {}) => { const g = new THREE.SphereGeometry(r, lo ? 8 : 12, lo ? 6 : 9); g.scale(o.sx || 1, o.sy || 1, o.sz || 1); return put(o.k || 'm', g, c, x, y, z, o.rx, o.ry, o.rz); },
      t: (c, pts, r, o = {}) => put(o.k || 'm', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), Math.max(6, pts.length * (lo ? 3 : 5)), r, o.n || 5), c, 0, 0, 0),
      p: (id, w, h, x, y, z, o = {}) => put('p', this.S.uv(new THREE.PlaneGeometry(w, h), id), 0, x, y, z, o.rx, o.ry, o.rz),
      band: (id, r, h, x, y, z, o = {}) => put('p', this.S.uv(new THREE.CylinderGeometry(r, o.r2 || r, h, 12, 1, true, -(o.a || 3.14) / 2, o.a || 3.14), id), 0, x, y, z, 0, o.ry),
      // a picture in a frame, a little off the wall, on its mount
      pic: (id, w, h, x, y, o = {}) => { const f = o.f || 0.035, c = o.c || 0x6b4423, k = o.k || 'm', d = 0.024; for (const s of [-1, 1]) { P.r(c, w + f * 2, f, d, 0.006, x, y + s * (h / 2 + f / 2), d / 2, { k }); P.r(c, f, h, d, 0.006, x + s * (w / 2 + f / 2), y, d / 2, { k }); } if (o.mount) P.box(0xf4efe2, w, h, 0.004, x, y, 0.006); const m = o.mount || 0; return P.p(id, w - m * 2, h - m * 2, x, y, 0.0105); },
    }; return P;
  }

  // small things used in more than one room
  jar(P, x, y, z, c, o = {}) { const r = o.r || 0.045, h = o.h || 0.13; P.l(c, [[0, 0], [r * 0.92, 0], [r, 0.012], [r, h * 0.8], [r * 0.72, h * 0.93], [r * 0.72, h * 0.95]], x, y, z, { k: 'g' }).c(o.lid || 0xc9a24a, r * 0.8, r * 0.8, h * 0.14, x, y + h, z, { k: 'k' }); if (o.id) P.band(o.id, r + 0.001, h * 0.55, x, y + h * 0.42, z); return P; }
  slipper(P, x, z, c, ry = 0) { for (const s of [-1, 1]) { const a = ry + s * 0.09 + rnd(-0.2, 0.2), cx = Math.cos(a), sx = Math.sin(a), X = x + s * 0.065 * Math.cos(ry), Z = z - s * 0.065 * Math.sin(ry); P.r(c, 0.09, 0.022, 0.25, 0.011, X, 0.013, Z, { ry: a }).r(0xd9cbb0, 0.076, 0.004, 0.23, 0.002, X, 0.0255, Z, { ry: a }); const g = new THREE.TorusGeometry(0.042, 0.017, 6, 10, Math.PI); g.scale(1, 0.95, 2.1); P.put('m', g, c, X + sx * 0.045, 0.018, Z + cx * 0.045, 0, a); } return P; }
  shoe(P, x, z, c, ry = 0, sole = 0xf2f0ea) { for (const s of [-1, 1]) { const a = ry + s * 0.05 + rnd(-0.15, 0.15), sx = Math.sin(a), cx = Math.cos(a), X = x + s * 0.06 * Math.cos(ry), Z = z - s * 0.06 * Math.sin(ry); P.r(sole, 0.09, 0.024, 0.26, 0.012, X, 0.013, Z, { ry: a }).r(c, 0.084, 0.052, 0.24, 0.026, X, 0.045, Z, { ry: a }).r(c, 0.08, 0.06, 0.12, 0.028, X - sx * 0.055, 0.085, Z - cx * 0.055, { ry: a }).r(0x222222, 0.05, 0.006, 0.075, 0.003, X - sx * 0.055, 0.1165, Z - cx * 0.055, { ry: a }); for (let i = 0; i < 3; i++) P.box(0xffffff, 0.05, 0.004, 0.007, X + sx * (0.012 + i * 0.022), 0.0735 - i * 0.002, Z + cx * (0.012 + i * 0.022), { ry: a }); } return P; }
  // a leafy plant: stems that rise and fall, folded leaves at their ends
  plant(P, x, y, z, o = {}) {
    const n = Math.round((o.n || 16) * (this.low ? 0.7 : 1)), R = o.r || 0.3, H = o.h || 0.5, L = o.leaf || 0.16, C = o.c || [0x2f6b34, 0x3f8040, 0x4f9148, 0x27592c];
    for (let i = 0; i < n; i++) {
      let a = i * 2.4 + rnd(0.5); const k = Math.sqrt((i + 0.5) / n), r = R * k, B = o.room; if (B) { const q = r + L; if (x + Math.cos(a) * q < B[0] || x + Math.cos(a) * q > B[2]) a = Math.PI - a; if (z + Math.sin(a) * q < B[1] || z + Math.sin(a) * q > B[3]) a = -a; }      // (nothing grows through a wall)
      const h = H * (1 - 0.55 * k * k) * rnd(0.8, 1.1), ex = x + Math.cos(a) * r, ez = z + Math.sin(a) * r, ey = y + h;
      P.t(0x5b7a3a, [[x, y, z], [x + Math.cos(a) * r * 0.4, y + h * 0.8, z + Math.sin(a) * r * 0.4], [ex, ey, ez]], 0.004, { n: 3 });
      const g = new THREE.PlaneGeometry(L * (o.w || 0.55), L, 2, 4), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const v = p.getY(j) / L + 0.5, u = p.getX(j) / (L * (o.w || 0.55) / 2), wd = Math.sin(Math.PI * Math.min(1, 0.08 + v * 0.94)) ** 0.7; p.setXYZ(j, u * wd * L * (o.w || 0.55) / 2, -v * v * L * 0.35 + Math.abs(u) * wd * L * 0.07, v * L); } g.computeVertexNormals();
      const b = g.clone(); b.index.array.reverse(); { const nn = b.attributes.normal; for (let j = 0; j < nn.count * 3; j++) nn.array[j] *= -1; } const col = C[i % C.length], tilt = rnd(-0.5, 0.2);
      for (const q of [g, b]) P.put('m', q, col, ex, ey, ez, tilt, Math.PI / 2 - a);
    } return P;
  }
  pot(P, x, y, z, r, h, c = 0xb5633c, k = 'm') { return P.l(c, [[0, 0], [r * 0.72, 0], [r * 0.95, h * 0.82], [r * 1.06, h * 0.82], [r * 1.06, h], [r * 0.9, h], [r * 0.86, h * 0.86]], x, y, z, { k }).c(0x3a2a1c, r * 0.87, r * 0.87, 0.01, x, y + h * 0.87, z); }
  tin(P, x, y, z, ry = 0) { P.r(0xc9a21e, 0.235, 0.34, 0.235, 0.012, x, y + 0.17, z, { ry, k: 'g' }).p('oil', 0.21, 0.3, x + Math.sin(ry) * 0.119, y + 0.17, z + Math.cos(ry) * 0.119, { ry }).c(0xb9bcc0, 0.022, 0.022, 0.02, x + 0.06, y + 0.35, z + 0.05, { k: 'k' }).t(0xb9bcc0, [[x - 0.06, y + 0.34, z], [x - 0.03, y + 0.38, z], [x + 0.03, y + 0.38, z], [x + 0.06, y + 0.34, z]], 0.005, { k: 'k' }); return P; }
  socket(P, x, y) { return P.r(0xf6f4ee, 0.085, 0.085, 0.012, 0.004, x, y, 0.006, { k: 'g' }).p('socket', 0.078, 0.078, x, y, 0.0125); }
  plate(P, x, y, r, c = 0xb8863a, k = 'k') { P.l(c, [[r * 0.95, 0.012], [r, 0.02], [r * 0.95, 0.024], [r * 0.66, 0.016], [r * 0.6, 0.006], [0, 0.004]], x, y, 0.002, { k, rx: Math.PI / 2, n: 26 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; P.s(c, r * 0.045, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 0.021, { k }); } return P.s(c, r * 0.16, x, y, 0.006, { k, sz: 0.5 }); }
  // cloth hung over an edge: the profile is [[y, z], …] in the frame, its width along x
  cloth(P, id, w, pts, x = 0, rep = 1) { const c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => V(0, y, z))), N = 14, g = new THREE.PlaneGeometry(w, 1, 8, N), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.5 - p.getY(i), u = p.getX(i), q = c.getPoint(v); p.setXYZ(i, u * (1 - 0.03 * Math.sin(v * 9)), q.y, q.z + 0.006 * Math.sin(u * 26 + v * 5)); } g.computeVertexNormals(); void rep; return P.put('p', this.S.uv(g, id), 0, x, 0, 0); }
  // chiffon behind the curtains
  net(alongX, fixed, inn, a, b, color = 0xffffff) { const w = b - a + 0.1, h = 2.33, g = new THREE.PlaneGeometry(w, h, Math.round(w * (this.low ? 22 : 40)), 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 34) * 0.014 + Math.sin(x * 13 + 1) * 0.01); } g.computeVertexNormals(); if (!alongX) g.rotateY(Math.PI / 2); const off = fixed + inn * 0.112; g.translate(alongX ? (a + b) / 2 : off, 0.15 + h / 2, alongX ? off : (a + b) / 2); const q = g.toNonIndexed(), c = new THREE.Color(color), n = q.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(k, 3)); this.sheer.push(q); }

  room() { this.living(); this.salon(); this.kitchen(); this.boys(); this.sis(); this.parents(); this.bath(); this.hall(); this.yard(); }

  living() {
    const w = this.w, E = this.on(10.915, 0, 8.2, -Math.PI / 2), N = this.on(0, 0, 6.585, 0), W = this.on(5.085, 0, 0, Math.PI / 2), G = 0xb8923e;
    // the family over dad's sofa, as every sitting room has it
    E.pic('family', 0.92, 0.66, 0, 1.72, { c: G, k: 'k', f: 0.05 });
    for (const [id, x, y] of [['p_dad', -0.82, 1.9], ['p_big', -0.82, 1.5], ['p_sis', 0.82, 1.9], ['p_kid', 0.82, 1.5]]) E.pic(id, 0.23, 0.29, x, y, { c: x < 0 ? 0x3a2414 : 0x6b4423, mount: 0.022, f: 0.026 });
    E.pic('cert', 0.32, 0.225, 1.24, 1.72, { c: 0x22262e, f: 0.02 });
    // a crocheted throw over the back of the sofa
    this.cloth(E, 'crochet', 0.95, [[0.52, 0.76], [0.7, 0.73], [0.89, 0.69], [0.955, 0.62], [0.955, 0.52], [0.9, 0.42], [0.72, 0.4]], 0.5);
    N.pic('petra', 0.86, 0.62, 6.05, 1.62, { c: G, k: 'k', f: 0.05 });
    // a shelf with a radio, a trailing plant and grandfather's coffee pot
    N.r(0x6b4423, 0.86, 0.03, 0.2, 0.008, 10.28, 1.5, 0.1).r(0x4a2c17, 0.3, 0.17, 0.11, 0.02, 10.12, 1.6, 0.1).box(0xd9c49c, 0.15, 0.12, 0.004, 10.06, 1.6, 0.157).box(0xf3e2a0, 0.09, 0.03, 0.004, 10.2, 1.63, 0.157, { k: 'g' }).c(G, 0.013, 0.013, 0.02, 10.18, 1.57, 0.16, { k: 'k', rx: 1.57 }).c(G, 0.013, 0.013, 0.02, 10.23, 1.57, 0.16, { k: 'k', rx: 1.57 }).c(0xb9bcc0, 0.002, 0.002, 0.3, 10.24, 1.83, 0.1, { k: 'k', rz: -0.3, n: 4 });
    this.pot(N, 10.58, 1.515, 0.1, 0.06, 0.1, 0xf4efe2, 'g'); this.plant(N, 10.58, 1.6, 0.1, { n: 12, r: 0.13, h: 0.12, leaf: 0.08, w: 0.8 });
    for (let k = 0; k < 3; k++) { const pts = [[10.56 + k * 0.03, 1.62, 0.14], [10.5 + k * 0.08, 1.58, 0.21], [10.49 + k * 0.09, 1.4, 0.22], [10.51 + k * 0.08, 1.2 - k % 2 * 0.12, 0.2]]; N.t(0x5b7a3a, pts, 0.003, { n: 3 }); for (let i = 0; i < 6; i++) N.s([0x4f9148, 0x3f8040][i % 2], 0.032, pts[2][0] + rnd(-0.03, 0.03), 1.5 - i * 0.05, 0.22 + rnd(-0.02, 0.02), { sz: 0.18, sy: 1.15, ry: rnd(-0.8, 0.8) }); }
    // floor plant by the arch
    this.pot(this.on(0, 0, 0), 6.55, 0, 6.88, 0.17, 0.3, 0xe9e4d6, 'g'); this.plant(this.on(0, 0, 0), 6.55, 0.26, 6.88, { room: [5.1, 6.6, 10.9, 11.9], n: 26, r: 0.36, h: 0.95, leaf: 0.3, w: 0.62 }); w.solid(6.38, 6.6, 6.74, 7.05, 0.9);
    // brass plates between the television and the door
    for (const [z, y, r] of [[9.45, 1.95, 0.15], [9.68, 1.68, 0.11], [9.42, 1.5, 0.09]]) this.plate(W, -z, y, r);
    this.socket(W, -7.1, 0.35); this.socket(W, -9.35, 0.35); W.t(0x1a1a1a, [[-7.1, 0.35, 0.02], [-7.18, 0.2, 0.05], [-7.3, 0.12, 0.05], [-7.5, 0.3, 0.03]], 0.004);
    // on the television unit
    const U0 = this.on(5.32, 0.5, 8.2, Math.PI / 2); U0.p('lace', 0.26, 0.26, 0.42, 0.003, 0.06, { rx: -Math.PI / 2 }); U0.l(0x1f4a7a, [[0, 0], [0.04, 0], [0.055, 0.05], [0.03, 0.12], [0.035, 0.15]], 0.42, 0.004, 0.08, { k: 'g' }); for (let i = 0; i < 7; i++) { const a = i * 0.9; U0.t(0x4f7a3a, [[0.42, 0.14, 0.08], [0.42 + Math.cos(a) * 0.03, 0.22, 0.08 + Math.sin(a) * 0.03], [0.42 + Math.cos(a) * 0.07, 0.25 + i % 3 * 0.02, 0.08 + Math.sin(a) * 0.07]], 0.0025, { n: 3 }).s([0xd94a6a, 0xf0c23a, 0xf4f1ea][i % 3], 0.022, 0.42 + Math.cos(a) * 0.07, 0.26 + i % 3 * 0.02, 0.08 + Math.sin(a) * 0.07, { sy: 0.7 }); }
    // the coffee table: remotes, the paper, seeds, beads, the backgammon box underneath
    const T = this.on(8, 0.428, 9.75); T.r(0x17181b, 0.045, 0.018, 0.17, 0.008, -0.02, 0.009, -0.17, { ry: 0.5 }).r(0x3a3d44, 0.04, 0.016, 0.15, 0.007, 0.06, 0.008, -0.19, { ry: 0.25 }); for (let i = 0; i < 6; i++) T.box(i ? 0xb9bcc0 : 0xd33a2c, 0.009, 0.003, 0.009, -0.045 + (i % 2) * 0.014 + Math.sin(0.5) * (0.05 - (i >> 1) * 0.022), 0.0195, -0.17 + Math.cos(0.5) * (0.05 - (i >> 1) * 0.022), { ry: 0.5 });
    T.p('news', 0.27, 0.36, 0.3, 0.004, 0.14, { rx: -Math.PI / 2, rz: 0.35 }); for (let i = 0; i < (this.low ? 26 : 60); i++) T.s(i % 5 ? 0xe9dcc0 : 0x3a2a1c, 0.008, -0.3 + rnd(-0.055, 0.055), 0.01 + rnd(0.014), 0.1 + rnd(-0.055, 0.055), { sy: 0.45, sx: 1.4, ry: rnd(3) });
    for (let i = 0; i < 33; i++) { const a = i / 33 * 6.283; T.s(0x8a3a1c, 0.0062, 0.08 + Math.cos(a) * 0.055 * (1 + 0.15 * Math.sin(a * 3)), 0.006, 0.09 + Math.sin(a) * 0.04, { k: 'g' }); } T.t(0x8a3a1c, [[0.135, 0.006, 0.09], [0.16, 0.006, 0.1], [0.18, 0.004, 0.09]], 0.004);
    const T2 = this.on(8, 0.156, 9.75); T2.r(0x7a4a28, 0.44, 0.06, 0.26, 0.01, -0.2, 0.03, 0, { k: 'g', ry: 0.06 }).box(0xe6cfa0, 0.36, 0.002, 0.18, -0.2, 0.0612, 0, { ry: 0.06 }).box(0x3a2010, 0.3, 0.002, 0.12, -0.2, 0.0624, 0, { ry: 0.06 }).p('mag', 0.17, 0.23, 0.22, 0.012, 0.02, { rx: -Math.PI / 2, rz: 0.2 }).box(0xf0ece0, 0.16, 0.012, 0.22, 0.22, 0.006, 0.02, { ry: 0.2 });
    // a side table with its lamp in the corner by the family's sofa
    const L = this.on(9.62, 0, 11.52); L.l(0x6b4423, [[0, 0], [0.13, 0], [0.13, 0.02], [0.03, 0.05], [0.022, 0.25], [0.035, 0.46], [0.02, 0.5]], 0, 0, 0).c(0x7a4e2a, 0.2, 0.2, 0.025, 0, 0.51, 0, { n: 24 }).p('lace', 0.3, 0.3, 0, 0.5245, 0, { rx: -Math.PI / 2 }).l(0xb8923e, [[0, 0], [0.06, 0], [0.065, 0.012], [0.02, 0.04], [0.045, 0.12], [0.02, 0.2], [0.01, 0.24]], 0, 0.525, 0, { k: 'k' }).l(0xf0e2c0, [[0.15, 0.2], [0.1, 0.42], [0.098, 0.42], [0.148, 0.2]], 0, 0.525, 0); w.solid(9.44, 11.34, 9.8, 11.72, 0.8);
    this.slipper(this.on(0, 0, 0), 9.72, 8.72, 0x5a3420, -1.7); this.slipper(this.on(0, 0, 0), 7.1, 10.78, 0xc24b7a, 2.9); this.slipper(this.on(0, 0, 0), 9.1, 10.72, 0x2f6fd0, 3.4);
    this.net(true, 12, -1, 7, 9);
  }

  salon() {
    const w = this.w, E = this.on(4.915, 0, 8.15, -Math.PI / 2), S = this.on(0, 0, 11.915, Math.PI), W = this.on(0.085, 0, 0, Math.PI / 2), G = 0xb8923e, O = this.on(0, 0, 0);
    E.pic('sea', 1.0, 0.56, 0, 1.55, { c: G, k: 'k', f: 0.055 });
    // the embroidered hanging, on its brass rod
    S.p('stitch', 0.34, 1.2, -4.15, 1.5, 0.012).c(G, 0.009, 0.009, 0.44, -4.15, 2.11, 0.015, { k: 'k', rz: 1.571 }).s(G, 0.018, -3.93, 2.11, 0.015, { k: 'k' }).s(G, 0.018, -4.37, 2.11, 0.015, { k: 'k' }); for (let i = 0; i < 12; i++) S.t(0xc4232b, [[-4.31 + i * 0.029, 0.9, 0.012], [-4.31 + i * 0.029 + 0.003, 0.86, 0.014], [-4.31 + i * 0.029, 0.82, 0.012]], 0.004, { n: 3 });
    for (const [z, y, r] of [[10.75, 1.95, 0.17], [11.1, 1.68, 0.12], [10.62, 1.55, 0.1]]) this.plate(W, -z, y, r);
    // corner table: lamp, photograph, the box of sweets for guests
    const C = this.on(0.58, 0, 11.36); C.r(0x5a3420, 0.52, 0.035, 0.52, 0.01, 0, 0.5, 0).r(0x5a3420, 0.44, 0.02, 0.44, 0.006, 0, 0.16, 0); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) C.c(0x5a3420, 0.022, 0.014, 0.48, x * 0.21, 0.24, z * 0.21, { n: 8 });
    C.p('lace', 0.42, 0.42, 0, 0.5185, 0, { rx: -Math.PI / 2 }).l(G, [[0, 0], [0.075, 0], [0.08, 0.015], [0.025, 0.05], [0.06, 0.16], [0.025, 0.27], [0.012, 0.32]], -0.08, 0.52, -0.06, { k: 'k' }).l(0xf0e2c0, [[0.17, 0.28], [0.1, 0.52], [0.098, 0.52], [0.168, 0.28]], -0.08, 0.52, -0.06); w.solid(0.3, 11.08, 0.86, 11.64, 0.6);
    { const q = this.on(0.74, 0.52, 11.2, 2.5); q.box(G, 0.14, 0.18, 0.012, 0, 0.095, 0, { k: 'k', rx: -0.18 }).p('p_mom', 0.115, 0.15, 0, 0.096, 0.009, { rx: -0.18 }).box(0x3a2414, 0.03, 0.12, 0.004, 0, 0.055, -0.04, { rx: 0.35 }); }
    // on the coffee table: a runner, dates, an ashtray nobody admits to using
    const T = this.on(2.5, 0.452, 9.3); T.p('stitch', 0.2, 0.62, 0.02, 0.0015, 0, { rx: -Math.PI / 2 }); T.l(0xd9e4ea, [[0, 0.008], [0.06, 0.008], [0.075, 0.035], [0.085, 0.035], [0.075, 0], [0, 0]], -0.42, 0, 0.2, { k: 'g', n: 8 }); T.l(G, [[0, 0], [0.05, 0], [0.02, 0.02], [0.02, 0.05], [0.12, 0.07], [0.125, 0.08], [0.02, 0.06]], 0.02, 0.002, -0.05, { k: 'k', n: 22 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.021 * Math.sqrt(i) * 0.9; T.s(i % 3 ? 0x4a2412 : 0x6b3a1c, 0.017, 0.02 + Math.cos(a) * r, 0.09 + (0.04 - r * 0.4) * 0.6, -0.05 + Math.sin(a) * r, { k: 'g', sx: 1.6, ry: a }); }
    // cushions worked by hand on the guests' armchairs
    for (const z of [7.55, 8.75]) { const q = this.on(4.42, 0.66, z, -Math.PI / 2); q.r(0x1a1414, 0.36, 0.36, 0.12, 0.055, 0, 0, 0.03, { rx: -0.25 }).p('stitch', 0.13, 0.3, 0, 0.012, 0.098, { rx: -0.25 }); }
    this.pot(O, 4.62, 0, 6.95, 0.15, 0.3, 0x8a3a22); this.plant(O, 4.62, 0.27, 6.95, { room: [0.1, 6.6, 4.9, 11.9], n: 20, r: 0.24, h: 0.85, leaf: 0.34, w: 0.24, c: [0x3f6a3a, 0x5a8a4a, 0x7a9a55] }); w.solid(4.45, 6.62, 4.9, 7.08, 0.8);
    this.net(true, 12, -1, 1.5, 3.5); this.net(false, 0, 1, 8.4, 10);
  }

  kitchen() {
    const w = this.w, W = this.on(11.085, 0, 0, Math.PI / 2), N = this.on(0, 0, 6.585, 0), O = this.on(0, 0, 0), S = this.on(0, 0, 11.915, Math.PI);
    // the shelf of the year's makdous, olives and pickles
    W.r(0x7a4e2a, 1.05, 0.03, 0.17, 0.006, -8.35, 1.45, 0.09).r(0x7a4e2a, 1.05, 0.03, 0.17, 0.006, -8.35, 1.85, 0.09); for (const s of [-0.48, 0.48]) for (const y of [1.38, 1.78]) W.t(0x2a2a2a, [[-8.35 + s, y + 0.055, 0.15], [-8.35 + s, y + 0.02, 0.06], [-8.35 + s, y - 0.08, 0.008]], 0.006);
    [[0x3a1a2e, 'مكدوس'], [0x4f5a1e], [0xc8c25a], [0x7a1f1a], [0x3a1a2e], [0xb5521e]].forEach(([c], i) => this.jar(W, -7.95 - i * 0.16, 1.465, 0.09, c, { r: 0.062, h: 0.2, lid: [0xc9a24a, 0xd9d9d9, 0xc33a2c][i % 3] }));
    ['zaatar', 'sumac', 'tea', 'coffee', 'sugar'].forEach((id, i) => { const x = -7.93 - i * 0.135; W.c([0x5a7a3a, 0x7a1f3a, 0x8a1f22, 0x4a2c17, 0x2f5a8a][i], 0.052, 0.052, 0.13, x, 1.93, 0.09, { k: 'g', n: 18 }).c(0xd9d9d6, 0.054, 0.054, 0.018, x, 2.0, 0.09, { k: 'k', n: 18 }).band(id, 0.0528, 0.1, x, 1.925, 0.09); }); W.c(0xf0d23a, 0.07, 0.07, 0.1, -8.71, 1.915, 0.09, { n: 18, k: 'g' }).band('ghee', 0.071, 0.09, -8.71, 1.915, 0.09);
    W.p('cal', 0.27, 0.36, -9.35, 1.62, 0.008).c(0x2a2a2a, 0.012, 0.012, 0.01, -9.35, 1.805, 0.01, { rx: 1.571 });
    // braids of garlic and dried peppers
    for (const [x, c, r] of [[-7.42, 0xf0eadc, 0.032], [-7.56, 0x9a1f1a, 0.018]]) { W.t(0xb59a5a, [[x, 2.1, 0.03], [x + 0.01, 1.8, 0.035], [x, 1.5, 0.03]], 0.009); for (let i = 0; i < 18; i++) W.s(c, r, x + Math.sin(i * 2.4) * 0.035, 2.02 - i * 0.03, 0.05 + Math.cos(i * 2.4) * 0.018, r < 0.02 ? { sy: 2.4, k: 'g', rz: Math.sin(i) * 0.6 } : {}); W.c(0x2a2a2a, 0.006, 0.006, 0.03, x, 2.11, 0.015, { rx: 1.571 }); }
    // aprons and the oven glove
    N.r(0x6b4423, 0.62, 0.07, 0.018, 0.006, 11.95, 1.72, 0.01); for (const x of [11.72, 11.95, 12.18]) N.t(0xb8923e, [[x, 1.72, 0.018], [x, 1.7, 0.05], [x, 1.73, 0.06]], 0.005, { k: 'k' });
    this.cloth(N, 'gingham', 0.34, [[1.7, 0.055], [1.5, 0.05], [1.2, 0.06], [1.0, 0.05]], 11.78); N.r(0xb8323a, 0.12, 0.2, 0.03, 0.03, 12.18, 1.58, 0.045).r(0xb8323a, 0.05, 0.1, 0.028, 0.02, 12.255, 1.575, 0.045, { rz: -0.4 });
    // on top of the fridge and beside it: cereal, a basket, the oil tins, the sack of rice
    const T = this.on(14.75, 1.79, 6.9); T.r(0xe0781e, 0.2, 0.28, 0.075, 0.004, -0.2, 0.14, 0.05, { ry: 0.12 }).p('corn', 0.195, 0.275, -0.2 + Math.sin(0.12) * 0.039, 0.14, 0.05 + Math.cos(0.12) * 0.039, { ry: 0.12 }).l(0xb58a52, [[0, 0], [0.13, 0], [0.17, 0.12], [0.155, 0.12], [0.12, 0.012]], 0.14, 0, 0.0); for (let i = 0; i < 7; i++) T.s(i % 2 ? 0xa86a2e : 0xc4a066, 0.045, 0.14 + Math.cos(i * 0.9) * 0.08, 0.1 + i % 2 * 0.025, Math.sin(i * 0.9) * 0.08, { sy: 0.85 }); for (let i = 1; i < 6; i++) { const t = new THREE.TorusGeometry(0.128 + i * 0.0072, 0.006, 4, 20); t.rotateX(Math.PI / 2); T.put('m', t, 0x9a7240, 0.14, i * 0.021, 0); }
    this.tin(O, 15.72, 0, 6.76, 0.15); this.tin(O, 15.7, 0.35, 6.76, -0.1); O.r(0xf0e9d8, 0.32, 0.46, 0.2, 0.08, 15.36, 0.23, 6.74, { ry: 0.05 }).p('rice', 0.24, 0.32, 15.37, 0.23, 6.842, { ry: 0.05 }).r(0xe4dcc8, 0.18, 0.07, 0.1, 0.03, 15.36, 0.47, 6.74); w.solid(15.18, 6.58, 15.92, 6.92, 0.7);
    // the worktops
    ['tea', 'coffee', 'sugar'].forEach((id, i) => { const x = 14.62 + i * 0.13; O.c([0x8a1f22, 0x4a2c17, 0x2f5a8a][i], 0.052, 0.052, 0.14 - i * 0.012, x, 0.97 - i * 0.006, 11.82, { k: 'g', n: 18 }).c(0xd9d9d6, 0.054, 0.054, 0.018, x, 1.048 - i * 0.012, 11.82, { k: 'k', n: 18 }).band(id, 0.0528, 0.1, x, 0.965, 11.82, { ry: Math.PI }); });
    O.l(0xd9dde0, [[0, 0], [0.075, 0], [0.08, 0.02], [0.07, 0.17], [0.05, 0.2], [0, 0.21]], 15.12, 0.9, 11.78, { k: 'k', n: 22 }).t(0x17181b, [[15.055, 1.08, 11.75], [15.0, 1.07, 11.73], [14.99, 0.98, 11.73], [15.045, 0.94, 11.75]], 0.011).c(0x17181b, 0.085, 0.09, 0.02, 15.12, 0.905, 11.78, { n: 20 });
    O.c(0xf6f4ee, 0.055, 0.055, 0.22, 15.78, 1.03, 10.22, { n: 18 }).c(0x9a9da0, 0.008, 0.008, 0.28, 15.78, 1.04, 10.22, { k: 'k' }).c(0x9a9da0, 0.07, 0.07, 0.012, 15.78, 0.908, 10.22, { k: 'k', n: 18 });
    // herbs in yoghurt pots on the window sill
    for (const [x, c, n] of [[12.82, 0x2f6fd0, 14], [14.12, 0xf0ece0, 12], [14.28, 0xc4302b, 12]]) { this.pot(O, x, 1.02, 11.9, 0.042, 0.075, c, 'g'); this.plant(O, x, 1.08, 11.9, { n, r: 0.06, h: 0.12, leaf: 0.045, w: 0.8, c: [0x4f9148, 0x3f8040, 0x6aa84f] }); }
    // tea towel over an oven handle, and one over the cupboard door
    { const q = this.on(15.27, 0, 8.14, -Math.PI / 2); this.cloth(q, 'gingham', 0.24, [[0.42, 0.016], [0.6, 0.018], [0.69, 0.014], [0.692, -0.006], [0.6, -0.008]], 0); }
    // the table: salt, pepper, the water jug; a mat before the sink
    const K = this.on(12.5, 0.79, 8.5); for (const [x, c] of [[0.02, 0xf4f1ea], [0.075, 0x3a3a3a]]) K.l(c, [[0, 0], [0.02, 0], [0.014, 0.05], [0.018, 0.062], [0, 0.075]], x, 0, -0.3, { k: 'g' }); K.l(0x9fc4d9, [[0, 0], [0.055, 0], [0.065, 0.1], [0.045, 0.17], [0.055, 0.21], [0.05, 0.21], [0.04, 0.17], [0.058, 0.1], [0, 0.01]], 0.44, 0, -0.27, { k: 'g' }).t(0x9fc4d9, [[0.5, 0.17, -0.27], [0.55, 0.14, -0.27], [0.545, 0.08, -0.27], [0.5, 0.06, -0.27]], 0.008, { k: 'g' });
    O.p('kilim', 0.95, 0.52, 13.5, 0.006, 10.9, { rx: -Math.PI / 2 });
    this.socket(S, -14.95, 1.18); this.socket(W, -9.62, 0.35);
    // the kitchen clock: its hands really go round
    W.c(0x7a4a28, 0.15, 0.15, 0.03, -9.35, 2.1, 0.016, { rx: 1.571, n: 30 }); W.put('p', this.S.uv(new THREE.CircleGeometry(0.138, 30), 'face'), 0, -9.35, 2.1, 0.0325); this.clock = [];
    for (const [l, r] of [[0.072, 0.009], [0.108, 0.006]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(r, l, 0.003).translate(0, l * 0.42, 0), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })), g = new THREE.Group(); g.add(h); g.position.set(11.085 + 0.037, 2.1, 9.35); g.rotation.y = Math.PI / 2; w.live(g); this.clock.push(h); }
    // what hangs on the fridge goes with its door
    const F0 = this.on(0, 0, 0), keep = this.bag; this.bag = { m: [], g: [], k: [], p: [] };
    F0.p('draw2', 0.24, 0.17, 0.24, 1.52, 0.0525, { rz: 0.05 }).p('draw1', 0.2, 0.143, 0.2, 1.05, 0.0525, { rz: -0.06 }).p('draw3', 0.17, 0.12, 0.44, 0.96, 0.0525, { rz: 0.08 }).p('list', 0.095, 0.13, 0.46, 1.5, 0.0525, { rz: -0.04 }); for (const [x, y, c] of [[0.24, 1.6, 0xd33a2c], [0.2, 1.115, 0x2f6fd0], [0.44, 1.013, 0xf0c23a], [0.46, 1.56, 0x3f8f5a], [0.12, 0.78, 0xe0781e], [0.17, 0.73, 0xd33a2c], [0.52, 1.72, 0xf4f1ea]]) F0.s(c, 0.014, x, y, 0.056, { sz: 0.5, k: 'g' });
    for (const [k, gs] of Object.entries(this.bag)) if (gs.length) { const m = new THREE.Mesh(mergeGeometries(gs), this.mat[k]); m.receiveShadow = true; w.devices.fridge.door.add(m); } this.bag = keep;
  }

  boys() {
    const w = this.w, W = this.on(10.585, 0, 0, Math.PI / 2), S = this.on(0, 0, 4.415, Math.PI), N = this.on(0, 0, 0.085, 0), O = this.on(0, 0, 0);
    W.p('team', 0.62, 0.86, -1.5, 1.72, 0.006, { rz: 0.01 }).p('space', 0.5, 0.7, -2.42, 1.78, 0.006, { rz: -0.025 }).p('door', 0.36, 0.21, -3.3, 1.72, 0.006, { rz: 0.03 }); for (const [z, y, a, b] of [[1.5, 1.72, 0.3, 0.42], [2.42, 1.78, 0.24, 0.34]]) for (const [i, j] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) W.s([0xd33a2c, 0x2f6fd0][(i + 1) / 2], 0.008, -z + i * a, y + j * b, 0.009, { k: 'g' });
    N.p('p_kid', 0.16, 0.2, 11.3, 1.62, 0.006, { rz: 0.06 }).p('p_big', 0.16, 0.2, 11.55, 1.7, 0.006, { rz: -0.05 });
    S.p('table', 0.4, 0.29, -13.2, 1.62, 0.006); S.p('draw1', 0.21, 0.15, -13.45, 1.3, 0.006, { rz: 0.05 });
    // coat hook with the team shirt and the school bag under it
    S.r(0x6b4423, 0.44, 0.06, 0.018, 0.006, -10.98, 1.7, 0.01); for (const x of [-11.12, -10.86]) S.t(0xb9bcc0, [[x, 1.7, 0.018], [x, 1.68, 0.05], [x, 1.71, 0.06]], 0.005, { k: 'k' });
    { const j = new THREE.Mesh(jersey(0x12386b, 0xe2b63c, 0xe2b63c), fabric(0xffffff)); j.position.set(11.12, 1.655, 4.375); j.rotation.y = Math.PI; j.scale.setScalar(1.12); j.castShadow = j.receiveShadow = true; w.live(j); S.t(0xb9bcc0, [[-11.3, 1.648, 0.04], [-11.12, 1.695, 0.042], [-10.94, 1.648, 0.04]], 0.0035, { k: 'k' }).t(0xb9bcc0, [[-11.12, 1.692, 0.042], [-11.118, 1.712, 0.045], [-11.13, 1.726, 0.05], [-11.114, 1.732, 0.055]], 0.003, { k: 'k' }); }
    const B = (x, z, c, ry) => { const q = this.on(x, 0, z, ry); q.r(c, 0.32, 0.42, 0.17, 0.07, 0, 0.21, 0).r(c, 0.25, 0.2, 0.07, 0.03, 0, 0.14, 0.1).box(0xd9d9d6, 0.2, 0.006, 0.006, 0, 0.215, 0.137, { k: 'k' }).t(0x17181b, [[-0.04, 0.41, -0.03], [0, 0.46, -0.03], [0.04, 0.41, -0.03]], 0.008).t(c, [[-0.1, 0.38, -0.08], [-0.13, 0.25, -0.14], [-0.1, 0.06, -0.09]], 0.014).t(c, [[0.1, 0.38, -0.08], [0.13, 0.25, -0.14], [0.1, 0.06, -0.09]], 0.014); }; this.schoolBag = B; B(10.86, 4.22, 0x2f4a7a, 3.0);
    // the floor the way dad finds it
    this.shoe(O, 12.55, 4.1, 0xc4302b, 0.6); this.shoe(O, 14.7, 0.75, 0x2f6fd0, -0.4); for (const [x, z, a, c] of [[12.15, 2.95, 0.4, 0xf4f1ea], [12.32, 3.1, 1.6, 0xf4f1ea], [14.45, 2.35, 2.2, 0x3a3d44]]) O.r(c, 0.07, 0.022, 0.15, 0.011, x, 0.012, z, { ry: a }).r(c, 0.065, 0.022, 0.09, 0.011, x + Math.cos(a) * 0.05, 0.013, z - Math.sin(a) * 0.05, { ry: a + 1.3 });
    [[14.55, 3.05, 0xd33a2c, 0.4], [14.75, 3.2, 0xf0c23a, 1.3], [14.4, 3.3, 0x2f8f5a, -0.7]].forEach(([x, z, c, a]) => { const q = this.on(x, 0, z, a); q.r(c, 0.055, 0.024, 0.12, 0.01, 0, 0.026, 0, { k: 'g' }).r(0x9fc4d9, 0.046, 0.022, 0.06, 0.009, 0, 0.045, -0.006, { k: 'g' }); for (const i of [-1, 1]) for (const j of [-1, 1]) q.c(0x17181b, 0.013, 0.013, 0.012, i * 0.027, 0.013, j * 0.038, { rz: 1.571, n: 10 }); });
    // the desk's back edge: a can, headphones, a second controller's cable, sticky notes
    const D = this.on(13.35, 0.762, 0.42); D.c(0x1fa05a, 0.031, 0.031, 0.12, 0.34, 0.06, -0.16, { k: 'g', n: 18 }).c(0xd9d9d6, 0.028, 0.031, 0.006, 0.34, 0.123, -0.16, { k: 'k', n: 18 }).c(0xe0781e, 0.028, 0.028, 0.1, -0.2, 0.05, -0.235, { n: 14 }); { const t = new THREE.TorusGeometry(0.075, 0.009, 6, 20, Math.PI); D.put('m', t, 0x17181b, 0.55, 0.05, 0.12, 0, 0.7); } for (const s of [-1, 1]) D.c(0xc4302b, 0.034, 0.034, 0.03, 0.55 + Math.cos(0.7) * s * 0.072, 0.036, 0.12 - Math.sin(0.7) * s * 0.072, { rz: 1.571, ry: 0.7, n: 16 });
    D.t(0x17181b, [[0.05, 0.02, -0.25], [0.0, -0.3, -0.32], [0.1, -0.68, -0.3], [0.5, -0.74, -0.31]], 0.004); this.socket(N, 13.9, 0.3);
    void w;
  }

  sis() {
    const w = this.w, W = this.on(7.085, 0, 0, Math.PI / 2), S = this.on(0, 0, 4.415, Math.PI), O = this.on(0, 0, 0), E = this.on(10.415, 0, 0, -Math.PI / 2);
    // photographs pegged to a string of little lights
    for (const [y, z0, z1, ids] of [[1.95, 0.35, 2.6, ['p_sis', 'p_mom', 'draw3', 'p_kid']], [1.58, 0.5, 2.45, ['draw1', 'p_dad', 'p_big']]]) {
      const pt = (t) => [-(z0 + (z1 - z0) * t), y - Math.sin(t * Math.PI) * 0.13, 0.015]; W.t(0x4a4a4a, [0, 0.2, 0.4, 0.6, 0.8, 1].map(pt), 0.0025, { n: 4 }); ids.forEach((id, i) => { const p = pt((i + 0.7) / (ids.length + 0.4)), dr = id.startsWith('draw'), a = rnd(-0.08, 0.08); W.box(0xfdfcf6, dr ? 0.2 : 0.14, dr ? 0.16 : 0.18, 0.003, p[0], p[1] - 0.09, 0.012, { rz: a }).p(id, dr ? 0.18 : 0.118, dr ? 0.13 : 0.142, p[0], p[1] - 0.085, 0.0145, { rz: a }).box(0xd9b27a, 0.01, 0.035, 0.012, p[0], p[1] - 0.004, 0.018); });
      for (let i = 0; i < 12; i++) { const p = pt((i + 0.5) / 12); (this.glow = this.glow || []).push([7.085 + 0.024, p[1] - 0.014, -p[0]]); }
    }
    S.pic('cert', 0.34, 0.24, -7.62, 1.75, { c: 0xb8923e, k: 'k', f: 0.024 }); S.p('draw3', 0.22, 0.16, -7.62, 1.42, 0.006, { rz: 0.04 });
    // desk: mirror, nail polish, a cactus, her diary
    const D = this.on(10.12, 0.762, 1.5, -Math.PI / 2); for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.045; D.c([0xd94a7a, 0xb8323a, 0x8a4aa0, 0xf0a0b8, 0x4aa0c0][i], 0.014, 0.014, 0.03, x, 0.015, -0.22, { k: 'g', n: 10 }).c(0x17181b, 0.007, 0.009, 0.032, x, 0.046, -0.22, { n: 8 }); }
    { const t = new THREE.TorusGeometry(0.085, 0.008, 6, 26); D.put('k', t, 0xe0b8a0, -0.28, 0.17, -0.2).c(0xe0b8a0, 0.05, 0.055, 0.012, -0.28, 0.006, -0.2, { k: 'k', n: 20 }).c(0xe0b8a0, 0.006, 0.006, 0.08, -0.28, 0.05, -0.2, { k: 'k' }).c(0xdfeaf0, 0.083, 0.083, 0.004, -0.28, 0.17, -0.2, { k: 'k', rx: 1.571, n: 26 }); }
    this.pot(D, 0.56, 0, 0.12, 0.038, 0.06, 0xf0a0b8, 'g').s(0x4f8a4a, 0.032, 0.56, 0.085, 0.12, { sy: 1.4 }).s(0xd94a7a, 0.01, 0.56, 0.132, 0.12);
    // soft toys on the shelf, a pouf under the window, bunny slippers
    const H = this.on(7.24, 1.3, 3.85, Math.PI / 2), rab = (x, c, s = 1) => H.s(c, 0.06 * s, x, 0.055 * s, 0.02, { sy: 1.05 }).s(c, 0.045 * s, x, 0.14 * s, 0.025).s(c, 0.016 * s, x - 0.02 * s, 0.205 * s, 0.015, { sy: 2.6, rz: 0.15 }).s(c, 0.016 * s, x + 0.02 * s, 0.205 * s, 0.015, { sy: 2.6, rz: -0.15 }).s(0x17181b, 0.005 * s, x - 0.016 * s, 0.148 * s, 0.067 * s, { k: 'g' }).s(0x17181b, 0.005 * s, x + 0.016 * s, 0.148 * s, 0.067 * s, { k: 'g' }).s(0xe89ab0, 0.006 * s, x, 0.135 * s, 0.07 * s).s(c, 0.022 * s, x - 0.04 * s, 0.02 * s, 0.06 * s, { sz: 1.4 }).s(c, 0.022 * s, x + 0.04 * s, 0.02 * s, 0.06 * s, { sz: 1.4 }); rab(-0.15, 0xf4ece4); rab(0.04, 0xf0b0c4, 0.82); rab(0.19, 0xc9b0d9, 0.9);
    O.l(0xd98aa8, [[0, 0], [0.24, 0.0], [0.27, 0.06], [0.28, 0.18], [0.25, 0.3], [0.18, 0.345], [0, 0.35]], 9.05, 0, 0.55, { n: 24 }).s(0xf0c0d0, 0.02, 9.05, 0.352, 0.55, { sy: 0.5 }); w.solid(8.8, 0.3, 9.3, 0.8, 0.4); this.slipper(O, 8.42, 2.15, 0xf0a0b8, 0.3);
    this.schoolBag(9.72, 2.55, 0xb84a7a, -1.2);
    E.p('table', 0.36, 0.26, 1.15, 1.6, 0.006); this.net(true, 0, 1, 8, 9.5, 0xffe4ec);
  }

  parents() {
    const w = this.w, N = this.on(0, 0, 0.085, 0), E = this.on(4.415, 0, 0, -Math.PI / 2), O = this.on(0, 0, 0), G = 0xb8923e;
    E.pic('wedding', 0.46, 0.6, 3.45, 1.68, { c: G, k: 'k', f: 0.05 }); N.pic('olive', 0.36, 0.46, 0.68, 1.7, { c: 0x5a3420, f: 0.03 });
    // the chair that is really a wardrobe
    { const q = this.on(4.12, 0, 3.3, -Math.PI / 2); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.c(0x5a3420, 0.018, 0.014, z < 0 ? 0.92 : 0.44, x * 0.17, z < 0 ? 0.46 : 0.22, z * 0.17, { n: 8 }); q.r(0x6b4423, 0.4, 0.04, 0.4, 0.015, 0, 0.45, 0).r(0x5a3420, 0.38, 0.07, 0.025, 0.01, 0, 0.88, -0.17).r(0xf2ede0, 0.36, 0.5, 0.07, 0.03, 0.02, 0.68, -0.17).r(0xf2ede0, 0.1, 0.42, 0.05, 0.022, 0.17, 0.62, -0.1, { rz: 0.15 }).r(0x8a7a5a, 0.32, 0.06, 0.28, 0.03, -0.01, 0.5, 0.02).r(0x3a4a5a, 0.28, 0.05, 0.26, 0.025, 0.01, 0.55, 0.03, { ry: 0.3 }).p('gingham', 0.2, 0.26, 0.0, 0.5765, 0.03, { rx: -1.571, rz: 0.2 }); } w.solid(3.88, 3.08, 4.4, 3.54, 0.9);
    // bedside: alarm clock, reading glasses, the medicine, water
    const B = this.on(2.55, 0.5, 0.35); B.r(0xb8323a, 0.09, 0.075, 0.045, 0.02, 0.12, 0.04, 0.08, { k: 'g' }).put('p', this.S.uv(new THREE.CircleGeometry(0.03, 20), 'face'), 0, 0.12, 0.042, 0.1035); for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(0.018, 0.0018, 4, 14); B.put('k', t, 0x2a2a2a, 0.02 + s * 0.021, 0.018, 0.14); B.t(0x2a2a2a, [[0.02 + s * 0.039, 0.02, 0.14], [0.02 + s * 0.04, 0.016, 0.09], [0.02 + s * 0.036, 0.004, 0.06]], 0.0016, { n: 3 }); } B.box(0xffffff, 0.07, 0.022, 0.04, 0.15, 0.011, -0.06).p('med', 0.068, 0.038, 0.15, 0.0225, -0.06, { rx: -1.571 });
    // the dresser: the Quran on its stand, combs, a jewellery box
    const D = this.on(0.32, 0.832, 3.6, Math.PI / 2); D.r(0x7a4e2a, 0.2, 0.16, 0.012, 0.004, 0.36, 0.06, 0.05, { rx: -0.9 }).r(0x7a4e2a, 0.2, 0.16, 0.012, 0.004, 0.36, 0.06, 0.02, { rx: 0.9 }).box(0x124a36, 0.13, 0.17, 0.03, 0.36, 0.115, 0.075, { rx: -0.9 }).p('quran', 0.125, 0.165, 0.36, 0.127, 0.086, { rx: -0.9 });
    D.r(0x5a2430, 0.16, 0.07, 0.11, 0.01, 0.08, 0.035, -0.05, { k: 'g' }).box(G, 0.03, 0.02, 0.004, 0.08, 0.04, 0.007, { k: 'k' }); for (let i = 0; i < 4; i++) D.l([0xe0b8c8, 0x8ab0c8, 0xe0c88a, 0xb09ac8][i], [[0, 0], [0.02, 0], [0.024, 0.04], [0.008, 0.055], [0.008, 0.065]], -0.12 - i * 0.055, 0, -0.1 + (i % 2) * 0.03, { k: 'g' }).s(G, 0.01, -0.12 - i * 0.055, 0.072, -0.1 + (i % 2) * 0.03, { k: 'k' });
    // the prayer mat folded over the footboard, his slippers, hers
    { const q = this.on(1.75, 0, 2.38); this.cloth(q, 'pray', 0.62, [[0.2, 0.05], [0.38, 0.055], [0.49, 0.035], [0.49, -0.025], [0.42, -0.05]], 0); } this.slipper(O, 2.55, 1.35, 0x4a2c17, -1.5); this.slipper(O, 2.6, 1.85, 0xa85a7a, -1.8);
    this.net(true, 0, 1, 1.4, 3); this.net(false, 0, 1, 1.5, 3);
  }

  bath() {
    const O = this.on(0, 0, 0), E = this.on(6.9, 0, 0, -Math.PI / 2);
    // the family's bottles along the tub, a sponge, the scoop
    [['sham', 0x2f8f7a, 5.0], ['sham2', 0xb83a6a, 5.12], ['sham', 0xd9942a, 5.24]].forEach(([id, c, x], i) => O.c(c, 0.034, 0.036, 0.17 - i * 0.015, x, 0.665, 1.42 - Math.abs(x - 5.75) * 0.03, { k: 'g', n: 16 }).c(0xf4f1ea, 0.014, 0.018, 0.035, x, 0.765, 1.42, { n: 10 }).band(id, 0.0365, 0.1, x, 0.65, 1.42 - Math.abs(x - 5.75) * 0.03));
    // the hose every Jordanian bathroom has beside the toilet
    E.c(0xb9bcc0, 0.02, 0.02, 0.03, 4.15, 0.62, 0.015, { k: 'k', rx: 1.571 }).t(0xb9bcc0, [[4.15, 0.62, 0.03], [4.16, 0.45, 0.08], [4.1, 0.28, 0.1], [4.02, 0.4, 0.07], [4.0, 0.66, 0.035]], 0.008, { k: 'k' }).c(0xf4f1ea, 0.018, 0.012, 0.09, 4.0, 0.7, 0.04, { k: 'g', rx: 0.3 });
    // towels on a rail
    E.c(0xb9bcc0, 0.009, 0.009, 0.7, 1.72 + 0.35 - 0.35, 1.45, 0.07, { k: 'k', rz: 1.571 }); for (const [x, c, l] of [[1.55, 0x4a8ab0, 0.5], [1.88, 0xe8e2d2, 0.42]]) { E.r(c, 0.28, l, 0.03, 0.014, x, 1.455 - l / 2 + 0.03, 0.07).r(0xffffff, 0.284, 0.02, 0.032, 0.006, x, 1.13, 0.07); }
    // wash powder, the basket, rolls in reserve, slippers for the wet floor
    O.r(0x1f6ad0, 0.2, 0.25, 0.09, 0.004, 6.72, 0.985, 2.24, { ry: -1.4 }).p('wash', 0.196, 0.245, 6.674, 0.985, 2.247, { ry: -1.4 }).c(0xf4f4f4, 0.05, 0.055, 0.2, 6.72, 0.96, 2.56, { n: 16 }).band('bleach', 0.056, 0.14, 6.72, 0.95, 2.56, { ry: -1.571 }).c(0x1f5ad0, 0.02, 0.02, 0.03, 6.72, 1.075, 2.56);
    O.c(0xf6f4ee, 0.052, 0.052, 0.09, 6.78, 0.86, 3.62, { n: 16 }).c(0xf6f4ee, 0.052, 0.052, 0.09, 6.78, 0.86, 3.75, { n: 16 }).c(0xf6f4ee, 0.052, 0.052, 0.09, 6.78, 0.95, 3.68, { n: 16 });
    for (let i = 0; i < 7; i++) { const t = new THREE.TorusGeometry(0.155 + Math.sin(i / 6 * 3.1) * 0.02, 0.022, 5, 22); t.rotateX(Math.PI / 2); O.put('m', t, i % 2 ? 0xb58a52 : 0xc79c62, 4.82, 0.03 + i * 0.062, 2.45); } O.c(0x8a6a3a, 0.15, 0.15, 0.01, 4.82, 0.4, 2.45, { n: 18 }).r(0x4a7aa8, 0.2, 0.1, 0.18, 0.05, 4.8, 0.45, 2.44, { ry: 0.5 }).r(0xd9d2c0, 0.16, 0.08, 0.14, 0.04, 4.87, 0.49, 2.5, { ry: 1.3 }); this.w.solid(4.62, 2.28, 5.0, 2.62, 0.5);
    this.slipper(O, 5.35, 3.95, 0x2f8f8a, 0.4);
  }

  hall() {
    const w = this.w, N = this.on(0, 0, 4.585, 0), S = this.on(0, 0, 6.415, Math.PI), O = this.on(0, 0, 0), W = this.on(0.085, 0, 5.5, Math.PI / 2), G = 0xb8923e;
    // three generations by the bathroom door, a mirror to straighten the headcloth in, the olive tree
    [['p_dad', 6.85], ['wedding', 7.2], ['p_mom', 7.55]].forEach(([id, x], i) => N.pic(id, i === 1 ? 0.26 : 0.2, i === 1 ? 0.34 : 0.25, x, 1.68 + (i === 1 ? 0.04 : 0), { c: 0x3a2414, f: 0.024, mount: 0.018 }));
    { const t = new THREE.TorusGeometry(0.34, 0.028, 8, 40); t.scale(0.78, 1.15, 1); N.put('k', t, G, 13.45, 1.6, 0.03); const o = new THREE.CircleGeometry(0.34, 40); o.scale(0.78, 1.15, 1); w.mirror('hall', 0.68 * 0.78, 0.68 * 1.15, 13.45, 1.6, 4.6, 0, o); }
    S.pic('olive', 0.42, 0.54, -1.15, 1.65, { c: G, k: 'k', f: 0.04 }); for (const [x, y, r] of [[-11.45, 1.9, 0.14], [-11.75, 1.68, 0.1], [-11.4, 1.5, 0.08]]) this.plate(S, x, y, r);
    N.p('stitch', 0.24, 0.9, 1.35, 1.62, 0.01).c(G, 0.007, 0.007, 0.32, 1.35, 2.08, 0.012, { k: 'k', rz: 1.571 });
    // keys by the front door, bags dropped under them, the mat, shoes that missed the rack
    S.r(0x6b4423, 0.36, 0.09, 0.02, 0.008, -15.2, 1.5, 0.01); for (let i = 0; i < 4; i++) { const x = -15.07 - i * 0.088; S.t(G, [[x, 1.49, 0.02], [x, 1.475, 0.04], [x, 1.49, 0.048]], 0.003, { k: 'k', n: 4 }); if (i === 2) continue; S.t([0xb9bcc0, G, 0, 0xb9bcc0][i], [[x, 1.476, 0.042], [x - 0.012, 1.45, 0.042], [x, 1.435, 0.042], [x + 0.012, 1.45, 0.042], [x, 1.476, 0.043]], 0.0018, { k: 'k', n: 3 }).box([0xb9bcc0, G, 0, 0xb9bcc0][i], 0.012, 0.045, 0.003, x, 1.41, 0.042, { k: 'k' }).r([0xc4302b, 0x2f6fd0, 0, 0x3f8f5a][i], 0.022, 0.03, 0.008, 0.004, x + 0.014, 1.42, 0.044); }
    S.p('list', 0.1, 0.14, -14.78, 1.52, 0.006, { rz: 0.05 }); O.p('mat', 0.5, 0.85, 15.42, 0.0085, 5.5, { rx: -1.571, rz: 0 });
    { const g = new THREE.PlaneGeometry(0.85, 0.5); void g; } this.schoolBag(14.35, 6.22, 0x4a3a78, 0.2); this.shoe(O, 14.55, 4.85, 0x2a2a2a, 0.3, 0x2a2a2a); this.shoe(O, 14.2, 4.8, 0xf0ece0, -0.35); this.slipper(O, 15.0, 5.15, 0x8a5a2b, 0.9);
    // on the console: the bowl for coins, a doily, the bill nobody wants to open
    const C = this.on(5.9, 0.82, 6.25, Math.PI); C.p('lace', 0.3, 0.26, 0, 0.002, 0, { rx: -1.571 }).l(0x2f6a8a, [[0, 0], [0.04, 0], [0.075, 0.035], [0.07, 0.035], [0.035, 0.008], [0, 0.008]], 0.3, 0, 0.02, { k: 'g' }); for (let i = 0; i < 8; i++) C.c(i % 2 ? 0xb9bcc0 : G, 0.012, 0.012, 0.003, 0.3 + rnd(-0.03, 0.03), 0.012 + i * 0.002, 0.02 + rnd(-0.03, 0.03), { k: 'k', n: 12 }); C.box(0xf4f1ea, 0.16, 0.003, 0.09, 0.46, 0.003, -0.03, { ry: 0.4 });
    // the far end of the corridor
    W.pic('petra', 0.6, 0.44, 0, 1.7, { c: 0x3a2414, f: 0.035 }); this.pot(O, 0.42, 0, 5.5, 0.17, 0.32, 0x2f5a6a, 'g'); this.plant(O, 0.42, 0.28, 5.5, { room: [0.1, 4.6, 15.9, 6.4], n: 24, r: 0.32, h: 0.85, leaf: 0.28, w: 0.6 }); w.solid(0.1, 5.28, 0.66, 5.72, 0.9);
    this.socket(N, 7.2, 0.35); this.socket(S, -4.3, 0.35);
  }

  yard() {
    const w = this.w, W = this.on(16.09, 0, 0, Math.PI / 2), O = this.on(0, 0, 0);
    // dad's plastic chair by the door
    { const q = this.on(16.62, 0, 7.1, 1.35), c = 0xf0eee6; q.r(c, 0.46, 0.03, 0.44, 0.012, 0, 0.42, 0).r(c, 0.46, 0.42, 0.03, 0.012, 0, 0.68, -0.23, { rx: -0.2 }); for (const s of [-1, 1]) { q.r(c, 0.045, 0.025, 0.46, 0.01, s * 0.24, 0.63, -0.02).c(c, 0.02, 0.024, 0.64, s * 0.24, 0.32, 0.18, { n: 8, rx: -0.06 }).c(c, 0.02, 0.024, 0.44, s * 0.22, 0.21, -0.2, { n: 8, rx: 0.12 }); } for (let i = 0; i < 4; i++) q.box(0xb9b6ac, 0.03, 0.26, 0.004, -0.13 + i * 0.087, 0.7, -0.216, { rx: -0.2 }); } w.solid(16.3, 6.8, 16.95, 7.42, 0.8);
    // geraniums in old oil tins along the wall
    for (const [z, c] of [[9.95, 0xd9304a], [10.35, 0xf0a0b8], [10.75, 0xd9304a]]) { this.tin(O, 16.32, 0, z, 1.571); O.c(0x3a2a1c, 0.105, 0.105, 0.01, 16.32, 0.341, z, { n: 14 }); this.plant(O, 16.32, 0.34, z, { n: 22, r: 0.17, h: 0.26, leaf: 0.09, w: 0.95 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + z; O.s(c, 0.032, 16.32 + Math.cos(a) * 0.1, 0.62 + (i % 3) * 0.04, z + Math.sin(a) * 0.1, { sy: 0.75 }); } } w.solid(16.1, 9.8, 16.5, 10.92, 0.6);
    // the little one's bicycle against the wall
    { const q = this.on(16.42, 0, 11.2 - 0.02, Math.PI / 2), T = 0x17181b, B = 0x2f8fd0; for (const x of [-0.33, 0.33]) { q.put('m', new THREE.TorusGeometry(0.2, 0.018, 7, 26), T, x, 0.22, 0).put('k', new THREE.TorusGeometry(0.178, 0.006, 5, 26), 0xc9ccd0, x, 0.22, 0); for (let i = 0; i < 6; i++) q.c(0xc9ccd0, 0.0012, 0.0012, 0.36, x, 0.22, 0, { k: 'k', n: 3, rz: i * 0.5236 }); } for (const [a, b] of [[[-0.33, 0.22, 0], [-0.1, 0.24, 0]], [[-0.1, 0.24, 0], [-0.16, 0.56, 0]], [[-0.1, 0.24, 0], [0.22, 0.54, 0]], [[-0.15, 0.5, 0], [0.22, 0.56, 0]], [[-0.33, 0.22, 0], [-0.15, 0.5, 0]], [[0.33, 0.22, 0], [0.2, 0.64, 0]]]) q.t(B, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], b], 0.014, { k: 'g' }); q.r(T, 0.19, 0.035, 0.1, 0.016, -0.17, 0.59, 0).t(0xc9ccd0, [[0.2, 0.66, -0.19], [0.23, 0.68, -0.08], [0.2, 0.66, 0], [0.23, 0.68, 0.08], [0.2, 0.66, 0.19]], 0.009, { k: 'k' }).r(0xc4302b, 0.028, 0.028, 0.08, 0.012, 0.2, 0.66, -0.2).r(0xc4302b, 0.028, 0.028, 0.08, 0.012, 0.2, 0.66, 0.2).c(0xc9ccd0, 0.05, 0.05, 0.006, -0.1, 0.24, 0.03, { k: 'k', rx: 1.571, n: 18 }); } w.solid(16.1, 10.92, 16.65, 11.8, 0.7);
    // the canary's cage, hung where the morning sun reaches it
    const cx = 16.34, cy = 1.55, cz = 7.72; O.c(0x3a78a8, 0.15, 0.15, 0.03, cx, cy, cz, { n: 22, k: 'g' }).c(0xe9dcc0, 0.135, 0.135, 0.004, cx, cy + 0.018, cz, { n: 22 }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, x = Math.cos(a) * 0.142, z = Math.sin(a) * 0.142; O.t(0xb9bcc0, [[cx + x, cy, cz + z], [cx + x, cy + 0.2, cz + z], [cx + x * 0.72, cy + 0.31, cz + z * 0.72], [cx, cy + 0.36, cz]], 0.0018, { k: 'k', n: 3 }); } for (const y of [0.1, 0.2]) { const t = new THREE.TorusGeometry(0.142, 0.0022, 4, 24); t.rotateX(1.571); O.put('k', t, 0xb9bcc0, cx, cy + y, cz); }
    O.c(0x8a5a2b, 0.004, 0.004, 0.25, cx, cy + 0.1, cz, { rx: 1.571, n: 6 }).r(0xf4f1ea, 0.05, 0.03, 0.03, 0.008, cx + 0.06, cy + 0.04, cz + 0.1).t(0x2a2a2a, [[cx, cy + 0.36, cz], [cx, cy + 0.42, cz], [cx - 0.12, cy + 0.47, cz], [16.1, cy + 0.4, cz]], 0.006);
    const bird = this.bird = new THREE.Group(), Y = new THREE.MeshStandardMaterial({ color: 0xf5cf2a, roughness: 0.9 }), dk = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.3 }), bk = new THREE.MeshStandardMaterial({ color: 0xe89a5a, roughness: 0.6 }), sp = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); o.position.set(x, y, z); o.scale.set(a, b, c); bird.add(o); return o; };
    sp(0.021, Y, 0, 0.022, 0, 0.9, 1, 1.35); this.head = sp(0.0145, Y, 0, 0.043, 0.02); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 6, 5), dk); e.position.set(s * 0.0108, 0.004, 0.008); this.head.add(e); sp(0.016, new THREE.MeshStandardMaterial({ color: 0xd9ab1e, roughness: 0.9 }), s * 0.017, 0.024, -0.006, 0.3, 0.75, 1.5); } { const b = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.011, 6).rotateX(1.571), bk); b.position.set(0, 0, 0.0175); this.head.add(b); const t = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.003, 0.034), Y); t.position.set(0, 0.014, -0.037); t.rotation.x = -0.35; bird.add(t); }
    bird.position.set(cx, cy + 0.105, cz); this.perch = [cx, cy + 0.105, cz]; w.live(bird); this.birdT = 1;
    O.p('mat', 0.4, 0.7, 16.36, 0.0735, 5.5, { rx: -1.571 }); this.slipper(O, 16.95, 4.95, 0x3a3a3a, 1.2);
  }

  done() {
    const w = this.w; this.meshes = [];
    for (const [k, gs] of Object.entries(this.bag)) { if (!gs.length) continue; const m = new THREE.Mesh(mergeGeometries(gs), this.mat[k]); gs.forEach((g) => g.dispose()); m.castShadow = m.receiveShadow = true; m.name = 'details'; w.group.add(m); this.meshes.push(m); }
    // the chiffon breathes a little
    const sm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }); sm.onBeforeCompile = (sh) => { patch(sh); sh.uniforms.giTime = U.giTime; if (!/uniform float giTime/.test(sh.vertexShader)) sh.vertexShader = 'uniform float giTime;\n' + sh.vertexShader; sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k = clamp( ( 2.4 - position.y ) / 2.2, 0.0, 1.0 ); float s = sin( giTime * 0.9 + ( position.x + position.z ) * 1.7 ) * 0.022 * k * k; transformed += normal * s; }'); };
    const s = new THREE.Mesh(mergeGeometries(this.sheer), sm); s.receiveShadow = true; s.renderOrder = 1; w.live(s); this.net0 = s;
    // little lights over the girl's bed
    const gm = this.glowM = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffb45a, emissiveIntensity: 1.2 }), im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 6, 5), gm, this.glow.length), M = new THREE.Matrix4(); this.glow.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(...p))); w.live(im);
  }
  // the photographs, once there are people to photograph
  photo(id, cv, old = 0) { this.S.draw(id, (g, w, h) => { const k = Math.max(w / cv.width, h / cv.height); g.drawImage(cv, (w - cv.width * k) / 2, (h - cv.height * k) / 2, cv.width * k, cv.height * k); if (old) { g.globalCompositeOperation = 'saturation'; g.fillStyle = `rgba(128,128,128,${old})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgba(236,205,150,${old * 0.6})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } const r = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(20,10,0,.4)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }); }
  update(dt, minutes) {
    if (minutes != null) { this.clock[0].rotation.z = -(minutes / 720) * 6.2832; this.clock[1].rotation.z = -((minutes % 60) / 60) * 6.2832; }
    if (this.w.tod !== this.tod) { this.tod = this.w.tod; this.glowM.emissiveIntensity = this.tod === 'night' ? 1.6 : this.tod === 'evening' ? 2.5 : 1.2; }
    // hop, look, hop
    this.birdT -= dt; if (this.birdT < 0) { this.birdT = rnd(0.5, 2.4); if (rnd() < 0.55) { this.hop = 0.22; this.from = this.bird.position.z; this.to = this.perch[2] + rnd(-0.085, 0.085); this.bird.userData.ry = rnd() < 0.5 ? 1.2 : -1.6; } this.turn = rnd(-1, 1); }
    if (this.hop > 0) { this.hop -= dt; const k = 1 - Math.max(0, this.hop) / 0.22; this.bird.position.z = this.from + (this.to - this.from) * k; this.bird.position.y = this.perch[1] + Math.sin(k * Math.PI) * 0.03; } else this.bird.position.y = this.perch[1];
    this.bird.rotation.y += ((this.bird.userData.ry || 1.2) - this.bird.rotation.y) * Math.min(1, dt * 9); this.head.rotation.y += ((this.turn || 0) - this.head.rotation.y) * Math.min(1, dt * 16);
  }
}
