// What the windows look out on. While you are indoors the far half of the town is not drawn; its picture is taken once an
// hour instead, four ways round from the middle of the house, and stands outside as four great painted cloths: the main
// road, the mosque, the flats and the hills. One cloth a frame, so nobody notices it being done. On a phone the picture is
// taken on the canvas before the real frame is drawn over it, with the light folded into eight bits and unfolded again in
// the cloth's own program: no surface of the town needs a second program for it.
import * as THREE from 'three';

const LAYER = 3, R = 62, FACES = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]], P = new THREE.Vector3(), Z = new THREE.Vector2();
export class Vista {
  constructor(app) {
    this.app = app; this.at = new THREE.Vector3(8, 2.1, 3); this.cam = new THREE.PerspectiveCamera(90, 1, 0.5, 700); this.cam.layers.set(LAYER); this.next = -1;
    this.group = new THREE.Group(); this.group.name = 'vista'; this.group.visible = false; app.scene.add(this.group);
    const w = app.world; w.cityFarGroup.traverse((o) => o.layers.enable(LAYER)); w.sky.mesh.layers.enable(LAYER);
    this.quads = FACES.map(([x, z, ry]) => {
      const m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, uK: { value: 1 }, uF: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float uK, uF;
          void main() { vec4 q = texture2D( t, v ); vec3 c = q.rgb; if ( uF > 0.5 ) { c = mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, c ) ); c = min( c, 0.975 ); c = c / ( 1.0 - c ); }
            gl_FragColor = vec4( c * uK, 1.0 );
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), m); q.position.set(this.at.x + x * R, this.at.y, this.at.z + z * R); q.rotation.y = ry; q.renderOrder = 4; q.visible = false; this.group.add(q); return q;
    });
  }
  // a new hour (or new signs over the shops): take them all again
  again() { this.next = 0; }
  frame() {
    const a = this.app, w = a.world, out = !!w.cityFarGroup.visible; this.group.visible = !out && this.quads[0].visible;
    if (w.signsNew) { w.signsNew = false; this.next = 0; }
    if (this.tod !== w.tod || this.low !== a.look.low) { this.tod = w.tod; this.low = a.look.low; this.next = 0; this.n = 0; for (const q of this.quads) q.visible = false; }
    if (out) return;
    if (++this.n === 90) this.next = 0;                                   // (once more a moment later, when every picture on the walls has come in)
    if (this.next < 0 || this.n < 3 || !w.sun.shadow.map) return;          // (not before the hour's own shade has been drawn: a surface without its shadow map is not drawn at all)
    this.shoot(this.next); this.next = this.next + 1 < 4 ? this.next + 1 : -1; this.group.visible = this.quads[0].visible;
  }
  shoot(i) {
    const a = this.app, r = a.renderer, w = a.world, sc = a.scene, c = this.cam, [fx, fz] = FACES[i], q = this.quads[i], u = q.material.uniforms, sky = w.sky.mesh, far = w.cityFarGroup, low = this.low;
    c.position.copy(this.at); c.lookAt(this.at.x + fx, this.at.y, this.at.z + fz); c.updateMatrixWorld(); P.copy(sky.position); sky.position.copy(this.at); sc.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); });      // (the very same lamps, or every surface wants another program)
    far.visible = true; this.group.visible = false;
    const au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, ex = r.toneMappingExposure; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    if (low) {
      const pr = r.getPixelRatio(), size = r.getDrawingBufferSize(Z), W = size.x, H = size.y, n = Math.min(512, W, H), k = { day: 1, morning: 1.2, evening: 1.3, night: 14 }[w.tod];
      if (!q.ft || q.ft.image.width !== n) { if (q.ft) q.ft.dispose(); q.ft = new THREE.FramebufferTexture(n, n); q.ft.minFilter = q.ft.magFilter = THREE.LinearFilter; }
      r.setRenderTarget(null); r.toneMappingExposure = k + 16 * 4; r.setScissorTest(true); r.setScissor(0, 0, n / pr, n / pr); r.setViewport(0, 0, n / pr, n / pr); r.render(sc, c); r.copyFramebufferToTexture(q.ft); r.setScissorTest(false); r.setViewport(0, 0, W / pr, H / pr);
      u.t.value = q.ft; u.uF.value = 1; u.uK.value = 1 / k;
    } else {
      if (!q.rt) q.rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, samples: 4 });
      r.setRenderTarget(q.rt); r.clear(); r.render(sc, c); r.setRenderTarget(null); u.t.value = q.rt.texture; u.uF.value = 0; u.uK.value = 1;
    }
    q.visible = true; far.visible = false; sky.position.copy(P); r.toneMappingExposure = ex; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
  }
}
