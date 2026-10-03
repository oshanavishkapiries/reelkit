# Runs on Colab. Packs stills/*.png into 4x2 contact sheets (sheet0.jpg, sheet1.jpg, ...),
# each still labelled with its time in the corner.
import glob

from PIL import Image, ImageDraw

fs = sorted(glob.glob("stills/*.png"), key=lambda f: float(f.split("/")[-1][:-4]))
if not fs:
    raise SystemExit("no stills")
w, h = Image.open(fs[0]).size
for k in range(0, len(fs), 8):
    S = Image.new("RGB", (w * 4, h * 2), "gray")
    for j, f in enumerate(fs[k:k + 8]):
        x, y = (j % 4) * w, (j // 4) * h
        S.paste(Image.open(f).convert("RGB"), (x, y))
        ImageDraw.Draw(S).text((x + 8, y + 6), f.split("/")[-1][:-4] + "s", fill="#22c55e")
    S.save(f"sheet{k // 8}.jpg", quality=85)
print("SHEETS", (len(fs) + 7) // 8)
