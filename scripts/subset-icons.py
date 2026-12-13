"""Subset Material Symbols Rounded (Apache-2.0) to the icons listed in scripts/icons.txt.
Usage: python3 scripts/subset-icons.py   (needs fonttools + brotli)"""
import pathlib
from fontTools.ttLib import TTFont
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'node_modules/material-symbols/material-symbols-rounded.woff2'
names = (root / 'scripts/icons.txt').read_text().split()
font = TTFont(src)
cmap = font.getBestCmap()
gsub = font['GSUB'].table
want = set(names)
found = {}
for lookup in gsub.LookupList.Lookup:
    for st in lookup.SubTable:
        if st.LookupType == 7:
            st = st.ExtSubTable
        if getattr(st, 'LookupType', None) != 4 and not hasattr(st, 'ligatures'):
            continue
        for first, ligs in st.ligatures.items():
            for lig in ligs:
                comps = [first] + list(lig.Component)
                text = ''
                rev = {v: chr(k) for k, v in cmap.items()}
                try:
                    text = ''.join(rev[g] for g in comps)
                except KeyError:
                    continue
                if text in want:
                    found[text] = lig.LigGlyph
missing = want - set(found)
print('found', len(found), 'missing', sorted(missing))
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['liga', 'rlig', 'calt']
opts.layout_closure = False
opts.notdef_outline = True
sub = subset.Subsetter(opts)
letters = 'abcdefghijklmnopqrstuvwxyz_0123456789'
sub.populate(text=letters, glyphs=list(found.values()))
sub.subset(font)
out = root / 'src/assets/fonts/symbols-rounded-subset.woff2'
opts2 = opts
font.flavor = 'woff2'
font.save(out)
print('wrote', out, out.stat().st_size, 'bytes')
