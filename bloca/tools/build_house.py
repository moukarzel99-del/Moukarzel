#!/usr/bin/env python3
"""Bloc A flat (right-hand unit): plan.jpg pixels -> house.json in metres.

Scale from the printed sizes: CH.1/CH.2/M.B.R. 300 cm wide, CH 380 cm deep, salon 775 cm deep -> 53.6 px per metre.
The plan shows no furniture: the layout is mine, in the finishes of Unit D.
"""
import json, os, re
SCALE, OX, OY, H = 53.6, 5, 40, 2.7
m = lambda v: round(v / SCALE, 3)
R = lambda x0, y0, x1, y1: [m(x0 - OX), m(y0 - OY), m(x1 - OX), m(y1 - OY)]
P = lambda x, y: [m(x - OX), m(y - OY)]

walls = [
    ("mbr-top-1", 5, 40, 45, 49), ("mbr-top-2", 130, 40, 187, 49),
    ("party-left", 5, 49, 17, 438), ("mbr-right-1", 177, 49, 187, 60), ("mbr-right-2", 177, 108, 187, 125),
    ("ch2-top-1", 187, 115, 220, 125), ("ch2-top-2", 300, 115, 355, 125),
    ("ext-right-1", 343, 125, 355, 218), ("ext-right-2", 343, 287, 355, 410), ("ext-right-3", 343, 480, 355, 611),
    ("spine-1", 177, 125, 182, 282), ("spine-2", 177, 325, 182, 342), ("spine-3", 177, 385, 182, 567), ("spine-4", 177, 600, 182, 611),
    ("ch-divider", 182, 328, 343, 334),
    ("mbr-bottom", 17, 258, 128, 263),
    ("bath-right-1", 118, 302, 124, 363), ("bath-right-2", 118, 397, 124, 542), ("stair-wall", 113, 542, 124, 668),
    ("bath-divider", 17, 348, 118, 353), ("bath-bottom", 5, 433, 118, 438),
    ("night-jamb-1", 124, 537, 131, 542), ("night-jamb-2", 172, 537, 177, 542),
    ("ch1-bottom", 182, 537, 343, 542), ("wc-right", 267, 542, 272, 605), ("shaft", 272, 542, 343, 605), ("wc-bottom", 177, 605, 355, 611),
    ("kitchen-right-1", 368, 708, 380, 713), ("kitchen-right-2", 368, 788, 380, 800), ("kitchen-right-3", 368, 847, 380, 855),
    ("kitchen-left-1", 213, 611, 219, 747), ("kitchen-left-2", 213, 790, 219, 855),
    ("kitchen-bottom", 200, 850, 347, 855), ("duct", 347, 850, 380, 897),
    ("entry-jamb", 113, 727, 140, 737), ("lift-right", 130, 737, 140, 855), ("salon-top-left", 140, 850, 145, 855),
    ("salon-left", 133, 855, 140, 1280), ("salon-pillar", 360, 1258, 380, 1280), ("salon-balcony-wall", 360, 1172, 373, 1258),
    ("sam-bottom-1", 373, 1172, 378, 1182), ("sam-bottom-2", 477, 1172, 500, 1185), ("sam-right", 490, 989, 500, 1172),
    ("bonne-left", 347, 897, 352, 989), ("bonne-bottom", 352, 984, 500, 989), ("bonne-top-1", 352, 896, 383, 902), ("bonne-top-2", 415, 896, 500, 902),
    ("bonne-partition", 440, 937, 443, 984), ("bonne-right", 490, 902, 500, 984),
]
slants = [   # walls that are not square to the plan
    dict(id="kitchen-slant", a=P(347.5, 608), b=P(374, 710), t=m(12)),
    dict(id="kbalcon-chamfer", a=P(420, 797.5), b=P(435, 826), t=m(5), h=0.2, rail=1.1),
]
span = lambda a, b, o: dict(span=[m(a - OX), m(b - OX)], open=o)
vspan = lambda a, b, o: dict(span=[m(a - OY), m(b - OY)], open=o)
openings = [
    dict(id="salon-sliding", type="sliding", rect=R(140, 1268, 360, 1276), sill=0, head=2.4,
         panels=[span(140, 228, False), span(228, 279, True), span(279, 330, True), span(330, 360, False)]),
    dict(id="sam-sliding", type="sliding", rect=R(378, 1172, 477, 1182), sill=0, head=2.4, panels=[span(378, 428, True), span(428, 477, False)]),
    dict(id="ch2-sliding", type="sliding", rect=R(220, 116, 300, 124), sill=0, head=2.3, panels=[span(220, 260, False), span(260, 300, True)]),
    dict(id="mbr-balcony-door", type="sliding", rect=R(177, 60, 187, 108), sill=0, head=2.3, out="e", panels=[vspan(60, 108, True)]),
    dict(id="kitchen-balcony-door", type="sliding", rect=R(368, 800, 380, 847), sill=0, head=2.3, out="e", panels=[vspan(800, 847, True)]),
    dict(id="win-mbr", type="window", rect=R(45, 40, 130, 49), sill=0.9, head=2.2),
    dict(id="win-ch2", type="window", rect=R(343, 218, 355, 287), sill=0.9, head=2.2),
    dict(id="win-ch1", type="window", rect=R(343, 410, 355, 480), sill=0.9, head=2.2),
    dict(id="win-kitchen", type="window", rect=R(368, 713, 380, 788), sill=1.0, head=2.2),
    dict(id="door-entry", type="door", rect=R(113, 668, 124, 727), sill=0, head=2.15, closed=True, leaf=[P(118.5, 669), P(118.5, 726)]),
    dict(id="door-salon", type="door", rect=R(145, 850, 200, 855), sill=0, head=2.15, leaf=[P(146, 856), P(146, 883)], leaf2=[P(199, 856), P(199, 883)]),
    dict(id="door-kitchen", type="door", rect=R(213, 747, 219, 790), sill=0, head=2.15, leaf=[P(220, 789), P(261, 789)]),
    dict(id="door-wc", type="door", rect=R(177, 567, 182, 600), sill=0, head=2.15, leaf=[P(183, 603), P(215, 603)]),
    dict(id="door-night", type="door", rect=R(131, 537, 172, 542), sill=0, head=2.15, leaf=[P(126, 536), P(126, 496)]),
    dict(id="door-ch1", type="door", rect=R(177, 342, 182, 385), sill=0, head=2.15, leaf=[P(183, 336), P(224, 336)]),
    dict(id="door-ch2", type="door", rect=R(177, 282, 182, 325), sill=0, head=2.15, leaf=[P(183, 326), P(224, 326)]),
    dict(id="door-mbr", type="door", rect=R(128, 258, 177, 263), sill=0, head=2.15, leaf=[P(175, 257), P(175, 210)]),
    dict(id="door-bath1", type="door", rect=R(118, 265, 124, 302), sill=0, head=2.15, leaf=[P(117, 265), P(82, 265)]),
    dict(id="door-bath2", type="door", rect=R(118, 363, 124, 397), sill=0, head=2.15, leaf=[P(117, 355), P(84, 355)]),
    dict(id="door-bonne", type="door", rect=R(383, 896, 415, 902), sill=0, head=2.15, leaf=[P(384, 903), P(384, 933)]),
    dict(id="door-bonne-wc", type="door", rect=R(440, 902, 443, 937), sill=0, head=2.15),
]
walls += [("bath-right-0", 118, 263, 124, 265)]
parapets = [
    dict(id="bal1-top", rect=R(187, 43, 306, 49), h=0.2, rail=1.1), dict(id="bal1-right", rect=R(300, 49, 306, 115), h=0.2, rail=1.1),
    dict(id="kbal-top", rect=R(380, 795, 420, 800), h=0.2, rail=1.1), dict(id="kbal-right", rect=R(432, 826, 438, 896), h=0.2, rail=1.1),
    dict(id="bal-left", rect=R(195, 1280, 205, 1387), h=0.2, rail=1.1), dict(id="bal-bottom", rect=R(205, 1377, 540, 1387), h=0.2, rail=1.1),
    dict(id="bal-right", rect=R(540, 1218, 550, 1387), h=0.2, rail=1.1), dict(id="bal-planter", rect=R(535, 1177, 550, 1218), h=1.1),
    dict(id="bal-top-right", rect=R(500, 1177, 535, 1183), h=0.2, rail=1.1), dict(id="bal-salon-edge", rect=R(140, 1276, 195, 1280), h=0.2),
]
rooms = [
    dict(id="entrance", name="Entrance", floor="tile", rects=[R(124, 542, 177, 611), R(124, 611, 213, 727), R(140, 727, 213, 850)]),
    dict(id="salon", name="Salon", floor="tile", rects=[R(140, 855, 347, 989), R(140, 989, 360, 1268)]),
    dict(id="sam", name="Dining room", floor="tile", rects=[R(360, 989, 490, 1172)]),
    dict(id="kitchen", name="Kitchen", floor="tile", rects=[R(219, 611, 345, 850), R(345, 708, 368, 850), R(345, 650, 354, 708)]),
    dict(id="kbalcon", name="Kitchen balcony", floor="tile", outdoor=True, rects=[R(380, 800, 432, 896)]),
    dict(id="bonne", name="Maid's room", floor="tile", rects=[R(352, 902, 440, 984)]),
    dict(id="bonnewc", name="Maid's bathroom", floor="bathtile", rects=[R(443, 902, 490, 984)]),
    dict(id="wc", name="Guest WC", floor="bathtile", rects=[R(182, 542, 267, 605)]),
    dict(id="corridor", name="Corridor", floor="tile", rects=[R(124, 263, 177, 537)]),
    dict(id="mbr", name="Master bedroom", floor="herringbone", rects=[R(17, 49, 177, 258)]),
    dict(id="bath1", name="Master bathroom", floor="bathtile", rects=[R(17, 263, 118, 348)]),
    dict(id="bath2", name="Bathroom", floor="bathtile", rects=[R(17, 353, 118, 433)]),
    dict(id="ch2", name="Bedroom 2", floor="herringbone", rects=[R(182, 125, 343, 328)]),
    dict(id="ch1", name="Bedroom 1", floor="herringbone", rects=[R(182, 334, 343, 537)]),
    dict(id="balcon1", name="Bedroom balcony", floor="tile", outdoor=True, rects=[R(187, 49, 300, 116)]),
    dict(id="balcon", name="Balcony", floor="tile", outdoor=True, rects=[R(373, 1182, 540, 1377), R(205, 1280, 373, 1377)]),
]
def F(type, x0, y0, x1, y1, **kw): d = dict(type=type, rect=R(x0, y0, x1, y1)); d.update(kw); return d
def C(type, x, y, r, **kw): d = dict(type=type, at=P(x, y), r=m(r)); d.update(kw); return d

furniture = [   # the plan is unfurnished: this layout is a proposal in Unit D's style
    # salon
    F("rug", 196, 1050, 322, 1200, color="#b3a898"),
    F("sideboard", 141, 905, 162, 1015, face="e", solid=True),
    F("sectional", 141, 1048, 189, 1196, face="e", solid=True),
    F("sectional", 141, 1196, 262, 1244, face="n", chaise=True, solid=True),
    F("blocktable", 228, 1092, 264, 1156, solid=True),
    F("leatherchair", 300, 1072, 332, 1105, face="w", solid=True), F("leatherchair", 300, 1128, 332, 1161, face="w", solid=True),
    C("lamptable", 338, 1238, 10, solid=True),
    C("plant", 330, 874, 10, kind="olive", h=1.8, solid=True),
    # dining room
    F("diningtable", 402, 1030, 450, 1128, solid=True),
    *[F("diningchair", 378, y - 12, 404, y + 12, face="e") for y in (1049, 1079, 1109)],
    *[F("diningchair", 448, y - 12, 474, y + 12, face="w") for y in (1049, 1079, 1109)],
    F("diningchair", 414, 1006, 438, 1032, face="s"), F("diningchair", 414, 1126, 438, 1152, face="n"),
    # kitchen
    F("cabinets", 219, 611, 251, 738, face="e", upper=True, solid=True),
    F("cabinets", 251, 611, 304, 643, face="s", upper=True, solid=True),
    F("fridge", 304, 611, 343, 650, face="s", solid=True),
    F("hob", 222, 672, 248, 706), F("sink", 258, 614, 296, 641),
    F("island", 285, 690, 322, 785, face="e", h=0.92, solid=True),
    # entrance
    C("plant", 200, 624, 9, kind="olive", h=1.6, solid=True),
    # guest wc
    F("vanity", 187, 543, 221, 566, face="s", h=0.85, basin=P(204, 554), solid=True),
    F("toilet", 236, 543, 260, 578, face="s", solid=True),
    # master bedroom
    F("rug", 40, 62, 150, 186, color="#b8ad9e"),
    F("bed", 19, 76, 128, 172, face="e", solid=True),
    F("nightstand", 19, 50, 45, 74, solid=True), F("nightstand", 19, 174, 45, 198, solid=True),
    F("wardrobe", 19, 226, 122, 257, face="n", h=2.3, solid=True),
    # bathrooms
    F("toilet", 18, 273, 53, 297, face="e", solid=True), F("shower", 18, 307, 62, 347, glass="n"),
    F("vanity", 80, 326, 116, 348, face="n", h=0.85, basin=P(98, 337), solid=True),
    F("toilet", 18, 362, 53, 386, face="e", solid=True), F("shower", 18, 394, 62, 432, glass="n"),
    F("vanity", 80, 411, 116, 433, face="n", h=0.85, basin=P(98, 422), solid=True),
    # bedroom 2 (double)
    F("rug", 212, 232, 325, 320, color="#b8ad9e"),
    F("bed", 226, 222, 312, 327, face="n", solid=True),
    F("nightstand", 314, 302, 340, 326, solid=True),
    F("desk", 183, 150, 210, 236, face="e", solid=True), F("diningchair", 208, 180, 234, 206, face="w"),
    # bedroom 1 (twin)
    F("bed", 198, 428, 248, 536, face="n", twin=True, solid=True), F("bed", 287, 428, 337, 536, face="n", twin=True, solid=True),
    F("nightstand", 255, 510, 280, 536, solid=True),
    F("desk", 250, 335, 336, 361, face="s", solid=True), F("diningchair", 281, 359, 305, 385, face="n"),
    # maid's room and bathroom
    F("bed", 353, 946, 438, 983, face="e", twin=True, solid=True),
    F("vanity", 468, 906, 489, 938, face="w", h=0.85, basin=P(479, 922), solid=True),
    F("toilet", 455, 952, 478, 983, face="n", solid=True),
    # balconies
    F("wickersofa", 434, 1190, 512, 1226, face="s", solid=True),
    F("wickerchair", 392, 1262, 424, 1294, face="e", solid=True), F("wickerchair", 502, 1262, 534, 1294, face="w", solid=True),
    F("slattable", 440, 1262, 486, 1290, solid=True),
    C("plant", 522, 1358, 11, kind="olive", h=1.9, solid=True),
    C("bistrotable", 290, 1322, 9, solid=True),
    *[C("boxwood", x, 1367, 8) for x in range(220, 365, 24)],
    *[C("boxwood", x, 58, 8) for x in range(246, 295, 22)],
    C("boxwood", 424, 884, 8), C("boxwood", 424, 862, 8),
]
dl = lambda x, y, l=0: dict(type="downlight", at=P(x, y), light=l)
decor = [
    dict(type="curtain", at=P(150, 1261), w=0.45, alongX=True), dict(type="curtain", at=P(351, 1261), w=0.4, alongX=True),
    dict(type="curtain", at=P(483, 1166), w=0.3, alongX=True),
    dict(type="curtain", at=P(40, 55), w=0.4, alongX=True), dict(type="curtain", at=P(136, 55), w=0.4, alongX=True),
    dict(type="curtain", at=P(337, 208), w=0.35, alongX=False), dict(type="curtain", at=P(337, 297), w=0.35, alongX=False),
    dict(type="curtain", at=P(337, 400), w=0.35, alongX=False), dict(type="curtain", at=P(337, 490), w=0.35, alongX=False),
    dict(type="art", at=P(140, 1122), face="e", w=1.7, h=1.0, y=1.6, kind="plaster"),
    dict(type="art", at=P(140, 960), face="e", w=1.1, h=0.8, y=1.65, kind="landscape", seed=3),
    dict(type="art", at=P(490, 1080), face="w", w=1.4, h=0.9, y=1.55, kind="plaster"),
    dict(type="art", at=P(213, 680), face="w", w=1.0, h=0.8, y=1.6, kind="landscape", seed=5),
    dict(type="art", at=P(17, 124), face="e", w=1.3, h=0.7, y=1.75, kind="plaster"),
    dict(type="art", at=P(222, 537), face="n", w=0.8, h=0.65, y=1.7, kind="landscape", seed=2),
    dict(type="art", at=P(312, 537), face="n", w=0.8, h=0.65, y=1.7, kind="landscape", seed=4),
    dict(type="art", at=P(269, 328), face="n", w=1.1, h=0.7, y=1.75, kind="landscape", seed=7),
    dict(type="art", at=P(124, 400), face="e", w=0.7, h=0.9, y=1.55, kind="landscape", seed=9),
    dl(245, 1125, 1), dl(245, 920, 1), dl(245, 1020), dl(180, 1215), dl(310, 1215), dl(300, 920), dl(180, 920),
    dl(426, 1079, 1), dl(426, 1020), dl(426, 1140),
    dl(290, 740, 1), dl(290, 660), dl(290, 815), dl(170, 700, 1), dl(170, 790), dl(150, 580),
    dl(150, 400, 1), dl(150, 300), dl(150, 490),
    dl(97, 150), dl(97, 80), dl(97, 220), dl(262, 225, 1), dl(262, 160), dl(262, 435, 1), dl(262, 380), dl(262, 500),
    dl(70, 305), dl(70, 392), dl(225, 585), dl(395, 942), dl(466, 942),
    dl(456, 1280), dl(290, 1328), dl(244, 82), dl(406, 848),
]
house = dict(
    meta=dict(units="metres", axes="x = plan right, z = plan down", source="plan.jpg", name="Bloc A flat",
              scalePxPerM=SCALE, originPx=[OX, OY], wallHeight=H, size=[m(550 - OX), m(1387 - OY)],
              scaleBasis="printed sizes on the plan: rooms 300 cm wide, bedrooms 380 cm deep, salon 775 cm deep",
              start=dict(at=P(185, 700), yawDeg=172), sun=dict(dir=[0.34, 0.42, 0.84])),
    rooms=rooms, walls=[dict(id=w[0], rect=R(*w[1:])) for w in walls], slants=slants,
    openings=openings, parapets=parapets, furniture=furniture, decor=decor)
s = json.dumps(house, indent=1)
s = re.sub(r"\[\s+([-\d.,\s]+?)\s+\]", lambda g: "[" + re.sub(r"\s+", " ", g.group(1)) + "]", s)
open(os.path.join(os.path.dirname(__file__), "..", "house.json"), "w").write(s + "\n")
print("house.json:", len(walls), "walls,", len(openings), "openings,", len(rooms), "rooms,", len(furniture), "furniture,", len(decor), "decor")
room = {r["id"]: r["rects"][0] for r in rooms}
wd = lambda i: room[i][2] - room[i][0]; dp = lambda i: room[i][3] - room[i][1]
for name, got, want in [("M.B.R. width", wd("mbr"), 3.00), ("M.B.R. depth", dp("mbr"), 3.95), ("CH.2 width", wd("ch2"), 3.00), ("CH.2 depth", dp("ch2"), 3.80),
                        ("CH.1 width", wd("ch1"), 3.00), ("CH.1 depth", dp("ch1"), 3.80), ("bathroom width", wd("bath1"), 1.90), ("bathroom 1 depth", dp("bath1"), 1.60),
                        ("bathroom 2 depth", dp("bath2"), 1.50), ("corridor width", wd("corridor"), 1.00), ("kitchen width", m(368 - 219), 2.90), ("kitchen depth", m(850 - 611), 4.50),
                        ("entrance width", m(213 - 140), 1.40), ("salon width", m(360 - 140), 4.15), ("salon depth", m(1268 - 855), 7.75), ("dining depth", dp("sam"), 3.40),
                        ("maid's room + wc width", m(490 - 352), 2.60), ("maid's room depth", dp("bonne"), 1.55), ("balcony width", m(540 - 373), 3.25)]:
    print("  %-24s model %.2f m | plan %.2f m | %+.0f cm" % (name, got, want, (got - want) * 100))
