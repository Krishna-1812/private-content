# Usage: python3 -I norm.py <refs.tsv> <rawdir> <outdir>
# refs.tsv: id<TAB>url  -> downloads (if missing), crops the card out, writes outdir/<id>.jpg (640x404)
import sys, os, subprocess
from PIL import Image, ImageChops
refs, raw, out = sys.argv[1:4]
os.makedirs(raw, exist_ok=True); os.makedirs(out, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
W, H = 640, 404
def bbox(im):
    im = im.convert('RGBA')
    a = im.split()[3]
    if a.getextrema()[0] < 250:  # has transparency
        b = a.point(lambda v: 255 if v > 40 else 0).getbbox()
        if b: return b
    rgb = im.convert('RGB')
    corner = rgb.getpixel((0, 0))
    bg = Image.new('RGB', rgb.size, corner)
    diff = ImageChops.difference(rgb, bg).convert('L').point(lambda v: 255 if v > 24 else 0)
    return diff.getbbox() or (0, 0, *rgb.size)
def autocard(im):
    # The largest blob that differs from the background colour, for cards on a promo graphic.
    import numpy as np
    from scipy import ndimage
    rgb = np.asarray(im.convert('RGB')).astype(int)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bgc = np.median(border, axis=0)
    mask = np.abs(rgb - bgc).sum(axis=2) > 60
    mask = ndimage.binary_closing(mask, iterations=3)
    mask = ndimage.binary_fill_holes(mask)
    lab, n = ndimage.label(mask)
    if not n: return im.convert('RGBA')
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    k = int(np.argmax(sizes)) + 1
    ys, xs = np.where(lab == k)
    return im.convert('RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

def deskew(im):
    # A card shown at an angle on a transparent or plain background: turn it
    # upright (the angle whose bounding box is smallest), then trim the edge.
    import numpy as np
    from scipy import ndimage
    rgba = im.convert('RGBA')
    a = np.asarray(rgba)
    if a[..., 3].min() < 250:
        mask = a[..., 3] > 40
    else:
        rgb = a[..., :3].astype(int)
        border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
        mask = np.abs(rgb - np.median(border, axis=0)).sum(axis=2) > 60
    mask = ndimage.binary_fill_holes(ndimage.binary_opening(mask, iterations=2))
    lab, n = ndimage.label(mask)
    if n:
        k = int(np.argmax(ndimage.sum(mask, lab, range(1, n + 1)))) + 1
        mask = lab == k
    m = Image.fromarray((mask * 255).astype('uint8'))
    def area(t):
        b = m.rotate(t, expand=True, resample=Image.NEAREST).getbbox()
        return (b[2] - b[0]) * (b[3] - b[1]) if b else 1e18
    best = min((x / 4 for x in range(-180, 181)), key=area)
    best = min((best + x / 20 for x in range(-5, 6)), key=area)
    alpha = Image.fromarray(np.where(mask, a[..., 3], 0).astype('uint8'))
    rgba.putalpha(alpha)
    rot = rgba.rotate(best, expand=True, resample=Image.BICUBIC)
    b = m.rotate(best, expand=True, resample=Image.NEAREST).getbbox()
    card = rot.crop(b)
    w, h = card.size
    dx, dy = int(w * 0.035), int(h * 0.05)
    return card.crop((dx, dy, w - dx, h - dy))

for line in open(refs):
    line = line.strip()
    if not line or line.startswith('#'): continue
    parts = line.split('\t'); cid, url = parts[:2]; hints = (parts[2] if len(parts) > 2 else '').split('+'); hint = hints[0]
    tail = url.split('?')[0].rsplit('/', 1)[-1]
    ext = tail.rsplit('.', 1)[-1].lower() if '.' in tail and tail.rsplit('.', 1)[-1].isalnum() else 'img'
    src = os.path.join(raw, f'{cid}.{ext}')
    if not os.path.exists(src):
        r = subprocess.run(['curl', '-sfL', '-m', '40', '-A', UA, '-o', src, url])
        if r.returncode: print('FAIL', cid, url); continue
    if os.path.getsize(src) < 3000: print('TINY', cid); continue
    try:
        im = Image.open(src); im.load()
    except Exception as e:
        print('BAD', cid, e); continue
    b = bbox(im)
    card = im.convert('RGBA').crop(b)
    if hint in ('L', 'R'):
        w0, h0 = card.size
        card = card.crop((0, 0, w0 // 2, h0) if hint == 'L' else (w0 // 2, 0, w0, h0))
        card = card.crop(bbox(card))
    elif hint == 'auto':
        card = autocard(im)
    elif hint == 'deskew':
        card = deskew(im)
    elif hint.startswith('box='):
        x0, y0, x1, y1 = map(int, hint[4:].split(','))
        card = im.convert('RGBA').crop((x0, y0, x1, y1)); card = card.crop(bbox(card))
    if 'rot180' in hints: card = card.rotate(180)
    if 'rotcw' in hints: card = card.rotate(-90, expand=True)
    w, h = card.size
    # Portrait (vertical) cards get turned to landscape.
    if h > w: card = card.rotate(90, expand=True); w, h = card.size
    flat = Image.new('RGB', card.size, (0, 0, 0))
    flat.paste(card, mask=card.split()[3])
    ratio = w / h
    flat = flat.resize((W, H), Image.LANCZOS)
    flat.save(os.path.join(out, f'{cid}.jpg'), quality=84, optimize=True, progressive=True)
    print('OK', cid, f'{im.size} crop={b} ratio={ratio:.3f}')
