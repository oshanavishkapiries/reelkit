"""Remove a photo's background (runs in the reelkit venv; called by images.py cutout).

  <venv python> cutout.py <input image> <output.png> <model.onnx>

Uses the IS-Net general-use model (the one rembg ships) through onnxruntime, on CPU. Writes an RGBA
PNG cropped to the subject, so the subject's lowest point is the image's bottom edge.
"""
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

SIZE = 1024
MEAN = (0.485, 0.456, 0.406)


def mask_for(img, model):
    sess = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
    im = np.asarray(img.convert("RGB").resize((SIZE, SIZE), Image.Resampling.LANCZOS), dtype=np.float32)
    im = im / max(float(im.max()), 1e-6)
    x = np.stack([im[:, :, c] - MEAN[c] for c in range(3)])[None].astype(np.float32)
    pred = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]
    pred = (pred - pred.min()) / max(float(pred.max() - pred.min()), 1e-6)
    return Image.fromarray((pred * 255).astype(np.uint8)).resize(img.size, Image.Resampling.LANCZOS)


def main():
    src, out, model = sys.argv[1:4]
    img = Image.open(src)
    img.load()
    img = img.convert("RGB")
    m = np.asarray(mask_for(img, model), dtype=np.float32) / 255
    m = np.clip((m - 0.06) / 0.5, 0, 1)  # firm up: drop faint haze, make half-sure areas (dark suit on dark backdrop) solid
    alpha = Image.fromarray((m * 255).astype(np.uint8))
    rgba = img.copy()
    rgba.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box:
        sys.exit("no subject found in the image")
    pad = 4
    box = (max(box[0] - pad, 0), max(box[1] - pad, 0), min(box[2] + pad, img.width), min(box[3] + pad, img.height))
    rgba.crop(box).save(out)
    cover = float((m > 0.5).mean())
    print(f"cutout {out} {box[2] - box[0]}x{box[3] - box[1]} subject {cover * 100:.0f}% of the photo")


if __name__ == "__main__":
    main()
