"""Writes out/index.html: round 15 of the svg2hw redesign, the logo, third try.

Round 14 feedback (22 logos): 1 Lime two looks ok; 4 Stacked ("svg" over "2hw") looks good but
maybe in a monospaced font; 12 Shape set (square, circle, triangle, faint square) looks ok.
This round: variations of those three and mixes of them.

Each logo is written in em units, so the same HTML shows large (64 px) and at the app corner's
size (21 px); the favicon is its own 32 by 32 SVG.
"""
import pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'
BRIC = "'Bricolage Grotesque',sans-serif"
MONOS = {
    'JetBrains Mono': "'JetBrains Mono',monospace",
    'Space Mono': "'Space Mono',monospace",
    'IBM Plex Mono': "'IBM Plex Mono',monospace",
    'Martian Mono': "'Martian Mono',monospace",
    'DM Mono': "'DM Mono',monospace",
}
JB = MONOS['JetBrains Mono']

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:{BRIC};-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:72px;padding:64px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:820px;line-height:1.5}}
.group h2{{margin:0 0 24px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.grid{{display:grid;grid-template-columns:repeat(3,460px);gap:24px}}
.card{{background:{BG};display:flex;flex-direction:column}}
.stage{{height:250px;display:flex;align-items:center;justify-content:center;font-size:64px}}
.foot{{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 24px 22px;min-height:60px}}
.foot .num{{font-size:15px;font-weight:700;color:{MUTE}}}
.foot .num small{{display:block;font-size:12px;font-weight:500;color:{FAINT};margin-top:2px}}
.corner{{font-size:21px;display:flex;align-items:center}}
.favs{{display:flex;align-items:center;gap:14px}}
.logo{{display:inline-flex;align-items:center;font-weight:800;letter-spacing:-.03em;line-height:1;white-space:nowrap}}
.lime{{color:{LIME}}}.faint{{color:{FAINT}}}.mute{{color:{MUTE}}}
"""


def icon(body):
    """A favicon drawn on a 32 by 32 grid, shown at 32 and 16 px."""
    return ''.join(f'<svg viewBox="0 0 32 32" width="{s}" height="{s}" aria-hidden="true">{body}</svg>' for s in (32, 16))


def text(x, y, s, size, weight=800, fill=INK, font=BRIC, spacing='-0.04em', anchor='middle'):
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
            f'letter-spacing="{spacing}" style="font-family:{font}">{s}</text>')


def em_svg(body, w=1.3, h=1.3):
    return f'<svg viewBox="0 0 32 32" style="width:{w}em;height:{h}em;flex:none" aria-hidden="true">{body}</svg>'


def word(two='lime', font=BRIC, weight=800, spacing='-.03em', size='1em', svg='', hw=''):
    """svg2hw on one line; two is the class of the 2."""
    return (f'<span class="logo" style="font-family:{font};font-weight:{weight};letter-spacing:{spacing};font-size:{size}">'
            f'<span class="{svg}">svg</span><span class="{two}">2</span><span class="{hw}">hw</span></span>')


def stacked(font, weight=700, two='lime', size='.78em', top='', spacing='0', leading='.9'):
    """svg over 2hw: in a monospaced font the two lines are the same width, a 3 by 2 grid of letters."""
    return (f'<span class="logo" style="flex-direction:column;align-items:flex-start;font-family:{font};font-weight:{weight};'
            f'font-size:{size};letter-spacing:{spacing};line-height:{leading}"><span class="{top}">svg</span>'
            f'<span><span class="{two}">2</span>hw</span></span>')


def stacked_icon(font, weight=700, two=LIME, top=INK, size=13):
    return icon(text(3, 14, 'svg', size, weight, top, font, '0', 'start') + text(3, 28, '2', size, weight, two, font, '0', 'start')
                + text(3 + size * .6, 28, 'hw', size, weight, INK, font, '0', 'start'))


def two_icon(font=BRIC, fill=LIME, weight=800, size=30, y=26):
    return icon(text(16, y, '2', size, weight, fill, font))


def shapes(accent=FAINT, gap=4):
    """The shape set: square, circle, triangle and a fourth square, on a 2 by 2 grid."""
    a = (32 - gap) / 2
    b = a + gap
    r = a / 2
    return (f'<rect x="0" y="0" width="{a}" height="{a}" rx="2" fill="{INK}"/>'
            f'<circle cx="{b + r}" cy="{r}" r="{r}" fill="{INK}"/>'
            f'<path d="M0 32 L{r} {b} L{a} 32 Z" fill="{INK}"/>'
            f'<rect x="{b}" y="{b}" width="{a}" height="{a}" rx="2" fill="{accent}"/>')


def shapes_row():
    """Circle, triangle, square side by side, for a mark as long as it is tall."""
    return (f'<svg viewBox="0 0 54 16" style="width:2.6em;height:.78em;flex:none" aria-hidden="true">'
            f'<circle cx="8" cy="8" r="8" fill="{INK}"/><path d="M19 16 L27 0 L35 16 Z" fill="{INK}"/>'
            f'<rect x="38" y="0" width="16" height="16" rx="2" fill="{LIME}"/></svg>')


LOGOS = []


def add(group, name, html, fav, note=''):
    LOGOS.append((group, name, html, fav, note))


G = 'Lime two'
add(G, 'As it was', word(), two_icon(), 'Bricolage, heavy')
add(G, 'Lighter', word(weight=600, spacing='-.02em'), two_icon(weight=600), 'Bricolage, semibold')
add(G, 'Mono', word(font=JB, weight=700, spacing='-.02em', size='.82em'), two_icon(JB, weight=700, size=28, y=25), 'JetBrains Mono, bold')
add(G, 'Faint input', word(svg='faint'), two_icon(), 'Bricolage, svg in the faint color')

G = 'Stacked, monospaced'
for name, font, weight in [('JetBrains Mono', JB, 800), ('Space Mono', MONOS['Space Mono'], 700),
                           ('IBM Plex Mono', MONOS['IBM Plex Mono'], 700), ('Martian Mono', MONOS['Martian Mono'], 700),
                           ('DM Mono', MONOS['DM Mono'], 500)]:
    size = '.66em' if name == 'Martian Mono' else '.78em'
    leading = '1.02' if name == 'Martian Mono' else '.9'
    add(G, name, stacked(font, weight, size=size, leading=leading), stacked_icon(font, weight, size=11 if name == 'Martian Mono' else 13), f'{name}, lime 2')
add(G, 'Faint input', stacked(JB, 800, two='', top='faint'), stacked_icon(JB, 800, INK, FAINT), 'JetBrains Mono, svg faint, no lime')
TILE = (f'<span style="display:inline-flex;padding:.22em .26em;background:{RAISED};border-radius:.16em">'
        f'{stacked(JB, 800, size=".62em")}</span>')
add(G, 'On a tile', TILE, icon(f'<rect width="32" height="32" rx="6" fill="{RAISED}"/>' + text(5, 15, 'svg', 10, 800, INK, JB, '0', 'start')
                               + text(5, 26, '2', 10, 800, LIME, JB, '0', 'start') + text(11, 26, 'hw', 10, 800, INK, JB, '0', 'start')),
    'JetBrains Mono on the raised color')

G = 'Shape set'
add(G, 'As it was', f'<span class="logo" style="gap:.4em">{em_svg(shapes())}<span>svg2hw</span></span>', icon(shapes()), 'Faint fourth square')
add(G, 'Lime square', f'<span class="logo" style="gap:.4em">{em_svg(shapes(LIME))}<span>svg2hw</span></span>', icon(shapes(LIME)), 'The fourth square in lime')
add(G, 'In a row', f'<span class="logo" style="gap:.4em">{shapes_row()}<span>svg2hw</span></span>',
    icon(f'<circle cx="9" cy="9" r="7" fill="{INK}"/><path d="M17 16 L24 2 L31 16 Z" fill="{INK}"/><rect x="2" y="18" width="13" height="13" rx="2" fill="{LIME}"/>'),
    'Circle, triangle, lime square')

G = 'Mixes'
add(G, 'Shapes and lime two', f'<span class="logo" style="gap:.4em">{em_svg(shapes())}{word()}</span>', icon(shapes()), 'Shape set, Bricolage')
add(G, 'Shapes and stacked mono', f'<span class="logo" style="gap:.3em">{em_svg(shapes(), 1.25, 1.25)}{stacked(JB, 800, size=".78em")}</span>',
    icon(shapes()), 'Shape set beside JetBrains Mono, same height')
add(G, 'Stacked, shapes as favicon', stacked(JB, 800), icon(shapes(LIME)), 'Text in the app, the shapes only where text is too small')
add(G, 'Lime two in mono, shapes as favicon', word(font=JB, weight=700, spacing='-.02em', size='.82em'), icon(shapes(LIME)), 'JetBrains Mono')

FAMILIES = ('family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;family=JetBrains+Mono:wght@500;700;800'
            '&amp;family=Space+Mono:wght@700&amp;family=IBM+Plex+Mono:wght@700&amp;family=Martian+Mono:wght@700&amp;family=DM+Mono:wght@500')
FONTS = f'<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?{FAMILIES}&amp;display=swap" rel="stylesheet">'

sections, current, n = '', None, 0
for group, name, html, fav, note in LOGOS:
    if group != current:
        if current:
            sections += '</div></section>'
        sections += f'<section class="group"><h2>{group}</h2><div class="grid">'
        current = group
    n += 1
    sections += (f'<div class="card"><div class="stage">{html}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}<small>{note}</small></span><span class="corner">{html}</span><span class="favs">{fav}</span></div></div>')
sections += '</div></section>'

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 15</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 15</h1><p>Variations of the three you liked: the lime 2, the stacked wordmark (now in monospaced fonts, where svg and 2hw line up as a 3 by 2 grid), and the shape set, then mixes. Each card: large, the app corner's size, favicon at 32 and 16 px.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
