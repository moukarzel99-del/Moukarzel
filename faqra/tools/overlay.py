#!/usr/bin/env python3
"""Draw each level of house.json over its plan crop -> overlay-level0.png / overlay-level1.png, to check the tracing by eye."""
import json, os
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), ".."); K = 2
h = json.load(open(os.path.join(root, "house.json")))
S = h["meta"]["scalePxPerM"]; ox, oy = h["meta"]["originPx"]
OX, OZ = 4.3, .7; o1 = h["meta"]["level1Overlay"]
for lv in (0, 1):
    if lv: sx, sz = o1["pxPerM"]; ax, az = o1["originPx"]; T = lambda x, z: ((x - OX) * sx + ax, (z - OZ) * sz + az)   # the coloured plan is not drawn to one scale
    else: T = lambda x, z: (x * S + ox, z * S + oy)
    px = lambda r: [v * K for v in T(r[0], r[1]) + T(r[2], r[3])]
    img = Image.open(os.path.join(root, "plan-colour-level1.jpg" if lv else "plan-level0.png")).convert("RGBA"); img = img.resize((img.width*K, img.height*K), Image.LANCZOS)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    on = lambda k: [i for i in h[k] if i.get("lv", 0) == lv]
    seg = lambda p, q, c, w=4: d.line([v * K for v in T(*p) + T(*q)], fill=c, width=w)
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
