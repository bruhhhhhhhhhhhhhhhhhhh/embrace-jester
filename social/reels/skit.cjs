// $0 PS2 cutscene skit: voices (Piper, open source, runs here), talking faces, yellow subtitles.
// Usage: node skit.cjs <skit> [--sheet t1 t2 ...]   reads skits/<skit>.json + skits/cast.json
// -> out/<skit>.mp4 (1080x1920, dialogue audio only; music is added in the app), out/<skit>-cover.jpg
// Voices: models in voices/ (see README). Each cast member: voice model, pitch (semitones), speed.
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const http = require('http');

const FPS = 30, SR = 22050, GAP = 0.22, LEAD = 0.35, TAIL = 0.5, END = 1.8;
const dir = __dirname, out = path.join(dir, 'out');

function voiceLine(text, v, file) {
  const raw = file + '.tts.wav';
  execFileSync('python3', ['-m', 'piper', '-m', path.join(dir, 'voices', v.voice + '.onnx'), '-f', raw, '--length-scale', String(1 / (v.speed || 1))], { input: text, stdio: ['pipe', 'ignore', 'inherit'] });
  const f = Math.pow(2, (v.pitch || 0) / 12);
  // pitch shift without changing length, then mono float at SR
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', `aresample=48000,asetrate=${48000 * f},aresample=${SR},atempo=${(1 / f).toFixed(5)},highpass=f=70,acompressor=threshold=-18dB:ratio=3`, '-ac', '1', '-f', 'f32le', '-ar', String(SR), file]);
  fs.unlinkSync(raw);
  const b = fs.readFileSync(file); return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
}

function envelope(pcm) {
  const step = SR / FPS, env = [];
  for (let i = 0; i < pcm.length; i += step) {
    let s = 0; const n = Math.min(step, pcm.length - i);
    for (let j = 0; j < n; j++) s += pcm[Math.floor(i + j)] ** 2;
    env.push(Math.sqrt(s / Math.max(1, n)));
  }
  const max = Math.max(...env, 1e-6);
  return env.map((e) => Math.min(1, Math.max(0, (e / max - 0.12) * 1.25)) ** 0.8);
}

(async () => {
  const [name, flag, ...ts] = process.argv.slice(2);
  if (!name) throw new Error('usage: node skit.cjs <skit> [--sheet t...]');
  fs.mkdirSync(out, { recursive: true });
  const cast = JSON.parse(fs.readFileSync(path.join(dir, 'skits', 'cast.json')));
  const skit = JSON.parse(fs.readFileSync(path.join(dir, 'skits', name + '.json')));
  // 1. voices and timeline
  let t = LEAD; const lines = [], clips = [];
  skit.lines.forEach((l, i) => {
    const file = path.join(out, `${name}.${i}.f32`);
    const pcm = voiceLine(l.text, cast[l.who], file); fs.unlinkSync(file);
    const dur = pcm.length / SR;
    lines.push({ ...l, start: +t.toFixed(3), dur: +dur.toFixed(3), env: envelope(pcm) });
    clips.push([t, pcm]);
    t += dur + (l.pause ?? GAP);
  });
  const duration = +(t + TAIL + END).toFixed(2);
  const audio = new Float32Array(Math.ceil(duration * SR));
  for (const [at, pcm] of clips) audio.set(pcm, Math.floor(at * SR));
  const audioFile = path.join(out, name + '.audio.f32'); fs.writeFileSync(audioFile, Buffer.from(audio.buffer));
  const SKIT = { set: skit.set, hook: skit.hook, hookUntil: skit.hookUntil, duration, lines, cast: Object.fromEntries(Object.entries(cast).map(([k, v]) => [k, v.look])) };
  // 2. render
  const server = http.createServer((req, res) => {
    const f = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
  page.on('pageerror', (e) => { console.error('page error', e.message); process.exitCode = 1; });
  await page.addInitScript((s) => { window.SKIT = s; }, SKIT);
  await page.goto(`http://127.0.0.1:${server.address().port}/templates/cutscene.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.READY !== false, null, { timeout: 30000 });
  if (flag === '--sheet') { // free check: chosen moments side by side
    const files = [];
    for (const x of ts) { await page.evaluate((x) => window.render(x), Number(x)); const f = path.join(out, `_s${files.length}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); files.push(f); }
    const args = []; files.forEach((f) => args.push('-i', f));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', files.map((_, i) => `[${i}]scale=540:960[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${files.length}`, path.join(out, `${name}-sheet.jpg`)]);
    files.forEach((f) => fs.unlinkSync(f));
    console.log(lines.map((l) => `${l.start.toFixed(2)} ${l.who}: ${l.text}`).join('\n'));
  } else {
    const raw = path.join(out, name + '.raw.mp4'), total = Math.round(duration * FPS);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', audioFile,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-shortest',
      '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact', raw], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < total; i++) {
      await page.evaluate((x) => window.render(x), i / FPS);
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === 0) fs.writeFileSync(path.join(out, name + '-cover.jpg'), buf);
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-c', 'copy', '-bsf:v', 'filter_units=remove_types=6', '-map_metadata', '-1',
      '-metadata:s:v:0', 'encoder=', '-metadata:s:v:0', 'handler_name=', '-metadata:s:a:0', 'handler_name=', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-movflags', '+faststart', path.join(out, name + '.mp4')]);
    fs.unlinkSync(raw);
    console.log(`${name}: ${total} frames, ${duration}s -> out/${name}.mp4`);
  }
  fs.unlinkSync(audioFile);
  await browser.close(); server.close();
})();
