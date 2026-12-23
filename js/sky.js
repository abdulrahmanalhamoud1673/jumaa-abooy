// The sky and the sun for each time of day: where the sun stands, how strong it is against the sky, clouds, stars, the
// haze far off. Values are light, not screen colours: a sunlit wall really is many times brighter than the room behind it,
// and the eye (js/draw.js) opens and closes to suit.
import * as THREE from 'three';

const C = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
// sun: towards it. Morning comes in over the empty corner plot, evening down the gap between the houses to the south.
export const SKIES = {
  morning: { sun: [0.46, 0.42, -0.78], sunC: C(1, 0.74, 0.48), sunI: 7.5, top: C(0.17, 0.34, 0.66), hor: C(0.86, 0.80, 0.72), glow: C(1.0, 0.62, 0.32), glowK: 0.9, fog: C(0.66, 0.68, 0.70), near: 45, far: 420, cloud: 0.42, cloudC: C(1.5, 1.28, 1.08), cloudD: C(0.55, 0.58, 0.68) },
  day: { sun: [0.5, 0.72, 0.48], sunC: C(1, 0.93, 0.82), sunI: 9.5, top: C(0.11, 0.29, 0.68), hor: C(0.60, 0.78, 0.98), glow: C(1.0, 0.9, 0.75), glowK: 0.5, fog: C(0.52, 0.66, 0.82), near: 60, far: 460, cloud: 0.36, cloudC: C(1.75, 1.72, 1.68), cloudD: C(0.72, 0.80, 0.94) },
  evening: { sun: [-0.03, 0.31, 0.95], sunC: C(1, 0.5, 0.2), sunI: 6.5, top: C(0.15, 0.19, 0.42), hor: C(0.72, 0.42, 0.32), glow: C(1.6, 0.62, 0.18), glowK: 1.6, fog: C(0.50, 0.34, 0.29), near: 40, far: 400, cloud: 0.5, cloudC: C(1.5, 0.72, 0.42), cloudD: C(0.32, 0.24, 0.34) },
  night: { sun: [0.42, 0.78, -0.46], sunC: C(0.55, 0.68, 1), sunI: 0.13, top: C(0.0035, 0.006, 0.017), hor: C(0.020, 0.022, 0.036), glow: C(0.05, 0.06, 0.09), glowK: 0.6, fog: C(0.011, 0.013, 0.022), near: 40, far: 360, cloud: 0.3, cloudC: C(0.030, 0.033, 0.045), cloudD: C(0.010, 0.011, 0.018), stars: 1 },
};

export class Sky {
  constructor(scene) {
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, glowK: { value: 1 }, ground: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, disc: { value: 40 }, cloud: { value: 0.4 }, cloudC: { value: new THREE.Color() }, cloudD: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        varying vec3 vD; uniform vec3 top, hor, glow, ground, sun, sunC, cloudC, cloudD; uniform float glowK, disc, cloud, stars, time;
        float h2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
        float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float fbm( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * n2( p ); p = p * 2.03 + vec2( 17.1, 9.2 ); a *= 0.5; } return s; }
        void main() {
          vec3 d = normalize( vD ); float y = max( d.y, 0.0 ), sd = max( dot( d, sun ), 0.0 );
          vec3 c = mix( hor, top, 1.0 - exp( -y * 3.6 ) );
          c += glow * glowK * ( pow( sd, 6.0 ) * 0.28 + pow( sd, 48.0 ) * 0.45 ) * ( 1.0 - y * 0.6 );
          if ( d.y > 0.015 ) {
            vec2 q = d.xz / ( d.y + 0.16 ) * 1.5 + time * vec2( 0.0045, 0.0018 );
            float f = fbm( q ), g = fbm( q * 2.7 + 5.0 ), k = smoothstep( 0.62 - cloud * 0.42, 0.86 - cloud * 0.22, f + g * 0.22 - 0.06 );
            float lit = clamp( 0.45 + ( f - fbm( q + sun.xz * 0.28 ) ) * 2.4 + pow( sd, 5.0 ) * 0.5, 0.0, 1.0 );
            c = mix( c, mix( cloudD, cloudC, lit ), k * smoothstep( 0.015, 0.2, d.y ) * 0.92 );
            #ifdef STARS
            vec2 s = vec2( atan( d.z, d.x ) * 60.0, d.y * 95.0 ); vec2 id = floor( s ); float r = h2( id );
            if ( stars > 0.0 && r > 0.972 ) { vec2 o = fract( s ) - 0.5 - ( vec2( h2( id + 3.1 ), h2( id + 7.7 ) ) - 0.5 ) * 0.6; c += stars * ( 1.0 - k ) * smoothstep( 0.10, 0.0, length( o ) ) * ( 0.05 + 0.2 * h2( id + 1.7 ) ) * ( 0.75 + 0.25 * sin( time * 3.0 + r * 900.0 ) ) * smoothstep( 0.02, 0.25, d.y ); }
            #endif
            c += sunC * disc * smoothstep( 0.99955, 0.99985, sd ) * ( 1.0 - k );
          }
          c = mix( c, ground, smoothstep( 0.02, -0.04, d.y ) );
          gl_FragColor = vec4( c, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    m.defines = { STARS: 1 };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'sky';
    scene.add(this.mesh);
  }
  setTime(tod) {
    const T = SKIES[tod], u = this.u; this.T = T;
    u.top.value.copy(T.top); u.hor.value.copy(T.hor); u.glow.value.copy(T.glow); u.glowK.value = T.glowK; u.ground.value.copy(T.fog).multiplyScalar(0.8); u.sun.value.set(...T.sun).normalize(); u.sunC.value.copy(T.sunC); u.disc.value = tod === 'night' ? 5 : T.sunI * 6;
    u.cloud.value = T.cloud; u.cloudC.value.copy(T.cloudC); u.cloudD.value.copy(T.cloudD); u.stars.value = T.stars || 0;
  }
  update(dt, cam) { this.u.time.value += dt; this.mesh.position.copy(cam.position); }
}
