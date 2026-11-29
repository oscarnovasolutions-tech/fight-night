#!/usr/bin/env python3
"""Turn a Gemini 4x4 sprite sheet (magenta background) into a game sheet:
768x768, 4x4 cells of 192px, transparent background, feet on y=181.

usage: python3 tools/goons.py raw.png assets/goon-name.png [--height 165]
Frames: 0-3 idle, 4-7 walk, 8-9 punch, 10-11 kick, 12 jump, 13 hurt, 14 down, 15 special.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

CELL, BASE = 192, 181
INSET = 5


def key_out(a):
    """Alpha mask: remove magenta-ish pixels connected to the cell border."""
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    mag = (r - g > 70) & (b - g > 70) & (abs(r - b) < 90)
    lab, _ = ndimage.label(mag)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # also small enclosed magenta pockets (between arm and body)
    pockets = mag & ~bg
    lab2, n = ndimage.label(pockets)
    if n:
        sizes = ndimage.sum(pockets, lab2, range(1, n + 1))
        for i, s in enumerate(sizes, 1):
            if s > 30:
                bg |= lab2 == i
    bg = ndimage.binary_dilation(bg, iterations=1) & ((r - g > 40) & (b - g > 40) | bg)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    # despill: pull magenta tint off the outline
    out = a.copy()
    edgepx = ndimage.binary_dilation(bg, iterations=2) & ~bg
    m = np.minimum(r, b)
    spill = edgepx & (m > g + 30)
    out[..., 0] = np.where(spill, np.minimum(r, g + 30), r)
    out[..., 2] = np.where(spill, np.minimum(b, g + 30), b)
    out[..., 3] = alpha
    return out


def process(src, dst, height=165, cols=4, rows=4):
    im = Image.open(src).convert('RGBA')
    W, H = im.size
    cw, ch = W / cols, H / rows
    cells = []
    for i in range(cols * rows):
        x0, y0 = int(i % cols * cw) + INSET, int(i // cols * ch) + INSET
        c = np.array(im.crop((x0, y0, int(x0 + cw) - 2 * INSET, int(y0 + ch) - 2 * INSET)))
        c = key_out(c)
        # drop specks
        lab, n = ndimage.label(c[..., 3] > 0)
        if n:
            sizes = ndimage.sum(c[..., 3] > 0, lab, range(1, n + 1))
            keep = np.isin(lab, [j + 1 for j, s in enumerate(sizes) if s > 40])
            c[..., 3] = np.where(keep, c[..., 3], 0)
        cells.append(Image.fromarray(c))
    idle = [cells[i].getbbox() for i in range(4)]
    h = np.median([b[3] - b[1] for b in idle])
    base = np.median([b[3] for b in idle])
    s = height / h
    out = Image.new('RGBA', (CELL * 4, CELL * 4))
    for i, c in enumerate(cells):
        bb = c.getbbox()
        if not bb:
            continue
        fs = s
        if (bb[2] - bb[0]) * fs > CELL - 4:      # too wide (big special effects): shrink this frame
            fs = (CELL - 4) / (bb[2] - bb[0])
        sc = c.resize((round(c.width * fs), round(c.height * fs)), Image.NEAREST)
        a = np.array(sc)[..., 3] > 0
        ys, xs = np.nonzero(a)
        top = ys.min(); band = ys < top + (ys.max() - top) * 0.25
        head = xs[band].mean()                    # anchor on the head so attacks don't drift
        anchor = CELL / 2 if i == 14 else 90
        dx = anchor - head if i != 14 else CELL / 2 - (xs.min() + xs.max()) / 2
        dx = min(max(dx, -xs.min() + 2), CELL - 2 - xs.max())
        if i == 12:   # jump: keep its lift
            dy = BASE - base * fs
        else:
            dy = BASE - bb[3] * fs
        tile = Image.new('RGBA', (CELL, CELL))
        tile.paste(sc, (round(dx), round(dy)), sc)
        out.paste(tile, (i % 4 * CELL, i // 4 * CELL))
    out.save(dst)
    print('wrote', dst, 'scale', round(s, 3))


if __name__ == '__main__':
    h = 165
    if '--inset' in sys.argv:
        INSET = int(sys.argv[sys.argv.index('--inset') + 1])
    if '--height' in sys.argv:
        h = int(sys.argv[sys.argv.index('--height') + 1])
    process(sys.argv[1], sys.argv[2], h)
