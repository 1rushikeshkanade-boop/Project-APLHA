# Rendering the garden's pictures

Needs Python 3.13. Run everything in this folder; renders go to `out/`, which is not committed.

    pip install bpy==5.2.6 pillow numpy fonttools brotli
    mkdir -p out
    python -c "import glob;from fontTools.ttLib import TTFont;f=TTFont(sorted(glob.glob('../../web/fonts/*aloo*'))[0]);f.flavor=None;f.save('out/baloo.ttf')"  # letters on icons
    python flowers.py                      # all flowers, or name some: python flowers.py rose tulip
    python icons.py coin glass dumbbell sun moon check lock
    python icons.py house books calendar bloom gear palette letter layout spark phone hourglass book lens
    python island.py 0 0 out/is0d.png      # island 0 to 2, day (0) or night (1), file
    python glim.py body                    # also legs, arm, pouch, bar
    python convert.py                      # writes web/art/*.webp

A flower stands at the origin and is 320 x 400 pixels at 160 pixels a step, with its stem 73.5% down the picture. `web/garden.css` relies on that, and on the 100 pixels a step of the islands.
