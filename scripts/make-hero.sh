#!/bin/sh
# Hero halftone: ordered dither on ink, fading to solid ink at the bottom so the headline can
# sit on it (the last 40% of the fade is solid). Dots are paper at the top, warming to the spot
# vermilion lower down. Rendered with image-rendering: pixelated.
set -e
cd "$(dirname "$0")/.."
SRC=public/images/lorna-visual.jpg
OUT=public/images
INK='#121527' PAPER='#f4f1e7' SIGNAL='#e44c37'
halftone() { # crop width fade% out
  W=$2; H=$(magick "$SRC" -crop "$1" +repage -resize "${W}x" -format %h info:)
  magick -size "${W}x${H}" "xc:$INK" \
    \( -size "${W}x$((H * 35 / 100))" "xc:$PAPER" -size "${W}x$((H - H * 35 / 100))" "gradient:$PAPER-$SIGNAL" -append \) \
    \( "$SRC" -crop "$1" +repage -colorspace gray -resize "${W}x" -level 3%,95%,0.95 \
       \( -size "${W}x${H}" xc:white \( -size "${W}x$((H * $3 / 100))" gradient:white-black -level 40%,100% \) -gravity south -composite \) \
       -compose multiply -composite -ordered-dither o8x8 \) \
    -compose over -composite -colors 64 "PNG8:$OUT/$4"
}
halftone 864x420+0+205 576 48 lorna-halftone-wide.png
halftone 864x1080+0+40 300 55 lorna-halftone-tall.png
