"""Draws photos of paper book pages the way a phone takes them: bent, tilted, unevenly lit, a little blurred and noisy.
Run: python3 tests/make-photos.py     Needs Pillow and numpy. The text is from The Art of War, translated by Lionel Giles in 1910, and is in the public domain."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'photos')
F = '/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'
W, H, M = 1500, 2200, 190
PAGES = [
    (None, 'I. LAYING PLANS', [
        'Sun Tzu said: The art of war is of vital importance to the State.',
        'It is a matter of life and death, a road either to safety or to ruin. Hence it is a subject of inquiry which can on no account be neglected.',
        'The art of war, then, is governed by five constant factors, to be taken into account in one’s deliberations, when seeking to determine the conditions obtaining in the field.',
        'These are: The Moral Law; Heaven; Earth; The Commander; Method and discipline.',
        'The Moral Law causes the people to be in complete accord with their ruler, so that they will follow him regardless of their lives, undismayed by any danger.',
        'Heaven signifies night and day, cold and heat, times and seasons. Earth comprises distances, great and small; danger and security; open ground and narrow passes; the chances of life and death.']),
    ('2     THE ART OF WAR', None, [
        'The Commander stands for the virtues of wisdom, sincerity, benevolence, courage and strictness.',
        'By method and discipline are to be understood the marshaling of the army in its proper subdivisions, the graduations of rank among the officers, the maintenance of roads by which supplies may reach the army, and the control of military expenditure.',
        'These five heads should be familiar to every general: he who knows them will be victorious; he who knows them not will fail.',
        'All warfare is based on deception. Hence, when able to attack, we must seem unable; when using our forces, we must seem inactive; when we are near, we must make the enemy believe we are far away; when far away, we must make him believe we are near.',
        'Hold out baits to entice the enemy. Feign disorder, and crush him.']),
    ('LAYING PLANS     3', None, [
        'If he is secure at all points, be prepared for him. If he is in superior strength, evade him.',
        'If your opponent is of choleric temper, seek to irritate him. Pretend to be weak, that he may grow arrogant.',
        'If he is taking his ease, give him no rest. If his forces are united, separate them.',
        'Attack him where he is unprepared, appear where you are not expected.',
        'Now the general who wins a battle makes many calculations in his temple ere the battle is fought. The general who loses a battle makes but few calculations beforehand. Thus do many calculations lead to victory, and few calculations to defeat: how much more no calculation at all! It is by attention to this point that I can foresee who is likely to win or lose.'])]

def page(head, title, paras):
    im = Image.new('L', (W, H), 244); d = ImageDraw.Draw(im); y = 170; f = ImageFont.truetype(F % 'Regular', 46)
    if head: d.text((M, y - 50), head, font=ImageFont.truetype(F % 'Regular', 36), fill=40); y += 90
    if title: d.text((M, y), title, font=ImageFont.truetype(F % 'Bold', 72), fill=25); y += 170
    for i, p in enumerate(paras):
        line, x = '', M + (60 if i or head else 0)
        words = p.split(); lines = []
        for w in words:
            if d.textlength(line + ' ' + w, font=f) > W - M - x and line: lines.append((x, line)); x = M; line = w
            else: line = (line + ' ' + w).strip()
        lines.append((x, line))
        for k, (x, t) in enumerate(lines):
            if k < len(lines) - 1 and ' ' in t:  # justified
                ws = t.split(); gap = (W - M - x - sum(d.textlength(w, font=f) for w in ws)) / (len(ws) - 1)
                for w in ws: d.text((x, y), w, font=f, fill=30); x += d.textlength(w, font=f) + gap
            else: d.text((x, y), t, font=f, fill=30)
            y += 66
    return im

def photo(name, sheets, size, tilt, bend, blur, seed, shade=.45, turn=0):
    rng = np.random.default_rng(seed); w = W * len(sheets); src = Image.new('L', (w, H), 244)
    for i, s in enumerate(sheets): src.paste(s, (i * W, 0))
    a = np.asarray(src, float); X, Y = size; yy, xx = np.mgrid[0:Y, 0:X].astype(float)
    t = np.deg2rad(tilt); u, v = xx / X - .5, yy / Y - .5
    asp = X / Y; us, vs = u * np.cos(t) + v / asp * np.sin(t), v * np.cos(t) - u * asp * np.sin(t)
    us = us * (1.12 + .10 * vs); vs = vs * 1.08                                # a table around the page, seen a little from below
    n = len(sheets); part = np.mod((us + .5) * n, 1)
    vs = vs + bend * np.sin(np.pi * part) ** 1 * (1 if n == 1 else 1)          # paper bends up to the spine
    px, py = (us + .5) * w, (vs + .5) * H; inside = (px >= 0) & (px < w - 1) & (py >= 0) & (py < H - 1)
    x0, y0 = np.clip(px, 0, w - 2).astype(int), np.clip(py, 0, H - 2).astype(int); fx, fy = np.clip(px - x0, 0, 1), np.clip(py - y0, 0, 1)
    g = (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy
    light = 1 - shade * np.clip(u * .8 + v * .6 + .25, 0, 1)
    if n > 1: light *= 1 - .35 * np.exp(-((us * w / 90) ** 2))                  # the spine's shadow
    g = np.where(inside, g * light, 70 + 12 * np.sin(yy / 23)) + rng.normal(0, 5, g.shape)
    rgb = np.stack([g, g * .95, g * .84], -1).clip(0, 255).astype('uint8')
    im = Image.fromarray(rgb).filter(ImageFilter.GaussianBlur(blur))
    if turn: im = im.rotate(turn, expand=True)
    im.save(os.path.join(OUT, name), quality=80)

os.makedirs(OUT, exist_ok=True); P = [page(*p) for p in PAGES]
photo('IMG_9.jpg', [P[0]], (1500, 2000), 2.2, .012, 1.1, 1)
photo('IMG_10.jpg', [P[1], P[2]], (2600, 1900), -1.5, .015, .8, 2)
photo('sideways.jpg', [P[1]], (1500, 2000), 1.0, .01, 1.0, 3, turn=90)
photo('blurred.jpg', [P[2]], (1200, 1600), 4, .02, 6.5, 4)
