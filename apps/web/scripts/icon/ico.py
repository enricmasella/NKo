"""Icono de Windows con todos sus tamaños, desde el PNG de 512: python scripts/icon/ico.py"""
from pathlib import Path
from PIL import Image
d = Path(__file__).resolve().parents[3] / "desktop" / "assets"
Image.open(d / "icon.png").save(d / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
