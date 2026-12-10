// $0 reel maker: renders an HTML template frame by frame and encodes a silent 1080x1920 MP4.
// Usage: node render.cjs <template> [fps]   ->  out/<template>.mp4   (still: out/<template>-cover.jpg)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

(async () => {
  const name = process.argv[2];
  const fps = Number(process.argv[3] || 30);
  if (!name) throw new Error('usage: node render.cjs <template> [fps]');
  const out = path.join(__dirname, 'out');
  fs.mkdirSync(out, { recursive: true });
  // tiny local server: 3D templates load ES modules and textures, which file:// blocks
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const f = path.join(__dirname, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(__dirname) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => { console.error('page error', e.message); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/templates/${name}.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.READY !== false, null, { timeout: 30000 }); // 3D templates set READY=false until loaded
  const duration = await page.evaluate(() => window.DURATION);
  const total = Math.round(duration * fps);
  // -map_metadata -1 and bitexact strip encoder tags (metadata rule); no audio track (sound is added in-app).
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-map_metadata', '-1', '-metadata:s:v', 'encoder=', '-metadata:s:v', 'handler_name=', '-fflags', '+bitexact', '-flags:v', '+bitexact', path.join(out, name + '.raw.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < total; i++) {
    await page.evaluate((t) => window.render(t), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i === 0) fs.writeFileSync(path.join(out, name + '-cover.jpg'), buf);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  // second pass: copy the stream into a clean container so no encoder tag is left
  await new Promise((r, j) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(out, name + '.raw.mp4'), '-c', 'copy', '-bsf:v', 'filter_units=remove_types=6', '-map_metadata', '-1',
    '-metadata:s:v:0', 'encoder=', '-metadata:s:v:0', 'handler_name=', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-movflags', '+faststart',
    path.join(out, name + '.mp4')], { stdio: 'inherit' }).on('close', (c) => (c ? j(new Error('remux failed')) : r())));
  fs.unlinkSync(path.join(out, name + '.raw.mp4'));
  await browser.close();
  server.close();
  console.log(`${name}: ${total} frames, ${duration}s -> out/${name}.mp4`);
})();
