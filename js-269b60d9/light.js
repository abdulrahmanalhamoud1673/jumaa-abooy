// Indirect light, the part a renderer usually fakes: sky and sun that came in at the window and bounced round the room.
// tools/bake.js works it out once, on the PC, and saves it; here it is read back and every standard material uses it:
//   - each room (and the lane outside) has a grid of light probes; a pixel reads only the grid of the room it is in, so
//     daylight never seeps through a wall, and in a doorway the two rooms blend (giMap says which room a spot is in);
//   - a distance field of the house (giSdf) darkens corners, the floor under a sofa, the wall behind a wardrobe, and
//     lets the ceiling lamps throw soft shadows;
//   - each room has a picture of itself (giSpec) for what shines: tiles show the window, the fridge shows the room.
// None of it is heavier than the studio environment map it replaces, so phones get it too.
import * as THREE from 'three';
import { BASE } from './assets.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const TODS = ['morning', 'day', 'evening', 'night'];
export const SPEC = { size: 128, mips: 5, sizes: [128, 64, 32, 16, 16] };
export const SDF = { min: V3(-0.32, -0.08, -0.32), n: [283, 43, 158], cell: 0.08, max: 1.0 };
export const MAP = { x0: -1, z0: -1, w: 960, h: 561, cell: 0.025 };       // which room each spot of the plan is in; its last row holds the doorways and windows
export const OUT = { min: V3(-4, 0.3, -20), max: V3(33.5, 9.3, 44), n: V3(26, 6, 43) };
const NR = 10, OUTDOOR = 8;
export const SHOPR = 9, SHOPB = [31.5, 39.62, -15.97, -3.23, 3.3];        // Abu al-Abd's, across the lane

// the grids: one per room, then the street
export function regions(ROOMS, H) {
  const list = [];
  for (const [id, r] of Object.entries(ROOMS)) {
    if (r.outdoor) continue;
    const inset = 0.24, min = V3(r.x0 + inset, 0.22, r.z0 + inset), max = V3(r.x1 - inset, H - 0.22, r.z1 - inset), n = V3(Math.max(3, Math.round((max.x - min.x) / 0.62) + 1), 4, Math.max(3, Math.round((max.z - min.z) / 0.62) + 1));
    list.push({ id, min, max, n, box: new THREE.Box3(V3(r.x0 + 0.08, 0, r.z0 + 0.08), V3(r.x1 - 0.08, H, r.z1 - 0.08)), eye: V3((r.x0 + r.x1) / 2, 1.45, (r.z0 + r.z1) / 2) });
  }
  list.push({ id: 'out', min: OUT.min, max: OUT.max, n: OUT.n, box: new THREE.Box3(V3(-60, -0.1, -80), V3(80, 60, 80)), eye: V3(25.6, 2.2, 5) });
  list.push({ id: 'shop', min: V3(31.9, 0.25, -15.3), max: V3(38.7, 3.0, -3.7), n: V3(11, 4, 18), box: new THREE.Box3(V3(31.55, 0, -15.95), V3(39.62, 3.3, -3.25)), eye: V3(34.6, 1.6, -8.6) });
  let x = 0; for (const r of list) { r.at = x; x += r.n.x; }
  list.size = V3(x, Math.max(...list.map((r) => r.n.y)), Math.max(...list.map((r) => r.n.z)));
  return list;
}

const blank3 = () => { const t = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
const blank2 = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; };
export const U = {
  giA: { value: blank3() }, giMap: { value: blank2() }, giSdf: { value: blank3() }, giSpec: { value: blank2() },
  giMin: { value: Array.from({ length: NR }, () => new THREE.Vector4()) }, giMax: { value: Array.from({ length: NR }, () => new THREE.Vector4()) }, giN: { value: Array.from({ length: NR }, () => V3(1, 1, 1)) },
  giB0: { value: Array.from({ length: NR }, () => V3()) }, giB1: { value: Array.from({ length: NR }, () => V3()) }, giEye: { value: Array.from({ length: NR }, () => V3()) },
  giLamp: { value: new Float32Array(NR) }, giDim: { value: V3(1, 1, 1) }, giK: { value: 0 }, giSpecK: { value: 0 }, giSpecDim: { value: new THREE.Vector2(1, 1) }, giSky: { value: [V3(), V3()] }, giFill: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 0, 1)) }, giTime: { value: 0 },
  giLeaf: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, giDoor: { value: new Float32Array(8) },      // where each leaf stands (hinge, tip) and how far open it is: js/doors.js
  giNoise: { value: blank2() }, giWet: { value: blank2() }, giWetBox: { value: new THREE.Vector4(0, 0, 1, 1) }, giWetK: { value: 0 },      // the shared noise picture; where the floor is wet (js/air.js)
  giMenA: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -90, 0, 0.1)) }, giMenB: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -89, 0, 0.1)) }, giMenN: { value: 0 }, giMenL: { value: new THREE.Vector4(0, -50, 0, 0) },      // the people near by, each a capsule from the feet to the head: they stand in the light
  giHaze: { value: [new THREE.Vector4(0.5, 0.6, 0.8, 40), new THREE.Vector4(0, 0, 0, 330)] }, giSun: { value: V3(0, 1, 0) },      // the air far off: its colour and where it starts, the sun's glow in it and how thick it is
};

const mipRow = []; { let y = 0; for (const s of SPEC.sizes) { mipRow.push(y); y += s + 2; } mipRow.push(y); }
export const SPEC_W = NR * (SPEC.size + 2), SPEC_H = mipRow[SPEC.mips];
export { mipRow };

const PARS = /* glsl */`
#define GI_NR ${NR}
uniform highp sampler3D giA; uniform highp sampler3D giSdf; uniform sampler2D giMap; uniform sampler2D giSpec;
uniform vec4 giMin[GI_NR]; uniform vec4 giMax[GI_NR]; uniform vec3 giN[GI_NR]; uniform vec3 giB0[GI_NR]; uniform vec3 giB1[GI_NR]; uniform vec3 giEye[GI_NR];
uniform float giLamp[GI_NR]; uniform vec3 giDim; uniform float giK; uniform float giSpecK; uniform vec2 giSpecDim; uniform vec3 giSky[2]; uniform vec4 giFill[GI_NR]; uniform vec4 giLeaf[8]; uniform float giDoor[8];
uniform sampler2D giNoise; uniform sampler2D giWet; uniform vec4 giWetBox; uniform float giWetK; uniform vec4 giHaze[2]; uniform vec3 giSun; uniform vec4 giMenA[6]; uniform vec4 giMenB[6]; uniform int giMenN; uniform vec4 giMenL; float giPool = 0.0;
struct GiSH { vec3 a; vec3 x; vec3 y; vec3 z; };
void giFetch( int r, vec3 p, float sec, float w, inout GiSH s ) {
  vec3 N = giN[ r ];
  vec3 g = clamp( ( p - giMin[ r ].xyz ) / ( giMax[ r ].xyz - giMin[ r ].xyz ), 0.0, 1.0 ) * ( N - 1.0 ) + 0.5;
  g.x += giMin[ r ].w; g.z += sec * giDim.z;
  vec3 k = vec3( 1.0 / giDim.x, 1.0 / giDim.y, 1.0 / ( giDim.z * 6.0 ) ), dz = vec3( 0.0, 0.0, giDim.z * k.z );
  g *= k;
  vec4 t0 = textureLod( giA, g, 0.0 ), t1 = textureLod( giA, g + dz, 0.0 ), t2 = textureLod( giA, g + dz * 2.0, 0.0 );
  s.a += w * t0.rgb; s.x += w * vec3( t0.a, t1.rg ); s.y += w * vec3( t1.ba, t2.r ); s.z += w * t2.gba;
}
void giRoom( int r, vec3 p, float w, inout GiSH s ) {
  if ( r == ${OUTDOOR} ) {        // past the edge of the street's grid: open sky over sunlit ground
    vec3 q = max( giMin[ r ].xyz - p, p - giMax[ r ].xyz ); float far = smoothstep( 0.0, 9.0, max( q.x, q.z ) );
    if ( far > 0.0 ) { s.a += w * far * ( giSky[ 0 ] + giSky[ 1 ] ) * 0.5; s.y += w * far * ( giSky[ 0 ] - giSky[ 1 ] ) * 0.75; w *= 1.0 - far; }
    if ( w <= 0.001 ) return;
  }
  // daylight a room has is lifted (an eye does that, a screen cannot), its far corners a little more
  float k = giFill[ r ].w; giFetch( r, p, 0.0, w * k * ( r == 8 ? 1.0 : 0.72 ), s ); if ( r != 8 ) s.a += w * giFill[ r ].rgb * 0.34;
  if ( giLamp[ r ] > 0.001 ) giFetch( r, p, 3.0, w * giLamp[ r ], s );
}
float giEval( float R0, vec3 L1, vec3 n ) {        // light from the brighter side, without going negative on the darker one
  vec3 R1 = 0.5 * L1; float l = length( R1 ); if ( R0 < 1e-5 ) return 0.0; l = min( l, R0 * 0.98 ); if ( l < 1e-5 ) return R0;
  float q = 0.5 * ( 1.0 + dot( n, normalize( R1 ) ) ), p = 1.0 + 2.0 * l / R0, a = ( 1.0 - l / R0 ) / ( 1.0 + l / R0 );
  return R0 * ( a + ( 1.0 - a ) * ( p + 1.0 ) * pow( max( q, 1e-4 ), p ) );
}
vec3 giWorld( vec3 viewP ) { return ( ( vec4( viewP, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz; }
float giDist( vec3 p ) {
  vec3 u = ( p - vec3( ${SDF.min.x.toFixed(2)}, ${SDF.min.y.toFixed(2)}, ${SDF.min.z.toFixed(2)} ) ) / vec3( ${SDF.n.map((n) => (n * SDF.cell).toFixed(3)).join(', ')} );
  if ( any( lessThan( u, vec3( 0.0 ) ) ) || any( greaterThan( u, vec3( 1.0 ) ) ) ) return 1.0;
  return textureLod( giSdf, u, 0.0 ).r;
}
float giOcclusion( vec3 p, vec3 n ) {
  if ( p.x < -0.2 || p.x > 22.2 || p.y > 3.2 || p.z < -0.2 || p.z > 12.2 ) return 1.0;
  float o = 0.0;
  // (the field is coarse: a flat wall must not count as shading itself, hence the slack)
  o += max( 0.0, 0.11 - giDist( p + n * 0.17 ) ) * 1.7; o += max( 0.0, 0.27 - giDist( p + n * 0.34 ) ) * 0.95; o += max( 0.0, 0.52 - giDist( p + n * 0.6 ) ) * 0.42; o += max( 0.0, 0.82 - giDist( p + n * 0.9 ) ) * 0.2;
  return exp( -2.4 * o );
}
// From a lamp in one room to a spot in the next: by the hole in the wall between them, in the shape of that hole, its edge as soft
// as the lamp is wide. (The table: from, to, where the wall stands, and what it is: 1 door, 2 arch, 3 window, 4 bathroom window, +128 along x.)
float giHole( int k, vec3 L, vec3 P, inout float tg ) {
  vec4 a = texelFetch( giMap, ivec2( k * 2, ${MAP.h - 1} ), 0 ) * 255.0, b = texelFetch( giMap, ivec2( k * 2 + 1, ${MAP.h - 1} ), 0 ) * 255.0; if ( b.b < 0.5 ) return 0.0;
  vec3 g = vec3( a.r * 256.0 + a.g, a.b * 256.0 + a.a, b.r * 256.0 + b.g ) / 2048.0; bool ax = b.b > 127.5; float kind = ax ? b.b - 128.0 : b.b;
  vec2 h = kind < 1.5 ? vec2( -9.0, 2.05 ) : kind < 2.5 ? vec2( -9.0, 2.3 ) : kind < 3.5 ? vec2( 0.97, 2.18 ) : vec2( 1.67, 2.13 );
  float l = ax ? L.z : L.x, d = ( ax ? P.z : P.x ) - l; if ( abs( d ) < 1e-3 ) return 0.0;
  vec2 t = clamp( ( g.z + vec2( -0.08, 0.08 ) - l ) / d, 0.0, 1.0 ), s = 0.015 + 0.17 * ( 1.0 - t ), y = L.y + ( P.y - L.y ) * t, u = ax ? L.x + ( P.x - L.x ) * t : L.z + ( P.z - L.z ) * t;
  vec2 m = smoothstep( - s, s, u - g.x ) * smoothstep( - s, s, g.y - u ) * smoothstep( - s, s, y - h.x ) * smoothstep( - s, s, h.y - y );
  tg = ( 1.0 - 0.5 * ( t.x + t.y ) ) * distance( L, P ); return min( m.x, m.y ) * ( kind > 2.5 ? 0.7 : 1.0 );
}
float giThrough( int a, int b, vec3 Lw, vec3 Pw, inout float tg ) {
  int lo = min( a, b ), hi = max( a, b ), k = -1;
  if ( hi > ${OUTDOOR} ) return 1.0;
  if ( hi == ${OUTDOOR} ) k = lo == 4 ? 6 : 10 + lo * 2 + ( Pw.z < 0.0 || Pw.z > 12.0 ? 0 : 1 );      // (a window in a long wall, or in a short one)
  else if ( lo < 4 ) k = hi == 4 ? lo : -1; else if ( lo == 4 ) k = hi == 5 ? 4 : hi == 6 ? 7 : 8; else if ( lo == 5 ) k = hi == 6 ? 5 : -1; else k = 9;
  if ( k < 0 || ( k < 7 && giDoor[ k ] < 0.004 ) ) return 0.0;
  float m = giHole( k, Lw, Pw, tg ); if ( k > 6 || m < 0.003 ) return m;
  // past the edge of its leaf
  vec2 L = Lw.xz, P = Pw.xz, A = giLeaf[ k ].xy, e = giLeaf[ k ].zw - A, d = P - L, r = A - L; float q = d.x * e.y - d.y * e.x; if ( abs( q ) < 1e-5 ) return m * giDoor[ k ];
  float s = ( r.x * e.y - r.y * e.x ) / q, t = ( r.x * d.y - r.y * d.x ) / q; if ( s < 0.0 || s > 1.0 ) return m;
  return m * max( smoothstep( 1.0, 1.0 + 0.05 + 0.3 * ( 1.0 - s ), t ), 1.0 - smoothstep( -0.05, 0.0, t ) );
}
// how much of a lamp reaches p: walk towards it through the distance field
float giLampShadow( vec3 p, vec3 l, vec3 n ) {
  bool away = p.x < -0.2 || p.x > 22.2 || p.y > 3.0 || p.z < -0.2 || p.z > 12.2;      // (in the street, on the roof: a lamp in the house shows there by its window and no other way)
  vec2 ms = vec2( ${(MAP.w * MAP.cell).toFixed(2)}, ${(MAP.h * MAP.cell).toFixed(2)} ), mo = vec2( ${MAP.x0.toFixed(1)}, ${MAP.z0.toFixed(1)} );
  int la = int( texture2D( giMap, ( l.xz - mo ) / ms ).r * 255.0 + 0.5 ), pa = away ? ${OUTDOOR} : int( texture2D( giMap, ( ( p + n * 0.05 ).xz - mo ) / ms ).r * 255.0 + 0.5 ); float door = 1.0, tg = -9.0;
  if ( la != pa ) door = giThrough( la, pa, l, p, tg );
  if ( ! away && door > 0.003 ) {
    // (starting clear of the surface itself, which the coarse field cannot tell from something standing on it; the lamp is a
    // wide frosted bowl, so what it throws is wide and soft too)
    p += n * 0.09; vec3 d = l - p; float L = length( d ), s = 1.0; d /= L;
    float end = tg > 0.0 ? tg - 0.45 : L - 0.45, up = max( dot( d, n ), 0.02 ), t = max( 0.2, min( 0.2 / up, end * 0.75 ) );      // (as far as the hole in the wall: its frame is worked out above)
    for ( int i = 0; i < GI_STEPS; i ++ ) {
      if ( t >= end || s < 0.04 ) break; float h = giDist( p + d * t ), w = tg > 0.0 ? 0.06 + 0.2 * t / L : 0.07 + 0.34 * t * ( 1.0 - t / L );
      s = min( s, ( h + 0.05 ) / min( w, ( 0.09 + t * up ) * 0.6 ) ); t += clamp( h * 0.55, 0.09, 0.45 );
    }
    s = clamp( s, 0.0, 1.0 ); s = s * s * ( 3.0 - 2.0 * s );
    door *= la != pa ? s : mix( mix( 0.72, 0.16, smoothstep( 0.35, 0.9, n.y ) ), 1.0, s );      // (in the lamp's own room walls and ceilings only hint at it: there the coarse field shows)
  }
  return door;
}
void giWhere( vec3 p, vec3 n, out int a, out int b, out float w ) {
  a = ${OUTDOOR}; b = ${OUTDOOR}; w = 0.0;
  vec3 q = p + n * 0.06;
  if ( q.x > 31.2 && q.x < 39.7 && q.z > -16.0 && q.z < -3.2 && q.y < 3.32 && q.y > -0.05 ) { b = 9; w = smoothstep( 31.2, 32.0, q.x ); if ( w > 0.98 ) { a = 9; w = 0.0; } return; }
  if ( q.y > 3.0 ) return;
  vec2 u = ( q.xz - vec2( ${MAP.x0.toFixed(1)}, ${MAP.z0.toFixed(1)} ) ) / vec2( ${(MAP.w * MAP.cell).toFixed(2)}, ${(MAP.h * MAP.cell).toFixed(2)} );
  if ( u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > ${(1 - 1 / MAP.h).toFixed(5)} ) return;
  vec4 m = texture2D( giMap, u ) * 255.0; a = int( m.r + 0.5 ); b = int( m.g + 0.5 ); int dn = int( m.a + 0.5 );
  w = q.y < ( dn > 0 ? 2.1 : 2.32 ) ? m.b / 255.0 : 0.0;      // (over the doorway there is wall: a ceiling knows nothing of the next room)
  if ( dn > 0 ) w *= giDoor[ dn - 1 ];
}
vec2 giOct( vec3 d ) { d /= abs( d.x ) + abs( d.y ) + abs( d.z ); vec2 e = d.y >= 0.0 ? d.xz : ( 1.0 - abs( d.zx ) ) * vec2( d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0 ); return e * 0.5 + 0.5; }
vec3 giSpecTap( int layer, vec2 uv, float mip, float lamp ) {
  float S = mip < 0.5 ? ${SPEC.sizes[0]}.0 : mip < 1.5 ? ${SPEC.sizes[1]}.0 : mip < 2.5 ? ${SPEC.sizes[2]}.0 : 16.0;
  float Y = mip < 0.5 ? ${mipRow[0]}.0 : mip < 1.5 ? ${mipRow[1]}.0 : mip < 2.5 ? ${mipRow[2]}.0 : mip < 3.5 ? ${mipRow[3]}.0 : ${mipRow[4]}.0;
  vec2 px = vec2( float( layer ) * ${(SPEC.size + 2).toFixed(1)} + 1.0, Y + 1.0 ) + uv * S;
  vec3 c = texture2D( giSpec, vec2( px.x, px.y ) / giSpecDim ).rgb * giFill[ layer ].w;
  if ( lamp > 0.001 ) c += lamp * texture2D( giSpec, vec2( px.x, px.y + ${SPEC_H.toFixed(1)} ) / giSpecDim ).rgb;
  return c;
}
vec3 giRadiance( int r, vec3 p, vec3 dir, float rough ) {
  if ( r != ${OUTDOOR} ) {        // the room is a box round the place its picture was taken from: aim at where the ray meets it
    vec3 inv = 1.0 / ( dir + step( abs( dir ), vec3( 1e-5 ) ) * 1e-4 ), t1 = ( giB0[ r ] - p ) * inv, t2 = ( giB1[ r ] - p ) * inv, tm = max( t1, t2 );
    float t = max( 0.0, min( tm.x, min( tm.y, tm.z ) ) ); dir = normalize( p + dir * t - giEye[ r ] );
  }
  vec2 uv = giOct( dir ); float l = clamp( sqrt( rough ) * 1.25 - 0.12, 0.0, 1.0 ) * ${(SPEC.mips - 1).toFixed(1)}, f = floor( l ), lamp = giLamp[ r ];
  return mix( giSpecTap( r, uv, f, lamp ), giSpecTap( r, uv, min( f + 1.0, ${(SPEC.mips - 1).toFixed(1)} ), lamp ), l - f );
}
// how much of the light coming from d (up to tmax away) gets past the people: k is how hard their edges are
float giMenShade( vec3 p, vec3 d, float k, float tmax ) {
  float s = 1.0;
  for ( int i = 0; i < GI_MEN; i ++ ) {      // (nothing that branches in here, and never called from inside another loop: Windows' shader compiler chokes on it)
    vec3 a = giMenA[ i ].xyz, ba = giMenB[ i ].xyz - a, oa = p - a;
    float od = dot( oa, d ), db = dot( d, ba ), bb = dot( ba, ba ), ob = dot( oa, ba ), q = max( bb - db * db, 1e-4 ), u = clamp( ( ob - od * db ) / q, 0.0, 1.0 ), t = max( u * db - od, 1e-3 );
    float h = length( oa + d * t - ba * u ) - mix( giMenA[ i ].w, giMenB[ i ].w, u ), v = clamp( k * h / t + 0.5, 0.0, 1.0 );
    s = min( s, mix( 1.0, v * v * ( 3.0 - 2.0 * v ), smoothstep( tmax, tmax * 0.25, t ) * step( 0.002, t ) ) );
  }
  return s;
}
// What a plain surface does not do with light, by a word in the material's defines:
//   THIN k   cloth, leaves, a lampshade: light from behind comes through      SKIN k   it goes in, wanders and comes out red a little past the edge of the shade
//   COAT k   a hard clear skin over the colour (a washed car on a phone)      GRAIN k  no wall is one flat colour
#if defined( THIN ) || defined( SKIN ) || defined( COAT )
#define GI_EXTRA giExtra( directLight, geometryNormal, geometryViewDir, material.diffuseContribution, reflectedLight );
#endif
#ifndef THIN_TINT
#define THIN_TINT vec3( 1.0 )
#endif
#if defined( THIN )
#define GI_BACK -1.0
#elif defined( SKIN )
#define GI_BACK -0.4
#else
#define GI_BACK 0.0
#endif
#if defined( THIN ) || defined( SKIN ) || defined( COAT )
void giExtra( const in IncidentLight L, const in vec3 N, const in vec3 V, const in vec3 dc, inout ReflectedLight R ) {
  float nl = dot( N, L.direction );
  #ifdef THIN
  R.directDiffuse += L.color * dc * THIN_TINT * RECIPROCAL_PI * THIN * ( max( -nl, 0.0 ) + 0.9 * pow( max( dot( -L.direction, V ), 0.0 ), 5.0 ) * smoothstep( -0.05, 0.2, -nl ) );
  #endif
  #ifdef SKIN
  vec3 w = vec3( 0.40, 0.15, 0.08 ), k = max( max( ( nl + w ) / ( 1.0 + w ), 0.0 ) / ( 1.0 + w ) - max( nl, 0.0 ), 0.0 );
  R.directDiffuse += L.color * dc * RECIPROCAL_PI * k * vec3( 1.0, 0.55, 0.4 ) * SKIN;
  #endif
  #ifdef COAT
  R.directSpecular += L.color * max( nl, 0.0 ) * pow( max( dot( N, normalize( L.direction + V ) ), 0.0 ), 1400.0 ) * 9.0 * COAT;
  #endif
}
#endif
`;
const MAIN = /* glsl */`
#if defined( RE_IndirectDiffuse ) && defined( STANDARD )
  if ( giK > 0.0 ) {
    vec3 giP = giWorld( geometryPosition ), giNv = normalize( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz );
    #ifdef DOUBLE_SIDED
    vec3 giNg = giNv;
    #else
    vec3 giNg = normalize( ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz );
    #endif
    int giRa, giRb; float giW; giWhere( giP, giNg, giRa, giRb, giW );
    GiSH giS = GiSH( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
    vec3 giQ = giP + giNg * 0.12;
    giRoom( giRa, giQ, 1.0 - giW, giS ); if ( giW > 0.003 ) giRoom( giRb, giQ, giW, giS );
    vec3 giE = max( vec3( giEval( giS.a.r, vec3( giS.x.r, giS.y.r, giS.z.r ), giNv ), giEval( giS.a.g, vec3( giS.x.g, giS.y.g, giS.z.g ), giNv ), giEval( giS.a.b, vec3( giS.x.b, giS.y.b, giS.z.b ), giNv ) ), 0.0 );
    if ( giRa < 8 ) giE = mix( dot( giE, vec3( 0.2126, 0.7152, 0.0722 ) ) * vec3( 1.035, 1.0, 0.925 ), giE, 0.45 );        // (an eye gets used to a red carpet's glow on the walls; a picture shows it as paint)
    if ( giRa < 8 ) giE = mix( giE, max( giS.a, vec3( 0.0 ) ), 0.42 );        // (paint and people scatter more than the bake knows: no wall goes brown while its neighbour is cream)
    #ifdef THIN
    giE += THIN_TINT * THIN * 0.85 * max( vec3( giEval( giS.a.r, vec3( giS.x.r, giS.y.r, giS.z.r ), -giNv ), giEval( giS.a.g, vec3( giS.x.g, giS.y.g, giS.z.g ), -giNv ), giEval( giS.a.b, vec3( giS.x.b, giS.y.b, giS.z.b ), -giNv ) ), 0.0 );
    #endif
    #ifndef PERSON
    if ( giMenN > 0 ) {      // somebody between this spot and the side the light mostly comes from
      const vec3 lu = vec3( 0.3, 0.59, 0.11 ); vec3 gd = vec3( dot( giS.x, lu ), dot( giS.y, lu ), dot( giS.z, lu ) ); float gl = length( gd ), side = clamp( gl / max( dot( giS.a, lu ), 1e-4 ) * 0.8, 0.0, 1.0 );
      vec3 dd = gd / max( gl, 1e-5 ); dd = normalize( dd + giNg * max( 0.0, 0.35 - dot( dd, giNg ) ) );
      giE *= mix( 1.0, giMenShade( giP + giNg * 0.02, dd, 1.6, 2.6 ), 0.42 + 0.33 * side );
    }
    #endif
    float giO = giOcclusion( giP, giNg );
    // light in a corner has bounced off the corner: keep a little of the surface's own colour in the dark
    vec3 giOc = mix( vec3( giO ), vec3( 1.0 ), diffuseColor.rgb * 0.35 * ( 1.0 - giO ) );
    iblIrradiance += giE * giOc * PI * giK;
    #ifdef RE_IndirectSpecular
    vec3 giV = normalize( ( vec4( geometryViewDir, 0.0 ) * viewMatrix ).xyz ), giRf = reflect( -giV, giNv );
    float giSO = clamp( pow( clamp( dot( giNv, giV ), 0.0, 1.0 ) + giO, exp2( -16.0 * material.roughness - 1.0 ) ) - 1.0 + giO, 0.0, 1.0 );
    #ifndef THIN
    radiance += giRadiance( giRa, giP, normalize( mix( giRf, giNv, material.roughness * material.roughness * 0.6 ) ), material.roughness ) * giSO * giSpecK * ( 1.0 + 1.3 * giPool );
    #endif
    #ifdef COAT
    reflectedLight.indirectSpecular += giRadiance( giRa, giP, reflect( -giV, giNg ), 0.03 ) * ( 0.045 + 0.955 * pow( 1.0 - clamp( dot( giNg, giV ), 0.0, 1.0 ), 5.0 ) ) * giSO * giSpecK * COAT;
    #endif
    #ifdef USE_CLEARCOAT
    clearcoatRadiance += giRadiance( giRa, giP, reflect( -giV, giNg ), material.clearcoatRoughness ) * giSO * giSpecK;
    #endif
    #endif
  }
#endif
`;

// before the light is worked out: plaster and tiles that are not one flat colour, and a floor somebody has spilt water on
const SURFACE = /* glsl */`
#ifdef STANDARD
{
  #ifdef GRAIN
  vec3 gP = giWorld( - vViewPosition ), gN = abs( ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz ); vec2 gU = gN.y > 0.6 ? gP.xz : gN.x > 0.6 ? gP.zy : gP.xy;
  float gG = ( texture2D( giNoise, gU * 0.11 ).b * 0.62 + texture2D( giNoise, gU * 0.53 + 0.37 ).b * 0.38 - 0.5 ) * GRAIN;
  diffuseColor.rgb *= 1.0 + gG; roughnessFactor = clamp( roughnessFactor * ( 1.0 - gG * 1.6 ), 0.03, 1.0 );
  #endif
  #ifndef NOWET
  if ( giWetK > 0.0 ) {
    vec3 wP = giWorld( - vViewPosition ); vec2 wU = ( wP.xz - giWetBox.xy ) * giWetBox.zw;
    if ( wP.y < 0.17 && wP.y > -0.25 && wU.x > 0.0 && wU.y > 0.0 && wU.x < 1.0 && wU.y < 1.0 ) {
      float wR = step( 0.7, ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).y ), wQ = texture2D( giWet, wU ).r, wN = ( texture2D( giNoise, wP.xz * 0.45 ).b - 0.5 ) * 0.6 + ( texture2D( giNoise, wP.xz * 1.9 ).b - 0.5 ) * 0.22, wM = smoothstep( 0.44, 0.53, wQ + wN ) * wR, wD = smoothstep( 0.05, 0.4, wQ + wN * 0.35 ) * wR;
      #ifdef SOAK
      wM = 0.0; wD *= 0.85;      // (wool drinks it)
      #endif
      // damp stone goes dark; where the water stands it is a mirror with a rounded lip
      diffuseColor.rgb *= 1.0 - 0.52 * wD - 0.1 * wM; roughnessFactor = mix( mix( roughnessFactor, roughnessFactor * 0.6, wD ), 0.045, wM ); normal = normalize( mix( normal, nonPerturbedNormal, wM * 0.97 ) - vec3( dFdx( wM ), dFdy( wM ), 0.0 ) * 1.6 ); giPool = wM;
    }
  }
  #endif
}
#endif
`;
// the air between here and there: thin and blue far away, warm towards the sun, thinner up high
const HAZE = /* glsl */`
#if defined( USE_FOG ) && defined( STANDARD )
{
  vec3 hP = giWorld( - vViewPosition ), hD = hP - cameraPosition; float hL = length( hD ); hD /= max( hL, 1e-3 );
  float hF = max( hL - giHaze[ 0 ].w, 0.0 ) / giHaze[ 1 ].w * mix( 1.0, 0.62, clamp( hP.y / 60.0, 0.0, 1.0 ) ), hS = max( dot( hD, giSun ), 0.0 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, giHaze[ 0 ].rgb + giHaze[ 1 ].rgb * ( 0.35 * pow( hS, 3.0 ) + pow( hS, 14.0 ) ), 1.0 - exp( - pow( hF, 1.35 ) ) );
}
#endif
`;

// Every standard material goes through here (the ones with a shader patch of their own call it first: outfit.js, city.js).
// Smoothed edges work a sliver out at the middle of the pixel, even where that lies past the sliver, and past a closed door is the
// lit room behind it: sparks along every moulding. "centroid" keeps each value inside its own shape.
const IN = 'varying vec3 vViewPosition;';
export function patch(sh) { for (const k of Object.keys(U)) sh.uniforms[k] = U[k]; for (const s of ['vertexShader', 'fragmentShader']) sh[s] = sh[s].replace(IN, 'centroid ' + IN); }
export let steps = 10;
let installed = false;
export function install(low) {
  if (installed) return; installed = true;
  const C = THREE.ShaderChunk; steps = low ? 6 : 16;
  for (const k of ['color_pars', 'normal_pars', 'shadowmap_pars']) for (const s of ['_vertex', '_fragment']) C[k + s] = C[k + s].replace(/varying (vec[34]) /g, 'centroid varying $1 ');
  C.lights_pars_begin += `\n#ifdef STANDARD\n#define GI_STEPS ${steps}\n#define GI_MEN ${low ? 4 : 6}\n${PARS}\n#endif\n#ifndef GI_EXTRA\n#define GI_EXTRA\n#endif\n#ifndef GI_BACK\n#define GI_BACK 0.0\n#endif\n`;
  C.lights_fragment_begin = C.lights_fragment_begin.replaceAll("directLight.visible && receiveShadow", "directLight.visible");      // (everything stands in the shade of the walls, people too)
  C.lights_fragment_maps += MAIN;
  C.lights_physical_fragment = SURFACE + C.lights_physical_fragment;
  C.opaque_fragment += HAZE; C.fog_fragment = `#ifndef STANDARD\n${C.fog_fragment}\n#endif`;
  // The lamps in one plain loop (written out light by light, this takes Windows' shader compiler half a minute), and the
  // walk through the distance field only for those that reach this far.
  const b = C.lights_fragment_begin, p0 = b.indexOf('PointLight pointLight;'), p1 = b.indexOf('#pragma unroll_loop_end', p0) + '#pragma unroll_loop_end'.length;
  C.lights_fragment_begin = b.slice(0, p0) + `PointLight pointLight;
	#ifdef STANDARD
	vec3 giLp = giWorld( geometryPosition ), giLn = normalize( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz );
	#ifndef PERSON
	float giMenS = 1.0;      // (people under the lamp of the room you are in)
	if ( giMenN > 0 && giMenL.w > 0.0 ) { vec3 giTo = giMenL.xyz - giLp; float giLen = length( giTo ); giMenS = mix( 0.25, 1.0, giMenShade( giLp + giLn * 0.02, giTo / giLen, 4.0, giLen ) ); }
	#endif
	#endif
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		if ( ! directLight.visible || dot( geometryNormal, directLight.direction ) <= GI_BACK || directLight.color.r + directLight.color.g + directLight.color.b < 0.002 ) continue;
		#ifdef STANDARD
		if ( giK > 0.0 && pointLight.distance > 7.5 ) {
			vec3 giLw = giWorld( pointLight.position ); directLight.color *= giLampShadow( giLp, giLw, giLn );
			#ifndef PERSON
			directLight.color *= mix( 1.0, giMenS, step( dot( giLw - giMenL.xyz, giLw - giMenL.xyz ), 0.04 ) );
			#endif
		}
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		GI_EXTRA
	}` + b.slice(p1).replaceAll('geometryClearcoatNormal, material, reflectedLight );', 'geometryClearcoatNormal, material, reflectedLight );\n\t\tGI_EXTRA');
  THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (sh) { patch(sh); };
}

// ---------- reading the baked files ----------
const VER = (import.meta.url.match(/\/js-(\w+)\//) || [])[1];      // (published copies: tools/build_public.py)
async function inflate(url) {
  const r = await fetch(VER ? url + '?v=' + VER : url); if (!r.ok) throw new Error(url);
  return new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}
const half = THREE.DataUtils.toHalfFloat;
export class GI {
  constructor(world, ROOMS, H) {
    this.w = world; this.R = regions(ROOMS, H); this.ready = false; this.tod = null; this.data = {}; this.spec = {};
    this.R.forEach((r, i) => { U.giMin.value[i].set(r.min.x, r.min.y, r.min.z, r.at); U.giMax.value[i].set(r.max.x, r.max.y, r.max.z, 0); U.giN.value[i].copy(r.n); U.giB0.value[i].copy(r.box.min); U.giB1.value[i].copy(r.box.max); U.giEye.value[i].copy(r.eye); });
    U.giDim.value.copy(this.R.size);
    this.plan(ROOMS);
    this.want = new Float32Array(NR);
  }
  get sec() { const s = this.R.size; return s.x * s.y * s.z; }       // texels in one section of the atlas
  // the plan of the house: the room each spot belongs to, and through a doorway how far into the next one
  plan(ROOMS) {
    const d = new Uint8Array(MAP.w * MAP.h * 4), ids = this.R.map((r) => r.id), at = (x, z) => { for (const [id, r] of Object.entries(ROOMS)) if (!r.outdoor && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return ids.indexOf(id); return OUTDOOR; };
    for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const x = MAP.x0 + (i + 0.5) * MAP.cell, z = MAP.z0 + (j + 0.5) * MAP.cell, o = (j * MAP.w + i) * 4; d[o] = d[o + 1] = at(x, z); }
    const D = 0.7;
    for (const g of this.w.openings || []) {
      const dn = this.w.doors.findIndex((q) => q.alongX === g.alongX && Math.abs((g.alongX ? q.z : q.x) - g.at) < 0.1 && Math.abs((g.alongX ? q.x : q.z) - (g.a + g.b) / 2) < 0.1) + 1;
      const n = Math.ceil(D / MAP.cell), a0 = Math.round((g.a - (g.alongX ? MAP.x0 : MAP.z0)) / MAP.cell), a1 = Math.round((g.b - (g.alongX ? MAP.x0 : MAP.z0)) / MAP.cell), c = (g.at - (g.alongX ? MAP.z0 : MAP.x0)) / MAP.cell;
      for (let u = a0; u < a1; u++) for (let k = -n; k < n; k++) {
        const v = Math.floor(c) + k, i = g.alongX ? u : v, j = g.alongX ? v : u; if (i < 0 || j < 0 || i >= MAP.w || j >= MAP.h) continue;
        const s = (v + 0.5 - c) * MAP.cell, x = g.alongX ? MAP.x0 + (u + 0.5) * MAP.cell : g.at, z = g.alongX ? g.at : MAP.z0 + (u + 0.5) * MAP.cell, e = s > 0 ? -0.2 : 0.2;
        const other = g.alongX ? at(x, z + e) : at(x + e, z), t = Math.max(0, 1 - Math.abs(s) / D), o = (j * MAP.w + i) * 4;
        d[o + 1] = other; d[o + 2] = Math.round(127.5 * t * t * (3 - 2 * t)); d[o + 3] = dn;
      }
    }
    // the table of holes in the walls: doors in their own order, 7 to 9 the arches, from 10 two windows for each room (along x, along z)
    const row = (MAP.h - 1) * MAP.w * 4, q = (v) => Math.round(v * 2048), hole = (k, alongX, a, b, w, kind) => { d.set([q(a) >> 8, q(a) & 255, q(b) >> 8, q(b) & 255, q(w) >> 8, q(w) & 255, kind + (alongX ? 128 : 0), 255], row + k * 8); };
    d.fill(0, row); for (const g of this.w.openings || []) {
      const i = this.w.doors.findIndex((o) => o.alongX === g.alongX && Math.abs((g.alongX ? o.z : o.x) - g.at) < 0.1 && Math.abs((g.alongX ? o.x : o.z) - (g.a + g.b) / 2) < 0.1), m = (g.a + g.b) / 2, [r0, r1] = [-0.2, 0.2].map((e) => (g.alongX ? at(m, g.at + e) : at(g.at + e, m))).sort((x, y) => x - y);
      if (i >= 0) hole(i, g.alongX, g.a, g.b, g.at, 1); else hole(r0 === 4 ? (r1 === 6 ? 7 : 8) : 9, g.alongX, g.a, g.b, g.at, 2);
    }
    for (const p of this.w.windows || []) { const g = p.userData.w; if (!g) continue; const m = (g.a + g.b) / 2, r = g.alongX ? at(m, g.at + g.inn * 0.2) : at(g.at + g.inn * 0.2, m); if (r < OUTDOOR) hole(10 + r * 2 + (g.alongX ? 0 : 1), g.alongX, g.a, g.b, g.at, g.y0 > 1.3 ? 4 : 3); }
    const t = new THREE.DataTexture(d, MAP.w, MAP.h); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; U.giMap.value = t; this.planData = d;
  }
  async load() {
    const [sdf, lamp, lampS, ...rest] = await Promise.all([inflate(BASE + 'assets/gi/sdf.bin'), inflate(BASE + 'assets/gi/lamp.bin'), inflate(BASE + 'assets/gi/lamp_s.bin'), ...TODS.flatMap((t) => [inflate(BASE + `assets/gi/${t}.bin`), inflate(BASE + `assets/gi/${t}_s.bin`)])]);
    this.setSdf(new Uint8Array(sdf));
    this.data.lamp = new Uint16Array(lamp); this.spec.lamp = new Uint8Array(lampS);
    TODS.forEach((t, i) => { this.data[t] = new Uint16Array(rest[i * 2]); this.spec[t] = new Uint8Array(rest[i * 2 + 1]); });
    if (TODS.some((t) => this.data[t].length !== this.sec * 12) || this.data.lamp.length !== this.sec * 12 || this.spec.lamp.length !== SPEC_W * SPEC_H * 4) throw new Error('baked for another plan');
    this.ready = true;
  }
  setSdf(u8) { const t = new THREE.Data3DTexture(u8, ...SDF.n); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.giSdf.value = t; this.sdf = u8; }
  // RGBE bytes -> half floats (they filter smoothly)
  decode(u8, out, o) { for (let i = 0; i < u8.length; i += 4) { const e = u8[i + 3] ? 2 ** (u8[i + 3] - 136) : 0; out[o + i] = half(u8[i] * e); out[o + i + 1] = half(u8[i + 1] * e); out[o + i + 2] = half(u8[i + 2] * e); out[o + i + 3] = 15360; } }
  // the open sky above and the lit ground below, for what stands outside the grids
  open(T) { const s = new THREE.Vector3(...T.sun).normalize(), v = (c) => V3(c.r, c.g, c.b), up = v(T.hor).lerp(v(T.top), 0.55), g = v(T.sunC).multiplyScalar(T.sunI * Math.max(0.1, s.y) * 0.3 / Math.PI).add(up.clone().multiplyScalar(0.25)); U.giSky.value = [up, g]; }
  setTime(tod) {
    if (!this.ready || this.tod === tod) return; this.tod = tod;
    const S = this.R.size, n = this.sec * 4 * 3;
    if (!this.atlas) {
      this.atlas = new Uint16Array(n * 2); this.atlas.set(this.data.lamp, n);
      const t = this.tex = new THREE.Data3DTexture(this.atlas, S.x, S.y, S.z * 6); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; U.giA.value = t;
      this.specA = new Uint16Array(SPEC_W * SPEC_H * 4 * 2); this.decode(this.spec.lamp, this.specA, SPEC_W * SPEC_H * 4);
      const s = this.stex = new THREE.DataTexture(this.specA, SPEC_W, SPEC_H * 2, THREE.RGBAFormat, THREE.HalfFloatType); s.minFilter = s.magFilter = THREE.LinearFilter; U.giSpec.value = s; U.giSpecDim.value.set(SPEC_W, SPEC_H * 2);
    }
    this.atlas.set(this.data[tod], 0); this.tex.needsUpdate = true;
    this.decode(this.spec[tod], this.specA, 0); this.stex.needsUpdate = true;
    this.level = null; const f = THREE.DataUtils.fromHalfFloat;
    // a spot in the street that something was standing on when the light was measured: taken from the ones round it
    { const r = this.R[OUTDOOR], H = THREE.DataUtils.toHalfFloat, at = (x, y, z, k) => (((k * S.z + z) * S.y + y) * S.x + r.at + x) * 4, L = (x, y, z) => { const o = at(x, y, z, 0); return 0.3 * f(this.atlas[o]) + 0.59 * f(this.atlas[o + 1]) + 0.11 * f(this.atlas[o + 2]); };
      const bad = []; for (let y = 0; y < Math.min(2, r.n.y); y++) for (let z = 1; z < r.n.z - 1; z++) for (let x = 1; x < r.n.x - 1; x++) { const N = [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]], v = N.map(([a, b]) => L(a, y, b)).sort((a, b) => a - b); if (L(x, y, z) < 0.3 * v[1]) bad.push([x, y, z, N.filter(([a, b]) => L(a, y, b) >= v[1])]); }
      for (const [x, y, z, N] of bad) for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) this.atlas[at(x, y, z, k) + c] = H(N.reduce((s, [a, b]) => s + f(this.atlas[at(a, y, b, k) + c]), 0) / N.length); }
    this.R.forEach((r, i) => {
      const c = [0, 0, 0]; let n2 = 0, lg = 0; for (let z = 0; z < r.n.z; z++) for (let y = 0; y < r.n.y; y++) for (let x = 0; x < r.n.x; x++) { const o = ((z * S.y + y) * S.x + r.at + x) * 4; for (let k = 0; k < 3; k++) c[k] += f(this.atlas[o + k]); lg += Math.log(1e-4 + 0.3 * f(this.atlas[o]) + 0.59 * f(this.atlas[o + 1]) + 0.11 * f(this.atlas[o + 2])); n2++; }
      const a = Math.exp(lg / n2),      // (the middling corner of the room, not the blaze at its window)
        dark = tod === 'night' ? 0.012 : tod === 'evening' ? 0.15 : 0.27, g = i >= OUTDOOR ? 1 : Math.min(40, Math.max(1, Math.pow(dark / Math.max(a, 1e-5), 0.75)));
      const m = (c[0] + c[1] + c[2]) / 3; U.giFill.value[i].set(...c.map((v) => (v * 0.55 + m * 0.45) / n2 * g), g);      // (the eye takes most of the yellow out of a yellow room)
    });
    U.giK.value = 1; U.giSpecK.value = 1;
  }
  // the ceiling lamps that are on fill their own room with what they bounce
  update(dt, w) {
    U.giTime.value += dt;
    const L = U.giLamp.value;
    this.R.forEach((r, i) => { const d = w.devices['light_' + r.id], to = i === OUTDOOR ? 0 : d && d.on ? w.lampK || 1 : 0; L[i] += (to - L[i]) * Math.min(1, dt * 9); });
  }
  // how bright it is where the camera stands (for the eye to get used to)
  brightness(p) {
    if (!this.ready || !this.atlas) return 0.5;
    let r = OUTDOOR; if (p.x > 31.5 && p.x < 39.6 && p.z > -16 && p.z < -3.2 && p.y < 3.3) r = SHOPR; else if (p.y < 3) { const i = Math.floor((p.x - MAP.x0) / MAP.cell), j = Math.floor((p.z - MAP.z0) / MAP.cell); if (i >= 0 && j >= 0 && i < MAP.w && j < MAP.h) r = this.planData[(j * MAP.w + i) * 4]; }
    const f = THREE.DataUtils.fromHalfFloat, S = this.R.size, g = this.R[r];
    if (!this.level) this.level = {}; const key = r + (r === OUTDOOR ? '' : '|' + Math.round(U.giLamp.value[r] * 4));
    if (this.level[key] == null) {
      const s = []; let c = 0; const add = (sec, k) => { c = 0; for (let z = 0; z < g.n.z; z++) for (let y = 0; y < Math.min(3, g.n.y); y++) for (let x = 0; x < g.n.x; x++) { const o = ((sec * S.z + z) * S.y * S.x + y * S.x + g.at + x) * 4; s[c] = (s[c] || 0) + k * (0.3 * f(this.atlas[o]) + 0.59 * f(this.atlas[o + 1]) + 0.11 * f(this.atlas[o + 2])); c++; } };
      add(0, U.giFill.value[r].w); if (U.giLamp.value[r] > 0.02) add(3, U.giLamp.value[r]); this.level[key] = Math.exp(s.reduce((a, v) => a + Math.log(1e-4 + v), 0) / s.length);
    }
    return this.level[key];
  }
}
