"""Writes out/index.html: round 16 of the svg2hw redesign, the logo: the stacked monospaced wordmark.

Round 15 feedback (18 logos): the stacked, monospaced ones ("svg" over "2hw", a 3 by 2 grid of
letters) are the direction; make about three times more versions around that design.
This round: the same design in twelve monospaced fonts, then treatments (weight, case, where
the lime goes, cursor, cells, tiles, a tall 2) in JetBrains Mono.

Each logo is written in em units, so the same HTML shows large (84 px) and at the app corner's
size (21 px); the favicon is its own 32 by 32 SVG.
"""
import pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'
BRIC = "'Bricolage Grotesque',sans-serif"


def mono(name):
    return f"'{name}',monospace"


JB = mono('JetBrains Mono')

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:{BRIC};-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:72px;padding:64px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:860px;line-height:1.5}}
.group h2{{margin:0 0 24px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.grid{{display:grid;grid-template-columns:repeat(4,350px);gap:20px}}
.card{{background:{BG};display:flex;flex-direction:column}}
.stage{{height:260px;display:flex;align-items:center;justify-content:center;font-size:84px}}
.foot{{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:0 20px 20px}}
.foot .num{{font-size:14px;font-weight:700;color:{MUTE}}}
.foot .num small{{display:block;font-size:12px;font-weight:500;color:{FAINT};margin-top:2px}}
.sm{{display:flex;align-items:center;gap:16px}}
.corner{{font-size:21px;display:flex;align-items:center}}
.favs{{display:flex;align-items:center;gap:10px}}
.logo{{display:inline-flex;flex-direction:column;align-items:flex-start;line-height:.9;white-space:nowrap}}
.lime{{color:{LIME}}}.faint{{color:{FAINT}}}.mute{{color:{MUTE}}}
"""


def stacked(font=JB, weight=800, size=.78, leading=.9, top='', two='lime', hw='', case='', spacing='0', extra=''):
    """svg over 2hw; in a monospaced font the two lines are the same width."""
    svg, out = ('SVG', 'HW') if case == 'upper' else ('svg', 'hw')
    return (f'<span class="logo" style="font-family:{font};font-weight:{weight};font-size:{size}em;line-height:{leading};letter-spacing:{spacing};{extra}">'
            f'<span class="{top}">{svg}</span><span><span class="{two}">2</span><span class="{hw}">{out}</span></span></span>')


def ftext(x, y, s, fill, font, weight, size, length=None):
    fit = f' textLength="{length}" lengthAdjust="spacingAndGlyphs"' if length else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" style="font-family:{font}"{fit}>{s}</text>'


def fav(font=JB, weight=800, top=INK, two=LIME, hw=INK, bg=None, case='', inset=3):
    """The stacked wordmark squeezed into 32 by 32: each line fitted to the same width."""
    svg, out = ('SVG', 'HW') if case == 'upper' else ('svg', 'hw')
    w = 32 - 2 * inset
    body = f'<rect width="32" height="32" rx="6" fill="{bg}"/>' if bg else ''
    body += ftext(inset, 15 - (inset - 3) / 2, svg, top, font, weight, 14, w)
    body += ftext(inset, 29 - (inset - 3), '2', two, font, weight, 14, w / 3)
    body += ftext(inset + w / 3, 29 - (inset - 3), out, hw, font, weight, 14, w * 2 / 3)
    return icon(body)


def icon(body):
    return ''.join(f'<svg viewBox="0 0 32 32" width="{s}" height="{s}" aria-hidden="true">{body}</svg>' for s in (32, 16))


LOGOS = []


def add(group, name, html, favicon, note=''):
    LOGOS.append((group, name, html, favicon, note))


G = 'Fonts'
FONTS_LIST = [('JetBrains Mono', 800, .78, 'Sharp, tall letters, the one from last round'), ('Space Mono', 700, .78, 'Retro, round, quirky g'),
              ('IBM Plex Mono', 700, .78, 'Technical, slab-like'), ('Martian Mono', 700, .66, 'Wide and heavy'),
              ('DM Mono', 500, .78, 'Light and soft'), ('Geist Mono', 700, .78, 'Clean and neutral'),
              ('Fragment Mono', 400, .78, 'Helvetica-like, one weight'), ('Azeret Mono', 800, .74, 'Geometric, very bold'),
              ('Red Hat Mono', 700, .78, 'Friendly, rounded corners'), ('Fira Code', 700, .78, 'Coder font, narrow'),
              ('Source Code Pro', 800, .78, 'Classic, black weight'), ('Chivo Mono', 800, .76, 'Grotesque, punchy')]
for name, weight, size, note in FONTS_LIST:
    leading = 1 if name in ('Martian Mono', 'Azeret Mono') else .9
    add(G, name, stacked(mono(name), weight, size, leading), fav(mono(name), weight), note)

G = 'Treatments, JetBrains Mono'
add(G, 'Light to bold', f'<span class="logo" style="font-family:{JB};font-size:.78em"><span style="font-weight:300">svg</span><span style="font-weight:800"><span class="lime">2</span>hw</span></span>',
    fav(weight=800), 'svg light, 2hw heavy: thin vector in, solid shapes out')
add(G, 'Capitals', stacked(case='upper', size=.72), fav(case='upper'), 'SVG over 2HW')
add(G, 'Faint input', stacked(top='faint'), fav(top=FAINT), 'svg faint, lime 2, hw ink')
add(G, 'Lime output', stacked(two='faint', hw='lime'), fav(two=FAINT, hw=LIME), 'hw in lime, 2 faint')
add(G, 'No lime', stacked(two=''), fav(two=INK), 'All ink')
add(G, 'Tight', stacked(leading=.74), fav(), 'Lines nearly touching, one block')
add(G, 'Tracked out', stacked(weight=700, size=.6, spacing='.18em', leading=1.05), fav(weight=700), 'Wide letter spacing')
add(G, 'Cursor', stacked().replace('</span></span></span>', f'</span><span style="display:inline-block;width:.46em;height:.7em;margin-left:.08em;vertical-align:-.02em;background:{LIME}"></span></span></span>').replace('<span class="lime">2</span>', '2'),
    icon(ftext(3, 15, 'svg', INK, JB, 800, 14, 20) + ftext(3, 29, '2hw', INK, JB, 800, 14, 20) + f'<rect x="24.5" y="18" width="5" height="11" fill="{LIME}"/>'),
    'A lime block cursor after hw, like a terminal')
CELLS = ''.join(f'<span style="display:inline-flex;align-items:center;justify-content:center;width:.86em;height:1em;background:{RAISED};border-radius:.1em;color:{LIME if c == "2" else INK}">{c}</span>'
                for c in 'svg2hw')
add(G, 'Cells', f'<span style="display:grid;grid-template-columns:repeat(3,auto);gap:.08em;font-family:{JB};font-weight:800;font-size:.6em;line-height:1">{CELLS}</span>',
    icon(''.join(f'<rect x="{1 + (i % 3) * 10.3:.1f}" y="{3 + (i // 3) * 13.5}" width="9.4" height="12.5" rx="1.5" fill="{RAISED}"/>' for i in range(6))
         + ''.join(ftext(2.8 + (i % 3) * 10.3, 13.2 + (i // 3) * 13.5, c, LIME if c == '2' else INK, JB, 800, 11) for i, c in enumerate('svg2hw'))),
    'Each letter on its own raised cell, like keys')
TALL2 = (f'<span style="display:inline-flex;align-items:center;gap:.04em;font-family:{JB};font-weight:800;line-height:.9">'
         f'<span class="lime" style="font-size:1.56em;line-height:.8">2</span>'
         f'<span style="display:flex;flex-direction:column;font-size:.78em"><span>svg</span><span>hw</span></span></span>')
add(G, 'Tall 2', TALL2, icon(ftext(1, 29, '2', LIME, JB, 800, 34, 15) + ftext(17, 15, 'svg', INK, JB, 800, 11, 14) + ftext(17, 29, 'hw', INK, JB, 800, 11, 10)),
    'A lime 2 two lines tall, svg over hw beside it')
add(G, 'Outline input', stacked(top='').replace('<span class="">svg</span>', f'<span style="color:transparent;-webkit-text-stroke:.025em {INK}">svg</span>'),
    icon(f'<text x="3" y="15" font-size="14" font-weight="800" fill="none" stroke="{INK}" stroke-width=".8" style="font-family:{JB}" textLength="26" lengthAdjust="spacingAndGlyphs">svg</text>'
         + ftext(3, 29, '2', LIME, JB, 800, 14, 26 / 3) + ftext(3 + 26 / 3, 29, 'hw', INK, JB, 800, 14, 52 / 3)),
    'svg as an outline (a path), 2hw solid (filled shapes)')

G = 'On a tile'
PAD = 'display:inline-flex;padding:.24em .28em;border-radius:.14em'
add(G, 'Raised tile', f'<span style="{PAD};background:{RAISED}">{stacked(size=.62)}</span>', fav(bg=RAISED, inset=5), 'The page\'s raised color')
add(G, 'Lime tile', f'<span style="{PAD};background:{LIME};color:{BG}">{stacked(size=.62, two="")}</span>', fav(top=BG, two=BG, hw=BG, bg=LIME, inset=5), 'Dark letters on lime')
add(G, 'Ink tile', f'<span style="{PAD};background:{INK};color:{BG}">{stacked(size=.62, two="")}</span>', fav(top=BG, two=BG, hw=BG, bg=INK, inset=5), 'Dark letters on ink')
add(G, 'Split tile', f'<span style="display:inline-flex;flex-direction:column;border-radius:.14em;overflow:hidden;font-family:{JB};font-weight:800;font-size:.62em;line-height:1">'
                     f'<span style="padding:.16em .28em .08em;background:{RAISED}">svg</span><span style="padding:.08em .28em .16em;background:{LIME};color:{BG}">2hw</span></span>',
    icon(f'<rect width="32" height="16" rx="0" fill="{RAISED}"/><rect y="16" width="32" height="16" fill="{LIME}"/>'
         + ftext(5, 13.5, 'svg', INK, JB, 800, 12, 22) + ftext(5, 28, '2hw', BG, JB, 800, 12, 22)),
    'svg on the raised color, 2hw on lime')

FAMILY_NAMES = ['JetBrains+Mono:wght@300;700;800', 'Space+Mono:wght@700', 'IBM+Plex+Mono:wght@700', 'Martian+Mono:wght@700',
                'DM+Mono:wght@500', 'Geist+Mono:wght@700', 'Fragment+Mono', 'Azeret+Mono:wght@800', 'Red+Hat+Mono:wght@700',
                'Fira+Code:wght@700', 'Source+Code+Pro:wght@800', 'Chivo+Mono:wght@800', 'Bricolage+Grotesque:opsz,wght@12..96,400..800']
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?'
         + '&amp;'.join('family=' + f for f in FAMILY_NAMES) + '&amp;display=swap" rel="stylesheet">')

sections, current, n = '', None, 0
for group, name, html, favicon, note in LOGOS:
    if group != current:
        if current:
            sections += '</div></section>'
        sections += f'<section class="group"><h2>{group}</h2><div class="grid">'
        current = group
    n += 1
    sections += (f'<div class="card"><div class="stage">{html}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}<small>{note}</small></span>'
                 f'<span class="sm"><span class="corner">{html}</span><span class="favs">{favicon}</span></span></div></div>')
sections += '</div></section>'

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 16</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 16</h1><p>The stacked monospaced wordmark, {n} ways: twelve fonts, then treatments and tiles in JetBrains Mono. Each card: large, the app corner's size, favicon at 32 and 16 px.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
