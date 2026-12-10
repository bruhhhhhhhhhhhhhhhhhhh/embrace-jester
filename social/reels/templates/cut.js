// PS2 cutscene engine: chest-up characters with faces that talk (mouth follows the voice envelope),
// brows and lids for expressions, painted backdrops, hard cuts, yellow subtitles.
// Data comes from skit.cjs as window.SKIT = { lines:[{who,text,start,dur,env,expr,shot}], cast, set, hook, duration }.
import * as THREE from '../vendor/three.module.min.js';

export const W = 432, H = 768;
const SNAP = 'vec2 g = vec2(216.0, 384.0); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w;';
const snap = (m) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + SNAP); }; return m; };
const mat = (color, extra = {}) => snap(new THREE.MeshLambertMaterial({ color, ...extra }));
const flat = (color, extra = {}) => snap(new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }));
const basic = (color, extra = {}) => snap(new THREE.MeshBasicMaterial({ color, ...extra }));
const A = (p, m) => (p.add(m), m);
const M = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const tex = (w, h, draw, smooth = false) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (!smooth) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; }
  return t;
};
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; };

// Head: a deformed sphere (smooth Gouraud shading), stubble painted with vertex colours.
function headGeo(o) {
  const g = new THREE.SphereGeometry(1, 16, 14);
  const p = g.attributes.position, col = [];
  const skin = new THREE.Color(o.skin), stub = new THREE.Color(o.skin).lerp(new THREE.Color(o.stubbleColor || 0x3a2a20), o.stubble || 0);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let X = x * 0.8, Y = y * 1.08, Z = z * 0.9;
    if (y < 0.05) { // jaw: square (jaw>1) or narrow
      const k = (0.05 - y);
      const narrow = 1 - k * (0.55 - (o.jaw - 1) * 0.6);
      X *= Math.max(0.35, narrow);
      if (y < -0.55) Y = -0.55 * 1.08 + (Y + 0.55 * 1.08) * (0.55 + (o.chin || 0) * 0.2);
      Z *= 1 - k * 0.08;
    }
    if (Z > 0.55) Z = 0.55 + (Z - 0.55) * 0.55; // flat face front
    if (y > 0.6) X *= 0.96; // skull
    p.setXYZ(i, X, Y, Z);
    const c = (y < -0.18 && z > 0.1 && o.stubble) || (y < -0.05 && y > -0.3 && z > 0.45 && Math.abs(x) < 0.3 && o.stubble) ? stub : skin;
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Face texture painted on the head's UVs (front of face = u 0.25, eye line = v ~0.55), like PS2 games did.
function faceTex(o) {
  const r = rng((o.seed || 1) * 7);
  return tex(256, 128, (g, w, h) => {
    const sk = '#' + new THREE.Color(o.skin).getHexString();
    g.fillStyle = sk; g.fillRect(0, 0, w, h);
    const cx = w * 0.25, ey = h * 0.42;
    const rad = (x, y, rx, ry, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore(); };
    // side/back of head darker, cheekbone shadows, eye sockets
    rad(cx + w * 0.5, h * 0.5, w * 0.35, h * 0.6, 'rgba(60,30,20,1)', 0.35);
    for (const s of [-1, 1]) { rad(cx + s * 24, ey + 26, 16, 10, 'rgba(90,40,30,1)', 0.35); rad(cx + s * 14, ey - 2, 12, 7, 'rgba(70,35,30,1)', 0.35); }
    if (o.blush) for (const s of [-1, 1]) rad(cx + s * 20, ey + 16, 12, 7, 'rgba(230,90,100,1)', 0.45);
    // stubble: dotted jaw and upper lip
    if (o.stubble) { const sc = '#' + new THREE.Color(o.stubbleColor || 0x2a1a12).getHexString(); g.fillStyle = sc;
      for (let i = 0; i < 2600 * o.stubble; i++) { const a = r() * Math.PI, rr = 18 + r() * 22; const x = cx + Math.cos(a) * rr * 1.2, y = ey + 22 + Math.sin(a) * rr * 0.9; if (y < ey + 26) continue; g.globalAlpha = 0.25 + r() * 0.3; g.fillRect(x, y, 1, 1); }
      for (let i = 0; i < 260 * o.stubble; i++) { g.globalAlpha = 0.3; g.fillRect(cx - 9 + r() * 18, ey + 30 + r() * 4, 1, 1); } g.globalAlpha = 1; }
    // nostrils + nose shadow
    g.fillStyle = 'rgba(70,30,25,.55)'; g.fillRect(cx - 5, ey + 27, 3, 2); g.fillRect(cx + 2, ey + 27, 3, 2);
    rad(cx + 6, ey + 18, 5, 10, 'rgba(80,40,30,1)', 0.3);
  }, true);
}

export function character(o) {
  o = { skin: 0xe0ac86, jaw: 1, hair: 0x2a1a10, hairStyle: 'short', top: 0x777777, eye: 0x3a5a8a, brow: null, ...o };
  const root = new THREE.Group();
  const skinM = mat(o.skin);
  // torso and clothes
  const torso = M(new THREE.CylinderGeometry(1.5 * (o.build || 1), 1.6 * (o.build || 1), 2.6, 14, 1), mat(o.top), 0, -2.55, -0.1);
  const sh = A(root, M(new THREE.SphereGeometry(1, 16, 10), mat(o.top), 0, -1.38, -0.1)); sh.scale.set(1.75 * (o.build || 1), 0.55, 0.85);
  torso.scale.z = 0.55; root.add(torso);
  if (o.tank) { // shoulders bare: skin caps
    for (const s of [-1, 1]) A(root, M(new THREE.SphereGeometry(0.62, 10, 8), skinM, s * 1.62 * (o.build || 1), -1.75, -0.1));
    A(root, M(new THREE.CylinderGeometry(0.9, 1.3, 0.6, 12), skinM, 0, -1.55, 0.05)).scale.z = 0.55;
  }
  if (o.hood) A(root, M(new THREE.TorusGeometry(0.62, 0.2, 6, 14), mat(shade(o.top, 1.3)), 0, -1.12, -0.1)).rotation.x = Math.PI / 2.2;
  if (o.zip) { // track jacket stripes
    for (const s of [-1, 1]) A(root, M(new THREE.BoxGeometry(0.12, 2.4, 0.05), mat(0xefe7d0), s * 1.45, -2.6, 0.62)).rotation.z = s * 0.12;
  }
  if (o.printMap) {
    const pl = M(new THREE.PlaneGeometry(1.15, 1.35), mat(0xffffff, { map: o.printMap }), 0, -2.15, 0.9);
    root.add(pl);
  }
  if (o.chain) A(root, M(new THREE.TorusGeometry(0.62, 0.035, 4, 18, Math.PI), mat(0xd4af37), 0, -1.65, 0.45)).rotation.set(Math.PI, 0, 0);
  A(root, M(new THREE.CylinderGeometry(0.4, 0.48, 0.8, 10), skinM, 0, -0.85, -0.05));
  // head
  const head = new THREE.Group(); head.position.y = 0; root.add(head);
  const hm = snap(new THREE.MeshLambertMaterial({ map: faceTex(o) }));
  A(head, M(headGeo(o), hm));
  for (const s of [-1, 1]) A(head, M(new THREE.SphereGeometry(0.22, 6, 6), skinM, s * 0.8, 0.02, -0.05)).scale.set(0.45, 1, 0.8);
  // nose
  const nose = M(new THREE.ConeGeometry(0.12 * (o.nose || 1), 0.5, 3), mat(o.skin), 0, -0.12, 0.74);
  nose.rotation.x = -0.25; nose.scale.set(1, 1, 0.7); head.add(nose);
  // eyes, lids, brows
  const eyes = [], lids = [], brows = [];
  const browC = o.brow ?? shade(o.hair, 0.8);
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.33, 0.18, 0.66); head.add(e);
    A(e, M(new THREE.SphereGeometry(0.13, 10, 8), mat(0xf2eee6))).scale.set(1.25, 0.8, 0.5);
    const iris = M(new THREE.CircleGeometry(0.068, 10), basic(o.eye), 0, 0, 0.066); e.add(iris);
    A(iris, M(new THREE.CircleGeometry(0.034, 8), basic(0x080808), 0, 0, 0.002));
    eyes.push(iris);
    const lid = M(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(shade(o.skin, 0.92)), 0, 0, 0.0);
    lid.scale.set(1.2, 0.85, 0.62); e.add(lid); lids.push(lid);
    const b = M(new THREE.BoxGeometry(0.4, 0.075 * (o.browThick || 1), 0.1), flat(browC), s * 0.33, 0.42, 0.7);
    head.add(b); brows.push(b);
  }
  // mouth: dark inside, teeth, lips; the lower part drops when talking
  const mouth = new THREE.Group(); mouth.position.set(0, -0.44, 0.72); head.add(mouth);
  const inside = M(new THREE.BoxGeometry(0.36, 1, 0.08), basic(0x2a0c0c), 0, 0, -0.03); mouth.add(inside);
  const teeth = M(new THREE.BoxGeometry(0.3, 0.06, 0.06), mat(0xf4f1ea), 0, -0.02, 0); mouth.add(teeth);
  const lipC = o.lips || shade(o.skin, 0.78);
  const upper = M(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), mat(lipC), 0, 0.02, 0.02); mouth.add(upper); upper.rotation.z = Math.PI / 2;
  const lower = M(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6), mat(lipC), 0, -0.04, 0.02); mouth.add(lower); lower.rotation.z = Math.PI / 2;
  const corners = [-1, 1].map((s) => { const c = M(new THREE.BoxGeometry(0.06, 0.04, 0.08), mat(shade(lipC, 0.8)), s * 0.21, 0, 0.01); mouth.add(c); return c; });
  // hair
  const hairM = mat(o.hair), hairF = flat(o.hair);
  const r = rng(o.seed || 3);
  if (o.hairStyle !== 'bald' && !o.jester) {
    const cap = M(new THREE.SphereGeometry(1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM, 0, 0.08, -0.06);
    cap.scale.set(0.84, 1.08, 0.96); cap.rotation.x = -0.25; head.add(cap);
    if (o.hairStyle === 'messy' || o.hairStyle === 'curly') {
      for (let i = 0; i < (o.hairStyle === 'curly' ? 26 : 14); i++) {
        const a = r() * Math.PI * 2, el = r() * 0.9;
        const c = M(new THREE.ConeGeometry(0.16, 0.5, 4), hairF, Math.cos(a) * 0.75 * Math.cos(el), 0.75 + Math.sin(el) * 0.35, Math.sin(a) * 0.65 - 0.1);
        c.rotation.set(r() - 0.5 - 0.2, r() * 3, (Math.cos(a) * -0.9));
        head.add(c);
      }
    }
    if (o.hairStyle === 'swept') {
      const q = M(new THREE.BoxGeometry(1.4, 0.4, 1.4), hairF, 0, 1.05, 0.05); q.rotation.x = -0.35; head.add(q);
      A(head, M(new THREE.ConeGeometry(0.5, 0.9, 4), hairF, 0.2, 1.15, 0.55)).rotation.set(1.2, 0, -0.5);
    }
    if (o.hairStyle === 'ponytail' || o.hairStyle === 'long') {
      const back = M(new THREE.CylinderGeometry(0.75, 0.55, 2.1, 10), hairM, 0, -0.5, -0.55); back.scale.z = 0.6; head.add(back);
      for (const s of [-1, 1]) A(head, M(new THREE.BoxGeometry(0.22, 1.7, 0.4), hairF, s * 0.8, -0.35, 0.05)).rotation.z = s * 0.06;
    }
    if (o.hairStyle === 'ponytail') { const pt = M(new THREE.ConeGeometry(0.28, 2.2, 6), hairF, 0, 0.4, -1.1); pt.rotation.x = 0.4; head.add(pt); }
  }
  if (o.hoops) for (const s of [-1, 1]) A(head, M(new THREE.TorusGeometry(0.17, 0.025, 4, 12), mat(0xd9b04a), s * 0.84, -0.3, 0.02)).rotation.y = Math.PI / 2;
  if (o.shades) { const sh = M(new THREE.BoxGeometry(1.4, 0.24, 0.1), basic(0x050505), 0, 0.2, 0.83); head.add(sh); }
  if (o.glasses) for (const s of [-1, 1]) A(head, M(new THREE.TorusGeometry(0.17, 0.018, 4, 10), basic(0x6a4a2a), s * 0.33, 0.18, 0.8));
  if (o.jester) {
    const hat = new THREE.Group(); hat.position.set(0, 0.62, -0.05); head.add(hat);
    const band = M(new THREE.CylinderGeometry(0.98, 1.0, 0.35, 16), mat(0x101012), 0, 0, 0); band.scale.z = 0.92; hat.add(band);
    A(hat, M(new THREE.SphereGeometry(0.98, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x101012), 0, 0.1, 0)).scale.set(1, 0.6, 0.92);
    for (const [a, c] of [[-0.95, 0x0b0b0b], [0, 0xc8102e], [0.95, 0x0b0b0b]]) {
      const pv = new THREE.Group(); pv.position.y = 0.4; pv.rotation.z = a; hat.add(pv);
      const cone = M(new THREE.ConeGeometry(0.34, 1.7, 8), mat(c), 0, 0.85, 0); pv.add(cone);
      A(pv, M(new THREE.SphereGeometry(0.17, 8, 6), mat(a === 0 ? 0xefe9df : 0xc8102e), 0, 1.75, 0));
    }
  }
  return { root, head, eyes, lids, brows, mouth, inside, teeth, upper, lower, corners, o };
}

// Expressions: brow tilt/height, lid drop, smile, base mouth open.
const EXPR = {
  neutral: { tilt: 0, browY: 0, lid: 0.15, smile: 0, open: 0 },
  calm: { tilt: 0.05, browY: -0.03, lid: 0.45, smile: 0.05, open: 0 }, // half-lidded, unbothered
  smug: { tilt: -0.1, browY: 0.02, lid: 0.35, smile: 0.6, open: 0 },
  angry: { tilt: 0.38, browY: -0.06, lid: 0.2, smile: -0.4, open: 0.1 },
  shock: { tilt: -0.3, browY: 0.12, lid: -0.1, smile: -0.2, open: 0.45 },
  sad: { tilt: -0.35, browY: 0.03, lid: 0.3, smile: -0.5, open: 0 },
  flirty: { tilt: -0.15, browY: 0.06, lid: 0.3, smile: 0.5, open: 0 },
};
export function face(c, t, exprName, talk, look = { x: 0, y: 0 }) {
  const e = EXPR[exprName] || EXPR.neutral;
  c.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = -s * e.tilt; b.position.y = 0.42 + e.browY + talk * 0.02; });
  const blink = (t % 3.3) < 0.1 ? 1 : 0;
  c.lids.forEach((l) => { const d = Math.min(1, Math.max(e.lid, blink)); l.rotation.x = -1.3 + d * 2.75; });
  c.eyes.forEach((ir) => { ir.position.x = look.x * 0.04; ir.position.y = look.y * 0.03; });
  const open = Math.min(1, e.open + talk);
  c.inside.scale.y = 0.02 + open * 0.24; c.inside.position.y = -open * 0.1;
  c.lower.position.y = -0.04 - open * 0.2; c.teeth.visible = open > 0.18; c.inside.visible = open > 0.03;
  c.corners.forEach((k) => { k.position.y = e.smile * 0.05 - open * 0.06; });
  c.lower.scale.y = 1 - open * 0.15;
  c.head.rotation.x = -talk * 0.05 + Math.sin(t * 1.3) * 0.015;
}

// Painted backdrops (low-res, a bit soft) for each set.
export function backdrop(scene, set) {
  const r = rng(9);
  const draw = {
    office: (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9fb6cc'); sky.addColorStop(1, '#dfe6ea'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { const bw = 10 + r() * 22, bh = 40 + r() * 140, x = r() * w; g.fillStyle = ['#5d6b7c', '#7a8796', '#4a5868', '#8d98a4'][i % 4]; g.fillRect(x, h - bh - 20, bw, bh);
        g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = h - bh - 14; y < h - 26; y += 6) g.fillRect(x + 2, y, bw - 4, 2); }
      g.fillStyle = '#3a3f46'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 5, h); g.fillRect(0, h - 22, w, 22);
    },
    street: (g, w, h) => {
      g.fillStyle = '#1b1628'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h * 0.8; g.fillStyle = r() > 0.5 ? '#ffcf7a' : '#ff8a5a'; g.globalAlpha = 0.6; g.fillRect(x, y, 6, 8); }
      g.globalAlpha = 1; const gr = g.createRadialGradient(w * 0.75, h * 0.3, 2, w * 0.75, h * 0.3, 80); gr.addColorStop(0, 'rgba(255,200,120,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a2433'; g.fillRect(0, h * 0.82, w, h);
    },
    gym: (g, w, h) => {
      g.fillStyle = '#c9c4ba'; g.fillRect(0, 0, w, h); g.fillStyle = '#a8a196'; g.fillRect(0, h * 0.7, w, h);
      g.fillStyle = '#8fa3b3'; g.fillRect(w * 0.05, h * 0.15, w * 0.5, h * 0.45); // mirror
      g.fillStyle = '#222'; for (let i = 0; i < 6; i++) { g.fillRect(w * 0.62 + i * 18, h * 0.3, 4, h * 0.45); }
      g.fillStyle = '#b01e2e'; g.fillRect(w * 0.6, h * 0.12, w * 0.35, 18);
      g.fillStyle = '#333'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w * 0.1 + i * 30, h * 0.78, 12, 0, 7); g.fill(); }
    },
    club: (g, w, h) => {
      g.fillStyle = '#120818'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff2a6a'; g.font = 'bold 40px monospace'; g.globalAlpha = 0.9; g.fillText('VIP', w * 0.55, h * 0.25);
      const gr = g.createRadialGradient(w * 0.6, h * 0.22, 2, w * 0.6, h * 0.22, 120); gr.addColorStop(0, 'rgba(255,42,106,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalAlpha = 1; g.fillStyle = '#2a1a2a'; g.fillRect(w * 0.15, h * 0.3, w * 0.3, h * 0.7); g.fillStyle = '#d4af37'; g.fillRect(0, h * 0.72, w, 5);
    },
  }[set];
  const t = tex(256, 256, draw, true);
  const plane = M(new THREE.PlaneGeometry(26, 26), basic(0xffffff, { map: t }), 0, -1, -9);
  scene.add(plane);
  return plane;
}

export function stage() {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x4a3a30, 1.6));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(-3, 3, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.4); rim.position.set(4, 2, -4); scene.add(rim);
  return { renderer, scene, camera, THREE };
}

export async function printTex(design) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `../assets/${design}.png`; });
  return tex(96, 112, (g, w, h) => { g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, w, h); const s = Math.min((w * 0.86) / img.width, (h * 0.9) / img.height); g.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s); });
}
export { THREE };
