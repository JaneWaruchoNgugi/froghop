# Art pipeline

The game's art comes from the two source images in `art/source/`:

- `mockup.webp`: the full game screen (its logo said FROG LEAP; `hop.py` repaints it as FROG HOP). It becomes the background, with the frog, the lily pads and every changing number removed so the game can draw its own.
- `frog-sheet.webp`: the frog animation sheet. Each frame is cut out and packed into `frog.webp`.
- `phone-mockup.webp`: the portrait phone screen. `phone_bg.py` turns it into the phone background.
- `LilitaOne-Regular.ttf`: the font `hop.py` paints with (SIL Open Font License).

To rebuild the assets (Python 3 with `rembg`, `onnxruntime`, `opencv-python-headless`, `pillow`, `numpy`), run from the repository root:

```sh
mkdir -p art/build
python tools/frames.py   # frog frames -> art/build/frog_atlas.png + .json
python tools/pads.py     # lily pads and crown cut from the mockup
python tools/bg.py       # remove dynamic text, rough inpaint of frog and pads
python tools/bg3.py      # refill the river with water texture -> art/build/bg_final.png
python tools/export.py   # write src/assets/* and public/favicon.webp
python tools/phone_bg.py # phone mockup -> src/assets/phone-bg.webp (frog, pads, crown and numbers removed)
python tools/scenes.py   # autumn, frost and twilight recolours of the foliage
python tools/hop.py      # repaint the logo and button words as FROG HOP and HOP
```

The first `rembg` run downloads its segmentation model (about 170 MB).
