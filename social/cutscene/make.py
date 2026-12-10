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
import argparse, json, math, os, re, subprocess, sys, wave, hashlib, shutil, concurrent.futures as cf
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
    """A dry-erase board in marker: the rater's numbers and theories. text: a string or a list of lines (newest last)."""
    if isinstance(text, list):
        num = lambda t: bool(re.fullmatch(r"[\d.']+", t))
        if len(text) > 1 and num(text[-2]) and num(text[-1]):  # an older number crossed out, the new one under it
            return make_board_two(text[-2], text[-1], out)
        text = text[-1] if text else ''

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


def make_board_two(old, new, out):
    from PIL import Image, ImageDraw
    W, H = 1100, 800
    im = Image.new('RGB', (W, H), (240, 242, 240)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W - 1, H - 1), outline=(150, 150, 155), width=22)
    f1 = font('PermanentMarker-Regular.ttf', 150); f2 = font('PermanentMarker-Regular.ttf', 260)
    w = d.textlength(old, font=f1); d.text(((W - w) / 2, 60), old, fill=(25, 30, 120), font=f1)
    d.line(((W - w) / 2 - 20, 150, (W + w) / 2 + 20, 120), fill=(200, 16, 46), width=16)
    w = d.textlength(new, font=f2); d.text(((W - w) / 2, 300), new, fill=(200, 16, 46), font=f2)
    im.save(out)
    return out


def make_print(design, tee_dark, out):
    """The tee's front print from the script's shirt line: quoted words, small, on the wearer's left chest."""
    from PIL import Image, ImageDraw
    quotes = re.findall(r"'([^']{2,60})'", design) or re.findall(r'"([^"]{2,60})"', design)
    W, H = 1200, 1000  # covers the chest; the plane is 0.34 x 0.28 m
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ink = (236, 230, 214, 255) if tee_dark else (22, 20, 20, 255)
    cx, y = W // 2, 230  # centred: a wide line on the left chest got cut off in the chest insert
    serif = font('DejaVuSerif.ttf', 54)
    bold = font('LiberationSerif-Bold.ttf', 60)
    for i, q in enumerate(quotes[:2]):
        f = bold if q.isupper() else serif
        w = d.textlength(q, font=f); d.text((cx - w / 2, y), q, fill=ink, font=f); y += 100
        if i == 0 and q.isupper():  # a varsity line gets the crest under it
            red = (200, 16, 46, 255)
            for dx, dy in ((-50, -10), (0, -30), (50, -10)):
                d.polygon([(cx - 22, y + 70), (cx + dx, y + 30 + dy), (cx + 22, y + 70)], fill=red if dx == 0 else ink)
                d.ellipse((cx + dx - 9, y + 21 + dy, cx + dx + 9, y + 39 + dy), fill=ink)
            d.rectangle((cx - 40, y + 66, cx + 40, y + 80), fill=red); y += 110
    if not quotes:  # no product line in this video: the jester crest, big and centred so it reads on a phone
        red = (200, 16, 46, 255); k = 2.6; cx = W // 2; y0 = 330
        for dx, dy in ((-50, -10), (0, -30), (50, -10)):
            d.polygon([(cx - 22 * k, y0 + 70 * k), (cx + dx * k, y0 + (30 + dy) * k), (cx + 22 * k, y0 + 70 * k)], fill=red if dx == 0 else ink)
            d.ellipse((cx + (dx - 9) * k, y0 + (21 + dy) * k, cx + (dx + 9) * k, y0 + (39 + dy) * k), fill=ink)
        d.rectangle((cx - 40 * k, y0 + 66 * k, cx + 40 * k, y0 + 80 * k), fill=red)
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
    key = hashlib.sha1((json.dumps(spec, sort_keys=True) + (HERE / 'blender' / 'build_char.py').read_text()).encode()).hexdigest()[:8]  # a builder change rebuilds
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


PROP_WORDS = [('fridge', 'fridge'), ('velvet', 'rope'), ('rope', 'rope'), ('cord', 'rope'), ('speaker', 'speaker'),
              ('bags of ice', 'speaker'), ('houseplant', 'plant'), ('plant', 'plant')]
NUM_WORDS = {w: str(i) for i, w in enumerate(ONES)}


def board_numbers(text):
    """Numbers the rater says or writes: digits, heights, and number words at the start of a line ('six. strong frame.')."""
    found = re.findall(r"\d+'\d+|\d+\.\d+|\b\d+\b", text)
    m = re.match(r"\s*(\w+)[.!]", text.lower())
    if not found and m and m.group(1) in NUM_WORDS:
        found = [NUM_WORDS[m.group(1)]]
    return found


def plan(script, cast):
    """Beats -> shots. Staging like a game cutscene: a wide opener, over-the-shoulder shots and singles in turn,
    cutaways to the props the joke is about, a chest insert for the shirt, the payoff in a close single."""
    lines = list(script['skit']['lines'])
    shirt = script.get('shirt') or {}
    design = shirt.get('design', '')
    has_print = bool(design) and not re.search(r'\b(none|no product)\b', design.lower())
    beats = script['beats']
    order = []
    for b in beats:
        w = b.get('who') or who_in(b['show'], None)
        if w in cast and w not in order:
            order.append(w)
    side = {w: (1 if i % 2 == 0 else -1) for i, w in enumerate(order)}
    text_all = (script['skit'].get('set', '') + ' ' + ' '.join(b['show'] for b in beats)).lower()
    props = []
    for word, kind in PROP_WORDS:
        if word in text_all and kind not in props:
            props.append(kind)
    board = []       # what is written on the rater's board so far (newest last)
    shown_prop = set()
    shots = []
    last_speaker = None
    seen = set()
    wearer = bool(cast.get('jester', {}).get('print'))
    for bi, b in enumerate(beats):
        show = b['show']; low = show.lower()
        say = b.get('say')
        if say:
            who = b['who']
            ln = next((l for l in lines if l['who'] == who and l['text'].strip().lower() == say.strip().lower()), None)
            if ln:
                lines.remove(ln)
            expr = (ln or {}).get('expr', 'neutral'); close = (ln or {}).get('close', False)
            if has_print and who == 'jester' and 'chest' in low:
                shots.append({'who': 'jester', 'kind': 'chest', 'dur': 0.9, 'expr': 'calm'})
            # cut to the object the line is about, once (the fridge before "six. strong frame.")
            for word, kind in PROP_WORDS:
                if word in low and kind in ('fridge', 'plant') and kind not in shown_prop and who == 'rater':
                    shots.append({'who': who, 'kind': 'prop', 'prop': kind, 'dur': 0.8, 'expr': 'neutral'})
                    shown_prop.add(kind)
            shot = {'who': who, 'say': say, 'expr': expr, 'close': close}
        elif has_print and ('chest' in low or 'print' in low):
            shots.append({'who': 'jester', 'kind': 'chest', 'dur': min(1.3, max(0.9, b.get('dur', 1.2))), 'expr': 'calm'})
            continue
        else:
            hit = next((k for w, k in PROP_WORDS if w in low and k in ('fridge', 'plant')), None)
            if hit and hit not in shown_prop:
                shots.append({'who': who_in(show), 'kind': 'prop', 'prop': hit, 'dur': min(1.4, max(0.9, b.get('dur', 1.2))), 'expr': 'neutral'})
                shown_prop.add(hit)
                continue
            who = who_in(show)
            shot = {'who': who, 'expr': b.get('expr', 'shock' if who == 'rater' else 'calm'), 'close': bool(b.get('close', False)),
                    'dur': min(1.8, max(1.0, b.get('dur', 1.5)))}
        if b.get('text'):
            shot['text'] = b['text']                                  # on-screen words for a silent beat (an edit's caption)
        if not say and b.get('dur'):
            shot['dur'] = b['dur']
        # who is he talking to: the last other speaker, else the next one
        partner = last_speaker if last_speaker and last_speaker != shot['who'] else next(
            (x.get('who') for x in beats[bi + 1:] if x.get('who') and x.get('who') != shot['who']), None)
        named = [v for k, v in NAMES if say and re.search(r'\b' + k + r'\b', say.lower()) and v != shot['who']]
        if named:
            partner = named[0]                                       # "jester. you're good." is said to the jester
        if partner not in cast:
            partner = next((w for w in order if w != shot['who']), None)
        shot['partner'] = partner
        hero_walk = not say and (b.get('full') or re.search(r"full[- ]body|head to toe|slow[- ]?mo|slow motion", low)) and \
            re.search(r"\b(walks?|walking|steps? (in|past|through)|strolls?|goes in|heads? in|enters?)\b", low)
        if hero_walk:
            shot['kind'] = 'walk'; shot['full'] = True              # hero entrance: whole body, feet on the ground
            shot['steps'] = 1.0 if re.search(r"slow", low) else 1.7
        elif not say and shot.get('close'):
            shot['kind'] = 'single'                                 # a silent reaction close-up (shock, smirk)
        elif not shots and partner and not shot.get('close'):
            shot['kind'] = 'two'                                    # the opener sets the room
        elif partner and ('two-shot' in low or 'two shot' in low) and not any(x.get('kind') == 'two' for x in shots[-1:]):
            shot['kind'] = 'two'                                    # the script asks for both in frame
        elif partner and shot['who'] not in seen and shots:
            shot['kind'] = 'two'                                    # a new face enters next to someone we know
            shot['close'] = False
        elif not say and re.search(r"\b(walks?|walking|steps? (in|past|through)|strolls?|goes in|heads? in|enters?)\b", low):
            shot['kind'] = 'walk'                                   # the win happens on screen: he walks in
            if b.get('full') or re.search(r"full[- ]body|head to toe|slow[- ]?mo|slow motion", low):
                shot['full'] = True                                 # hero entrance: whole body, feet on the ground
                shot['steps'] = 1.0 if re.search(r"slow", low) else 1.7
        elif not say and len({w for k, w in NAMES if k in low}) >= 2 and partner:
            shot['kind'] = 'two'                                    # action between people (the rope opens, he walks in)
        elif shot.get('close') or not partner:
            shot['kind'] = 'single'
        else:
            prev_kind = shots[-1].get('kind') if shots else None
            shot['kind'] = 'ots' if prev_kind != 'ots' and say else 'single'
        if shot['who'] == 'rater':
            if any(k in low for k in ('board', 'chart', 'clipboard', 'graph', 'whiteboard')) or board:
                q = re.findall(r"'([^']{1,40})'", show)
                new = q[:1] or board_numbers(show) or board_numbers(say or '')
                for t in new:
                    if t not in board:
                        board.append(t)
                shot['board'] = list(board[-2:]) if board else []
                if shot['kind'] == 'single':
                    shot['close'] = False                          # the board has to be in frame
        shot['side'] = side.get(shot['who'], 1)
        shots.append(shot)
        seen.add(shot['who'])
        if shot.get('kind') == 'two' and shot.get('partner'):
            seen.add(shot['partner'])
        if say:
            last_speaker = shot['who']
        if say and shot['who'] == 'jester' and wearer and not any(x.get('kind') == 'chest' for x in shots) and bi < len(beats) - 1:
            shots.append({'who': 'jester', 'kind': 'chest', 'dur': 0.9, 'expr': 'calm', 'side': side.get('jester', 1)})  # the merch, readable
    if shots and shots[-1].get('say'):
        last = shots[-1]
        if sum(x['who'] == last['who'] and x.get('kind') not in ('chest',) for x in shots) == 1 and last.get('partner'):
            # a newcomer with the last word: a short wide beat shows him in the room, then the payoff on his face
            shots.insert(len(shots) - 1, {'who': last['who'], 'kind': 'two', 'partner': last.get('partner'), 'expr': 'calm',
                                          'close': False, 'dur': 0.8, 'side': last.get('side', 1)})
        last['kind'] = 'single'; last['close'] = True               # the payoff lands on a face
    for s in shots:
        s.setdefault('side', side.get(s['who'], 1))
    return shots, has_print, design, props


# ---------------------------------------------------------------- main

def bed(n, where, speech=None, seed=11):
    """Sound under the whole clip, so no gap is dead air: low room tone everywhere, plus muffled club bass when the
    set is a club or a door (the music through the wall). Ducks a little under the voices."""
    rng = np.random.default_rng(seed)
    w = rng.standard_normal(n).astype(np.float32)
    room = np.cumsum(w); room -= np.convolve(room, np.ones(2400) / 2400, 'same')   # brown noise, drift removed
    room = room / max(1e-6, np.abs(room).max()) * 0.025
    out = room
    if re.search(r'club|door|bouncer|line|party|bar', where or '', re.I):
        t = np.arange(n) / SR; beat = 60 / 122
        ph = (t % beat)
        kick = np.sin(2 * np.pi * (48 + 70 * np.exp(-ph * 30)) * ph) * np.exp(-ph * 9)
        bass = 0.35 * np.sin(2 * np.pi * 55 * t) * (((t // (beat / 2)) % 2) == 1) * np.exp(-((t % (beat / 2)) * 6))
        m = (kick + bass).astype(np.float32)
        k = np.ones(40) / 40; m = np.convolve(np.convolve(m, k, 'same'), k, 'same')   # through a wall: lows only
        out = out + m / max(1e-6, np.abs(m).max()) * 0.09
    if speech is not None:
        env = np.convolve(np.abs(speech), np.ones(2400) / 2400, 'same')
        out = out * (1 - 0.5 * np.clip(env / 0.05, 0, 1))
    return out.astype(np.float32)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scripts'); ap.add_argument('--vid'); ap.add_argument('--out', required=True)
    ap.add_argument('--plan', action='store_true'); ap.add_argument('--fps', type=int, default=24)
    ap.add_argument('--workers', type=int, default=2); ap.add_argument('--samples', type=int, default=3)
    ap.add_argument('--res', default='270x480')  # PS2-era size; the finish scales x4 with hard pixels
    ap.add_argument('--look', default='ps2', choices=['ps2', 'clean'], help='ps2: soft, glowy, low-res game-cutscene finish')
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

    shots, has_print, design, props = plan(script, cast)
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
    if shots and shots[0].get('say'):
        shots[0]['dur'] = max(shots[0]['dur'], 1.5)          # the opener stays long enough to read the room
    shots[-1]['dur'] = round(shots[-1]['dur'] + 0.45, 3)  # the punchline lands before the hard cut
    t = 0.0
    for s in shots:
        s['start'] = round(t, 3); t += s['dur']
    total = t
    (out / 'shots.json').write_text(json.dumps(shots, indent=1))
    print(f'{len(shots)} shots, {total:.1f} s (script says {script.get("seconds")} s), set {hdri}')
    for i, s in enumerate(shots):
        k = s.get('kind', 'single') + ('-close' if s.get('close') else '') + (':' + s['prop'] if s.get('prop') else '')
        print(f"  {i:2d} {s['start']:5.2f}+{s['dur']:.2f} {s['who']:8} {k:13} {str(s.get('partner') or ''):8} {s['expr']:8} {'/'.join(s.get('board') or []):12} {s.get('say', '')}")
    print('  props:', ', '.join(props) or 'none')
    if a.plan:
        return

    # 3. characters (the jester wears this video's shirt; with no product in the script, a small crest)
    if has_print:
        tee, dark = tee_from(design)
        pr, quotes = make_print(design, dark, str(out / 'print.png'))
    else:
        tee, dark = (0.035, 0.035, 0.04), True
        pr, quotes = make_print('', dark, str(out / 'print.png'))
    jv = {'clothes': [[cast['jester']['clothes'][0][0], list(tee), 'top']] + cast['jester']['clothes'][1:], 'print': pr, 'print_size': [0.34, 0.28]}
    needed = {s['who'] for s in shots} | {s['partner'] for s in shots if s.get('partner')}
    blends = {w: char_blend(cast, w, jv if w == 'jester' else None) for w in sorted(needed) if w in cast}

    # 4. shots: the speaker stands at the origin facing -Y; the partner and props are placed around him per shot kind
    W, H = map(int, a.res.split('x'))
    jobs = []
    only = {int(x) for x in a.only.split(',')} if a.only else None

    def yaw_to(frm, to):
        return math.degrees(math.atan2(to[0] - frm[0], -(to[1] - frm[1])))

    for i, s in enumerate(shots):
        d = out / f'shot_{i:02d}'
        if only is not None and i not in only:
            continue
        if d.exists():
            shutil.rmtree(d)
        d.mkdir()
        frames = max(2, round(s['dur'] * a.fps))
        sd = s['side']; kind = s.get('kind', 'single')
        job = {'hdri': str(ASSETS / 'hdri' / f'{hdri}.hdr'), 'hdri_rot': rot0 + (0 if sd > 0 else 150), 'frames': frames,
               'fps': a.fps, 'out_dir': str(d), 'res': [W, H], 'expr': s['expr'], 'close': s.get('close', False),
               'side': sd, 'yaw': -9 * sd, 'seed': i + 7, 'samples': a.samples, 'kind': kind}
        if a.look == 'ps2':
            job['lowpoly'] = {'ratio': 0.12, 'tex': 96}             # a 2004 game: low-poly, tiny point-sampled textures
        if kind == 'walk' and s.get('full'):
            job.update({'full': True, 'floor': True, 'steps': s.get('steps', 1.8)})
        partner = s.get('partner')
        if kind == 'two' and partner in blends:
            pp = (0.66 * sd, 0.22)
            job['yaw'] = yaw_to((0, 0), pp) * 0.3                   # both cheat open to the camera (3/4, not profile)
            job['others'] = [{'blend': blends[partner], 'pos': list(pp), 'yaw': yaw_to(pp, (0, 0)) * 0.5}]
        elif kind == 'ots' and partner in blends:
            job['yaw'] = 0
            lp = (-0.44 * sd, -0.95)
            job['others'] = [{'blend': blends[partner], 'pos': list(lp), 'yaw': yaw_to(lp, (0, 0))}]
        elif kind == 'ots':
            job['kind'] = 'single'
        nxt = shots[i + 1] if i + 1 < len(shots) else None
        for o in job.get('others', []):                             # the listener's face: what he says next, if it's a reaction
            o.setdefault('react', nxt['expr'] if nxt and nxt.get('who') == partner and nxt.get('expr') in ('shock', 'angry', 'disgust', 'sad', 'smug') else 'nod')
        if kind == 'chest':
            job['print_aim'] = [0.0, -0.225] if quotes else [0.0, -0.27]
        # the set's props stand behind the speaker so they read in every angle; the cutaway frames one
        placed = []
        for p in props:
            if p == 'fridge':
                placed.append({'type': 'fridge', 'pos': [-0.85 * sd, 0.6]})
            elif p == 'rope':
                placed.append({'type': 'rope', 'pos': [0.55 * sd, 0.85]})
            elif p == 'speaker' and s['who'] == 'jester':
                placed.append({'type': 'speaker', 'pos': [0.42 * sd, -0.08]})
            elif p == 'plant':
                placed.append({'type': 'plant', 'pos': [0.7 * sd, 0.5]})
        if kind == 'prop':
            placed = [q for q in placed if q['type'] == s.get('prop')] or [{'type': s.get('prop'), 'pos': [0, 0.6]}]
            job['focus_prop'] = 0; job['hide_speaker'] = True
        job['props'] = placed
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
    ec = script.get('endcard')
    ec_dur = 2.6 if ec else 0.0
    if ec:  # freeze on the last frame: big words, then the comment keyword types itself into a comment bar
        last = seq / f'{n:05d}.jpg'
        for _ in range(round(ec_dur * a.fps)):
            n += 1; os.link(last, seq / f'{n:05d}.jpg')
    t_end = total; total += ec_dur
    mix = np.zeros(int((total + 0.5) * SR), dtype=np.float32)
    for s in shots:
        if s.get('wav'):
            with wave.open(s['wav']) as w:
                x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32767
            p = int((s['start'] + lead) * SR); mix[p:p + len(x)] += x[: len(mix) - p]
    mix = mix[: int(total * SR)]
    mix += bed(len(mix), script['skit'].get('set', ''), speech=mix)
    with wave.open(str(out / 'mix.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())

    def ts(x):
        h = int(x // 3600); m = int(x % 3600 // 60); sec = x % 60
        return f'{h}:{m:02d}:{sec:05.2f}'
    ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1080', 'PlayResY: 1920', '', '[V4+ Styles]',
           'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
           'Style: Sub,Liberation Sans,92,&H0000E6FF,&H0000E6FF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,6,2,2,70,70,430,1',
           'Style: Big,Liberation Sans,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,1,0,0,0,100,100,0,0,1,9,3,5,60,60,0,1',
           'Style: Top,Liberation Sans,84,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,1,0,0,0,100,100,0,0,1,7,2,8,70,70,170,1',
           'Style: Bar,Liberation Sans,66,&H00303030,&H00303030,&H00FFFFFF,&H00FFFFFF,1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1',
           '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
    # captions: short, big chunks (2-3 words) timed across the spoken line, not one long sentence
    for s in shots:
        if s.get('say'):
            words = s['say'].split()
            chunks, cur = [], []
            for w_ in words:
                cur.append(w_)
                if len(cur) >= 3 or w_[-1:] in '.?!,':
                    chunks.append(' '.join(cur)); cur = []
            if cur:
                chunks.append(' '.join(cur))
            t0 = s['start'] + lead; span = max(0.4, s.get('voice_len', s['dur'] - lead))
            tot = sum(len(c) + 3 for c in chunks)
            for k, c in enumerate(chunks):
                d_ = span * (len(c) + 3) / tot
                st = t0 if k == 0 else t0 + 0.0
                en = t0 + d_ if k < len(chunks) - 1 else s['start'] + s['dur'] - 0.02
                ass.append(f"Dialogue: 0,{ts(max(s['start'], st - (lead if k == 0 else 0)))},{ts(en)},Sub,,0,0,{110 if 'board' in s else 0},,{c}")
                t0 += d_
    for s in shots:
        if s.get('text'):
            ass.append(f"Dialogue: 1,{ts(s['start'] + 0.05)},{ts(s['start'] + s['dur'])},Top,,0,0,0,,{s['text']}")
    if ec:
        ass.append(f"Dialogue: 1,{ts(t_end + 0.15)},{ts(total)},Big,,0,0,0,,{{\\fad(120,0)}}{ec.get('words', '')}")
        kw = ec.get('keyword', 'JESTER')
        ta = t_end + 0.9
        box = '{\\an7\\pos(80,1600)\\1c&HFFFFFF&\\bord0\\shad0\\p1}m 0 0 l 920 0 920 130 0 130{\\p0}'
        ass.append(f"Dialogue: 1,{ts(ta)},{ts(total)},Bar,,0,0,0,,{box}")
        ass.append(f"Dialogue: 2,{ts(ta)},{ts(ta + 0.35)},Bar,,0,0,0,,{{\\an4\\pos(120,1665)\\1c&H888888&\\bord0}}Add a comment...")
        for k in range(1, len(kw) + 1):
            st = ta + 0.35 + 0.11 * (k - 1); en = total if k == len(kw) else st + 0.11
            ass.append(f"Dialogue: 2,{ts(st)},{ts(en)},Bar,,0,0,0,,{{\\an4\\pos(120,1665)\\1c&H000000&\\bord0}}{kw[:k]}|")
    (out / 'subs.ass').write_text('\n'.join(ass) + '\n')
    final = out / f"{script.get('vid', 'cutscene')}.mp4"
    if a.look == 'ps2':
        # PS2 cutscene finish: drawn small and soft, a warm bloom, rich colour, a light film of noise, then scaled up;
        # the yellow subtitles go on last at full size so they stay crisp like the game's
        vf = ('eq=contrast=1.08:saturation=1.2:gamma=0.97,format=gbrp,split[a][b];'
              '[b]gblur=sigma=2.5[g];[a][g]blend=all_mode=screen:all_opacity=0.22,'   # eq must run before gbrp (it shifts colour in RGB)
              f'scale=1080:1920:flags=neighbor,format=yuv420p,noise=alls=3:allf=t,vignette=PI/6,'
              f"ass={out / 'subs.ass'}")
    else:
        vf = ('scale=1080:1920:flags=lanczos,eq=contrast=1.05:saturation=1.1,'
              f"unsharp=5:5:0.45,ass={out / 'subs.ass'}")
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(a.fps), '-i', str(seq / '%05d.jpg'), '-i', str(out / 'mix.wav'),
         '-filter_complex', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '30',
         '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest',
         '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact',
         '-bsf:v', 'filter_units=remove_types=6', '-movflags', '+faststart', str(final)])
    print('DONE', final, f'{total:.1f} s')


if __name__ == '__main__':
    main()
