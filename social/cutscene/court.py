#!/usr/bin/env python3
"""COURT scene maker ($0): a scene script in, a PS2 game-cutscene MP4 out, in the Embrace Jester world.

    python3 court.py SCENE.json --out DIR [--plan] [--res 270x480] [--samples 8] [--frames 1,40,90]

A scene is one place (a set from blender/build_set.py) and a list of beats. Each beat is one shot:
  {"who": "bouncer", "say": "Stat card.", "to": "jester", "act": "Idle_Talking_Loop", "cam": "single",
   "react": {"kevin": "Yes"}, "text": "TUTORIAL: ...", "dur": 1.2, "walk": "door"}
  who    the character the shot is about (talks if "say", walks if "walk" = a mark name of the set)
  to     who they talk or look at (everyone else looks at the speaker unless told otherwise)
  act    the speaker's mocap clip (default Idle_Talking_Loop); react = listeners' clips for this beat
  cam    wide / two / single / close / ots / follow / insert (default: single when talking, follow when walking)
Cast and start marks: "cast": {"jester": {"mark": "front", "idle": "Idle_Loop"}, ...}. Voices come from cast.json.
Steps: red-line lint -> Kokoro voices -> Rhubarb mouths -> one Blender run for the whole timeline -> PS2 finish,
yellow subtitles, voices + room bed, metadata stripped.
"""
import argparse, json, math, os, subprocess, sys, wave, hashlib, shutil
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import make  # noqa: E402  (tts, lipsync, bed, speakable, run, ASSETS, BLENDER, JESTER_TOOL)

LPDIR = Path(os.environ.get('COURT_BUILD', '/tmp/court'))
SR = make.SR
# Rhubarb mouth shapes -> painted sprite factors (open, wide, o) + jaw drop
VIS = {'A': (0, 0, 0, 0.0), 'B': (0.55, 0, 0, 0.25), 'C': (1.0, 0, 0, 0.55), 'D': (0, 1.0, 0, 1.0), 'E': (0, 0, 0.75, 0.45),
       'F': (0, 0, 1.0, 0.25), 'G': (0.3, 0, 0, 0.15), 'H': (0.7, 0, 0, 0.45), 'X': (0, 0, 0, 0.0)}


def built(kind, name, builder, extra):
    """Build a character or set once per builder version + spec (cached by hash)."""
    src = (HERE / 'blender' / builder).read_text()
    key = hashlib.sha1((src + json.dumps(extra, sort_keys=True)).encode()).hexdigest()[:8]
    out = LPDIR / f'{kind}-{name}-{key}.blend'
    if not out.exists():
        LPDIR.mkdir(parents=True, exist_ok=True)
        if kind == 'char':
            make.run([make.BLENDER, '-b', '--factory-startup', '-P', str(HERE / 'blender' / builder), '--',
                      str(HERE / 'cast_lp.json'), name, str(out)], log=str(out) + '.log')
        else:
            make.run([make.BLENDER, '-b', '--factory-startup', '-P', str(HERE / 'blender' / builder), '--', name, str(out)],
                     log=str(out) + '.log')
    return out


BATCH = 12  # frames per Blender run: one long EEVEE run crashed after ~45 frames on every farm runner (12-11)


def render_batches(job, out, set_blend):
    """Render job['range'] in short Blender runs, skipping frames already on disk; a crashed batch gets one retry."""
    lo, hi = job['range']
    for tries in range(2):
        todo = [f for f in range(lo, hi + 1) if not (out / 'frames' / f'f_{f:04d}.jpg').exists()]
        if not todo:
            return
        runs, cur = [], [todo[0]]
        for f in todo[1:]:
            if f == cur[-1] + 1 and len(cur) < BATCH:
                cur.append(f)
            else:
                runs.append(cur); cur = [f]
        runs.append(cur)
        for r in runs:
            jb = dict(job, range=[r[0], r[-1]])
            (out / 'job_batch.json').write_text(json.dumps(jb, indent=1))
            res = make.run([make.BLENDER, '-b', str(set_blend), '--python-exit-code', '1', '-P', str(HERE / 'blender' / 'scene_lp.py'), '--',
                            str(out / 'job_batch.json')], log=str(out / f'render_{r[0]:04d}.log'), check=False)
            print(f'  frames {r[0]}-{r[-1]}: ' + ('ok' if res.returncode == 0 else f'crashed (exit {res.returncode})'), flush=True)
    left = [f for f in range(lo, hi + 1) if not (out / 'frames' / f'f_{f:04d}.jpg').exists()]
    if left:
        sys.exit(f'frames still missing after retry: {left}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scene'); ap.add_argument('--out', required=True)
    ap.add_argument('--plan', action='store_true'); ap.add_argument('--fps', type=int, default=24)
    ap.add_argument('--res', default='270x480'); ap.add_argument('--samples', type=int, default=8)
    ap.add_argument('--frames', help='render only these frames (comma list) as a free check')
    ap.add_argument('--look', default='ps2', choices=['ps2', 'clean'])
    ap.add_argument('--chunk', help='i/N: render only the i-th of N equal frame ranges (render farm), then stop')
    ap.add_argument('--assemble', action='store_true', help='frames already in OUT/frames: skip the render, finish the MP4')
    a = ap.parse_args()
    scene = json.loads(Path(a.scene).read_text())
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    (out / 'scene.json').write_text(json.dumps(scene, indent=1))
    voices = json.loads((HERE / 'cast.json').read_text())
    lp = json.loads((HERE / 'cast_lp.json').read_text())

    # 1. red lines on every word of the scene
    if Path(make.JESTER_TOOL).exists():
        r = make.run([sys.executable, make.JESTER_TOOL, 'lint', str(out / 'scene.json')], check=False)
        print('lint:', r.stdout.strip()[-300:])
        if r.returncode != 0:
            sys.exit('red-line lint failed: not rendering')

    # 2. set + cast (cached builds)
    set_blend = built('set', scene['set'], 'build_set.py', {})
    marks = json.loads(Path(str(set_blend) + '.marks.json').read_text())
    cids = list(scene['cast'])
    chars = {c: str(built('char', c, 'build_lp.py', lp[c])) for c in cids}

    # 3. voices + mouths
    fps = a.fps
    lead, tail = 0.12, 0.25
    kok = None
    for i, b in enumerate(scene['beats']):
        if b.get('say'):
            if kok is None:
                from kokoro_onnx import Kokoro
                kok = Kokoro(str(make.ASSETS / 'kokoro.onnx'), str(make.ASSETS / 'voices.bin'))
            v = voices[b['who']]
            wav = str(out / f'line_{i:02d}.wav')
            b['wav'] = wav
            b['voice_len'] = make.tts(kok, b['say'], v['voice'], v.get('speed', 1.0), wav)
            b['cues'] = make.lipsync(wav, make.speakable(b['say']), str(out / f'line_{i:02d}.json'))
            b['dur'] = round(max(b.get('dur', 0), b['voice_len'] + lead + tail), 3)

    # 4. timeline: positions, segments, looks, mouths, cameras
    pos = {c: list(marks[scene['cast'][c]['mark']]) for c in cids}
    idle = {c: scene['cast'][c].get('idle', 'Idle_Loop') for c in cids}
    for c in cids:  # a small nudge off the mark (so a walker's path stays clear)
        off = scene['cast'][c].get('offset')
        if off:
            pos[c] = [pos[c][0] + off[0], pos[c][1] + off[1], pos[c][2], pos[c][3]]
        pos[c][3] += scene['cast'][c].get('turn', 0)
    actors = {c: {'pos': pos[c][:3], 'yaw': pos[c][3]} for c in cids}
    segs = {c: [] for c in cids}; looks = {c: [] for c in cids}; mouths = {c: [] for c in cids}; cams = []
    t = 0.0
    for i, b in enumerate(scene['beats']):
        who = b['who']
        if b.get('walk'):
            to = marks[b['walk']]
            dist = math.dist(pos[who][:2], to[:2])
            b['dur'] = round(max(b.get('dur', 0), dist / (1.3 / 32 * 24) + 0.4), 3)
        b.setdefault('dur', 1.2)
        f0 = int(round(t * fps)) + 1; f1 = int(round((t + b['dur']) * fps))
        b['start'] = round(t, 3); b['f0'], b['f1'] = f0, f1
        talk_to = b.get('to')
        for c in cids:
            if c == who:
                if b.get('walk'):
                    to = marks[b['walk']]
                    segs[c].append({'f0': f0, 'f1': f1, 'action': b.get('act', 'Walk_Loop'), 'to': to})
                    pos[c] = list(to)
                else:
                    act = b.get('act') or ('Idle_Talking_Loop' if b.get('say') else idle[c])
                    seg = {'f0': f0, 'f1': f1, 'action': act, 'offset': (i * 17) % 40}
                    if b.get('face'):
                        tp = pos[b['face']] if b['face'] in pos else marks[b['face']]
                        seg['face'] = math.degrees(math.atan2(tp[0] - pos[c][0], -(tp[1] - pos[c][1])))
                    segs[c].append(seg)
                if talk_to:
                    looks[c].append([f0, talk_to])
            else:
                act = (b.get('react') or {}).get(c) or idle[c]
                segs[c].append({'f0': f0, 'f1': f1, 'action': act, 'offset': (i * 23 + len(c) * 7) % 40})
                if b.get('say') or b.get('walk'):
                    looks[c].append([f0, who])
        if b.get('cues'):
            st = f0 + int(lead * fps)
            for cue in b['cues']:
                fr = st + int(round(cue['start'] * fps))
                o, w_, oo, jw = VIS.get(cue['value'], VIS['X'])
                mouths[who].append([fr, o, w_, oo, jw])
            mouths[who].append([f1, 0, 0, 0, 0])
        kind = b.get('cam') or ('follow' if b.get('walk') else 'single' if b.get('say') else 'single')
        cam = {'f0': f0, 'f1': f1, 'kind': kind, 'who': who, 'partner': b.get('partner') or talk_to}
        if kind == 'wide':
            cam.update(scene.get('wide', {}))
        cams.append(cam)
        t += b['dur']
    total = t
    frames = int(round(total * fps))
    w, h = map(int, a.res.split('x'))
    job = {'props': scene.get('props', []), 'chars': chars, 'actors': actors, 'segs': segs, 'looks': looks, 'mouths': mouths, 'cams': cams,
           'frames': frames, 'fps': fps, 'res': [w, h], 'samples': a.samples, 'out': str(out / 'frames')}
    if a.frames:
        job['only_frames'] = [int(x) for x in a.frames.split(',')]
    if a.chunk:
        i, n = map(int, a.chunk.split('/'))
        per = math.ceil(frames / n)
        job['range'] = [i * per + 1, min(frames, (i + 1) * per)]
        if job['range'][0] > job['range'][1]:
            print('nothing to render in this chunk'); return
    (out / 'job.json').write_text(json.dumps(job, indent=1))
    print(f"{len(scene['beats'])} beats, {total:.1f} s, {frames} frames, set {scene['set']}")
    for b in scene['beats']:
        print(f"  {b['start']:5.2f}s {b['dur']:4.2f}s {b.get('cam') or '-':7} {b['who']:8} {b.get('say') or ('walk ' + b['walk'] if b.get('walk') else b.get('act', ''))}")
    if a.plan:
        return

    # 5. render the whole timeline in one Blender run
    if not a.assemble:
        if (out / 'frames').exists() and not a.frames and not a.chunk:
            shutil.rmtree(out / 'frames')
        if a.chunk:
            render_batches(job, out, set_blend)
        else:
            make.run([make.BLENDER, '-b', str(set_blend), '--python-exit-code', '1', '-P', str(HERE / 'blender' / 'scene_lp.py'), '--', str(out / 'job.json')],
                     log=str(out / 'render.log'))
        if a.frames or a.chunk:
            print('frames in', out / 'frames'); return
    got = len(list((out / 'frames').glob('f_*.jpg')))
    if got < frames:
        sys.exit(f'only {got}/{frames} frames in {out / "frames"}')

    # 6. sound: voices on the timeline + room bed
    mix = np.zeros(int((total + 0.5) * SR), dtype=np.float32)
    for b in scene['beats']:
        if b.get('wav'):
            with wave.open(b['wav']) as wv:
                x = np.frombuffer(wv.readframes(wv.getnframes()), dtype=np.int16).astype(np.float32) / 32767
            p = int((b['start'] + lead) * SR); mix[p:p + len(x)] += x[: len(mix) - p]
    mix = mix[: int(total * SR)]
    mix += make.bed(len(mix), scene['set'] + ' ' + scene.get('where', ''), speech=mix)
    with wave.open(str(out / 'mix.wav'), 'wb') as wv:
        wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())

    # 7. subtitles (big 2-3 word chunks) + on-screen game text
    def ts(x):
        return f'{int(x // 3600)}:{int(x % 3600 // 60):02d}:{x % 60:05.2f}'
    ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1080', 'PlayResY: 1920', '', '[V4+ Styles]',
           'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
           'Style: Sub,Liberation Sans,92,&H0000E6FF,&H0000E6FF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,6,2,2,70,70,430,1',
           'Style: Top,Liberation Sans,72,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB4000000,1,0,0,0,100,100,0,0,3,10,0,8,90,90,200,1',
           '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
    for b in scene['beats']:
        if b.get('say'):
            words = b['say'].split(); chunks, cur = [], []
            for w_ in words:
                cur.append(w_)
                if len(cur) >= 3 or w_[-1:] in '.?!,':
                    chunks.append(' '.join(cur)); cur = []
            if cur:
                chunks.append(' '.join(cur))
            t0 = b['start'] + lead; span = max(0.4, b['voice_len'])
            tot = sum(len(c) + 3 for c in chunks)
            for k, c in enumerate(chunks):
                d_ = span * (len(c) + 3) / tot
                en = t0 + d_ if k < len(chunks) - 1 else b['start'] + b['dur'] - 0.02
                ass.append(f"Dialogue: 0,{ts(b['start'] if k == 0 else t0)},{ts(en)},Sub,,0,0,0,,{c}")
                t0 += d_
        if b.get('text'):
            ass.append(f"Dialogue: 1,{ts(b['start'] + 0.05)},{ts(b['start'] + b['dur'])},Top,,0,0,0,,{b['text']}")
    (out / 'subs.ass').write_text('\n'.join(ass) + '\n')

    # 8. finish
    final = out / f"{scene.get('vid', 'court')}.mp4"
    if a.look == 'ps2':
        vf = ('eq=contrast=1.06:saturation=1.15:gamma=0.98,format=gbrp,split[a][b];'
              '[b]gblur=sigma=2.2[g];[a][g]blend=all_mode=screen:all_opacity=0.2,'
              f'scale=1080:1920:flags=neighbor,format=yuv420p,noise=alls=2:allf=t,vignette=PI/6,'
              f"ass={out / 'subs.ass'}")
    else:
        vf = f"scale=1080:1920:flags=lanczos,ass={out / 'subs.ass'}"
    make.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-start_number', '1',
              '-i', str(out / 'frames' / 'f_%04d.jpg'), '-i', str(out / 'mix.wav'),
              '-filter_complex', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '30',
              '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest',
              '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact',
              '-bsf:v', 'filter_units=remove_types=6', '-movflags', '+faststart', str(final)])
    print('DONE', final, f'{total:.1f} s')


if __name__ == '__main__':
    main()
