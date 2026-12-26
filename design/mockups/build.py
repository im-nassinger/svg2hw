"""Writes out/index.html: round 17 of the svg2hw redesign, the logo: the stacked capitals.

Round 16 feedback (27 stacked monospaced logos): 14 Capitals ("SVG" over "2HW", JetBrains Mono,
lime 2) is promising; make more variations of it.
This round: the capitals in twelve monospaced fonts (plus Martian Mono condensed and expanded),
then treatments and tiles, mostly in JetBrains Mono.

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


U = 'upper'
G = 'Fonts, capitals'
FONTS_LIST = [('JetBrains Mono', 800, .72, 'The one you picked'), ('Space Mono', 700, .72, 'Round, retro'),
              ('IBM Plex Mono', 700, .72, 'Slab serifs on I-like letters'), ('Martian Mono', 700, .62, 'Wide and heavy'),
              ('DM Mono', 500, .72, 'Light and soft'), ('Geist Mono', 700, .72, 'Clean and neutral'),
              ('Fragment Mono', 400, .72, 'Thin, one weight'), ('Azeret Mono', 800, .68, 'Geometric, very bold'),
              ('Red Hat Mono', 700, .72, 'Friendly'), ('Fira Code', 700, .72, 'Narrow coder font'),
              ('Source Code Pro', 800, .72, 'Black weight'), ('Chivo Mono', 800, .70, 'Punchy grotesque')]
for name, weight, size, note in FONTS_LIST:
    add(G, name, stacked(mono(name), weight, size, .92, case=U), fav(mono(name), weight, case=U), note)
MM = mono('Martian Mono')
add(G, 'Martian Mono condensed', stacked(MM, 800, .72, .92, case=U, extra='font-stretch:75%'),
    fav(MM, 800, case=U), 'Martian at its narrowest width, tall and tight')
add(G, 'Martian Mono expanded', stacked(MM, 800, .56, .95, case=U, extra='font-stretch:112.5%'),
    fav(MM, 800, case=U), 'Martian at its widest, a flat block')

G = 'Treatments, JetBrains Mono capitals'
add(G, 'Light to heavy', f'<span class="logo" style="font-family:{JB};font-size:.72em;line-height:.92"><span style="font-weight:300">SVG</span><span style="font-weight:800"><span class="lime">2</span>HW</span></span>',
    fav(case=U), 'SVG light, 2HW heavy')
add(G, 'Faint input', stacked(size=.72, leading=.92, case=U, top='faint'), fav(case=U, top=FAINT), 'SVG faint')
add(G, 'Lime output', stacked(size=.72, leading=.92, case=U, two='faint', hw='lime'), fav(case=U, two=FAINT, hw=LIME), 'HW in lime, 2 faint')
add(G, 'Lime 2HW', stacked(size=.72, leading=.92, case=U, two='lime', hw='lime'), fav(case=U, hw=LIME), 'The whole second line in lime')
add(G, 'No lime', stacked(size=.72, leading=.92, case=U, two=''), fav(case=U, two=INK), 'All ink')
add(G, 'Solid block', stacked(size=.72, leading=.8, case=U), fav(case=U), 'Lines almost touching, one block')
add(G, 'Airy', stacked(weight=700, size=.6, leading=1.15, case=U, spacing='.14em'), fav(weight=700, case=U), 'Spaced out, lighter')
add(G, 'Cursor', stacked(size=.72, leading=.92, case=U, two='').replace('HW</span></span></span>', f'HW</span><span style="display:inline-block;width:.42em;height:.72em;margin-left:.1em;vertical-align:-.02em;background:{LIME}"></span></span></span>'),
    icon(ftext(3, 15, 'SVG', INK, JB, 800, 14, 20) + ftext(3, 29, '2HW', INK, JB, 800, 14, 20) + f'<rect x="25" y="18.5" width="4.5" height="10.5" fill="{LIME}"/>'),
    'Lime block cursor')
UCELLS = ''.join(f'<span style="display:inline-flex;align-items:center;justify-content:center;width:.9em;height:1em;background:{RAISED};border-radius:.1em;color:{LIME if c == "2" else INK}">{c}</span>'
                 for c in 'SVG2HW')
add(G, 'Keys', f'<span style="display:grid;grid-template-columns:repeat(3,auto);gap:.08em;font-family:{JB};font-weight:800;font-size:.56em;line-height:1">{UCELLS}</span>',
    icon(''.join(f'<rect x="{1 + (i % 3) * 10.3:.1f}" y="{3 + (i // 3) * 13.5}" width="9.4" height="12.5" rx="1.5" fill="{RAISED}"/>' for i in range(6))
         + ''.join(ftext(2.6 + (i % 3) * 10.3, 13.6 + (i // 3) * 13.5, c, LIME if c == '2' else INK, JB, 800, 11) for i, c in enumerate('SVG2HW'))),
    'Each letter on a raised key')
UTALL = (f'<span style="display:inline-flex;align-items:center;gap:.05em;font-family:{JB};font-weight:800;line-height:.92">'
         f'<span class="lime" style="font-size:1.5em;line-height:.74">2</span>'
         f'<span style="display:flex;flex-direction:column;font-size:.72em"><span>SVG</span><span>HW</span></span></span>')
add(G, 'Tall 2', UTALL, icon(ftext(1, 29, '2', LIME, JB, 800, 34, 14) + ftext(16.5, 15, 'SVG', INK, JB, 800, 11, 14.5) + ftext(16.5, 29, 'HW', INK, JB, 800, 11, 10)),
    'A lime 2 two lines tall')
add(G, 'Outline input', stacked(size=.72, leading=.92, case=U).replace('<span class="">SVG</span>', f'<span style="color:transparent;-webkit-text-stroke:.025em {INK}">SVG</span>'),
    icon(f'<text x="3" y="15" font-size="14" font-weight="800" fill="none" stroke="{INK}" stroke-width=".8" style="font-family:{JB}" textLength="26" lengthAdjust="spacingAndGlyphs">SVG</text>'
         + ftext(3, 29, '2', LIME, JB, 800, 14, 26 / 3) + ftext(3 + 26 / 3, 29, 'HW', INK, JB, 800, 14, 52 / 3)),
    'SVG as an outline, 2HW solid')
BAR = (f'<span class="logo" style="font-family:{JB};font-weight:800;font-size:.72em;line-height:.92;gap:.12em">'
       f'<span>SVG</span><span style="align-self:stretch;height:.09em;background:{LIME}"></span><span>2HW</span></span>')
add(G, 'Lime bar', BAR, icon(ftext(3, 13, 'SVG', INK, JB, 800, 12, 26) + f'<rect x="3" y="15" width="26" height="2" fill="{LIME}"/>' + ftext(3, 29, '2HW', INK, JB, 800, 12, 26)),
    'A lime bar between the lines, like a fraction')
add(G, 'Space Mono, no lime', stacked(mono('Space Mono'), 700, .72, .92, case=U, two=''), fav(mono('Space Mono'), 700, case=U, two=INK), 'Space Mono all ink')

G = 'On a tile, capitals'
PAD = 'display:inline-flex;padding:.24em .28em;border-radius:.14em'
add(G, 'Raised tile', f'<span style="{PAD};background:{RAISED}">{stacked(size=.58, leading=.92, case=U)}</span>', fav(bg=RAISED, inset=5, case=U), 'The raised color')
add(G, 'Lime tile', f'<span style="{PAD};background:{LIME};color:{BG}">{stacked(size=.58, leading=.92, case=U, two="")}</span>', fav(top=BG, two=BG, hw=BG, bg=LIME, inset=5, case=U), 'Dark on lime')
add(G, 'Ink tile', f'<span style="{PAD};background:{INK};color:{BG}">{stacked(size=.58, leading=.92, case=U, two="")}</span>', fav(top=BG, two=BG, hw=BG, bg=INK, inset=5, case=U), 'Dark on ink')
add(G, 'Split tile', f'<span style="display:inline-flex;flex-direction:column;border-radius:.14em;overflow:hidden;font-family:{JB};font-weight:800;font-size:.58em;line-height:1">'
                     f'<span style="padding:.18em .28em .1em;background:{RAISED}">SVG</span><span style="padding:.1em .28em .18em;background:{LIME};color:{BG}">2HW</span></span>',
    icon(f'<rect width="32" height="16" fill="{RAISED}"/><rect y="16" width="32" height="16" fill="{LIME}"/>'
         + ftext(5, 13.5, 'SVG', INK, JB, 800, 12, 22) + ftext(5, 28.5, '2HW', BG, JB, 800, 12, 22)),
    'SVG on raised, 2HW on lime')

FAMILY_NAMES = ['JetBrains+Mono:wght@300;700;800', 'Space+Mono:wght@700', 'IBM+Plex+Mono:wght@700', 'Martian+Mono:wdth,wght@75..112.5,700..800',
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
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 17</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 17</h1><p>The stacked capitals, {n} ways: fonts, then treatments and tiles. Each card: large, the app corner's size, favicon at 32 and 16 px.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(page, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
