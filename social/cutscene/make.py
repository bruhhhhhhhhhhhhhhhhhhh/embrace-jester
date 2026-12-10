#!/usr/bin/env python3
"""Embrace Jester cutscene maker ($0): a judged script in, a PS2-style talking cutscene MP4 out.

    python3 make.py SCRIPTS.json --vid r1-01 --out DIR [--plan] [--fps 24] [--workers 2]

SCRIPTS.json is the judged round file (entries with a "script") or one script object.
Steps, all free and on this machine:
  1. red-line lint (yummy apps/supremes/bridge/jester.py lint), a NEVER word stops the run
  2. each line spoken by the character's Kokoro voice, mouth shapes from Rhubarb
  3. beats -> shots: who talks, close or chest-up, eyelines, the rater's board, the shirt insert
  4. each shot rendered in Blender (EEVEE) from the character's MakeHuman .blend on an HDRI set
  5. one MP4: PS2 finish (soft low-res look), yellow subtitles, voices mixed, metadata stripped
--plan stops after step 3 and prints the shot list (free check before a long render).
"""
import argparse, json, os, re, subprocess, sys, wave, hashlib, shutil, concurrent.futures as cf
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ASSETS = Path(os.environ.get('CUTSCENE_ASSETS', '/tmp/assets'))
BLENDER = os.environ.get('BLENDER', '/tmp/bl/blender-5.3.1-linux-x64/blender')
RHUBARB = os.environ.get('RHUBARB', str(ASSETS / 'Rhubarb-Lip-Sync-1.14.0-Linux' / 'rhubarb'))
JESTER_TOOL = os.environ.get('JESTER_TOOL', '/tmp/ymain/apps/supremes/bridge/jester.py')
CHARS = Path(os.environ.get('CUTSCENE_CHARS', '/tmp/chars'))
SR = 24000
NAMES = [('tall friend', 'chad'), ('rater', 'rater'), ('jester', 'jester'), ('bouncer', 'bouncer'), ('chad', 'chad'),
         ('maya', 'maya'), ('kevin', 'kevin')]

# Sets: words in the script's "set" -> an HDRI that lights the faces and is the blurred background.
SETS = [
    (('club', 'velvet', 'queue', 'street', 'outside a house', 'front door', 'outside'), 'cobblestone_street_night', 0, (1.0, 0.25, 0.6)),
    (('kitchen',), 'comfy_cafe', 0, None),
    (('hallway', 'corridor'), 'hotel_room', 0, None),
    (('living room', 'couch', 'house party', 'party'), 'wooden_lounge', 0, None),
    (('gym',), 'gym_01', 0, None),
    (('bar',), 'warm_bar', 0, None),
    (('office',), 'unfinished_office', 0, None),
]


def pick_set(text):
    t = (text or '').lower()
    for words, hdri, rot, rim in SETS:
        if any(w in t for w in words):
            return hdri, rot, rim
    return 'fireplace', 0, None


# ---------------------------------------------------------------- words
ONES = 'zero one two three four five six seven eight nine ten eleven twelve'.split()


def say_number(m):
    s = m.group(0)
    if "'" in s:  # height 5'11
        a, b = s.split("'")
        return f"{ONES[int(a)]} {ONES[int(b)] if b and int(b) < 13 else b}"
    if '.' in s:
        a, b = s.split('.')
        return f"{ONES[int(a)] if int(a) < 13 else a} point {' '.join(ONES[int(d)] for d in b)}"
    n = int(s)
    return ONES[n] if n < 13 else s


def speakable(text):
    t = re.sub(r"\b\d+'\d+\b|\b\d+\.\d+\b|\b\d+\b", say_number, text)
    t = re.sub(r'\biq\b', 'I Q', t, flags=re.I)
    t = t.replace('jestermaxxing', 'jester maxxing')
    return t


# ---------------------------------------------------------------- props
def font(name, size):
    from PIL import ImageFont
    for p in (ASSETS / 'fonts' / name, Path('/usr/share/fonts/truetype/liberation') / name, Path('/usr/share/fonts/truetype/dejavu') / name):
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size)


def make_board(text, out, chart=True):
    """A dry-erase board in marker: the rater's numbers and theories."""
    from PIL import Image, ImageDraw
    W, H = 1100, 800
    im = Image.new('RGB', (W, H), (240, 242, 240)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W - 1, H - 1), outline=(150, 150, 155), width=22)
    if not text:  # a face diagram with measuring lines: the rater's homework
        cx, cy = W // 2, H // 2 + 10
        d.ellipse((cx - 170, cy - 250, cx + 170, cy + 260), outline=(25, 30, 120), width=10)
        for ex in (-75, 75):
            d.ellipse((cx + ex - 35, cy - 70, cx + ex + 35, cy - 35), outline=(25, 30, 120), width=8)
        d.line((cx - 120, cy + 150, cx + 120, cy + 150), fill=(25, 30, 120), width=8)
        for y2 in (cy - 52, cy + 40, cy + 150):
            d.line((cx - 330, y2, cx + 330, y2), fill=(200, 16, 46), width=5)
        d.line((cx - 110, cy - 95, cx + 120, cy - 40), fill=(200, 16, 46), width=5)
        im.save(out)
        return out
    lines = [text] if len(text) < 14 else re.findall(r'.{1,14}(?:\s|$)', text)
    size = 230 if len(text) <= 5 else (150 if len(text) <= 9 else 110)
    f = font('PermanentMarker-Regular.ttf', size)
    y = 70
    for ln in lines[:3]:
        w = d.textlength(ln.strip(), font=f); d.text(((W - w) / 2, y), ln.strip(), fill=(25, 30, 120), font=f); y += size * 1.1
    if chart and y < H - 230:
        x0, y0 = 160, H - 70
        d.line((x0, y0, W - 120, y0), fill=(20, 20, 20), width=8); d.line((x0, y0, x0, y + 20), fill=(20, 20, 20), width=8)
        pts = [(x0 + 40, y0 - 30), (x0 + 220, y0 - 90), (x0 + 400, y0 - 60), (x0 + 600, y0 - 170), (W - 160, y + 40)]
        d.line(pts, fill=(200, 16, 46), width=12)
    im.save(out)
    return out


def make_print(design, tee_dark, out):
    """The tee's front print from the script's shirt line: quoted words, small, on the wearer's left chest."""
    from PIL import Image, ImageDraw
    quotes = re.findall(r"'([^']{2,60})'", design) or re.findall(r'"([^"]{2,60})"', design)
    W, H = 1200, 1000  # covers the chest; the plane is 0.34 x 0.28 m
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ink = (236, 230, 214, 255) if tee_dark else (22, 20, 20, 255)
    cx, y = int(W * 0.70), 230  # wearer's left chest = viewer's right
    serif = font('DejaVuSerif.ttf', 64)
    bold = font('LiberationSerif-Bold.ttf', 70)
    for i, q in enumerate(quotes[:2]):
        f = bold if q.isupper() else serif
        w = d.textlength(q, font=f); d.text((cx - w / 2, y), q, fill=ink, font=f); y += 100
        if i == 0 and q.isupper():  # a varsity line gets the crest under it
            red = (200, 16, 46, 255)
            for dx, dy in ((-50, -10), (0, -30), (50, -10)):
                d.polygon([(cx - 22, y + 70), (cx + dx, y + 30 + dy), (cx + 22, y + 70)], fill=red if dx == 0 else ink)
                d.ellipse((cx + dx - 9, y + 21 + dy, cx + dx + 9, y + 39 + dy), fill=ink)
            d.rectangle((cx - 40, y + 66, cx + 40, y + 80), fill=red); y += 110
    im.save(out)
    return out, quotes


def tee_from(design):
    t = design.lower()
    if re.search(r'black (heavyweight )?tee|washed black|black heavyweight', t):
        return (0.035, 0.035, 0.04), True
    if 'cream' in t or 'white' in t or 'off-white tee' in t:
        return (0.78, 0.74, 0.64), False
    if 'grey' in t or 'gray' in t:
        return (0.35, 0.35, 0.36), True
    return (0.035, 0.035, 0.04), True


# ---------------------------------------------------------------- build
def run(cmd, log=None, check=True):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if log:
        Path(log).write_text(r.stdout)
    if check and r.returncode != 0:
        sys.exit(f'FAILED: {" ".join(map(str, cmd))}\n{r.stdout[-2000:]}')
    return r


def char_blend(cast, cid, variant=None):
    spec = dict(cast[cid])
    if variant:
        spec.update(variant)
    key = hashlib.sha1(json.dumps(spec, sort_keys=True).encode()).hexdigest()[:8]
    out = CHARS / f'{cid}-{key}.blend'
    if not out.exists():
        CHARS.mkdir(parents=True, exist_ok=True)
        tmp = CHARS / f'{cid}-{key}.json'; tmp.write_text(json.dumps({cid: spec}))
        run([BLENDER, '-b', '--factory-startup', '-P', str(HERE / 'blender' / 'build_char.py'), '--', str(tmp), cid, str(out), str(ASSETS)], log=str(out) + '.log')
    return str(out)


def tts(kokoro, text, voice, speed, out):
    samples, sr = kokoro.create(speakable(text), voice=voice, speed=speed, lang='en-us')
    samples = np.asarray(samples, dtype=np.float32)
    nz = np.nonzero(np.abs(samples) > 0.01)[0]  # trim silence at both ends
    if len(nz):
        samples = samples[max(0, nz[0] - int(0.02 * sr)): nz[-1] + int(0.05 * sr)]
    if sr != SR:
        idx = np.linspace(0, len(samples) - 1, int(len(samples) * SR / sr)); samples = np.interp(idx, np.arange(len(samples)), samples)
    samples = samples / max(1e-6, np.abs(samples).max()) * 0.85
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((samples * 32767).astype(np.int16).tobytes())
    return len(samples) / SR


def lipsync(wav, text, out):
    Path(out + '.txt').write_text(text)
    run([RHUBARB, '-f', 'json', '-r', 'phonetic', '-d', out + '.txt', '-o', out, wav])
    return json.loads(Path(out).read_text())['mouthCues']


# ---------------------------------------------------------------- plan
def who_in(text, default='jester'):
    t = (text or '').lower()
    hits = [(t.find(k), v) for k, v in NAMES if k in t]
    return min(hits)[1] if hits else default


def plan(script, cast):
    lines = list(script['skit']['lines'])
    shirt = script.get('shirt') or {}
    design = shirt.get('design', '')
    has_print = bool(design) and not re.search(r'\b(none|no product)\b', design.lower())
    order = []
    for b in script['beats']:
        w = b.get('who') or who_in(b['show'])
        if w in cast and w not in order:
            order.append(w)
    side = {w: (1 if i % 2 == 0 else -1) for i, w in enumerate(order)}
    board_text = None
    shots = []
    for b in script['beats']:
        show = b['show']; low = show.lower()
        if b.get('say'):
            who = b['who']
            ln = next((l for l in lines if l['who'] == who and l['text'].strip().lower() == b['say'].strip().lower()), None)
            if ln:
                lines.remove(ln)
            expr = (ln or {}).get('expr', 'neutral'); close = (ln or {}).get('close', False)
            if has_print and who == 'jester' and 'chest' in low:
                shots.append({'who': 'jester', 'aim': 'chest', 'dur': 0.9, 'expr': 'calm', 'side': side.get('jester', 1)})
            shot = {'who': who, 'say': b['say'], 'expr': expr, 'close': close}
        elif has_print and ('chest' in low or 'print' in low):
            shots.append({'who': 'jester', 'aim': 'chest', 'dur': min(1.4, max(0.9, b.get('dur', 1.2))), 'expr': 'calm', 'side': side.get('jester', 1)})
            continue
        else:
            who = who_in(show)
            shot = {'who': who, 'expr': 'shock' if who == 'rater' else 'calm', 'close': False, 'dur': min(1.8, max(1.0, b.get('dur', 1.5)))}
        if who == 'rater' and any(k in low for k in ('board', 'chart', 'clipboard', 'graph')):
            q = re.findall(r"'([^']{1,40})'", show)
            nums = re.findall(r"\d+'\d+|\d+\.\d+", show) or re.findall(r"\d+'\d+|\d+\.\d+", b.get('say', ''))
            board_text = (q[0] if q else (nums[-1] if nums else (board_text or '')))
        if who == 'rater' and board_text is not None:
            shot['board'] = board_text; shot['close'] = False  # the board has to be in frame
        shot['side'] = side.get(who, 1)
        shots.append(shot)
    return shots, has_print, design


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scripts'); ap.add_argument('--vid'); ap.add_argument('--out', required=True)
    ap.add_argument('--plan', action='store_true'); ap.add_argument('--fps', type=int, default=24)
    ap.add_argument('--workers', type=int, default=2); ap.add_argument('--samples', type=int, default=3)
    ap.add_argument('--res', default='432x768')
    ap.add_argument('--only', help='re-render only these shot numbers (e.g. 1,4) and keep the rest, then re-assemble')
    a = ap.parse_args()
    data = json.loads(Path(a.scripts).read_text())
    if isinstance(data, dict) and 'scripts' in data:
        script = next(e['script'] for e in data['scripts'] if e['script'].get('vid') == a.vid or e.get('folder') == a.vid)
    else:
        script = data
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    (out / 'script.json').write_text(json.dumps(script, indent=1))
    cast = json.loads((HERE / 'cast.json').read_text())

    # 1. red lines
    if Path(JESTER_TOOL).exists():
        r = run([sys.executable, JESTER_TOOL, 'lint', str(out / 'script.json')], check=False)
        print('lint:', r.stdout.strip()[-400:])
        if r.returncode != 0:
            sys.exit('red-line lint failed: not rendering')
    else:
        print('WARNING: jester.py not found, lint skipped (set JESTER_TOOL)')

    shots, has_print, design = plan(script, cast)
    hdri, rot0, rim = pick_set(script['skit'].get('set', ''))

    # 2. voices + mouths
    from kokoro_onnx import Kokoro
    kok = Kokoro(str(ASSETS / 'kokoro.onnx'), str(ASSETS / 'voices.bin'))
    lead, tail = 0.12, 0.22
    for i, s in enumerate(shots):
        if s.get('say'):
            c = cast[s['who']]
            wav = str(out / f'line_{i:02d}.wav')
            s['wav'] = wav
            s['voice_len'] = tts(kok, s['say'], c['voice'], c.get('speed', 1.0), wav)
            s['cues'] = lipsync(wav, speakable(s['say']), str(out / f'line_{i:02d}.json'))
            s['dur'] = round(max(0.9, s['voice_len'] + lead + tail), 3)
    shots[-1]['dur'] = round(shots[-1]['dur'] + 0.45, 3)  # the punchline lands before the hard cut
    t = 0.0
    for s in shots:
        s['start'] = round(t, 3); t += s['dur']
    total = t
    (out / 'shots.json').write_text(json.dumps(shots, indent=1))
    print(f'{len(shots)} shots, {total:.1f} s (script says {script.get("seconds")} s), set {hdri}')
    for i, s in enumerate(shots):
        print(f"  {i:2d} {s['start']:5.2f}+{s['dur']:.2f} {s['who']:8} {s.get('aim', 'close' if s.get('close') else 'mid'):6} {s['expr']:8} {s.get('board', ''):12} {s.get('say', '')}")
    if a.plan:
        return

    # 3. characters (the jester wears this video's shirt)
    jv = {}
    if has_print:
        tee, dark = tee_from(design)
        pr, quotes = make_print(design, dark, str(out / 'print.png'))
        jv = {'clothes': [[cast['jester']['clothes'][0][0], list(tee)]], 'print': pr, 'print_size': [0.34, 0.28]}
    else:
        jv = {'clothes': [[cast['jester']['clothes'][0][0], [0.035, 0.035, 0.04]]], 'print': None}
    blends = {}
    for w in sorted({s['who'] for s in shots}):
        blends[w] = char_blend(cast, w, jv if w == 'jester' else None)

    # 4. shots
    W, H = map(int, a.res.split('x'))
    jobs = []
    only = {int(x) for x in a.only.split(',')} if a.only else None
    for i, s in enumerate(shots):
        d = out / f'shot_{i:02d}'
        if only is not None and i not in only:
            continue
        if d.exists():
            shutil.rmtree(d)
        d.mkdir()
        frames = max(2, round(s['dur'] * a.fps))
        job = {'hdri': str(ASSETS / 'hdri' / f'{hdri}.hdr'), 'hdri_rot': rot0 + (0 if s['side'] > 0 else 150), 'frames': frames,
               'fps': a.fps, 'out_dir': str(d), 'res': [W, H], 'expr': s['expr'], 'close': s.get('close', False),
               'side': s['side'], 'yaw': -9 * s['side'], 'seed': i + 7, 'samples': a.samples, 'aim': s.get('aim')}
        if rim:
            job['rim_color'] = rim
        if s.get('cues'):
            job.update({'speaking': True, 'cues': s['cues'], 'voice_offset': lead})
        if 'board' in s:
            job['board'] = {'image': make_board(s['board'], str(out / f'board_{i:02d}.png'))}
        jf = out / f'shot_{i:02d}.json'; jf.write_text(json.dumps(job))
        jobs.append((i, s['who'], jf, frames))

    def render(j):
        i, who, jf, frames = j
        run([BLENDER, '-b', blends[who], '-P', str(HERE / 'blender' / 'shot.py'), '--', str(jf)], log=str(jf) + '.log')
        got = len(list((out / f'shot_{i:02d}').glob('f_*.jpg')))
        return i, got, frames
    with cf.ThreadPoolExecutor(a.workers) as ex:
        for i, got, frames in ex.map(render, jobs):
            print(f'  shot {i:02d}: {got}/{frames} frames')

    # 5. assemble
    seq = out / 'seq'
    if seq.exists():
        shutil.rmtree(seq)
    seq.mkdir()
    n = 0
    for i, s in enumerate(shots):
        for f in sorted((out / f'shot_{i:02d}').glob('f_*.jpg')):
            n += 1; os.link(f, seq / f'{n:05d}.jpg')
    mix = np.zeros(int((total + 0.5) * SR), dtype=np.float32)
    for s in shots:
        if s.get('wav'):
            with wave.open(s['wav']) as w:
                x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32767
            p = int((s['start'] + lead) * SR); mix[p:p + len(x)] += x[: len(mix) - p]
    mix = mix[: int(total * SR)]
    with wave.open(str(out / 'mix.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())

    def ts(x):
        h = int(x // 3600); m = int(x % 3600 // 60); sec = x % 60
        return f'{h}:{m:02d}:{sec:05.2f}'
    ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1080', 'PlayResY: 1920', '', '[V4+ Styles]',
           'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
           'Style: Sub,Liberation Sans,62,&H0000E6FF,&H0000E6FF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,4.5,2,2,90,90,300,1',
           '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
    for s in shots:
        if s.get('say'):
            ass.append(f"Dialogue: 0,{ts(s['start'] + 0.04)},{ts(s['start'] + s['dur'] - 0.02)},Sub,,0,0,0,,{s['say']}")
    (out / 'subs.ass').write_text('\n'.join(ass) + '\n')
    final = out / f"{script.get('vid', 'cutscene')}.mp4"
    vf = ('scale=432:768:flags=bilinear,scale=1080:1920:flags=bicubic,eq=contrast=1.06:saturation=1.12,'
          f"unsharp=5:5:0.35,ass={out / 'subs.ass'}")
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(a.fps), '-i', str(seq / '%05d.jpg'), '-i', str(out / 'mix.wav'),
         '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '30',
         '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest',
         '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact',
         '-bsf:v', 'filter_units=remove_types=6', '-movflags', '+faststart', str(final)])
    print('DONE', final, f'{total:.1f} s')


if __name__ == '__main__':
    main()
