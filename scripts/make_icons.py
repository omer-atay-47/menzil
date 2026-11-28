"""public/icon.svg'deki işareti telefonların istediği PNG simgelere çizer.

Kullanım:  python scripts/make_icons.py      (Pillow gerekir)
"""
import pathlib

from PIL import Image, ImageDraw

PUBLIC = pathlib.Path(__file__).resolve().parent.parent / "public"
DEEP, CURVE, YOU = "#161d52", "#9aa8ff", "#ff5c98"
SCALE = 4  # kenar yumuşatma için büyük çizip küçült


def bezier(p0, p1, p2, p3, steps=200):
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        yield tuple(
            u**3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t**3 * d
            for a, b, c, d in zip(p0, p1, p2, p3)
        )


def icon(size, *, rounded, inset):
    """inset: işaretin kenardan boşluğu (maskelenebilir simgede daha geniş)."""
    side = size * SCALE
    image = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if rounded:
        draw.rounded_rectangle((0, 0, side - 1, side - 1), radius=side * 16 / 64, fill=DEEP)
    else:
        draw.rectangle((0, 0, side, side), fill=DEEP)

    unit = side * (1 - 2 * inset) / 64
    at = lambda x, y: (side * inset + x * unit, side * inset + y * unit)

    def stroke(points, width, color):
        radius = width * unit / 2
        for x, y in points:
            cx, cy = at(x, y)
            draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)

    # SVG: M10 48 C20 48 22 18 32 18 s12 30 22 30
    stroke(bezier((10, 48), (20, 48), (22, 18), (32, 18), 600), 5, CURVE)
    stroke(bezier((32, 18), (42, 18), (44, 48), (54, 48), 600), 5, CURVE)
    stroke(((42, 14 + 34 * i / 400) for i in range(401)), 4, YOU)
    stroke([(42, 14)], 12, YOU)
    return image.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    for name, size, options in [
        ("icon-192.png", 192, dict(rounded=True, inset=0)),
        ("icon-512.png", 512, dict(rounded=True, inset=0)),
        ("icon-maskable-512.png", 512, dict(rounded=False, inset=0.1)),
        ("apple-touch-icon.png", 180, dict(rounded=False, inset=0.04)),
    ]:
        icon(size, **options).save(PUBLIC / name, optimize=True)
        print(name)
