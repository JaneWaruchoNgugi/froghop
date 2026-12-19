"""Recoloured versions of the jungle for the scenes reached at higher multipliers.

Each output covers a whole stage (the wide 1536x1024 one and the 941x1671
phone one), but only the foliage is opaque: the river, sky, rocks, flowers
and the painted panels stay transparent, so the moving water and the panels
show through from the layers below.

Run from the repository root, after export.py and phone_bg.py:
python tools/scenes.py
"""
import cv2
import numpy as np
from PIL import Image


def phone_mask():
    """White where the phone art may be recoloured; black on its panels."""
    m = np.full((1671, 941), 255, np.uint8)
    for x0, y0, x1, y1, r in [
        (80, 15, 375, 232, 40),     # logo
        (430, 10, 915, 142, 40),    # balance
        (440, 150, 905, 252, 50),   # round buttons
        (195, 250, 752, 406, 30),   # jump progress
        (35, 410, 482, 562, 30),    # current multiplier
        (488, 410, 908, 562, 30),   # next leap pays
    ]:
        cv2.rectangle(m, (x0 + r, y0), (x1 - r, y1), 0, -1)
        cv2.rectangle(m, (x0, y0 + r), (x1, y1 - r), 0, -1)
        for cx, cy in [(x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)]:
            cv2.circle(m, (cx, cy), r, 0, -1)
    m[1118:] = 0  # bet panel, buttons and tabs
    return cv2.GaussianBlur(m, (0, 0), 3)


def build(bg_path, scene_mask, prefix):
    bg = np.array(Image.open(bg_path).convert('RGB'))
    hsv = cv2.cvtColor(bg, cv2.COLOR_RGB2HSV)  # H 0-180, S, V 0-255
    h, s, v = [hsv[..., i].astype(np.int16) for i in range(3)]

    # Foliage: yellow-green through green, with some colour in it.
    green = ((h >= 24) & (h <= 88) & (s >= 55) & (v >= 25)).astype(np.uint8) * 255
    green = cv2.morphologyEx(green, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    alpha = cv2.GaussianBlur(green, (0, 0), 1.2)
    alpha = (alpha.astype(np.uint16) * scene_mask // 255).astype(np.uint8)

    # How green a pixel is, 0..1, used to place colours along the leaf.
    t = np.clip((h - 24) / 64.0, 0, 1)

    def remap(hue_lo, hue_hi, sat_mul, val_mul, val_add=0, sat_add=0):
        out = hsv.copy()
        out[..., 0] = np.clip(hue_lo + t * (hue_hi - hue_lo), 0, 179).astype(np.uint8)
        out[..., 1] = np.clip(s * sat_mul + sat_add, 0, 255).astype(np.uint8)
        out[..., 2] = np.clip(v * val_mul + val_add, 0, 255).astype(np.uint8)
        return cv2.cvtColor(out, cv2.COLOR_HSV2RGB)

    def save(name, rgb):
        Image.fromarray(np.dstack([rgb, alpha])).save(f'src/assets/{prefix}{name}.webp', quality=86, method=6)

    # Autumn: leaves run from gold to deep red-orange.
    save('scene-autumn', remap(22, 4, 1.05, 1.04, 6))
    # Frost: pale icy foliage with a cool blue shadow side.
    save('scene-frost', remap(100, 92, 0.32, 0.72, 95))
    # Twilight crystal: violet and magenta leaves that glow.
    save('scene-crystal', remap(150, 128, 1.0, 1.0, 12))


build('src/assets/background.webp', np.array(Image.open('src/assets/scene-mask.webp').getchannel('A')), '')
build('src/assets/phone-bg.webp', phone_mask(), 'phone-')
