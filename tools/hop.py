"""Rename the painted words for Froghop: the logo's "LEAP" becomes "HOP"
(so the title reads FROG / HOP) and the LEAP button becomes HOP.

Reads the background (default src/assets/background.webp) and writes
src/assets/background.webp. Run it after export.py.
Font: Lilita One (SIL Open Font License), art/source/LilitaOne-Regular.ttf.
"""
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC = sys.argv[1] if len(sys.argv) > 1 else 'src/assets/background.webp'
OUT = 'src/assets/background.webp'
FONT = 'art/source/LilitaOne-Regular.ttf'
S = 4  # draw at 4x, then shrink, for clean edges


def erase(arr, box, pick):
    """Inpaint the pixels that pick() selects inside box."""
    x0, y0, x1, y1 = box
    hsv = cv2.cvtColor(arr[y0:y1, x0:x1], cv2.COLOR_RGB2HSV)
    m = (pick(hsv) * 255).astype(np.uint8)
    m = cv2.dilate(m, np.ones((5, 5), np.uint8))
    mask = np.zeros(arr.shape[:2], np.uint8)
    mask[y0:y1, x0:x1] = m
    return cv2.inpaint(arr, mask, 9, cv2.INPAINT_TELEA)


def word_layer(word, cap, spacing, stops, outline=None, extrude=None, shadow=None):
    """Draw word with a vertical gradient; returns an RGBA layer at 1x and the
    pixel offset of the top of the capitals inside it."""
    font = ImageFont.truetype(FONT, 100)
    t, b = font.getbbox('H')[1], font.getbbox('H')[3]
    font = ImageFont.truetype(FONT, round(100 * cap * S / (b - t)))
    widths = [font.getbbox(ch)[2] - font.getbbox(ch)[0] for ch in word]
    total = sum(widths) + spacing * S * (len(word) - 1)
    pad = 24 * S
    W, H = total + 2 * pad, cap * S + 2 * pad
    top = pad - font.getbbox('H')[1]

    def mask(grow=0, dy=0):
        im = Image.new('L', (W, H), 0)
        d = ImageDraw.Draw(im)
        x = pad
        for ch, w in zip(word, widths):
            d.text((x - font.getbbox(ch)[0], top + dy), ch, font=font, fill=255,
                   stroke_width=grow, stroke_fill=255)
            x += w + spacing * S
        return im

    k = np.clip((np.arange(H) - pad) / (cap * S), 0, 1)
    pos = np.array([p for p, _ in stops])
    cols = np.array([c for _, c in stops], float)
    grad = np.stack([np.interp(k, pos, cols[:, i]) for i in range(3)], -1)
    grad = np.repeat(grad[:, None, :], W, axis=1).astype(np.uint8)

    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    if shadow:
        col, grow, dy, blur = shadow
        layer.paste(col, (0, 0), mask(grow * S, dy * S).filter(ImageFilter.GaussianBlur(blur * S)))
    if extrude:
        col, grow, dy = extrude
        layer.paste(col, (0, 0), mask(grow * S, dy * S))
    if outline:
        col, grow = outline
        layer.paste(col, (0, 0), mask(grow * S))
    fill = mask()
    layer.paste(Image.fromarray(grad), (0, 0), fill)
    # Soft highlight along the top edge of each letter.
    inner = np.array(fill, np.int16) - np.array(mask(dy=3 * S), np.int16)
    hl = Image.fromarray(np.clip(inner, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(S))
    layer.paste((255, 255, 235), (0, 0), hl.point(lambda v: int(v * 0.6)))
    return layer.resize((W // S, H // S), Image.LANCZOS), pad // S


def place(base, layer, off, cx, top):
    base.alpha_composite(layer, (cx - layer.width // 2, top - off))


arr = np.array(Image.open(SRC).convert('RGB'))

# Logo: remove LEAP (warm letters and their dark outline) from the mossy backing.
arr = erase(arr, (222, 64, 414, 123), lambda h: ((h[..., 0] < 32) & (h[..., 1] > 70)) | (h[..., 2] < 90))
# Button: remove the white LEAP letters and their dark green shadow.
arr = erase(arr, (1222, 846, 1394, 904), lambda h: (h[..., 1] < 120) | (h[..., 2] < 150))

base = Image.fromarray(arr).convert('RGBA')

logo, off = word_layer(
    'HOP', cap=54, spacing=6,
    stops=[(0, (255, 246, 120)), (0.5, (255, 205, 30)), (1, (245, 135, 12))],
    outline=((150, 52, 10), 5), extrude=((122, 40, 8), 5, 4), shadow=((40, 20, 5, 150), 7, 7, 4))
place(base, logo, off, 318, 66)

button, off = word_layer(
    'HOP', cap=44, spacing=4,
    stops=[(0, (255, 255, 255)), (0.6, (246, 255, 236)), (1, (205, 240, 185))],
    extrude=((20, 90, 10), 0, 3), shadow=((10, 60, 5, 160), 2, 3, 2))
place(base, button, off, 1303, 853)

base.convert('RGB').save(OUT, quality=90, method=6)
