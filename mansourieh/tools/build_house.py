#!/usr/bin/env python3
"""Unit D (Mansourieh 650, block D, floors 1-3): plan.jpg pixels -> house.json in metres.

Scale comes from the permit drawing (sheet P08, 1/100): living room 6.10 m wide,
bedrooms 3.00 m, kitchen 4.40 m, master 2.90 m. All four give 84.2 px per metre on plan.jpg.
"""
import json, os, re
SCALE, OX, OY, H = 84.2, 114, 30, 2.7
m = lambda v: round(v / SCALE, 3)
R = lambda x0, y0, x1, y1: [m(x0 - OX), m(y0 - OY), m(x1 - OX), m(y1 - OY)]
P = lambda x, y: [m(x - OX), m(y - OY)]

walls = [
    ("party-left",        114,   30,  131,  574),
    ("terrace-right",     519,   30,  534,  267),
    ("terrace-pillar",    534,  132,  547,  183),
    ("facade-right",      514,  242,  670,  267),
    ("living-right",      644,  267,  670,  570),
    ("sidebalcony-right", 846,  355,  863,  571),
    ("kitchen-top",       746,  548,  846,  571),
    ("ext-right-1",       813,  571,  838,  912),
    ("ext-right-2",       813, 1040,  838, 1291),
    ("kitchen-master",    434,  773,  813,  782),
    ("fridge-side",       434,  688,  442,  773),
    ("bath-left",         434,  782,  444,  964),
    ("bath-right",        560,  782,  568, 1016),
    ("bath-bottom",       486, 1009,  560, 1016),
    ("bath-post",         486, 1016,  497, 1029),
    ("master-door-jamb",  493, 1096,  501, 1109),
    ("lift-top",          131,  562,  240,  574),
    ("lift-right",        215,  574,  240,  697),
    ("stair-right",       221,  776,  240, 1117),
    ("wc-shafts",         240,  793,  358,  827),
    ("wc-right-1",        341,  827,  349,  885),
    ("wc-right-2",        341,  941,  358,  992),
    ("wc-chamfer-1",      325,  992,  349, 1012),
    ("wc-chamfer-2",      300, 1012,  330, 1036),
    ("wc-bottom",         258, 1024,  300, 1036),
    ("hall-shaft",        240, 1024,  265, 1117),
    ("beds-top-1",        112, 1109,  307, 1117),
    ("beds-top-2",        375, 1109,  400, 1117),
    ("beds-top-3",        469, 1109,  670, 1117),
    ("beds-top-4",        731, 1109,  813, 1117),
    ("bed1-left",         112, 1117,  131, 1459),
    ("beds-divider",      384, 1117,  392, 1397),
    ("bed2-right",        645, 1117,  653, 1265),
    ("ext-right-low",     645, 1265,  669, 1463),
    ("ensuite-bottom-1",  669, 1265,  674, 1291),
    ("ensuite-bottom-2",  712, 1265,  813, 1291),
    ("bed1-bottom",       131, 1387,  264, 1459),
    ("bed2-bottom",       510, 1387,  645, 1459),
    ("balcony-left",      253, 1459,  264, 1535),
    ("balcony-right",     511, 1459,  522, 1535),
]
span = lambda a, b, o: dict(span=[m(a - OX), m(b - OX)], open=o)
openings = [
    dict(id="living-sliding", type="sliding", rect=R(131, 253, 514, 267), sill=0, head=2.4,
         panels=[span(131, 227, False), span(227, 322, True), span(322, 418, True), span(418, 514, False)]),
    dict(id="kitchen-sliding", type="sliding", rect=R(670, 553, 746, 567), sill=0, head=2.4,
         panels=[span(670, 746, True)]),
    dict(id="bed1-sliding", type="sliding", rect=R(264, 1387, 384, 1399), sill=0, head=2.3,
         panels=[span(264, 324, False), span(324, 384, True)]),
    dict(id="bed2-sliding", type="sliding", rect=R(392, 1387, 510, 1399), sill=0, head=2.3,
         panels=[span(392, 452, True), span(452, 510, False)]),
    dict(id="win-master", type="window", rect=R(813, 912, 838, 1040), sill=1.0, head=2.2, inner="w"),
    dict(id="win-ensuite", type="window", rect=R(674, 1265, 712, 1291), sill=1.3, head=2.2, inner="n"),
    dict(id="door-entry", type="door", rect=R(221, 697, 240, 776), sill=0, head=2.15, closed=True, leaf=[P(231, 699), P(231, 774)]),
    dict(id="door-wc", type="door", rect=R(341, 885, 349, 941), sill=0, head=2.15, leaf=[P(341, 888), P(289, 888)]),
    dict(id="door-sas", type="door", rect=R(358, 946, 434, 958), sill=0, head=2.15, leaf=[P(430, 955), P(430, 889)]),
    dict(id="door-bath", type="door", diag=[P(444, 964), P(486, 1009)], sill=0, head=2.15, leaf=[P(448, 962), P(448, 899)]),
    dict(id="door-master", type="door", rect=R(493, 1029, 501, 1096), sill=0, head=2.15, leaf=[P(501, 1102), P(566, 1102)]),
    dict(id="door-bed1", type="door", rect=R(307, 1109, 375, 1117), sill=0, head=2.15, leaf=[P(310, 1117), P(310, 1183)]),
    dict(id="door-bed2", type="door", rect=R(400, 1109, 469, 1117), sill=0, head=2.15, leaf=[P(466, 1117), P(466, 1183)]),
    dict(id="door-ensuite", type="door", rect=R(670, 1109, 731, 1117), sill=0, head=2.15, leaf=[P(673, 1117), P(673, 1176)]),
]
parapets = [   # low wall with a glass rail above
    dict(id="terrace-front", rect=R(131, 30, 519, 43), h=0.2, rail=1.1),
    dict(id="sidebalcony-front", rect=R(670, 355, 846, 365), h=0.2, rail=1.1),
    dict(id="balcony-front", rect=R(264, 1525, 511, 1535), h=0.2, rail=1.1),
]
rooms = [
    dict(id="terrace", name="Terrace", floor="tile", outdoor=True, rects=[R(131, 43, 519, 253)]),
    dict(id="living", name="Living / Dining", floor="tile", rects=[R(131, 267, 644, 562)]),
    dict(id="kitchen", name="Kitchen", floor="tile", rects=[R(434, 562, 813, 773), R(644, 567, 813, 600)]),
    dict(id="sidebalcony", name="Kitchen balcony", floor="tile", outdoor=True, rects=[R(670, 365, 846, 553)]),
    dict(id="entrance", name="Entrance", floor="tile", rects=[R(240, 574, 434, 793), R(349, 793, 434, 946)]),
    dict(id="wc", name="Guest bathroom", floor="bathtile", rects=[R(240, 827, 341, 1024)]),
    dict(id="hall", name="Hall", floor="tile", rects=[R(358, 958, 444, 1036), R(444, 1009, 493, 1109), R(265, 1036, 493, 1109)]),
    dict(id="bath", name="Bathroom", floor="bathtile", rects=[R(444, 782, 560, 1009)]),
    dict(id="master", name="Master bedroom", floor="herringbone", rects=[R(568, 782, 813, 1109), R(501, 1016, 568, 1109)]),
    dict(id="ensuite", name="Master bathroom", floor="bathtile", rects=[R(653, 1117, 813, 1265)]),
    dict(id="bed1", name="Bedroom 1", floor="herringbone", rects=[R(131, 1117, 384, 1387)]),
    dict(id="bed2", name="Bedroom 2", floor="herringbone", rects=[R(392, 1117, 645, 1387)]),
    dict(id="balcony", name="Bedroom balcony", floor="tile", outdoor=True, rects=[R(264, 1399, 511, 1525)]),
]
def F(type, x0, y0, x1, y1, **kw): d = dict(type=type, rect=R(x0, y0, x1, y1)); d.update(kw); return d
def C(type, x, y, r, **kw): d = dict(type=type, at=P(x, y), r=m(r)); d.update(kw); return d

furniture = [   # positions traced from plan.jpg; look taken from the renders
    # terrace
    F("wickersofa", 303, 140, 388, 195, face="n", solid=True),
    F("wickerchair", 238, 86, 297, 132, face="e", solid=True),
    F("wickerchair", 398, 86, 457, 132, face="w", solid=True),
    F("slattable", 315, 93, 378, 127, solid=True),
    C("plant", 497, 60, 20, kind="olive", h=1.9, solid=True),
    # living
    F("rug", 200, 330, 418, 508, color="#b3a898"),
    F("sectional", 135, 283, 355, 345, face="s", arms="r", solid=True),
    F("sectional", 135, 345, 200, 478, face="e", arms="r", chaise=True, solid=True),
    F("blocktable", 246, 372, 304, 466, solid=True),
    F("leatherchair", 197, 496, 246, 546, face="n", solid=True),
    F("leatherchair", 281, 496, 330, 546, face="n", solid=True),
    C("lamptable", 173, 512, 17, solid=True),
    # dining
    F("diningtable", 478, 358, 548, 497, solid=True),
    *[F("diningchair", 452, y - 19, 480, y + 19, face="e") for y in (385, 427, 469)],
    *[F("diningchair", 546, y - 19, 574, y + 19, face="w") for y in (385, 427, 469)],
    F("diningchair", 494, 332, 532, 360, face="s"), F("diningchair", 494, 495, 532, 523, face="n"),
    F("sideboard", 610, 315, 644, 525, face="w", solid=True),
    # kitchen
    F("island", 432, 562, 665, 612, h=0.92, solid=True),
    F("fridge", 444, 700, 515, 773, face="n", solid=True),
    F("cabinets", 515, 720, 758, 773, face="n", upper=True, solid=True),
    F("cabinets", 758, 600, 813, 773, face="w", upper=True, solid=True),
    F("hob", 521, 726, 576, 768), F("sink", 766, 655, 808, 705),
    # guest bathroom
    F("toilet", 288, 827, 322, 876, face="s", solid=True),
    F("vanity", 240, 898, 284, 952, face="e", h=0.85, basin=P(264, 925), solid=True),
    F("shower", 242, 962, 336, 1022, glass="n"),
    # bathroom
    F("shower", 446, 784, 558, 842, glass="s"),
    F("toilet", 508, 866, 560, 902, face="w", solid=True),
    F("vanity", 514, 944, 560, 998, face="w", h=0.85, basin=P(538, 970), solid=True),
    # master
    F("rug", 606, 866, 752, 1078, color="#b8ad9e"),
    F("bed", 636, 898, 811, 1048, face="w", solid=True),
    F("nightstand", 762, 858, 798, 892, solid=True), F("nightstand", 762, 1054, 798, 1088, solid=True),
    # master bathroom
    F("vanity", 766, 1122, 813, 1178, face="w", h=0.85, basin=P(790, 1150), solid=True),
    F("shower", 740, 1188, 811, 1263, glass="w"),
    F("toilet", 674, 1214, 708, 1265, face="n", solid=True),
    # bedrooms
    F("bed", 133, 1143, 302, 1222, face="e", twin=True, solid=True), F("bed", 133, 1275, 302, 1355, face="e", twin=True, solid=True),
    F("desk", 343, 1203, 384, 1292, face="w", solid=True), F("diningchair", 316, 1228, 346, 1264, face="e"),
    F("bed", 475, 1143, 643, 1222, face="w", twin=True, solid=True), F("bed", 475, 1275, 643, 1355, face="w", twin=True, solid=True),
    F("desk", 392, 1203, 433, 1292, face="e", solid=True), F("diningchair", 430, 1228, 460, 1264, face="w"),
    # balconies
    C("bistrotable", 390, 1472, 15, solid=True),
    *[C("boxwood", x, 1512, 14) for x in (282, 316, 350, 388, 424, 460, 494)],
    *[C("boxwood", x, 378, 15) for x in (688, 721, 756, 792, 826)],
]
decor = [   # styling from the renders that the plan does not locate
    dict(type="curtain", at=P(148, 276), w=0.45, alongX=True), dict(type="curtain", at=P(498, 276), w=0.45, alongX=True),
    dict(type="curtain", at=P(804, 895), w=0.4, alongX=False), dict(type="curtain", at=P(804, 1057), w=0.4, alongX=False),
    dict(type="art", at=P(131, 410), face="e", w=1.7, h=1.0, y=1.6, kind="plaster"),
    dict(type="art", at=P(131, 1182), face="e", w=1.0, h=0.8, y=1.75, kind="landscape", seed=2),
    dict(type="art", at=P(131, 1315), face="e", w=1.0, h=0.8, y=1.75, kind="landscape", seed=4),
    dict(type="art", at=P(645, 1182), face="w", w=1.0, h=0.8, y=1.75, kind="landscape", seed=6),
    dict(type="art", at=P(645, 1315), face="w", w=1.0, h=0.8, y=1.75, kind="landscape", seed=8),
    dict(type="art", at=P(690, 782), face="s", w=1.3, h=0.8, y=1.6, kind="plaster"),
    C("plant", 150, 240, 16, kind="olive", h=1.6),
    *[dict(type="downlight", at=P(x, y), light=l) for x, y, l in [
        (230, 330, 0), (390, 330, 1), (230, 480, 0), (390, 480, 0), (513, 427, 1), (600, 330, 0), (600, 520, 0),
        (560, 660, 1), (700, 660, 0), (330, 680, 1), (392, 880, 0), (392, 1070, 1), (300, 1075, 0),
        (290, 930, 0), (500, 900, 0), (735, 1190, 0), (690, 880, 0), (690, 1060, 0), (590, 960, 0),
        (255, 1250, 1), (520, 1250, 1), (255, 1340, 0), (520, 1340, 0), (255, 1160, 0), (520, 1160, 0),
        (230, 150, 0), (420, 150, 0), (760, 460, 0), (390, 1460, 0)]],
]
house = dict(
    meta=dict(units="metres", axes="x = plan right, z = plan down", source="plan.jpg", name="Mansourieh 650, unit D",
              scalePxPerM=SCALE, originPx=[OX, OY], wallHeight=H, size=[m(863 - OX), m(1535 - OY)],
              scaleBasis="permit sheet P08 (1/100): living 610 cm, bedrooms 300 cm, kitchen 440 cm, master 290 cm wide",
              start=dict(at=P(335, 705), yawDeg=-18), sun=dict(dir=[-0.3, 0.42, -0.86])),
    rooms=rooms, walls=[dict(id=w[0], rect=R(*w[1:])) for w in walls],
    openings=openings, parapets=parapets, furniture=furniture, decor=decor)
s = json.dumps(house, indent=1)
s = re.sub(r"\[\s+([-\d.,\s]+?)\s+\]", lambda g: "[" + re.sub(r"\s+", " ", g.group(1)) + "]", s)
open(os.path.join(os.path.dirname(__file__), "..", "house.json"), "w").write(s + "\n")
print("house.json:", len(walls), "walls,", len(openings), "openings,", len(rooms), "rooms,", len(furniture), "furniture,", len(decor), "decor")
# check against the permit's printed dimensions (cm)
room = {r["id"]: r["rects"][0] for r in rooms}
for name, got, want in [("living width", room["living"][2] - room["living"][0], 6.10), ("bedroom 1 width", room["bed1"][2] - room["bed1"][0], 3.00),
                        ("bedroom 2 width", room["bed2"][2] - room["bed2"][0], 3.00), ("bedroom depth", room["bed1"][3] - room["bed1"][1], 3.20),
                        ("kitchen width", m(813 - 442), 4.40), ("kitchen depth", m(773 - 562), 2.50), ("master width", room["master"][2] - room["master"][0], 2.90),
                        ("master depth", room["master"][3] - room["master"][1], 3.80), ("bathroom width", room["bath"][2] - room["bath"][0], 1.40),
                        ("master bath", room["ensuite"][2] - room["ensuite"][0], 1.90), ("master bath depth", room["ensuite"][3] - room["ensuite"][1], 1.75),
                        ("side balcony width", m(846 - 670), 1.85 + 0.25), ("bedroom balcony width", m(511 - 264), 2.90), ("bedroom balcony depth", m(1525 - 1399), 1.50),
                        ("terrace width", m(519 - 131), 4.75), ("entrance width", m(434 - 240), 2.30)]:
    print("  %-22s model %.2f m | permit %.2f m | %+.0f cm" % (name, got, want, (got - want) * 100))
