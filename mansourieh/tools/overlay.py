#!/usr/bin/env python3
"""Draw house.json over plan.jpg -> overlay.png and score walls against the plan's dark wall pixels."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), "..")
h = json.load(open(os.path.join(root, "house.json")))
S = h["meta"]["scalePxPerM"]; ox, oy = h["meta"]["originPx"]
px = lambda r: [r[0]*S+ox, r[1]*S+oy, r[2]*S+ox, r[3]*S+oy]
img = Image.open(os.path.join(root, "plan.jpg")).convert("RGB"); a = np.array(img).astype(int)
mask = (abs(a[..., 0]-a[..., 1]) < 14) & (abs(a[..., 1]-a[..., 2]) < 14) & (a[..., 0] > 60) & (a[..., 0] < 118)
mask[560:1118, :221] = False; mask[:, :112] = False       # lift and stair core: not part of the unit
def raster(rects, pad=0):
    im = Image.new("1", img.size, 0); d = ImageDraw.Draw(im)
    for r in rects: r = px(r); d.rectangle([r[0]-pad, r[1]-pad, r[2]-1+pad, r[3]-1+pad], fill=1)
    return np.array(im)
mine = raster([w["rect"] for w in h["walls"]])
ign = raster([f["rect"] if "rect" in f else [f["at"][0]-f["r"], f["at"][1]-f["r"], f["at"][0]+f["r"], f["at"][1]+f["r"]] for f in h["furniture"]], 5)
ign |= raster([o["rect"] for o in h["openings"] if "rect" in o], 4) | raster([p["rect"] for p in h["parapets"]], 3)
miss = mask & ~mine & ~ign; extra = mine & ~mask
print("plan wall px %d | modelled %d | missed %d (%.2f%%) | extra %d (%.2f%%)" % (mask.sum(), mine.sum(), miss.sum(), 100*miss.sum()/mask.sum(), extra.sum(), 100*extra.sum()/mine.sum()))
lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
for w in h["walls"]: d.rectangle(px(w["rect"]), fill=(0, 140, 255, 110), outline=(0, 60, 200, 255))
col = dict(window=(0, 200, 120), door=(230, 60, 60), sliding=(0, 200, 200))
seg = lambda p, q, c, w=4: d.line([p[0]*S+ox, p[1]*S+oy, q[0]*S+ox, q[1]*S+oy], fill=c, width=w)
for o in h["openings"]:
    if "rect" in o: d.rectangle(px(o["rect"]), outline=col[o["type"]]+(255,), width=3)
    if "diag" in o: seg(o["diag"][0], o["diag"][1], (240, 160, 0, 255))
    if "leaf" in o: seg(o["leaf"][0], o["leaf"][1], (230, 60, 60, 255))
for p in h["parapets"]: d.rectangle(px(p["rect"]), outline=(160, 0, 200, 255), width=3)
for f in h["furniture"]:
    if "rect" in f: d.rectangle(px(f["rect"]), outline=(255, 0, 255, 200), width=2)
    else: c = f["at"]; r = f["r"]; d.ellipse(px([c[0]-r, c[1]-r, c[0]+r, c[1]+r]), outline=(255, 0, 255, 200), width=2)
err = np.zeros(a.shape[:2]+(4,), "uint8"); err[miss] = (255, 0, 0, 255); err[extra] = (255, 230, 0, 255)
Image.alpha_composite(Image.alpha_composite(img.convert("RGBA"), lay), Image.fromarray(err)).convert("RGB").save(os.path.join(root, "overlay.png"))
