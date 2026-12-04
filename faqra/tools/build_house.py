#!/usr/bin/env python3
"""Faqra 7955, Duplex A (the unit on the coloured "Habitat Plan B1"): -> house.json in metres.

Sizes are the printed dimensions on sheets A-102 (level B1: living floor, garden, jacuzzi) and
A-103 (ground floor). The bedroom floor is laid out from the coloured plan, which differs from A-103:
each bathroom is entered from inside its own bedroom, and the unit ends at the east wall of the stair. Numbers below are metres measured from the inside
north-west corner of the living room (x = plan right, z = plan down); they are shifted by (OX, OZ)
so the whole plot is positive. lv=0 is the living floor, lv=1 the bedroom floor, 3.30 m higher
(F.F.L. +1654.35 -> +1657.65). Furniture, colours and finishes follow the coloured plan.
"""
import json, os, re
OX, OZ, H, LH = 4.3, 0.7, 2.7, 3.3
PX = 110 / 72 * (72 / 25.4 * 20)          # plan-level*.png: 110 dpi crop of a 1:50 sheet -> 86.61 px per metre
r3 = lambda v: round(v, 3)
R = lambda x0, z0, x1, z1: [r3(x0 + OX), r3(z0 + OZ), r3(x1 + OX), r3(z1 + OZ)]
P = lambda x, z: [r3(x + OX), r3(z + OZ)]

def W(lv, id, *r): return dict(id=id, lv=lv, rect=R(*r))
walls = [
    # ---- living floor
    W(0, "n-1", -.2, -.3, 2.05, 0), W(0, "n-2", 2.9, -.3, 6.33, 0), W(0, "e", 6.03, 0, 6.33, 5.85),
    W(0, "s-1", -.2, 5.55, 1.18, 5.85), W(0, "s-2", 1.64, 5.55, 3.03, 5.85), W(0, "s-3", 3.9, 5.55, 5.2, 5.85), W(0, "s-4", 5.6, 5.55, 6.03, 5.85),
    W(0, "w-1", -.2, 0, 0, .6), W(0, "w-2", -.2, 4.9, 0, 5.55),
    W(0, "shaft", 0, 0, .95, .5), W(0, "fireplace", 2.0, 5.05, 2.8, 5.55),
    W(0, "understair-end", 2.95, 0, 3.05, .9), W(0, "understair", 2.95, .9, 5.03, 1.0), W(0, "kitchen-stair", 4.93, 1.0, 5.03, 3.1),
    W(0, "wc-w", 4.41, 4.3, 4.51, 5.55), W(0, "wc-n1", 4.51, 4.3, 4.6, 4.4), W(0, "wc-n2", 5.3, 4.3, 6.03, 4.4),
    W(0, "mass-lobby", -.2, -4.3, 6.33, -.3),
    # ---- bedroom floor
    W(1, "n-1", -.2, -.3, 2.45, 0), W(1, "n-2", 3.15, -.3, 6.33, 0), W(1, "e", 6.03, 0, 6.33, 5.85),
    W(1, "s-1", -.2, 5.55, 1.9, 5.85), W(1, "s-2", 2.25, 5.55, 3.5, 5.85), W(1, "s-3", 4.15, 5.55, 5.39, 5.85), W(1, "s-4", 5.73, 5.55, 6.03, 5.85),
    W(1, "w-1", -.2, 0, 0, .8), W(1, "w-2", -.2, 1.5, 0, 2.7), W(1, "w-3", -.2, 4.8, 0, 5.55),
    W(1, "shaft-1", 0, 0, .57, .22), W(1, "bath1-e1", 1.5, 0, 1.6, .62), W(1, "bath1-e2", 1.5, 1.26, 1.6, 1.9), W(1, "bath1-s", 0, 1.9, 1.6, 2.0),
    W(1, "partition-1", 2.3, 0, 2.4, .1), W(1, "partition-2", 2.3, .85, 2.4, 5.55),
    W(1, "bath2-w1", 3.15, 1.0, 3.25, 1.5), W(1, "bath2-w2", 3.15, 2.2, 3.25, 2.8), W(1, "bath2-s", 3.25, 2.7, 5.03, 2.8),
    W(1, "stair-s", 3.23, .9, 5.03, 1.0), W(1, "stair-w", 4.93, 1.0, 5.03, 2.7), W(1, "shaft-2", 4.3, 1.0, 4.93, 1.25), W(1, "shaft-3", 2.4, 5.2, 2.85, 5.55),
    W(1, "mass-lobby", -.2, -4.3, 6.33, -.3),
]
span = lambda a, b, o, off: dict(span=[r3(a + off), r3(b + off)], open=o)
openings = [
    # ---- living floor
    dict(lv=0, id="entry", type="door", rect=R(2.05, -.3, 2.9, 0), sill=0, head=2.2, closed=True, leaf=[P(2.07, -.12), P(2.88, -.12)]),
    dict(lv=0, id="W-A-B1-01", type="sliding", rect=R(-.2, .6, 0, 4.9), sill=0, head=2.5, out="w",
         panels=[span(.6, 2.03, False, OZ), span(2.03, 3.47, True, OZ), span(3.47, 4.9, False, OZ)]),
    dict(lv=0, id="W-A-B1-02", type="window", rect=R(1.18, 5.55, 1.64, 5.85), sill=.05, head=2.5),
    dict(lv=0, id="W-A-B1-03", type="sliding", rect=R(3.03, 5.55, 3.9, 5.85), sill=0, head=2.3, out="s", panels=[span(3.03, 3.9, True, OX)]),
    dict(lv=0, id="W-A-B1-04", type="window", rect=R(5.2, 5.55, 5.6, 5.85), sill=1.4, head=2.2),
    dict(lv=0, id="door-wc", type="door", rect=R(4.6, 4.3, 5.3, 4.4), sill=0, head=2.15, leaf=[P(4.62, 4.4), P(4.62, 5.1)]),
    # ---- bedroom floor
    dict(lv=1, id="entry-gf", type="door", rect=R(2.45, -.3, 3.15, 0), sill=0, head=2.2, closed=True, leaf=[P(2.47, -.12), P(3.13, -.12)]),
    dict(lv=1, id="W-bath1", type="window", rect=R(-.2, .8, 0, 1.5), sill=1.3, head=2.2),
    dict(lv=1, id="W-bed1", type="window", rect=R(-.2, 2.7, 0, 4.8), sill=.45, head=2.4),
    dict(lv=1, id="W-bed1-s", type="window", rect=R(1.9, 5.55, 2.25, 5.85), sill=.9, head=2.4),
    dict(lv=1, id="W-bed2-a", type="window", rect=R(3.5, 5.55, 4.15, 5.85), sill=.45, head=2.4),
    dict(lv=1, id="W-bed2-b", type="window", rect=R(5.39, 5.55, 5.73, 5.85), sill=.45, head=2.4),
    dict(lv=1, id="W-A-GF-06", type="window", rect=R(5.03, 1.97, 6.03, 2.03), sill=.06, head=2.3),      # glazed screen onto the stair
    dict(lv=1, id="door-bed1", type="door", rect=R(2.3, .1, 2.4, .85), sill=0, head=2.15, leaf=[P(2.28, .04), P(1.62, .04)]),
    dict(lv=1, id="door-bath1", type="door", rect=R(1.5, .62, 1.6, 1.26), sill=0, head=2.15, leaf=[P(1.63, 1.27), P(1.63, 1.9)]),
    dict(lv=1, id="door-bed2", type="door", rect=R(2.4, 1.0, 3.15, 1.1), sill=0, head=2.15, leaf=[P(2.43, 1.12), P(2.43, 1.84)]),
    dict(lv=1, id="door-bath2", type="door", rect=R(3.15, 1.5, 3.25, 2.2), sill=0, head=2.15, leaf=[P(3.12, 2.2), P(3.12, 2.88)]),
]
BW = 1.5                                   # boundary wall height
parapets = [
    dict(lv=0, id="bound-w", rect=R(-4.1, -.5, -3.9, 11.1), h=BW), dict(lv=0, id="bound-s", rect=R(-3.9, 10.9, 6.33, 11.1), h=BW),
    dict(lv=0, id="bound-e", rect=R(6.33, 5.85, 6.53, 11.1), h=BW), dict(lv=0, id="bound-n", rect=R(-3.9, -.5, -.2, -.3), h=BW),
    dict(lv=0, id="lawn-kerb", rect=R(-1.72, -.3, -1.6, 8.85), h=.12),
]
rooms = [
    dict(lv=0, id="living", name="Living room", floor="oak", rects=[R(0, 0, 2.95, 1.0), R(0, 1.0, 3.9, 5.55), R(3.9, 3.1, 4.41, 5.55), R(4.41, 3.1, 6.03, 4.3)]),
    dict(lv=0, id="kitchen", name="Kitchen", floor="oak", rects=[R(3.9, 1.0, 4.93, 3.1)]),
    dict(lv=0, id="wc", name="Guest WC", floor="bathtile", rects=[R(4.51, 4.4, 6.03, 5.55)]),
    dict(lv=0, id="deck", name="Terrace", floor="deck", sky=True, rects=[R(-1.6, -.3, -.2, 5.85), R(-1.6, 5.85, 6.33, 10.9)]),
    dict(lv=0, id="garden", name="Garden", floor="lawn", sky=True, rects=[R(-3.9, -.3, -1.6, 10.9)]),
    dict(lv=1, id="sas", name="Hall", floor="oak", rects=[R(2.4, 0, 3.23, 1.0)]),
    dict(lv=1, id="bath1", name="Bathroom 1", floor="bathtile", rects=[R(0, 0, 1.5, 1.9)]),
    dict(lv=1, id="bed1", name="Master bedroom 1", floor="oak", rects=[R(1.6, 0, 2.3, 2.0), R(0, 2.0, 2.3, 5.55)]),
    dict(lv=1, id="bath2", name="Bathroom 2", floor="bathtile", rects=[R(3.25, 1.0, 4.93, 2.7)]),
    dict(lv=1, id="bed2", name="Master bedroom 2", floor="oak", rects=[R(2.4, 1.1, 3.15, 2.8), R(2.4, 2.8, 6.03, 5.55), R(5.03, 2.03, 6.03, 2.8)]),
    dict(lv=1, id="stairwell", name="Stairs", nofloor=True, rects=[R(3.23, 0, 6.03, .9), R(5.03, .9, 6.03, 1.97)]),
]
RISE = LH / 19
stairs = [   # 9 risers north along the east wall, a landing in the corner, 10 risers west along the north wall
    dict(id="flight-1", rect=R(5.03, .9, 6.03, 3.1), axis="z", low=r3(3.1 + OZ), high=r3(.9 + OZ), y0=0, y1=r3(9 * RISE), treads=8),
    dict(id="landing", rect=R(5.03, 0, 6.03, .9), y0=r3(9 * RISE), y1=r3(9 * RISE)),
    dict(id="flight-2", rect=R(3.23, 0, 5.03, .9), axis="x", low=r3(5.03 + OX), high=r3(3.23 + OX), y0=r3(9 * RISE), y1=LH, treads=9),
]
def F(lv, type, x0, z0, x1, z1, **kw): d = dict(lv=lv, type=type, rect=R(x0, z0, x1, z1)); d.update(kw); return d
def C(lv, type, x, z, r, **kw): d = dict(lv=lv, type=type, at=P(x, z), r=r); d.update(kw); return d
tub = lambda lv, x, z, face: F(lv, "leatherchair", x - .3, z - .3, x + .3, z + .3, face=face, mat="creamCloth")

furniture = [
    # ---- living room (coloured plan: curved cream sofa, travertine blocks, five poufs, oval table with six chairs)
    F(0, "rug", .25, 1.1, 2.6, 3.75, color="#cfc4b2"),
    F(0, "curvesofa", .2, 4.0, 2.95, 5.0, face="n", end="r", solid=True),
    F(0, "blocktable", 1.2, 1.45, 2.0, 2.35, solid=True), F(0, "blocktable", 1.2, 2.37, 2.0, 3.27, solid=True, plain=True),
    *[C(0, "pouf", x, z, r, solid=True) for x, z, r in ((.72, .95, .23), (.45, 1.42, .22), (.92, 1.5, .2), (.5, 1.93, .23), (.42, 3.62, .22))],
    F(0, "sideboard", .98, .02, 2.0, .42, face="s", solid=True),
    F(0, "ovaltable", 3.0, 1.55, 3.75, 3.35, solid=True),
    *[tub(0, 2.68, z, "e") for z in (1.9, 2.45, 3.0)], *[tub(0, 4.02, z, "w") for z in (1.9, 2.45, 3.0)],
    # ---- kitchen along the stair wall: tall unit, hob, sink
    F(0, "fridge", 4.33, 1.0, 4.93, 1.62, face="w", solid=True),
    F(0, "cabinets", 4.33, 1.62, 4.93, 3.1, face="w", upper=True, mat="walnut", solid=True),
    F(0, "hob", 4.4, 1.78, 4.86, 2.3, face="w"), F(0, "sink", 4.38, 2.42, 4.9, 3.0, face="w"),
    F(0, "wardrobe", 4.1, 4.3, 4.41, 5.4, face="w", h=2.2, mat="walnut", solid=True),
    # ---- guest wc
    F(0, "vanity", 4.75, 5.15, 5.45, 5.55, face="n", h=.85, basin=P(5.1, 5.34), mat="walnut", solid=True),
    F(0, "toilet", 5.5, 4.55, 6.03, 4.95, face="w", solid=True),
    # ---- terrace and garden
    F(0, "diningtable", -3.25, .9, -2.4, 3.1, mat="travertine", solid=True),
    *[tub(0, -3.5, z, "e") for z in (1.3, 2.0, 2.7)], *[tub(0, -2.15, z, "w") for z in (1.3, 2.0, 2.7)],
    F(0, "wickersofa", -1.3, 8.0, .65, 8.8, face="n", solid=True),
    F(0, "ovaltable", -.9, 6.95, .25, 7.5, low=True, solid=True),
    F(0, "lounger", 1.3, 6.2, 2.05, 8.0, face="s", solid=True), F(0, "lounger", 2.45, 6.2, 3.2, 8.0, face="s", solid=True),
    C(0, "boxwood", 2.25, 8.9, .42, solid=True, big=True),
    F(0, "jacuzzi", 3.5, 8.1, 5.6, 10.4, solid=True),
    *[C(0, "boxwood", -3.55, z, .3, solid=True) for z in (4.3, 5.5, 6.7, 7.9, 9.1, 10.3)],
    C(0, "plant", 5.9, 6.3, .26, kind="olive", h=2.2, solid=True), C(0, "plant", -1.2, 10.45, .26, kind="olive", h=2.0, solid=True),
    # ---- bathroom 1 (coloured plan: toilet in the niche at the top, shower on the window side, basin by the door)
    F(1, "toilet", .92, 0, 1.32, .55, face="s", solid=True), F(1, "shower", 0, .5, .66, 1.9, glass="e"),
    F(1, "vanity", .85, 1.45, 1.5, 1.9, face="n", h=.85, basin=P(1.17, 1.67), mat="walnut", solid=True),
    # ---- master bedroom 1 (wardrobe under the bathroom, bed against the south wall)
    F(1, "rug", .2, 3.2, 2.15, 5.4, color="#d8cfbf"),
    F(1, "bed", .42, 3.5, 1.88, 5.55, face="n", solid=True),
    F(1, "nightstand", .03, 5.12, .4, 5.5, face="n", solid=True), F(1, "nightstand", 1.9, 5.12, 2.27, 5.5, face="n", solid=True),
    F(1, "wardrobe", 0, 2.0, 1.6, 2.6, face="s", h=2.3, solid=True),
    # ---- bathroom 2 (toilet top left, shower on the stair side, basin bottom left)
    F(1, "toilet", 3.45, 1.0, 3.85, 1.55, face="s", solid=True), F(1, "shower", 4.1, 1.3, 4.93, 2.7, glass="w"),
    F(1, "vanity", 3.35, 2.28, 4.0, 2.7, face="n", h=.85, basin=P(3.67, 2.5), mat="walnut", solid=True),
    # ---- master bedroom 2 (bed against the east wall, wardrobe on the dividing wall)
    F(1, "rug", 3.9, 3.2, 5.65, 5.35, color="#d8cfbf"),
    F(1, "bed", 4.0, 3.4, 6.03, 5.0, face="w", solid=True),
    F(1, "nightstand", 5.63, 2.93, 6.0, 3.33, face="w", solid=True), F(1, "nightstand", 5.63, 5.07, 6.0, 5.47, face="w", solid=True),
    F(1, "wardrobe", 2.4, 3.5, 2.92, 5.1, face="e", h=2.3, solid=True),
]
dl = lambda lv, x, z, l=0: dict(lv=lv, type="downlight", at=P(x, z), light=l)
art = lambda lv, x, z, face, w, h, y, kind, seed=1: dict(lv=lv, type="art", at=P(x, z), face=face, w=w, h=h, y=y, kind=kind, seed=seed)
cur = lambda lv, x, z, w, ax: dict(lv=lv, type="curtain", at=P(x, z), w=w, alongX=ax)
decor = [
    cur(0, .09, .36, .45, False), cur(0, .09, 5.2, .5, False),
    cur(1, .09, 2.55, .3, False), cur(1, .09, 4.95, .3, False), cur(1, 3.33, 5.46, .28, True), cur(1, 4.32, 5.46, .28, True),
    art(0, 3.9, 1.0, "s", 1.3, .8, 1.6, "landscape", 3),
    art(0, 2.4, 5.05, "n", .6, .8, 1.6, "landscape", 5),
    art(1, 1.15, 5.55, "n", 1.3, .6, 1.85, "plaster"), art(1, 6.03, 4.2, "w", 1.3, .6, 1.85, "plaster"),
    dl(0, 1.5, 2.4, 1), dl(0, 1.5, 4.5, 1), dl(0, 3.4, 2.4), dl(0, 3.4, 4.5), dl(0, 1.5, .6), dl(0, 3.9, 3.6),
    dl(0, 4.2, 2.3, 1), dl(0, 5.3, 5.0, 1), dl(0, 5.53, 3.6),
    dl(1, 5.53, .45, 1), dl(1, 2.8, .5, 1), dl(1, .95, 1.0, 1), dl(1, 3.75, 1.9, 1), dl(1, 4.3, 4.2, 1),
    dl(1, 1.95, 1.0), dl(1, 1.15, 3.0), dl(1, 1.15, 4.4), dl(1, 3.3, 3.5), dl(1, 5.2, 3.1), dl(1, 2.78, 1.95),
]
house = dict(
    meta=dict(units="metres", axes="x = plan right, z = plan down", name="Faqra 7955, Duplex A (Habitat plan B1)",
              source=["plan-level0.png", "plan-colour-level1.jpg"], level1Overlay=dict(originPx=[570, 129], pxPerM=[95.5, 82.7]), scalePxPerM=round(PX, 3), originPx=[round(398 - OX * PX, 1), round(88 - OZ * PX, 1)],
              wallHeight=H, levelHeight=LH, grow=.1, groundY=-.3, size=[r3(7.93 + OX), r3(11.1 + OZ)],
              scaleBasis="sheets A-102 / A-103 at 1:50 with their printed dimensions",
              start=dict(at=P(2.47, .75), yawDeg=180), sun=dict(dir=[-0.62, 0.5, 0.6])),
    rooms=rooms, walls=walls, slants=[], openings=openings, parapets=parapets, stairs=stairs, furniture=furniture, decor=decor)
s = json.dumps(house, indent=1)
s = re.sub(r"\[\s+([-\d.,\s]+?)\s+\]", lambda g: "[" + re.sub(r"\s+", " ", g.group(1)) + "]", s)
open(os.path.join(os.path.dirname(__file__), "..", "house.json"), "w").write(s + "\n")
print("house.json:", len(walls), "walls,", len(openings), "openings,", len(rooms), "rooms,", len(furniture), "furniture,", len(decor), "decor")
room = {r["id"]: r["rects"] for r in rooms}
for name, got, want in [
    ("living + kitchen width", 4.93 - 0, 4.93), ("living depth", 5.55 - 0, 5.55),
    ("stair width", 6.03 - 5.03, 1.00), ("guest wc width (plan 160)", room["wc"][0][2] - room["wc"][0][0], 1.60), ("guest wc depth", room["wc"][0][3] - room["wc"][0][1], 1.15),
    ("garden + deck width west of the house", -.2 - -3.9, 3.35 + .25), ("terrace depth south of the house", 10.9 - 5.85, 2.70 + .25 + 1.752 + .25),
    ("jacuzzi width", 2.1, 2.20), ("level difference", LH, 1657.65 - 1654.35),
    ("upper floor: laid out from the coloured plan, not dimensioned", 0, 0)]:
    print("  %-38s model %.2f m | plan %.2f m | %+.0f cm" % (name, got, want, (got - want) * 100) if want else "  " + name)
