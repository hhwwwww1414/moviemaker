"""Контактный лист: python tools/sheet.py out.png img1 img2 ... (по 2 в ряд, 960px)"""
import sys
from PIL import Image, ImageDraw
out, files = sys.argv[1], sys.argv[2:]
W = 960; ims = [Image.open(f).convert('RGB').resize((W, W * 9 // 16), Image.NEAREST) for f in files]
cols = 2; rows = (len(ims) + 1) // 2
sheet = Image.new('RGB', (W * cols, (W * 9 // 16 + 18) * rows), '#111')
d = ImageDraw.Draw(sheet)
for i, (im, f) in enumerate(zip(ims, files)):
    x, y = (i % cols) * W, (i // cols) * (W * 9 // 16 + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), f.split('/')[-1], fill='#ccc')
sheet.save(out)
