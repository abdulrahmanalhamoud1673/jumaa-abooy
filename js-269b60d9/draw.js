// How a frame gets to the screen. On a computer: the scene in full light range (4x smoothed), contact shade in the creases,
// the sun's shafts through the windows, a glow round what is brighter than the eye can hold, then the grade. On a phone:
// straight to the screen with the same exposure. The eye takes a moment to get used to indoors and out.
import * as THREE from 'three';
import { Mirrors } from './mirror.js';

const quadG = new THREE.BufferGeometry(); quadG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quadG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false });
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });

const COMMON = /* glsl */`
varying vec2 vUv; uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF;
float linZ( vec2 uv ) { float d = texture2D( tDepth, uv ).r; return uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) ); }
vec3 viewP( vec2 uv, float z ) { return vec3( ( uv * 2.0 - 1.0 ) * uProj.xy * z, -z ); }
`;
// horizon-based contact shade from depth alone, at half size
const AO = COMMON + /* glsl */`
uniform vec2 uPx; uniform float uFrame;
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
  float z = linZ( vUv ); if ( z > 60.0 ) { gl_FragColor = vec4( 1.0, z, 0.0, 1.0 ); return; }
  vec3 P = viewP( vUv, z );
  vec2 e = uPx; float zl = linZ( vUv - vec2( e.x, 0 ) ), zr = linZ( vUv + vec2( e.x, 0 ) ), zd = linZ( vUv - vec2( 0, e.y ) ), zu = linZ( vUv + vec2( 0, e.y ) );
  vec3 dx = abs( zl - z ) < abs( zr - z ) ? P - viewP( vUv - vec2( e.x, 0 ), zl ) : viewP( vUv + vec2( e.x, 0 ), zr ) - P;
  vec3 dy = abs( zd - z ) < abs( zu - z ) ? P - viewP( vUv - vec2( 0, e.y ), zd ) : viewP( vUv + vec2( 0, e.y ), zu ) - P;
  vec3 N = normalize( cross( dx, dy ) ), Vd = normalize( -P );
  float R = 0.42, rp = clamp( R / z / uProj.y * 0.5, 0.004, 0.16 ), n1 = ign( gl_FragCoord.xy ), n2 = ign( gl_FragCoord.yx + 17.0 ), occ = 0.0;
  for ( int s = 0; s < SLICES; s ++ ) {
    float a = ( float( s ) + n1 ) * 3.14159265 / float( SLICES ); vec2 dir = vec2( cos( a ), sin( a ) ) * vec2( uProj.y / uProj.x, 1.0 );
    vec3 T = vec3( dir.x * uProj.x, dir.y * uProj.y, 0.0 ); vec3 ax = normalize( cross( T, Vd ) ), To = cross( Vd, ax ), Np = N - ax * dot( N, ax ); float nl = length( Np ), cn = clamp( dot( Np, Vd ) / max( nl, 1e-4 ), -1.0, 1.0 ), n = sign( dot( To, Np ) ) * acos( cn );
    float h0 = -1.0, h1 = -1.0;
    for ( int k = 0; k < 5; k ++ ) {
      float t = ( float( k ) + 0.25 + n2 * 0.75 ) / 5.0; t *= t; vec2 o = dir * rp * ( t + 0.012 );
      vec3 d0 = viewP( vUv - o, linZ( vUv - o ) ) - P, d1 = viewP( vUv + o, linZ( vUv + o ) ) - P; float l0 = length( d0 ), l1 = length( d1 );
      h0 = max( h0, mix( -1.0, dot( d0, Vd ) / max( l0, 1e-4 ), clamp( 1.6 - 1.6 * l0 / R, 0.0, 1.0 ) ) ); h1 = max( h1, mix( -1.0, dot( d1, Vd ) / max( l1, 1e-4 ), clamp( 1.6 - 1.6 * l1 / R, 0.0, 1.0 ) ) );
    }
    float g0 = -acos( h0 ), g1 = acos( h1 ); g0 = n + max( g0 - n, -1.5708 ); g1 = n + min( g1 - n, 1.5708 );
    occ += nl * 0.25 * ( -cos( 2.0 * g0 - n ) + cn + 2.0 * g0 * sin( n ) - cos( 2.0 * g1 - n ) + cn + 2.0 * g1 * sin( n ) );
  }
  gl_FragColor = vec4( clamp( occ / float( SLICES ), 0.0, 1.0 ), z, 0.0, 1.0 );
}`;
const BLUR = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
void main() { vec4 c = texture2D( tMap, vUv ); float s = c.r, w = 1.0; for ( int i = -4; i <= 4; i ++ ) { if ( i == 0 ) continue; vec4 t = texture2D( tMap, vUv + uPx * float( i ) ); float k = exp( -float( i * i ) * 0.07 ) * step( abs( t.g - c.g ), 0.05 + c.g * 0.03 ); s += t.r * k; w += k; } gl_FragColor = vec4( s / w, c.g, 0.0, 1.0 ); }`;
// the sun in the air: from the eye to what it sees, how much of the way is lit (the house's own still picture of the sun)
const SHAFT = COMMON + /* glsl */`
uniform sampler2D tSun; uniform mat4 uSun; uniform mat4 uInv; uniform vec3 uEye; uniform vec3 uDir; uniform float uDust; uniform float uT;
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
float h3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float n3( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
void main() {
  float z = min( linZ( vUv ), 14.0 ); vec3 W = ( uInv * vec4( viewP( vUv, z ), 1.0 ) ).xyz, d = W - uEye; float L = length( d ); d /= L;
  float s = 0.0, j = ign( gl_FragCoord.xy );
  for ( int i = 0; i < 20; i ++ ) {
    float t = ( float( i ) + j ) / 20.0 * L; vec3 p = uEye + d * t; if ( p.x < 0.1 || p.x > 15.9 || p.z < 0.1 || p.z > 11.9 || p.y > 2.88 ) continue;
    vec3 q = ( uSun * vec4( p, 1.0 ) ).xyz; float lit = step( q.z - 0.0012, texture2D( tSun, q.xy ).r );
    if ( lit > 0.0 ) s += 0.55 + 0.9 * n3( p * 2.4 + vec3( uT * 0.05, uT * -0.03, uT * 0.04 ) );
  }
  float mu = dot( d, uDir ), ph = 0.35 + 0.65 * pow( max( mu, 0.0 ), 5.0 ) * 2.6;
  gl_FragColor = vec4( s / 20.0 * L * ph * uDust, z, 0.0, 1.0 );
}`;
const DOWN = 'varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uFirst; vec3 T( vec2 o ) { vec3 c = min( texture2D( tMap, vUv + o * uPx ).rgb, vec3( 60.0 ) ); return uFirst > 0.0 ? c / ( 1.0 + max( c.r, max( c.g, c.b ) ) * uFirst ) : c; } void main() { vec3 c = T( vec2( 0 ) ) * 4.0 + T( vec2( -1, -1 ) ) + T( vec2( 1, -1 ) ) + T( vec2( -1, 1 ) ) + T( vec2( 1, 1 ) ); c = c / 8.0; if ( uFirst > 0.0 ) c /= max( 0.02, 1.0 - max( c.r, max( c.g, c.b ) ) * uFirst ); gl_FragColor = vec4( c, 1.0 ); }';
const UP = 'varying vec2 vUv; uniform sampler2D tMap, tAdd; uniform vec2 uPx; uniform float uMix; vec3 T( vec2 o ) { return texture2D( tMap, vUv + o * uPx ).rgb; } void main() { vec3 c = ( T( vec2( -2, 0 ) ) + T( vec2( 2, 0 ) ) + T( vec2( 0, -2 ) ) + T( vec2( 0, 2 ) ) + 2.0 * ( T( vec2( -1, 1 ) ) + T( vec2( 1, 1 ) ) + T( vec2( -1, -1 ) ) + T( vec2( 1, -1 ) ) ) ) / 12.0; gl_FragColor = vec4( mix( texture2D( tAdd, vUv ).rgb, c, uMix ), 1.0 ); }';
const FINAL = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap, tAO, tShaft, tBloom; uniform vec3 uShaftC; uniform vec2 uPx; uniform float uExp, uT, uAO, uBloom, uHour;
#ifdef FULL
uniform sampler2D tDepth; uniform vec2 uNF; uniform mat4 uBack; uniform float uShut;
#endif
#include <common>
#include <tonemapping_pars_fragment>
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
  vec3 c = texture2D( tMap, vUv ).rgb, b = texture2D( tBloom, vUv ).rgb;
  #ifdef FULL
  // what the shutter makes of a turning head: where was this spot a moment ago? (the one you follow stays sharp, as he does on film)
  float zz = texture2D( tDepth, vUv ).r; vec4 q = uBack * vec4( vec3( vUv, zz ) * 2.0 - 1.0, 1.0 ); vec2 mv = ( vUv - ( q.xy / q.w * 0.5 + 0.5 ) ) * uShut * smoothstep( 2.0, 4.2, uNF.x * uNF.y / ( uNF.y - zz * ( uNF.y - uNF.x ) ) );
  float ml = length( mv ); mv *= min( 1.0, 0.03 / max( ml, 1e-5 ) ); bool still = ml < 0.0015;
  if ( ! still ) { float j = ign( gl_FragCoord.xy + fract( uT ) * 47.0 ); c = vec3( 0.0 ); for ( int i = 0; i < 8; i ++ ) c += min( texture2D( tMap, vUv + mv * ( ( float( i ) + j ) / 8.0 - 0.5 ) ).rgb, vec3( 30.0 ) ); c /= 8.0; }
  // a touch of sharpness that leaves edges alone
  vec3 n = texture2D( tMap, vUv + vec2( 0, uPx.y ) ).rgb + texture2D( tMap, vUv - vec2( 0, uPx.y ) ).rgb + texture2D( tMap, vUv + vec2( uPx.x, 0 ) ).rgb + texture2D( tMap, vUv - vec2( uPx.x, 0 ) ).rgb;
  vec3 dl = still ? c - n * 0.25 : vec3( 0.0 ); c = max( c + dl * 0.28 / ( 1.0 + 6.0 * abs( dl ) / ( c + 0.05 ) ), 0.0 );
  float ao = texture2D( tAO, vUv ).r; float lum = dot( c, vec3( 0.3, 0.59, 0.11 ) ) * uExp;
  ao = mix( 1.0, ao, uAO * ( 1.0 - 0.6 * smoothstep( 0.7, 2.2, lum ) ) ); c *= mix( vec3( ao ), vec3( 1.0 ), 0.25 * ( 1.0 - ao ) * c / ( max( c.r, max( c.g, c.b ) ) + 1e-4 ) );
  c += uShaftC * texture2D( tShaft, vUv ).r;
  #endif
  c = mix( c, b, uBloom );
  c *= uExp;
  // film curve in log space with a little more body, then the grade: warm light, faintly teal shade
  c = giGrade( AgXToneMapping( c ), uHour, 1.26, 1.16, 1.09 );
  vec2 v = ( vUv - 0.5 ) * vec2( 1.05, 0.9 ); c *= 1.0 - 0.34 * smoothstep( 0.18, 0.8, dot( v, v ) );
  gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
  #include <colorspace_fragment>
  gl_FragColor.rgb += ( ign( gl_FragCoord.xy + fract( uT ) * 61.0 ) - 0.5 ) / 160.0;
}`;

// a small second picture (the gate camera, the house cameras): the same curve and grade, ready for the screen
const SMALL = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform float uExp, uHour;
#include <common>
#include <tonemapping_pars_fragment>
void main() { gl_FragColor = sRGBTransferOETF( vec4( giGrade( AgXToneMapping( max( texture2D( tMap, vUv ).rgb, 0.0 ) * uExp ), uHour, 1.26, 1.16, 1.09 ), 1.0 ) ); }`;

// The phone has no second pass, so the same grade rides at the end of each surface's own shading: three calls this one
// for CustomToneMapping. Its colours then match the computer's.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', /* glsl */`
// what each hour does to the picture: 0 noon, clean; 1 early, a little gold in the lights; 2 late, amber against violet; 3 night, lamplight against blue
vec3 giGrade( vec3 c, float id, float sat, float con, float gain ) {
  vec3 sh = id < 0.5 ? vec3( 0.97, 1.0, 1.05 ) : id < 1.5 ? vec3( 0.985, 0.99, 1.07 ) : id < 2.5 ? vec3( 0.96, 0.93, 1.14 ) : vec3( 0.88, 0.98, 1.17 );
  vec3 hi = id < 0.5 ? vec3( 1.02, 1.005, 0.975 ) : id < 1.5 ? vec3( 1.055, 1.005, 0.935 ) : id < 2.5 ? vec3( 1.09, 1.0, 0.88 ) : vec3( 1.075, 1.0, 0.86 );
  float y = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), k = smoothstep( 0.02, 0.5, y );
  if ( id > 1.5 && id < 2.5 ) { sat *= 1.17; con *= 1.03; } else if ( id > 2.5 ) con *= 1.05;
  c = max( mix( vec3( y ), c, sat ), 0.0 ); c = pow( c, vec3( con ) ) * gain * mix( sh, hi, k );
  c += mix( vec3( -0.003, 0.0012, 0.005 ), vec3( 0.008, 0.002, -0.006 ), k );
  return clamp( c, 0.0, 1.0 );
}
// (the hour rides on top of the exposure, in sixteens: the one number every material already gets)
vec3 CustomToneMapping( vec3 color ) {
  float id = floor( toneMappingExposure / 16.0 ), ex = toneMappingExposure - id * 16.0;
  if ( id > 3.5 ) { vec3 c = max( color * ex, 0.0 ); return c / ( 1.0 + c ); }      // (js/vista.js: the light itself, folded to fit)
  return giGrade( AgXToneMapping( color * ( ex / toneMappingExposure ) ), id, 1.2, 1.24, 1.10 );
}`);
const HOUR = { day: 0, morning: 1, evening: 2, night: 3 };

export class Draw {
  constructor(app, low) {
    this.app = app; this.r = app.renderer; this.low = low; this.exp = null; this.w = this.h = 0;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(quadG); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.mir = new Mirrors(app); this.quality = 2; this.ft = 12; this.hold = 4000; this.setLow(low);
    const c = this.r.domElement; this.size(c.width, c.height);
  }
  setLow(v) { this.low = v; this.r.toneMapping = v ? THREE.CustomToneMapping : THREE.NoToneMapping; this.r.shadowMap.autoUpdate = !v; this.r.shadowMap.needsUpdate = true; if (this.w) { const w = this.w, h = this.h; this.w = 0; this.size(w, h); } }
  size(w, h) {
    if (this.low || !w || (w === this.w && h === this.h)) { this.w = w; this.h = h; return; }
    this.w = w; this.h = h; this.free();
    const T = this.T = {}, hw = w >> 1, hh = h >> 1;
    T.main = rt(w, h, { depthBuffer: true, samples: 4 }); T.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    T.ao = rt(hw, hh); T.ao2 = rt(hw, hh); T.sh = rt(hw, hh); T.sh2 = rt(hw, hh);
    T.b = []; let bw = hw, bh = hh; for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { T.b.push(rt(bw, bh)); bw >>= 1; bh >>= 1; } T.u = T.b.slice(0, -1).map((t) => rt(t.width, t.height));
    const D = { tDepth: { value: T.main.depthTexture }, uProj: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2() } }; this.D = D;
    this.M = this.M || {}; const M = this.M;
    M.ao = pass(AO, { ...D, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uFrame: { value: 0 } }, { SLICES: 3 });
    M.blur = pass(BLUR, { tMap: { value: null }, uPx: { value: new THREE.Vector2() } });
    M.shaft = pass(SHAFT, { ...D, tSun: { value: null }, uSun: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uDust: { value: 0.03 }, uT: { value: 0 } });
    M.down = pass(DOWN, { tMap: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }); M.up = pass(UP, { tMap: { value: null }, tAdd: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: 0.5 } });
    M.fin = pass(FINAL, { tDepth: D.tDepth, uNF: D.uNF, uBack: { value: new THREE.Matrix4() }, uShut: { value: 0 }, tMap: { value: T.main.texture }, tAO: { value: T.ao.texture }, tShaft: { value: T.sh.texture }, tBloom: { value: null }, uShaftC: { value: new THREE.Color() }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uExp: { value: 1 }, uT: { value: 0 }, uAO: { value: 0.85 }, uBloom: { value: 0.055 }, uHour: { value: 0 }, toneMappingExposure: { value: 1 } }, { FULL: 1 });
  }
  free() { if (!this.T) return; for (const t of Object.values(this.T)) for (const q of [].concat(t)) { if (q.depthTexture) q.depthTexture.dispose(); q.dispose(); } this.T = null; }
  run(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  // every material's program, made ahead of time and side by side
  async warm(cam) {
    const r = this.r, w = this.app.world, far = w.cityFarGroup.visible, mk = w.market && w.market.group.visible; w.cityFarGroup.visible = true; if (w.market) w.market.group.visible = true;
    r.setRenderTarget(this.low ? null : this.T.main); const p = r.compileAsync(this.app.scene, cam); r.setRenderTarget(null); await Promise.race([p, new Promise((k) => setTimeout(k, 20000))]); w.cityFarGroup.visible = far; if (w.market) w.market.group.visible = mk;
  }

  // the eye: wide open indoors at night, narrow in the noon street
  want(p, max = 7) {
    const w = this.app.world, gi = w.gi, b = gi && gi.ready ? gi.brightness(p) : 0.6;
    return THREE.MathUtils.clamp(0.36 / Math.pow(Math.max(b, 0.002), 1.08), 0.5, max) * ({ morning: 1.04, evening: 0.76, night: p.y < 3 && p.x > -0.1 && p.x < 16.1 && p.z > -0.1 && p.z < 12.1 ? 0.82 : 1 }[w.tod] || 1);      // (sunset is shown a little under, the way a camera keeps its colours)
  }
  eye(dt, cam) {
    const want = this.want(cam.position);
    const s = this.exp == null || dt <= 0 ? 1 : 1 - Math.exp(-dt * (want < this.exp ? 2.6 : 1.5)); if (this.exp == null) this.exp = want; else this.exp += (want - this.exp) * s;
    return this.exp;
  }
  // the house's still picture of the sun, for the shafts (and only when the hour changes)
  sunMap() {
    const w = this.app.world, S = this.sun || (this.sun = { rt: new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true, type: THREE.UnsignedByteType }), cam: new THREE.OrthographicCamera(-13, 13, 11, -11, 1, 120), m: new THREE.Matrix4() });
    if (!S.rt.depthTexture) { S.rt.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); S.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); }
    const d = w.sky.u.sun.value; S.cam.position.set(8, 1.4, 6).addScaledVector(d, 60); S.cam.lookAt(8, 1.4, 6); S.cam.updateMatrixWorld(); S.cam.updateProjectionMatrix();
    S.m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(S.cam.projectionMatrix).multiply(S.cam.matrixWorldInverse);
    const hide = []; this.app.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && (!o.castShadow || o.isSkinnedMesh || o === w.sky.mesh)) { hide.push(o); o.visible = false; } });
    const far = w.cityFarGroup && w.cityFarGroup.visible; if (w.cityFarGroup) w.cityFarGroup.visible = true;
    const sc = this.app.scene, keep = sc.overrideMaterial, au = this.r.shadowMap.autoUpdate, nu = this.r.shadowMap.needsUpdate; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = false;
    sc.overrideMaterial = S.mat; this.r.setRenderTarget(S.rt); this.r.clear(); this.r.render(sc, S.cam); this.r.setRenderTarget(null); sc.overrideMaterial = keep; this.r.shadowMap.autoUpdate = au; this.r.shadowMap.needsUpdate = nu;
    for (const o of hide) o.visible = true; if (w.cityFarGroup) w.cityFarGroup.visible = far;
  }
  // a computer that cannot keep up gives up the air, then the contact shade, then half a step of sharpness
  tune(ms) {
    if (this.low || ms > 200 || this.app.mode !== 'play') return;
    this.ft += (ms - this.ft) * 0.05; this.hold -= ms; if (this.hold > 0) return;
    if (this.ft > 24 && this.quality > 0) { this.quality--; this.hold = 4000; this.ft = 14; } else this.hold = 1000;
  }
  render(dt, cam) {
    const r = this.r, w = this.app.world, sc = this.app.scene, e = this.eye(dt, cam);
    if (w.shadowDue) { w.shadowDue = false; if (this.low) { r.shadowMap.needsUpdate = true; this.volDue = true; } else { this.sunMap(); if (this.app.air) this.app.air.volume(this.sun.rt.depthTexture, this.sun.m, false); } this.exp = null; this.eye(0, cam); }
    if (!this.low) { const c = w.sun.shadow.camera, near = cam.position.y < 3 && cam.position.x > -1 && cam.position.x < 16.5; c.far += ((near ? 20 : 80) - c.far) * (dt > 0 ? Math.min(1, dt * 3) : 1); }      // (indoors the shadow map is kept for the room)
    if (this.app.vista) this.app.vista.frame();
    r.toneMappingExposure = this.exp + 16 * HOUR[w.tod]; if (this.app.mode === 'play') this.mir.frame(cam);
    this.app.exposed = w.eye = this.exp;
    const tv = w.devices.tv; if (tv && tv.on) tv.mat.emissiveIntensity = THREE.MathUtils.clamp(2.3 / this.exp, 0.25, 5);      // (a screen is as bright as it is set, whatever the eye does)
    if (this.low || !this.T) {
      r.setRenderTarget(null); r.render(sc, cam);
      const s = w.sun.shadow; if (this.volDue && this.app.air && s.map && s.map.depthTexture) { this.volDue = false; this.app.air.volume(s.map.depthTexture, s.matrix, true); }
      return;
    }
    const T = this.T, M = this.M, D = this.D, ty = Math.tan(cam.fov * Math.PI / 360), Q = this.quality;
    r.setRenderTarget(T.main); r.clear(); r.render(sc, cam);
    D.uProj.value.set(ty * cam.aspect, ty, 0, 0); D.uNF.value.set(cam.near, cam.far); this.t = (this.t || 0) + dt;
    M.fin.uniforms.uAO.value = Q > 0 ? 0.85 : 0;
    if (Q > 0) { M.ao.defines.SLICES = 3; this.run(M.ao, T.ao); M.blur.uniforms.tMap.value = T.ao.texture; M.blur.uniforms.uPx.value.set(1 / T.ao.width, 0); this.run(M.blur, T.ao2); M.blur.uniforms.tMap.value = T.ao2.texture; M.blur.uniforms.uPx.value.set(0, 1 / T.ao.height); this.run(M.blur, T.ao); }
    const inside = cam.position.x < 17.5 && cam.position.x > -1 && cam.position.y < 3 && cam.position.z > -1 && cam.position.z < 13, night = w.tod === 'night';
    if (Q > 1 && inside && this.sun && !night) {
      const u = M.shaft.uniforms; u.tSun.value = this.sun.rt.depthTexture; u.uSun.value.copy(this.sun.m); u.uInv.value.copy(cam.matrixWorld); u.uEye.value.copy(cam.position); u.uDir.value.copy(w.sky.u.sun.value); u.uT.value = this.t; u.uDust.value = 0.0075;
      this.run(M.shaft, T.sh); M.blur.uniforms.tMap.value = T.sh.texture; M.blur.uniforms.uPx.value.set(1 / T.sh.width, 0); this.run(M.blur, T.sh2); M.blur.uniforms.tMap.value = T.sh2.texture; M.blur.uniforms.uPx.value.set(0, 1 / T.sh.height); this.run(M.blur, T.sh);
      M.fin.uniforms.uShaftC.value.copy(w.sky.T.sunC).multiplyScalar(w.sky.T.sunI);
    } else M.fin.uniforms.uShaftC.value.setRGB(0, 0, 0);
    let src = T.main; T.b.forEach((t, i) => { M.down.uniforms.tMap.value = src.texture; M.down.uniforms.uPx.value.set(1 / src.width, 1 / src.height); M.down.uniforms.uFirst.value = i ? 0 : e * 0.25; this.run(M.down, t); src = t; });
    for (let i = T.b.length - 2; i >= 0; i--) { M.up.uniforms.tMap.value = src.texture; M.up.uniforms.tAdd.value = T.b[i].texture; M.up.uniforms.uPx.value.set(1 / src.width, 1 / src.height); M.up.uniforms.uMix.value = 0.62; this.run(M.up, T.u[i]); src = T.u[i]; }
    const f = M.fin.uniforms; f.tBloom.value = src.texture; f.uExp.value = e; f.uT.value = this.t; f.uHour.value = HOUR[w.tod];
    // (half a sixtieth of a second of shutter, whatever the frame took; none across a cut)
    const vp = this.vp || (this.vp = new THREE.Matrix4()), pv = this.pv || (this.pv = new THREE.Matrix4()), pp = this.pp || (this.pp = new THREE.Vector3(1e3, 0, 0)); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    f.uBack.value.copy(vp).invert().premultiply(pv); f.uShut.value = dt > 0 && pp.distanceTo(cam.position) < 0.7 ? Math.min(1, 0.0083 / dt) : 0; pv.copy(vp); pp.copy(cam.position);
    this.run(M.fin, null);
  }
  // The scene once more, small, through another camera. It has to be drawn by the very programs the main picture uses: a target with
  // settings of its own has every surface built a second time, and the game stands still for seconds the first time it is seen.
  // the gate camera, straight into its corner of the screen (main.js has set the frame)
  plain(cam) {
    const r = this.r, hour = HOUR[this.app.world.tod], e = this.want(cam.position);
    if (this.low || !this.T) { r.toneMappingExposure = e + 16 * hour; r.setRenderTarget(null); r.render(this.app.scene, cam); return; }
    const v = r.getCurrentViewport(this.v4 || (this.v4 = new THREE.Vector4())); this.graded(cam, this.gate || (this.gate = {}), v.z, v.w, e, null);
  }
  // one picture for a screen inside the house: q.tex is left holding it
  shot(cam, q, W, H, exp) {
    const r = this.r;
    if (this.low || !this.T) {
      const pr = r.getPixelRatio(), size = r.getDrawingBufferSize(this.v2 || (this.v2 = new THREE.Vector2()));
      if (!q.tex) { q.tex = new THREE.FramebufferTexture(W, H); q.tex.minFilter = q.tex.magFilter = THREE.LinearFilter; }
      r.setRenderTarget(null); r.toneMappingExposure = exp + 16 * HOUR[this.app.world.tod]; r.setScissorTest(true); r.setScissor(0, 0, W / pr, H / pr); r.setViewport(0, 0, W / pr, H / pr);
      r.render(this.app.scene, cam); r.copyFramebufferToTexture(q.tex); r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr);
    } else { if (!q.rt) { q.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); q.tex = q.rt.texture; } this.graded(cam, q, W, H, exp, q.rt); r.setRenderTarget(null); }
  }
  // a picture to keep: the faces on the cards, the frames on the walls
  photo(cam, W, H, exp, bg) {
    const r = this.r, sc = this.app.scene, keep = sc.background, sm = r.shadowMap; sc.background = new THREE.Color(bg); sm.needsUpdate = true; let w = W, h = H, px;
    if (this.low || !this.T) {
      const pr = r.getPixelRatio(), size = r.getDrawingBufferSize(this.v2 || (this.v2 = new THREE.Vector2())), k = Math.min(1, size.x / W, size.y / H), gl = r.getContext(); w = Math.floor(W * k); h = Math.floor(H * k); px = new Uint8Array(w * h * 4);
      r.setRenderTarget(null); r.toneMappingExposure = exp; r.setScissorTest(true); r.setScissor(0, 0, w / pr, h / pr); r.setViewport(0, 0, w / pr, h / pr); r.render(sc, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr);
    } else {
      const q = { rt: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }) }; px = new Uint8Array(W * H * 4); this.graded(cam, q, W, H, exp, q.rt, 0); r.readRenderTargetPixels(q.rt, 0, 0, W, H, px); r.setRenderTarget(null); q.rt.dispose(); q.hdr.dispose();
    }
    sc.background = keep; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(im, 0, 0); if (w < W) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').drawImage(cv, 0, 0); g.drawImage(c2, 0, 0, w, h, 0, 0, W, H); }
    return cv;
  }
  graded(cam, q, W, H, exp, to, hour = HOUR[this.app.world.tod]) {
    const r = this.r, m = this.M.small || (this.M.small = pass(SMALL, { tMap: { value: null }, uExp: { value: 1 }, uHour: { value: 0 }, toneMappingExposure: { value: 1 } }));
    if (!q.hdr || q.hdr.width !== W || q.hdr.height !== H) { if (q.hdr) q.hdr.dispose(); q.hdr = rt(W, H, { depthBuffer: true, samples: 4 }); }
    r.setRenderTarget(q.hdr); r.clear(); r.render(this.app.scene, cam); m.uniforms.tMap.value = q.hdr.texture; m.uniforms.uExp.value = exp; m.uniforms.uHour.value = hour; this.run(m, to);
  }
}
