# Puts the "Wanted" pictures on one sheet, four across. python3 tools/posters.py out.webp in0.jpg in1.jpg ...  ("-" leaves a gap)
import sys
from PIL import Image
W, H = 320, 240
F = sys.argv[2:]; S = Image.new('RGB', (W * 4, H * ((len(F) + 3) // 4)), '#777')
for i, f in enumerate(F):
    if f == '-': continue
    a = Image.open(f).convert('RGB'); k = min(a.width / W, a.height / H); w, h = W * k, H * k; a = a.crop((int((a.width - w) / 2), int((a.height - h) / 2), int((a.width + w) / 2), int((a.height + h) / 2))).resize((W, H), Image.LANCZOS); S.paste(a, (i % 4 * W, i // 4 * H))
S.save(sys.argv[1], quality=80, method=6); print(sys.argv[1], S.size)
