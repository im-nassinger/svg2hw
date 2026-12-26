"""Writes out/index.html: round 23 of the svg2hw redesign, the logo: monospaced fonts in columns.

Round 22 feedback: the (condensed, edge-to-edge) fonts look strange, and letters such as V and H
don't line up horizontally. Round 22 spaced letters edge to edge and scaled each line, which broke
the columns. The stacked capitals liked in rounds 15 to 17 were monospaced, where columns line up.
This round: monospaced fonts only, each letter centered in its column so S V G sit over 2 H W.
Rules: one font; block square; the gap between columns (each as wide as the widest letter, so
nothing overflows) equals the gap between the lines; solid and bold; lime 2.
Round 23 feedback (2, 3): the horizontal and vertical gaps differ, even with the line gap set to
the average letter gap. Equal gaps everywhere need equal letter widths, so each letter is now
scaled horizontally to the column width; fonts whose letters change past 80 to 115%, or differ
by more than 20% from each other, are left out.
fonts.json: outlines from a fontTools script (session scratchpad, not in the repo).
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


FONT_DATA = json.load(open('fonts.json'))
GAP_MIN = .12


GAP = .14


def font_block(font, color=lime2):
    """The six letters in a 3 by 2 grid, each fitted to the same width; returns body, view, scales.

    Every letter is scaled horizontally to the column width m, so every gap is exactly g, across
    and down. Square: 3m + 2g = 2h + g, so m = (2h - g) / 3.
    """
    gl = font['glyphs']
    h = font['cap']
    g = GAP * h
    m = (2 * h - g) / 3
    scales = {ch: m / gl[ch]['w'] for ch in 'SVG2HW'}
    out = ''
    for r, row in enumerate(['SVG', '2HW']):
        for i, ch in enumerate(row):
            x = i * (m + g)
            y = r * (h + g) + h - gl[ch]['base']
            out += f'<path transform="translate({x:.1f} {y:.1f}) scale({scales[ch]:.3f} 1)" d="{gl[ch]["d"]}" fill="{color(ch)}"/>'
    side = 2 * h + g
    return out, (0, 0, side, side), scales


GR = 'Monospaced, in columns'
for font in FONT_DATA:
    body, view, scales = font_block(font)
    low, high = min(scales.values()), max(scales.values())
    # Past these, letters look visibly squeezed, stretched, or unlike each other.
    if low < .8 or high > 1.15 or high / low > 1.2:
        continue
    note = f'{font["note"]} Letters fitted to {low * 100:.0f} to {high * 100:.0f}% of their width.'
    add(GR, font['family'], body, view, note, view[2] * .07)

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'
INTROS = {
    'Monospaced, in columns': 'Every letter centered in its column, so S, V, G line up over 2, H, W. The gap between the lines is the gap between letters. Square, lime 2.',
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
    sections += (f'<div class="card"><div class="small">{smalls}</div><div class="stage">{svg(body, (view[0] - pad, view[1] - pad, view[2] + 2 * pad, view[3] + 2 * pad), 1.9, "em")}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}<small>{note}</small></span></div></div>')
sections += '</div></section>'

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 23</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 23</h1><p>{n} logos, solid fills only. Each card starts small (64, 32 and 16 px, how it shows as an icon and in a tab), then large.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
