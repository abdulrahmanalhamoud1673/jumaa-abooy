// Small particle system for the chores: running water, steam, soap, dust, crumbs.
// One THREE.Points for everything; particles are simulated on the CPU (a few hundred at most).
import * as THREE from 'three';
import { U } from './light.js';

const KINDS = {
  //        r     g     b     a    size0  size1  life  gravity drag  look (0 a drop, 1 a puff, 2 a spark, 3 a bubble, 4 a crumb)
  water: [0.78, 0.9, 1.0, 0.75, 0.035, 0.02, 0.55, -9.0, 0.0, 0],
  splash: [0.85, 0.94, 1.0, 0.7, 0.03, 0.012, 0.45, -7.0, 0.5, 0],
  tea: [0.72, 0.3, 0.07, 0.85, 0.03, 0.02, 0.5, -9.0, 0.0, 0],
  coffee: [0.3, 0.17, 0.08, 0.9, 0.028, 0.02, 0.5, -9.0, 0.0, 0],
  steam: [1.0, 1.0, 1.0, 0.2, 0.05, 0.26, 1.5, 0.45, 1.2, 1],
  foam: [1.0, 1.0, 1.0, 0.85, 0.035, 0.06, 0.9, 0.12, 2.0, 3],
  bubble: [0.9, 0.97, 1.0, 0.6, 0.02, 0.035, 0.7, 0.6, 1.0, 3],
  dust: [0.72, 0.62, 0.48, 0.32, 0.09, 0.34, 1.0, 0.12, 1.5, 1],
  spark: [1.0, 0.96, 0.62, 1.0, 0.06, 0.0, 0.55, 0.0, 2.0, 2],
  bit: [0.97, 0.95, 0.9, 1.0, 0.022, 0.016, 0.45, -6.0, 0.4, 4],
  crumb: [0.75, 0.55, 0.3, 1.0, 0.02, 0.012, 0.5, -6.0, 0.4, 4],
  mist: [0.9, 0.95, 1.0, 0.35, 0.03, 0.14, 0.6, -0.4, 2.0, 1],
  spit: [0.6, 0.76, 0.9, 0.95, 0.04, 0.024, 0.5, -6.5, 0.3, 0],
};

export class Particles {
  constructor(scene, max = 900) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.age = new Float32Array(max); this.life = new Float32Array(max);
    this.kind = new Array(max); this.sc = new Float32Array(max); this.look = new Float32Array(max * 2);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 2));
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { scale: { value: 600 }, tN: U.giNoise, uLit: { value: 1 } },
      vertexShader: 'attribute float size; attribute vec4 color; attribute vec2 look; varying vec4 vColor; varying vec2 vK; uniform float scale;\nvoid main(){ vColor = color; vK = look; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec4 vColor; varying vec2 vK; uniform sampler2D tN; uniform float uLit;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length( q ), a = 0.0, r = vK.y * 6.2832; vec3 c = vColor.rgb; if ( d > 1.0 ) discard;
  if ( vK.x < 0.5 ) {          // a drop: nearly clear in the middle, a dark rim below, the window in it above
    float z = sqrt( 1.0 - d * d ); a = smoothstep( 1.0, 0.7, d ) * ( 0.5 + 0.5 * ( 1.0 - z ) ); c *= 0.62 + 0.5 * z - 0.25 * q.y; c += smoothstep( 0.34, 0.1, length( q - vec2( -0.32, -0.42 ) ) ) * 0.9; a = max( a, smoothstep( 0.34, 0.1, length( q - vec2( -0.32, -0.42 ) ) ) );
  } else if ( vK.x < 1.5 ) {   // a puff: torn edges out of the cloud picture, lighter on top, turning as it goes
    float t = r + vColor.a * 1.5; vec2 e = vec2( cos( t ) * q.x - sin( t ) * q.y, sin( t ) * q.x + cos( t ) * q.y ); float n = texture2D( tN, e * 0.16 + vK.y * 7.3 ).r, m = texture2D( tN, e * 0.34 + vK.y * 3.1 ).b;
    a = smoothstep( 1.0, 0.0, d + ( 0.5 - n ) * 0.7 ) * ( 0.45 + 1.1 * m ); a *= a * 1.5; c *= 0.86 + 0.2 * smoothstep( 0.5, -0.7, q.y + ( m - 0.5 ) );
  } else if ( vK.x < 2.5 ) {   // a spark: a hot dot and its cross
    a = smoothstep( 1.0, 0.0, d ); a = a * a * a + 0.6 * smoothstep( 0.12, 0.0, min( abs( q.x ), abs( q.y ) ) ) * smoothstep( 1.0, 0.2, d ); c = mix( c, vec3( 1.0 ), smoothstep( 0.5, 0.0, d ) );
  } else if ( vK.x < 3.5 ) {   // a bubble: a thin skin with colours in it
    a = smoothstep( 1.0, 0.9, d ) * ( 0.22 + 0.78 * smoothstep( 0.55, 0.95, d ) ); c = mix( c, c * ( 0.75 + 0.3 * cos( vec3( 0.0, 2.1, 4.2 ) + d * 9.0 + q.y * 3.0 + r ) ), 0.6 ); float h = smoothstep( 0.26, 0.08, length( q - vec2( -0.4, -0.45 ) ) ); c += h; a = max( a, h );
  } else {                     // a crumb: a chip with a lit and a dark side
    float k = abs( q.x * cos( r ) + q.y * sin( r ) ) + 0.7 * abs( q.x * sin( r ) - q.y * cos( r ) ); a = smoothstep( 0.85, 0.7, k ); c *= 0.75 - 0.3 * q.y;
  }
  if ( vK.x < 1.5 || vK.x > 2.5 ) c *= uLit;
  a *= vColor.a; if ( a < 0.008 ) discard; gl_FragColor = vec4( c, a );
}`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }

  // One particle. pos/vel are plain {x,y,z} or Vector3; jitter spreads the velocity.
  emit(kind, p, v, jitter = 0, scale = 1) {
    let i = this.n;
    if (i >= this.max) i = Math.floor(Math.random() * this.max); else this.n++;
    const K = KINDS[kind];
    this.kind[i] = K;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = (v ? v.x : 0) + (Math.random() - 0.5) * jitter;
    this.vel[i * 3 + 1] = (v ? v.y : 0) + (Math.random() - 0.5) * jitter;
    this.vel[i * 3 + 2] = (v ? v.z : 0) + (Math.random() - 0.5) * jitter;
    this.age[i] = 0; this.life[i] = K[6] * (0.75 + Math.random() * 0.5);
    this.sc[i] = Math.max(0.5, Math.min(1.7, 0.5 + scale * 0.5)); this.size[i] = K[4] * this.sc[i]; this.look[i * 2] = K[9]; this.look[i * 2 + 1] = Math.random();
    this.col[i * 4] = K[0]; this.col[i * 4 + 1] = K[1]; this.col[i * 4 + 2] = K[2]; this.col[i * 4 + 3] = K[3];
  }
  burst(kind, p, n, jitter = 1, up = 0.6, scale = 1) { for (let i = 0; i < n; i++) this.emit(kind, p, { x: 0, y: up, z: 0 }, jitter, scale); }
  // A pour: drops leave `from` and arrive at `to` about `time` seconds later.
  stream(kind, from, to, n = 2, time = 0.22) {
    const v = { x: (to.x - from.x) / time, y: (to.y - from.y) / time - 0.5 * KINDS[kind][7] * time, z: (to.z - from.z) / time };
    for (let i = 0; i < n; i++) this.emit(kind, from, v, 0.12);
  }

  update(dt, viewportH, fovDeg, lit = 1) {
    this.mat.uniforms.uLit.value = lit;
    this.mat.uniforms.scale.value = viewportH / (2 * Math.tan(fovDeg * Math.PI / 360));
    let i = 0;
    while (i < this.n) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {         // dead: move the last one into its place
        const j = --this.n;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; }
          for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[j * 4 + k];
          this.size[i] = this.size[j]; this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.kind[i] = this.kind[j]; this.sc[i] = this.sc[j]; this.look[i * 2] = this.look[j * 2]; this.look[i * 2 + 1] = this.look[j * 2 + 1];
        }
        continue;
      }
      const K = this.kind[i], u = this.age[i] / this.life[i], drag = Math.max(0, 1 - K[8] * dt);
      this.vel[i * 3] *= drag; this.vel[i * 3 + 2] *= drag; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag + K[7] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.005 && K[7] < 0) { if (this.onWet && (K === KINDS.water || K === KINDS.splash || K === KINDS.mist)) this.onWet(this.pos[i * 3], this.pos[i * 3 + 2]); this.age[i] = this.life[i]; continue; }
      this.size[i] = (K[4] + (K[5] - K[4]) * u) * this.sc[i];
      this.col[i * 4 + 3] = K[3] * (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85);
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.geo.attributes.size.needsUpdate = true; this.geo.attributes.look.needsUpdate = true;
  }
}
