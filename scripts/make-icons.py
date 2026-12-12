"""Renders the Pitstop gauge logo into every icon the app needs. Needs Pillow. Usage: python3 scripts/make-icons.py <out_dir>, then copy into assets/images (icon-layer.png -> assets/expo.icon/Assets/gauge.png)"""
import math
import sys

from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
SS = 4  # supersampling
RED = (255, 59, 48)
WHITE = (242, 242, 247)
GREY = (120, 120, 128)
START, SWEEP = 135.0, 270.0  # degrees, clockwise from +x (screen coords)
NEEDLE_T = 0.64  # where the needle points, just shy of the red zone
RED_T = 0.75


def ang(t):
    return math.radians(START + SWEEP * t)


def pt(c, r, t):
    a = ang(t)
    return (c[0] + r * math.cos(a), c[1] + r * math.sin(a))


def arc(d, c, r, t0, t1, fill, width):
    box = [c[0] - r, c[1] - r, c[0] + r, c[1] + r]
    d.arc(box, START + SWEEP * t0, START + SWEEP * t1, fill=fill, width=int(width))


def cap(d, c, r, t, fill, width):
    x, y = pt(c, r - width / 2, t)
    d.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=fill)


def background(size):
    """Charcoal radial vignette, lighter behind the dial."""
    img = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(img)
    c = size / 2
    steps = 120
    for i in range(steps, 0, -1):
        f = i / steps
        r = c * 1.45 * f
        k = 1 - f
        col = tuple(int(5 + (30 - 5) * k ** 1.6) for _ in range(3))
        d.ellipse([c - r, c * 1.04 - r, c + r, c * 1.04 + r], fill=col + (255,))
    return img


def gauge(size, mono=False):
    """The dial on transparency. `size` is the final edge; drawn at SS×."""
    S = size * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    c = (S / 2, S * 0.53)
    R = S * 0.36
    white = (255, 255, 255, 255) if mono else WHITE + (255,)
    red = (255, 255, 255, 255) if mono else RED + (255,)
    grey = (255, 255, 255, 150) if mono else GREY + (255,)

    if not mono:
        # Soft red glow band inside the red zone.
        band = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(band)
        arc(bd, c, R * 0.98, RED_T, 1.0, RED + (70,), R * 0.2)
        band = band.filter(ImageFilter.GaussianBlur(S * 0.012))
        img.alpha_composite(band)

    d = ImageDraw.Draw(img)
    # Outer bezel ring and the dial's main arc.
    if not mono:
        arc(d, c, R * 1.13, 0, 1, (58, 58, 62, 255), S * 0.008)
    arc(d, c, R, 0, RED_T, white, S * 0.022)
    arc(d, c, R, RED_T, 1.0, red, S * 0.022)
    cap(d, c, R, 0, white, S * 0.022)
    cap(d, c, R, 1, red, S * 0.022)

    # Ticks: 9 major, 4 minor between each.
    n = 40
    for i in range(n + 1):
        t = i / n
        major = i % 5 == 0
        r0 = R * (0.93 if major else 0.955)
        r1 = R * (0.76 if major else 0.88)
        w = S * (0.017 if major else 0.007)
        col = red if t >= RED_T - 1e-9 else (white if major else grey)
        d.line([pt(c, r0, t), pt(c, r1, t)], fill=col, width=int(w))

    # Faint sweep from zero to the needle.
    if not mono:
        arc(d, c, R * 0.66, 0, NEEDLE_T, (255, 255, 255, 34), S * 0.03)

    # Tapered needle with a glow.
    a = ang(NEEDLE_T)
    tip = pt(c, R * 0.86, NEEDLE_T)
    tail = (c[0] - math.cos(a) * R * 0.09, c[1] - math.sin(a) * R * 0.09)
    nx, ny = -math.sin(a), math.cos(a)
    wb = S * 0.024
    poly = [(tail[0] + nx * wb * 0.7, tail[1] + ny * wb * 0.7), (tip[0] + nx * S * 0.003, tip[1] + ny * S * 0.003),
            (tip[0] - nx * S * 0.003, tip[1] - ny * S * 0.003), (tail[0] - nx * wb * 0.7, tail[1] - ny * wb * 0.7)]
    poly[0:0] = []
    base = [(c[0] + nx * wb, c[1] + ny * wb), (c[0] - nx * wb, c[1] - ny * wb)]
    needle = [poly[0], base[0], poly[1], poly[2], base[1], poly[3]]
    if not mono:
        glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(glow).polygon(needle, fill=RED + (200,))
        glow = glow.filter(ImageFilter.GaussianBlur(S * 0.014))
        img.alpha_composite(glow)
        d = ImageDraw.Draw(img)
    d.polygon(needle, fill=red)

    # Hub: dark disc, ring, bright cap.
    hr = S * 0.058
    if mono:
        d.ellipse([c[0] - hr, c[1] - hr, c[0] + hr, c[1] + hr], fill=white)
    else:
        d.ellipse([c[0] - hr, c[1] - hr, c[0] + hr, c[1] + hr], fill=(28, 28, 30, 255), outline=(72, 72, 76, 255), width=int(S * 0.006))
        cr = S * 0.02
        d.ellipse([c[0] - cr, c[1] - cr, c[0] + cr, c[1] + cr], fill=WHITE + (255,))
    return img.resize((size, size), Image.LANCZOS)


def padded(src, size, scale):
    """`src` scaled to `scale` of a transparent `size` square, centred."""
    inner = int(size * scale)
    g = src.resize((inner, inner), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.alpha_composite(g, ((size - inner) // 2, (size - inner) // 2))
    return out


dial = gauge(1024)
full = background(1024)
full.alpha_composite(dial)
full.convert('RGB').save(f'{OUT}/icon.png')
dial.save(f'{OUT}/icon-layer.png')  # iOS Icon Composer layer (fill supplies the background)
padded(gauge(1024), 512, 0.78).save(f'{OUT}/android-icon-foreground.png')
background(512).save(f'{OUT}/android-icon-background.png')
padded(gauge(1024, mono=True), 432, 0.78).save(f'{OUT}/android-icon-monochrome.png')
padded(gauge(1024), 600, 1.0).save(f'{OUT}/splash-icon.png')
full.resize((48, 48), Image.LANCZOS).save(f'{OUT}/favicon.png')
gauge(1024, mono=True).resize((96, 96), Image.LANCZOS).save(f'{OUT}/notification-icon.png')
print('ok')
