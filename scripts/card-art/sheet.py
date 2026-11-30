# Usage: python3 -I sheet.py <out.png> <dir> [prefix]  -> labelled grid of card images
import sys, os
from PIL import Image, ImageDraw
outp, d = sys.argv[1], sys.argv[2]; pre = sys.argv[3] if len(sys.argv) > 3 else ''
fs = sorted(f for f in os.listdir(d) if f.endswith('.jpg') and f.startswith(pre))
cols, w, h, lab = 5, 320, 202, 22
rows = max(1, (len(fs) + cols - 1) // cols)
sh = Image.new('RGB', (cols * (w + 10), rows * (h + lab + 10)), (235, 232, 225))
dr = ImageDraw.Draw(sh)
for i, f in enumerate(fs):
    x, y = (i % cols) * (w + 10), (i // cols) * (h + lab + 10)
    sh.paste(Image.open(os.path.join(d, f)).resize((w, h)), (x, y))
    dr.text((x + 2, y + h + 4), f[:-4], fill=(0, 0, 0))
sh.save(outp); print(len(fs), outp)
