"""Writes out/index.html: round 13 of the svg2hw redesign, the logo.

Round 12 (first screen): the user picked option 1, Same layout, waiting; it is built.
The app has only the wordmark "svg2hw"; the user wants a good, clean logo that makes sense.

What it can stand for: smooth vector curves become the straight-edged shapes the Happy Wheels
level editor uses, and a wheel is the game's generic symbol (no game characters or art).
Each mark is shown large, as the lockup in the app's top left corner, and as a favicon.
Rules kept: dark only, ink #f1ecf6 on #0c0a0f, no gradients, shadows or emojis.
"""
import math, pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:96px;padding:64px;max-width:1500px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:820px;line-height:1.5}}
.opt h2{{margin:0 0 8px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.opt>p{{margin:0 0 24px;color:{MUTE};font-size:16px;max-width:900px;line-height:1.5}}
.row{{display:grid;grid-template-columns:360px 1fr 300px;gap:24px}}
.cell{{background:{BG};height:300px;display:flex;align-items:center;justify-content:center;position:relative}}
.cap{{position:absolute;left:20px;bottom:16px;font-size:13px;font-weight:500;color:{FAINT}}}
.lockup{{display:flex;align-items:center;gap:10px;font-size:21px;font-weight:800;letter-spacing:-.03em}}
.lockup.big{{gap:20px;font-size:56px}}
.fav{{display:flex;flex-direction:column;gap:20px;align-items:flex-start}}
.tab{{display:flex;align-items:center;gap:10px;height:38px;padding:0 16px;border-radius:10px 10px 0 0;background:{RAISED};font-size:13px;color:{MUTE};width:220px}}
.sizes{{display:flex;align-items:flex-end;gap:20px}}
"""


def svg(body, size, view=64):
    return f'<svg viewBox="0 0 {view} {view}" width="{size}" height="{size}" aria-hidden="true">{body}</svg>'


def arc_points(cx, cy, r, a0, a1, n):
    """n straight segments along a circle from angle a0 to a1 (degrees, 0 = up, clockwise)."""
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((cx + r * math.sin(a), cy - r * math.cos(a)))
    return pts


def poly(pts):
    return ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts)


# 1. Half and half: a disc, smooth on the left, straight-edged on the right, split like the compare line.
def half_and_half(color=INK):
    facets = poly([(33.5, 6)] + arc_points(33.5, 32, 26, 0, 180, 4) + [(33.5, 58)])
    return (f'<path d="M30.5 6 A26 26 0 0 0 30.5 58 Z" fill="{color}"/>'
            f'<polygon points="{facets}" fill="{color}"/>')


# 2. Half and half as a tire: a ring, smooth on the left, straight-edged on the right.
def half_ring(color=INK):
    outer = arc_points(33.5, 32, 26, 0, 180, 5)
    inner = arc_points(33.5, 32, 15, 180, 0, 3)
    facets = poly(outer + inner)
    smooth = 'M30.5 6 A26 26 0 0 0 30.5 58 L30.5 47 A15 15 0 0 1 30.5 17 Z'
    return f'<path d="{smooth}" fill="{color}"/><polygon points="{facets}" fill="{color}"/>'


# 3. Vector wheel: a circle path with its anchor points and one pair of handles, the pen tool's picture.
def vector_wheel(color=INK):
    anchors = ''.join(f'<rect x="{x - 4}" y="{y - 4}" width="8" height="8" fill="{BG}" stroke="{color}" stroke-width="2.5"/>'
                      for x, y in [(32, 8), (56, 32), (32, 56), (8, 32)])
    handles = (f'<line x1="14" y1="8" x2="50" y2="8" stroke="{color}" stroke-width="2"/>'
               f'<circle cx="14" cy="8" r="3.5" fill="{color}"/><circle cx="50" cy="8" r="3.5" fill="{color}"/>')
    return f'<circle cx="32" cy="32" r="24" fill="none" stroke="{color}" stroke-width="4"/>{handles}{anchors}'


# 4. Low-poly wheel: an octagon tire with three spokes, a wheel the way the editor would draw it.
def low_poly_wheel(color=INK):
    outer = arc_points(32, 32, 27, 22.5, 382.5, 8)[:-1]
    inner = arc_points(32, 32, 18, 22.5, 382.5, 8)[:-1]
    path = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in outer) + 'Z M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in inner[::-1]) + 'Z'
    spokes = ''.join(f'<line x1="32" y1="32" x2="{32 + 19 * math.sin(math.radians(a)):.2f}" y2="{32 - 19 * math.cos(math.radians(a)):.2f}" stroke="{color}" stroke-width="4" stroke-linecap="round"/>'
                     for a in (0, 120, 240))
    return f'<path d="{path}" fill="{color}" fill-rule="evenodd"/>{spokes}<circle cx="32" cy="32" r="6" fill="{color}"/>'


# 5. Curve to segments: one stroke that starts as a smooth curve and ends as straight segments with points.
def curve_to_segments(color=INK):
    facets = arc_points(45, 38.5, 13, 270, 450, 3)
    smooth = 'M6 38.5 A13 13 0 0 1 32 38.5'
    line = f'<path d="{smooth} L{" L".join(f"{x:.2f} {y:.2f}" for x, y in facets)}" fill="none" stroke="{color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'
    return line


MARKS = [
    ('Half and half', half_and_half,
     'A disc, smooth on the left and straight-edged on the right, split by a thin gap like the compare line. It says curves become polygons, and it reads as a wheel.'),
    ('Half ring', half_ring,
     'The same idea as a tire: a ring, smooth on one side, faceted on the other. Lighter, more wheel-like.'),
    ('Vector wheel', vector_wheel,
     'A wheel drawn as a vector path, with anchor points and one pair of handles, like in a drawing app. Says SVG first.'),
    ('Low-poly wheel', low_poly_wheel,
     'A wheel built from straight edges: an octagon tire, three spokes and a hub. Says Happy Wheels first.'),
    ('Curve to segments', curve_to_segments,
     'One line, two bumps: the first smooth, the second made of straight segments. The conversion itself, no wheel.'),
]

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'

sections = ''
for i, (title, make, why) in enumerate(MARKS):
    mark = make()
    big = f'<div class="cell">{svg(mark, 180)}<span class="cap">Mark</span></div>'
    lockups = (f'<div class="cell" style="flex-direction:column;gap:56px">'
               f'<span class="lockup big">{svg(mark, 60)}svg2hw</span>'
               f'<span class="lockup">{svg(mark, 24)}svg2hw</span><span class="cap">With the wordmark, large and as in the app</span></div>')
    fav = (f'<div class="cell"><div class="fav"><div class="tab">{svg(mark, 16)}svg2hw</div>'
           f'<div class="sizes">{svg(mark, 32)}{svg(mark, 16)}</div></div><span class="cap">Favicon, 32 and 16 px</span></div>')
    sections += f'<section class="opt"><h2>{i + 1}. {title}</h2><p>{why}</p><div class="row">{big}{lockups}{fav}</div></section>'

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 13</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 13</h1><p>Five marks. Each one shown large, next to the wordmark (large, and at the size it has in the app's corner), and as a favicon. Pick one or more and I'll make variations, including color.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
