#!/usr/bin/env python3
"""We direct, the model performs.

make.py already directs a skit: the script becomes shots, each shot is rendered in our PS2 3D world with the exact
camera, blocking, set and shirt print. This tool hands each shot to a video model (xAI Grok Imagine 1.5) as the
PINNED FIRST FRAME, with every character's picture as a reference and one preset voice per character, and asks it
to act and speak the line (native lip-synced speech). Then the takes are cut together with our captions, end card
and sound bed.

  python3 perform.py OUT_DIR --plan                 # free: prints every request and the price, sends nothing
  python3 perform.py OUT_DIR --go --cap 6.0         # paid: stops before any request that would pass the cap
  python3 perform.py OUT_DIR --assemble             # free: cut the takes already downloaded

OUT_DIR is a finished make.py run (shots.json, shot_NN/ frames). Prices: PRICE_PER_S below, from third-party rate
lists (xAI's own page does not print them); the cap counts against that estimate, so keep it conservative.
"""
import argparse, base64, io, json, math, os, subprocess, sys, time, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = 'https://api.x.ai/v1'
MODEL = 'grok-imagine-video-1.5'
PRICE_PER_S = {'480p': 0.08, '720p': 0.14}     # estimate, USD per generated second
IMG_PRICE = 0.01                                # per input image, estimate
VOICES = {'jester': 'leo', 'kevin': 'cosmo', 'chad': 'orion', 'bouncer': 'atlas', 'maya': 'ara', 'rater': 'lux'}
EXPR = {'shock': 'shocked, eyes wide', 'smug': 'a small smug smile', 'calm': 'calm and unbothered',
        'neutral': 'deadpan', 'angry': 'annoyed', 'sad': 'deflated', 'disgust': 'disgusted'}
WHO = {'jester': 'man in the jester hat', 'kevin': 'guy in the blue shirt', 'chad': 'tall blond guy in the jacket',
       'bouncer': 'bouncer in the black suit', 'maya': 'woman in the pink top', 'rater': 'guy with glasses and the striped shirt'}
LOOK = ('Early-2000s PlayStation 2 game cutscene: low-poly characters, blocky hair, low-res textures, '
        'simple lighting, slight stiffness like a 2004 game engine. Keep exactly the characters, clothes, '
        'set and camera framing of the first frame. No text, no subtitles, no logos added, no photorealism.')


def key():
    return os.environ.get('XAI_API_KEY', 'proxy-injects-this')


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': f'Bearer {key()}', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


def data_uri(path, size=None):
    from PIL import Image
    im = Image.open(path).convert('RGB')
    if size:
        im = im.resize(size, Image.NEAREST)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=92)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def first_frame(out, i):
    fs = sorted((out / f'shot_{i:02d}').glob('f_*.jpg'))
    return fs[0] if fs else None


def character_refs(out, shots):
    """One picture per character: the first frame of their closest single shot (our own render, so it matches)."""
    refs = {}
    for i, s in enumerate(shots):
        if s.get('kind') in ('single',) and s['who'] not in refs and first_frame(out, i):
            refs[s['who']] = first_frame(out, i)
    return refs


def plan(out, res):
    shots = json.loads((out / 'shots.json').read_text())
    refs = character_refs(out, shots)
    reqs = []
    for i, s in enumerate(shots):
        ff = first_frame(out, i)
        if not ff or s.get('kind') == 'chest':   # the shirt close-up stays our render: models garble printed words
            continue
        who = s['who']; dur = max(2, math.ceil(s['dur'])); W = lambda w: WHO.get(w, w)
        in_frame = [who] + ([s['partner']] if s.get('kind') in ('two', 'ots') and s.get('partner') else [])
        ref_names = [w for w in in_frame if w in refs and refs[w] != ff]
        voice_of = {}
        audios = []
        if s.get('say'):
            voice_of[who] = len(audios); audios.append({'voice_id': VOICES.get(who, 'leo')})
        tags = {w: f'<IMAGE_{k + 1}>' for k, w in enumerate(ref_names)}   # IMAGE_0 is the pinned first frame
        act = EXPR.get(s.get('expr', 'neutral'), 'deadpan')
        if s.get('kind') == 'walk':
            action = f'The {W(who)} walks toward the camera, slow and unbothered, carrying what he holds in the first frame.'
        elif s.get('kind') == 'chest':
            action = 'Hold on the shirt; the man breathes, tiny natural movement, the print stays perfectly readable.'
        elif s.get('say'):
            action = (f'The {W(who)}{" " + tags[who] if who in tags else ""} says exactly: "{s["say"]}" '
                      f'with the voice from <AUDIO_{voice_of[who]}>, {act}, with a natural small gesture. Lips match the words.')
        else:
            action = f'The {W(who)} reacts, {act}; nobody speaks.'
        others = [w for w in in_frame if w != who]
        if others:
            action += f' The {W(others[0])}{" " + tags[others[0]] if others[0] in tags else ""} listens and reacts naturally.'
        body = {'model': MODEL, 'prompt': f'{action} {LOOK}', 'image': {'url': str(ff)},
                'reference_images': [{'url': str(refs[w])} for w in ref_names],
                'duration': dur, 'aspect_ratio': '9:16', 'resolution': res}
        if audios:
            body['reference_audios'] = audios
        cost = dur * PRICE_PER_S[res] + IMG_PRICE * (1 + len(ref_names))
        reqs.append({'shot': i, 'body': body, 'cost': round(cost, 3), 'dur': s['dur']})
    return shots, reqs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--plan', action='store_true'); ap.add_argument('--go', action='store_true')
    ap.add_argument('--assemble', action='store_true'); ap.add_argument('--cap', type=float, default=0.0)
    ap.add_argument('--res', default='480p', choices=list(PRICE_PER_S)); ap.add_argument('--only')
    a = ap.parse_args()
    out = Path(a.out); takes = out / 'takes'; takes.mkdir(exist_ok=True)
    shots, reqs = plan(out, a.res)
    if a.only:
        keep = {int(x) for x in a.only.split(',')}; reqs = [r for r in reqs if r['shot'] in keep]
    total = sum(r['cost'] for r in reqs)
    for r in reqs:
        b = r['body']
        print(f"shot {r['shot']:2d} {b['duration']:2d}s ${r['cost']:.2f} refs={len(b['reference_images'])} "
              f"voice={[x['voice_id'] for x in b.get('reference_audios', [])]}\n   {b['prompt'][:220]}")
    print(f'{len(reqs)} takes, estimated ${total:.2f} at {a.res}')
    if a.plan:
        return
    if a.go:
        if a.cap <= 0:
            sys.exit('--go needs --cap (USD) from the owner\'s yes')
        ledger = takes / 'spend.jsonl'
        spent = sum(json.loads(l)['cost'] for l in ledger.read_text().splitlines()) if ledger.exists() else 0.0
        for r in reqs:
            dst = takes / f"shot_{r['shot']:02d}.mp4"
            if dst.exists():
                continue
            if spent + r['cost'] > a.cap:
                print(f'STOP at the cap: spent ~${spent:.2f}, next take ${r["cost"]:.2f}, cap ${a.cap:.2f}'); break
            b = json.loads(json.dumps(r['body']))
            b['image']['url'] = data_uri(b['image']['url'], (480, 854) if a.res == '480p' else (720, 1280))
            for x in b['reference_images']:
                x['url'] = data_uri(x['url'], (480, 854))
            job = call('POST', '/videos/generations', b)
            rid = job.get('request_id') or job.get('id')
            spent += r['cost']
            with ledger.open('a') as f:
                f.write(json.dumps({'shot': r['shot'], 'request_id': rid, 'cost': r['cost'], 't': time.time()}) + '\n')
            print(f"shot {r['shot']}: sent {rid}")
            t0 = time.time()
            while time.time() - t0 < 900:   # never re-send a hung run: wait, then report
                time.sleep(8)
                st = call('GET', f'/videos/{rid}')
                if st.get('status') == 'done':
                    urllib.request.urlretrieve(st['video']['url'], dst); print(f'  done -> {dst}'); break
                if st.get('status') in ('failed', 'expired'):
                    print(f'  FAILED: {st}'); break
            else:
                print(f'  still running after 15 min: {rid} (not re-sent)')
        print(f'spent ~${spent:.2f} of ${a.cap:.2f}')
    if a.assemble:
        assemble(out, shots)


def assemble(out, shots):
    """Cut the takes to each shot's length (the line lands where our timing put it), then our finish on top."""
    takes = out / 'takes'; parts = []
    for i, s in enumerate(shots):
        t = takes / f'shot_{i:02d}.mp4'
        p = takes / f'cut_{i:02d}.mp4'
        if t.exists():
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(t), '-t', f"{s['dur']:.3f}", '-vf',
                            'scale=1080:1920:flags=neighbor,fps=30,format=yuv420p', '-af', 'aresample=48000',
                            '-ac', '2', '-c:v', 'libx264', '-crf', '17', '-c:a', 'aac', str(p)], check=True)
        else:  # no take: our own render of the shot, silent
            nf = len(list((out / f'shot_{i:02d}').glob('f_*.jpg')))
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', f"{max(1, nf) / s['dur']:.4f}", '-i', str(out / f'shot_{i:02d}' / 'f_%04d.jpg'),
                            '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', f"{s['dur']:.3f}", '-vf',
                            'scale=1080:1920:flags=neighbor,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '17',
                            '-c:a', 'aac', '-shortest', str(p)], check=True)
        parts.append(p)
    lst = takes / 'list.txt'; lst.write_text(''.join(f"file '{p}'\n" for p in parts))
    raw = takes / 'performed_raw.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(raw)], check=True)
    final = out / 'performed.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-vf', f"ass={out / 'subs.ass'}", '-c:v', 'libx264',
                    '-crf', '18', '-c:a', 'aac', '-map_metadata', '-1', '-movflags', '+faststart', str(final)], check=True)
    print('DONE', final)


if __name__ == '__main__':
    main()
