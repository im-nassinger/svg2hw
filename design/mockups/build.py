"""Writes out/index.html: round 14 of the svg2hw redesign, the logo, second try.

Round 13 feedback: all five marks (half-smooth disc, half ring, vector wheel, low-poly wheel,
curve to segments) are horrible. The user asked for lots of options across every direction
(wordmark only, monogram, playful and game-like, app-icon tile) to pick the one they like most.

Each logo is written in em units, so the same HTML shows large (64 px) and at the app corner's
size (21 px); the favicon is its own 32 by 32 SVG. Lime appears in a few as a test, though the
rules keep it for the primary action.
"""
import pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)

INK, MUTE, FAINT, BG, RAISED, LIME = '#f1ecf6', '#9a93a6', '#5f5969', '#0c0a0f', '#1e1a25', '#c8ff4d'

CSS = f"""
*{{box-sizing:border-box}}
body{{margin:0;background:#050407;color:{INK};font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}}
.page{{display:flex;flex-direction:column;gap:72px;padding:64px}}
.page>header h1{{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}}
.page>header p{{margin:12px 0 0;color:{MUTE};font-size:17px;max-width:820px;line-height:1.5}}
.group h2{{margin:0 0 24px;font-size:28px;font-weight:700;letter-spacing:-.01em}}
.grid{{display:grid;grid-template-columns:repeat(3,460px);gap:24px}}
.card{{background:{BG};display:flex;flex-direction:column}}
.stage{{height:250px;display:flex;align-items:center;justify-content:center;font-size:64px}}
.foot{{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 24px 22px}}
.foot .num{{font-size:15px;font-weight:700;color:{MUTE}}}
.corner{{font-size:21px;display:flex;align-items:center}}
.favs{{display:flex;align-items:center;gap:14px}}
.logo{{display:inline-flex;align-items:center;font-weight:800;letter-spacing:-.03em;line-height:1;white-space:nowrap}}
.lime{{color:{LIME}}}.faint{{color:{FAINT}}}.mute{{color:{MUTE}}}
"""


def icon(body):
    """A favicon drawn on a 32 by 32 grid, shown at 32 and 16 px."""
    return ''.join(f'<svg viewBox="0 0 32 32" width="{s}" height="{s}" aria-hidden="true">{body}</svg>' for s in (32, 16))


def text(x, y, s, size, weight=800, fill=INK, extra=''):
    style = 'font-family:inherit'
    if 'style=' in extra:
        style = ''
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="middle" '
            f'letter-spacing="-0.04em" style="{style}" {extra}>{s}</text>')


def tile(fill, body, r=7):
    return f'<rect width="32" height="32" rx="{r}" fill="{fill}"/>{body}'


def mark_lockup(mark_svg, gap=.4, word='svg2hw'):
    """A square mark beside the wordmark."""
    return f'<span class="logo" style="gap:{gap}em">{mark_svg}<span>{word}</span></span>'


def em_svg(body, view='0 0 32 32', w=1.3, h=1.3):
    return f'<svg viewBox="{view}" style="width:{w}em;height:{h}em;flex:none" aria-hidden="true">{body}</svg>'


LOGOS = []


def add(group, name, html, fav):
    LOGOS.append((group, name, html, fav))


# Wordmark only.
G = 'Wordmark only'
add(G, 'Lime two', '<span class="logo">svg<span class="lime">2</span>hw</span>',
    icon(text(16, 27, '2', 32, fill=LIME)))
add(G, 'Thin to bold', '<span class="logo" style="letter-spacing:-.02em"><span style="font-weight:250">svg</span><span class="faint" style="font-weight:500">2</span><span>hw</span></span>',
    icon(text(9, 24, 's', 26, 250) + text(22, 24, 'h', 26, 800)))
add(G, 'Formula', '<span class="logo">svg<span class="faint" style="font-size:.56em;align-self:flex-end;margin:0 .04em -.14em">2</span>hw</span>',
    icon(text(13, 23, 's', 28) + text(25, 29, '2', 14, fill=FAINT)))
add(G, 'Stacked', '<span class="logo" style="flex-direction:column;align-items:flex-start;line-height:.82;letter-spacing:-.05em;font-size:.8em">svg<span>2hw</span></span>',
    icon(text(16, 14, 'svg', 14) + text(16, 28, '2hw', 14)))
add(G, 'Lime point', '<span class="logo">svg2hw<span class="lime">.</span></span>',
    icon(text(13, 24, 's', 28) + f'<circle cx="25" cy="22" r="3.2" fill="{LIME}"/>'))
add(G, 'Condensed caps', '<span class="logo" style="font-stretch:75%;letter-spacing:-.02em;font-size:.95em">SVG2HW</span>',
    icon(text(16, 25, 'S2', 22, extra='style="font-family:inherit;font-stretch:75%"')))
add(G, 'Outline to solid', f'<span class="logo"><span style="color:transparent;-webkit-text-stroke:.03em {INK}">svg</span><span class="faint">2</span>hw</span>',
    icon(text(11, 24, 's', 26, fill='none', extra=f'stroke="{INK}" stroke-width="1.2"') + text(22, 24, 'h', 26)))

# Monograms.
G = 'Monogram'
ELEMENT = (f'<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:1.7em;height:1.7em;background:{RAISED};border-radius:.14em;flex:none">'
           f'<span style="position:absolute;top:.16em;left:.2em;font-size:.26em;font-weight:600" class="mute">2</span>'
           f'<span style="font-size:.78em;font-weight:700;letter-spacing:-.04em">Hw</span>'
           f'<span style="position:absolute;bottom:.14em;font-size:.2em;font-weight:500" class="mute">svg</span></span>')
add(G, 'Element tile', f'<span class="logo" style="gap:.35em">{ELEMENT}<span>svg2hw</span></span>',
    icon(tile(RAISED, text(16, 22, 'Hw', 15, 700) + text(7, 9, '2', 7, 600, MUTE), 5)))
S_TIRE = f'<circle cx="16" cy="16" r="13" fill="none" stroke="{INK}" stroke-width="3.5"/>' + text(16, 22.5, 's', 20)
add(G, 'S in a tire', mark_lockup(em_svg(S_TIRE)), icon(S_TIRE))
TWO_DISC = f'<circle cx="16" cy="16" r="15" fill="{LIME}"/>' + text(16, 24, '2', 22, fill=BG)
add(G, 'Lime disc', mark_lockup(em_svg(TWO_DISC)), icon(TWO_DISC))
SH = text(8.5, 24, 's', 28, fill=FAINT) + text(22, 24, 'h', 28)
add(G, 'sh', mark_lockup(em_svg(SH), gap=.25), icon(SH))
SQ = (f'<rect x="2" y="2" width="13" height="13" rx="2" fill="{INK}"/><circle cx="23.5" cy="8.5" r="6.5" fill="{INK}"/>'
      f'<path d="M2 30 L8.5 17 L15 30 Z" fill="{INK}"/><rect x="17" y="17" width="13" height="13" rx="2" fill="{FAINT}"/>')
add(G, 'Shape set', mark_lockup(em_svg(SQ), gap=.4), icon(SQ))

# Playful, game-like.
G = 'Playful'
WHEEL_DOT = 'position:absolute;bottom:-.04em;width:.4em;height:.4em;border-radius:50%;box-sizing:border-box;border:.1em solid ' + INK + ';background:' + BG
ON_WHEELS = (f'<span class="logo" style="position:relative;padding-bottom:.32em">svg2hw'
             f'<span style="position:absolute;left:.3em;right:.3em;bottom:.12em;height:.04em;background:{FAINT}"></span>'
             f'<span style="{WHEEL_DOT};left:.12em"></span><span style="{WHEEL_DOT};right:.12em"></span></span>')
add(G, 'On wheels', ON_WHEELS,
    icon(text(16, 18, 'hw', 17) + f'<circle cx="8" cy="25" r="4" fill="{BG}" stroke="{INK}" stroke-width="2.5"/><circle cx="24" cy="25" r="4" fill="{BG}" stroke="{INK}" stroke-width="2.5"/>'))
def on_curve(t, lift):
    """A point lifted off the hill curve along its normal, so a wheel can rest on it."""
    p = [(1, 29), (12, 29), (16, 15), (31, 13)]
    u = 1 - t
    x = u**3 * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t**3 * p[3][0]
    y = u**3 * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t**3 * p[3][1]
    dx = 3 * u * u * (p[1][0] - p[0][0]) + 6 * u * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0])
    dy = 3 * u * u * (p[1][1] - p[0][1]) + 6 * u * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1])
    n = (dx * dx + dy * dy) ** .5
    return x + dy / n * lift, y - dx / n * lift


WX, WY = on_curve(.84, 8.2)
TRACK = (f'<path d="M1 29 C12 29 16 15 31 13" fill="none" stroke="{FAINT}" stroke-width="2.5" stroke-linecap="round"/>'
         f'<circle cx="{WX:.2f}" cy="{WY:.2f}" r="5.5" fill="{BG}" stroke="{INK}" stroke-width="3"/><circle cx="{WX:.2f}" cy="{WY:.2f}" r="1.4" fill="{INK}"/>')
add(G, 'Wheel on a curve', mark_lockup(em_svg(TRACK, w=1.5, h=1.5)), icon(TRACK))
TUMBLE = ('<span class="logo">svg2<span style="display:inline-block;transform:translateY(.04em) rotate(14deg)">h</span>'
          '<span style="display:inline-block;transform:translate(.06em,.2em) rotate(52deg)">w</span></span>')
add(G, 'Tumbling', TUMBLE, icon(text(11, 22, 'h', 22, extra='transform="rotate(12 11 16)"') + text(23, 26, 'w', 20, extra='transform="rotate(50 23 20)"')))
SPEED = (f'<span class="logo" style="gap:.18em"><svg viewBox="0 0 20 24" style="width:.5em;height:.6em" aria-hidden="true">'
         f'<path d="M4 5H20M0 12H20M8 19H20" stroke="{FAINT}" stroke-width="3" stroke-linecap="round"/></svg>'
         f'<span style="display:inline-block;transform:skewX(-12deg)">svg2hw</span></span>')
add(G, 'Speed', SPEED, icon(f'<path d="M2 11H10M0 17H9M4 23H9" stroke="{FAINT}" stroke-width="2.5" stroke-linecap="round"/>' + text(20, 25, 's', 28, extra='transform="skewX(-12)"')))
RAMP = ''.join(f'<span style="display:inline-block;transform:translateY({-i * .07:.2f}em)">{c}</span>' for i, c in enumerate('svg2hw'))
add(G, 'Uphill', f'<span class="logo" style="padding-top:.3em">{RAMP}</span>',
    icon(f'<path d="M2 28 L30 12 L30 28 Z" fill="{FAINT}"/><circle cx="20" cy="11" r="5" fill="{BG}" stroke="{INK}" stroke-width="2.5"/>'))

# App-icon tiles.
G = 'App-icon tile'
for name, body in [
    ('Lime tile', tile(LIME, text(16, 24, '2', 24, fill=BG))),
    ('Ink tile', tile(INK, text(16, 23, 'sh', 19, fill=BG))),
    ('Pen node', tile(RAISED, f'<path d="M5 25 C9 10 23 10 27 25" fill="none" stroke="{MUTE}" stroke-width="2"/>'
                              f'<line x1="7" y1="10" x2="25" y2="10" stroke="{INK}" stroke-width="1.5"/>'
                              f'<circle cx="7" cy="10" r="2.2" fill="{INK}"/><circle cx="25" cy="10" r="2.2" fill="{INK}"/>'
                              f'<rect x="13.2" y="7.2" width="5.6" height="5.6" fill="{LIME}"/>')),
    ('Tire tile', tile(INK, f'<circle cx="16" cy="16" r="10" fill="{BG}"/><circle cx="16" cy="16" r="4.2" fill="{INK}"/>')),
    ('Hw tile', tile(RAISED, text(16, 22, 'hw', 17, fill=INK))),
]:
    add(G, name, mark_lockup(em_svg(body), gap=.45), icon(body))

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?'
         'family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800&amp;display=swap" rel="stylesheet">')

sections, current, n = '', None, 0
for group, name, html, fav in LOGOS:
    if group != current:
        if current:
            sections += '</div></section>'
        sections += f'<section class="group"><h2>{group}</h2><div class="grid">'
        current = group
    n += 1
    sections += (f'<div class="card"><div class="stage">{html}</div>'
                 f'<div class="foot"><span class="num">{n}. {name}</span><span class="corner">{html}</span><span class="favs">{fav}</span></div></div>')
sections += '</div></section>'

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw logo, round 14</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw logo, round 14</h1><p>Lots of logos in four directions. Each card shows it large, then at the size it has in the app's corner, then as a favicon at 32 and 16 px. Pick the one you like most, or a few.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html', n, 'logos')
