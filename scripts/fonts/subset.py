"""Regenerate the small, locally served display face from the approved specimen."""
from pathlib import Path
import subprocess

from fontTools import subset
from fontTools.ttLib import TTFont, woff2

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/ux-eval/specimen-v3/assets/smiley.woff2"
OUTPUT = ROOT / "public/fonts/keytag-display.ttf"

# FontTools handles WOFF2. Use the project's Node runtime for Brotli when
# the optional Python Brotli binding is absent. The subset itself is TrueType.
if not woff2.haveBrotli:
    class NodeBrotli:
        @staticmethod
        def decompress(data):
            script = "process.stdout.write(require('node:zlib').brotliDecompressSync(require('node:fs').readFileSync(0)))"
            return subprocess.run(["node", "-e", script], input=data, capture_output=True, check=True).stdout

    woff2.brotli = NodeBrotli
    woff2.haveBrotli = True

font = TTFont(SOURCE, recalcTimestamp=False)
font.flavor = None
subsetter = subset.Subsetter()
subsetter.populate(text="0123456789¥,./#㎡+-−一两三四五居开间LOFT")
subsetter.subset(font)
# Modified versions use a new family name under the included OFL.
for name_id, value in {1: "Keytag Display", 2: "Regular", 3: "KeytagDisplay-Regular", 4: "Keytag Display", 6: "KeytagDisplay-Regular"}.items():
    font["name"].removeNames(nameID=name_id)
    font["name"].setName(value, name_id, 3, 1, 0x409)
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
font.save(OUTPUT)
print(f"{OUTPUT.name}: {OUTPUT.stat().st_size} bytes")
