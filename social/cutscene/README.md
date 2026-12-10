# Cutscenes ($0)

PS2/PS3-style talking cutscenes for Embrace Jester, made only with free tools on a CPU cloud box.

- Characters: MakeHuman bodies through MPFB2 in headless Blender (`cast.json`, `blender/build_char.py`). Face units (ARKit)
  give expressions, Meta visemes give the mouth. The jester's cloth hat and the shirt print are built in code.
- Voices: Kokoro-82M (each character has a fixed voice in `cast.json`). Mouths: Rhubarb Lip Sync.
- Sets: Poly Haven HDRIs (light + blurred background). Shots: `blender/shot.py` (three-point light, 70 mm lens with depth of
  field, slow push-in, blinks, idle sway, held whiteboard props, chest-print inserts).
- Finish: soft low-res PS2 look, yellow subtitles, voices mixed, metadata stripped (`make.py`).

```
bash social/cutscene/setup.sh                                  # once per box
python3 social/cutscene/make.py ROUND.json --vid r1-01 --out /tmp/cs/r1-01 --plan   # free shot list check
python3 social/cutscene/make.py ROUND.json --vid r1-01 --out /tmp/cs/r1-01          # render
```

Scripts come from the brand brain in the yummy repo (`apps/supremes/data/jester/`, judged rounds in `data/jester/lab/`).
`make.py` runs `bridge/jester.py lint` first (set `JESTER_TOOL`); finished videos go through
`jester.py judge brief DIR --stage reel --video FILE` and `judge decide` before John sees them.
Cast rules: Maya is an ordinary woman with her own reasons, never the prize or the villain; the rater is always the butt of the joke.
