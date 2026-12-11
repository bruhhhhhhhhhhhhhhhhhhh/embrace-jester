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

## COURT (v2 world, 12-10): game models, mocap, built sets

The world bible is `social/world/bible.md`. Scenes in `scenes/<id>.json` are rendered by `court.py`:

- Characters: Quaternius Universal Base Characters (CC0), dressed and shaped in code (`blender/build_lp.py`, specs in
  `cast_lp.json`): clothes cut from the body's own skin, per-bone girth, jaw/chin, hair kit, jester cap, glasses, chain,
  painted mouth sprites + a jaw shape key driven by Rhubarb (the way PS2 games did mouths).
- Acting: Universal Animation Library 1 + 2 (CC0, same skeleton): talking idles, folded arms, nods, head shakes, walks,
  sitting, drinking, dancing. Heads turn to whoever is talking; walks move at the clip's real speed.
- Sets: Downtown City MegaKit + Car Pack (CC0) in `blender/build_set.py` (the line outside Club Halo; club and forum
  interiors are first drafts). Each set saves its standing marks.
- One Blender run renders the whole timeline (`blender/scene_lp.py`): cameras cut by markers (wide, two, single,
  close, over-the-shoulder, follow, insert), a cutscene key light per shot.

```
bash social/cutscene/setup.sh && bash social/cutscene/court_kit.sh
python3 social/cutscene/court.py social/cutscene/scenes/c1-15.json --out /tmp/court/c1-15 --plan       # timing check
python3 social/cutscene/court.py social/cutscene/scenes/c1-15.json --out /tmp/court/c1-15 --frames 10,80 # free stills
```
Render farm: workflow `court.yml` (inputs scene, chunks) splits the frames across runners and returns court-<scene>.
