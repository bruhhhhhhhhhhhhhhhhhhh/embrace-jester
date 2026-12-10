/**
 * The hero card in WebGL: card stock with paper relief, red foil that shifts colour with tilt,
 * a soft shadow, and a 180° spin between "It's over." and "We're so back.".
 * Ported from the Phase A prototype (brand-1210/hero-prototype.html). Loaded lazily, only when
 * WebGL works and the visitor has not asked for reduced motion.
 */
import { PARTS } from "./cardParts";

export type CardFace = "over" | "back";

export type FoilCard = {
  setFace: (face: CardFace) => void;
  /** Re-measure after layout changes. */
  measure: () => void;
  destroy: () => void;
};

type Options = {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  box: HTMLElement;
  initial: CardFace;
  onReady: () => void;
};

const CW = 1000;
const CH = 1400;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeIO = (t: number) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

const noiseFill = (ctx: CanvasRenderingContext2D, w: number, h: number, amt: number, seed = 1) => {
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;
  let s = seed;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const n = (s / 2147483647 - 0.5) * amt;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(id, 0, 0);
};

const rr = (x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, r: number) => {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
};

const canvas2d = () => {
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};

/** The 100x150 art, scaled to sit inside the frame line with room above the hats. */
const ART_SCALE = 9.2;
const artSpace = (x: CanvasRenderingContext2D) => {
  x.translate(CW / 2 - 50 * ART_SCALE, CH / 2 - 75 * ART_SCALE);
  x.scale(ART_SCALE, ART_SCALE);
};

/** A thin printed border, inset like a real playing card's. */
const drawFrame = (x: CanvasRenderingContext2D, colour: string) => {
  x.save();
  x.strokeStyle = colour;
  x.lineWidth = 7;
  rr(x, 36, 36, CW - 72, CH - 72, 42);
  x.stroke();
  x.restore();
};

/** A joker's corner index: JOKER read top to bottom, the hat under it, like the joker in a real deck. */
const drawIndex = (x: CanvasRenderingContext2D, fill: string) => {
  const draw = () => {
    x.fillStyle = fill;
    x.font = '800 66px "EJ Didone", Georgia, serif';
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    "JOKER".split("").forEach((ch, i) => x.fillText(ch, 108, 150 + i * 66));
    x.save();
    x.translate(108, 470);
    x.scale(0.3, 0.3);
    x.translate(-50, -50);
    x.fill(new Path2D(PARTS.hat), "evenodd");
    x.restore();
  };
  draw();
  x.save();
  x.translate(CW, CH);
  x.rotate(Math.PI);
  draw();
  x.restore();
};

export const drawFront = () => {
  const [c, x] = canvas2d();
  x.fillStyle = "#efe9df";
  x.fillRect(0, 0, CW, CH);
  noiseFill(x, CW, CH, 14, 7);
  x.globalAlpha = 0.05;
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    x.strokeStyle = i % 3 ? "#7a6f60" : "#fff";
    x.lineWidth = 1;
    const a = rand() * 6.28;
    const l = 6 + rand() * 18;
    const px = rand() * CW;
    const py = rand() * CH;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  x.globalAlpha = 1;
  drawFrame(x, "#0d0c0b");
  x.save();
  artSpace(x);
  x.fillStyle = "#0d0c0b";
  x.fill(new Path2D(PARTS.faces), "evenodd");
  x.fillStyle = "#c8102e";
  x.fill(new Path2D(PARTS.hats), "evenodd");
  x.restore();
  x.fillStyle = "#0d0c0b";
  x.fillRect(150, 697, 700, 6);
  drawIndex(x, "#c8102e");
  return c;
};

export const drawFrontFoil = () => {
  const [c, x] = canvas2d();
  x.fillStyle = "#000";
  x.fillRect(0, 0, CW, CH);
  drawFrame(x, "#fff");
  x.save();
  artSpace(x);
  x.fillStyle = "#fff";
  x.fill(new Path2D(PARTS.hats), "evenodd");
  x.restore();
  x.fillStyle = "#fff";
  x.fillRect(150, 697, 700, 6);
  drawIndex(x, "#fff");
  return c;
};

const drawBack = () => {
  const [c, x] = canvas2d();
  x.fillStyle = "#120f0e";
  x.fillRect(0, 0, CW, CH);
  x.save();
  rr(x, 50, 50, CW - 100, CH - 100, 46);
  x.clip();
  x.fillStyle = "#a30d25";
  x.fillRect(0, 0, CW, CH);
  x.strokeStyle = "#efe9df";
  x.globalAlpha = 0.9;
  x.lineWidth = 4;
  for (let i = -30; i < 30; i++) {
    x.beginPath();
    x.moveTo(i * 70, 0);
    x.lineTo(i * 70 + CH * 0.6, CH);
    x.stroke();
    x.beginPath();
    x.moveTo(i * 70 + CH * 0.6, 0);
    x.lineTo(i * 70, CH);
    x.stroke();
  }
  x.globalAlpha = 1;
  x.restore();
  x.strokeStyle = "#efe9df";
  x.lineWidth = 10;
  rr(x, 50, 50, CW - 100, CH - 100, 46);
  x.stroke();
  x.fillStyle = "#120f0e";
  x.beginPath();
  x.ellipse(500, 700, 230, 300, 0, 0, 6.283);
  x.fill();
  x.strokeStyle = "#efe9df";
  x.lineWidth = 8;
  x.stroke();
  x.save();
  x.translate(500 - 190, 700 - 210);
  x.scale(3.8, 3.8);
  x.fillStyle = "#efe9df";
  x.fill(new Path2D(PARTS.face_smile), "evenodd");
  x.restore();
  noiseFill(x, CW, CH, 10, 3);
  return c;
};

const drawBackFoil = () => {
  const [c, x] = canvas2d();
  x.fillStyle = "#000";
  x.fillRect(0, 0, CW, CH);
  x.strokeStyle = "#fff";
  x.lineWidth = 10;
  rr(x, 50, 50, CW - 100, CH - 100, 46);
  x.stroke();
  x.lineWidth = 8;
  x.beginPath();
  x.ellipse(500, 700, 230, 300, 0, 0, 6.283);
  x.stroke();
  x.save();
  x.translate(500 - 190, 700 - 210);
  x.scale(3.8, 3.8);
  x.fillStyle = "#fff";
  x.fill(new Path2D(PARTS.face_smile), "evenodd");
  x.restore();
  return c;
};

const VS = `attribute vec2 p;uniform mat4 M,P;uniform vec2 S;varying vec2 uv;varying vec3 wp;varying vec3 wn;
void main(){uv=p*.5+.5;vec4 w=M*vec4(p*S,0.,1.);wp=w.xyz;wn=normalize((M*vec4(0.,0.,1.,0.)).xyz);gl_Position=P*w;}`;

const FS = `precision highp float;varying vec2 uv;varying vec3 wp;varying vec3 wn;
uniform sampler2D tF,tFF,tB,tBF;uniform vec2 S;uniform float time,mode,alpha;uniform vec3 L;uniform vec2 tilt;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float sdRR(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 spectral(float x){return .5+.5*cos(6.2831*(x+vec3(0.,.33,.67)));}
void main(){
  vec2 q=(uv-.5)*S*2.;
  float d=sdRR(q,S,.13);
  if(mode>1.5){float a=exp(-pow(length(q/S),2.)*1.6)*.75;gl_FragColor=vec4(0.,0.,0.,a*alpha);return;}
  float aa=1.-smoothstep(-.012,.004,d);
  if(aa<=0.)discard;
  bool front=gl_FrontFacing;
  vec2 tuv=front?vec2(uv.x,1.-uv.y):vec2(1.-uv.x,1.-uv.y);
  vec3 base=front?texture2D(tF,tuv).rgb:texture2D(tB,tuv).rgb;
  float foil=front?texture2D(tFF,tuv).r:texture2D(tBF,tuv).r;
  vec3 N=normalize(front?wn:-wn);
  float e=.0016;float hh=n2(tuv*420.);vec3 pn=normalize(vec3(n2(tuv*420.+vec2(e*420.,0.))-hh,n2(tuv*420.+vec2(0.,e*420.))-hh,.9));
  vec3 Np=normalize(N+(pn-vec3(0,0,1))*.35*(1.-foil));
  vec3 V=normalize(vec3(0.,0.,9.)-wp);
  vec3 Ld=normalize(L-wp);
  float dif=clamp(dot(Np,Ld),0.,1.);
  vec3 H=normalize(Ld+V);
  float spec=pow(clamp(dot(Np,H),0.,1.),40.);
  vec3 col=base*(.66+.36*dif)+spec*.06;
  float ph=dot(N,V)*1.6+(tuv.x*.9+tuv.y*1.3)+tilt.x*1.4-tilt.y*1.1+n2(tuv*18.)*.25;
  vec3 irid=spectral(ph);
  float sweep=smoothstep(.35,0.,abs(fract(tuv.x*.7+tuv.y*.5-tilt.x*.9+tilt.y*.6+.3)-.5));
  vec3 metal=mix(vec3(.80,.78,.74),irid,.10+.55*sweep);
  float isRed=smoothstep(.15,.35,base.r-base.g);
  vec3 tint=mix(vec3(1.),vec3(1.25,.18,.26),isRed*.85);
  float fspec=pow(clamp(dot(N,H),0.,1.),12.);
  float spark=step(.985,h(floor(tuv*vec2(260.,364.))+floor(time*6.)))*sweep;
  vec3 foilc=metal*tint*(.42+.7*fspec+.6*sweep)+spark*.9;
  col=mix(col,foilc,foil);
  col+=sweep*.06*(1.-foil);
  col*=1.-smoothstep(-.06,0.,d)*.35;
  gl_FragColor=vec4(col*aa*alpha,aa*alpha);
}`;

type Mat = number[];
const mul = (a: Mat, b: Mat) => {
  const o = new Array<number>(16);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
      o[i * 4 + j] = s;
    }
  return o;
};
const T = (x: number, y: number, z: number): Mat => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const Rx = (a: number): Mat => {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
};
const Ry = (a: number): Mat => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
};
const Rz = (a: number): Mat => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
};
const Sc = (k: number): Mat => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
const persp = (f: number, a: number, n: number, fa: number): Mat => {
  const t = 1 / Math.tan(f / 2);
  return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa), 0];
};

const FOV = (30 * Math.PI) / 180;
const DEPTH = 10;

export const createFoilCard = async ({ canvas, stage, box, initial, onReady }: Options): Promise<FoilCard | null> => {
  const gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;

  try {
    await Promise.all([
      document.fonts.load('800 120px "EJ Didone"'),
      document.fonts.ready,
    ]);
  } catch {
    // Fall back to Georgia for the corner index.
  }

  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
  };
  const program = gl.createProgram()!;
  try {
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
  } catch {
    return null;
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(ap);
  gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const U: Record<string, WebGLUniformLocation | null> = {};
  ["M", "P", "S", "tF", "tFF", "tB", "tBF", "time", "mode", "alpha", "L", "tilt"].forEach((n) => {
    U[n] = gl.getUniformLocation(program, n);
  });

  const texture = (source: HTMLCanvasElement, unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // Draw the four textures across frames so the main thread never stalls for long.
  const steps = [drawFront, drawFrontFoil, drawBack, drawBackFoil];
  for (let i = 0; i < steps.length; i++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    texture(steps[i](), i);
  }
  gl.uniform1i(U.tF, 0);
  gl.uniform1i(U.tFF, 1);
  gl.uniform1i(U.tB, 2);
  gl.uniform1i(U.tBF, 3);

  // Layout: card at the DOM box's place, in world units at depth DEPTH.
  let W = 1;
  let H = 1;
  let cx = 0;
  let cy = 0;
  let scale = 1;
  const measure = () => {
    const s = stage.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    W = Math.max(1, s.width);
    H = Math.max(1, s.height);
    const dpr = Math.min(window.devicePixelRatio || 1, W > 900 ? 1.5 : 2);
    const budget = Math.sqrt(3_000_000 / (W * H));
    const ratio = Math.min(dpr, budget);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const hh = DEPTH * Math.tan(FOV / 2);
    const px = b.left - s.left + b.width / 2;
    const py = b.top - s.top + b.height / 2;
    cx = ((px - W / 2) / (H / 2)) * hh;
    cy = (-(py - H / 2) / (H / 2)) * hh;
    scale = ((b.height / H) * 2 * hh) / 3.5;
  };
  measure();

  // Input: pointer over the page, or the phone's tilt.
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, active: -1e9 };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const b = box.getBoundingClientRect();
    tilt.tx = clamp((event.clientX - (b.left + b.width / 2)) / (window.innerWidth / 2), -1, 1);
    tilt.ty = clamp((event.clientY - (b.top + b.height / 2)) / (window.innerHeight / 2), -1, 1);
    tilt.active = performance.now();
  };
  const onOrient = (event: DeviceOrientationEvent) => {
    if (event.gamma == null || event.beta == null) return;
    tilt.tx = clamp(event.gamma / 30, -1, 1);
    tilt.ty = clamp((event.beta - 45) / 30, -1, 1);
    tilt.active = performance.now();
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("deviceorientation", onOrient, { passive: true });

  // Face state: every flip spins the same way by 180°.
  let turns = initial === "over" ? 1 : 0;
  let fromTurns = turns;
  let spinStart = -10;
  const SPIN = 0.85;

  let visible = true;
  let frame = 0;
  const t0 = performance.now();
  let readyCalled = false;

  const draw = (M: Mat, alpha: number, mode: number) => {
    gl.uniformMatrix4fv(U.M, false, M);
    gl.uniform1f(U.alpha, alpha);
    gl.uniform1f(U.mode, mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const render = () => {
    const now = performance.now();
    const t = (now - t0) / 1000;
    let tx: number;
    let ty: number;
    if (now - tilt.active > 2500) {
      tx = Math.sin(t * 1.25) * 0.45 + Math.sin(t * 2.7) * 0.1;
      ty = Math.cos(t * 0.9) * 0.3;
      tilt.x += (tx - tilt.x) * 0.05;
      tilt.y += (ty - tilt.y) * 0.05;
    } else {
      tilt.x += (tilt.tx - tilt.x) * 0.08;
      tilt.y += (tilt.ty - tilt.y) * 0.08;
    }
    tx = tilt.x;
    ty = tilt.y;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(U.P, false, persp(FOV, W / H, 0.1, 100));
    gl.uniform2f(U.S, 1.25, 1.75);
    gl.uniform1f(U.time, t);
    gl.uniform3f(U.L, -3 + tx * 2.5, 4 - ty * 2, 7);
    gl.uniform2f(U.tilt, tx, ty);

    const k = easeIO(seg(t, spinStart, spinStart + SPIN));
    const rz = Math.PI * (fromTurns + (turns - fromTurns) * k);
    const lift = Math.sin(Math.PI * seg(t, spinStart, spinStart + SPIN)) * 0.9;
    const z = -DEPTH + lift;
    // Ease the tilt in after load so the first frame matches the still image exactly.
    const settle = easeIO(seg(t, 0.2, 1.4));
    const rx = ty * 0.3 * settle;
    const ry = tx * 0.4 * settle;
    draw(mul(T(cx + tx * 0.2 * scale, cy - 0.3 * scale - lift * 0.12, -DEPTH - 1.2), Sc(scale * 1.12 + lift * 0.06)), 0.5 * settle + 0.2, 2);
    draw(mul(T(cx, cy, z), mul(Ry(ry), mul(Rx(rx), mul(Rz(rz), Sc(scale))))), 1, 0);

    if (!readyCalled) {
      readyCalled = true;
      onReady();
    }
  };

  const loop = () => {
    frame = 0;
    if (!visible || document.hidden) return;
    render();
    frame = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!frame) frame = requestAnimationFrame(loop);
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  io.observe(stage);
  const onVisibility = () => {
    if (!document.hidden) start();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(() => measure());
  ro.observe(stage);
  ro.observe(box);
  start();

  return {
    setFace: (face) => {
      const want = face === "over" ? 1 : 0;
      if (turns % 2 === want) return;
      const t = (performance.now() - t0) / 1000;
      const k = easeIO(seg(t, spinStart, spinStart + SPIN));
      fromTurns = fromTurns + (turns - fromTurns) * k;
      turns = Math.ceil(fromTurns + 0.001);
      if (turns % 2 !== want) turns += 1;
      spinStart = t;
      start();
    },
    measure,
    destroy: () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onOrient);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
};
