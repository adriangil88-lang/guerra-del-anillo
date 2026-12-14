#!/usr/bin/env python3
# Carta de texto (sin imagen de PrintSheets disponible): python3 tools/mk_alt_text_card.py FP 177 "Título" "Texto evento" "Carta de combate: texto"
import sys, textwrap
from PIL import Image, ImageDraw, ImageFont
side, cid, title, text, combat = sys.argv[1:6]
col = (36, 74, 96) if side == 'FP' else (92, 30, 24)
im = Image.new('RGB', (600, 1072), (0, 0, 0)); d = ImageDraw.Draw(im)
d.rounded_rectangle((40, 130, 560, 940), 28, fill=(238, 226, 190), outline=col, width=10)
F = '/usr/share/fonts/truetype/dejavu/DejaVuSerif'
tf, bf = ImageFont.truetype(F + '-Bold.ttf', 36), ImageFont.truetype(F + '.ttf', 24)
y = 160
for ln in textwrap.wrap(title, 22): d.text((300, y), ln, font=tf, fill=col, anchor='ma'); y += 46
d.line((80, y + 10, 520, y + 10), fill=col, width=4); y += 40
for ln in textwrap.wrap(text, 34): d.text((70, y), ln, font=bf, fill=(30, 22, 14)); y += 32
y = max(y + 30, 700); d.line((80, y, 520, y), fill=col, width=3); y += 18
for ln in textwrap.wrap(combat, 34): d.text((70, y), ln, font=bf, fill=col); y += 32
im.save(f'app/cards/a{side}_{cid}.jpg', quality=90)
