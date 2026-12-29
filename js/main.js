// Boot: load, build the house and the family, run the menus and the frame loop.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { A, loadAll } from './assets.js';
import { World, ROOMS, H } from './world.js';
import { GI, U as LIGHT, install as installLight } from './light.js';
import { Draw } from './draw.js';
import { Air } from './air.js';
import { Pigeons } from './pigeons.js';
import { Vista } from './vista.js';
import { Title } from './title.js';
import { Character } from './char.js';
import { Game } from './game.js';
import { initInput, pollInput, endFrame, input } from './input.js';
import { initAudio, setListener, setVolume, preload, suspend } from './audio.js';
import { ui } from './ui.js';
import { TRAITS } from './player.js';
import { DAYS } from './days.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const canvas = $('c');
const touchDevice = matchMedia('(pointer: coarse)').matches;
let low = q.has('low') || touchDevice || localStorage.getItem('jumaa.low') === '1';
if (touchDevice) document.body.classList.add('touch');
// Phones start a little under native sharpness and then follow the frame rate (see tune)
const prMax = Math.min(devicePixelRatio || 1, 2);
let pr = low ? Math.min(prMax, 1.5) : prMax, ftAvg = 25, prHold = 3000;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: low, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
installLight(low);                                     // (before any material is made)
const scene = new THREE.Scene();
const studio = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;      // (for the portraits on the cards)
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.08, 470);

// A quarter step down when frames run long, a small step back up when there is room to spare.
function tune(ms) {
  if (!low) { if (app.look) app.look.tune(ms); return; }      // (a computer drops its effects one at a time instead)
  if (ms > 250 || app.mode !== 'play') return;
  ftAvg += (ms - ftAvg) * 0.06; prHold -= ms;
  if (prHold > 0) return;
  // (a phone capped at 30 frames a second sits between the two limits and is left alone)
  if (ftAvg > 38 && pr > 1) { pr = Math.max(1, pr - 0.25); prHold = 2500; ftAvg = 25; } else if (ftAvg < 18.5 && pr < prMax) { pr = Math.min(prMax, pr + 0.15); prHold = 6000; ftAvg = 25; }
}
function fit() {
  const w = innerWidth || 1280, h = innerHeight || 720;
  if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    camera.aspect = w / h; if (!(app.mode === 'play' && app.game && app.game.player && app.game.player.fp)) camera.fov = w < h ? 78 : 62; camera.updateProjectionMatrix();
    if (app.look) app.look.size(canvas.width, canvas.height);
  }
}

const app = {
  scene, camera, renderer, look: null, world: null, chars: {}, game: null, who: null, mode: 'menu',
  resume() { this.mode = 'play'; initAudio(); suspend(false); },
  playDay(i) {
    const day = DAYS[i], seg = day.segs[0];
    this.mode = 'menu'; ui.hud(false);
    menuScene(false);
    ui.intro(day, seg, seg.tasks.filter((t) => !t.only || t.only.includes(this.who)), 0, () => { initAudio(); preload('dad.'); this.mode = 'play'; this.game.start(i, this.who); });
  },
  showWeek() {
    this.mode = 'menu'; if (this.game) this.game.active = false; ui.hud(false);
    menuScene(true);
    ui.week(DAYS, this.game.progress(this.who), TRAITS[this.who].name, (i) => this.playDay(i));
    ui.screen('week');
  },
  setLow(v, remember = true) {
    low = v; if (remember) localStorage.setItem('jumaa.low', v ? '1' : '0'); pr = v ? Math.min(prMax, 1.5) : prMax; this.world.setLow(v);
    app.look.setLow(v); app.air.setLow(v); fit();
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
  },
};
window.app = app;

// The family lined up in the living room behind the menus: dad in the middle, nobody comfortable.
function menuScene(on, fly) {
  const c = app.chars; if (!c.dad) return;
  app.menuOn = on; app.title.on = false;
  if (!on) return;
  const tod = Title.hour(), lit = tod === 'night' || tod === 'evening'; app.world.setTime(tod);
  for (const d of Object.values(app.world.devices)) d.set(d.id === 'light_living' || (lit && (d.id === 'light_hall' || d.id === 'light_kitchen')));
  c.dad.visible = true; c.dad.lying = 0; c.dad.place(8.0, 8.6, 0); c.dad.play('m_idle_angry_01'); c.dad.anger = 1; c.dad.overlay(null);
  [['big', 6.95, 8.35, 0.12], ['kid', 8.95, 8.85, -0.12], ['sis', 9.55, 8.3, -0.22], ['mom', 6.1, 8.75, 0.25]].forEach(([k, x, z, h]) => { c[k].visible = true; c[k].lying = 0; c[k].tilt.rotation.x = 0; c[k].place(x, z, h); c[k].release(); c[k].play(k === 'mom' ? 'f_idle_neutral_01' : 'm_idle_nervous_01'); c[k].overlay(null); c[k].look = null; if (c[k].outfit) c[k].outfit.wear('home'); });
  for (const k of ['uncle', 'aunt']) if (c[k]) c[k].visible = false;
  if (fly) app.title.start();
}

// people photographed in a studio of their own: for the pick screen, and for the frames on the walls
function shoot(cast, eye, at, fov, w, h, bg = 0x2c2218) {
  const rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
  const s = new THREE.Scene(); s.background = new THREE.Color(bg); s.environment = studio; s.environmentIntensity = 0.5;
  s.add(new THREE.HemisphereLight(0xffffff, 0x6b5a45, 1.2));
  const l = new THREE.DirectionalLight(0xffe6c4, 3); l.position.set(1.5, 2.5, 3); s.add(l);
  const home = cast.map(([key, x, z, ry, clip]) => {
    const c = app.chars[key], p = c.root.parent, v = c.root.visible; c.place(x, z, ry); c.root.rotation.y = ry; c.root.visible = true; c.play(clip || (key === 'mom' ? 'f_idle_neutral_01' : 'm_idle_neutral_01')); c.update(0.4); s.add(c.root); return [c, p, v];
  });
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 20); cam.position.set(...eye); cam.lookAt(...at);
  const gk = LIGHT.giK.value; LIGHT.giK.value = 0; renderer.toneMappingExposure = 1;
  renderer.setRenderTarget(rt); renderer.render(s, cam); LIGHT.giK.value = gk;
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(null); rt.dispose();
  for (const [c, p, v] of home) { (p || scene).add(c.root); c.root.visible = v; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  g.putImageData(img, 0, 0);
  return cv;
}
function portrait(key) { const top = app.chars[key].height; return shoot([[key, 0, 0, 0.25]], [0.25, top - 0.22, 2.25], [0, top - 0.28, 0], 24, 300, 330).toDataURL('image/jpeg', 0.85); }
// the pictures on the walls are of them
function album() {
  const d = app.world.details, T = (k) => app.chars[k].height;
  d.photo('family', shoot([['dad', -0.28, 0, 0.12], ['mom', 0.32, 0, -0.12], ['big', -0.92, -0.18, 0.2], ['sis', 0.92, -0.12, -0.25], ['kid', 0.02, 0.5, 0]], [0, 1.45, 4.3], [0, 1.12, 0], 30, 640, 460, 0x6b5a44));
  for (const [k, bg] of [['dad', 0x54606a], ['mom', 0x7a6250], ['big', 0x4a5e78], ['kid', 0x6f7f55], ['sis', 0x8a6472]]) { const t = T(k); d.photo('p_' + k, shoot([[k, 0, 0, 0.2]], [0.1, t - 0.12, 2.3], [0, t - 0.2, 0], 19, 200, 250, bg)); }
  d.photo('wedding', shoot([['dad', -0.24, 0, 0.3], ['mom', 0.26, 0.04, -0.3]], [0, 1.45, 3.6], [0, 1.2, 0], 25, 300, 390, 0x8a7658), 0.85);
}

async function boot() {
  fit();
  await loadAll((p) => ui.loading(p * 0.9));
  ui.loading(0.93, 'عم نفرش الصالون…');
  await new Promise((r) => setTimeout(r, 30));
  app.world = new World(scene, { low });
  const gi = new GI(app.world, ROOMS, H);
  try { if (!q.has('nogi')) await gi.load(); } catch (e) { console.warn('no baked light', e); }
  app.world.gi = gi; app.world.setTime('day');
  app.look = new Draw(app, low); app.air = new Air(app); app.pigeons = new Pigeons(app); app.vista = new Vista(app); app.title = new Title(app);
  for (const key of Object.keys(A.models)) {
    const c = new Character(key, { scale: key === 'big' ? 0.93 : 1 });
    scene.add(c.root); app.chars[key] = c;
  }
  app.game = new Game(app);
  ui.loading(0.97, 'أبوك لبس الشبشب…');
  const portraits = {};
  for (const k of Object.keys(TRAITS)) portraits[k] = portrait(k);
  ui.dadFace(portrait('dad'));
  album();
  if (low) app.setLow(true, false);       // a phone starts light without that becoming the saved choice for this address
  $('optLow').checked = low;
  if (touchDevice) { input.touch = true; ui.bindTouch(); }
  initInput(canvas);
  menuScene(true, true);
  // have the shaders ready before the first picture (the browser does several at a time)
  ui.loading(0.98, 'أمك عم تعمل شاي…'); await new Promise((r) => setTimeout(r, 30));
  try { await app.look.warm(camera); } catch (e) { console.warn('warm', e); }

  ui.pickCards(TRAITS, portraits, (key) => { app.who = key; app.showWeek(); });
  $('btnStart').onclick = () => {
    initAudio(); app.title.on = false; ui.screen('pick');
    // on a phone: full screen and on its side, where the browser allows it
    if (touchDevice) { try { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; const pm = f && f.call(el); if (pm && pm.then) pm.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch { /* not allowed here: the rotate hint covers it */ } }
  };
  if ($('btnAnyway')) $('btnAnyway').onclick = () => document.body.classList.add('anyway');
  $('btnHow').onclick = () => { $('how').hidden = !$('how').hidden; };
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => ui.screen(b.dataset.back);
  $('btnResume').onclick = () => pause(false);
  $('btnRestart').onclick = () => { pause(false); app.playDay(app.game.dayIndex); };
  $('btnQuit').onclick = () => { pause(false); app.showWeek(); };
  $('optLow').onchange = (e) => app.setLow(e.target.checked);
  $('optVol').oninput = (e) => setVolume(e.target.value / 100);
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.mode === 'play' && app.game.active) pause(true); });
  ui.loading(1);
  ui.screen('title');
  // dev: /?who=big&day=0 jumps straight into a day
  if (q.has('day')) { app.who = q.get('who') || 'big'; app.mode = 'play'; app.game.start(+q.get('day'), app.who); if (q.has('seg') && DAYS[+q.get('day')].segs[+q.get('seg')]) { app.game.segIndex = +q.get('seg'); app.game.startSeg(false); } }
  window.shot = async (name = 'game') => {
    frame(0);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.86));
    return (await fetch('/__shot?name=' + name, { method: 'POST', body: blob })).json();
  };
  last = performance.now();
  requestAnimationFrame(loop);
}

function pause(on) {
  const g = app.game; if (!g || !g.active && on) return;
  g.paused = on; suspend(on);
  if (on && document.pointerLockElement) document.exitPointerLock();
  ui.screen(on ? 'pause' : null);
}

const V = new THREE.Vector3();
let last = 0, menuT = 0;
function frame(dt) {
  fit();
  const g = app.game, w = app.world;
  pollInput();
  if (app.mode === 'play' && g.active) {
    if (input.pressed.has('pause')) pause(!g.paused);
    g.update(dt);
    if (!g.paused) g.player.camera(camera, dt);
    g.player.eyes.heads(!g.player.fp || !!g.player.showHead);
    if (g.shake > 0) { g.shake -= dt; camera.position.x += (Math.random() - 0.5) * 0.09; camera.position.y += (Math.random() - 0.5) * 0.09; }
  } else if (app.mode === 'play' && g.over) {
    if (g.player) g.player.eyes.heads(true);
    // the day is over but the scene keeps breathing behind the report card
    for (const c of Object.values(app.chars)) c.update(dt);
  } else if (app.menuOn) {
    if (g.player) g.player.eyes.heads(true);
    menuT += dt; const ti = app.title, out = !ti.inside;
    for (const c of Object.values(app.chars)) c.update(dt);
    if (ti.on) ti.update(dt, camera); else { camera.position.set(8.0 + Math.sin(menuT * 0.18) * 0.6, 1.5, 11.0); camera.lookAt(8.0, 1.22, 8.5); }
    if (g.city) g.city.ambient(dt, camera, out); w.cityFarGroup.visible = out; if (w.market) w.market.group.visible = out;
    app.chars.dad.look = camera.position;
  }
  ui.lens(app.mode === 'play' && g.active && !!g.player.camOverride);
  camera.getWorldDirection(V);
  setListener(camera.position, V.x, V.z);
  if (w.gi && w.gi.ready) w.gi.update(dt, w);
  w.sky.update(dt, camera);
  { const seg = app.mode === 'play' && g.seg; w.details.update(dt, seg && seg.clock ? seg.clock[0] + (seg.clock[1] - seg.clock[0]) * Math.min(1, g.segT / seg.time) : new Date().getHours() * 60 + new Date().getMinutes()); }
  app.air.frame(dt, camera); app.pigeons.update(app.mode === 'play' && g.paused ? 0 : dt, camera, !!(w.cityFarGroup && w.cityFarGroup.visible));
  app.look.render(dt, camera);
  // the gate camera: the same scene again, small, inside its frame in the corner
  const st = g && g.street;
  if (st && st.pipOn && app.mode === 'play' && g.active) {
    const r = $('pipView').getBoundingClientRect(), H = innerHeight || 720, keep = renderer.shadowMap.autoUpdate;
    if (r.width > 8) {
      st.cam.aspect = r.width / r.height; st.cam.updateProjectionMatrix();
      renderer.shadowMap.autoUpdate = false;
      renderer.setScissorTest(true); renderer.setScissor(r.left, H - r.bottom, r.width, r.height); renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
      app.look.plain(st.cam);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth || 1280, H);
      renderer.shadowMap.autoUpdate = keep;
    }
  }
  endFrame();
}
function loop(now) {
  requestAnimationFrame(loop);
  tune(now - last);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (dt > 0) frame(dt);
}
window.step = (dt = 0.033, n = 1) => { for (let i = 0; i < n; i++) frame(dt); };

boot().catch((e) => { console.error(e); ui.loading(0, 'صار خطأ بالتحميل: ' + e.message); });
