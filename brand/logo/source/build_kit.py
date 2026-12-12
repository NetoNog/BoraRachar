"""Build the Bora Rachar logo kit — throw-up lettering — as SVG masters.

Usage: python build_kit.py <out_dir> <LilitaOne-Regular.ttf>

Wordmark: throw-up lettering — white fill, heavy ink outline, 3D block — with "Rachar" in
brand orange dripping paint. Two cuts of the name: stacked ("Bora" over "Rachar", the primary
logo and the app icon) and one line (for slim spots such as the feed header).
"""
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

OUT = Path(sys.argv[1])
FONT = TTFont(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

INK = "#1a0b16"
NAVY = "#0b1120"
ORANGE = "#f97316"
T = "Bora Rachar"
SLUG = "bora-rachar"

COLOR = dict(ink=INK, light="#ffffff", accent=ORANGE, sticker=None)
# One-colour artwork is cut from the colour drawing with a mask: ink stays, every fill becomes a hole.
MASK = dict(ink="#fff", light="#000", accent="#000", sticker=None)

gs = FONT.getGlyphSet()
cmap = FONT.getBestCmap()
CAP_UNITS = FONT["OS/2"].sCapHeight
SKEW, CAP = 0.14, 120                              # ~8 degree forward lean, cap height 120
OW, EX, EY = CAP * 0.15, CAP * 0.09, CAP * 0.08   # outline width, 3D block offset
STICK = CAP * 0.22                                 # white sticker edge on dark backgrounds
PHASES = ("sticker", "block", "outline", "fill")   # paint order, shared by every row of a stack


def svg(body, w, h):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}">'
            f'<title>{T}</title>{body}\n</svg>\n')


def write(name, text):
    (OUT / name).write_text(text, encoding="utf-8")
    print("wrote", name)


def drip(x, length, width=22):
    """A paint drip hanging from the baseline at x."""
    r = width / 2
    return (f"M {x:.1f} -4 L {x:.1f} {length - r:.1f} C {x:.1f} {length + 1:.1f} {x + width:.1f} {length + 1:.1f} "
            f"{x + width:.1f} {length - r:.1f} L {x + width:.1f} -4 Z")


class Art:
    """Shared placement for a single line of lettering or a stack of lines."""

    def raw(self, p, dark):
        layers = self.layers(p, dark)
        return "".join(layers[k] for k in PHASES)

    def box_for(self, dark):
        e = STICK / 2 if dark else 0
        x0, y0, x1, y1 = self.box
        return (x0 - e, y0 - e, x1 + e, y1 + e)

    def place(self, p, dark, height, x=0.0, y=0.0):
        """Scale so the (sticker-less) lettering box is `height` tall; returns (svg, width, height)."""
        x0, y0, x1, y1 = self.box_for(dark)
        k = height / (self.box[3] - self.box[1])
        g = (f'<g transform="translate({x:.2f} {y:.2f}) scale({k:.4f}) translate({-x0:.2f} {-y0:.2f})">'
             f'{self.raw(p, dark)}</g>')
        return g, (x1 - x0) * k, (y1 - y0) * k


class Lettering(Art):
    """Glyph outlines for a line at cap 120, baseline-left at the origin, plus drips."""

    def __init__(self, text, accent_from, drips):
        s = CAP / CAP_UNITS
        x, self.paths, self.pos, y1 = 0.0, [], [], 0.0
        for ch in text:
            g = cmap[ord(ch)]
            bp = BoundsPen(gs)
            gs[g].draw(bp)
            if bp.bounds is None:  # a space: no outline, just the advance
                self.paths.append("")
                self.pos.append((x * s, x * s))
                x += gs[g].width
                continue
            pen = SVGPathPen(gs)
            gs[g].draw(TransformPen(pen, (s, 0, SKEW * s, -s, x * s, 0)))
            y1 = max(y1, -bp.bounds[1] * s)
            self.paths.append(pen.getCommands())
            self.pos.append((x * s + bp.bounds[0] * s, x * s + bp.bounds[2] * s))
            x += gs[g].width - 8
        self.adv = x * s
        self.light = " ".join(p for p in self.paths[:accent_from] if p)
        self.accent = " ".join(p for p in self.paths[accent_from:] if p)
        self.drips = " ".join(drip(*d) for d in drips(self.pos))
        deepest = max((d[1] for d in drips(self.pos)), default=0)
        top = -CAP * 1.02  # ascenders of B/R/h sit at about cap height
        self.box = (-OW, top - OW, self.adv + EX + OW, max(y1, deepest) + EY + OW)

    def shapes(self):
        return f"{' '.join(p for p in self.paths if p)} {self.drips}"

    def layers(self, p, dark):
        shapes = self.shapes()
        out = dict.fromkeys(PHASES, "")
        if dark:  # white sticker edge around letters and block
            for dx, dy in ((0, 0), (EX, EY)):
                out["sticker"] += (f'<path transform="translate({dx:.1f} {dy:.1f})" d="{shapes}" fill="#fff" '
                                   f'stroke="#fff" stroke-width="{OW + STICK:.1f}" stroke-linejoin="round"/>')
        ink = p["ink"]
        out["block"] = (f'<path transform="translate({EX:.1f} {EY:.1f})" d="{shapes}" fill="{ink}" stroke="{ink}" '
                        f'stroke-width="{OW:.1f}" stroke-linejoin="round"/>')
        out["outline"] = f'<path d="{shapes}" fill="{ink}" stroke="{ink}" stroke-width="{OW:.1f}" stroke-linejoin="round"/>'
        if self.light:
            out["fill"] += f'<path d="{self.light}" fill="{p["light"]}"/>'
        if self.accent:
            out["fill"] += f'<path d="{self.accent}" fill="{p["accent"]}"/>'
        if self.drips:
            out["fill"] += f'<path d="{self.drips}" fill="{p["accent"]}"/>'
        return out

    def silhouette(self):
        """Bare letters and drips in white (alpha only), for the notification badge."""
        letters = " ".join(p for p in self.paths if p)
        return f'<path d="{letters}" fill="#fff"/>' + (f'<path d="{self.drips}" fill="#fff"/>' if self.drips else "")


class Stack(Art):
    """Lines of lettering stacked and centred; every phase is painted for all lines before the next,
    so a lower line's 3D block never covers the letters above it."""

    def __init__(self, rows, gap):
        width = max(r.box[2] - r.box[0] for r in rows)
        self.rows, y = [], 0.0
        for r in rows:
            x0, y0, x1, y1 = r.box
            self.rows.append((r, (width - (x1 - x0)) / 2 - x0, y - y0))
            y += (y1 - y0) + gap
        self.box = (0.0, 0.0, width, y - gap)

    def _each(self, draw):
        return "".join(f'<g transform="translate({dx:.2f} {dy:.2f})">{draw(r)}</g>' for r, dx, dy in self.rows)

    def layers(self, p, dark):
        per_row = [(r.layers(p, dark), dx, dy) for r, dx, dy in self.rows]
        return {k: "".join(f'<g transform="translate({dx:.2f} {dy:.2f})">{L[k]}</g>' for L, dx, dy in per_row if L[k])
                for k in PHASES}

    def silhouette(self):
        return self._each(lambda r: r.silhouette())


# Drips hang from solid baseline strokes of "Rachar": the stem of the "R" and the right leg of
# the "h". Never under a counter (the drip's outline shows through) and never under "c" or "a",
# where a drip reads as a cedilla or an ogonek.
def rachar_drips(offset):
    return lambda pos: [(pos[offset][0] + 6, 46), (pos[offset + 3][1] - 30, 30)]


BORA = Lettering("Bora", 4, lambda pos: [])
RACHAR = Lettering("Rachar", 0, rachar_drips(0))
STACKED = Stack([BORA, RACHAR], gap=-OW * 1.2)                       # the primary logo
LINE = Lettering("Bora Rachar", 5, rachar_drips(5))                 # one-line cut


def mono_art(letters, height, ink, dark=False):
    g, w, h = letters.place(MASK, dark, height)
    return (f'<mask id="mk">{g}</mask><rect width="{w:.0f}" height="{h:.0f}" fill="{ink}" mask="url(#mk)"/>', w, h)


# ---------------------------------------------------------------- wordmarks
for art, name, height in ((STACKED, "wordmark", 240), (LINE, "wordmark-line", 160)):
    for dark in (False, True):
        g, w, h = art.place(COLOR, dark, height)
        write(f"{SLUG}-{name}{'-dark' if dark else ''}.svg", svg(g, w, h))
    for tone, hexv in (("mono", INK), ("mono-black", "#000000"), ("mono-white", "#ffffff")):
        body, w, h = mono_art(art, height, hexv)
        write(f"{SLUG}-{name}-{tone}.svg", svg(body, w, h))


# ---------------------------------------------------------------- icons: the stacked name on a navy tile
def tile(rounded, width):
    rx = ' rx="58"' if rounded else ""
    x0, y0, x1, y1 = STACKED.box_for(True)
    height = width * (STACKED.box[3] - STACKED.box[1]) / (x1 - x0)  # place() sizes by the sticker-less box
    g, w, h = STACKED.place(COLOR, True, height)
    return (f'<rect width="256" height="256"{rx} fill="{NAVY}"/>'
            f'<g transform="translate({(256 - w) / 2:.1f} {(256 - h) / 2:.1f})">{g}</g>')


write(f"{SLUG}-app-icon.svg", svg(tile(False, 220), 256, 256))
write(f"{SLUG}-app-icon-maskable.svg", svg(tile(False, 176), 256, 256))

# Favicon: a small-size cut. Eleven letters turn to mud at 16-32 px, so the tab icon is the
# "BR" monogram — "B" white, "R" orange with a drip — without the outline and 3D block.
MONOGRAM = Lettering("BR", 1, lambda pos: [(pos[1][0] + 6, 40)])


def flat_box(L):
    x0, y0, x1, y1 = L.box
    return x0 + OW, y0 + OW, x1 - EX - OW, y1 - EY - OW


def flat(L):
    out = f'<path d="{L.light}" fill="#fff"/>' if L.light else ""
    return out + f'<path d="{L.accent}" fill="{ORANGE}"/><path d="{L.drips}" fill="{ORANGE}"/>'


def favicon(pad=34):
    x0, y0, x1, y1 = flat_box(MONOGRAM)
    k = min((256 - 2 * pad) / (x1 - x0), (256 - 2 * pad) / (y1 - y0))
    x, y = (256 - (x1 - x0) * k) / 2, (256 - (y1 - y0) * k) / 2
    return (f'<rect width="256" height="256" rx="58" fill="{NAVY}"/>'
            f'<g transform="translate({x:.2f} {y:.2f}) scale({k:.4f}) translate({-x0:.2f} {-y0:.2f})">{flat(MONOGRAM)}</g>')


write(f"{SLUG}-favicon.svg", svg(favicon(), 256, 256))

# Notification badge: the bare white letters with their drips (alpha only), counters kept open.
x0, y0, x1, y1 = STACKED.box
k = min(232 / (x1 - x0), 232 / (y1 - y0))
bw, bh = (x1 - x0) * k, (y1 - y0) * k
write(f"{SLUG}-badge.svg", svg(
    f'<g transform="translate({(256 - bw) / 2:.1f} {(256 - bh) / 2:.1f}) scale({k:.4f}) translate({-x0:.2f} {-y0:.2f})">'
    f'{STACKED.silhouette()}</g>', 256, 256))
