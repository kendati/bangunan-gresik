# Tekstur tokoh dunia: tulisan DCKPKP dan jahitan di rompi, seragam dongker, kain dan sepatu berdebu, rambut gelap, kulit sawo matang.
# Pakai: python3 tools/bake_seragam.py <font.ttf> <folder tekstur asli m108_*.webp> <folder hasil> [ukuran]
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
F, D, O = sys.argv[1], sys.argv[2] + '/', sys.argv[3] + '/'; size = int(sys.argv[4]) if len(sys.argv) > 4 else 1024
os.makedirs(O, exist_ok=True); rng = np.random.default_rng(108)
def save(im, name, s=size, q=86): im.resize((s, s), Image.LANCZOS).save(O + name + '.webp', quality=q, method=6) if im.width != s else im.save(O + name + '.webp', quality=q, method=6)
def cloud(H, cell, seed_scale=1.):  # bercak halus -1..1
    g = Image.fromarray((rng.random((cell, cell)) * 255).astype('uint8')).resize((H, H), Image.BICUBIC); a = np.asarray(g).astype(float) / 127.5 - 1; return (a * seed_scale)[..., None]
im = Image.open(D + 'm108_body_color.webp').convert('RGB'); H = im.width; S = H / 900; b = np.asarray(im).astype(float)
g = b.mean(2, keepdims=True)
blue = np.clip((b[..., 2] - b[..., 0] - 40) / 50, 0, 1)[..., None]; b = b * (1 - blue) + (b * .55 + g * .45) * np.array([.74, .75, .75]) * blue
yel = np.clip((b[..., 0] - b[..., 2] - 90) / 60, 0, 1)[..., None] * np.clip((b[..., 1] - 110) / 40, 0, 1)[..., None]
b = b * (1 - yel) + (b * .84 + g * .16) * np.array([.95, .93, 1.]) * yel
grain = rng.normal(0, 1, (H, H))[..., None]; b *= 1 + cloud(H, 9, .06) + cloud(H, 34, .045) + grain * .018
b += (np.array([176, 160, 134]) - b) * np.clip(cloud(H, 14) - .25, 0, 1) * .16 * np.clip(blue + yel * .6, 0, 1)  # debu tipis
im = Image.fromarray(b.clip(0, 255).astype('uint8'))
def text(im, s, cx, cy, w, rot, col, stretch):
    f = ImageFont.truetype(F, 200); q = f.getbbox(s); t = Image.new('L', (q[2] - q[0] + 8, q[3] - q[1] + 8), 0); ImageDraw.Draw(t).text((4 - q[0], 4 - q[1]), s, font=f, fill=255)
    t = t.resize((int(w), int(w * t.height / t.width * stretch)), Image.LANCZOS).rotate(rot, expand=True); x, y = int(cx - t.width / 2), int(cy - t.height / 2); base = np.asarray(im.crop((x, y, x + t.width, y + t.height))).astype(float)
    k = np.asarray(t).astype(float)[..., None] / 255 * .92 * (1 - .12 * rng.random((t.height, t.width))[..., None]); lum = base.mean(2, keepdims=True) / 165  # lipatan kain tetap tampak di atas sablon
    im.paste(Image.fromarray((base * (1 - k) + np.array(col) * np.clip(lum, .6, 1.2) * k).clip(0, 255).astype('uint8')), (x, y))
text(im, 'DCKPKP', 450 * S, 236 * S, 146 * S, 180, (18, 34, 78), 1.25); text(im, 'DCKPKP', 540 * S, 487 * S, 64 * S, 0, (18, 34, 78), 1.2)
# Jahitan putus-putus di tepi pita pantul dan di bawah kerah.
lay = Image.new('L', im.size, 0); d = ImageDraw.Draw(lay)
for x0, x1, ys in ((298, 602, (98, 121, 143, 165)), (258, 420, (538, 559, 581, 602)), (488, 640, (538, 559, 581, 602))):
    for y in ys:
        x = x0
        while x < x1: d.line((x * S, y * S, min(x1, x + 3.2) * S, y * S), fill=150, width=1); x += 5
a = np.asarray(im).astype(float); k = np.asarray(lay).astype(float)[..., None] / 255 * yel; im = Image.fromarray((a * (1 - k) + np.array([120, 92, 16]) * k).astype('uint8'))
r = im.crop((int(445 * S), int(790 * S), int(478 * S), int(812 * S))); im.paste(r.resize((3, 2)).resize(r.size), (int(445 * S), int(790 * S)))  # hapus merek radio
save(im, 'm108_body_color', q=88)
h = Image.open(D + 'm108_head_color.webp').convert('RGB'); a = np.asarray(h).astype(float); H = a.shape[0]
m = Image.new('L', (900, 900), 0); d = ImageDraw.Draw(m)
L = [(0, 0), (450, 0), (450, 92), (424, 104), (385, 120), (325, 140), (300, 175), (288, 235), (272, 262), (165, 262), (152, 340), (140, 400), (60, 410), (0, 400)]
for P in (L, [(900 - x, y) for x, y in L]): d.polygon(P, fill=255)
hair = np.asarray(m.filter(ImageFilter.GaussianBlur(9)).resize((H, H)))[..., None] / 255.
y, x = np.mgrid[0:H, 0:H] / H * 900; skin = ((y < 740) & ~((x < 320) & (y > 530)))[..., None] * (1 - hair)
lips = np.exp(-(((x - 451) / 42) ** 2 + ((y - 362) / 13) ** 2))[..., None]; cheek = (np.exp(-(((x - 330) / 38) ** 2 + ((y - 330) / 34) ** 2)) + np.exp(-(((x - 570) / 38) ** 2 + ((y - 330) / 34) ** 2)) + np.exp(-(((x - 450) / 24) ** 2 + ((y - 312) / 24) ** 2)))[..., None]
a = a * (1 - hair * np.array([.52, .5, .46])) * (1 - skin * (1 - np.array([1., .95, .88]))); a *= 1 + skin * (cloud(H, 26, .035) + cloud(H, 90, .025)); a += skin * (cheek * np.array([9, -3, -4]) + lips * np.array([6, -7, -4]))
save(Image.fromarray(a.clip(0, 255).astype('uint8')), 'm108_head_color', q=88)
if size < 1024:
    for n in ('m108_helmet_color', 'm108_body_normal', 'm108_head_normal', 'm108_helmet_normal'): save(Image.open(D + n + '.webp').convert('RGB'), n, size if 'helmet' not in n else size // 2, 84)
    for n in ('body', 'head', 'helmet'): save(Image.open(D + f'm108_{n}_roughness.webp').convert('RGB'), f'm108_{n}_roughness', size // 2, 80)
