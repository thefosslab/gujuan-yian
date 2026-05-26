from __future__ import annotations

import sys
from collections import deque
from pathlib import Path
from typing import Iterable

from PIL import Image


ROOT = Path("/Users/fosslab/11")
DOCS = ROOT / "docs"
OUT = ROOT / "public" / "avatar-sheets"
OUT.mkdir(parents=True, exist_ok=True)

CELL_OUT = 160
PADDING = 10


def row_major_positions(cols: int, rows: int) -> list[tuple[int, int]]:
    return [(r, c) for r in range(rows) for c in range(cols)]


SHEETS = {
    "shuihu": {
        "path": DOCS / "水浒人物.png",
        "grid": (4, 5),
        "positions": row_major_positions(4, 5),
        "crop_bottom_ratio": 1.0,
        "threshold": 35,
    },
    "sanguo": {
        "path": DOCS / "三国人物.png",
        "grid": (5, 4),
        "positions": row_major_positions(5, 4),
        "crop_bottom_ratio": 0.76,
        "threshold": 75,
    },
    "honglou": {
        "path": DOCS / "红楼梦人物.png",
        "grid": (5, 5),
        "positions": [
            (0, 0), (0, 1), (0, 4), (0, 3), (1, 0),
            (1, 1), (1, 2), (1, 3), (2, 0), (1, 4),
            (2, 2), (2, 3), (3, 0), (3, 1), (3, 2),
            (3, 4), (4, 0), (4, 1), (4, 2), (4, 3),
        ],
        "crop_bottom_ratio": 1.0,
        "threshold": 35,
    },
    "xiyou": {
        "path": DOCS / "西游人物.png",
        "grid": (6, 4),
        "positions": [
            (0, 0), (0, 1), (0, 2), (0, 3),
            (1, 0), (1, 1), (1, 2), (1, 3), (2, 0), (2, 1),
            (2, 2), (1, 5), (3, 0), (3, 1), (2, 4), (2, 5),
            (3, 2), (3, 3), (3, 4), (3, 5),
        ],
        "crop_bottom_ratio": 1.0,
        "threshold": 45,
    },
    "fengshen": {
        "path": DOCS / "封神人物.png",
        "grid": (5, 4),
        "positions": row_major_positions(5, 4),
        "crop_bottom_ratio": 0.76,
        "threshold": 70,
    },
    "liaozhai": {
        "path": DOCS / "聊斋人物.png",
        "grid": (5, 5),
        "positions": [
            (0, 0), (0, 1), (0, 2), (0, 3), (1, 0),
            (1, 1), (1, 2), (1, 3), (2, 0), (2, 1),
            (2, 2), (2, 3), (3, 0), (3, 1), (3, 2),
            (3, 3), (4, 0), (4, 1), (4, 2), (4, 3),
        ],
        "crop_bottom_ratio": 1.0,
        "threshold": 45,
    },
}


def rgb_dist(a: tuple[int, int, int], b: tuple[int, int, int]) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])


def sample_background_colors(img: Image.Image) -> list[tuple[int, int, int]]:
    w, h = img.size
    pts = [
        (0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
        (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2),
    ]
    colors: list[tuple[int, int, int]] = []
    for x, y in pts:
        r, g, b, _ = img.getpixel((x, y))
        colors.append((r, g, b))
    return colors


def remove_edge_background(img: Image.Image, threshold: int) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    bg_colors = sample_background_colors(rgba)

    def is_bg(x: int, y: int) -> bool:
        r, g, b, a = px[x, y]
        if a == 0:
            return True
        return any(rgb_dist((r, g, b), bg) <= threshold for bg in bg_colors)

    q: deque[tuple[int, int]] = deque()
    visited = [[False] * h for _ in range(w)]

    for x in range(w):
        for y in (0, h - 1):
            if not visited[x][y] and is_bg(x, y):
                visited[x][y] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[x][y] and is_bg(x, y):
                visited[x][y] = True
                q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[nx][ny] and is_bg(nx, ny):
                visited[nx][ny] = True
                q.append((nx, ny))

    return rgba


def alpha_bbox(img: Image.Image) -> tuple[int, int, int, int] | None:
    alpha = img.getchannel("A")
    box = alpha.getbbox()
    return box


def strip_sparse_top_noise(img: Image.Image) -> Image.Image:
    rgba = img.copy()
    alpha = rgba.getchannel("A")
    w, h = rgba.size
    px = rgba.load()
    max_scan = min(24, h // 4)
    row_limit = max(4, int(w * 0.16))

    for y in range(max_scan):
        count = sum(1 for x in range(w) if alpha.getpixel((x, y)) > 0)
        if count > row_limit:
            break
        for x in range(w):
            px[x, y] = (0, 0, 0, 0)
    return rgba


def make_portrait(cell: Image.Image, threshold: int) -> Image.Image:
    cleaned = remove_edge_background(cell, threshold)
    cleaned = strip_sparse_top_noise(cleaned)
    box = alpha_bbox(cleaned)
    if not box:
        return Image.new("RGBA", (CELL_OUT, CELL_OUT), (0, 0, 0, 0))
    left, top, right, bottom = box
    left = max(0, left - PADDING)
    top = max(0, top - PADDING)
    right = min(cleaned.width, right + PADDING)
    bottom = min(cleaned.height, bottom + PADDING)
    trimmed = cleaned.crop((left, top, right, bottom))

    canvas = Image.new("RGBA", (CELL_OUT, CELL_OUT), (0, 0, 0, 0))
    scale = min((CELL_OUT - 12) / trimmed.width, (CELL_OUT - 12) / trimmed.height)
    resized = trimmed.resize(
        (max(1, round(trimmed.width * scale)), max(1, round(trimmed.height * scale))),
        Image.Resampling.LANCZOS,
    )
    x = (CELL_OUT - resized.width) // 2
    y = (CELL_OUT - resized.height) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas


def crop_cells(img: Image.Image, cols: int, rows: int, positions: Iterable[tuple[int, int]], crop_bottom_ratio: float) -> list[Image.Image]:
    cell_w = img.width / cols
    cell_h = img.height / rows
    portraits: list[Image.Image] = []
    for r, c in positions:
        left = round(c * cell_w)
        top = round(r * cell_h)
        right = round((c + 1) * cell_w)
        bottom = round(top + cell_h * crop_bottom_ratio)
        portraits.append(img.crop((left, top, right, bottom)))
    return portraits


def build_sheet(theme: str, cfg: dict) -> None:
    img = Image.open(cfg["path"]).convert("RGBA")
    cols, rows = cfg["grid"]
    cells = crop_cells(img, cols, rows, cfg["positions"], cfg["crop_bottom_ratio"])
    portraits = [make_portrait(cell, cfg["threshold"]) for cell in cells]

    sheet = Image.new("RGBA", (CELL_OUT * 5, CELL_OUT * 4), (0, 0, 0, 0))
    for i, portrait in enumerate(portraits):
        x = (i % 5) * CELL_OUT
        y = (i // 5) * CELL_OUT
        sheet.alpha_composite(portrait, (x, y))
    sheet.save(OUT / f"{theme}.png")


if __name__ == "__main__":
    themes = sys.argv[1:] or list(SHEETS.keys())
    for theme in themes:
        cfg = SHEETS[theme]
        build_sheet(theme, cfg)
        print(f"built {theme}")
