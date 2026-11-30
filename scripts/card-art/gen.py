# gen.py <workdir>: from sources/*.tsv + meta.tsv and the cropped pictures in <workdir>/art,
# write public/card-art (full + thumb) and src/features/cards/catalog/data.ts.
import sys, os, json, shutil
from PIL import Image, ImageStat
W = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.normpath(os.path.join(HERE, '..', '..'))
banks, meta = {}, {}
for line in open(f'{HERE}/meta.tsv'):
    p = line.rstrip('\n').split('\t')
    if p[0] == 'BANK': banks[p[1]] = {'id': p[1], 'name': p[2], 'short': p[3], 'region': p[4]}
    else: meta[p[1]] = {'bank': p[2], 'name': p[3], 'kind': p[4], 'networks': [n for n in p[5].split(',') if n]}
BANK_ORDER = ['hdfc','icici','sbi','axis','kotak','idfc','au','yes','indusind','rbl','amex-in','bob','sc-in',
              'chase','amex-us','capital-one','citi','discover','bofa','wells-fargo','barclays']
cards = []
for f in ['hdfc','icici','sbi','axis','kotak','idfc','au','indusind','rbl','misc-in','sc','us','uk']:
    for line in open(f'{HERE}/sources/{f}.tsv'):
        p = line.rstrip('\n').split('\t')
        if not p[0] or p[0].startswith('#'): continue
        cid = p[0]
        m = dict(meta.get(cid, {}))
        if len(p) >= 7 and p[3]:
            m = {'name': p[3], 'kind': p[4], 'networks': p[5].split(','), 'bank': p[6]}
        if not m: print('NO META', cid); continue
        if not os.path.exists(f'{W}/art/{cid}.jpg'): print('NO ART', cid); continue
        cards.append({'id': cid, **m})
out = f'{R}/public/card-art'
shutil.rmtree(out, ignore_errors=True); os.makedirs(f'{out}/thumb')
def hexc(c): return '#%02X%02X%02X' % tuple(int(v) for v in c[:3])
for c in cards:
    im = Image.open(f'{W}/art/{c["id"]}.jpg').convert('RGB')
    shutil.copy(f'{W}/art/{c["id"]}.jpg', f'{out}/{c["id"]}.jpg')
    im.resize((320, 202), Image.LANCZOS).save(f'{out}/thumb/{c["id"]}.jpg', quality=80, optimize=True, progressive=True)
    w, h = im.size
    left = ImageStat.Stat(im.crop((0, 0, w // 3, h))).mean
    right = ImageStat.Stat(im.crop((2 * w // 3, 0, w, h))).mean
    mean = ImageStat.Stat(im).mean
    lum = (0.2126 * mean[0] + 0.7152 * mean[1] + 0.0722 * mean[2]) / 255
    c['colors'] = [hexc(left), hexc(right)]
    c['ink'] = '#1A1A1A' if lum > 0.62 else '#FFFFFF'
by_bank = {}
for c in cards: by_bank.setdefault(c['bank'], []).append(c)
missing = [b for b in by_bank if b not in BANK_ORDER]
if missing: print('BANK NOT ORDERED', missing)
lines = ['// Generated from the banks\' published card images (see docs/CARD_ART.md). Do not edit by hand.',
         "import type { CatalogBank } from './types';", '', 'export const BANKS: CatalogBank[] = [']
for b in BANK_ORDER:
    if b not in by_bank: continue
    bk = banks[b]
    lines.append('  {')
    lines.append(f"    id: {json.dumps(bk['id'])},")
    lines.append(f"    name: {json.dumps(bk['name'], ensure_ascii=False)},")
    if bk['short']: lines.append(f"    short: {json.dumps(bk['short'], ensure_ascii=False)},")
    lines.append(f"    region: {json.dumps(bk['region'])},")
    lines.append('    cards: [')
    for c in by_bank[b]:
        nets = ', '.join(json.dumps(n) for n in c['networks'])
        lines.append(f"      {{ id: {json.dumps(c['id'])}, name: {json.dumps(c['name'], ensure_ascii=False)}, kind: {json.dumps(c['kind'])}, networks: [{nets}], colors: [{json.dumps(c['colors'][0])}, {json.dumps(c['colors'][1])}], ink: {json.dumps(c['ink'])} }},")
    lines.append('    ],')
    lines.append('  },')
lines.append('];')
open(f'{R}/src/features/cards/catalog/data.ts', 'w').write('\n'.join(lines) + '\n')
print(len(cards), 'cards', len(by_bank), 'banks')
