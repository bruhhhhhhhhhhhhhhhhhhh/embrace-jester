// Free check: renders chosen moments of a template into one contact sheet (out/<template>-sheet.jpg).
// Usage: node still.cjs <template> 0 2.5 6 ...
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const http = require('http');
(async () => {
  const [name, ...ts] = process.argv.slice(2);
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((req, res) => {
    const f = path.join(__dirname, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(__dirname) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
  page.on('pageerror', (e) => console.error('page error', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/templates/${name}.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.READY !== false, null, { timeout: 30000 });
  const files = [];
  for (const t of ts) { await page.evaluate((t) => window.render(t), Number(t)); const f = path.join(out, `_s${files.length}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); files.push(f); }
  await browser.close(); server.close();
  const args = []; files.forEach((f) => args.push('-i', f));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', files.map((_, i) => `[${i}]scale=540:960[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${files.length}`, path.join(out, `${name}-sheet.jpg`)]);
  files.forEach((f) => fs.unlinkSync(f));
  console.log('out/' + name + '-sheet.jpg');
})();
