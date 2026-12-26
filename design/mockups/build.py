"""Writes out/index.html: round 8 of the svg2hw redesign, the round 7 concepts with a
square, a wide and a tall drawing.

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


def viewer(vw, vh, art, tags=True):
    """The drawing fitted into a vw by vh area, with the compare line and everything that sits on it.

    Tags and the view switch are pinned to the drawing's own edges, not the area's, so they
    always sit on the picture whatever its shape.
    """
    k = min(vw / art['w'], vh / art['h'])
    dw, dh = round(art['w'] * k), round(art['h'] * k)
    x0, y0 = (vw - dw) // 2, (vh - dh) // 2
    x = dw // 2
    src = art['src']
    t = (f'<span class="tag on-art" style="left:20px;color:var(--mute)">Your SVG</span>'
         f'<span class="tag on-art" style="right:20px">In game</span>') if tags else ''
    switch = ''.join(f'<button class="{"on" if i == "Compare" else ""}">{i}</button>' for i in ('Compare', 'Game', 'Diff'))
    return f'''<div style="position:relative;width:{vw}px;height:{vh}px">
<div style="position:absolute;left:{x0}px;top:{y0}px;width:{dw}px;height:{dh}px">
  <img src="{src}" alt="" style="position:absolute;inset:0;width:{dw}px;height:{dh}px">
  <img src="{src}" alt="{art['name']}" style="position:absolute;inset:0;width:{dw}px;height:{dh}px;clip-path:inset(0 0 0 {x}px);filter:saturate(1.15) contrast(1.05)">
  <div style="position:absolute;top:0;bottom:0;left:{x - 1}px;width:2px;background:var(--ink);mix-blend-mode:difference"></div>
  <div style="position:absolute;top:50%;left:{x}px;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:var(--ink)"></div>
  {t}
  <div class="seg on-art" style="position:absolute;left:50%;bottom:20px;transform:translateX(-50%)">{switch}</div>
</div>
</div>'''


def prow(label, value, chev=True, small=''):
    s = f'<small style="margin-right:12px">{small}</small>' if small else ''
    return f'<div class="prow"><span>{label}</span><b>{s}{value}{CHEV if chev else ""}</b></div>'


SETTINGS3 = prow('Strokes', 'Full width') + prow('Gradients', 'Bands, step 12') + prow('Scale', '1')
RESULT = '<p class="result"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>'
COPY = '<div style="display:flex;flex-direction:column;align-items:center;gap:14px"><button class="primary">Copy LevelXML</button><button class="quiet">Download file</button></div>'
OPEN = '<button class="quiet" style="font-size:14px">Open another SVG</button>'

# Small pictures of what each option does, for concept 4.
BLOB = 'M14 44C6 30 16 10 38 12s44-2 48 18-10 26-36 24S20 56 14 44z'


def stroke_pic(width):
    stroke = f' stroke="#f1ecf6" stroke-width="{width}"' if width else ''
    return f'<svg viewBox="0 0 96 60"><path d="{BLOB}" fill="#5b7cff"{stroke}/></svg>'


def bands_pic():
    cols = ['#22306e', '#2c4796', '#3762bd', '#4a82d8', '#62a5ea', '#7cc8f5']
    rects = ''.join(f'<rect x="{i * 16}" y="0" width="16.5" height="60" fill="{c}"/>' for i, c in enumerate(cols))
    return f'<svg viewBox="0 0 96 60"><clipPath id="bc"><rect width="96" height="60" rx="10"/></clipPath><g clip-path="url(#bc)">{rects}</g></svg>'


def average_pic():
    return '<svg viewBox="0 0 96 60"><rect width="96" height="60" rx="10" fill="#4a7cc9"/></svg>'


def pics(label, items):
    inner = ''.join(f'<button class="pic{" on" if on else ""}">{svg}{name}</button>' for name, svg, on in items)
    return f'<div style="display:flex;flex-direction:column;gap:16px"><span class="h">{label}</span><div class="pics">{inner}</div></div>'


def stack(label, value, chev=True):
    c = CHEV if chev else ''
    return f'<div style="display:flex;flex-direction:column;gap:4px"><span class="h">{label}</span><b style="display:inline-flex;align-items:center;font-weight:500;font-size:15px">{value}{c}</b></div>'


def grp(title, rows, first=False):
    return f'<p class="h" style="margin:{0 if first else 18}px 0 2px">{title}</p>{rows}'


SHAPE_ALL = (prow('Strokes', 'Full width') + prow('Stroke precision', '0.25 px', False) + prow('Gradients', 'Bands')
             + prow('Color step', '12', False) + prow('Scale', '1', False))
POSITION_ALL = prow('Placement', 'Centered') + prow('X and Y', '400, 5200', False)
OUTPUT_ALL = prow('ID offset', '0', False) + prow('Group shapes', 'On', False) + prow('Merge same-color shapes', 'On', False)
FEWER = '<button class="quiet" style="margin-top:8px;font-size:14px">Fewer settings</button>'


def col_header():
    return f'<div style="position:absolute;top:40px;left:56px;right:48px;display:flex;justify-content:space-between;align-items:baseline"><span class="wordmark">svg2hw</span>{OPEN}</div>'


def buy_box(art, open_=False):
    title = f'<span style="font-size:34px;font-weight:600;letter-spacing:-.03em;line-height:1.1">{art["name"]}</span>'
    if open_:
        settings = f'<div class="tight" style="margin-top:28px">{grp("Shape", SHAPE_ALL, True)}{grp("Position", POSITION_ALL)}{grp("Output", OUTPUT_ALL)}</div>{FEWER}'
    else:
        settings = f'<div style="margin-top:36px">{SETTINGS3}</div><button class="quiet" style="margin-top:6px;font-size:14px">More settings</button>'
    return f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section>{viewer(960, 960, art)}</section>
<aside style="position:relative;display:flex;flex-direction:column;justify-content:{'flex-start' if open_ else 'center'};padding:{'112px' if open_ else '0'} 48px 0 56px">
  <span class="wordmark" style="position:absolute;top:40px;left:56px">svg2hw</span>
  <div style="display:flex;flex-direction:column;gap:12px;align-items:flex-start">{title}{OPEN}</div>
  <p class="result" style="margin-top:28px"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>
  {settings}
  <div style="margin-top:36px">{COPY}</div>
</aside>
</div>'''


def buy_box_band(art, open_=False):
    """Buy box for a drawing wider than the space beside the column: the controls become a band below."""
    title = f'<span style="font-size:30px;font-weight:600;letter-spacing:-.03em;line-height:1.1">{art["name"]}</span>'
    if open_:
        g = lambda t, r: f'<div class="tight" style="width:280px">{grp(t, r, True)}</div>'
        settings = f'<button class="quiet" style="font-size:14px;color:var(--ink)">Fewer</button>'
        below = f'<div style="display:flex;gap:72px;padding:0 56px 36px 192px">{g("Shape", SHAPE_ALL)}{g("Position", POSITION_ALL)}{g("Output", OUTPUT_ALL)}</div>'
        vh, align = 560, 'center'
    else:
        settings = f'<div style="display:flex;gap:44px;align-items:flex-end">{stack("Strokes", "Full width")}{stack("Gradients", "Bands, step 12")}{stack("Scale", "1")}<button class="quiet" style="font-size:14px">More</button></div>'
        below = ''
        vh, align = 720, 'center'
    return f'''<div class="board" style="display:flex;flex-direction:column">
<section>{viewer(1440, vh, art)}</section>
<div style="flex:1;display:grid;grid-template-columns:auto 1fr auto 300px;gap:56px;align-items:center;padding:0 56px;max-height:240px">
  <span class="wordmark">svg2hw</span>
  <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">
    <div style="display:flex;align-items:baseline;gap:20px">{title}{OPEN}</div>
    <p class="result"><b>124 shapes</b>, 0.4% different from your SVG.</p>
  </div>
  {settings}
  {COPY}
</div>
{below}
</div>'''


def mirror(art, open_=False):
    if open_:
        h = lambda t: f'<p class="h" style="margin:10px 0 -4px;color:var(--mute)">{t}</p>'
        settings = (f'<div style="margin-top:20px;display:flex;flex-direction:column;gap:12px">{h("Shape")}{stack("Strokes", "Full width")}{stack("Stroke precision", "0.25 px", False)}'
                    f'{stack("Gradients", "Bands, step 12")}{stack("Scale", "1", False)}{h("Position")}{stack("Placement", "Centered")}{stack("X and Y", "400, 5200", False)}'
                    f'{h("Output")}{stack("ID offset", "0", False)}{stack("Group, merge colors", "On, on", False)}</div>{FEWER}')
    else:
        settings = (f'<div style="margin-top:28px;display:flex;flex-direction:column;gap:18px">{stack("Strokes", "Full width")}{stack("Gradients", "Bands, step 12")}{stack("Scale", "1")}</div>'
                    '<button class="quiet" style="margin-top:24px;font-size:14px">More settings</button>')
    return f'''<div class="board" style="display:grid;grid-template-columns:1fr 960px 1fr">
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 32px 0 40px">
  <span class="wordmark" style="position:absolute;top:40px;left:40px">svg2hw</span>
  <span style="font-size:24px;font-weight:600;letter-spacing:-.02em">Your SVG</span>
  <div style="margin-top:28px;display:flex;flex-direction:column;gap:18px">{stack('File', art['name'], False)}{stack('Size', art['size'], False)}{stack('Paths', art['paths'], False)}</div>
  <div style="margin-top:32px">{OPEN}</div>
</aside>
<section>{viewer(960, 960, art, tags=False)}</section>
<aside style="display:flex;flex-direction:column;justify-content:center;padding:0 40px 0 32px">
  <span style="font-size:24px;font-weight:600;letter-spacing:-.02em">In game</span>
  {settings}
  <p class="result" style="margin-top:32px"><b>124 shapes</b>, 0.4%<br>different from yours.</p>
  <button class="primary" style="margin-top:20px;height:48px;font-size:15px">Copy</button>
</aside>
</div>'''


def result_first(art):
    return f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section>{viewer(960, 960, art)}</section>
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 48px 0 56px">
  {col_header()}
  <div style="display:flex;flex-direction:column;gap:14px">
    <span class="h">{art['name']}</span>
    <span class="big">0.4%</span>
    <p class="result">different from your SVG, in <b>124 shapes</b><br>and 4,816 vertices.</p>
  </div>
  <div style="margin-top:48px">
    {prow('Strokes', 'Full width')}{prow('Gradients', 'Bands')}{prow('Color step', '12', False)}{prow('Scale', '1', False)}
    {prow('Position', '', True, 'Centered, 400, 5200')}{prow('Output', '', True, 'Merged, grouped')}
  </div>
  <div style="margin-top:40px">{COPY}</div>
</aside>
</div>'''


def show_dont_name(art, open_=False):
    if open_:
        rows = (f'<div class="tight" style="margin-top:24px">{prow("Color step", "12", False)}{prow("Scale", "1", False)}{prow("Stroke precision", "0.25 px", False)}'
                f'{grp("Position", POSITION_ALL)}{grp("Output", OUTPUT_ALL)}</div>{FEWER}')
        gap = 20
    else:
        rows = f'<div style="margin-top:32px">{prow("Color step", "12", False)}{prow("Scale", "1", False)}</div><button class="quiet" style="margin-top:6px;font-size:14px">More settings</button>'
        gap = 40
    return f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section>{viewer(960, 960, art)}</section>
<aside class="{'small-pics' if open_ else ''}" style="position:relative;display:flex;flex-direction:column;justify-content:{'flex-start' if open_ else 'center'};padding:{'104px' if open_ else '0'} 48px 0 56px">
  {col_header()}
  <div style="display:flex;flex-direction:column;gap:{gap}px">
    {pics('Strokes', [('Full width', stroke_pic(5), True), ('1 px line', stroke_pic(1.2), False), ('None', stroke_pic(0), False)])}
    {pics('Gradients', [('Bands', bands_pic(), True), ('One color', average_pic(), False)])}
  </div>
  {rows}
  <div style="margin-top:{gap}px;display:flex;flex-direction:column;gap:24px">{RESULT}{COPY}</div>
</aside>
</div>'''


concepts = [('Buy box', buy_box), ('Mirror', mirror), ('Result first', result_first), ("Show, don't name", show_dont_name)]
SCALE = .5
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def shrunk(board, label):
    return (f'<figure style="margin:0;display:flex;flex-direction:column;gap:12px"><figcaption class="h" style="font-size:15px">{label}</figcaption>'
            f'<div style="width:{1440 * SCALE}px;height:{960 * SCALE}px;overflow:hidden"><div style="transform:scale({SCALE});transform-origin:0 0">{board}</div></div></figure>')


sections = ''
for i, (title, make) in enumerate(concepts):
    row = ''.join(shrunk(make(ARTS[k]), label) for k, label in [('square', 'Square, 1:1'), ('wide', 'Wide, 2:1'), ('tall', 'Tall, 2:3')])
    if make is buy_box:
        row += shrunk(buy_box_band(ARTS['wide']), 'Wide, 2:1, adapted: controls below')
        row += shrunk(buy_box(ARTS['square'], True), 'More settings open')
        row += shrunk(buy_box_band(ARTS['wide'], True), 'Wide, adapted, more settings open')
    elif make is not result_first:
        row += shrunk(make(ARTS['square'], True), 'More settings open')
    sections += f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {title}</h2><div style="display:flex;flex-wrap:wrap;gap:40px 32px;width:{3 * 1440 * SCALE + 64}px">{row}</div></section>'

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 8</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 8: other drawings</h1><p>The four concepts from round 7, each with a square, a wide and a tall SVG, at half size. The drawing is fitted into its area; the labels and the view switch are pinned to the drawing's edges, so they stay on the picture. Wide drawings leave empty bands beside a column, so 1 also shows the fix: when the drawing is wider than the space beside the column, the controls move to a band below. Concepts with a More settings link also show it open: the rest of the settings open in place, grouped, and nothing covers the drawing.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
