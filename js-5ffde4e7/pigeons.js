// Somebody on the next street keeps pigeons, as somebody always does: the flock goes round over the roofs from morning to
// sunset. Nobody steers it. Each bird keeps near the others, off their wing tips, and heads where they head; the only plan
// is a point that wanders round above the loft. A few more sit on our own roof, until you come too close.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, U } from './light.js';
import { sfx } from './audio.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const LOFT = { x: -7, z: -9, y: 15 };
// where they sit on our roof: along the parapet and on the tanks
const PERCH = [[1.2, -0.1, 0.4], [2.0, -0.1, -0.3], [2.35, -0.1, 0.2], [-0.1, 6.2, 1.7], [-0.1, 6.9, 1.3]], TOP = 3.705;

// one bird, nose to +z: body, neck, head, tail, and two wings of two feathersets each (span is in the attribute, for the shader)
function bird() {
  const parts = [], put = (g, col, span = 0, tip = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3), w = new Float32Array(n); const C = new THREE.Color(col); for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i); C.toArray(c, i * 3); if (tip && Math.abs(x) > 0.2) { c[i * 3] *= tip; c[i * 3 + 1] *= tip; c[i * 3 + 2] *= tip; } w[i] = span ? x : 0; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('span', new THREE.BufferAttribute(w, 1)); parts.push(g); };
  put(new THREE.SphereGeometry(0.055, 8, 6).scale(0.95, 0.95, 2.1), 0xffffff); put(new THREE.SphereGeometry(0.036, 7, 5).scale(1, 1.15, 1.3).translate(0, 0.022, 0.105), 0xb9c2c6); put(new THREE.SphereGeometry(0.024, 7, 5).translate(0, 0.045, 0.15), 0xe6e9ec); put(new THREE.ConeGeometry(0.007, 0.026, 5).rotateX(1.571).translate(0, 0.042, 0.182), 0xd8a27a);
  { const s = new THREE.Shape(); s.moveTo(-0.018, -0.08); s.lineTo(-0.062, -0.2); s.lineTo(0.062, -0.2); s.lineTo(0.018, -0.08); put(new THREE.ShapeGeometry(s).rotateX(1.571).rotateY(0).scale(1, 1, -1).rotateZ(3.1416), 0xdfe3e6); }
  for (const s of [-1, 1]) {
    const P = [[0.02, 0.07], [0.15, 0.095], [0.33, -0.02], [0.27, -0.055], [0.14, -0.06], [0.02, -0.075]], pos = [], tri = (a, b, c) => { for (const p of s > 0 ? [a, b, c] : [a, c, b]) pos.push(p[0] * s, 0.018, p[1]); };
    tri(P[0], P[5], P[1]); tri(P[5], P[4], P[1]); tri(P[1], P[4], P[3]); tri(P[1], P[3], P[2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put(g, 0xf4f5f6, 1, 0.45);
  }
  return mergeGeometries(parts);
}

export class Pigeons {
  constructor(app) {
    this.app = app; const low = app.world.low, n = this.n = low ? 30 : 46, m = this.m = PERCH.length, N = n + m, g = bird();
    this.f = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('flap', this.f);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      patch(sh); sh.vertexShader = 'attribute float span; attribute vec3 flap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { // flap: phase, how hard, and 1 = folded
          float a = abs( span ), s = sign( span ), up = sin( flap.x ), lag = sin( flap.x - 0.9 );
          if ( a > 0.0 ) { float h = ( up * 0.85 + 0.12 ) * flap.y + 0.10 * ( 1.0 - flap.y ), i = min( a, 0.15 ), o = max( a - 0.15, 0.0 ), k = h + lag * 0.7 * flap.y;
            vec3 w = vec3( s * ( i * cos( h ) + o * cos( k ) ), position.y + i * sin( h ) + o * sin( k ), position.z - o * 0.25 );
            transformed = mix( w, vec3( s * ( 0.045 + a * 0.03 ), 0.03 - a * 0.05, position.z * 0.5 - a * 0.42 ), flap.z ); } }`);
    };
    mat.customProgramCacheKey = () => 'pigeon';
    this.mesh = new THREE.InstancedMesh(g, mat, N); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.name = 'pigeons'; app.scene.add(this.mesh);
    const col = new THREE.Color(), tints = [0xffffff, 0xf4f4f2, 0xc9ced4, 0x8f979f, 0xb58a6a, 0x5d646c, 0xffffff, 0xe9e2d6]; for (let i = 0; i < N; i++) this.mesh.setColorAt(i, col.setHex(tints[Math.floor(rnd(tints.length))]));
    this.P = []; for (let i = 0; i < n; i++) { const a = rnd(6.28); this.P.push({ x: LOFT.x + Math.cos(a) * rnd(8, 16), y: LOFT.y + rnd(-2, 3), z: LOFT.z + Math.sin(a) * rnd(8, 16), vx: -Math.sin(a) * 9, vy: 0, vz: Math.cos(a) * 9, ph: rnd(6), k: 0.6, roll: 0, sp: rnd(0.92, 1.1) }); }
    PERCH.forEach(([x, z, yaw], i) => this.P.push({ sit: { x, z, y: TOP, yaw, bob: rnd(3) }, x, y: TOP, z, vx: 0, vy: 0, vz: 0, ph: rnd(6), k: 0, roll: 0, sp: rnd(0.95, 1.1), home: i }));
    this.t = rnd(100); this.dir = 1; this.turn = 22; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.gone = 0;
  }
  // the ones on our roof: off they go, over your head
  startle(from) { let any = false; for (const b of this.P) if (b.sit && !b.up) { const dx = b.x - from.x, dz = b.z - from.z, d = Math.hypot(dx, dz) || 1; b.up = true; b.vx = dx / d * 3 + rnd(-1, 1); b.vz = dz / d * 3 + rnd(-1, 1); b.vy = rnd(3.4, 4.6); b.late = rnd(0.35); any = true; } if (any && sfx.flap) { sfx.flap(); setTimeout(() => sfx.flap(), 130); setTimeout(() => sfx.flap(), 290); } this.gone = 0; }
  update(dt, cam, show) {
    const w = this.app.world, night = w.tod === 'night', P = this.P; this.mesh.visible = show && !night; if (!this.mesh.visible) { this.gone += dt; if (this.gone > 40 || night) for (const b of P) if (b.sit && b.up) { b.up = false; b.x = b.sit.x; b.y = b.sit.y; b.z = b.sit.z; b.vx = b.vy = b.vz = 0; } return; }
    dt = Math.min(dt, 0.05); if (!dt) dt = 1e-4; this.t += dt; const g = this.app.game, p = g && g.player;
    if (p && this.app.mode === 'play' && p.level === 'roof') { this.gone = 0; const run = p.running ? 5.5 : p.sneaking ? 1.5 : 3; for (const b of P) if (b.sit && !b.up && Math.hypot(p.x - b.x, p.z - b.z) < run) { this.startle(p); break; } } else this.gone += dt;
    this.turn -= dt; if (this.turn < 0) { this.turn = rnd(16, 34); this.dir = -this.dir; }        // all at once they swing round the other way
    const a = (this.a = (this.a || 0) + dt * 0.42 * this.dir), R = 15 + Math.sin(this.t * 0.21) * 6, tx = LOFT.x + Math.cos(a) * R, tz = LOFT.z + Math.sin(a) * R * 1.25, ty = LOFT.y + Math.sin(this.t * 0.17) * 4;
    P.forEach((b, i) => {
      if (b.sit && !b.up) {      // sitting: a look round, a step, the head nodding
        const s = b.sit; s.bob -= dt; if (s.bob < 0) { s.bob = rnd(0.6, 3); s.to = s.yaw + rnd(-1.1, 1.1); } b.yaw = (b.yaw == null ? s.yaw : b.yaw) + (((s.to == null ? s.yaw : s.to) - (b.yaw == null ? s.yaw : b.yaw)) * Math.min(1, dt * 6)); this.put(i, b.x, b.y, b.z, -0.28 + Math.sin(this.t * 2.1 + i * 2) * 0.04, b.yaw, 0, b.ph, 0, 1); return;
      }
      if (b.late > 0) { b.late -= dt; this.put(i, b.x, b.y, b.z, -0.28, b.yaw || 0, 0, b.ph, 0, 1); return; }
      let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, n = 0;
      for (const o of P) { if (o === b || (o.sit && !o.up)) continue; const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 42) continue; n++; cx += dx; cy += dy; cz += dz; ax += o.vx; ay += o.vy; az += o.vz; if (d2 < 2.2) { const k = 1 / (d2 + 0.06); sx -= dx * k; sy -= dy * k; sz -= dz * k; } }
      let fx = (tx - b.x) * 0.55, fy = (ty - b.y) * 0.75, fz = (tz - b.z) * 0.55; const fl = Math.hypot(fx, fy, fz), mx = 9; if (fl > mx) { fx *= mx / fl; fy *= mx / fl; fz *= mx / fl; }
      if (n) { fx += cx / n * 1.1 + (ax / n - b.vx) * 1.5 + sx * 5; fy += cy / n * 1.1 + (ay / n - b.vy) * 1.5 + sy * 5; fz += cz / n * 1.1 + (az / n - b.vz) * 1.5 + sz * 5; }
      const hv = Math.hypot(b.vx, b.vz) || 1, side = (fz * b.vx - fx * b.vz) / hv;       // how hard it is pulled to one side: it banks into the turn
      b.vx += fx * dt; b.vy += fy * dt; b.vz += fz * dt; b.vy -= b.vy * dt * 0.6; const v = Math.hypot(b.vx, b.vy, b.vz) || 1, want = 10.5 * b.sp, k = 1 + (want / v - 1) * Math.min(1, dt * 1.6); b.vx *= k; b.vy *= k; b.vz *= k;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.y = Math.max(8.5, b.y) * (b.up && b.y < 8.5 ? 0 : 1) + (b.up && b.y < 8.5 ? b.y : 0);
      b.roll += (Math.max(-1.1, Math.min(1.1, -side * 0.1)) - b.roll) * Math.min(1, dt * 4); const work = Math.max(b.vy > 0.4 ? 1 : 0.0, b.y < 8 ? 1 : 0, (Math.sin(this.t * 0.7 + i * 0.9) > -0.25 ? 0.75 : 0.06)); b.k += (work - b.k) * Math.min(1, dt * 5); b.ph += dt * (17 + 9 * b.k);
      this.put(i, b.x, b.y, b.z, -Math.atan2(b.vy, hv) * 0.8, Math.atan2(b.vx, b.vz), b.roll, b.ph, b.k, 0);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.f.needsUpdate = true;
  }
  put(i, x, y, z, pitch, yaw, roll, ph, k, fold) { this.E.set(pitch, yaw, roll); this.Q.setFromEuler(this.E); this.V.set(x, y, z); this.S.setScalar(fold ? 1.0 : 1.35); this.M.compose(this.V, this.Q, this.S); this.mesh.setMatrixAt(i, this.M); this.f.setXYZ(i, ph, k, fold); }
}
void U;
