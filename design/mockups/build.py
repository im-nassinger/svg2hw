"""Writes out/index.html: round 19 of the svg2hw redesign, the logo: bold, solid, readable small.

Round 18 feedback: mostly trash. A logo must not have small details, it has to look good small:
no dotted backgrounds, no putting the name in a car with wheels, no unfilled letters with thin
outlines. Don't do just anything and call it creative.
Earlier: the stacked capitals "SVG" over "2HW" are the direction; the font liked most is Martian
Mono expanded (SemiExpanded ExtraBold).

This round, every logo is solid fills only, judged at 16 and 32 px first:
- Built from shapes: capitals drawn on a coarse grid with only squares, quarter circles or
  triangles, the basic shapes of the level editor. "SVG" over "2HW" is a 17 by 11 grid.
- Martian, bolder: the font as one solid mass: fused lines, knocked out of lime, a diagonal
  color split, very angular letters (glyphs.json "chunky", simplified within 110 font units).
"""
import json, math, pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:'Bricolage Grotesque',sans-serif;-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:72px;padding:64px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:860px;line-height:1.5}}
.group h2{{margin:0 0 6px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.group>p{{margin:0 0 24px;color:{MUTE};font-size:16px;max-width:900px;line-height:1.5}}
.grid{{display:grid;grid-template-columns:repeat(4,350px);gap:20px}}
.card{{background:{BG};display:flex;flex-direction:column}}
.small{{display:flex;align-items:center;justify-content:center;gap:28px;height:110px}}
.stage{{height:250px;display:flex;align-items:center;justify-content:center;font-size:96px}}
.foot{{padding:0 20px 20px}}
.foot .num{{font-size:15px;font-weight:700;color:{MUTE}}}
.foot .num small{{display:block;font-size:12px;font-weight:500;color:{FAINT};margin-top:3px;line-height:1.4}}
"""


def svg(body, view, height, unit='px'):
    x0, y0, w, h = view
    width = height * w / h
    return f'<svg viewBox="{x0} {y0} {w} {h}" style="width:{width:.2f}{unit};height:{height}{unit};flex:none" aria-hidden="true">{body}</svg>'


def square_view(view, pad):
    x0, y0, w, h = view
    side = max(w, h) + 2 * pad
    return (x0 + w / 2 - side / 2, y0 + h / 2 - side / 2, side, side)


# Built from shapes.
CELL = 100
CORNERS = {'tl': (0, 0), 'tr': (1, 0), 'br': (1, 1), 'bl': (0, 1)}
OPPOSITE = {'tl': 'br', 'tr': 'bl', 'br': 'tl', 'bl': 'tr'}
# Letters on a 3 by 5 grid. '#' full, '.' empty; a b c d are quarter circles rounded at the
# top-left, top-right, bottom-right and bottom-left corner; 1 2 3 4 are triangles that cut off
# the same corners.
ROUND = dict(zip('abcd', ['tl', 'tr', 'br', 'bl']))
TRI = dict(zip('1234', ['tl', 'tr', 'br', 'bl']))
ROUNDED = {
    'S': ['a###b', '#....', 'd###b', '....#', 'd###c'],
    'V': ['#...#', '#...#', '#...#', 'd#.#c', '.d#c.'],
    'G': ['a###b', '#....', '#.###', '#...#', 'd###c'],
    '2': ['a###b', '....#', 'a###c', '#....', '#####'],
    'H': ['#...#', '#...#', '#####', '#...#', '#...#'],
    'W': ['#...#', '#...#', '#.#.#', '#####', 'dc.dc'],
}
LETTERS = {
    'round': ROUNDED,
    # The angle set: each quarter circle becomes a triangle cutting the same corner.
    'angle': {ch: [row.translate(str.maketrans('abcd', '1234')) for row in rows] for ch, rows in ROUNDED.items()},
    # The square set: every cell full, the V stepping down like pixels.
    'square': {ch: [row.translate(str.maketrans('abcd', '####')) for row in rows] for ch, rows in ROUNDED.items()},
}
LETTERS['square']['V'] = ['#...#', '#...#', '#...#', '.#.#.', '..#..']
LETTERS['square']['W'] = ['#...#', '#...#', '#.#.#', '#####', '##.##']


def corner(k, x, y):
    cx, cy = CORNERS[k]
    return (x + cx * CELL, y + cy * CELL)


def cell(kind, x, y, fill):
    if kind == '#':
        return f'<rect x="{x}" y="{y}" width="{CELL}" height="{CELL}" fill="{fill}" stroke="{fill}" stroke-width="8"/>'
    if kind in ROUND:
        k = ROUND[kind]
        center = corner(OPPOSITE[k], x, y)
        others = [corner(o, x, y) for o in CORNERS if o not in (k, OPPOSITE[k])]
        p1, p2 = others
        a1 = math.atan2(p1[1] - center[1], p1[0] - center[0])
        ak = math.atan2(corner(k, x, y)[1] - center[1], corner(k, x, y)[0] - center[0])
        sweep = 1 if abs(math.remainder(a1 + math.pi / 4 - ak, 2 * math.pi)) < .1 else 0
        return f'<path d="M{center[0]} {center[1]}L{p1[0]} {p1[1]}A{CELL} {CELL} 0 0 {sweep} {p2[0]} {p2[1]}Z" fill="{fill}" stroke="{fill}" stroke-width="8"/>'
    if kind in TRI:
        k = TRI[kind]
        pts = [corner(o, x, y) for o in CORNERS if o != k]
        return f'<polygon points="{" ".join(f"{a},{b}" for a, b in pts)}" fill="{fill}" stroke="{fill}" stroke-width="8"/>'
    return ''


def grid_block(style, color=lambda ch: INK):
    """SVG over 2HW: three letters of 5 by 5 cells with 1 cell between them, two rows with 1 cell between."""
    out = ''
    for r, word in enumerate(['SVG', '2HW']):
        for i, ch in enumerate(word):
            for gy, row in enumerate(LETTERS[style][ch]):
                for gx, kind in enumerate(row):
                    out += cell(kind, (i * 6 + gx) * CELL, (r * 6 + gy) * CELL, color(ch))
    return out


GRID_VIEW = (0, 0, 17 * CELL, 11 * CELL)
lime2 = lambda ch: LIME if ch == '2' else INK

# Martian, bolder.
DATA = json.load(open('glyphs.json'))
G = DATA['glyphs']
ADV, CAP = DATA['advance'], DATA['cap']


def martian_block(fill=lime2, gap=200, kind='d', size_view=True):
    out = ''
    for r, word in enumerate(['SVG', '2HW']):
        for i, ch in enumerate(word):
            out += f'<path transform="translate({i * ADV} {CAP + r * (CAP + gap)})" d="{G[ch][kind]}" fill="{fill(ch)}"/>'
    return out, (0, 0, 3 * ADV, 2 * CAP + gap)


LOGOS = []


def add(group, name, body, view, note, pad):
    LOGOS.append((group, name, body, view, note, pad))


GR = 'Built from shapes'
add(GR, 'Squares', grid_block('square', lime2), GRID_VIEW, 'Only squares, like pixels. The sharpest at 16 px.', 50)
add(GR, 'Squares and quarter circles', grid_block('round', lime2), GRID_VIEW, 'Rounded corners from quarter circles. Softer, closer to the app\'s round buttons.', 50)
add(GR, 'Squares and triangles', grid_block('angle', lime2), GRID_VIEW, 'Cut corners from triangles. Angular, like polygons in the editor.', 50)
add(GR, 'Rounded, no lime', grid_block('round'), GRID_VIEW, 'The rounded set in ink only.', 50)
LIME_TILE = f'<rect x="-100" y="-100" width="{19 * CELL}" height="{13 * CELL}" rx="90" fill="{LIME}"/>'
add(GR, 'Rounded on lime', LIME_TILE + grid_block('round', lambda ch: BG), (-100, -100, 1900, 1300), 'Dark letters on a lime block. The strongest favicon.', 0)
add(GR, 'Squares on lime', LIME_TILE + grid_block('square', lambda ch: BG), (-100, -100, 1900, 1300), 'The pixel set on lime.', 0)

GR = 'Martian, bolder'
b, v = martian_block(gap=40)
add(GR, 'Fused', b, v, 'The two lines pushed together into one solid block.', 60)
b, v = martian_block(fill=lambda ch: INK, gap=40)
add(GR, 'Fused, ink', b, v, 'The same in ink only.', 60)
b, v = martian_block(fill=lambda ch: '#000', gap=40)
x0, y0, w, h = v
KNOCK = (f'<defs><mask id="knock"><rect x="-140" y="-140" width="{w + 280}" height="{h + 280}" fill="#fff"/>{b.replace("#000", "#000")}</mask></defs>'
         f'<rect x="-140" y="-140" width="{w + 280}" height="{h + 280}" rx="60" fill="{LIME}" mask="url(#knock)"/>')
add(GR, 'Cut out of lime', KNOCK, (-140, -140, w + 280, h + 280), 'The letters cut out of a lime block: the page shows through.', 0)
b_ink, v = martian_block(fill=lambda ch: INK, gap=40)
b_lime, _ = martian_block(fill=lambda ch: LIME, gap=40)
x0, y0, w, h = v
SPLIT = (f'<defs><clipPath id="up"><polygon points="-50,-50 {w + 50},-50 {w + 50},{h * .18} -50,{h * .82}"/></clipPath>'
         f'<clipPath id="down"><polygon points="-50,{h * .82} {w + 50},{h * .18} {w + 50},{h + 50} -50,{h + 50}"/></clipPath></defs>'
         f'<g clip-path="url(#up)">{b_ink}</g><g clip-path="url(#down)">{b_lime}</g>')
add(GR, 'Diagonal', SPLIT, v, 'Ink turning into lime along one diagonal through the block.', 60)
b, v = martian_block(gap=120, kind='chunky')
add(GR, 'Angular', b, v, 'The letters cut into a few straight edges: polygons, the way the game draws them.', 60)
b, v = martian_block(fill=lambda ch: INK if ch in 'SVG' else LIME, gap=40)
add(GR, 'Lime second line', b, v, 'Fused, with 2HW in lime: in, then out.', 60)

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'
INTROS = {
    'Built from shapes': 'Capitals drawn on a coarse grid with only basic shapes, the kind the level editor is made of. Each letter is 5 by 5 cells, the whole block 17 by 11, so it stays sharp as a favicon.',
    'Martian, bolder': 'Martian Mono expanded as one solid mass. No outlines, no small parts.',
}

sections, current, n = '', None, 0
for group, name, body, view, note, pad in LOGOS:
    if group != current:
        if current:
            sections += '</div></section>'
        sections += f'<section class="group"><h2>{group}</h2><p>{INTROS[group]}</p><div class="grid">'
        current = group
    n += 1
    fav = square_view(view, pad)
    smalls = ''.join(svg(body, fav, s) for s in (64, 32, 16))
    sections += (f'<div class="card"><div class="small">{smalls}</div><div class="stage">{svg(body, view, 1.9, "em")}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}<small>{note}</small></span></div></div>')
sections += '</div></section>'

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 19</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 19</h1><p>{n} logos, solid fills only. Each card starts small (64, 32 and 16 px, how it shows as an icon and in a tab), then large.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
