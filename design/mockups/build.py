"""Writes out/index.html: round 20 of the svg2hw redesign, the logo: the rounded grid capitals, square.

Round 19 feedback: try 2 (squares and quarter circles) but with a better V and W (they look
strange), make the whole "SVG" over "2HW" block a square (it was wider than tall), and keep the
spacing between letters the same on the x and y axis.
Square with equal gaps: letters w wide and h tall with a gap g need 3w + 2g = 2h + g. Here
w = 5, h = 8, g = 1: a 17 by 17 block. This round compares V and W drawings on that grid.
Rounds 1 to 19 are in git history; glyphs.json (Martian Mono outlines) is from round 18 and 19.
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
# the same corners; u is a half disc (a rounded tip) and v a triangle pointing down (a sharp tip).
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
    if kind == 'u':  # a half disc hanging from the top edge: a rounded tip
        r = CELL / 2
        return f'<path d="M{x} {y}H{x + CELL}V{y + r}A{r} {r} 0 0 1 {x} {y + r}Z" fill="{fill}" stroke="{fill}" stroke-width="8"/>'
    if kind == 'v':  # a triangle pointing down: a sharp tip
        return f'<polygon points="{x},{y} {x + CELL},{y} {x + CELL / 2},{y + CELL}" fill="{fill}" stroke="{fill}" stroke-width="8" stroke-linejoin="round"/>'
    if kind in TRI:
        k = TRI[kind]
        pts = [corner(o, x, y) for o in CORNERS if o != k]
        return f'<polygon points="{" ".join(f"{a},{b}" for a, b in pts)}" fill="{fill}" stroke="{fill}" stroke-width="8"/>'
    return ''


def grid_block(letters, color=lambda ch: INK, gap=1):
    """SVG over 2HW: letters on a grid with the same gap between letters and between the lines."""
    w, h = len(letters['S'][0]), len(letters['S'])
    out = ''
    for r, word in enumerate(['SVG', '2HW']):
        for i, ch in enumerate(word):
            for gy, row in enumerate(letters[ch]):
                for gx, kind in enumerate(row):
                    out += cell(kind, (i * (w + gap) + gx) * CELL, (r * (h + gap) + gy) * CELL, color(ch))
    side_w, side_h = (3 * w + 2 * gap) * CELL, (2 * h + gap) * CELL
    return out, (0, 0, side_w, side_h)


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


TALL = {
    'S': ['a###b', '#....', '#....', 'd###b', '....#', '....#', '....#', 'd###c'],
    'G': ['a###b', '#....', '#....', '#.###', '#...#', '#...#', '#...#', 'd###c'],
    '2': ['a###b', '....#', '....#', 'a###c', '#....', '#....', '#....', '#####'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#', '#...#'],
}
STEM = '#...#'
VW = {
    'Tapered': ({'V': [STEM] * 4 + ['d#.#c', '.#.#.', '.d#c.', '..u..']},
                {'W': [STEM] * 2 + ['#.#.#'] * 5 + ['d###c']},
                'V narrows over its lower half to a rounded tip. W is two Us joined, its middle stem rising from the bottom.'),
    'Pointed': ({'V': [STEM] * 4 + ['4#.#3', '.#.#.', '.4#3.', '..v..']},
                {'W': [STEM] * 2 + ['#.#.#'] * 5 + ['4###3']},
                'The same with the bottom corners cut by triangles instead of rounded: V comes to a point.'),
    'Long taper': ({'V': [STEM] * 3 + ['d#.#c', '.#.#.', '.#.#.', '.d#c.', '..u..']},
                   {'W': [STEM] * 3 + ['#.#.#'] * 4 + ['dc.dc']},
                   'V narrows from higher up, with a longer neck. W with two rounded feet and a shorter middle stem.'),
}


def letters_with(extra):
    out = dict(TALL)
    for part in extra:
        out.update(part)
    return out


LOGOS_SETS = {name: letters_with(parts[:2]) for name, parts in VW.items()}
GR = 'V and W'
for name, parts in VW.items():
    body, view = grid_block(LOGOS_SETS[name], lime2)
    add(GR, name, body, view, parts[2], 90)

GR = 'Color'
body, view = grid_block(LOGOS_SETS['Tapered'])
add(GR, 'Ink only', body, view, 'Tapered, no lime.', 90)
body, view = grid_block(LOGOS_SETS['Tapered'], lambda ch: INK if ch in 'SVG' else LIME)
add(GR, 'Lime second line', body, view, 'Tapered, 2HW in lime.', 90)
body, view = grid_block(LOGOS_SETS['Tapered'], lambda ch: BG)
TILE = f'<rect x="-200" y="-200" width="{view[2] + 400}" height="{view[3] + 400}" rx="260" fill="{LIME}"/>'
add(GR, 'On lime', TILE + body, (-200, -200, view[2] + 400, view[3] + 400), 'Tapered, dark letters on a lime square.', 0)
body, view = grid_block(LOGOS_SETS['Tapered'], lime2)
TILE = f'<rect x="-200" y="-200" width="{view[2] + 400}" height="{view[3] + 400}" rx="260" fill="{RAISED}"/>'
add(GR, 'On raised', TILE + body, (-200, -200, view[2] + 400, view[3] + 400), 'Tapered on the raised color, lime 2.', 0)

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'
INTROS = {
    'V and W': 'Squares and quarter circles on a 17 by 17 grid: letters 5 by 8 cells, one cell between letters and between the lines. Three ways to draw V and W.',
    'Color': 'The first V and W in other colors.',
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
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 20</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 20</h1><p>{n} logos, solid fills only. Each card starts small (64, 32 and 16 px, how it shows as an icon and in a tab), then large.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
