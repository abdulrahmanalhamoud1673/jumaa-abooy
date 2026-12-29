// Behind the first screen: one shot, no cut. Down over the roofs past the minaret, along the lane by Abu al-Abd's, over the wall,
// in at the kitchen window, and it ends on him, standing in the living room with the whole family lined up, waiting for you.
import * as THREE from 'three';

const K = [       // seconds, where the eye is, what it looks at
  [0, [66, 44, -86], [14, 10, -40]], [4.5, [43, 37, -70], [15, 13, -40]], [8.5, [30, 26, -52], [18, 9, -28]], [12, [27.5, 11.5, -31], [30, 3.2, -9]], [15, [25.9, 4.6, -17], [31.5, 2.2, -8]],
  [18, [25.3, 2.1, -6.5], [27.5, 1.7, 2]], [20.4, [24.9, 1.9, 0.6], [22.2, 1.7, 6.2]], [22.8, [23.6, 3.1, 5.6], [18.2, 1.8, 7.6]], [25, [20.4, 2.9, 8.4], [15.8, 1.6, 9.3]], [27.2, [17.2, 1.75, 9.34], [13.6, 1.5, 9.8]],
  [29.0, [14.9, 1.62, 9.42], [11.2, 1.45, 10.2]], [31.0, [12.4, 1.58, 10.15], [9.0, 1.35, 9.8]], [33.0, [10.4, 1.55, 10.75], [7.9, 1.32, 8.6]], [36.0, [8.1, 1.5, 11.0], [8.0, 1.24, 8.5]],
];
const END = K[K.length - 1][0];
export class Title {
  constructor(app) {
    this.app = app; this.t = 0; const v = (i) => K.map((k) => new THREE.Vector3(...k[i]));
    this.P = new THREE.CatmullRomCurve3(v(1), false, 'centripetal'); this.L = new THREE.CatmullRomCurve3(v(2), false, 'centripetal'); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  // the real hour outside your own window
  static hour() { const h = new Date().getHours(); return h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night'; }
  start() { this.t = 0; this.on = true; }
  get inside() { return !this.on || this.t > 27.6; }
  update(dt, cam) {
    this.t += dt; let t = Math.min(END, this.t), i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
    // even speed through the points: the curve's own parameter eased between their times
    const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), w0 = i > 0 ? (K[i + 1][0] - K[i][0]) / (K[i + 1][0] - K[i - 1][0]) * 2 : 0.4, w1 = i < K.length - 2 ? (K[i + 1][0] - K[i][0]) / (K[i + 2][0] - K[i][0]) * 2 : 0, h = u * u * u * (w0 + w1 - 2) + u * u * (3 - 2 * w0 - w1) + u * w0, q = (i + h) / (K.length - 1);
    this.P.getPoint(q, this.a); this.L.getPoint(q, this.b); const s = this.t > END ? this.t - END : 0;
    cam.position.copy(this.a); if (s) cam.position.x += Math.sin(s * 0.18) * 0.6 * Math.min(1, s / 4); cam.lookAt(this.b);
  }
}
