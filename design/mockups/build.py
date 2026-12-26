"""Writes out/index.html: round 11 of the svg2hw redesign: every concept shows all settings as
one even list (no More button), and Strokes and Gradients are rows of small icons.

Round 10 feedback: remove the spacing left where the group labels were; drop the boards with a
More button and show only all options; improve the strokes and gradients pictures.

Round 9 feedback: the labels seem unnecessary; "Copy 124 shapes" is convoluted, it is not
what the user copies.

Round 8 feedback: all good, Show, don't name best, but too much unnecessary text.

Round 7 feedback: they look good only because the example is square; check other shapes.

Round 6 feedback: never show a list of files. Most people upload one SVG, copy and close
the page, so the page handles one file: its name, Open another SVG, and drop anywhere.

Feedback so far: the one column (round 4, 2), the before and after line (round 4, 3) and the
floating UI (round 4, 4) were liked. Round 5 glued them together and left the column mostly
empty, with floating surfaces over plain page. Rules for this round:
- The drawing bleeds: it runs the full height of the board, edge to edge, no frame.
- Only what sits on the drawing gets a background. Nothing floats over plain page.
- The column holds what earns its height (the result, the settings, Copy), as one block.
- One page background, no borders, Copy is the only accent.

Drawings: woman.svg (square) and vase.svg (tall) in this folder, third-party art gitignored
because the repo is public; city.svg (wide) from ../../test-svgs.
"""
import pathlib, os, shutil

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
shutil.copyfile('woman.svg', OUT / 'woman.svg')
shutil.copyfile('vase.svg', OUT / 'vase.svg')
shutil.copyfile('../../test-svgs/city.svg', OUT / 'city.svg')

CSS = """
:root{--bg:#0c0a0f;--ink:#f1ecf6;--mute:#9a93a6;--faint:#5f5969;--accent:#c8ff4d}
*{box-sizing:border-box}
body{margin:0;background:#050407;color:var(--ink);font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button{white-space:nowrap;font:inherit;border:0;background:none;color:inherit;cursor:pointer;padding:0;text-align:left}
p{margin:0}
.page{display:flex;flex-direction:column;gap:112px;padding:64px;width:max-content}
.page>header h1{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}
.page>header p{margin-top:12px;color:var(--mute);font-size:17px;max-width:780px;line-height:1.5}
.opt h2{margin:0 0 20px;font-size:28px;font-weight:700;letter-spacing:-.01em}
.why{display:grid;grid-template-columns:repeat(3,1fr);gap:48px;margin-top:24px;width:1440px}
.why p{color:var(--mute);font-size:15px;line-height:1.55}
.why b{display:block;color:var(--ink);font-weight:600;margin-bottom:4px}
.board{position:relative;width:1440px;height:960px;background:var(--bg);overflow:hidden}
.wordmark{font-size:21px;font-weight:800;letter-spacing:-.03em}
.primary{display:flex;align-items:center;justify-content:center;width:100%;height:52px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;font-size:16px}
.quiet{display:inline-flex;align-items:center;font-weight:500;font-size:15px;color:var(--mute)}
.chev{width:10px;height:10px;margin-left:8px;flex:none}
.on-art{background:rgba(12,10,15,.66);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.tag{position:absolute;top:20px;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:500}
.seg{display:flex;gap:2px;padding:4px;border-radius:999px}
.seg button{height:38px;padding:0 18px;border-radius:999px;font-size:14px;font-weight:500;color:var(--mute)}
.seg button.on{background:rgba(241,236,246,.14);color:var(--ink)}
.h{font-size:13px;font-weight:500;color:var(--faint)}
.prow{display:flex;justify-content:space-between;align-items:center;min-height:46px;font-size:15px}
.prow span{color:var(--mute)}
.prow b{display:inline-flex;align-items:center;font-weight:500}
.prow small{font-size:13px;color:var(--faint);font-weight:400}
.frow{display:flex;align-items:center;gap:16px;width:100%}
.frow img{width:52px;height:52px;border-radius:12px;object-fit:cover;flex:none}
.frow div{display:flex;flex-direction:column;gap:3px;min-width:0}
.frow b{font-size:15px;font-weight:500;color:var(--mute)}
.frow small{font-size:13px;color:var(--faint)}
.frow.on b{color:var(--ink)}
.frow.on img{outline:2px solid var(--ink);outline-offset:3px}
.result{font-size:15px;color:var(--mute);line-height:1.5}
.result b{color:var(--ink);font-weight:500}
.big{font-size:72px;font-weight:600;letter-spacing:-.04em;line-height:.9}
.pics{display:flex;gap:20px}
.pic{display:flex;flex-direction:column;gap:10px;font-size:13px;font-weight:500;color:var(--faint)}
.pic svg{display:block;width:96px;height:60px;opacity:.38}
.pic.on{color:var(--ink)}.pic.on svg{opacity:1}
.tight .prow{min-height:38px}
.small-pics .pic svg{width:72px;height:45px}.small-pics .tight .prow{min-height:34px}.small-pics .pics{gap:16px}
"""

CHEV = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


ARTS = {
    'square': dict(src='woman.svg', name='woman.svg', w=300, h=300, size='300 by 300 mm', paths='297'),
    'wide': dict(src='city.svg', name='city.svg', w=650, h=325, size='650 by 325 px', paths='1,804'),
    'tall': dict(src='vase.svg', name='vase.svg', w=500, h=750, size='500 by 750 px', paths='14'),
}


ICON_OPEN = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 13V3.5M6 7l4-4 4 4M4 12.5V16h12v-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
ICON_DOWN = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 3.5V13M6 9l4 4 4-4M4 12.5V16h12v-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def viewer(vw, vh, art):
    """The drawing fitted into a vw by vh area, with the compare line and the view switch pinned to its bottom edge.

    The Diff tab carries the difference, so the result needs no sentence anywhere else.
    """
    k = min(vw / art['w'], vh / art['h'])
    dw, dh = round(art['w'] * k), round(art['h'] * k)
    x0, y0 = (vw - dw) // 2, (vh - dh) // 2
    x = dw // 2
    src = art['src']
    switch = ('<button class="on">Compare</button><button>Game</button>'
              '<button>Diff<span style="color:var(--faint);margin-left:8px">0.4%</span></button>')
    return f'''<div style="position:relative;width:{vw}px;height:{vh}px">
<div style="position:absolute;left:{x0}px;top:{y0}px;width:{dw}px;height:{dh}px">
  <img src="{src}" alt="" style="position:absolute;inset:0;width:{dw}px;height:{dh}px">
  <img src="{src}" alt="{art['name']}" style="position:absolute;inset:0;width:{dw}px;height:{dh}px;clip-path:inset(0 0 0 {x}px);filter:saturate(1.15) contrast(1.05)">
  <div style="position:absolute;top:0;bottom:0;left:{x - 1}px;width:2px;background:var(--ink);mix-blend-mode:difference"></div>
  <div style="position:absolute;top:50%;left:{x}px;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:var(--ink)"></div>
  <div class="seg on-art" style="position:absolute;left:50%;bottom:20px;transform:translateX(-50%)">{switch}</div>
</div>
</div>'''


def prow(label, value, chev=True):
    return f'<div class="prow"><span>{label}</span><b>{value}{CHEV if chev else ""}</b></div>'


def file_name(size=30):
    """The file name is the button that opens another SVG."""
    return (f'<button style="display:inline-flex;align-items:center;gap:12px;font-size:{size}px;font-weight:600;letter-spacing:-.03em;line-height:1.1" title="Open another SVG">'
            f'{{name}}<span style="color:var(--faint);display:inline-flex">{ICON_OPEN}</span></button>')


def name_btn(art, size=30):
    return file_name(size).replace('{name}', art['name'])


COPY = (f'<div style="display:flex;align-items:center;gap:12px"><button class="primary" style="flex:1">Copy LevelXML</button>'
        f'<button title="Download" style="display:flex;align-items:center;justify-content:center;width:52px;height:52px;color:var(--mute)">{ICON_DOWN}</button></div>')


ALL = [('Strokes', 'Full width', True), ('Stroke precision', '0.25 px', False), ('Gradients', 'Bands', True),
       ('Color step', '12', False), ('Scale', '1', False), ('Placement', 'Centered', True), ('X', '400', False),
       ('Y', '5200', False), ('ID offset', '0', False), ('Group', 'On', False), ('Merge colors', 'On', False)]


def all_rows(skip=()):
    return ''.join(prow(l, v, c) for l, v, c in ALL if l not in skip)


# Icons for the two settings that are easier to see than to read. One color, one line weight,
# drawn on a 28 px grid; the chosen one is ink, the others muted.
def icon(body, on, label):
    color = 'var(--ink)' if on else 'rgba(154,147,166,.6)'
    return (f'<button title="{label}" aria-label="{label}" aria-pressed="{str(on).lower()}" '
            f'style="display:flex;align-items:center;justify-content:center;width:40px;height:40px;color:{color}">'
            f'<svg viewBox="0 0 28 28" width="30" height="30">{body}</svg></button>')


DISC = 'cx="14" cy="14" r="9"'
STROKE_ICONS = (icon(f'<circle {DISC} fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="3.5"/>', True, 'Full width')
                + icon(f'<circle {DISC} fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1"/>', False, '1 px line')
                + icon(f'<circle {DISC} fill="currentColor" fill-opacity=".28"/>', False, 'No strokes'))
BANDS = ''.join(f'<rect x="{4 + i * 4}" y="5" width="4" height="18" fill="currentColor" fill-opacity="{.12 + i * .17:.2f}"/>' for i, _ in enumerate(range(5)))
GRADIENT_ICONS = (icon(f'<clipPath id="g"><rect x="4" y="5" width="20" height="18" rx="4"/></clipPath><g clip-path="url(#g)">{BANDS}</g>', True, 'Bands')
                  + icon('<rect x="4" y="5" width="20" height="18" rx="4" fill="currentColor" fill-opacity=".5"/>', False, 'One color'))


def icon_row(label, icons):
    return f'<div class="prow"><span>{label}</span><div style="display:flex;gap:4px;margin-right:-6px">{icons}</div></div>'


ICON_ROWS = icon_row('Strokes', STROKE_ICONS) + prow('Stroke precision', '0.25 px', False) + icon_row('Gradients', GRADIENT_ICONS)


def wordmark(left=56):
    return f'<span class="wordmark" style="position:absolute;top:40px;left:{left}px">svg2hw</span>'


def column(inner):
    return f'<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:40px 48px 0 56px">{wordmark()}{inner}</aside>'


def board_with_column(art, inner):
    return f'<div class="board" style="display:grid;grid-template-columns:960px 1fr"><section>{viewer(960, 960, art)}</section>{column(inner)}</div>'


def buy_box(art):
    return board_with_column(art, f'{name_btn(art)}<div class="tight" style="margin-top:28px">{all_rows()}</div><div style="margin-top:32px">{COPY}</div>')


def show_dont_name(art):
    rows = ICON_ROWS + all_rows(skip=('Strokes', 'Stroke precision', 'Gradients'))
    return board_with_column(art, f'{name_btn(art)}<div class="tight" style="margin-top:28px">{rows}</div><div style="margin-top:32px">{COPY}</div>')


def result_first(art):
    head = (f'<div style="display:flex;flex-direction:column;gap:14px;align-items:flex-start">{name_btn(art, 15)}'
            f'<span class="big">99.6%</span><span class="result">match with your SVG</span></div>')
    return board_with_column(art, f'{head}<div class="tight" style="margin-top:32px">{all_rows()}</div><div style="margin-top:32px">{COPY}</div>')


def stack(label, value, chev=True):
    c = CHEV if chev else ''
    return f'<div style="display:flex;flex-direction:column;gap:4px"><span class="h">{label}</span><b style="display:inline-flex;align-items:center;font-weight:500;font-size:15px">{value}{c}</b></div>'


def band(art):
    """For a drawing wider than the space beside a column: the controls become a band below it."""
    cols = [ALL[0:4], ALL[4:8], ALL[8:]]
    groups = ''.join(f'<div class="tight" style="width:230px">{"".join(prow(l, v, c) for l, v, c in g)}</div>' for g in cols)
    return f'''<div class="board" style="display:flex;flex-direction:column">
<section>{viewer(1440, 600, art)}</section>
<div style="flex:1;display:grid;grid-template-columns:auto 1fr 260px;gap:56px;align-items:center;padding:0 56px">
  <div style="display:flex;flex-direction:column;gap:14px;align-items:flex-start"><span class="wordmark">svg2hw</span>{name_btn(art, 26)}</div>
  <div style="display:flex;gap:40px;justify-content:center">{groups}</div>
  {COPY}
</div>
</div>'''


def mirror(art):
    items = ''.join(stack(l, v, c) for l, v, c in ALL)
    return f'''<div class="board" style="display:grid;grid-template-columns:1fr 960px 1fr">
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 32px 0 40px">
  {wordmark(40)}
  {name_btn(art, 22)}
  <span class="h" style="margin-top:10px">{art['size']}</span>
</aside>
<section>{viewer(960, 960, art)}</section>
<aside style="display:flex;flex-direction:column;justify-content:center;padding:0 40px 0 32px">
  <div style="display:flex;flex-direction:column;gap:14px">{items}</div>
  <button class="primary" style="margin-top:36px;height:48px;font-size:15px">Copy</button>
</aside>
</div>'''


concepts = [('Buy box', buy_box), ('Mirror', mirror), ('Result first', result_first), ("Show, don't name", show_dont_name)]
SCALE = .5
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def shrunk(board, label):
    return (f'<figure style="margin:0;display:flex;flex-direction:column;gap:12px"><figcaption class="h" style="font-size:15px">{label}</figcaption>'
            f'<div style="width:{1440 * SCALE}px;height:{960 * SCALE}px;overflow:hidden"><div style="transform:scale({SCALE});transform-origin:0 0">{board}</div></div></figure>')


# Show, don't name first: the user liked it most.
order = [concepts[3], concepts[0], concepts[1], concepts[2]]
sections = ''
for i, (title, make) in enumerate(order):
    row = ''.join(shrunk(make(ARTS[k]), label) for k, label in [('square', 'Square, 1:1'), ('wide', 'Wide, 2:1'), ('tall', 'Tall, 2:3')])
    if make is buy_box:
        row += shrunk(band(ARTS['wide']), 'Wide, 2:1, controls below')
    sections += f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {title}</h2><div style="display:flex;flex-wrap:wrap;gap:40px 32px;width:{3 * 1440 * SCALE + 64}px">{row}</div></section>'

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 11</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 11</h1><p>All settings, always, as one even list. Strokes and Gradients are rows like the others, with small one-color icons instead of pictures. Each concept with a square, a wide and a tall SVG.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
