"""Check exported Chinese WeChat interview colors against the approved series."""
import subprocess
from pathlib import Path

from PIL import Image, ImageChops


def check_cover_colors(path, masthead, cutout):
    with Image.open(path) as source, Image.open(masthead) as brand:
        image = source.convert("RGB")
        w, h = image.size
        expected = brand.convert("RGB").resize((w, 266), Image.Resampling.LANCZOS)
        if ImageChops.difference(image.crop((0, 0, w, 266)), expected).getbbox():
            raise ValueError(f"{path.name}: masthead differs from the original brand image")
        for point in [(8, h - 10), (w - 9, h - 10)]:
            if image.getpixel(point) != (255, 254, 251):
                raise ValueError(f"{path.name}: footer must be #FFFEFB")
        if cutout:
            field_end = h - (90 if h == 1920 else 74)
            for y in range(266, field_end):
                # A subject aligned to either edge can occupy one of these strips.
                if all(image.getpixel((x, y)) != (200, 45, 30) for x in (22, w - 23)):
                    raise ValueError(f"{path.name}: portrait ground must be flat #C82D1E at y={y}")


def check_video_colors(path, ffmpeg):
    # Read a text-free patch on each side of the footage in the *decoded* frame.
    for y, expected in [(40, (216, 61, 40)), (1286, (255, 255, 255))]:
        rgb = subprocess.check_output([
            ffmpeg, "-nostdin", "-v", "error", "-i", str(path), "-frames:v", "1",
            "-vf", f"crop=16:16:16:{y},format=rgb24", "-f", "rawvideo", "-"])
        if len(rgb) != 16 * 16 * 3:
            raise ValueError(f"Unable to sample {path} at y={y}")
        sampled = tuple(sorted(rgb[ch::3])[128] for ch in range(3))
        if any(abs(a - b) > 2 for a, b in zip(sampled, expected)):
            raise ValueError(f"{Path(path).name}: RGB {sampled} at y={y}, expected {expected} ±2")
