// PS2-look engine for code-made skits: low-res render upscaled with hard pixels, wobbling vertices,
// flat shading, fog, pixel-font dialog boxes. Every skit sets window.DURATION and window.render(t),
// and positions everything from t alone (so any frame can be rendered in any order).
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

export const W = 270, H = 480; // drawn at 1/4 size, shown at 1080x1920
const SNAP = 'vec2 g = vec2(135.0, 240.0); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w;';

export function mat(color, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, dithering: true, ...extra });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + SNAP); };
  return m;
}
export function glow(color, extra = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...extra });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + SNAP); };
  return m;
}
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
export { mesh };

export function setup({ bg = 0x150d26, fog = [0x241638, 6, 22], hemi = [0xc8b8ff, 0x3a2e2a, 2.0], sun = 2.6 } = {}) {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.Fog(...fog);
  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 80);
  scene.add(new THREE.HemisphereLight(...hemi));
  const d = new THREE.DirectionalLight(0xffe2c4, sun); d.position.set(3, 7, 6); scene.add(d);
  return { renderer, scene, camera };
}

// seeded random so every render of a frame is the same
export function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export { canvasTex };

export function loadImage(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
}

// A print file on a hoodie front: a low-res texture, like a PS2 game would have.
export async function printTex(design, fill = '#0b0b0b') {
  const img = await loadImage(`../assets/${design}.png`);
  return canvasTex(96, 112, (g, w, h) => {
    g.fillStyle = fill; g.fillRect(0, 0, w, h);
    const s = Math.min((w * 0.78) / img.width, (h * 0.8) / img.height);
    g.drawImage(img, (w - img.width * s) / 2, h * 0.1, img.width * s, img.height * s);
  });
}

// Night street: checker asphalt, kerb, building wall with lit windows, street lamps.
export function street(scene, { seed = 7, wall = 0x2a2235 } = {}) {
  const asphalt = canvasTex(8, 8, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2b2a33' : '#24232b'; g.fillRect(x, y, 1, 1); } });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(20, 20);
  const floor = mesh(new THREE.PlaneGeometry(60, 60, 12, 12), mat(0xffffff, { map: asphalt }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  scene.add(mesh(new THREE.BoxGeometry(60, 0.12, 3), mat(0x4a4552), 0, 0.06, -3.2));
  const r = rng(seed);
  const win = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#1b1626'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 12) for (let x = 4; x < w; x += 10) { const on = r() > 0.55; g.fillStyle = on ? (r() > 0.5 ? '#ffd27a' : '#ff9a5a') : '#2c2540'; g.fillRect(x, y, 6, 8); }
  });
  win.wrapS = win.wrapT = THREE.RepeatWrapping; win.repeat.set(6, 3);
  scene.add(mesh(new THREE.BoxGeometry(40, 14, 1), mat(wall, { map: win }), 0, 7, -5.2));
  for (const x of [-4.5, 4.5]) {
    scene.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 4, 5), mat(0x3a3a44), x, 2, -2.4));
    scene.add(mesh(new THREE.SphereGeometry(0.22, 5, 4), glow(0xffd89a), x, 4.05, -2.4));
    const l = new THREE.PointLight(0xffb070, 6, 9, 1.4); l.position.set(x, 3.6, -2); scene.add(l);
  }
}

// Low-poly person. Faces +z. Options pick the outfit; jester adds the three-horn hat.
export function person(o = {}) {
  const { top = 0x66666e, bottom = 0x2b3550, skin = 0xd8a27c, hair = 0x2a1a10, height = 1, build = 1, girl = false,
    printMap = null, jester = false, tank = false, hood = !tank && !girl, fedora = false, shades = false, bald = false, shoes = 0xe8e4dc } = o;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(height);
  const legH = 0.86, tw = 0.46 * build;
  const legs = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(s * 0.11 * build, legH, 0); body.add(pv);
    pv.add(mesh(new THREE.BoxGeometry(0.16, legH, 0.18), mat(girl ? skin : bottom), 0, -legH / 2, 0));
    pv.add(mesh(new THREE.BoxGeometry(0.17, 0.09, 0.27), mat(shoes), 0, -legH + 0.045, 0.04));
    legs.push(pv);
  }
  const front = printMap ? mat(0xffffff, { map: printMap }) : mat(top);
  const tm = mat(top);
  body.add(mesh(new THREE.BoxGeometry(tw, 0.64, 0.28), [tm, tm, tm, tm, front, tm], 0, legH + 0.32, 0));
  if (girl) body.add(mesh(new THREE.CylinderGeometry(0.19, 0.29, 0.3, 6), mat(bottom), 0, legH - 0.06, 0));
  else body.add(mesh(new THREE.BoxGeometry(tw * 0.98, 0.14, 0.27), mat(bottom), 0, legH - 0.02, 0));
  if (hood) body.add(mesh(new THREE.BoxGeometry(tw * 0.7, 0.14, 0.14), tm, 0, legH + 0.62, -0.12));
  const arms = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(s * (tw / 2 + 0.075), legH + 0.6, 0); body.add(pv);
    pv.add(mesh(new THREE.BoxGeometry(0.13 * Math.max(1, build * 0.85), 0.6, 0.14), mat(tank ? skin : top), 0, -0.3, 0));
    pv.add(mesh(new THREE.BoxGeometry(0.11, 0.1, 0.12), mat(skin), 0, -0.64, 0));
    arms.push(pv);
  }
  const head = new THREE.Group(); head.position.set(0, legH + 0.82, 0); body.add(head);
  head.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(skin), 0, -0.14, 0));
  head.add(mesh(new THREE.IcosahedronGeometry(0.155, 0), mat(skin), 0, 0, 0));
  if (o.jaw) head.add(mesh(new THREE.BoxGeometry(0.24, 0.1, 0.2), mat(skin), 0, -0.1, 0.02));
  for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), mat(0x111111), s * 0.055, 0.02, 0.145));
  if (shades) head.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.03), mat(0x050505), 0, 0.025, 0.15));
  if (!bald && !jester && !fedora) head.add(mesh(new THREE.IcosahedronGeometry(0.165, 0), mat(hair), 0, 0.05, -0.025));
  if (girl) head.add(mesh(new THREE.BoxGeometry(0.34, 0.5, 0.12), mat(hair), 0, -0.16, -0.1));
  if (fedora) {
    head.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 8), mat(0x3a2f26), 0, 0.1, 0));
    head.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.15, 6), mat(0x3a2f26), 0, 0.18, 0));
  }
  if (jester) head.add(jesterHat());
  return { root, body, legs, arms, head };
}

export function jesterHat() {
  const g = new THREE.Group(); g.position.y = 0.08;
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 7), mat(0x111111), 0, 0, 0));
  for (const [a, c] of [[-1.0, 0x0b0b0b], [0, 0xc8102e], [1.0, 0x0b0b0b]]) {
    const pv = new THREE.Group(); pv.rotation.z = a; g.add(pv);
    pv.add(mesh(new THREE.ConeGeometry(0.065, 0.34, 5), mat(c), 0, 0.2, 0));
    pv.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), mat(a === 0 ? 0xefe9df : 0xc8102e), 0, 0.39, 0));
  }
  return g;
}

// Walk cycle / idle from time. walking: 0 stand, 1 walk.
export function pose(p, t, walking = 0, speed = 7) {
  const s = Math.sin(t * speed) * 0.55 * walking;
  p.legs[0].rotation.x = s; p.legs[1].rotation.x = -s;
  p.arms[0].rotation.x = -s * 0.8; p.arms[1].rotation.x = s * 0.8;
  p.body.position.y = Math.abs(Math.cos(t * speed)) * 0.03 * walking + Math.sin(t * 2.1) * 0.006;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (t, s, d) => clamp((t - s) / d);
export const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const lerp = (a, b, x) => a + (b - a) * x;

// Where a 3D point lands on the 1080x1920 stage.
const _v = new THREE.Vector3();
export function onScreen(obj, camera, dy = 0) {
  obj.getWorldPosition(_v); _v.y += dy; _v.project(camera);
  return { x: (_v.x + 1) / 2 * 1080, y: (1 - _v.y) / 2 * 1920 };
}

// Dialog box: lines = [{at, end, who, text}], typed at cps characters a second.
export function dialog(lines, t, cps = 34) {
  const box = document.getElementById('dlg');
  const l = lines.find((x) => t >= x.at && t < x.end);
  if (!l) { box.style.opacity = 0; return null; }
  box.style.opacity = 1;
  const n = Math.floor((t - l.at) * cps);
  box.querySelector('.who').textContent = l.who || '';
  box.querySelector('.who').style.display = l.who ? 'block' : 'none';
  box.querySelector('.txt').innerHTML = l.text.slice(0, n) + (n >= l.text.length && Math.floor(t * 3) % 2 ? '<span class="next">▼</span>' : '');
  return l;
}

export function endCard(t, at) {
  const e = document.getElementById('end');
  const a = prog(t, at, 0.35);
  e.style.opacity = a;
  for (const id of ['hook', 'dlg']) { const el = document.getElementById(id); if (el && a >= 1) el.style.opacity = 0; }
  e.querySelector('.press').style.opacity = Math.floor(t * 2.5) % 2 ? 1 : 0.15;
  return a;
}
