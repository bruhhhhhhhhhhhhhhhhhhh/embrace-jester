# Draws the rater's chart prop (a printed board): an absurd, very serious graph.
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
W, H = 1200, 880
im = Image.new('RGB', (W, H), (238, 232, 218)); d = ImageDraw.Draw(im)
B = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
R = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
f1 = ImageFont.truetype(B, 64); f2 = ImageFont.truetype(R, 34); f3 = ImageFont.truetype(B, 30)
d.text((60, 40), 'CANTHAL TILT vs. AURA', fill=(20, 20, 24), font=f1)
d.text((60, 120), 'n = 1 (me)   p < 0.05 (trust me)', fill=(90, 80, 70), font=f2)
x0, y0, x1, y1 = 140, 800, 1140, 200
d.line((x0, y0, x1, y0), fill=(20, 20, 24), width=6); d.line((x0, y0, x0, y1), fill=(20, 20, 24), width=6)
for i in range(1, 6):
    y = y0 - i * (y0 - y1) / 6; d.line((x0, y, x1, y), fill=(200, 190, 175), width=2)
pts = [(180, 760), (330, 700), (470, 720), (610, 560), (760, 600), (900, 380), (1080, 240)]
d.line(pts, fill=(200, 16, 46), width=10, joint='curve')
for p in pts:
    d.ellipse((p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14), fill=(200, 16, 46))
d.text((1000, 180), 'ME', fill=(200, 16, 46), font=f3)
d.text((560, 820), 'degrees', fill=(20, 20, 24), font=f3)
im.save(out)
