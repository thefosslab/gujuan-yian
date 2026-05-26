from pathlib import Path
import sys

from PIL import Image


ROOT = Path("/Users/fosslab/11")


def save_cover_webp(src: Path, dest: Path) -> None:
    img = Image.open(src).convert("RGB")
    img = img.resize((688, 384), Image.Resampling.LANCZOS)
    img.save(dest, format="WEBP", quality=72, method=6)


def save_avatar_webp(src: Path, dest: Path) -> None:
    img = Image.open(src).convert("RGBA")
    img = img.resize((400, 320), Image.Resampling.NEAREST)
    img.save(dest, format="WEBP", quality=82, method=6)


if __name__ == "__main__":
    themes = set(sys.argv[1:])

    for p in sorted((ROOT / "public" / "covers").glob("*.png")):
        if themes and p.stem not in themes:
            continue
        save_cover_webp(p, p.with_suffix(".webp"))
        print("cover", p.name, "->", p.with_suffix(".webp").name)

    for p in sorted((ROOT / "public" / "avatar-sheets").glob("*.png")):
        if themes and p.stem not in themes:
            continue
        save_avatar_webp(p, p.with_suffix(".webp"))
        print("avatar", p.name, "->", p.with_suffix(".webp").name)
