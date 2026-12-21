# Turns the Lorna illustration into the dotted picture of the home page, in two versions:
#   lorna-plate-dark.webp : white dots on black, sized by brightness (blended with screen on the ink page)
#   lorna-plate-light.webp: ink dots on white, sized by darkness, like a print (blended with multiply on paper)
# each at 1600 px (desktop) and 800 px (phones, coarser dots so they don't turn into moiré).
# Both use a wide crop on the whole desk and fade out at the sides. Small bright specks on dark
# areas (the generator's sparkles and rain) are painted out first. Usage:
#   python3 scripts/halftone.py <lorna-visual.jpg>
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

SIZES = [("", 1600, 5), ("-sm", 800, 4)]  # suffix, width, dot pitch
SS = 3
BOX = (0, 190, 864, 676)  # x0, y0, x1, y1 in the 864x1152 source: the whole desk, 16:9
INK = (18, 21, 39)

src = ImageOps.autocontrast(Image.open(sys.argv[1]).convert("L"), cutoff=1)
# speck removal: where a pixel is far brighter than its 11x11 median and the area is dark, use the median
med = src.filter(ImageFilter.MedianFilter(11))
spark = ImageChops.subtract(src, med).point(lambda d: 255 if d > 60 else 0)
dark = med.point(lambda m: 255 if m < 110 else 0)
src = Image.composite(med, src, ImageChops.multiply(spark, dark).filter(ImageFilter.MaxFilter(5)))

def side(t, a=0.12):  # 0 at the left/right edges, 1 inside
    return max(0.0, min(1.0, t / a, (1 - t) / a))

for suffix, W, CELL in SIZES:
    H = W * 9 // 16
    crop = src.crop(BOX).resize((W // CELL, H // CELL), Image.LANCZOS)
    cols, rows = crop.size
    for mode in ("dark", "light"):
        big = Image.new("RGB", (W * SS, H * SS), (0, 0, 0) if mode == "dark" else (255, 255, 255))
        d = ImageDraw.Draw(big)
        for y in range(rows):
            for x in range(cols):
                v = crop.getpixel((x, y)) / 255
                v = (v ** 1.1 if mode == "dark" else (1 - v) ** 0.9) * side(x / cols)
                if v < 0.05:
                    continue
                r = v ** 0.75 * CELL * SS * 0.6
                cx, cy = (x + 0.5) * CELL * SS, (y + 0.5) * CELL * SS
                d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255) if mode == "dark" else INK)
        out = f"static/images/lorna-plate-{mode}{suffix}.webp"
        big.resize((W, H), Image.LANCZOS).save(out, quality=74)
        print(out)
