"""Copy the processed art from art/build into src/assets in the formats the game loads."""
import shutil
import numpy as np
from PIL import Image

B, D = 'art/build/', 'src/assets/'
Image.open(B + 'bg_final.png').convert('RGB').save(D + 'background.webp', quality=88)
Image.open(B + 'frog_atlas.png').save(D + 'frog.webp', quality=90)
shutil.copy(B + 'frog_atlas.json', D + 'frog.json')

# Drop the blue splash left over at the top of the start pad.
p = np.array(Image.open(B + 'padA.png'))
splash = (p[..., 2] > p[..., 1]) & (np.arange(p.shape[0])[:, None] < 30)
p[..., 3] = np.where(splash, 0, p[..., 3])
Image.fromarray(p).save(D + 'pad.webp', quality=92)
Image.open(B + 'padC.png').save(D + 'pad-crown.webp', quality=92)
Image.open(B + 'crown.png').save(D + 'crown.webp', quality=92)

head = Image.open(B + 'frog_atlas.png').crop((30, 10, 200, 150)).resize((64, 53))
icon = Image.new('RGBA', (64, 64))
icon.paste(head, (0, 6))
icon.save('public/favicon.webp', lossless=True)
