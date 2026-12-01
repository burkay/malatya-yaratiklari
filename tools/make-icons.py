"""Dev tool — draws the app icons (the Kayışah mascot on a night-blue tile)
into icons/. Run from the repository root:  python tools/make-icons.py
Needs Pillow. The game itself never runs this."""
import os
from PIL import Image, ImageDraw

SS = 4                                   # supersampling for smooth edges

def lerp(a, b, t): return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

def draw(size, pad):
    """pad: fraction of the tile left empty around the mascot (maskable icons need more)."""
    n = size * SS
    img = Image.new("RGB", (n, n), (5, 8, 15))
    d = ImageDraw.Draw(img)
    for y in range(n):                    # night sky: deep blue at the top, a warm horizon
        t = y / n
        d.line([(0, y), (n, y)], fill=lerp((14, 24, 48), (60, 74, 110), t) if t < 0.72 else lerp((60, 74, 110), (160, 120, 80), (t - 0.72) / 0.28))
    d.ellipse([-n * 0.3, n * 0.80, n * 1.3, n * 1.5], fill=(46, 84, 58))            # a hill
    r = n * (0.5 - pad) * 0.86
    cx, cy = n / 2, n * 0.52
    d.ellipse([cx - r * 0.85, cy + r * 0.92, cx + r * 0.85, cy + r * 1.12], fill=(20, 40, 34))   # shadow
    # leaf
    leaf = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leaf)
    ld.ellipse([cx - r * 0.42, cy - r * 1.30, cx + r * 0.22, cy - r * 0.92], fill=(47, 107, 47, 255))
    leaf = leaf.rotate(22, center=(cx - r * 0.1, cy - r * 1.1), resample=Image.BICUBIC)
    img.paste(leaf, (0, 0), leaf)
    d = ImageDraw.Draw(img)
    # body: a ring of shades from dark edge to bright centre (radial volume)
    steps = 40
    for i in range(steps):
        t = i / (steps - 1)
        rr = r * (1 - 0.78 * t)
        ox, oy = -r * 0.30 * t, -r * 0.34 * t
        col = lerp((176, 98, 14), (243, 162, 58), min(1, t * 1.7)) if t < 0.6 else lerp((243, 162, 58), (255, 214, 140), (t - 0.6) / 0.4)
        d.ellipse([cx + ox - rr, cy + oy - rr, cx + ox + rr, cy + oy + rr], fill=col)
    d.arc([cx - r * 0.55, cy - r * 0.9, cx + r * 0.25, cy + r * 0.9], 290, 70, fill=(150, 80, 20), width=max(2, int(r * 0.04)))   # the apricot's seam
    for ex in (-0.32, 0.32):               # eyes
        d.ellipse([cx + ex * r - r * 0.10, cy - r * 0.12 - r * 0.10, cx + ex * r + r * 0.10, cy - r * 0.12 + r * 0.10], fill=(17, 22, 31))
        d.ellipse([cx + ex * r - r * 0.07, cy - r * 0.19, cx + ex * r - r * 0.01, cy - r * 0.13], fill=(255, 255, 255))
    d.arc([cx - r * 0.26, cy - r * 0.04, cx + r * 0.26, cy + r * 0.44], 15, 165, fill=(17, 22, 31), width=max(2, int(r * 0.055)))   # smile
    return img.resize((size, size), Image.LANCZOS)

os.makedirs("icons", exist_ok=True)
for name, size, pad in [("icon-512.png", 512, 0.10), ("icon-192.png", 192, 0.10),
                        ("icon-maskable-512.png", 512, 0.20), ("apple-touch-icon.png", 180, 0.12),
                        ("favicon-32.png", 32, 0.04)]:
    draw(size, pad).save(os.path.join("icons", name), optimize=True)
    print("icons/" + name)
