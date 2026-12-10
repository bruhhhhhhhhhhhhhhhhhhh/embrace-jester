// Shared helpers for code-made reels. Every template sets window.DURATION (s) and window.render(t).
window.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
window.prog = (t, start, dur) => clamp((t - start) / dur);
window.ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
window.easeIO = (x) => (x = clamp(x), x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
window.$ = (s) => document.querySelector(s);
window.MARK = `<svg viewBox="-14 -6 228 206"><path d="M58 130 C50 76 22 54 2 74 C26 68 50 88 86 130 Z" fill="currentColor"/><path d="M142 130 C150 76 178 54 198 74 C174 68 150 88 114 130 Z" fill="currentColor"/><path d="M74 130 C74 80 84 40 100 10 C116 40 126 80 126 130 Z" fill="currentColor"/><circle cx="2" cy="76" r="11" fill="#c8102e"/><circle cx="100" cy="8" r="11" fill="#c8102e"/><circle cx="198" cy="76" r="11" fill="#c8102e"/><rect x="40" y="128" width="120" height="24" fill="currentColor"/><path d="M60 140 l8 -8 8 8 -8 8z M92 140 l8 -8 8 8 -8 8z M124 140 l8 -8 8 8 -8 8z" fill="#0b0b0b"/><path d="M40 152 L52 180 L64 158 L76 188 L88 158 L100 194 L112 158 L124 188 L136 158 L148 180 L160 152Z" fill="currentColor"/></svg>`;
document.querySelectorAll('[data-mark]').forEach((el) => (el.innerHTML = MARK));
// A garment drawn in code with the real print file on it, so dark-ink prints show on bone tees.
window.TEE_COLOR = { 'jestermaxxing': '#0b0b0b', 'mog-responsibly': '#efe9df', 'court-card': '#0b0b0b', 'stat-check': '#1b1a19', 'psl-theory': '#efe9df', 'the-fool': '#0b0b0b' };
window.tee = (design) => {
  const fill = TEE_COLOR[design] || '#0b0b0b';
  const chest = design === 'the-fool';
  return `<svg viewBox="0 0 300 330" style="width:100%;height:100%;display:block"><path d="M95 18 C112 32 188 32 205 18 L262 42 L292 104 L246 124 L234 96 L236 318 L64 318 L66 96 L54 124 L8 104 L38 42 Z" fill="${fill}" stroke="#4a4640" stroke-width="2"/>
  <path d="M95 18 C112 32 188 32 205 18" fill="none" stroke="#4a4640" stroke-width="5"/>
  <image href="../assets/${design}.png" x="${chest ? 170 : 85}" y="${chest ? 62 : 58}" width="${chest ? 44 : 130}" height="${chest ? 53 : 156}"/></svg>`;
};
document.querySelectorAll('[data-tee]').forEach((el) => (el.innerHTML = tee(el.dataset.tee)));
