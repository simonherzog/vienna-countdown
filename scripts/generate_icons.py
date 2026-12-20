#!/usr/bin/env python3
"""Render the Vienna plate icons: cryo-EM rings and a gold proportion motif."""

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OBSIDIAN = (11, 12, 14, 255)
GOLD = (201, 169, 110, 255)
PARCHMENT = (242, 236, 225, 255)
ICE = (168, 198, 212, 255)


def lerp(a, b, t):
    return a + (b - a) * t


def draw_icon(size: int) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), OBSIDIAN)
    overlay = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay, "RGBA")

    cx = cy = s / 2
    # Soft density bloom behind the rings.
    bloom = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bdraw = ImageDraw.Draw(bloom, "RGBA")
    for i, radius in enumerate((0.42, 0.30, 0.18)):
        r = s * radius
        alpha = 28 - i * 6
        bdraw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(168, 198, 212, alpha))
    bloom = bloom.filter(ImageFilter.GaussianBlur(radius=s * 0.035))
    img = Image.alpha_composite(img, bloom)

    # Diffraction rings.
    rings = (
        (0.40, 1.6, 70),
        (0.345, 1.2, 88),
        (0.288, 1.5, 110),
        (0.230, 1.1, 78),
        (0.174, 1.4, 130),
        (0.116, 1.2, 96),
    )
    for radius, width, alpha in rings:
        r = s * radius
        w = max(2, int(s * width / 180))
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(*ICE[:3], alpha), width=w)

    # Faint radial ticks, like a micrograph plate.
    for i in range(36):
        ang = (i / 36) * math.tau - math.pi / 2
        inner = s * (0.412 if i % 3 == 0 else 0.420)
        outer = s * 0.438
        x0 = cx + math.cos(ang) * inner
        y0 = cy + math.sin(ang) * inner
        x1 = cx + math.cos(ang) * outer
        y1 = cy + math.sin(ang) * outer
        draw.line((x0, y0, x1, y1), fill=(*ICE[:3], 90 if i % 3 == 0 else 48), width=max(2, s // 280))

    # Golden rectangle and the circle that measures it.
    phi = (1 + math.sqrt(5)) / 2
    rect_h = s * 0.40
    rect_w = rect_h * phi
    # Keep the long side inside the icon, clear of the iOS mask.
    if rect_w > s * 0.66:
        rect_w = s * 0.66
        rect_h = rect_w / phi
    x0 = cx - rect_w / 2
    y0 = cy - rect_h / 2
    x1 = cx + rect_w / 2
    y1 = cy + rect_h / 2
    gold_w = max(3, int(s * 0.012))
    draw.rectangle((x0, y0, x1, y1), outline=(*GOLD[:3], 230), width=gold_w)

    # Square cut from the golden rectangle, then the remaining golden rectangle.
    sq = rect_h
    draw.line((x0 + sq, y0, x0 + sq, y1), fill=(*GOLD[:3], 170), width=max(2, gold_w - 1))

    circ_r = rect_h * 0.5
    draw.ellipse(
        (cx - circ_r, cy - circ_r, cx + circ_r, cy + circ_r),
        outline=(*GOLD[:3], 200),
        width=max(2, gold_w - 1),
    )

    # Two focal nodes, still apart.
    node_r = s * 0.028
    left = (cx - s * 0.125, cy + s * 0.010)
    right = (cx + s * 0.125, cy - s * 0.010)
    for nx, ny in (left, right):
        draw.ellipse(
            (nx - node_r * 2.1, ny - node_r * 2.1, nx + node_r * 2.1, ny + node_r * 2.1),
            outline=(*ICE[:3], 140),
            width=max(2, s // 260),
        )
        draw.ellipse((nx - node_r, ny - node_r, nx + node_r, ny + node_r), fill=PARCHMENT)
        draw.ellipse(
            (nx - node_r * 0.38, ny - node_r * 0.38, nx + node_r * 0.38, ny + node_r * 0.38),
            fill=GOLD,
        )

    # Hairline between the nodes.
    draw.line((left[0] + node_r * 2.4, left[1], right[0] - node_r * 2.4, right[1]), fill=(*GOLD[:3], 150), width=max(2, s // 320))

    img = Image.alpha_composite(img, overlay)
    img = img.resize((size, size), Image.Resampling.LANCZOS)
    return img.convert("RGB")


def main():
    outputs = {
        "apple-touch-icon.png": 180,
        "apple-touch-icon-512.png": 512,
        "icon-512.png": 512,
        "icon-192.png": 192,
        "favicon-32.png": 32,
    }
    for name, size in outputs.items():
        icon = draw_icon(size)
        path = ROOT / name
        icon.save(path, "PNG", optimize=True)
        print(f"{name} {icon.size} {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
