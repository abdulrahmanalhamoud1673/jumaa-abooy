// The boys of the street and their ball. They pass it about between two stones that are the goal, shout for you when you come
// out, and stand aside with the ball under an arm when something drives down the lane. Walk into the ball and it goes where you
// were going: put it between the stones and it counts.
import * as THREE from 'three';
import { sfx } from './audio.js';
import { A } from './assets.js';

const R = 0.115, GOAL = { z: 21.6, x0: 23.5, x1: 25.7 }, HOME = [[24.2, 12.6], [25.3, 17.0]], ASIDE = [[29.9, 10.4], [29.9, 11.4]];
const rnd = (a, b) => a + Math.random() * (b - a), V = new THREE.Vector3();

function ballMesh() {
  const g = new THREE.IcosahedronGeometry(R, 3), p = g.attributes.position, c = new Float32Array(p.count * 3), q = (1 + Math.sqrt(5)) / 2, C = [];
  for (const [a, b] of [[1, q], [-1, q], [1, -q], [-1, -q]]) C.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (let i = 0; i < p.count; i += 3) { V.set(0, 0, 0); for (let k = 0; k < 3; k++) V.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); V.normalize(); const d = Math.max(...C.map((v) => (v[0] * V.x + v[1] * V.y + v[2] * V.z) / Math.hypot(...v))), k = d > 0.945 ? 0.02 : 0.86; for (let j = 0; j < 9; j++) c[i * 3 + j] = k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, V.x, V.y, V.z); }
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })); m.castShadow = true; return m;
}

export class Football {
  constructor(game) {
    this.g = game; this.w = game.world; this.kids = []; this.goals = 0; this.t = 0;
    const c = game.city; if (!c || !c.person) return;
    this.ball = ballMesh(); this.p = new THREE.Vector3(24.6, R, 14.5); this.v = new THREE.Vector3(); game.scene.add(this.ball);
    const stone = new THREE.MeshStandardMaterial({ color: 0xb5aa96, roughness: 1 }); this.stones = [GOAL.x0, GOAL.x1].map((x) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 1), stone); m.scale.set(1, 0.75, 1.1); m.position.set(x, 0.02, GOAL.z); m.castShadow = true; game.scene.add(m); return m; });
    [['kid', 0x1b5fc2, 0xf2f2f0], ['kid', 0xc62828, 0x23262b]].forEach(([m, top, bot], i) => { const ch = c.person(m, top, bot); if (!ch) return; const k = { char: ch, key: 'boy', talkUntil: 0, i, home: HOME[i], st: 'play', cd: 0, get x() { return ch.pos.x; }, get z() { return ch.pos.z; }, get talking() { return game.now < this.talkUntil; } }; ch.place(HOME[i][0], HOME[i][1], i ? Math.PI : 0); this.kids.push(k); });
  }
  reset() { this.goals = 0; this.said = {}; if (this.p) { this.p.set(24.6, R, 14.5); this.v.set(0, 0, 0); } this.on = !this.w.dark && !(this.g.seg && this.g.seg.guests); }
  bodies() { return this.show ? this.kids.map((k) => k.char.pos) : []; }
  say(k, cat, o) { return this.g.say(k, cat, { loud: true, ...o }); }
  kick(dx, dz, sp, up = 0) { const l = Math.hypot(dx, dz) || 1; this.v.set(dx / l * sp, up, dz / l * sp); if (this.near < 26 && sfx.kick) sfx.kick({ x: this.p.x, y: 0.2, z: this.p.z }, Math.min(1, sp / 8)); }
  // anything of ours in the lane: the visitor, the captain, the trucks
  traffic() { const g = this.g; for (const m of [g.street, g.delivery, g.vendors]) { if (!m) continue; const s = m.car ? m.car.z : m.z; if (s != null && ((['arriving', 'ride', 'coming'].includes(m.state) && s > -20) || ['leaving', 'leave', 'mount'].includes(m.state)) && s < 40) return true; } return false; }

  update(dt) {
    const g = this.g, pl = g.player; if (!this.ball) return;
    const show = this.show = !!g.showOut && this.on; this.ball.visible = show; for (const s of this.stones) s.visible = show; for (const k of this.kids) k.char.visible = show; if (!show) return;
    this.t += dt; const p = this.p, v = this.v, out = pl && pl.level === 'ground' && pl.x > 21.9; this.near = pl ? Math.hypot(pl.x - p.x, pl.z - p.z) : 99;
    const clear = this.traffic();
    // ---- the ball
    if (this.held) { const k = this.held; k.char.gripPos(V, 0.06, 0.1, 0.02); p.copy(V); v.set(0, 0, 0); } else {
      v.y -= 9.8 * dt; p.addScaledVector(v, dt); const fl = (p.x > 22.87 && p.x < 28.58 ? -0.07 : 0) + R;
      if (p.y < fl) { p.y = fl; if (v.y < -1.2 && this.near < 16 && sfx.kick) sfx.kick({ x: p.x, y: 0.1, z: p.z }, Math.min(0.5, -v.y / 9)); v.y = v.y < -0.6 ? -v.y * 0.55 : 0; const f = Math.exp(-dt * 0.75); v.x *= f; v.z *= f; }
      const hit = (x0, z0, x1, z1) => { const nx = Math.max(x0, Math.min(p.x, x1)), nz = Math.max(z0, Math.min(p.z, z1)), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= R || d < 1e-6) return; const ux = dx / d, uz = dz / d, vn = v.x * ux + v.z * uz; p.x = nx + ux * R; p.z = nz + uz * R; if (vn < 0) { v.x -= 1.55 * vn * ux; v.z -= 1.55 * vn * uz; if (vn < -2 && this.near < 20 && sfx.kick) sfx.kick({ x: p.x, y: 0.2, z: p.z }, 0.35); } };
      if (p.y < 1.6) { for (const c of this.w.streetColliders || []) if (p.y < c.h) hit(c.x0, c.z0, c.x1, c.z1); hit(21.9, 0, 22.16, 12); }
      if (p.z > 26.5 && v.z > 0) v.z *= -0.4; if (p.z < 8.6 && !out && v.z < 0) v.z *= -0.4; if (p.z < -11) { p.z = -11; v.z = Math.abs(v.z) * 0.4; } p.x = Math.max(22.3, Math.min(30.9, p.x));
      // you
      if (out && this.near < 0.42 && p.y < 0.7) { const sp = Math.hypot(pl.vx || 0, pl.vz || 0); if (sp > 0.4 && this.t > (this.touchT || 0)) { this.touchT = this.t + 0.22; let dx = p.x - pl.x, dz = p.z - pl.z; const l = Math.hypot(dx, dz) || 1, run = pl.running;
        { const gx = (GOAL.x0 + GOAL.x1) / 2 - p.x, gz = GOAL.z + 0.6 - p.z, gl = Math.hypot(gx, gz) || 1, c = (dx * gx + dz * gz) / l / gl; if (gz > 0 && gl < 14 && c > 0.55) { const k = 0.75; dx = dx * (1 - k) + gx / gl * l * k; dz = dz * (1 - k) + gz / gl * l * k; } }      // (meant for the goal: helped on its way)
        this.kick(dx / l * 0.5 + pl.vx / sp, dz / l * 0.5 + pl.vz / sp, sp * (run ? 2.1 : 1.45) + 0.8, run ? 1.7 : 0.4); this.last = 'you'; } }
      this.ball.rotateOnWorldAxis(V.set(v.z, 0, -v.x).normalize(), Math.hypot(v.x, v.z) * dt / R);
      // between the stones
      if (this.pz != null && this.pz < GOAL.z && p.z >= GOAL.z && p.x > GOAL.x0 && p.x < GOAL.x1 && p.y < 1.5 && this.t > (this.goalT || 0)) this.goal();
      this.pz = p.z;
    }
    // rolled off somewhere and nobody after it: thrown back into the middle
    this.lost = !this.held && (p.z < 7 || p.z > 25 || p.x > 28.7) ? (this.lost || 0) + dt : 0; if (this.lost > (this.near < 3 ? 9 : 4)) { this.lost = 0; p.set(24.6, 0.9, 14.5); v.set(0, 0, 0.6); this.last = 'them'; }
    this.ball.position.copy(p);
    // ---- the boys
    const chaser = this.kids.length ? this.kids.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a)) : null;
    for (const k of this.kids) {
      const c = k.char; k.cd -= dt; let tx, tz, run = true;
      if (clear) { [tx, tz] = ASIDE[k.i]; if (k === chaser && !this.held && Math.hypot(k.x - p.x, k.z - p.z) < 0.9) { this.held = k; } else if (k === chaser && !this.held) { tx = p.x; tz = p.z; } if (this.held === k) c.reachTo('R', V.set(c.pos.x + Math.cos(c.heading) * -0.2 + Math.sin(c.heading) * 0.12, 0.72, c.pos.z + Math.sin(c.heading) * 0.2 + Math.cos(c.heading) * 0.12), 0.4); } else {
        if (this.held === k) { this.held = null; c.reachTo('R', null); this.kick(24.6 - k.x, 14.5 - k.z, 3.5, 1.5); }
        if (k.cheer > 0) { k.cheer -= dt; c.play('m_cheer_01', { fade: 0.2 }); c.update(dt); continue; }
        if (k === chaser && p.z > 8 && p.z < 26.4) {
          tx = p.x; tz = p.z; const d = Math.hypot(tx - k.x, tz - k.z);
          if (d < 0.5 && k.cd <= 0) {
            k.cd = rnd(0.7, 1.3); const mate = this.kids[1 - k.i], toYou = out && pl.z > 7 && this.near < 11 && Math.random() < 0.45, shoot = !toYou && k.z > 14 && Math.random() < 0.4;
            const [ax, az, s, u] = toYou ? [pl.x, pl.z, 4.4, 0.6] : shoot ? [rnd(GOAL.x0 - 0.6, GOAL.x1 + 0.6), GOAL.z + 1, 6.5, 1.6] : [mate ? mate.x + rnd(-0.8, 0.8) : 24.5, mate ? mate.z : 13, 4.6, 0.7]; this.kick(ax - p.x, az - p.z, s, u); this.last = 'them'; c.leanTarget = -0.12; g.later(0.25, () => { c.leanTarget = 0; });
            if (toYou && !k.talking && this.t > (this.talkT || 0)) { this.talkT = this.t + 9; this.say(k, 'boy.pass'); }
          }
        } else { [tx, tz] = k.home; tx += Math.sin(this.t * 0.4 + k.i * 2) * 0.9; tz += Math.cos(this.t * 0.33 + k.i) * 1.1; run = false; }
      }
      const dx = tx - k.x, dz = tz - k.z, d = Math.hypot(dx, dz), sp = d < 0.38 ? 0 : run && d > 1.2 ? 2.7 : 1.3;
      if (sp) { c.pos.x += dx / d * sp * dt; c.pos.z += dz / d * sp * dt; c.heading = Math.atan2(dx, dz); const n = sp > 2 ? 'm_run_neutral_01' : 'm_walk_neutral_01', info = A.clips.get(n, c.pelvis); c.play(n, { speed: Math.max(0.6, sp / ((info.speed || 1.3) * c.scale)), fade: 0.18 }); } else { c.play('m_idle_neutral_01', { fade: 0.25 }); c.heading = Math.atan2(p.x - k.x, p.z - k.z); }
      for (const o of this.kids) if (o !== k) { const ex = k.x - o.x, ez = k.z - o.z, e = Math.hypot(ex, ez); if (e < 0.55 && e > 1e-3) { c.pos.x += ex / e * 0.6 * dt * 3; c.pos.z += ez / e * 0.6 * dt * 3; } }
      c.pos.y += ((c.pos.x > 22.87 && c.pos.x < 28.58 ? -0.07 : 0) - c.pos.y) * Math.min(1, dt * 10); c.look = out && this.near < 6 && Math.sin(this.t + k.i * 3) > 0.3 ? pl.char.headPos(k.lk || (k.lk = new THREE.Vector3())) : null; c.update(dt);
    }
    if (out && !this.said.hi && Math.hypot(pl.x - 24.6, pl.z - 13) < 10 && !clear && this.kids[0]) { this.said.hi = true; this.say(this.kids[0], 'boy.hi'); this.kids[0].char.overlay('m_wave_01', { mask: 'upper', once: true }); g.later(2.5, () => this.kids[0].char.overlay(null)); }
  }
  goal() {
    const g = this.g; this.goalT = this.t + 3; for (const k of this.kids) k.cheer = 1.9;
    if (this.last === 'you') { this.goals++; if (this.kids[0]) this.say(this.kids[0], 'boy.goal'); sfx.done(); g.toast(`⚽ جوووول! ${this.goals}`, 'good'); if (this.goals === 3) g.addAnger(-3, 'fun'); }
    g.later(2.1, () => { if (!this.held) { this.p.set(24.6, 0.4, 15); this.v.set(0, 0, 0); } });
  }
}
