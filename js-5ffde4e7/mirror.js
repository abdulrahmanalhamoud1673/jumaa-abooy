// Real mirrors. A mirror is a window onto the same room seen from behind the glass: the eye is carried to the other side of it
// and looks through its frame, so nothing behind the wall gets in and every pixel of the picture is used. Only the one mirror
// you are standing at is alive; the rest keep a plain sheen. On a phone the picture is taken small and every third frame,
// straight on the canvas before the real frame is drawn over it, so no surface needs a second program.
import * as THREE from 'three';

const E = new THREE.Vector3(), Q = new THREE.Vector3(), R = new THREE.Vector3(), N = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), C = new THREE.Vector3(), B = new THREE.Matrix4(), F = new THREE.Frustum(), PV = new THREE.Matrix4(), S = new THREE.Sphere();
export class Mirrors {
  constructor(app) {
    this.app = app; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.on = null; this.n = 0;
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: null }, h: { value: 1 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      // old glass: a hair darker than the room, a breath of green, dimmer towards the bevel
      fragmentShader: 'varying vec2 v; uniform sampler2D t; void main() { vec3 c = texture2D( t, vec2( 1.0 - v.x, v.y ) ).rgb; vec2 e = min( v, 1.0 - v ); float b = smoothstep( 0.0, 0.035, min( e.x, e.y ) ); gl_FragColor = vec4( c * vec3( 0.93, 0.96, 0.945 ) * mix( 1.12, 1.0, b ), 1.0 ); }' });
  }
  // the mirror worth drawing: near, facing us, in view, and in the same room
  pick(cam) {
    let best = null, bs = 0; cam.updateMatrixWorld(); E.setFromMatrixPosition(cam.matrixWorld); F.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const max = this.app.look.low ? 4.2 : 7;
    for (const m of this.app.world.mirrors) {
      const r = m.userData.room; if (E.x < r.x0 - 0.3 || E.x > r.x1 + 0.3 || E.z < r.z0 - 0.3 || E.z > r.z1 + 0.3 || E.y > 3) continue;
      m.updateWorldMatrix(true, false); C.setFromMatrixPosition(m.matrixWorld); N.setFromMatrixColumn(m.matrixWorld, 2).normalize(); Q.subVectors(E, C); const d = Q.dot(N), L = Q.length(); if (d < 0.06 || L > max) continue;
      S.set(C, Math.hypot(m.userData.w, m.userData.h) / 2); if (!F.intersectsSphere(S)) continue;
      const s = (d / L) * m.userData.w * m.userData.h / (L * L) * (m === this.on ? 1.3 : 1); if (s > bs) { bs = s; best = m; }
    }
    return best;
  }
  aim(m, cam) {
    const w = m.userData.w / 2, h = m.userData.h / 2, c = this.cam; E.setFromMatrixPosition(cam.matrixWorld); C.setFromMatrixPosition(m.matrixWorld);
    X.setFromMatrixColumn(m.matrixWorld, 0).normalize(); Y.setFromMatrixColumn(m.matrixWorld, 1).normalize(); N.setFromMatrixColumn(m.matrixWorld, 2).normalize();
    Q.subVectors(E, C); const d = Q.dot(N), ex = -Q.dot(X), ey = Q.dot(Y); R.copy(E).addScaledVector(N, -2 * d);          // (the eye behind the glass; its right hand is the mirror's left)
    B.makeBasis(X.negate(), Y, N.negate()); c.matrix.copy(B).setPosition(R); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrix).invert(); c.position.copy(R); c.quaternion.setFromRotationMatrix(B);
    const near = d + 0.012, k = near / d; c.near = near; c.far = this.app.look.low ? 18 : 60;
    c.projectionMatrix.makePerspective((-w - ex) * k, (w - ex) * k, (h - ey) * k, (-h - ey) * k, c.near, c.far, c.coordinateSystem, c.reversedDepth); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  frame(cam) {
    const list = this.app.world.mirrors; if (!list.length) return;
    const m = this.pick(cam), r = this.app.renderer, low = this.app.look.low;
    if (m !== this.on) { if (this.on) this.on.material = this.on.userData.plain; this.on = m; this.n = 0; }
    if (!m) return;
    if (low && this.n++ % 3) return;
    const pl = this.app.game && this.app.game.player, eyes = pl && pl.eyes && pl.eyes.on ? pl.eyes : null; if (eyes) eyes.heads(true);
    m.visible = false; this.aim(m, cam); const sc = this.app.scene, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; const wu = sc.matrixWorldAutoUpdate;
    const cu = this.cam.matrixWorldAutoUpdate; this.cam.matrixWorldAutoUpdate = false;
    const ar = m.userData.w / m.userData.h;
    if (low) {
      const pr = r.getPixelRatio(), size = r.getDrawingBufferSize(X), H = Math.min(size.y, ar > 0.6 ? 420 : 560), W = Math.min(size.x, Math.round(H * ar));
      if (!this.ft || this.ft.image.width !== W || this.ft.image.height !== H) { if (this.ft) this.ft.dispose(); this.ft = new THREE.FramebufferTexture(W, H); this.ft.minFilter = this.ft.magFilter = THREE.LinearFilter; }
      r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, W / pr, H / pr); r.setViewport(0, 0, W / pr, H / pr); r.render(sc, this.cam); r.copyFramebufferToTexture(this.ft); r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr); this.mat.uniforms.t.value = this.ft;
    } else {
      const H = 900, W = Math.round(H * ar); if (!this.rt || this.rt.width !== W) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); }
      r.setRenderTarget(this.rt); r.clear(); r.render(sc, this.cam); r.setRenderTarget(null); this.mat.uniforms.t.value = this.rt.texture;
    }
    if (eyes) eyes.heads(!!pl.showHead);
    this.cam.matrixWorldAutoUpdate = cu; sc.matrixWorldAutoUpdate = wu; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; m.visible = true; m.material = this.mat;
  }
}
