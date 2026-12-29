// The air in the house, and what light does on its way through it:
//   where the sun reaches indoors, as a small 3D picture of the house (made once for each time of day)
//   a beam from every window the sun looks in at (a phone's; a computer works its own out, js/draw.js)
//   dust, seen only where the sun catches it
//   the glow round a lamp, and round a bright window seen from a dim room (a phone's; a computer blooms for real)
//   where the floor is wet, how it dries, and the footprints that lead away from it
import * as THREE from 'three';
import { U } from './light.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const VOL = { nx: 128, ny: 24, nz: 96, X: 16.2, Y: 2.9, Z: 12.1 };                     // (texture x, y, z = the house's x, z, height)
const WET = { x0: 0, z0: 0, w: 22, d: 12, nx: 440, nz: 240 };
const IN = (p) => p.x > -0.1 && p.x < 16.15 && p.z > -0.1 && p.z < 12.1 && p.y < 3;

// light laid over a picture that is already finished: brighter, never past white, and nothing at all where there is none
const LAY = 'float layM = 1.0 - exp( -dot( gl_FragColor.rgb, vec3( 30.0 ) ) );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb *= layM;';
function overlay(low, o) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: low ? THREE.OneMinusDstColorFactor : THREE.OneFactor, blendDst: THREE.OneFactor, ...o });
}

const BEAM_V = 'varying vec3 vP;\nvoid main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const BEAM_F = /* glsl */`
precision highp sampler3D;
varying vec3 vP; uniform vec3 uS, uC, uB0, uB1; uniform vec4 uW; uniform vec2 uN; uniform sampler3D tVol; uniform sampler2D tNoise; uniform float uT;
#define CLIP( o, d, lo, hi ) { float i_ = 1.0 / ( abs( d ) < 1e-5 ? 1e-5 : d ), p_ = ( ( lo ) - ( o ) ) * i_, q_ = ( ( hi ) - ( o ) ) * i_; a = max( a, min( p_, q_ ) ); b = min( b, max( p_, q_ ) ); }
void main() {
  vec3 ro = cameraPosition, rd = normalize( vP - ro );
  bool X = uN.y > 0.5; float sn = X ? uS.z : uS.x;
  // t: how far down the beam a point is; w: the spot in the window its light came by
  float t0 = ( uN.x - ( X ? ro.z : ro.x ) ) / sn, t1 = -( X ? rd.z : rd.x ) / sn; vec3 w0 = ro + uS * t0, w1 = rd + uS * t1;
  float u0 = X ? w0.x : w0.z, u1 = X ? w1.x : w1.z, a = 0.0, b = 60.0;
  CLIP( u0, u1, uW.x, uW.y ) CLIP( w0.y, w1.y, uW.z, uW.w ) CLIP( t0, t1, 0.0, 40.0 )
  CLIP( ro.x, rd.x, uB0.x, uB1.x ) CLIP( ro.y, rd.y, uB0.y, uB1.y ) CLIP( ro.z, rd.z, uB0.z, uB1.z )
  if ( b <= a ) discard;
  float ds = ( b - a ) / 9.0, j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), s = 0.0;
  for ( int i = 0; i < 9; i ++ ) {
    float q = a + ( float( i ) + j ) * ds, t = t0 + t1 * q, soft = 0.04 + 0.05 * t; vec3 p = ro + rd * q; float u = u0 + u1 * q, v = w0.y + w1.y * q;
    vec2 e = smoothstep( vec2( 0.0 ), vec2( soft ), vec2( min( u - uW.x, uW.y - u ), min( v - uW.z, uW.w - v ) ) );
    s += texture( tVol, vec3( p.x / ${VOL.X.toFixed(2)}, p.z / ${VOL.Z.toFixed(2)}, p.y / ${VOL.Y.toFixed(2)} ) ).r * e.x * e.y * exp( -0.16 * t ) * smoothstep( 0.0, 0.25, q );
  }
  vec3 m = ro + rd * ( a + b ) * 0.5; float n = texture2D( tNoise, m.xz * 0.17 + vec2( uT * 0.008, m.y * 0.21 - uT * 0.011 ) ).b * 0.6 + texture2D( tNoise, m.zy * 0.43 - vec2( uT * 0.013, uT * 0.006 ) ).b * 0.4;
  float c = dot( rd, uS ), hg = 0.34 + 0.62 * pow( 1.25 - 1.0 * c, -1.5 ) * 0.42;
  gl_FragColor = vec4( uC * s * ds * hg * ( 0.45 + 1.1 * n ), 1.0 );
  ${LAY}
}`;

// a window's rectangle pushed away down the sun, cut off at the walls and the floor of its room
function prism(W, s, B0, B1) {
  const P = (u, v, t) => (W.alongX ? V3(u - s.x * t, v - s.y * t, W.at - s.z * t) : V3(W.at - s.x * t, v - s.y * t, u - s.z * t)), T = W.y1 / s.y + 0.2;
  const c = []; for (const t of [0, T]) c.push(P(W.a, W.y0, t), P(W.b, W.y0, t), P(W.b, W.y1, t), P(W.a, W.y1, t));
  let F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((f) => f.map((i) => c[i]));
  for (const [n, d] of [[V3(-1, 0, 0), -B0.x], [V3(1, 0, 0), B1.x], [V3(0, -1, 0), -B0.y], [V3(0, 1, 0), B1.y], [V3(0, 0, -1), -B0.z], [V3(0, 0, 1), B1.z]]) {
    const out = [], cap = [];
    for (const f of F) { const g = []; f.forEach((A, i) => { const B = f[(i + 1) % f.length], da = n.dot(A) - d, db = n.dot(B) - d; if (da <= 0) g.push(A); if (da * db < 0) { const q = A.clone().lerp(B, da / (da - db)); g.push(q); cap.push(q); } }); if (g.length > 2) out.push(g); }
    if (cap.length > 2) { const m = cap.reduce((a, p) => a.add(p), V3()).divideScalar(cap.length), e = cap[0].clone().sub(m).normalize(), h = n.clone().cross(e); cap.sort((p, q) => Math.atan2(p.clone().sub(m).dot(h), p.clone().sub(m).dot(e)) - Math.atan2(q.clone().sub(m).dot(h), q.clone().sub(m).dot(e))); out.push(cap); }
    F = out;
  }
  if (F.length < 4) return null;
  const mid = V3(); let k = 0; for (const f of F) for (const p of f) { mid.add(p); k++; } mid.divideScalar(k);
  const pos = []; for (const f of F) { const n = f[1].clone().sub(f[0]).cross(f[2].clone().sub(f[0])), flip = n.dot(f[0].clone().sub(mid)) < 0; for (let i = 1; i < f.length - 1; i++) for (const p of flip ? [f[0], f[i + 1], f[i]] : [f[0], f[i], f[i + 1]]) pos.push(p.x, p.y, p.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeBoundingSphere(); return g;
}

const beamMat = (low, u) => overlay(low, { uniforms: u, vertexShader: BEAM_V, fragmentShader: BEAM_F });
const E = 0.75, VEIL_V = 'varying vec2 vQ; varying float vF; void main() { vQ = position.xy; vec4 w = modelMatrix * vec4( position, 1.0 ); vec3 e = normalize( cameraPosition - w.xyz ); vF = abs( dot( e, normalize( mat3( modelMatrix ) * vec3( 0.0, 0.0, 1.0 ) ) ) ); gl_Position = projectionMatrix * viewMatrix * w; }',
  VEIL_F = `varying vec2 vQ; varying float vF; uniform vec3 uC, uT; uniform vec2 uH; uniform float uK; void main() { vec2 q = max( abs( vQ ) - uH + 0.1, 0.0 ); float d = length( q ), e = smoothstep( 0.0, 0.3, min( uH.x + ${E.toFixed(2)} - abs( vQ.x ), uH.y + ${E.toFixed(2)} - abs( vQ.y ) ) );
            gl_FragColor = vec4( uC * mix( vec3( 1.0 ), uT, max( smoothstep( -0.52, -0.3, abs( vQ.x ) - uH.x ), smoothstep( -0.05, 0.2, abs( vQ.y ) - uH.y ) ) ) * uK * vF * e * ( 0.55 * exp( -d * 9.0 ) + 0.28 * exp( -d * 3.2 ) ), 1.0 ); ${LAY} }`;
const veilMat = (low, u) => overlay(low, { uniforms: u, vertexShader: VEIL_V, fragmentShader: VEIL_F });

export class Air {
  constructor(app) {
    this.app = app; this.w = app.world; this.t = 0; this.beams = []; this.veils = []; this.tod = null; this.low = app.look.low;
    new THREE.TextureLoader().load(new URL('../assets/tex/noise.jpg', import.meta.url).href, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; U.giNoise.value = t; });
    this.vol = new THREE.WebGL3DRenderTarget(VOL.nx, VOL.nz, VOL.ny, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.share = { uS: { value: V3(0, 1, 0) }, uT: { value: 0 }, tVol: { value: this.vol.texture }, tNoise: U.giNoise };
    this.group = new THREE.Group(); this.group.name = 'air'; app.scene.add(this.group);
    this.makeDust(); this.makeGlow(); this.makeWet();
  }
  setLow(v) { this.low = v; this.tod = null; this.group.remove(this.dust, this.glow); this.makeDust(); this.makeGlow(); }

  // ---------- where the sun is, indoors ----------
  // map: the depth picture the sun took of the house; m: the house to that picture
  volume(map, m, compare) {
    const r = this.app.renderer;
    if (!this.slice || this.slice.cmp !== compare) {
      const mat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { tSun: { value: null }, uM: { value: new THREE.Matrix4() }, uY: { value: 0 } }, defines: compare ? { CMP: 1 } : {},
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: `varying vec2 vUv; uniform mat4 uM; uniform float uY;
          #ifdef CMP
          uniform highp sampler2DShadow tSun; float seen( vec3 c ) { return texture( tSun, vec3( c.xy, c.z - 0.0009 ) ); }
          #else
          uniform highp sampler2D tSun; float seen( vec3 c ) { return step( c.z - 0.0009, texture( tSun, c.xy ).r ); }
          #endif
          void main() { float s = 0.0; for ( int i = 0; i < 4; i ++ ) for ( int j = 0; j < 4; j ++ ) for ( int k = 0; k < 2; k ++ ) {
            vec3 o = ( vec3( float( i ), float( k ) * 2.0 + 0.5, float( j ) ) + 0.5 ) / 4.0 - 0.5;
            vec4 c = uM * vec4( ( vUv.x + o.x / ${VOL.nx}.0 ) * ${VOL.X.toFixed(2)}, uY + o.y * ${(VOL.Y / VOL.ny).toFixed(4)}, ( vUv.y + o.z / ${VOL.nz}.0 ) * ${VOL.Z.toFixed(2)}, 1.0 ); s += seen( c.xyz ); }
            gl_FragColor = vec4( s / 32.0, 0.0, 0.0, 1.0 ); }`,
      });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q);
      this.slice = { cmp: compare, mat, sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
    }
    const S = this.slice, u = S.mat.uniforms, tm = r.toneMapping, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; u.tSun.value = map; u.uM.value.copy(m); r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    for (let k = 0; k < VOL.ny; k++) { u.uY.value = (k + 0.5) / VOL.ny * VOL.Y; r.setRenderTarget(this.vol, k); r.render(S.sc, S.cam); }
    r.setRenderTarget(null); r.toneMapping = tm; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
  }

  // (one of each, never thrown away: the hour changes, all the beams are made anew, and their paint is still there)
  chips() {
    const v = (x) => ({ value: x }), b = () => beamMat(this.low, { ...this.share, uC: v(V3()), uB0: v(V3()), uB1: v(V3()), uW: v(new THREE.Vector4()), uN: v(new THREE.Vector2()) }), back = b(); back.side = THREE.BackSide;      // (seen from inside the beam)
    return [veilMat(this.low, { uC: v(V3()), uT: v(V3()), uH: v(new THREE.Vector2()), uK: v(1) }), b(), back];
  }
  // ---------- the beams, and the bright windows ----------
  setTime(tod) {
    this.tod = tod; const w = this.w, s = this.share.uS.value.copy(w.sky.u.sun.value), T = w.sky.T, low = this.low;
    for (const b of [...this.beams, ...this.veils]) { this.group.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); }
    this.beams = []; this.veils = []; if (!low) return;
    const K = { day: 0.015, morning: 0.032, evening: 0.044, night: 0.30 }[tod], sun = V3(T.sunC.r, T.sunC.g, T.sunC.b).multiplyScalar(T.sunI * K);
    for (const p of w.windows) {
      const W = p.userData.w; if (!W) continue;
      const TINT = { living: [0.62, 0.13, 0.08], salon: [0.62, 0.14, 0.08], boys: [0.5, 0.74, 1], sis: [1, 0.6, 0.74], parents: [1, 0.86, 0.66] };
      const n = W.alongX ? V3(0, 0, W.inn) : V3(W.inn, 0, 0), at = p.position.clone().addScaledVector(n, 0.5), id = w.roomAt(at.x, at.z), R = w.rooms[id]; if (!R) continue;
      const B0 = V3(R.x0 + 0.08, 0.02, R.z0 + 0.08), B1 = V3(R.x1 - 0.08, 2.88, R.z1 - 0.08);
      if (n.dot(s) < -0.12) {
        const g = prism(W, s, B0, B1);
        if (g) {
          const u = { ...this.share, uC: { value: sun.clone() }, uB0: { value: B0 }, uB1: { value: B1 }, uW: { value: new THREE.Vector4(W.a, W.b, W.y0, W.y1) }, uN: { value: new THREE.Vector2(W.at, W.alongX ? 1 : 0) } };
          const m = new THREE.Mesh(g, beamMat(low, u)); m.renderOrder = 6; m.name = 'beam'; this.group.add(m); this.beams.push({ mesh: m, W, s: s.clone(), id, B0, B1, sun: sun.clone().multiplyScalar(id === 'kitchen' ? 0.28 : 1), k: 1 });
        }
      }
      // the light that spills round the edge of a bright window
      const len = W.b - W.a, hh = W.y1 - W.y0, sky = V3(T.hor.r, T.hor.g, T.hor.b).lerp(V3(0.62, 0.6, 0.56), 0.6), lit = Math.max(0, -n.dot(s));
      sky.multiplyScalar(tod === 'night' ? 0 : 0.24).addScaledVector(V3(T.sunC.r, T.sunC.g, T.sunC.b), tod === 'night' ? 0 : T.sunI * 0.013 * lit);
      if (tod !== 'night') {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len + E * 2, hh + E * 2), veilMat(low, { uC: { value: sky.multiplyScalar(id === 'kitchen' ? 0.6 : 1) }, uT: { value: V3(...(TINT[id] || [1, 1, 1])) }, uH: { value: new THREE.Vector2(len / 2, hh / 2) }, uK: { value: 1 } }));
        m.position.set(W.alongX ? (W.a + W.b) / 2 : W.at + W.inn * 0.27, (W.y0 + W.y1) / 2, W.alongX ? W.at + W.inn * 0.27 : (W.a + W.b) / 2); if (W.alongX) m.rotation.y = W.inn > 0 ? 0 : Math.PI; else m.rotation.y = W.inn > 0 ? Math.PI / 2 : -Math.PI / 2;
        m.renderOrder = 7; m.name = 'veil'; m.material.side = THREE.FrontSide; this.group.add(m); this.veils.push({ mesh: m, id, W });
      }
    }
  }

  // ---------- dust ----------
  makeDust() {
    const n = this.low ? 260 : 620, p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); a[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1));
    this.dustU = { ...this.share, uC: { value: V3() }, uPx: { value: 600 }, uAt: { value: V3() } };
    const m = overlay(this.low, { uniforms: this.dustU, vertexShader: /* glsl */`
      precision highp sampler3D; attribute float aR; uniform vec3 uS, uC, uAt; uniform float uT, uPx; uniform sampler3D tVol; varying vec3 vC; varying float vB;
      void main() {
        const vec3 B = vec3( 5.4, 2.7, 5.4 ); vec3 q = position * B + vec3( sin( uT * 0.13 + aR * 40.0 ) * 0.22 + uT * 0.018, sin( uT * 0.09 + aR * 71.0 ) * 0.16 - uT * 0.012, cos( uT * 0.11 + aR * 23.0 ) * 0.22 );
        q = mod( q - uAt + B * 0.5, B ) - B * 0.5 + uAt; vec3 u = vec3( q.x / ${VOL.X.toFixed(2)}, q.z / ${VOL.Z.toFixed(2)}, q.y / ${VOL.Y.toFixed(2)} ), h = abs( q - uAt ) / B;
        float v = all( greaterThan( u, vec3( 0.005 ) ) ) && all( lessThan( u, vec3( 0.995 ) ) ) ? textureLod( tVol, u, 0.0 ).r : 0.0; v *= smoothstep( 0.5, 0.36, max( h.x, h.z ) );
        vec4 mv = viewMatrix * vec4( q, 1.0 ); float d = -mv.z; vec3 rd = normalize( q - cameraPosition ); float hg = 0.5 + 0.55 * pow( 1.25 - dot( rd, uS ), -1.5 );
        vB = smoothstep( 1.1, 0.35, d );      // near the eye it goes out of focus: a big faint disc
        float s = uPx * ( 0.0026 + 0.0034 * aR ) * ( 1.0 + 2.6 * vB ) / max( d, 0.12 ); vC = uC * v * hg * ( 0.55 + 0.45 * sin( uT * ( 0.8 + aR * 1.7 ) + aR * 90.0 ) ) * min( 1.0, s * s * 0.45 ) / ( 1.0 + 7.0 * vB );
        gl_PointSize = clamp( s, 1.3, 26.0 ); gl_Position = v < 0.02 || d < 0.1 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * mv;
      }`, fragmentShader: `varying vec3 vC; varying float vB; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vC * ( mix( exp( -d * d * 3.5 ), 0.8 + 0.3 * smoothstep( 0.5, 0.9, d ), vB ) * smoothstep( 1.0, 0.8, d ) ), 1.0 ); ${LAY} }` });
    this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false; this.dust.renderOrder = 8; this.dust.name = 'dust'; this.group.add(this.dust);
  }

  // ---------- glows ----------
  // each: { p, c, r (metres), k(tod) -> how strong }
  makeGlow() {
    const N = 72, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.gp = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.gc = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aP', this.gp); g.setAttribute('aC', this.gc); g.instanceCount = 0;
    const m = overlay(this.low, { vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec3 aC; varying vec2 vQ; varying vec3 vC;
      void main() { vec4 c = viewMatrix * vec4( aP.xyz, 1.0 ); float d = length( c.xyz ), pull = min( aP.w * 0.95, d * 0.5 ); vQ = position.xy; vC = aC * smoothstep( aP.w * 0.5, aP.w * 1.9, d );
        c.xyz *= ( d - pull ) / d; c.xy += position.xy * aP.w * ( d - pull ) / d * ( 1.0 + d * 0.012 ); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main() { float d = length( vQ ); if ( d > 1.0 ) discard; float e = 1.0 - d; gl_FragColor = vec4( vC * e * e * e * ( 0.13 + 0.30 * exp( -d * 5.0 ) + 1.2 * exp( -d * 16.0 ) ), 1.0 ); ${LAY} }` });
    this.glow = new THREE.Mesh(g, m); this.glow.frustumCulled = false; this.glow.renderOrder = 9; this.glow.name = 'glow'; this.group.add(this.glow); this.glow.visible = this.low;
  }
  glows(cam) {
    const w = this.w, P = this.gp.array, C = this.gc.array, N = this.gp.count; let n = 0, tod = w.tod; const c0 = cam.position, in0 = IN(c0);
    const put = (x, y, z, r, col, k) => { if (k <= 0.002 || n >= N) return; P[n * 4] = x; P[n * 4 + 1] = y; P[n * 4 + 2] = z; P[n * 4 + 3] = r; C[n * 3] = col.r * k; C[n * 3 + 1] = col.g * k; C[n * 3 + 2] = col.b * k; n++; };
    const dim = tod === 'night' ? 1 : tod === 'evening' ? 0.8 : 0.45; if (!this.gcol) this.gcol = { lamp: new THREE.Color(1, 0.72, 0.4), tv: new THREE.Color(0.45, 0.6, 1), memo: new Map() };
    const gl = this.app.exposed ? 1 / this.app.exposed : 1;       // (a glow is something the eye does: it does not grow with the exposure)
    if (in0) for (const d of Object.values(w.devices)) { if (d.type === 'light' && d.on) put(d.lamp.position.x, d.room === 'salon' ? 2.42 : 2.78, d.lamp.position.z, d.room === 'salon' ? 1.25 : 0.95, this.gcol.lamp, 1.15 * dim * gl); else if (d.type === 'tv' && d.on) put(5.35, 1.2, 8.2, 1.35, this.gcol.tv, 0.42 * dim * gl); }
    for (const q of w.glows || []) { const k = q.k[tod] || 0; if (!k) continue; const dx = q.p[0] - c0.x, dz = q.p[2] - c0.z, d2 = dx * dx + dz * dz; if (d2 > 3600 || (in0 && d2 > 900)) continue; let col = this.gcol.memo.get(q.c); if (!col) this.gcol.memo.set(q.c, col = new THREE.Color(q.c)); put(q.p[0], q.p[1], q.p[2], q.r, col, k * gl); }
    this.glow.geometry.instanceCount = n; this.gp.needsUpdate = this.gc.needsUpdate = true; this.glow.visible = n > 0;
  }

  // ---------- water on the floor ----------
  makeWet() {
    const n = WET.nx * WET.nz; this.wetF = new Float32Array(n); this.wetB = new Uint8Array(n); const t = this.wetT = new THREE.DataTexture(this.wetB, WET.nx, WET.nz, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    U.giWet.value = t; U.giWetBox.value.set(WET.x0, WET.z0, 1 / WET.w, 1 / WET.d); this.wetN = 0; this.wetT0 = 0; this.feet = new Map();
  }
  wet(x, z, r = 0.12, k = 0.3) {
    const cx = (x - WET.x0) / WET.w * WET.nx - 0.5, cz = (z - WET.z0) / WET.d * WET.nz - 0.5, R = r / WET.w * WET.nx, F = this.wetF;
    for (let j = Math.max(0, Math.ceil(cz - R)); j <= Math.min(WET.nz - 1, cz + R); j++) for (let i = Math.max(0, Math.ceil(cx - R)); i <= Math.min(WET.nx - 1, cx + R); i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d < 1) { const o = j * WET.nx + i; F[o] = Math.max(0, Math.min(1, F[o] + k * (1 - d * d))); } }
    this.wetN = 1; this.wetNew = true;
  }
  wetAt(x, z) { const i = Math.round((x - WET.x0) / WET.w * WET.nx - 0.5), j = Math.round((z - WET.z0) / WET.d * WET.nz - 0.5); return i < 0 || j < 0 || i >= WET.nx || j >= WET.nz ? 0 : this.wetF[j * WET.nx + i]; }
  // somebody's foot comes down: out of the wet it leaves prints, fainter each time
  step(who, x, z, heading) {
    const f = this.feet.get(who) || { w: 0, s: 1 }, sn = Math.sin(heading), cs = Math.cos(heading); this.feet.set(who, f);
    for (const back of [0.45, 0]) {      // (the other foot came down half a step ago)
      f.s = -f.s; const px = x - sn * back + cs * 0.095 * f.s, pz = z - cs * back - sn * 0.095 * f.s;
      if (this.wetAt(px, pz) > 0.6) { f.w = 1; continue; }
      if (f.w > 0.14) { this.wet(px, pz, 0.092, 1.05 * f.w); this.wet(px + sn * 0.13, pz + cs * 0.13, 0.1, 1.05 * f.w); f.w *= 0.91; }
    }
  }
  dry(dt) {
    if (!this.wetN) { U.giWetK.value = 0; return; }
    this.wetT0 += dt; if (this.wetT0 < 0.25 && !this.wetNew) return; const k = this.wetT0 / 75, F = this.wetF, B = this.wetB; this.wetT0 = 0; this.wetNew = false; let any = 0;
    for (let i = 0; i < F.length; i++) if (F[i] > 0) { F[i] = Math.max(0, F[i] - k * (0.35 + 0.65 * (1 - F[i]))); B[i] = F[i] * 255; any = 1; } else B[i] = 0;
    this.wetT.needsUpdate = true; this.wetN = any; U.giWetK.value = any;
  }
  clear() { this.wetF.fill(0); this.wetN = 1; this.wetNew = true; this.feet.clear(); }

  // ---------- people stand in the light ----------
  men(cam) {
    const L = []; for (const c of this.crowd()) { if (!c.root.visible || !c.bones || !c.bones.Head || !c.bones.L_Foot) continue; const p = c.root.position, d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d < 16) L.push([d, c]); }
    L.sort((a, b) => a[0] - b[0]); const A = U.giMenA.value, B = U.giMenB.value; let n = 0;
    for (const [, c] of L) { if (n >= A.length) break; const l = c.bones.L_Foot.matrixWorld.elements, r = c.bones.R_Foot.matrixWorld.elements, h = c.bones.Head.matrixWorld.elements; if (!l[15] || !isFinite(h[12] + l[12])) continue; A[n].set((l[12] + r[12]) / 2, Math.min(l[13], r[13]) + 0.06, (l[14] + r[14]) / 2, 0.15 * c.scale); B[n].set(h[12], h[13] + 0.05, h[14], 0.13 * c.scale); n++; }
    for (let i = n; i < A.length; i++) { A[i].set(0, -90, 0, 0.1); B[i].set(0, -89, 0, 0.1); }
    U.giMenN.value = n;
    // the lamp they stand under: the one lit nearest to you
    let best = null, bd = 49; for (const l of this.w.points) if (l.visible && l.intensity > 0.05 && l.distance > 7.5) { const d = (l.position.x - cam.position.x) ** 2 + (l.position.z - cam.position.z) ** 2; if (d < bd) { bd = d; best = l; } }
    if (best) U.giMenL.value.set(best.position.x, best.position.y, best.position.z, 1); else U.giMenL.value.w = 0;
  }
  crowd() { const g = this.app.game, out = Object.values(this.app.chars); if (g) { for (const k of ['delivery', 'vendors']) if (g[k] && g[k].char) out.push(g[k].char); if (g.city) { for (const q of g.city.peds || []) if (q.c) out.push(q.c); if (g.city.abed) out.push(g.city.abed.char); } } return out; }

  // ---------- every frame ----------
  frame(dt, cam) {
    const w = this.w; this.t += dt; this.share.uT.value = this.t; if (this.tod !== w.tod) this.setTime(w.tod);
    const c = cam.position, inside = IN(c), T = w.sky.T, night = w.tod === 'night'; this.group.visible = true;
    const room = inside ? w.roomAt(c.x, c.z) : null;
    for (const b of this.beams) {
      const m = b.mesh, u = m.material.uniforms, d = w.devices['light_' + b.id], lamp = d && d.on ? 1 : 0, near = inside && (b.id === room || Math.hypot(Math.max(b.B0.x - c.x, 0, c.x - b.B1.x), Math.max(b.B0.z - c.z, 0, c.z - b.B1.z)) < 4.5);
      b.k += ((night && lamp ? 0 : lamp ? 0.7 : 1) - b.k) * Math.min(1, dt * 6); m.visible = near && b.k > 0.02; if (!m.visible) continue;
      // inside the beam: its far side, over everything
      const s = b.s, W = b.W, t = ((W.alongX ? W.at - c.z : W.at - c.x) / (W.alongX ? s.z : s.x)), wu = W.alongX ? c.x + s.x * t : c.z + s.z * t, wv = c.y + s.y * t, e = 0.12, inb = t > -e && wu > W.a - e && wu < W.b + e && wv > W.y0 - e && wv < W.y1 + e && b.id === room;
      if (inb !== b.in) { b.in = inb; m.material.side = inb ? THREE.BackSide : THREE.FrontSide; m.material.depthTest = !inb; }
      b.near = (b.near || 0) + ((inb ? 1 : 0) - (b.near || 0)) * (dt > 0 ? Math.min(1, dt * 4) : 1); u.uC.value.copy(b.sun).multiplyScalar(b.k * (1 - 0.45 * b.near));
    }
    for (const v of this.veils) { const m = v.mesh, W = v.W; m.visible = inside && ((W.alongX ? c.z - W.at : c.x - W.at) * W.inn > 0.2) && (v.id === room || Math.hypot(m.position.x - c.x, m.position.z - c.z) < 9); }
    this.dust.visible = inside; if (inside) { const f = cam.getWorldDirection(this._f || (this._f = V3())); this.dustU.uAt.value.copy(c).addScaledVector(f, 1.9); this.dustU.uC.value.set(T.sunC.r, T.sunC.g, T.sunC.b).multiplyScalar(T.sunI * (night ? 0.9 : 0.16) * (this.low ? 1 : 0.8)); this.dustU.uPx.value = this.app.renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); }
    if (this.low) this.glows(cam);
    this.men(cam);
    { const P = this.app.game && this.app.game.player; if (P && this.wetN && P.char.pos.y < 0.3 && this.wetAt(P.x, P.z) > 0.42) { const f = this.feet.get(P) || { w: 1, s: 1 }; f.w = 1; this.feet.set(P, f); } }      // (through a puddle: your socks bring it along)
    // what has been spilt and not wiped keeps its patch of floor wet
    if ((this.messT = (this.messT || 0) - dt) <= 0) { this.messT = 0.8; const g = this.app.game; for (const m of (g && g.messes) || []) if (!m.portable && !/kunafa|mansaf/.test(m.kind) && this.wetAt(m.x, m.z) < 0.8) for (let i = 0; i < 6; i++) this.wet(m.x + Math.cos(i * 1.05) * 0.13, m.z + Math.sin(i * 1.05) * 0.13, 0.17, 0.32); }
    this.dry(dt);
  }
}
