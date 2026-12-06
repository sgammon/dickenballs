import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src)
assert im.size == (1200, 630), im.size
if im.mode == "RGBA":
    assert im.getchannel("A").getextrema() == (255, 255), "not opaque"
    im = im.convert("RGB")
im.save(out, optimize=True, compress_level=9)
im.resize((400, 210), Image.LANCZOS).save(out.replace(".png", "-thumb.png"))
