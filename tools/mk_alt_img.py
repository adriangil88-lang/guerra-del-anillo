# Recorta una carta de una hoja PrintSheets (3x3) y la deja en 600x1072 (barras negras). Uso: mk_alt_img.py "<hoja>" <pos> <salida.jpg>
import sys
from PIL import Image
sheet, pos, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
im = Image.open(f'/tmp/claude-0/-home-claude/11c64bc9-f750-5953-9c7b-14895817f204/scratchpad/ps/{sheet}.jpg').convert('RGB')
X = [82, 513, 944]; Y = [41, 644, 1246]; W, H = 428, 600
c, r = pos % 3, pos // 3
card = im.crop((X[c], Y[r], X[c] + W, Y[r] + H)).resize((600, 841), Image.LANCZOS)
bg = Image.new('RGB', (600, 1072), (0, 0, 0)); bg.paste(card, (0, 115)); bg.save(out, quality=90)
