"""Writes out/index.html: round 21 of the svg2hw redesign, the logo: one small typeface.

Round 20 feedback: V is still very strange; all letters must look like they came from the same
font, not letters in different styles. Round 20 built letters from grid cells and gave V and W
their own tips and notches, so they did not match S, G, 2 and H.
This round draws the six letters as one monoline typeface with fixed rules: one stroke width
(1 unit) everywhere, every 90 degree turn the same corner, V and W made of stems that turn into
diagonals at the same angle and meet at a point. Three styles, each consistent with itself:
round corners with sharp points, everything round, everything sharp.
Still a square block: letters 5 by 8 units, 1 unit between letters and between the lines,
17 by 17 in all.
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


U = 100  # one unit; the stroke is one unit wide
TIP = 7.2  # V and W tips: with a sharp join the point lands on the baseline (8)


def turn(p0, p, p1, r):
    """A rounded 90 degree turn at p: the line stops r before p and arcs to r after it."""
    def towards(q):
        dx, dy = q[0] - p[0], q[1] - p[1]
        n = math.hypot(dx, dy)
        return (p[0] + dx / n * r, p[1] + dy / n * r)
    a, b = towards(p0), towards(p1)
    cross = (p[0] - p0[0]) * (p1[1] - p[1]) - (p[1] - p0[1]) * (p1[0] - p[0])
    return f'L{a[0] * U:.1f} {a[1] * U:.1f}A{r * U} {r * U} 0 0 {1 if cross > 0 else 0} {b[0] * U:.1f} {b[1] * U:.1f}'


def line(points, r):
    """A centerline through points; right-angle turns get radius r (0 keeps them sharp)."""
    d = f'M{points[0][0] * U} {points[0][1] * U}'
    for i in range(1, len(points) - 1):
        p0, p, p1 = points[i - 1], points[i], points[i + 1]
        square = abs((p[0] - p0[0]) * (p1[0] - p[0]) + (p[1] - p0[1]) * (p1[1] - p[1])) < 1e-9
        d += turn(p0, p, p1, r) if r and square else f'L{p[0] * U} {p[1] * U}'
    return d + f'L{points[-1][0] * U} {points[-1][1] * U}'


def centerlines(tip):
    """Each letter's strokes on a 5 by 8 box; terminals end flat on the box's edge."""
    v_stem = tip - 2.4  # V's diagonals have the same angle as W's: 1 across for 1.2 down
    return {
        'S': [[(5, .5), (.5, .5), (.5, 3.5), (4.5, 3.5), (4.5, 7.5), (0, 7.5)]],
        'V': [[(.5, 0), (.5, v_stem), (2.5, tip), (4.5, v_stem), (4.5, 0)]],
        'G': [[(5, .5), (.5, .5), (.5, 7.5), (4.5, 7.5), (4.5, 3.5), (2.5, 3.5)]],
        '2': [[(0, .5), (4.5, .5), (4.5, 3.5), (.5, 3.5), (.5, 7.5), (5, 7.5)]],
        'H': [[(.5, 0), (.5, 8)], [(4.5, 0), (4.5, 8)], [(.5, 3.5), (4.5, 3.5)]],
        'W': [[(.5, 0), (.5, tip - 1.2), (1.5, tip), (2.5, tip - 1.2), (3.5, tip), (4.5, tip - 1.2), (4.5, 0)],
              [(2.5, tip - 1.2), (2.5, 3)]],
    }


STYLES = {
    'Round corners, sharp points': dict(r=1, join='miter', tip=TIP,
                                        note='Every turn in S, G and 2 is rounded the same way; V and W meet in sharp points.'),
    'All round': dict(r=1, join='round', tip=7.5,
                      note='The same turns, and every join rounded too, including the points of V and W.'),
    'All sharp': dict(r=0, join='miter', tip=TIP,
                      note='No curves at all: square turns and sharp points.'),
}


def type_block(style, color=lambda ch: INK):
    st = STYLES[style]
    letters = centerlines(st['tip'])
    out = ''
    for r, word in enumerate(['SVG', '2HW']):
        for i, ch in enumerate(word):
            d = ''.join(line(pts, st['r']) for pts in letters[ch])
            out += (f'<path transform="translate({i * 6 * U} {r * 9 * U})" d="{d}" fill="none" stroke="{color(ch)}" '
                    f'stroke-width="{U}" stroke-linejoin="{st["join"]}" stroke-linecap="butt" stroke-miterlimit="8"/>')
    return out, (0, 0, 17 * U, 17 * U)


GR = 'One typeface, three styles'
for name, st in STYLES.items():
    body, view = type_block(name, lime2)
    add(GR, name, body, view, st['note'], 120)

GR = 'On lime'
for name in STYLES:
    body, view = type_block(name, lambda ch: BG)
    tile = f'<rect x="-250" y="-250" width="{view[2] + 500}" height="{view[3] + 500}" rx="300" fill="{LIME}"/>'
    add(GR, name, tile + body, (-250, -250, view[2] + 500, view[3] + 500), 'The same letters, dark on a lime square.', 0)

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'
INTROS = {
    'One typeface, three styles': 'The six letters drawn with one stroke width and one set of rules. V and W are stems that turn into diagonals at the same angle and meet in a point. 17 by 17, with the same gap between letters and between the lines.',
    'On lime': 'Each style dark on lime, as an app icon.',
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
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 21</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 21</h1><p>{n} logos, solid fills only. Each card starts small (64, 32 and 16 px, how it shows as an icon and in a tab), then large.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
