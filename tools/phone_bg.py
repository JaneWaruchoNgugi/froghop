"""Phone background: Charles's portrait mockup with everything the game draws
itself taken out (frog, lily pads with plaques, the crown, and every number
on the panels), so the game can draw them live.

Run from the repository root: python tools/phone_bg.py
Reads art/source/phone-mockup.webp and src/assets/background.webp (for a rock
island used to fill the spot behind the frog); writes src/assets/phone-bg.webp.
"""
import cv2
import numpy as np

rng = np.random.default_rng(5)
orig = cv2.imread('art/source/phone-mockup.webp').astype(np.float32)
H, W = orig.shape[:2]

# ---------------- river: frog, pads, plaques and crown ----------------
mask = np.zeros((H, W), np.uint8)
ell = lambda c, a: cv2.ellipse(mask, c, a, 0, 0, 360, 255, -1)
ell((215, 745), (84, 64)); ell((180, 850), (104, 92)); ell((165, 918), (116, 34)); ell((160, 950), (156, 50))  # frog + pad
ell((462, 957), (126, 50)); cv2.rectangle(mask, (392, 930), (540, 1002), 255, -1)  # 1.05x pad
cv2.rectangle(mask, (410, 998), (530, 1040), 255, -1)  # its reflection
ell((690, 908), (118, 44)); cv2.rectangle(mask, (622, 880), (768, 948), 255, -1)  # 1.25x pad
cv2.rectangle(mask, (635, 945), (765, 985), 255, -1)
ell((818, 862), (126, 38)); ell((848, 795), (72, 58))  # crown pad and crown


def hf(a, k=31):
    return a - cv2.GaussianBlur(a, (k, k), 0)


# Water: quilt a clean patch of ripples, on top of the river's own colour
# spread in from the surrounding water.
P = orig[1000:1060, 180:300]
ph, pw = P.shape[:2]
acc = np.zeros((H, W, 3), np.float32)
ws = np.zeros((H, W, 1), np.float32)
win = np.outer(np.hanning(ph), np.hanning(pw))[..., None].astype(np.float32) + 1e-3
for y in range(-ph, H, ph // 2):
    for x in range(-pw, W, pw // 2):
        t = P if rng.random() < 0.5 else P[:, ::-1]
        y0, x0, y1, x1 = max(y, 0), max(x, 0), min(y + ph, H), min(x + pw, W)
        if y1 <= y0 or x1 <= x0:
            continue
        w_ = win[y0 - y:y1 - y, x0 - x:x1 - x]
        acc[y0:y1, x0:x1] += t[y0 - y:y1 - y, x0 - x:x1 - x] * w_
        ws[y0:y1, x0:x1] += w_
tex = acc / ws
hsv = cv2.cvtColor(orig.astype(np.uint8), cv2.COLOR_BGR2HSV)
waterish = (hsv[..., 0] > 85) & (hsv[..., 0] < 115) & (hsv[..., 1] > 60) & (hsv[..., 2] > 150) & (mask == 0)
waterish = cv2.erode(waterish.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
wf = waterish.astype(np.float32)[..., None]
lf = None
for sg in (100, 40, 20):
    num = cv2.GaussianBlur(orig * wf, (0, 0), sg)
    den = cv2.GaussianBlur(wf, (0, 0), sg)[..., None]
    cur = num / np.maximum(den, 1e-6)
    lf = cur if lf is None else np.where(den > 0.05, cur, lf)
water = lf + hf(tex) * 1.1
m = cv2.GaussianBlur(mask, (0, 0), 4)[..., None] / 255.0
out = orig * (1 - m) + water * m


def shifted(dx, dy):
    return cv2.warpAffine(orig, np.float32([[1, 0, dx], [0, 1, dy]]), (W, H), borderMode=cv2.BORDER_REFLECT)


def paste(dst, region, src, feather):
    pm = cv2.GaussianBlur(region, (0, 0), feather)[..., None] / 255.0
    return dst * (1 - pm) + src * pm


# Behind the frog (above the waterline): rough fill, then the rocks from its
# left carried across, then a rock island from the wide art on top.
land = np.zeros((H, W), np.uint8)
land[:848] = mask[:848]
out = cv2.inpaint(np.clip(out, 0, 255).astype(np.uint8), land, 9, cv2.INPAINT_TELEA).astype(np.float32)
r = np.zeros((H, W), np.uint8)
cv2.rectangle(r, (128, 672), (262, 846), 255, -1)
out = paste(out, r, shifted(130, 0), 6)
isl = cv2.imread('src/assets/background.webp').astype(np.float32)[372:505, 555:810]
isl = cv2.resize(isl, None, fx=1.25, fy=1.25, interpolation=cv2.INTER_AREA)
ih, iw = isl.shape[:2]
im_ = np.zeros((ih, iw), np.uint8)
cv2.ellipse(im_, (iw // 2, ih // 2 + 8), (iw // 2 - 4, ih // 2), 0, 0, 360, 255, -1)
ihsv = cv2.cvtColor(np.clip(isl, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV)
keep = (im_ > 0) & ~((ihsv[..., 0] > 85) & (ihsv[..., 0] < 115) & (ihsv[..., 1] > 80))
am = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 2)[..., None]
X0, Y1 = 45, 852
out[Y1 - ih:Y1, X0:X0 + iw] = out[Y1 - ih:Y1, X0:X0 + iw] * (1 - am) + isl * am

# The crown: continue the temple stairs down over it.
cm = np.zeros((H, W), np.uint8)
cv2.ellipse(cm, (848, 795), (74, 60), 0, 0, 360, 255, -1)
cm[838:] = 0
out = paste(out, cm, shifted(0, 100), 8)
o8 = np.clip(out, 0, 255).astype(np.uint8)


# ---------------- panels: remove the numbers the game draws itself ----------------
def blend(img, f, box):
    x0, y0, x1, y1 = box
    m = np.zeros(img.shape[:2], np.float32)
    m[y0:y1, x0:x1] = 1
    m = cv2.GaussianBlur(m, (0, 0), 1.2)[..., None]
    return (img * (1 - m) + f * m).astype(np.uint8)


def hfill(img, box, lb, rb):
    """Fill box row by row, blending from a clean band on its left to one on its right."""
    x0, y0, x1, y1 = box
    f = img.astype(np.float32)
    t = np.linspace(0, 1, x1 - x0)[:, None]
    for y in range(y0, y1):
        L = f[y, lb[0]:lb[1]].mean(0)
        R = f[y, rb[0]:rb[1]].mean(0)
        f[y, x0:x1] = L * (1 - t) + R * t
    return blend(img, cv2.GaussianBlur(f, (0, 0), 1.5), box)


def vfill(img, box):
    """Fill box column by column, from the rows just above to the rows just below."""
    x0, y0, x1, y1 = box
    f = img.astype(np.float32)
    T = cv2.GaussianBlur(f[y0 - 3:y0], (0, 0), 2).mean(0)
    B = cv2.GaussianBlur(f[y1:y1 + 3], (0, 0), 2).mean(0)
    t = np.linspace(0, 1, y1 - y0)[:, None, None]
    f[y0:y1, x0:x1] = T[None, x0:x1] * (1 - t) + B[None, x0:x1] * t
    return blend(img, f, box)


o8 = hfill(o8, (570, 66, 852, 114), (560, 568), (853, 860))      # balance
o8 = hfill(o8, (388, 301, 556, 355), (330, 380), (565, 615))     # 0 / 15
o8 = vfill(o8, (250, 350, 698, 382))                             # progress dots
o8 = hfill(o8, (150, 462, 375, 534), (70, 140), (385, 440))      # current multiplier
o8 = hfill(o8, (598, 462, 808, 534), (530, 590), (815, 875))     # next leap pays
o8 = hfill(o8, (362, 1183, 596, 1238), (300, 355), (605, 650))   # your bet
for a, b in [(150, 198), (336, 410), (530, 614)]:               # chip numbers
    o8 = hfill(o8, (a, 1265, b, 1318), (a - 22, a - 8), (b + 8, b + 22))
# The selected 100 chip becomes a plain green chip like its neighbour.
cp = o8[1244:1336, 476:667].astype(np.float32)
fm = np.zeros(cp.shape[:2], np.float32)
fm[6:-6, 6:-6] = 1
fm = cv2.GaussianBlur(fm, (0, 0), 3)[..., None]
o8[1244:1336, 679:870] = (o8[1244:1336, 679:870] * (1 - fm) + cp * fm).astype(np.uint8)
# Cash out: keep the coins, drop the words.
o8 = hfill(o8, (192, 1390, 458, 1450), (180, 190), (462, 472))
o8 = hfill(o8, (224, 1450, 458, 1512), (212, 222), (462, 472))

cv2.imwrite('src/assets/phone-bg.webp', o8, [cv2.IMWRITE_WEBP_QUALITY, 90])
