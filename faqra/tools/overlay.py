#!/usr/bin/env python3
"""Draw each level of house.json over its plan crop -> overlay-level0.png / overlay-level1.png, to check the tracing by eye."""
import json, os
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), ".."); K = 2
h = json.load(open(os.path.join(root, "house.json")))
S = h["meta"]["scalePxPerM"]; ox, oy = h["meta"]["originPx"]
px = lambda r: [(r[0]*S+ox)*K, (r[1]*S+oy)*K, (r[2]*S+ox)*K, (r[3]*S+oy)*K]
for lv in (0, 1):
    img = Image.open(os.path.join(root, "plan-level%d.png" % lv)).convert("RGBA"); img = img.resize((img.width*K, img.height*K), Image.LANCZOS)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    on = lambda k: [i for i in h[k] if i.get("lv", 0) == lv]
    seg = lambda p, q, c, w=4: d.line([(p[0]*S+ox)*K, (p[1]*S+oy)*K, (q[0]*S+ox)*K, (q[1]*S+oy)*K], fill=c, width=w)
    for w in on("walls"): d.rectangle(px(w["rect"]), fill=(0, 140, 255, 80), outline=(0, 60, 200, 255))
    for s in h["stairs"]: d.rectangle(px(s["rect"]), outline=(255, 140, 0, 255), width=3)
    col = dict(window=(0, 200, 120), door=(230, 60, 60), sliding=(0, 200, 200))
    for o in on("openings"):
        d.rectangle(px(o["rect"]), outline=col[o["type"]]+(255,), width=3)
        if "leaf" in o: seg(o["leaf"][0], o["leaf"][1], (230, 60, 60, 255))
    for p in on("parapets"): d.rectangle(px(p["rect"]), outline=(160, 0, 200, 255), width=3)
    for f in on("furniture"):
        if "rect" in f: d.rectangle(px(f["rect"]), outline=(255, 0, 255, 170), width=2)
        else: c = f["at"]; r = f["r"]; d.ellipse(px([c[0]-r, c[1]-r, c[0]+r, c[1]+r]), outline=(255, 0, 255, 170), width=2)
    Image.alpha_composite(img, lay).convert("RGB").resize((img.width*2//3, img.height*2//3)).save(os.path.join(root, "overlay-level%d.png" % lv))
