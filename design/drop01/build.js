// Renders Drop 01 print files (4500x5400 transparent PNG) and a preview sheet.
const { chromium } = require('playwright');
const fs = require('fs');
const MARK = fs.readFileSync('' + __dirname + '/mark.svg.txt', 'utf8');
const BONE = '#efe9df', INK = '#0b0b0b', RED = '#c8102e';
const BF = "font-family:'UnifrakturMaguntia',serif";
const AR = "font-family:'Archivo',sans-serif";

// Each design is drawn in a 900x1080 print area (renders x5 = 4500x5400).
const designs = [
  { slug: 'jestermaxxing', name: 'Jestermaxxing tee', tee: INK, ink: BONE, svg: (i) => `
    <use href="#mk" x="370" y="150" width="160" height="160" style="color:${i};--bg:${INK};--acc:${RED}"/>
    <text x="450" y="470" text-anchor="middle" style="${BF};font-size:150px" fill="${i}">Jestermaxxing</text>
    <text x="450" y="540" text-anchor="middle" style="${AR};font-weight:800;font-size:30px;letter-spacing:14px" fill="${RED}">THE NEW META · EST. 2026</text>` },
  { slug: 'mog-responsibly', name: 'Mog responsibly tee', tee: BONE, ink: INK, svg: (i) => `
    <text x="450" y="360" text-anchor="middle" style="${BF};font-size:300px" fill="${i}">Mog</text>
    <text x="450" y="460" text-anchor="middle" style="${AR};font-weight:800;font-size:76px;letter-spacing:10px" fill="${i}">RESPONSIBLY</text>
    <text x="450" y="520" text-anchor="middle" style="${AR};font-weight:500;font-size:26px;letter-spacing:6px" fill="${RED}">FRAME CHECKS ARE NOT A WEAPON</text>` },
  { slug: 'court-card', name: 'Court card hoodie (back)', tee: INK, ink: BONE, svg: (i) => `
    <rect x="190" y="60" width="520" height="780" rx="34" fill="none" stroke="${i}" stroke-width="10"/>
    <rect x="216" y="86" width="468" height="728" rx="20" fill="none" stroke="${i}" stroke-width="3"/>
    <text x="250" y="190" text-anchor="middle" style="${BF};font-size:110px" fill="${i}">J</text>
    <use href="#mk" x="226" y="206" width="48" height="48" style="color:${RED};--bg:${INK};--acc:${i}"/>
    <g transform="rotate(180 450 450)"><text x="250" y="190" text-anchor="middle" style="${BF};font-size:110px" fill="${i}">J</text>
    <use href="#mk" x="226" y="206" width="48" height="48" style="color:${RED};--bg:${INK};--acc:${i}"/></g>
    <use href="#mk" x="290" y="270" width="320" height="320" style="color:${i};--bg:${INK};--acc:${RED}"/>
    <text x="450" y="660" text-anchor="middle" style="${BF};font-size:66px" fill="${i}">Embrace</text>
    <text x="450" y="722" text-anchor="middle" style="${BF};font-size:66px" fill="${i}">the Jester</text>
    <text x="450" y="960" text-anchor="middle" style="${AR};font-weight:800;font-size:30px;letter-spacing:16px" fill="${i}">DROP 01 · THE COURT</text>` },
  { slug: 'stat-check', name: 'Stat check hoodie', tee: '#1b1a19', ink: BONE, svg: (i) => {
    const rows = [['CANTHAL TILT', 0.92], ['JAWLINE', 0.88], ['FRAME', 0.81], ['HUNTER EYES', 0.95], ['AURA', 1]];
    return `<text x="450" y="150" text-anchor="middle" style="${BF};font-size:130px" fill="${i}">Stat Check</text>
    <line x1="140" y1="200" x2="760" y2="200" stroke="${i}" stroke-width="6"/>
    ${rows.map(([k, v], n) => `<text x="140" y="${290 + n * 96}" style="${AR};font-weight:800;font-size:38px;letter-spacing:4px" fill="${i}">${k}</text>
      <rect x="520" y="${258 + n * 96}" width="240" height="38" fill="none" stroke="${i}" stroke-width="4"/>
      <rect x="520" y="${258 + n * 96}" width="${240 * v}" height="38" fill="${i}"/>`).join('')}
    <line x1="140" y1="760" x2="760" y2="760" stroke="${i}" stroke-width="6"/>
    <rect x="300" y="800" width="300" height="90" fill="none" stroke="${RED}" stroke-width="8" transform="rotate(-6 450 845)"/>
    <text x="450" y="866" text-anchor="middle" style="${AR};font-weight:800;font-size:58px;letter-spacing:8px" fill="${RED}" transform="rotate(-6 450 845)">PASSED</text>` } },
  { slug: 'psl-theory', name: 'PSL theory tee', tee: BONE, ink: INK, svg: (i) => `
    <text x="450" y="210" text-anchor="middle" style="${AR};font-weight:800;font-size:96px;letter-spacing:6px" fill="${i}">PSL THEORY</text>
    <line x1="110" y1="380" x2="700" y2="380" stroke="${i}" stroke-width="8"/>
    ${[1,2,3,4,5,6,7,8].map((n) => `<line x1="${110 + (n - 1) * 84.3}" y1="350" x2="${110 + (n - 1) * 84.3}" y2="410" stroke="${i}" stroke-width="6"/>
      <text x="${110 + (n - 1) * 84.3}" y="470" text-anchor="middle" style="${AR};font-weight:800;font-size:40px" fill="${i}">${n}</text>`).join('')}
    <use href="#mk" x="730" y="300" width="140" height="140" style="color:${RED};--bg:${BONE};--acc:${i}"/>
    <text x="450" y="590" text-anchor="middle" style="${BF};font-size:72px" fill="${i}">the jester is off the chart</text>` },
  { slug: 'the-fool', name: 'The fool tee (left chest)', tee: INK, ink: RED, svg: () => `
    <use href="#mk" x="300" y="300" width="300" height="300" style="color:${RED};--bg:${INK};--acc:${BONE}"/>` },
];

const page = (body, bg) => `<!DOCTYPE html><html><head>
<link href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Archivo:wght@500;800&display=swap" rel="stylesheet">
<style>html,body{margin:0;background:${bg}}</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs>${MARK}</defs></svg>${body}</body></html>`;

(async () => {
  const b = await chromium.launch();
  fs.mkdirSync(__dirname + '/out', { recursive: true });
  // print files
  const p = await (await b.newContext({ viewport: { width: 900, height: 1080 }, deviceScaleFactor: 5 })).newPage();
  for (const d of designs) {
    await p.setContent(page(`<svg width="900" height="1080" viewBox="0 0 900 1080">${d.svg(d.ink)}</svg>`, 'transparent'), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${__dirname}/out/${d.slug}.png`, omitBackground: true });
  }
  // preview sheet: each design on a tee
  const tee = 'M95 18 C112 32 188 32 205 18 L262 42 L292 104 L246 124 L234 96 L236 318 L64 318 L66 96 L54 124 L8 104 L38 42 Z';
  const cards = designs.map((d) => `<figure><svg viewBox="0 0 300 330"><path d="${tee}" fill="${d.tee}" stroke="#555" stroke-width="1.5"/>
    <svg x="${d.slug === 'the-fool' ? 168 : 85}" y="${d.slug === 'the-fool' ? 70 : 60}" width="${d.slug === 'the-fool' ? 40 : 130}" height="${d.slug === 'the-fool' ? 48 : 156}" viewBox="0 0 900 1080">${d.svg(d.ink)}</svg></svg>
    <figcaption>${d.name}</figcaption></figure>`).join('');
  const sp = await (await b.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 })).newPage();
  await sp.setContent(page(`<style>body{font:600 20px Archivo,sans-serif;color:#efe9df;padding:24px}h1{font:400 44px UnifrakturMaguntia,serif;margin:0 0 4px}p{margin:0 0 16px;color:#aaa;font-weight:500}
    .g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;background:#2a2826;padding:14px}figcaption{text-align:center;margin-top:6px}</style>
    <h1>Drop 01: The Court</h1><p>Print files 4500x5400 PNG, transparent. Preview on plain tee shapes, not real mockups.</p><div class="g">${cards}</div>`, '#151413'), { waitUntil: 'networkidle' });
  await sp.evaluate(() => document.fonts.ready);
  await sp.screenshot({ path: __dirname + '/out/drop01-sheet.png', fullPage: true });
  await b.close();
})();
