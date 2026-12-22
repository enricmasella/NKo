"""Pasa los PNG de build_scenes.py a WebP: python scripts/scenes/pack.py <carpeta>  (desde apps/web)"""
import glob, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/scenes"); os.makedirs(OUT, exist_ok=True)
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*-back.png")) + glob.glob(os.path.join(sys.argv[1], "*-front.png"))):
    im = Image.open(f); back = f.endswith("-back.png"); im = im.convert("RGB" if back else "RGBA")
    if not back: im = im.resize((1600, 900) if "mesa" in f else (960, 540), Image.LANCZOS)   # va desenfocado: con la mitad sobra
    o = os.path.join(OUT, os.path.basename(f)[:-4] + ".webp"); im.save(o, quality=80 if back else 72, method=6); print(os.path.basename(o), os.path.getsize(o) // 1024, "KB")
    if back:   # miniatura para las listas
        w, h = im.size; im.crop((int(w * 0.24), int(h * 0.3), int(w * 0.76), int(h * 0.98))).resize((400, 294), Image.LANCZOS).save(o.replace("-back", "-thumb"), quality=74, method=6)
