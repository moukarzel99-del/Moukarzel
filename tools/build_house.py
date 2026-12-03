#!/usr/bin/env python3
"""Traced plan.png (pixel coordinates) -> house.json (metres).

Everything below is measured in plan.png pixels, then converted with one scale.
plan.png carries no printed dimensions, so SCALE is calibrated from standard
objects in the drawing (see meta.scaleBasis). Change SCALE and re-run to rescale.
"""
import json, os

SCALE = 120.0          # px per metre
OX, OY = 241, 7        # plan pixel that becomes (0,0): outer top-left corner
H = 2.7                # wall height, m

def m(v):  return round(v / SCALE, 3)
def R(x0, y0, x1, y1):  # px rect -> metre rect [x0,z0,x1,z1]
    return [m(x0 - OX), m(y0 - OY), m(x1 - OX), m(y1 - OY)]
def P(x, y): return [m(x - OX), m(y - OY)]

walls = [  # full-height solid rectangles
    ("ext-left-terrace",   241,    7,  301,  246),
    ("ext-left-1",         241,  303,  303,  506),
    ("ext-left-2",         241,  619,  303,  816),
    ("ext-left-3",         241,  872,  303, 1067),
    ("ext-left-4",         241, 1152,  303, 1298),
    ("ext-left-5",         241, 1412,  303, 1492),
    ("ext-right-terrace", 1098,    7, 1158,  246),
    ("ext-right-1",       1098,  303, 1158,  372),
    ("ext-right-2",       1117,  372, 1158,  758),
    ("ext-right-3",       1117,  899, 1158, 1492),
    ("ext-bottom-niche-1", 303, 1464,  405, 1492),   # radiator niche under bedroom wall
    ("ext-bottom-1",       405, 1445,  657, 1492),
    ("ext-bottom-niche-2", 657, 1466,  757, 1492),
    ("ext-bottom-2",       757, 1445,  859, 1492),
    ("ext-bottom-bath",    859, 1457, 1117, 1492),
    ("facade-left",        303,  339,  394,  372),
    ("facade-right",      1005,  339, 1098,  372),
    ("shaft-living-1",     303,  372,  370,  481),
    ("shaft-living-1-foot", 370, 460,  390,  481),
    ("shaft-living-2",     303,  653,  370,  782),
    ("living-bed-1",       303,  919,  450,  956),
    ("living-bed-niche",   450,  934,  706,  956),   # radiator niche
    ("living-bed-2",       706,  919,  779,  956),
    ("living-wc-1",        916,  919,  938,  956),
    ("living-wc-niche",    938,  934, 1074,  956),   # radiator niche
    ("living-wc-2",       1074,  919, 1117,  956),
    ("hall-left-stub",     757,  956,  779,  962),
    ("hall-left",          757, 1084,  779, 1177),
    ("hall-right",         916, 1066,  939, 1177),
    ("hall-bottom",        757, 1177, 1117, 1201),
    ("shaft-wc",          1029, 1105, 1117, 1177),
    ("bath-left-1",        834, 1201,  859, 1269),
    ("bath-left-2",        834, 1375,  859, 1457),
]

openings = [
    # windows in the left facade
    dict(id="win-living-1", type="window", rect=R(241, 506, 303, 619), sill=0.9, head=2.3),
    dict(id="win-living-2", type="window", rect=R(241, 816, 303, 872), sill=0.9, head=2.3),
    dict(id="win-bed-1",    type="window", rect=R(241, 1067, 303, 1152), sill=0.9, head=2.3),
    dict(id="win-bed-2",    type="window", rect=R(241, 1298, 303, 1412), sill=0.9, head=2.3),
    # unglazed openings in the terrace side walls
    dict(id="terrace-side-left",  type="gap", rect=R(241, 246, 301, 303), sill=1.0, head=2.3),
    dict(id="terrace-side-right", type="gap", rect=R(1098, 246, 1158, 303), sill=1.0, head=2.3),
    # four-panel sliding glass wall, the two centre panels slid open
    dict(id="terrace-sliding", type="sliding", rect=R(394, 339, 1005, 372), sill=0, head=2.4,
         panels=[dict(span=[m(394-OX), m(548-OX)], open=False),
                 dict(span=[m(548-OX), m(704-OX)], open=True),
                 dict(span=[m(704-OX), m(860-OX)], open=True),
                 dict(span=[m(860-OX), m(1005-OX)], open=False)]),
    # doors
    dict(id="door-entry", type="door", rect=R(1117, 758, 1158, 899), sill=0, head=2.1,
         closed=True, leaf=[P(1137, 760), P(1137, 897)]),
    dict(id="door-bedroom", type="door", rect=R(757, 962, 779, 1084), sill=0, head=2.1,
         closed=False, leaf=[P(757, 966), P(650, 966)]),
    dict(id="door-wc", type="door", rect=R(916, 956, 939, 1066), sill=0, head=2.1,
         closed=False, leaf=[P(939, 964), P(1030, 964)]),
    dict(id="door-bath", type="door", rect=R(834, 1269, 859, 1375), sill=0, head=2.1,
         closed=False, leaf=[P(834, 1272), P(760, 1272)]),
    # doorless opening living -> hall
    dict(id="hall-opening", type="gap", rect=R(779, 919, 916, 956), sill=0, head=2.3),
]

parapets = [dict(id="terrace-front", rect=R(301, 10, 1098, 58), h=0.95)]

rooms = [
    dict(id="terrace", name="Terrace", floor="deck", outdoor=True, rects=[R(301, 58, 1098, 339)]),
    dict(id="living",  name="Living / Kitchen", floor="oak", rects=[R(303, 372, 1117, 919)]),
    dict(id="hall",    name="Hall", floor="oak", rects=[R(779, 956, 916, 1177)]),
    dict(id="wc",      name="Guest WC", floor="oak", rects=[R(939, 956, 1117, 1177)]),
    dict(id="bedroom", name="Bedroom", floor="oak",
         rects=[R(303, 956, 757, 1201), R(303, 1201, 834, 1464)]),
    dict(id="bath",    name="Bathroom", floor="oak", rects=[R(859, 1201, 1117, 1457)]),
]

def F(type, x0, y0, x1, y1, **kw):
    d = dict(type=type, rect=R(x0, y0, x1, y1)); d.update(kw); return d
def C(type, x, y, r, **kw):
    d = dict(type=type, at=P(x, y), r=m(r)); d.update(kw); return d

# "face" = direction the piece looks towards: n (plan up), s, e, w
furniture = [
    # terrace
    F("sofa", 725, 255, 995, 335, face="n", h=0.42, solid=True),
    F("sofa", 990,  95, 1080, 255, face="w", h=0.42, solid=True),
    C("bbq", 352, 272, 38, solid=True),
    C("plant", 325, 72, 22), C("plant", 1085, 72, 22),
    C("sidetable", 745, 268, 14), C("sidetable", 1005, 100, 14),
    # living
    F("console", 305, 483, 385, 653, h=0.5, solid=True),
    F("console", 305, 782, 385, 918, h=0.5, styled=True, solid=True),
    F("tv", 346, 505, 358, 630, face="e"),
    F("radiator", 372, 376, 390, 460, face="e"),
    F("radiator", 460, 920, 705, 934, face="n"),
    F("radiator", 942, 920, 1070, 934, face="n"),
    F("rug", 432, 490, 690, 830, organic=True, color="#e6dfd2"),
    F("sofa", 447, 398, 637, 498, face="s", style="curved", solid=True),
    F("sofa", 428, 752, 740, 895, face="n", style="curved", solid=True),
    F("armchair", 655, 498, 728, 565, face="w", solid=True),
    F("armchair", 672, 620, 740, 680, face="w", solid=True),
    C("coffeetable", 552, 606, 21, h=0.38, color="#e9e2d6"),
    C("coffeetable", 588, 624, 27, h=0.44, color="#efe9df"),
    C("coffeetable", 560, 655, 31, h=0.34, color="#4a4438", solid=True),
    # kitchen
    F("fridge", 1037, 373, 1117, 463, face="w", h=2.2, solid=True),
    F("counter", 1037, 463, 1117, 740, face="w", h=0.9, hood=P(1077, 540), solid=True),
    F("hob", 1042, 488, 1107, 592),
    F("sink", 1042, 615, 1097, 725),
    F("island", 835, 498, 918, 740, h=0.9, bowl=P(872, 690), solid=True),
    F("bartop", 803, 440, 882, 632, h=1.0, solid=True),
    C("stool", 789, 477, 15), C("stool", 789, 534, 15), C("stool", 789, 592, 15),
    # guest wc
    F("toilet", 1057, 1005, 1117, 1055, face="w", solid=True),
    F("vanity", 940, 1108, 1028, 1177, face="n", h=0.85, basin=P(986, 1140), solid=True),
    # bedroom
    F("wardrobe", 305, 956, 628, 1042, h=2.4, solid=True),
    F("wardrobe", 757, 1201, 834, 1265, h=2.4, solid=True),
    F("wardrobe", 757, 1378, 834, 1445, h=2.4, solid=True),
    F("rug", 367, 1135, 685, 1375, color="#cdc4b6"),
    F("bed", 430, 1180, 622, 1445, face="n", solid=True),
    F("nightstand", 383, 1378, 433, 1443, solid=True),
    F("nightstand", 620, 1378, 670, 1443, solid=True),
    F("radiator", 307, 1450, 403, 1464, face="n"),
    F("radiator", 660, 1450, 754, 1466, face="n"),
    # bathroom
    F("vanity", 860, 1203, 1000, 1268, face="s", h=0.85, basin=P(930, 1237), solid=True),
    F("toilet", 905, 1390, 950, 1457, face="n", solid=True),
    F("shower", 1005, 1203, 1117, 1457, glass="w"),
]


# Not on the plan: styling added for the walkthrough. Never changes walls or openings.
decor = [
    dict(type="curtain", opening="win-living-1"), dict(type="curtain", opening="win-living-2"),
    dict(type="curtain", opening="win-bed-1"), dict(type="curtain", opening="win-bed-2"),
    dict(type="curtain", opening="terrace-sliding"),
    C("floorlamp", 405, 893, 13, light=True),
    C("pendant", 876, 548, 14), C("pendant", 876, 620, 14, light=True), C("pendant", 876, 692, 14),
    C("plant", 1008, 408, 20, kind="ficus", h=1.9, solid=True),
    C("plant", 332, 1085, 17, kind="ficus", h=1.6, solid=True),
    C("plant", 1095, 975, 10, kind="small", h=0.5),
    F("bench", 462, 1142, 590, 1176, solid=True),
    F("rug", 797, 975, 898, 1160, color="#b9ab98", runner=True),
    F("rug", 760, 105, 975, 245, color="#b8b0a0", outdoor=True),
    C("coffeetable", 868, 178, 30, h=0.36, color="#d9d2c4"),
    dict(type="art", at=P(580, 919), face="n", w=1.5, h=1.0, y=1.55, seed=3),
    dict(type="art", at=P(526, 1445), face="n", w=1.1, h=0.8, y=1.75, seed=7),
    dict(type="art", at=P(847, 1177), face="n", w=0.6, h=0.8, y=1.5, seed=11),
    dict(type="art", at=P(303, 1225), face="e", w=0.55, h=0.75, y=1.5, seed=5),
    dict(type="towels", at=P(859, 1416), face="e"),
    dict(type="downlight", at=P(847, 1066), light=True), dict(type="downlight", at=P(1000, 1040), light=True),
    dict(type="downlight", at=P(930, 1330), light=True), dict(type="downlight", at=P(1060, 1330)),
    dict(type="downlight", at=P(560, 460)), dict(type="downlight", at=P(560, 700)),
    dict(type="downlight", at=P(980, 820)), dict(type="downlight", at=P(980, 430)),
    dict(type="downlight", at=P(520, 1100)), dict(type="downlight", at=P(700, 1320)),
]

house = dict(
    meta=dict(
        units="metres", axes="x = plan right, z = plan down, origin = outer top-left corner",
        source="plan.png", scalePxPerM=SCALE, originPx=[OX, OY], wallHeight=H,
        size=[m(1158 - OX), m(1492 - OY)],
        scaleBasis="plan.png has no printed dimensions; 120 px/m calibrated from the bed "
                   "(192 px = 1.60 m), interior doors (~106 px = 0.88 m) and worktop depth (80 px = 0.67 m)",
        start=dict(at=P(1040, 830), yawDeg=75),
        sun=dict(dir=[-0.62, 0.34, -0.55]),
    ),
    rooms=rooms,
    walls=[dict(id=w[0], rect=R(*w[1:])) for w in walls],
    openings=openings, parapets=parapets, furniture=furniture, decor=decor,
)
out = os.path.join(os.path.dirname(__file__), "..", "house.json")
with open(out, "w") as f:
    s = json.dumps(house, indent=1)
    # keep number arrays on one line
    import re
    s = re.sub(r"\[\s+([-\d.,\s]+?)\s+\]", lambda g: "[" + re.sub(r"\s+", " ", g.group(1)) + "]", s)
    f.write(s + "\n")
print("house.json:", len(walls), "walls,", len(openings), "openings,", len(furniture), "furniture,", len(decor), "decor")
