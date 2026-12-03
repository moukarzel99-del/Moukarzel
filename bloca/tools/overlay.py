#!/usr/bin/env python3
"""Draw house.json over plan.jpg -> overlay.png (3x), to check the tracing by eye against the drawn lines."""
import json, os
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), ".."); K = 3
h = json.load(open(os.path.join(root, "house.json")))
S = h["meta"]["scalePxPerM"]; ox, oy = h["meta"]["originPx"]
px = lambda r: [(r[0]*S+ox)*K, (r[1]*S+oy)*K, (r[2]*S+ox)*K, (r[3]*S+oy)*K]
img = Image.open(os.path.join(root, "plan.jpg")).convert("RGBA"); img = img.resize((img.width*K, img.height*K), Image.LANCZOS)
lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
for w in h["walls"]: d.rectangle(px(w["rect"]), fill=(0, 140, 255, 90), outline=(0, 60, 200, 255))
seg = lambda p, q, c, w=4: d.line([(p[0]*S+ox)*K, (p[1]*S+oy)*K, (q[0]*S+ox)*K, (q[1]*S+oy)*K], fill=c, width=w)
for s in h.get("slants", []): seg(s["a"], s["b"], (0, 140, 255, 150), int(s["t"]*S*K))
col = dict(window=(0, 200, 120), door=(230, 60, 60), sliding=(0, 200, 200))
for o in h["openings"]:
    d.rectangle(px(o["rect"]), outline=col[o["type"]]+(255,), width=3)
    for k in ("leaf", "leaf2"):
        if k in o: seg(o[k][0], o[k][1], (230, 60, 60, 255))
for p in h["parapets"]: d.rectangle(px(p["rect"]), outline=(160, 0, 200, 255), width=3)
for f in h["furniture"]:
    if "rect" in f: d.rectangle(px(f["rect"]), outline=(255, 0, 255, 170), width=2)
    else: c = f["at"]; r = f["r"]; d.ellipse(px([c[0]-r, c[1]-r, c[0]+r, c[1]+r]), outline=(255, 0, 255, 170), width=2)
Image.alpha_composite(img, lay).convert("RGB").save(os.path.join(root, "overlay.png"))
