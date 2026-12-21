#!/usr/bin/env python3
"""Dessine les mèmes affichés à chaque but (assets/memes/*.png).

Tous les dessins sont originaux, faits de formes simples : aucun mème existant, aucune photo,
donc aucun droit d'auteur à respecter. Les textes sont ajoutés par l'application (traduisibles).

Utilisation : python3 scripts/generate_memes.py   (nécessite Pillow)
"""

from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "memes"
SIZE = 480  # taille finale, en pixels
SCALE = 3  # dessiné en plus grand puis réduit : contours lisses
INK = "#14110F"
WHITE = "#FFFFFF"
GOLD = "#FFC928"
GOLD_DARK = "#E09A00"
RED = "#E5383B"


class Pen:
    """Coordonnées de 0 à 100, contour épais de dessin animé."""

    def __init__(self, background, rays):
        self.k = SIZE * SCALE / 100
        self.img = Image.new("RGB", (SIZE * SCALE,) * 2, background)
        self.d = ImageDraw.Draw(self.img)
        for i in range(0, 24, 2):
            a, b = i * pi / 12, (i + 1) * pi / 12
            self.d.polygon(self._pts([(50, 52), (50 + 90 * cos(a), 52 + 90 * sin(a)),
                                      (50 + 90 * cos(b), 52 + 90 * sin(b))]), fill=rays)

    def _pts(self, pts):
        return [(x * self.k, y * self.k) for x, y in pts]

    def poly(self, pts, fill, w=1.4):
        p = self._pts(pts)
        self.d.polygon(p, fill=fill)
        if w:
            self.line(pts + [pts[0]], w=w)

    def line(self, pts, w=1.4, color=INK):
        p = self._pts(pts)
        r = w * self.k / 2
        self.d.line(p, fill=color, width=int(2 * r), joint="curve")
        for x, y in p:
            self.d.ellipse((x - r, y - r, x + r, y + r), fill=color)

    def oval(self, x, y, rx, ry=None, fill=WHITE, w=1.4):
        ry = rx if ry is None else ry
        k = self.k
        if w:
            self.d.ellipse(((x - rx - w / 2) * k, (y - ry - w / 2) * k,
                            (x + rx + w / 2) * k, (y + ry + w / 2) * k), fill=INK)
            rx, ry = rx - w / 2, ry - w / 2
        self.d.ellipse(((x - rx) * k, (y - ry) * k, (x + rx) * k, (y + ry) * k), fill=fill)

    def arc(self, x, y, rx, ry, start, end, w=1.4, color=INK):
        """Angles en degrés, 0 à droite, sens des aiguilles d'une montre."""
        steps = 24
        self.line([(x + rx * cos((start + (end - start) * i / steps) * pi / 180),
                    y + ry * sin((start + (end - start) * i / steps) * pi / 180))
                   for i in range(steps + 1)], w, color)

    def limb(self, pts, color, w=6):
        self.line(pts, w + 2.8)
        self.line(pts, w, color)

    def box(self, x0, y0, x1, y1, fill, r=3, w=1.4):
        k = self.k
        self.d.rounded_rectangle((x0 * k, y0 * k, x1 * k, y1 * k), r * k, fill=fill,
                                 outline=INK, width=int(w * k))

    # Éléments communs ------------------------------------------------------------------------
    def ball(self, x, y, r):
        self.oval(x, y, r)
        def pent(cx, cy, s, turn):
            return [(cx + s * cos(turn + i * 2 * pi / 5), cy + s * sin(turn + i * 2 * pi / 5))
                    for i in range(5)]
        self.poly(pent(x, y, r * 0.3, -pi / 2), INK, 0)
        for i in range(5):
            a = -pi / 2 + i * 2 * pi / 5
            self.line([(x + r * 0.3 * cos(a), y + r * 0.3 * sin(a)),
                       (x + r * 0.66 * cos(a), y + r * 0.66 * sin(a))], 0.9)
            b, c = a - 0.3, a + 0.3
            self.poly([(x + r * 0.66 * cos(a), y + r * 0.66 * sin(a)),
                       (x + r * 0.92 * cos(b), y + r * 0.92 * sin(b)),
                       (x + r * 0.97 * cos(a), y + r * 0.97 * sin(a)),
                       (x + r * 0.92 * cos(c), y + r * 0.92 * sin(c))], INK, 0)

    def shades(self, x, y, s):
        """Lunettes de soleil."""
        self.line([(x - s, y - s * 0.2), (x + s, y - s * 0.2)], s * 0.16)
        for side in (-1, 1):
            cx = x + side * s * 0.5
            self.poly([(cx - s * 0.42, y - s * 0.24), (cx + s * 0.42, y - s * 0.24),
                       (cx + s * 0.32, y + s * 0.26), (cx - s * 0.32, y + s * 0.26)], INK, 1)
            self.line([(cx - s * 0.2, y + s * 0.08), (cx + s * 0.02, y - s * 0.12)], 1.1, WHITE)

    def eyes(self, x, y, gap, r, look=(0, 0)):
        for side in (-1, 1):
            self.oval(x + side * gap, y, r, r * 1.15)
            self.oval(x + side * gap + look[0], y + look[1], r * 0.45, w=0, fill=INK)

    def crown(self, x, y, s):
        self.poly([(x - s, y), (x - s * 1.15, y - s), (x - s * 0.5, y - s * 0.45), (x, y - s * 1.25),
                   (x + s * 0.5, y - s * 0.45), (x + s * 1.15, y - s), (x + s, y)], GOLD)
        for dx, dy, c in ((-1.15, -1, RED), (0, -1.25, "#3A86FF"), (1.15, -1, RED)):
            self.oval(x + dx * s, y + dy * s, s * 0.16, fill=c, w=1)

    def medal(self, x, y, r):
        self.line([(x - r * 1.5, y - r * 2.6), (x, y)], 3, RED)
        self.line([(x + r * 1.5, y - r * 2.6), (x, y)], 3, RED)
        self.oval(x, y, r, fill=GOLD)
        self.line([(x - r * 0.15, y - r * 0.35), (x + r * 0.08, y - r * 0.5), (x + r * 0.08, y + r * 0.5)], 1.3)

    def confetti(self):
        colors = ["#FF595E", "#FFCA3A", "#8AC926", "#1982C4", "#FFFFFF"]
        for i in range(34):
            x, y = (i * 37 + 11) % 100, (i * 53 + 7) % 96
            if 22 < x < 78 and 18 < y < 92:
                continue
            a = i * 1.3
            self.line([(x, y), (x + 2 * cos(a), y + 2 * sin(a))], 1.6, colors[i % 5])

    def save(self, name):
        self.img.resize((SIZE, SIZE), Image.LANCZOS).quantize(128, dither=Image.Dither.NONE).save(
            OUT / f"{name}.png", optimize=True)


def king():
    """Le ballon roi, lunettes de soleil et sourire en coin."""
    p = Pen("#7B2CBF", "#9D4EDD")
    p.confetti()
    p.poly([(24, 60), (76, 60), (90, 101), (10, 101)], RED)
    for x in (18, 34, 50, 66, 82):
        p.oval(x, 96, 1.6, 2.8, INK, 0)
    p.ball(50, 56, 29)
    p.crown(50, 31, 17)
    p.shades(50, 52, 21)
    p.arc(53, 66, 11, 7, 15, 150, 2)
    p.save("king")


def goat():
    """La chèvre : « GOAT », le plus grand de tous les temps."""
    p = Pen("#0077B6", "#0096C7")
    p.confetti()
    for s in (-1, 1):
        p.poly([(50 + s * 8, 30), (50 + s * 13, 10), (50 + s * 24, 5), (50 + s * 21, 16), (50 + s * 19, 32)],
               "#C9A66B")
        p.poly([(50 + s * 20, 36), (50 + s * 42, 34), (50 + s * 37, 46), (50 + s * 20, 47)], "#E9E4DC")
    p.poly([(24, 101), (30, 74), (70, 74), (76, 101)], "#F4F1EC")
    p.oval(50, 46, 24, 23, "#F4F1EC")
    p.oval(50, 64, 16, 14, "#F7C9B6")
    p.poly([(42, 76), (58, 76), (54, 91), (50, 95), (46, 91)], "#D8D0C4")
    for s in (-1, 1):
        p.oval(50 + s * 5, 60, 1.7, 2.2, INK, 0)
    p.arc(50, 63, 9, 7, 20, 160, 1.8)
    p.shades(50, 43, 22)
    p.medal(72, 90, 7)
    p.save("goat")


def cup():
    """La coupe bodybuildée."""
    p = Pen("#F3722C", "#F8961E")
    p.confetti()
    for s in (-1, 1):
        arm = [(50 + s * 22, 46), (50 + s * 38, 50), (50 + s * 38, 28)]
        p.limb(arm, GOLD_DARK, 9)
        p.oval(50 + s * 32, 43, 8, 6.5, GOLD_DARK)
        p.oval(50 + s * 38, 23, 7, fill=WHITE)
    p.poly([(44, 68), (56, 68), (60, 86), (40, 86)], GOLD_DARK)
    p.box(30, 84, 70, 97, "#6B3E26", 2)
    p.poly([(25, 22), (75, 22), (72, 48), (62, 66), (50, 71), (38, 66), (28, 48)], GOLD)
    p.oval(50, 22, 25, 5, GOLD_DARK)
    p.line([(32, 30), (34, 46)], 2.6, "#FFF3B0")
    p.eyes(50, 38, 9, 6.5, (0, 1.5))
    for s in (-1, 1):
        p.line([(50 + s * 4, 31), (50 + s * 16, 27)], 2.2)
    p.poly([(38, 50), (62, 50), (57, 61), (43, 61)], WHITE, 1.6)
    p.line([(50, 50), (50, 61)], 0.9)
    p.line([(40, 55.5), (60, 55.5)], 0.9)
    p.save("cup")


def fire():
    """Le ballon en feu, très content de lui."""
    p = Pen("#1D3557", "#274C77")
    p.poly([(12, 62), (20, 38), (26, 48), (30, 16), (42, 34), (52, 4), (61, 31), (73, 14), (75, 46),
            (84, 36), (88, 64), (78, 88), (50, 97), (22, 88)], RED)
    p.poly([(21, 66), (27, 50), (34, 54), (38, 32), (47, 44), (54, 22), (61, 45), (69, 34), (71, 56),
            (79, 54), (79, 70), (70, 86), (50, 92), (30, 86)], "#FF9F1C", 0)
    p.ball(50, 66, 23)
    p.eyes(50, 59, 9, 7, (1.5, 1))
    for s in (-1, 1):
        p.line([(50 + s * 3, 53), (50 + s * 16, 48)], 2.4)
    p.d.pieslice([v * p.k for v in (37, 62, 63, 84)], 0, 180, fill=INK)
    p.d.pieslice([v * p.k for v in (40, 64, 60, 78)], 0, 180, fill=WHITE)
    p.save("fire")


def cat():
    """Le chat détendu, patte sur le ballon."""
    p = Pen("#2A9D8F", "#38B2A3")
    fur, dark = "#F4A261", "#D97B32"
    p.limb([(76, 90), (92, 80), (88, 60), (95, 50)], fur, 6)
    p.poly([(24, 101), (28, 72), (72, 72), (80, 101)], fur)
    for s in (-1, 1):
        p.poly([(50 + s * 28, 40), (50 + s * 27, 10), (50 + s * 7, 24)], fur)
        p.poly([(50 + s * 23, 30), (50 + s * 23, 18), (50 + s * 14, 25)], "#F7B7A3", 0)
    p.oval(50, 46, 31, 26, fur)
    for dx in (-6, 0, 6):
        p.line([(50 + dx, 22), (50 + dx, 30)], 2.2, dark)
    for s in (-1, 1):
        for dy in (0, 5):
            p.line([(50 + s * 18, 56 + dy), (50 + s * 38, 53 + dy * 2)], 0.9)
    p.shades(50, 43, 25)
    p.poly([(47, 55), (53, 55), (50, 58.5)], "#E76F51", 1)
    p.arc(46, 58, 4, 4, 10, 170, 1.5)
    p.arc(54, 58, 4, 4, 10, 170, 1.5)
    p.ball(22, 86, 13)
    p.limb([(42, 84), (28, 76)], fur, 8)
    p.medal(62, 90, 7)
    p.save("cat")


def rooster():
    """Le coq qui chante la victoire."""
    p = Pen("#1D4ED8", "#2F62EC")
    p.confetti()
    for i, c in enumerate(("#2A9D8F", GOLD, RED)):
        p.poly([(64, 78), (98 - i * 4, 40 + i * 14), (92 - i * 3, 66 + i * 9)], c)
    p.poly([(28, 101), (30, 62), (60, 58), (76, 84), (72, 101)], WHITE)
    for x, y in ((36, 13), (46, 9), (56, 14)):
        p.oval(x, y + 4, 6.5, 8, RED)
    p.oval(46, 38, 20, 22, WHITE)
    p.poly([(30, 34), (4, 24), (28, 45)], GOLD)
    p.poly([(28, 46), (7, 54), (31, 52)], GOLD)
    p.poly([(29, 44), (12, 41), (29, 48)], INK, 0)
    p.oval(32, 60, 5, 8, RED)
    p.arc(45, 34, 6, 6, 190, 350, 2.4)
    p.limb([(62, 72), (82, 60), (80, 44)], WHITE, 6)
    p.oval(80, 40, 6, fill=WHITE)
    p.medal(48, 86, 7)
    for a, b in (((8, 12), (14, 18)), ((2, 38), (0, 38)), ((18, 6), (21, 13))):
        p.line([a, b], 2, WHITE)
    p.save("rooster")


def net():
    """Le but qui n'en peut plus."""
    p = Pen("#386641", "#4C7F55")
    p.box(0, 84, 100, 110, "#6A994E", 0, 0)
    p.poly([(12, 18), (88, 18), (88, 88), (12, 88)], "#DCE7F0", 0)
    for i in range(1, 10):
        p.line([(12 + i * 7.6, 18), (12 + i * 7.6, 88)], 0.6, "#9FB3C4")
        p.line([(12, 18 + i * 7), (88, 18 + i * 7)], 0.6, "#9FB3C4")
    for pts in ([(12, 90), (12, 16), (88, 16), (88, 90)],):
        p.limb(pts, WHITE, 5)
    for s in (-1, 1):
        x = 50 + s * 15
        p.oval(x, 42, 11, 12)
        p.oval(x, 45, 5.5, w=0, fill=INK)
        p.oval(x + 2, 42, 2, w=0, fill=WHITE)
        p.line([(50 + s * 5, 30), (50 + s * 25, 34)], 2.6)
        p.poly([(x + s * 6, 54), (x + s * 10, 64), (x + s * 6, 69), (x + s * 2, 64)], "#4CC9F0", 1.1)
    p.arc(50, 72, 13, 8, 195, 345, 2.8)
    p.ball(76, 86, 9)
    p.ball(60, 90, 8)
    p.ball(24, 88, 9)
    p.save("net")


def snail():
    """Le gardien escargot, un peu en retard."""
    p = Pen("#BC4749", "#CC5A5C")
    p.box(0, 80, 100, 110, "#6A994E", 0, 0)
    body = "#F2CC8F"
    p.poly([(12, 88), (18, 80), (64, 78), (68, 46), (76, 40), (85, 46), (86, 76), (80, 88)], body)
    p.oval(42, 56, 27, fill="#8D5B4C")
    for r in (19, 12, 5):
        p.arc(42, 56, r, r, 20, 330, 2)
    for x0, x1 in ((72, 68), (80, 86)):
        p.limb([(x0, 44), (x1, 24)], body, 3)
        p.oval(x1, 20, 6)
        p.oval(x1 - 2.5, 20, 2.6, w=0, fill=INK)
    p.arc(78, 62, 5, 4, 190, 350, 1.8)
    p.poly([(90, 58), (92, 63), (90, 66), (88, 63)], "#4CC9F0", 1)
    p.oval(88, 77, 8, 6.5, "#F77F00")
    p.oval(68, 82, 8, 6.5, "#F77F00")
    p.ball(12, 26, 10)
    for dy in (-6, 0, 6):
        p.line([(26, 26 + dy), (42 - abs(dy), 26 + dy)], 1.6, WHITE)
    p.save("snail")


def oops():
    """But contre son camp : le ballon clown."""
    p = Pen("#6D597A", "#7F6B8D")
    for s in (-1, 1):
        for dx, dy in ((28, 40), (33, 50), (27, 59)):
            p.oval(50 + s * dx, dy, 9, fill="#F94144")
    p.ball(50, 54, 28)
    p.eyes(50, 46, 10, 7.5, (0, 3))
    for s in (-1, 1):
        p.line([(50 + s * 5, 34), (50 + s * 17, 38)], 2.2)
    p.oval(50, 57, 6, fill=RED)
    p.arc(50, 75, 11, 6, 200, 340, 2.4)
    p.poly([(38, 28), (62, 28), (53, 4)], "#43AA8B")
    p.oval(53, 5, 4.5, fill=GOLD)
    p.oval(76, 32, 3, 5, "#4CC9F0", 1)
    p.save("oops")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for draw in (king, goat, cup, fire, cat, rooster, net, snail, oops):
        draw()
        print(draw.__name__)
