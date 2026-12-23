// Out of the gate and across the lane: you can walk the street in front of the house and into Abu al-Abd's shop. The shop is
// a real room behind its glass: shelves of tins and tea and biscuits (every label drawn here, none of them a real brand), a wall
// of lit fridges, the bread by the door, the counter with the till and the notebook of who owes what, and the man himself.
// Going out is allowed when somebody sent you (a job with `out: true`); otherwise the gate stays shut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { A, texMat } from './assets.js';
import { sfx } from './audio.js';

export const SHOP = { x0: 31.62, x1: 39.62, z0: -15.95, z1: -3.25, h: 3.3, door: [-9.55, -7.45], glass: 31.5 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let seed = 5; const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + rand() * (b - a);

// ---------- the labels: 8 x 8 on one sheet ----------
const GOODS = [
  ['شاي', 'ورق ناعم', '#b3261e', '#ffd86b'], ['سكّر', '١ كيلو', '#ffffff', '#1a57b5'], ['رز', 'حبة طويلة', '#f4f0e2', '#1f7a3d'], ['فول', 'مدمّس', '#2f7d32', '#ffe9a8'], ['حمّص', 'حب', '#d9a62b', '#5a2a0c'], ['تونة', 'بالزيت', '#0c4a8c', '#ffffff'], ['معكرونة', 'رقم ٥', '#c62828', '#fff2c8'], ['صلصة', 'بندورة', '#a31212', '#ffffff'],
  ['بسكوت', 'بالتمر', '#7a4a1e', '#ffe2a8'], ['شيبس', 'ملح', '#f2b705', '#b3201a'], ['شيبس', 'حار نار', '#d32f2f', '#ffef9e'], ['شيبس', 'خل', '#2e7d32', '#ffffff'], ['ويفر', 'شوكولاتة', '#4a2410', '#ffd27a'], ['قهوة', 'بالهيل', '#3e2412', '#e8c27a'], ['زعتر', 'بلدي', '#5b7a2a', '#fff6d8'], ['طحينية', 'سمسم', '#e9d9b0', '#8a3a12'],
  ['صابون', 'زيت زيتون', '#6c8f3a', '#ffffff'], ['منظف', 'ليمون', '#f4d21f', '#1a6bb5'], ['كلور', '٢ لتر', '#1e88c9', '#ffffff'], ['محارم', 'ناعمة', '#f6c6d8', '#a01f5a'], ['شامبو', 'بيبي', '#ffd23f', '#a35200'], ['معجون', 'أسنان', '#ffffff', '#0a7ab8'], ['بطاريات', 'حجم صغير', '#111418', '#ffb300'], ['لمبة', 'توفير', '#fff4c2', '#33691e'],
  ['عصير', 'برتقال', '#f57c00', '#ffffff'], ['عصير', 'مانجا', '#ffa726', '#7a2e00'], ['كولا', 'باردة', '#7a0f14', '#ffffff'], ['ليمون', 'ونعنع', '#4caf50', '#fffde0'], ['مي', 'نبع', '#dff1fb', '#0b61a4'], ['حليب', 'طازج', '#ffffff', '#1565c0'], ['لبن', 'رايب', '#eaf4ff', '#0d47a1'], ['لبنة', 'بلدية', '#ffffff', '#2e7d32'],
  ['جبنة', 'بيضا', '#fdfdf6', '#0277bd'], ['شراب', 'تفاح', '#8bc34a', '#8a1010'], ['طاقة', 'سوبر', '#0a0a0c', '#7dff3a'], ['سردين', 'حار', '#ef6c00', '#ffffff'], ['ذرة', 'حلوة', '#fbc02d', '#1b5e20'], ['فطر', 'مقطّع', '#c8b89a', '#3e2723'], ['زيت', 'ذرة', '#ffca28', '#7a2a00'], ['سمنة', 'نباتية', '#ffe08a', '#a3200c'],
  ['عدس', 'مجروش', '#ef8f3a', '#ffffff'], ['برغل', 'خشن', '#c9a066', '#4a2a10'], ['فريكة', 'خضرا', '#8a9a4a', '#ffffff'], ['ملح', 'ناعم', '#f7f7f7', '#c62828'], ['بهار', 'مشكّل', '#8d3b1a', '#ffe0a0'], ['دبس', 'رمّان', '#5a0e1e', '#ffd9d9'], ['مربّى', 'مشمش', '#ff9f2e', '#7a2a00'], ['عسل', 'جبلي', '#d48a12', '#fff4d0'],
  ['علكة', 'نعنع', '#1fa38a', '#ffffff'], ['بونبون', 'فواكه', '#e84393', '#fff5b8'], ['شوكولاتة', 'بالحليب', '#5a2ca0', '#ffe27a'], ['شوكولاتة', 'بندق', '#7a3b12', '#ffd98a'], ['كيك', 'فانيلا', '#ffe9b0', '#c2185b'], ['كورن', 'فليكس', '#ffb300', '#1a3fa0'], ['شوفان', 'كامل', '#a1887f', '#ffffff'], ['حلاوة', 'بالفستق', '#8a6a2a', '#eaffc8'],
];
let sheet = null;
function labels() {
  if (sheet) return sheet;
  const S = 1024, q = S / 8, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const paint = () => GOODS.concat(GOODS).slice(0, 64).forEach(([a, b, bg, fg], i) => {
    const x = (i % 8) * q, y = Math.floor(i / 8) * q; g.save(); g.beginPath(); g.rect(x, y, q, q); g.clip(); g.fillStyle = bg; g.fillRect(x, y, q, q);
    const k = i % 4; g.globalAlpha = 0.9;
    if (k === 0) { g.fillStyle = fg; g.fillRect(x, y + q * 0.72, q, q * 0.05); g.fillRect(x, y + q * 0.8, q, q * 0.02); } else if (k === 1) { g.fillStyle = fg; g.globalAlpha = 0.25; g.beginPath(); g.arc(x + q / 2, y + q * 0.4, q * 0.42, 0, 7); g.fill(); } else if (k === 2) { g.fillStyle = fg; g.globalAlpha = 0.22; g.beginPath(); g.moveTo(x, y + q); g.lineTo(x + q, y + q * 0.45); g.lineTo(x + q, y + q); g.fill(); } else { g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, q - 14, q - 14); }
    g.globalAlpha = 1; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; let s = 40; g.font = `900 ${s}px Cairo, Tahoma, sans-serif`; while (g.measureText(a).width > q * 0.84) { s -= 2; g.font = `900 ${s}px Cairo, Tahoma, sans-serif`; } g.fillText(a, x + q / 2, y + q * 0.42);
    g.font = '700 17px Cairo, Tahoma, sans-serif'; g.fillText(b, x + q / 2, y + q * 0.66); g.restore();
  });
  paint(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (document.fonts && document.fonts.load) document.fonts.load('900 40px Cairo').then(() => { paint(); t.needsUpdate = true; }).catch(() => {});
  return (sheet = t);
}
const cell = (g, i, side = 0.12) => {      // the label on the face that looks at you (+Z), its plain colour round the sides
  const uv = g.attributes.uv, n = g.attributes.normal, u0 = (i % 8) / 8, v0 = 1 - (Math.floor(i / 8) + 1) / 8;
  for (let k = 0; k < uv.count; k++) { const f = n.getZ(k) > 0.55; uv.setXY(k, u0 + (f ? 0.004 + uv.getX(k) * 0.117 : 0.02 + side * 0.02), v0 + (f ? 0.004 + uv.getY(k) * 0.117 : 0.118 - side * 0.01)); }
  return g;
};
const nz = (g) => (g.index ? g.toNonIndexed() : g);
function good(kind, i) {      // sitting on y = 0, its face to +Z
  let g;
  if (kind === 'box') { const w = rr(0.09, 0.12), h = rr(0.14, 0.2); g = new THREE.BoxGeometry(w, h, 0.06).translate(0, h / 2, 0); g.w = w; } else if (kind === 'can') { g = new THREE.CylinderGeometry(0.036, 0.036, 0.105, 12, 1); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) * 2 + 0.5) % 1.0001); g.rotateY(Math.PI / 2); g.translate(0, 0.053, 0); g.w = 0.076; } else if (kind === 'jar') { g = new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.09], [0.03, 0.1], [0.032, 0.102], [0.032, 0.12], [0, 0.12]].map(([a, b]) => new THREE.Vector2(a, b)), 12); g.w = 0.08; } else if (kind === 'bottle') { g = new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.036, 0.015], [0.036, 0.15], [0.014, 0.21], [0.014, 0.225], [0.017, 0.227], [0.017, 0.245], [0, 0.245]].map(([a, b]) => new THREE.Vector2(a, b)), 12); g.w = 0.078; } else if (kind === 'bag') { g = new THREE.SphereGeometry(0.1, 10, 8); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); p.setXYZ(k, Math.sign(x) * Math.pow(Math.abs(x) / 0.1, 0.55) * 0.075, Math.sign(y) * Math.pow(Math.abs(y) / 0.1, 0.6) * 0.105, z * 0.42); } g.computeVertexNormals(); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / 0.15 + 0.5, p.getY(k) / 0.21 + 0.5); g.translate(0, 0.105, 0); g.w = 0.155; } else { const w = 0.15; g = new THREE.BoxGeometry(w, 0.1, 0.1).translate(0, 0.05, 0); g.w = w; }
  const w = g.w; g = nz(g); cell(g, i); g.w = w; return g;
}

// ---------- the room ----------
export function buildMarket(w) {
  const low = w.low, G = new THREE.Group(); G.name = 'market'; seed = 5;
  const B = new Map(), add = (m, g) => { if (!B.has(m)) B.set(m, []); B.get(m).push(nz(g)); }, std = (o) => new THREE.MeshStandardMaterial(o);
  const M = { floor: texMat('tiles', { size: 2.4, rough: 0.3, color: 0xefeae0 }), wall: std({ color: 0xeae6da, roughness: 0.9 }), ceil: std({ color: 0xf0efea, roughness: 0.95 }), rack: std({ color: 0xd9dcde, roughness: 0.4, metalness: 0.55 }), dark: std({ color: 0x1b1c1f, roughness: 0.5 }), wood: texMat('oak', { size: 1.0, rough: 0.55 }), walnut: texMat('walnut', { size: 1.0, rough: 0.5 }), alu: std({ color: 0xcfd2d3, roughness: 0.3, metalness: 0.75 }), red: std({ color: 0xc0261e, roughness: 0.5 }), green: std({ color: 0x1f7a42, roughness: 0.6 }), white: std({ color: 0xf6f6f2, roughness: 0.4 }), steel: std({ color: 0xb9bcc0, roughness: 0.25, metalness: 0.9 }), goods: std({ map: labels(), roughness: 0.42 }), foil: std({ map: labels(), roughness: 0.2, metalness: 0.25 }), glass: std({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.09, depthWrite: false }), bread: std({ color: 0xd9b27a, roughness: 0.85 }), breadD: std({ color: 0xb98a4c, roughness: 0.9 }), film: std({ color: 0xffffff, roughness: 0.12, transparent: true, opacity: 0.2, depthWrite: false }), lamp: std({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 5.5 }), cold: std({ color: 0xffffff, emissive: 0xdff0ff, emissiveIntensity: 3.0 }), paper: std({ color: 0xf4eeda, roughness: 0.9 }), plastic: std({ color: 0x2c62c9, roughness: 0.45 }) };
  const uv = (g, s) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.7) u.setXY(i, p.getX(i) / s, p.getZ(i) / s); else if (ax > 0.7) u.setXY(i, p.getZ(i) / s, p.getY(i) / s); else u.setXY(i, p.getX(i) / s, p.getY(i) / s); } return g; };
  const box = (m, sx, sy, sz, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z); add(m, uv(g, m.userData.uvSize || 1)); };
  const rbox = (m, sx, sy, sz, r, x, y, z) => { const g = new RoundedBoxGeometry(sx, sy, sz, 2, r).translate(x, y, z); add(m, uv(g, m.userData.uvSize || 1)); };
  const cyl = (m, a, b, h, x, y, z, seg = 14, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(a, b, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); add(m, g.translate(x, y, z)); };
  const sign = (text, sub, W, H, x, y, z, ry, bg = '#fffef6', fg = '#b71c1c') => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * H / W); const g = c.getContext('2d'); const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, c.width - 20, c.height - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; const L = text.split('\n'); let s = 90; const F = () => { g.font = `900 ${s}px Cairo, Tahoma, sans-serif`; }; F(); while (Math.max(...L.map((l) => g.measureText(l).width)) > c.width - 60 || s * 1.25 * L.length > c.height * (sub ? 0.66 : 0.86)) { s -= 3; F(); } L.forEach((l, i) => g.fillText(l, c.width / 2, c.height * (sub ? 0.4 : 0.52) + (i - (L.length - 1) / 2) * s * 1.2)); if (sub) { g.font = '700 34px Cairo, Tahoma, sans-serif'; g.fillStyle = '#333'; g.fillText(sub, c.width / 2, c.height * 0.83); } }; draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 6; if (document.fonts && document.fonts.load) document.fonts.load('900 60px Cairo').then(() => { draw(); t.needsUpdate = true; }).catch(() => {}); const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), std({ map: t, roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; G.add(m); return m; };
  const { x0, x1, z0, z1, h } = SHOP, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
  box(M.floor, W, 0.06, D, cx, -0.01, cz); box(M.ceil, W + 0.3, 0.08, D + 0.3, cx, h + 0.04, cz);
  box(M.wall, 0.12, h, D + 0.2, x1 + 0.06, h / 2, cz); box(M.wall, W, h, 0.12, cx, h / 2, z0 - 0.06); box(M.wall, W, h, 0.12, cx, h / 2, z1 + 0.06);
  // ---- the front: glass in aluminium, the sliding door in the middle of it
  const [d0, d1] = SHOP.door, gx = SHOP.glass;
  box(M.alu, 0.1, 0.1, D, gx, 0.05, cz); box(M.alu, 0.1, 0.16, D, gx, h - 0.08, cz); box(M.alu, 0.08, 0.06, D, gx, 2.35, cz);
  for (const z of [z0 + 0.05, -14.4, -12.8, -11.2, d0, d1, -6.1, -4.7, z1 - 0.05]) box(M.alu, 0.09, h, 0.07, gx, h / 2, z);
  for (const [a, b] of [[z0, d0], [d1, z1]]) box(M.glass, 0.02, h - 0.2, b - a, gx, h / 2, (a + b) / 2); box(M.glass, 0.02, h - 2.45, d1 - d0, gx, (h + 2.35) / 2, (d0 + d1) / 2);
  const doors = [-1, 1].map((s) => { const g = new THREE.Group(), L = (d1 - d0) / 2; for (const [sx, sy, sz, y, z] of [[0.05, 0.07, L, 0.05, 0], [0.05, 0.07, L, 2.28, 0], [0.05, 2.3, 0.05, 1.15, L / 2 - 0.03], [0.05, 2.3, 0.05, 1.15, -L / 2 + 0.03]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), M.alu); m.position.set(0, y, z); g.add(m); } const p = new THREE.Mesh(new THREE.BoxGeometry(0.012, 2.2, L - 0.08), M.glass); p.position.y = 1.15; g.add(p); g.position.set(gx + 0.08, 0.02, (d0 + d1) / 2 + s * L / 2); G.add(g); return { g, s, L, z: g.position.z }; });
  box(M.dark, 1.0, 0.012, 1.5, x0 + 0.75, 0.026, (d0 + d1) / 2);      // the mat
  // ---- lamps: long panels in the ceiling
  for (const z of [-14.4, -11.9, -8.5, -5.3]) for (const x of [33.4, 36.0, 38.3]) { box(M.lamp, 1.25, 0.03, 0.26, x, h - 0.02, z); box(M.white, 1.33, 0.05, 0.34, x, h - 0.005, z); }
  // ---- goods in rows along a shelf. dir: which way they look (radians), along: the shelf's own axis
  const T = new THREE.Matrix4(), rowOf = (cxp, y, czp, len, dir, kinds, depth = 2, mat = M.goods) => {
    const ca = Math.cos(dir), sa = Math.sin(dir); let u = -len / 2 + 0.05;
    while (u < len / 2 - 0.08) {
      const [kind, list] = kinds[Math.floor(rand() * kinds.length)], i = list[Math.floor(rand() * list.length)], one = good(kind, i), wd = one.w + 0.008, n = Math.min(Math.floor((len / 2 - u) / wd), 2 + Math.floor(rand() * 4)); if (n < 1) break;
      for (let k = 0; k < n; k++) for (let d = 0; d < (low ? 1 : depth); d++) { if (d === 0 && rand() < 0.045) continue; const uu = u + wd * (k + 0.5), dd = -d * 0.095 + rr(-0.008, 0.008); const g = one.clone(); T.makeRotationY(dir + rr(-0.07, 0.07)).setPosition(cxp + ca * uu + sa * dd, y, czp - sa * uu + ca * dd); g.applyMatrix4(T); add(mat, g); }
      u += wd * n + 0.012;
    }
  };
  const DRY = [['box', [0, 1, 2, 6, 13, 40, 41, 42, 53, 54]], ['can', [3, 5, 7, 35, 36, 37]], ['jar', [4, 14, 15, 44, 45, 46, 47, 55]]], SNACK = [['bag', [9, 10, 11]], ['box', [8, 12, 52]], ['flat', [50, 51, 12]]], HOME = [['bottle', [17, 18, 20]], ['box', [16, 19, 21, 22, 23]], ['flat', [19, 16]]], DRINK = [['bottle', [24, 25, 26, 27, 28]], ['can', [26, 34, 33, 27]]], MILK = [['bottle', [29, 30]], ['box', [32, 29]], ['jar', [31, 30]]];
  // a two-sided run of shelves
  const run = (z, a, b, sideA, sideB) => {
    const L = b - a, m = (a + b) / 2; box(M.rack, L, 0.12, 0.86, m, 0.08, z); box(M.rack, L, 1.62, 0.03, m, 0.87, z); for (const x of [a, b]) { box(M.rack, 0.03, 1.68, 0.86, x, 0.86, z); }
    for (const y of [0.14, 0.5, 0.86, 1.22]) for (const s of [-1, 1]) { const dep = y < 0.2 ? 0.4 : 0.34; if (y > 0.2) box(M.rack, L, 0.022, dep, m, y, z + s * dep / 2); box(M.red, L, 0.035, 0.012, m, y - 0.004, z + s * (dep + 0.012)); rowOf(m, y + 0.012, z + s * (dep - 0.07), L - 0.06, s > 0 ? 0 : Math.PI, s > 0 ? sideA : sideB, 3); }
  };
  run(-13.35, 33.5, 37.4, DRY, HOME); run(-10.75, 33.9, 37.4, SNACK, DRY);
  // the north wall
  box(M.rack, 6.4, 2.1, 0.03, 35.2, 1.05, z0 + 0.03); for (const y of [0.14, 0.52, 0.9, 1.28, 1.66]) { box(M.rack, 6.4, 0.022, 0.36, 35.2, y, z0 + 0.21); box(M.red, 6.4, 0.035, 0.012, 35.2, y - 0.004, z0 + 0.4); rowOf(35.2, y + 0.012, z0 + 0.32, 6.3, 0, y > 1.2 ? DRY : y > 0.6 ? [...DRY, ...HOME] : HOME, 2); }
  // ---- the fridges along the back
  const fx = x1 - 0.36; box(M.dark, 0.7, 0.16, 7.2, fx, 0.08, -11.6); box(M.dark, 0.7, 0.24, 7.2, fx, 2.24, -11.6); box(M.white, 0.04, 2.0, 7.2, x1 - 0.03, 1.14, -11.6);
  for (let i = 0; i <= 6; i++) box(M.dark, 0.7, 2.0, 0.05, fx, 1.14, -15.2 + i * 1.2);
  for (let i = 0; i < 6; i++) { const z = -14.6 + i * 1.2; box(M.cold, 0.03, 1.9, 0.03, fx - 0.3, 1.14, z - 0.55); box(M.cold, 0.03, 1.9, 0.03, fx - 0.3, 1.14, z + 0.55); box(M.glass, 0.02, 1.96, 1.12, fx - 0.35, 1.14, z); box(M.alu, 0.03, 0.6, 0.025, fx - 0.375, 1.2, z + (i % 2 ? -0.48 : 0.48)); for (const y of [0.2, 0.6, 1.0, 1.4, 1.78]) { box(M.alu, 0.5, 0.015, 1.12, fx - 0.03, y, z); rowOf(fx - 0.2, y + 0.01, z, 1.08, -Math.PI / 2, i > 3 ? MILK : DRINK, 2); } }
  // ---- bread by the door: flat loaves in their bags
  box(M.wood, 0.9, 0.05, 1.3, 32.45, 0.42, -11.3); box(M.wood, 0.9, 0.05, 1.3, 32.45, 0.86, -11.3); for (const [a, b] of [[-0.42, -0.62], [0.42, -0.62], [-0.42, 0.62], [0.42, 0.62]]) box(M.wood, 0.05, 1.3, 0.05, 32.45 + a, 0.65, -11.3 + b);
  const breadAt = (x, y, z) => { for (let k = 0; k < 5; k++) cyl(k % 2 ? M.bread : M.breadD, 0.125, 0.125, 0.012, x + rr(-0.006, 0.006), y + 0.012 + k * 0.0135, z + rr(-0.006, 0.006), 18); rbox(M.film, 0.29, 0.085, 0.29, 0.03, x, y + 0.042, z); };
  for (const y of [0.445, 0.885]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { if (y > 0.8 && i === 0 && j === 1) continue; breadAt(32.18 + i * 0.29, y + (j % 2) * 0.0, -11.75 + j * 0.31); if (rand() < 0.5) breadAt(32.18 + i * 0.29, y + 0.085, -11.75 + j * 0.31); }
  // ---- the counter: wood front, a till, scales, the notebook, sweets in front of it; his shelf behind
  const kx = 33.75, kz = -6.35; box(M.walnut, 2.7, 0.92, 0.6, kx, 0.48, kz); rbox(M.white, 2.86, 0.05, 0.72, 0.015, kx, 0.965, kz); box(M.walnut, 0.6, 0.92, 2.2, 35.4, 0.48, -5.05); rbox(M.white, 0.72, 0.05, 2.4, 0.015, 35.4, 0.965, -4.95);
  rbox(M.dark, 0.36, 0.13, 0.36, 0.02, 34.45, 1.06, kz + 0.05); { const g = new RoundedBoxGeometry(0.34, 0.22, 0.03, 2, 0.01); g.rotateX(0.35); add(M.dark, g.translate(34.45, 1.26, kz + 0.12)); }
  rbox(M.steel, 0.3, 0.05, 0.26, 0.01, 35.4, 1.02, -5.4); rbox(M.dark, 0.26, 0.09, 0.05, 0.01, 35.4, 1.09, -5.24);
  { const g = new THREE.BoxGeometry(0.22, 0.03, 0.3); g.rotateY(0.25); add(M.green, g.translate(33.0, 1.005, kz + 0.02)); const p = new THREE.BoxGeometry(0.2, 0.012, 0.28); p.rotateY(0.25); add(M.paper, p.translate(33.0, 1.027, kz + 0.02)); cyl(M.plastic, 0.005, 0.005, 0.15, 33.04, 1.04, kz + 0.02, 6, Math.PI / 2, 0.4); }
  for (const [y, k] of [[0.3, 0], [0.55, 1], [0.8, 2]]) { box(M.rack, 1.5, 0.02, 0.18, kx - 0.2, y, kz - 0.4); rowOf(kx - 0.2, y + 0.01, kz - 0.42, 1.44, Math.PI, k ? [['flat', [48, 49, 50, 51]]] : [['box', [48, 49, 52]]], 1); }
  box(M.walnut, 3.4, 2.2, 0.04, 33.6, 1.2, z1 - 0.03); for (const y of [0.6, 1.05, 1.5, 1.95]) { box(M.walnut, 3.4, 0.03, 0.26, 33.6, y, z1 - 0.15); rowOf(33.6, y + 0.015, z1 - 0.12, 3.3, Math.PI, y > 1.4 ? [['box', [13, 22, 23]]] : [['box', [22, 23, 21, 0]], ['jar', [47, 13]]], 1); }
  // ---- cheese and olives under glass
  box(M.white, 0.75, 0.85, 1.7, 38.9, 0.45, -5.0); box(M.steel, 0.7, 0.03, 1.64, 38.9, 0.9, -5.0); const oc = [0x3d4a1a, 0x1c1a16, 0x7a8a34, 0xf4f1e2, 0xf7f4ea, 0xc2401c]; for (let i = 0; i < 6; i++) { const z = -5.65 + (i % 3) * 0.55, x = 38.72 + Math.floor(i / 3) * 0.36; cyl(M.steel, 0.15, 0.13, 0.09, x, 0.94, z, 18); cyl(std({ color: oc[i], roughness: 0.35 }), 0.14, 0.14, 0.02, x, 0.985, z, 18); }
  { const g = new THREE.CylinderGeometry(0.72, 0.72, 1.68, 20, 1, true, Math.PI * 1.0, Math.PI / 2); g.rotateX(Math.PI / 2); void g; box(M.glass, 0.02, 0.42, 1.68, 38.55, 1.13, -5.0); box(M.glass, 0.72, 0.02, 1.68, 38.9, 1.34, -5.0); }
  // ---- balls in a net and beach buckets hung by the door, a fan, a clock, and what every shop has written up
  const bc = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00]; for (let i = 0; i < 9; i++) { const g = new THREE.SphereGeometry(0.115, 14, 10); g.translate(32.05 + (i % 2) * 0.17, 2.85 - Math.floor(i / 2) * 0.2 - (i % 2) * 0.09, -6.75 + ((i * 7) % 3) * 0.08); add(std({ color: bc[i % 5], roughness: 0.35 }), g); } cyl(M.dark, 0.004, 0.004, 0.5, 32.13, 3.05, -6.7, 5);
  sign('الدَّين ممنوع\nوالعتب مرفوع\nوالرزق على الله', '', 1.25, 0.85, 36.35, 2.35, z1 - 0.02, Math.PI); sign('نأسف… الفكّة خلصت', 'خذ علكة بدالها', 0.9, 0.42, 34.0, 1.62 + 1.0, z1 - 0.06, Math.PI, '#fff7c4', '#1a3fa0'); sign('خبز سخن', 'كل يوم الساعة ٧', 0.75, 0.42, 32.45, 1.72, -11.93, 0, '#7a3b12', '#ffe2a8'); sign('ممنوع فتح الثلاجة\nوالتفكير قدّامها', '', 1.1, 0.5, x1 - 0.72 - 0.02, 2.62, -11.0, -Math.PI / 2, '#ffffff', '#0a6ab0');
  // where you do things
  Object.assign(w.spots, {
    mk_bread: { id: 'mk_bread', x: 33.25, z: -11.7, face: -Math.PI / 2, room: 'shop', label: 'رف الخبز' }, mk_fridge: { id: 'mk_fridge', x: 38.25, z: -9.85, face: Math.PI / 2, room: 'shop', label: 'الثلاجة' }, mk_chips: { id: 'mk_chips', x: 35.4, z: -9.85, face: Math.PI, room: 'shop', label: 'الشيبس' },
    mk_counter: { id: 'mk_counter', x: 33.45, z: -7.35, face: 0, room: 'shop', label: 'الكاونتر' }, mk_gate: { id: 'mk_gate', x: 21.3, z: 6.0, face: Math.PI / 2, room: 'yard', label: 'بوابة الدار' }, mk_tea: { id: 'mk_tea', x: 33.6, z: -14.55, face: 0, room: 'shop', label: 'الشاي' },
  });
  // what you cannot walk through, out here
  const S = w.streetColliders = [], solid = (a, b, c, d, hh = 3) => S.push({ x0: Math.min(a, c), z0: Math.min(b, d), x1: Math.max(a, c), z1: Math.max(b, d), h: hh });
  solid(gx - 0.08, z0 - 0.3, gx + 0.08, d0); solid(gx - 0.08, d1, gx + 0.08, z1 + 0.3); solid(31.3, -17, 46, z0 + 0.02); solid(31.3, z1, 46, -2.9); solid(x1 - 0.72, z0, 46, z1);
  solid(33.5, -13.8, 37.4, -12.9, 1.6); solid(33.9, -11.2, 37.4, -10.3, 1.6); solid(x0, z0, 38.5, z0 + 0.42, 2); solid(31.98, -11.97, 32.92, -10.63, 1.2); solid(32.35, -6.85, 35.2, -6.0, 1); solid(35.08, -6.2, 35.8, z1, 1); solid(38.5, -5.9, x1, z1, 1.3);
  // the pavement and the lane
  solid(30.15, -15.1, 31.1, -11.9, 0.8); solid(30.55, -10.6, 31.35, -10.2, 1); solid(30.42, -6.2, 31.35, -4.8, 1.6); solid(30.5, -7.55, 31.2, -6.45, 0.9); solid(30.35, -4.6, 31.3, -2.5, 0.8);
  solid(26.65, -0.85, 28.5, 3.25, 1.4); solid(26.6, 12.4, 28.5, 16.8, 1.4); solid(26.6, 19.2, 28.5, 23.6, 1.4);
  for (const z of [1.0, 17.2, 25.6]) solid(28.8, z - 0.2, 29.2, z + 0.2, 3); for (const z of [-6, 12, 30]) solid(28.85, z - 0.1, 29.05, z + 0.1, 3); solid(29.1, -11.3, 29.3, -11.1, 3); solid(22.4, -11.3, 22.6, -11.1, 3);
  solid(30.95, -2.95, 31.15, 30, 2); solid(31.0, 13.2, 33, 28, 3); solid(21.92, -13.2, 22.16, 4.7, 2); solid(21.92, 7.3, 22.16, 30, 2);
  for (const [m, gs] of B) { const same = gs.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }), mesh = new THREE.Mesh(mergeGeometries(same, false), m); mesh.receiveShadow = true; mesh.castShadow = !m.transparent && m !== M.goods; mesh.renderOrder = m.transparent ? 2 : 0; G.add(mesh); gs.forEach((g) => g.dispose()); }
  w.scene.add(G); w.market = { group: G, doors, M, open: 0 };
}

// ---------- going out ----------
export class Market {
  constructor(game) {
    this.g = game; this.w = game.world; this.on = []; this.said = {}; this.paid = false; this.t = 0; this.inside = false;
  }
  reset() { for (const m of this.on) this.g.scene.remove(m); this.on = []; this.said = {}; this.paid = false; this.inside = false; this.openT = 0; this.chips = false; this.outT = 0; const M = this.w.market; if (M) M.open = 0; this.nag = 0; }
  // the errand you are on (a job with `out`): the gate opens for it, and stays open till you are back
  get errand() { return this.g.tasks.find((t) => t.out && !t.done && !this.g.locked(t)); }
  get outside() { const p = this.g.player; return !!p && p.level === 'ground' && p.x > 21.9; }
  get allowed() { return !!this.errand || this.outside; }
  inShop(p = this.g.player) { return p.x > SHOP.glass && p.x < SHOP.x1 && p.z > SHOP.z0 && p.z < SHOP.z1; }
  get keeper() { const c = this.g.city; return c && c.abed; }
  say(cat, o) { const k = this.keeper; return k ? this.g.say(k, cat, { loud: true, ...o }) : 0; }
  // things put on the counter stay there till he has added them up
  placed(item, mesh) { mesh.position.set(33.15 + this.on.length * 0.42, 0.995, -6.42); mesh.rotation.set(0, 0.3, 0); this.g.scene.add(mesh); this.on.push(mesh); sfx.pick(); }
  pay() { this.paid = true; for (const m of this.on) this.g.scene.remove(m); this.on = []; if (sfx.till) sfx.till(); const d = this.say('abed.price'); this.g.later(d + 0.4, () => this.say(Math.random() < 0.5 ? 'abed.debt' : 'abed.dad')); }

  update(dt) {
    const g = this.g, p = g.player, w = this.w, M = w.market; if (!p || !M) return;
    this.t += dt;
    // the gate, for you
    const gate = w.gate, near = Math.hypot(p.x - 22, p.z - 6) < (this.mine ? 2.3 : 1.7) && p.level === 'ground', want = near && this.allowed;
    if (want && !this.mine && gate.target === 0) { this.mine = true; gate.target = 1; sfx.gate({ x: 22, y: 1, z: 6 }); } else if (!want && this.mine) { this.openT += dt; if (this.openT > 0.9) { this.mine = false; this.openT = 0; if (gate.target === 1) { gate.target = 0; sfx.gate({ x: 22, y: 1, z: 6 }, true); } } } else this.openT = 0;
    if (near && !this.allowed && p.x > 21.0 && g.now > (this.nag || 0) && !g.interaction) { this.nag = g.now + 25; g.toast('البوابة مسكّرة: ممنوع تطلع بدون مشوار 🚫', ''); }
    // the shop's own door slides for whoever is in front of it
    const at = (a) => a && Math.abs(a.x - SHOP.glass) < 1.7 && a.z > SHOP.door[0] - 0.5 && a.z < SHOP.door[1] + 0.5, wantD = at(p) || (g.city && g.city.peds.some((q) => q.state === 'walk' && at(q.c.pos)));
    if (wantD && !M.want && sfx.slide && this.outside) sfx.slide({ x: 31.5, y: 1, z: -8.5 }); M.want = wantD; M.open += ((wantD ? 1 : 0) - M.open) * Math.min(1, dt * 5); for (const d of M.doors) d.g.position.z = d.z + d.s * M.open * (d.L - 0.08);
    const seen = !!g.showOut; M.group.visible = seen; if (this.keeper) this.keeper.char.visible = seen;
    if (!this.outside) { if (this.wasOut) { this.wasOut = false; this.back(); } return; } this.wasOut = true;
    // gone too long: he comes to the gate and lets the whole street know
    this.outT = (this.outT || 0) + dt; if (this.outT > 95 && !this.said.late && !g.dad.away && !g.flags.guests) { this.said.late = true; g.dad.say('dad.shop.late', { loud: true, far: true }); g.addAnger(6, 'late'); g.toast('أبوك بينادي عليك من جوّا!', 'bad'); }
    const inn = this.inShop(), k = this.keeper;
    if (inn && !this.inside) { this.inside = true; if (sfx.shopBell) sfx.shopBell({ x: 31.6, y: 2.2, z: -8.5 }); if (!this.said.hi) { this.said.hi = true; g.later(0.7, () => { const d = this.say('abed.hi.' + g.playerKey); const t = this.errand; if (t && t.id === 'shop' && !this.paid) g.later(d + 0.5, () => { if (this.inShop()) this.say('abed.find'); }); }); } this.idleT = 0; } else if (!inn && this.inside) { this.inside = false; if (this.paid && !this.said.bye) { this.said.bye = true; this.say('abed.bye'); } }
    if (inn && k && !k.talking && !this.paid) { this.idleT = (this.idleT || 0) + dt; if (this.idleT > 22) { this.idleT = -30; this.say('abed.wait'); } }
  }
  // home again: he counts
  back() {
    const g = this.g; if (!this.paid || this.said.home) return; this.said.home = true;
    g.later(3.5, () => { if (g.over || g.flags.guests || g.dad.away) return; if (this.chips) { g.dad.say('dad.shop.chips', { loud: true, far: true }); g.addAnger(7, 'chips'); g.toast('أبوك عدّ الباقي… ناقص ربع دينار 👀', 'bad'); } else { g.dad.say('dad.shop.change', { loud: true, far: true }); g.addAnger(-5, 'change'); g.toast('رجّعت الباقي كامل: أبوك راضي 👌', 'good'); } });
  }
}
