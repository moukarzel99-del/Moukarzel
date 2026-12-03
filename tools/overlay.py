#!/usr/bin/env python3
"""Draw house.json over plan.png -> overlay.png, and score the walls against the
dark-grey wall pixels of the plan."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), "..")
h = json.load(open(os.path.join(root, "house.json")))
S = h["meta"]["scalePxPerM"]; ox, oy = h["meta"]["originPx"]
def px(r): return [r[0]*S+ox, r[1]*S+oy, r[2]*S+ox, r[3]*S+oy]
img = Image.open(os.path.join(root, "plan.png")).convert("RGB")
a = np.array(img).astype(int)
mask = (abs(a[..., 0]-a[..., 1]) < 12) & (abs(a[..., 1]-a[..., 2]) < 12) & (a[..., 0] > 70) & (a[..., 0] < 125)
mask[1495:] = False                                   # caption text
mine = Image.new("1", img.size, 0); d = ImageDraw.Draw(mine)
for w in h["walls"]:
    r = px(w["rect"]); d.rectangle([r[0], r[1], r[2]-1, r[3]-1], fill=1)
mine = np.array(mine)
ignore = Image.new("1", img.size, 0); d = ImageDraw.Draw(ignore)   # dark furniture / frames, not walls
for f in h["furniture"]:
    if "rect" in f: r = px(f["rect"])
    else:
        c = f["at"]; rr = f["r"]; r = px([c[0]-rr, c[1]-rr, c[0]+rr, c[1]+rr])
    d.rectangle([r[0]-4, r[1]-4, r[2]+4, r[3]+4], fill=1)
for o in h["openings"]:
    r = px(o["rect"]); d.rectangle([r[0]-3, r[1]-3, r[2]+3, r[3]+3], fill=1)
ignore = np.array(ignore)
miss = mask & ~mine & ~ignore        # plan wall I did not model
extra = mine & ~mask                 # my wall where the plan has none
print("plan wall px %d | modelled %d | missed %d (%.2f%%) | extra %d (%.2f%%)" % (
    mask.sum(), mine.sum(), miss.sum(), 100*miss.sum()/mask.sum(), extra.sum(), 100*extra.sum()/mine.sum()))
ov = img.convert("RGBA"); lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
for w in h["walls"]: d.rectangle(px(w["rect"]), fill=(0, 140, 255, 110), outline=(0, 60, 200, 255))
col = dict(window=(0, 200, 120), door=(230, 60, 60), sliding=(0, 200, 200), gap=(240, 160, 0))
for o in h["openings"]:
    d.rectangle(px(o["rect"]), outline=col[o["type"]]+(255,), width=3)
    if "leaf" in o:
        (x0, y0), (x1, y1) = o["leaf"]; d.line([x0*S+ox, y0*S+oy, x1*S+ox, y1*S+oy], fill=(230, 60, 60, 255), width=4)
for p in h["parapets"]: d.rectangle(px(p["rect"]), outline=(160, 0, 200, 255), width=3)
for f in h["furniture"]:
    if "rect" in f: d.rectangle(px(f["rect"]), outline=(255, 0, 255, 200), width=2)
    else:
        c = f["at"]; rr = f["r"]; d.ellipse(px([c[0]-rr, c[1]-rr, c[0]+rr, c[1]+rr]), outline=(255, 0, 255, 200), width=2)
err = np.zeros(a.shape[:2]+(4,), "uint8"); err[miss] = (255, 0, 0, 255); err[extra] = (255, 230, 0, 255)
ov = Image.alpha_composite(Image.alpha_composite(ov, lay), Image.fromarray(err))
ov.convert("RGB").save(os.path.join(root, "overlay.png"))
