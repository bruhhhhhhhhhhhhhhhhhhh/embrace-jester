# Store reels ($0)

Code-made vertical videos for Embrace Jester: no credit sites, no AI video. Each template is an HTML page that draws one frame for any time `t`; `render.cjs` steps through the frames with Playwright and encodes a silent 1080x1920 MP4 with ffmpeg (metadata stripped).

```bash
node render.cjs stat-check     # -> out/stat-check.mp4 and out/stat-check-cover.jpg
```

- Templates: `templates/*.html` (`stat-check`, `psl-scale`, `new-meta`, `deck`). Shared look in `lib.css`, helpers and the drawn tee in `lib.js`.
- Assets: `assets/` holds the Drop 01 print files. A new design = drop its PNG in `assets/` and add its tee colour to `TEE_COLOR`.
- Safe zone: words stay between y 220 and 1400 so the TikTok and Reels buttons don't cover them.
- Sound: files are silent on purpose. Add a trending sound in the app when posting.
- Captions: `captions.md`, written for each video.
- About 15 seconds to render a 10-second reel on a cloud session.

## PS2 cutscene skits (talking faces + free voices)
`node skit.cjs <skit>` reads `skits/<skit>.json` (lines: who, text, expr, close) and `skits/cast.json` (each character's look,
Piper voice, pitch, speed), makes the voices with Piper (open source, runs here, $0), renders `templates/cutscene.html`
(engine `templates/cut.js`) and writes `out/<skit>.mp4` with the dialogue. `--sheet t1 t2 ...` makes a free check sheet.
Voices: `pip install piper-tts`, then put the `.onnx` + `.onnx.json` files from huggingface.co/rhasspy/piper-voices
(en_US-ryan-high, en_US-joe-medium, en_US-amy-medium) in `voices/`.
