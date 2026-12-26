"""Writes out/index.html: round 18 of the svg2hw redesign, the logo: ideas inside the stacked capitals.

Round 17 feedback (31 versions of "SVG" over "2HW"): most look good but none impresses; be more
creative. The font they liked most: 14, Martian Mono expanded (SemiExpanded ExtraBold).
Rounds 15 to 17 only changed fonts, colors and tiles. This round keeps the stacked Martian Mono
capitals and puts an idea into them:
- Vector in, shapes out: the letters' real outlines (glyphs.json) drawn as a vector path with
  anchor points for SVG, cut into straight edges for 2HW.
- Happy Wheels: the block as a cart on wheels, rolling downhill, crashing.
- Editor: a selection box, the editor's grid, the gradient bands, the compare line.

glyphs.json comes from a fontTools script (not in the repo) run on Martian Mono SemiExpanded
ExtraBold (OFL): smooth outline, anchors, handles, and the outline simplified to straight edges
("coarse" within 55 font units, "medium" within 28; "markers" within 80, the key points shown as anchors).
"""
import json, pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'
DATA = json.load(open('glyphs.json'))
G = DATA['glyphs']
ADV, CAP, GAP = DATA['advance'], DATA['cap'], 200
W, H = 3 * ADV, 2 * CAP + GAP
ROWS = ['SVG', '2HW']

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:'Bricolage Grotesque',sans-serif;-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:72px;padding:64px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:860px;line-height:1.5}}
.group h2{{margin:0 0 6px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.group>p{{margin:0 0 24px;color:{MUTE};font-size:16px;max-width:900px;line-height:1.5}}
.grid{{display:grid;grid-template-columns:repeat(3,470px);gap:20px}}
.card{{background:{BG};display:flex;flex-direction:column}}
.stage{{height:340px;display:flex;align-items:center;justify-content:center;font-size:110px}}
.foot{{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:0 20px 20px}}
.foot .num{{font-size:15px;font-weight:700;color:{MUTE}}}
.foot .num small{{display:block;font-size:12px;font-weight:500;color:{FAINT};margin-top:3px;max-width:230px;line-height:1.4}}
.sm{{display:flex;align-items:center;gap:18px}}
.corner{{font-size:21px;display:flex;align-items:center}}
.favs{{display:flex;align-items:center;gap:10px}}
"""


def at(i, row):
    return f'translate({i * ADV} {CAP + row * (CAP + GAP)})'


def solid(ch, fill):
    return f'<path d="{G[ch]["d"]}" fill="{fill}"/>'


def facet(ch, fill, level='coarse'):
    return f'<path d="{G[ch][level]}" fill="{fill}"/>'


def dots(ch, color, level='coarse', r=16):
    return ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>' for x, y in G[ch][level + 'Pts'])


def outline(ch, color, width=14):
    return f'<path d="{G[ch]["d"]}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round"/>'


def anchors(ch, color, handle=MUTE, size=56):
    """The glyph as a selected vector path: a thin outline with square anchor points on its key points."""
    out = outline(ch, color, 16)
    s = size / 2
    out += ''.join(f'<rect x="{x - s}" y="{y - s}" width="{size}" height="{size}" fill="{BG}" stroke="{color}" stroke-width="12"/>' for x, y in G[ch]['markers'])
    return out


def block(draw):
    """draw(ch, row, col) returns the SVG for one letter; the block is SVG over 2HW."""
    return ''.join(f'<g transform="{at(i, r)}">{draw(ch, r, i)}</g>' for r, row in enumerate(ROWS) for i, ch in enumerate(row))


def lime_two(ch, fill=INK):
    return LIME if ch == '2' else fill


def svg_el(body, view, height_em=1.5, pad=40):
    x0, y0, w, h = view
    width = height_em * w / h
    return (f'<svg viewBox="{x0 - pad} {y0 - pad} {w + 2 * pad} {h + 2 * pad}" style="width:{width:.3f}em;height:{height_em}em;flex:none;overflow:visible" aria-hidden="true">{body}</svg>')


def icon(body, view, pad=60):
    x0, y0, w, h = view
    side = max(w, h) + 2 * pad
    cx, cy = x0 + w / 2, y0 + h / 2
    box = f'{cx - side / 2} {cy - side / 2} {side} {side}'
    return ''.join(f'<svg viewBox="{box}" width="{s}" height="{s}" aria-hidden="true">{body}</svg>' for s in (32, 16))


BLOCK = (0, 0, W, H)
LOGOS = []


def add(group, name, body, note, view=BLOCK, fav_body=None, fav_view=None, height=1.5):
    LOGOS.append((group, name, svg_el(body, view, height), icon(fav_body or body, fav_view or view), note))


# Vector in, shapes out.
GR = 'Vector in, shapes out'
add(GR, 'Path to polygons', block(lambda ch, r, i: anchors(ch, INK) if r == 0 else facet(ch, lime_two(ch))),
    'SVG is a selected vector path with its anchor points. 2HW is the same letters cut into straight edges, what the game gets.',
    fav_body=block(lambda ch, r, i: outline(ch, INK, 40) if r == 0 else facet(ch, lime_two(ch))))
add(GR, 'Path to lime polygons', block(lambda ch, r, i: anchors(ch, MUTE, FAINT) if r == 0 else facet(ch, LIME)),
    'The vector in muted gray, the output all lime.',
    fav_body=block(lambda ch, r, i: outline(ch, MUTE, 40) if r == 0 else facet(ch, LIME)))
add(GR, 'Polygons with corners', block(lambda ch, r, i: solid(ch, INK) if r == 0 else facet(ch, lime_two(ch)) + dots(ch, LIME if ch != '2' else INK, r=18)),
    'SVG smooth and solid. 2HW cut into straight edges, every corner marked with a point.')
add(GR, 'Low-poly', block(lambda ch, r, i: facet(ch, lime_two(ch))),
    'Every letter cut into straight edges. Looks like the font until you look closely.')
add(GR, 'Smooth to sharp', block(lambda ch, r, i: solid(ch, INK) if r == 0 else facet(ch, lime_two(ch))),
    'Only the second line cut into straight edges: smooth in, sharp out. Quiet, the idea is there for whoever notices.')
add(GR, 'Outline to solid', block(lambda ch, r, i: outline(ch, INK, 22) if r == 0 else solid(ch, lime_two(ch))),
    'No handles: SVG as a thin path, 2HW filled.',
    fav_body=block(lambda ch, r, i: outline(ch, INK, 50) if r == 0 else solid(ch, lime_two(ch))))

# Happy Wheels.
GR = 'Happy Wheels'
PAD_X, PAD_Y, WR = 150, 140, 230


def cart(fill, letters):
    """The block as a vehicle body with two wheels under it."""
    x0, y0, x1, y1 = -PAD_X, -PAD_Y, W + PAD_X, H + PAD_Y
    body = f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="70" fill="{fill}"/>' + letters
    wheel = LIME if fill == INK else INK
    for cx in (x0 + 380, x1 - 380):
        body += f'<circle cx="{cx}" cy="{y1 + WR * .55}" r="{WR}" fill="{wheel}"/><circle cx="{cx}" cy="{y1 + WR * .55}" r="{WR * .4}" fill="{BG}"/>'
    return body, (x0, y0, x1 - x0, y1 - y0 + WR * 1.6)


b, v = cart(RAISED, block(lambda ch, r, i: solid(ch, lime_two(ch))))
add(GR, 'Cart', b, 'The block is the body, two wheels under it. A Happy Wheels vehicle made of the name.', v, height=1.7)
b, v = cart(LIME, block(lambda ch, r, i: solid(ch, BG)))
add(GR, 'Lime cart', b, 'Dark letters on a lime body, ink wheels.', v, height=1.7)
b, v = cart(RAISED, block(lambda ch, r, i: anchors(ch, INK) if r == 0 else facet(ch, lime_two(ch))))
add(GR, 'Vector cart', b, 'The cart carrying the conversion: path on top, polygons below.', v, height=1.7,
    fav_body=cart(RAISED, block(lambda ch, r, i: outline(ch, INK, 40) if r == 0 else facet(ch, lime_two(ch))))[0])


def downhill():
    body, _ = cart(RAISED, block(lambda ch, r, i: solid(ch, lime_two(ch))))
    ground_y = H + PAD_Y + WR * 1.55
    body = (f'<g transform="rotate(-14 {W / 2} {ground_y})">{body}'
            f'<path d="M{-PAD_X - 700} {ground_y + 20} L{W + PAD_X + 700} {ground_y + 20}" stroke="{FAINT}" stroke-width="44" stroke-linecap="round"/></g>')
    return body, (-PAD_X - 650, -PAD_Y - 560, W + 2 * PAD_X + 1300, H + PAD_Y * 2 + WR * 1.6 + 950)


b, v = downhill()
add(GR, 'Downhill', b, 'The cart rolling down a slope. The game in one picture.', v, height=1.9)
TUMBLE = [(0, 0, 0), (0, 0, 0), (0, 0, 0), (-5, 0, 0), (9, 30, 20), (32, 130, 90)]


def tumble(ch, r, i):
    a, dx, dy = TUMBLE[r * 3 + i]
    return f'<g transform="rotate({a} {ADV / 2} {-CAP / 2}) translate({dx} {dy})">{solid(ch, lime_two(ch))}</g>'


add(GR, 'Crash', block(tumble), 'SVG stands, 2HW starts to fall over: the ragdoll humor, kept small.')

# Editor.
GR = 'Editor'


def selection(body, color=LIME):
    x0, y0, x1, y1 = -110, -110, W + 110, H + 110
    s = 70
    handles = ''.join(f'<rect x="{x - s / 2}" y="{y - s / 2}" width="{s}" height="{s}" fill="{BG}" stroke="{color}" stroke-width="16"/>'
                      for x in (x0, (x0 + x1) / 2, x1) for y in (y0, (y0 + y1) / 2, y1) if not (x == (x0 + x1) / 2 and y == (y0 + y1) / 2))
    return (f'{body}<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{color}" stroke-width="10"/>{handles}',
            (x0 - 40, y0 - 40, x1 - x0 + 80, y1 - y0 + 80))


b, v = selection(block(lambda ch, r, i: solid(ch, INK)))
add(GR, 'Selected', b, 'The block as a selected object in the editor: a lime box with handles. What you get after pasting.', v)
b, v = selection(block(lambda ch, r, i: solid(ch, lime_two(ch))), INK)
add(GR, 'Selected, ink box', b, 'The same with an ink box and the lime 2.', v)


def grid_behind(body):
    step = 150
    pts = ''.join(f'<circle cx="{x}" cy="{y}" r="11" fill="{FAINT}"/>' for x in range(-300, W + 301, step) for y in range(-300, H + 301, step))
    return pts + body, (-330, -330, W + 660, H + 660)


b, v = grid_behind(block(lambda ch, r, i: solid(ch, lime_two(ch))))
add(GR, 'On the grid', b, 'The block on the editor\'s dot grid.', v, fav_body=block(lambda ch, r, i: solid(ch, lime_two(ch))), fav_view=BLOCK)

BANDS = [INK, '#e4f0c4', '#d8f79a', '#cffb72', LIME]


def banded():
    """2HW filled with stepped bands, the way the tool cuts gradients; SVG solid ink."""
    clip = ''.join(f'<path transform="{at(i, 1)}" d="{G[ch]["d"]}"/>' for i, ch in enumerate('2HW'))
    top = CAP + GAP
    n = len(BANDS)
    bands = ''.join(f'<rect x="-50" y="{top + k * CAP / n - 2}" width="{W + 100}" height="{CAP / n + 4}" fill="{c}"/>' for k, c in enumerate(BANDS))
    first = ''.join(f'<g transform="{at(i, 0)}">{solid(ch, INK)}</g>' for i, ch in enumerate('SVG'))
    return f'<defs><clipPath id="bands">{clip}</clipPath></defs>{first}<g clip-path="url(#bands)">{bands}</g>'


add(GR, 'Bands', banded(), 'The second line goes from ink to lime in hard steps, the way svg2hw cuts gradients into bands.')


def compare():
    """Left of the compare line the letters are paths, right of it they are filled shapes."""
    mid = W / 2
    left = block(lambda ch, r, i: outline(ch, INK, 22))
    right = block(lambda ch, r, i: facet(ch, lime_two(ch)))
    return (f'<defs><clipPath id="cl"><rect x="-200" y="-200" width="{mid + 200}" height="{H + 400}"/></clipPath>'
            f'<clipPath id="cr"><rect x="{mid}" y="-200" width="{W}" height="{H + 400}"/></clipPath></defs>'
            f'<g clip-path="url(#cl)">{left}</g><g clip-path="url(#cr)">{right}</g>'
            f'<rect x="{mid - 9}" y="-120" width="18" height="{H + 240}" fill="{INK}"/><circle cx="{mid}" cy="{H / 2}" r="95" fill="{INK}"/>')


add(GR, 'Compare line', compare(), 'The app\'s compare line through the block: paths on the left, game shapes on the right.')

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'
INTROS = {
    'Vector in, shapes out': 'The letters\' real outlines from Martian Mono: the top line as the vector you load, the bottom line as what svg2hw turns it into.',
    'Happy Wheels': 'The block as something that rolls, crashes or falls, without borrowing any of the game\'s art.',
    'Editor': 'The block as an object in the level editor, or with the app\'s own tools on it.',
}

sections, current, n = '', None, 0
for group, name, logo, favicon, note in LOGOS:
    if group != current:
        if current:
            sections += '</div></section>'
        sections += f'<section class="group"><h2>{group}</h2><p>{INTROS[group]}</p><div class="grid">'
        current = group
    n += 1
    sections += (f'<div class="card"><div class="stage">{logo}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}<small>{note}</small></span>'
                 f'<span class="sm"><span class="corner">{logo}</span><span class="favs">{favicon}</span></span></div></div>')
sections += '</div></section>'

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 18</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 18</h1><p>The stacked capitals in Martian Mono expanded, with an idea inside, {n} ways. Each card: large, the app corner's size, favicon at 32 and 16 px.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
