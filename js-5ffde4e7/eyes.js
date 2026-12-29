// Your own eyes. The house is seen from inside the kid's head: his real body below you, his hands on whatever he is doing,
// the light changing as you look about. The head itself is only left out of your own picture (mirrors and shadows keep it).
import * as THREE from 'three';
import { input } from './input.js';
import { H } from './world.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), L = new THREE.Vector3(), Q = new THREE.Quaternion(), QR = new THREE.Quaternion(), F = new THREE.Vector3(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
export const KEY = 'jumaa.view';

export class Eyes {
  constructor(p) {
    this.p = p; this.c = p.char;
    let v = null; try { v = localStorage.getItem(KEY); } catch { /* private mode */ }
    this.on = v === 'in' || new URLSearchParams(location.search).has('eyes');      /* (not finished yet: off unless asked for with ?eyes) */
    this.lo = new THREE.Vector3(0, p.char.height * 0.93, 0.07);    // where the eyes are, in the body's own space (smoothed)
    this.pos = new THREE.Vector3(); this.phase = 0; this.sway = 0; this.fov = 62; this.roll = 0; this.kick = 0; this.kickP = 0; this.y = 0; this.look = null;
    this.mats = []; this.c.model.traverse((o) => { if (o.isMesh && !o.userData.feet) for (const m of [].concat(o.material)) if (!/_body$/.test(m.name) && !this.mats.includes(m)) this.mats.push(m); });
  }
  // the head in the picture or not (it always throws its shadow, and it is there in a mirror)
  heads(show) { for (const m of this.mats) if (m.colorWrite !== show) { m.colorWrite = show; m.depthWrite = show; } }
  set(on) { this.on = on; try { localStorage.setItem(KEY, on ? 'in' : 'out'); } catch { /* fine */ } if (!on) { this.heads(true); this.p.pitch = 0.25; this.c.twist = 0; } else { this.p.pitch = 0.05; } this.fresh = true; }
  get heading() { return this.p.yaw + Math.PI; }
  dir(out = D) { const y = this.p.yaw, q = this.p.pitch, cp = Math.cos(q); return out.set(-Math.sin(y) * cp, -Math.sin(q), -Math.cos(y) * cp); }
  // the middle of the two eyes, from the bones
  bones(out) { const b = this.c.bones; if (b.LEye && b.REye) return b.LEye.getWorldPosition(out).add(b.REye.getWorldPosition(B)).multiplyScalar(0.5); return this.c.headPos(out); }
  // the view is jolted (a slammed door, a slipper in the face)
  jolt(roll = 0.05, pitch = 0.03) { this.kick += roll; this.kickP += pitch; }

  // the vertical field for this screen: about the same width of view on every phone
  static field(aspect) { return aspect < 1 ? 74 : clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.09 / aspect)), 50, 66); }

  camera(cam, dt) {
    const p = this.p, c = this.c, w = p.game.world;
    if (this.fresh) { this.fresh = false; this.first = true; }
    // ---- where the eyes are
    this.bones(A).sub(c.pos); Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -c.root.rotation.y); A.applyQuaternion(Q);
    const still = c.down || c.lying || p.state === 'climb' || p.state === 'help';
    const kh = this.first ? 1 : ease(dt, still ? 16 : 9), kv = this.first ? 1 : ease(dt, still ? 16 : p.moving ? 5 : 8);
    this.lo.x += (A.x - this.lo.x) * kh; this.lo.z += (A.z - this.lo.z) * kh; this.lo.y += (A.y - this.lo.y) * kv;
    const free = p.state === 'free' && !c.down, lie = !!c.lying;
    const yaw = p.yaw, h = free ? yaw + Math.PI : c.root.rotation.y;
    let q = p.pitch;
    // ---- a hiding place has its own spot to look from
    const hide = p.hidden && p.hide && p.hide.eye;
    if (hide) this.pos.set(...hide); else {
      L.copy(this.lo);
      if (free) { L.x *= 0.35; L.z = Math.max(0.05, L.z); }
      Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, h); L.applyQuaternion(Q); this.pos.copy(c.pos).add(L);
      if (!lie && !c.down) {
        // looking down the head tips forward over the feet
        const s = Math.sin(clamp(q, -0.6, 1.35)), f = 0.05 + Math.max(0, s) * 0.12; this.pos.x -= Math.sin(yaw) * f; this.pos.z -= Math.cos(yaw) * f; this.pos.y -= Math.max(0, s) * 0.035;
      }
    }
    // ---- the walk in the view: down on each footfall, a little from side to side
    const sp = p.moving && free ? p.speed : 0; this.amp = (this.amp || 0) + ((sp ? clamp(sp / 4.2, 0.25, 1) : 0) - (this.amp || 0)) * ease(dt, 7);
    const st = p.stride || 0, bob = -Math.abs(Math.cos(st * Math.PI)) * 0.03 * this.amp + 0.015 * this.amp, side = Math.sin(st * Math.PI) * 0.012 * this.amp;
    if (free) { this.pos.y += bob; this.pos.x += Math.cos(yaw) * side; this.pos.z -= Math.sin(yaw) * side; }
    if (!hide && !lie && c.pos.y < 0.3 && p.x < 16.1 && this.pos.y > H - 0.12) this.pos.y = H - 0.12;
    // (never through the wall or the furniture in front of your nose)
    if (!hide && free) { const d = w.ray(c.pos.x, c.pos.z, -Math.sin(yaw), -Math.cos(yaw), 0.5, this.pos.y - 0.1, c.pos.y > 2.5), want = Math.hypot(this.pos.x - c.pos.x, this.pos.z - c.pos.z), room = Math.max(0.02, d - 0.09); if (want > room) { const k = room / want; this.pos.x = c.pos.x + (this.pos.x - c.pos.x) * k; this.pos.z = c.pos.z + (this.pos.z - c.pos.z) * k; } }
    // ---- what they look at
    const f = p.camOverride ? p.camOverride.look : p.focus ? p.focus.pos : null, ov = !!p.camOverride;
    if (f && (ov || p.lookIdle > 0.35)) {
      A.copy(f).sub(this.pos); const wy = Math.atan2(-A.x, -A.z), wq = -Math.atan2(A.y, Math.hypot(A.x, A.z)), k = ease(dt, ov ? 6 : 4.2);
      if (!this.held) { this.held = true; this.backQ = Math.min(0.16, q); }
      p.yaw += wrap(wy - p.yaw) * k; p.pitch += (clamp(wq, -1.1, 1.15) - p.pitch) * k; q = p.pitch;
    } else if (!f && this.held) { this.held = false; this.ret = 0.9; }
    if (this.ret > 0) { this.ret -= dt; if (p.lookIdle < 0.1) this.ret = 0; else p.pitch += (this.backQ - p.pitch) * ease(dt, 5); }
    // ---- the frame
    this.kick *= Math.exp(-dt * 6); this.kickP *= Math.exp(-dt * 7);
    const rollTo = free ? -clamp(p.side || 0, -1, 1) * 0.012 * this.amp + Math.sin(st * Math.PI) * 0.004 * this.amp : 0;
    this.roll += (rollTo - this.roll) * ease(dt, 6);
    cam.position.copy(this.pos);
    Q.setFromEuler(EU.set(-(p.pitch + this.kickP), p.yaw, 0, 'YXZ'));
    let r = this.roll + this.kick;
    if (c.down) { const t = c.fallT, k = t < 0.3 ? (t / 0.3) ** 2 : t < 1.3 ? 1 : Math.max(0, 1 - (t - 1.3) / 0.45); r += 0.95 * k; }
    if (r) Q.multiply(QR.setFromAxisAngle(F, r));
    cam.quaternion.copy(Q);
    // the field of view: wider at a run, narrower over fine work
    const want = Eyes.field(cam.aspect) + (p.running && free ? 7 : p.sneaking && free ? -2 : 0) - (p.focus && !ov ? 5 : 0) - (ov ? 6 : 0) + (p.zoom || 0);
    this.fov += (want - this.fov) * (this.first ? 1 : ease(dt, 5));
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.first = false;
    if (!p.hidden && !p.invisible && !c.visible) c.visible = true;
    void input;
  }
}
const EU = new THREE.Euler();
