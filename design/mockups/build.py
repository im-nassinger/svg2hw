"""Writes out/index.html: round 12 of the svg2hw redesign, the first screen (before a file is loaded).

The user doesn't like the current first screen (centered "Drop an SVG / anywhere.", one sentence,
lime "Choose a file", "Try an example") and gave no details, so this round shows five clearly
different directions, each at a desktop and a laptop size. Rounds 1 to 11 (the loaded screen)
are in git history.

Rules kept: portfolio look, dark only, lime only for the primary action, no borders, shadows,
gradients or emojis, one page background, only things on the drawing get a backing, minimal text.
"""
import pathlib, os, shutil

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
shutil.copyfile('../../test-svgs/example.svg', OUT / 'example.svg')

CSS = """
:root{--bg:#0c0a0f;--ink:#f1ecf6;--mute:#9a93a6;--faint:#5f5969;--raised:#1e1a25;--accent:#c8ff4d}
*{box-sizing:border-box}
body{margin:0;background:#050407;color:var(--ink);font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button{white-space:nowrap;font:inherit;border:0;background:none;color:inherit;cursor:pointer;padding:0;text-align:left}
p,h1{margin:0}
.page{display:flex;flex-direction:column;gap:112px;padding:64px;width:max-content}
.page>header h1{font-size:40px;font-weight:700;letter-spacing:-.02em}
.page>header p{margin-top:12px;color:var(--mute);font-size:17px;max-width:820px;line-height:1.5}
.opt h2{margin:0 0 8px;font-size:28px;font-weight:700;letter-spacing:-.01em}
.opt>p{margin-bottom:24px;color:var(--mute);font-size:16px;max-width:900px;line-height:1.5}
.h{font-size:13px;font-weight:500;color:var(--faint)}
.board{position:relative;background:var(--bg);overflow:hidden}
.wordmark{font-size:21px;font-weight:800;letter-spacing:-.03em}
.primary{display:inline-flex;align-items:center;justify-content:center;height:52px;padding:0 32px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;font-size:16px}
.quiet{font-weight:500;font-size:14px;color:var(--mute)}
.on-art{background:rgba(12,10,15,.66);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.seg{display:flex;gap:2px;padding:4px;border-radius:999px}
.seg button{height:38px;padding:0 18px;border-radius:999px;font-size:14px;font-weight:500;color:var(--mute)}
.seg button.on{background:rgba(241,236,246,.14);color:var(--ink)}
.prow{display:flex;justify-content:space-between;align-items:center;min-height:38px;font-size:15px}
.prow span{color:var(--mute)}
.prow b{font-weight:500}
.short .prow{min-height:29px;font-size:14px}
"""

EXAMPLE = dict(src='example.svg', w=320, h=200)
SIZES = [(1440, 960, 'Desktop, 1440 by 960'), (1280, 720, 'Laptop, 1280 by 720')]
COLUMN = 480

ROWS = [('Strokes', 'Full width'), ('Stroke precision', '0.25 px'), ('Gradients', 'Bands'), ('Color step', '12'),
        ('Width', '320'), ('Height', '200'), ('Placement', 'Centered'), ('X', '400'), ('Y', '5200'),
        ('ID offset', '0'), ('Group', 'On'), ('Merge colors', 'On'), ('Decimals', '2')]


def rows(dim=False):
    style = 'opacity:.28' if dim else ''
    return f'<div style="{style}">' + ''.join(f'<div class="prow"><span>{l}</span><b>{v}</b></div>' for l, v in ROWS) + '</div>'


def drawing(vw, vh, art, switch=True, pad=0):
    """The drawing fitted into vw by vh with the compare line; the game half is faked with a filter."""
    k = min((vw - 2 * pad) / art['w'], (vh - 2 * pad) / art['h'])
    dw, dh = round(art['w'] * k), round(art['h'] * k)
    x0, y0 = (vw - dw) // 2, (vh - dh) // 2
    x = dw // 2
    seg = ('<div class="seg on-art" style="position:absolute;left:50%;bottom:20px;transform:translateX(-50%)">'
           '<button class="on">Compare</button><button>Game</button>'
           '<button>Diff<span style="color:var(--faint);margin-left:8px">0.4%</span></button></div>') if switch else ''
    return f'''<div style="position:relative;width:{vw}px;height:{vh}px">
<div style="position:absolute;left:{x0}px;top:{y0}px;width:{dw}px;height:{dh}px">
  <img src="{art['src']}" alt="" style="position:absolute;inset:0;width:{dw}px;height:{dh}px">
  <img src="{art['src']}" alt="" style="position:absolute;inset:0;width:{dw}px;height:{dh}px;clip-path:inset(0 0 0 {x}px);filter:saturate(1.25) contrast(1.08)">
  <div style="position:absolute;top:0;bottom:0;left:{x - 1}px;width:2px;background:var(--ink);mix-blend-mode:difference"></div>
  <div style="position:absolute;top:50%;left:{x}px;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:var(--ink)"></div>
  {seg}
</div></div>'''


def wordmark(left=56, top=40):
    return f'<span class="wordmark" style="position:absolute;top:{top}px;left:{left}px">svg2hw</span>'


def column(h, inner):
    short = ' short' if h < 800 else ''
    return (f'<aside class="{short}" style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:40px 48px 0 56px;height:{h}px">'
            f'{wordmark()}{inner}</aside>')


# 1. Same layout as the loaded screen, waiting for a file.
def waiting(w, h):
    vw = w - COLUMN
    big = 72 if h > 800 else 60
    left = (f'<section style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:{h}px">'
            f'<h1 style="font-size:{big}px;font-weight:600;letter-spacing:-.045em;line-height:.95;color:var(--faint);text-align:center">Drop an SVG<br>here</h1></section>')
    col = (f'<span style="font-size:30px;font-weight:600;letter-spacing:-.03em;color:var(--faint)">No file yet</span>'
           f'<div style="margin-top:28px">{rows(dim=True)}</div>'
           f'<div style="margin-top:32px;display:flex;align-items:center;gap:24px"><button class="primary" style="flex:1">Choose a file</button>'
           f'<button class="quiet">Try an example</button></div>')
    return f'<div class="board" style="width:{w}px;height:{h}px;display:grid;grid-template-columns:{vw}px 1fr">{left}{column(h, col)}</div>'


# 2. Opens with the example already loaded; the column asks for your own file.
def example_open(w, h):
    vw = w - COLUMN
    col = (f'<h1 style="font-size:30px;font-weight:600;letter-spacing:-.03em;line-height:1.1">Drop your SVG anywhere</h1>'
           f'<p style="margin-top:10px;font-size:15px;color:var(--mute)">This is an example. Drag the line to compare.</p>'
           f'<div style="margin-top:24px">{rows()}</div>'
           f'<div style="margin-top:32px"><button class="primary" style="width:100%">Choose a file</button></div>')
    return f'<div class="board" style="width:{w}px;height:{h}px;display:grid;grid-template-columns:{vw}px 1fr"><section>{drawing(vw, h, EXAMPLE)}</section>{column(h, col)}</div>'


# 3. Before and after: the promise on the left, the proof on the right.
def before_after(w, h):
    half = w // 2
    big = 76 if h > 800 else 62
    left = (f'<section style="position:relative;display:flex;flex-direction:column;justify-content:center;gap:28px;padding:0 64px 0 96px;height:{h}px">'
            f'{wordmark(56)}'
            f'<h1 style="font-size:{big}px;font-weight:600;letter-spacing:-.045em;line-height:.95">Your SVG,<br><span style="color:var(--faint)">in Happy Wheels.</span></h1>'
            f'<p style="font-size:18px;color:var(--mute);max-width:420px">Drop a file anywhere, then paste the shapes into the level editor.</p>'
            f'<div style="display:flex;align-items:center;gap:28px;margin-top:8px"><button class="primary">Choose a file</button><button class="quiet">Try an example</button></div></section>')
    right = f'<section>{drawing(w - half, h, EXAMPLE, switch=False, pad=56)}</section>'
    return f'<div class="board" style="width:{w}px;height:{h}px;display:grid;grid-template-columns:{half}px 1fr">{left}{right}</div>'


# 4. One button, almost no words.
def one_button(w, h):
    return (f'<div class="board" style="width:{w}px;height:{h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px">'
            f'{wordmark(48)}'
            f'<button class="primary" style="height:64px;padding:0 44px;font-size:19px">Choose an SVG</button>'
            f'<span class="h" style="font-size:15px">or drop it anywhere</span>'
            f'<button class="quiet" style="position:absolute;bottom:40px">Try an example</button></div>')


# 5. Poster: huge left-aligned type, the action in the bottom corner.
def poster(w, h):
    big = 168 if h > 800 else 128
    return (f'<div class="board" style="width:{w}px;height:{h}px;display:flex;flex-direction:column;justify-content:space-between;padding:40px 56px 56px">'
            f'<span class="wordmark">svg2hw</span>'
            f'<h1 style="font-size:{big}px;font-weight:700;letter-spacing:-.055em;line-height:.86">SVG in.<br><span style="color:var(--faint)">Happy Wheels out.</span></h1>'
            f'<div style="display:flex;align-items:center;justify-content:space-between">'
            f'<div style="display:flex;align-items:center;gap:28px"><button class="primary">Choose a file</button><button class="quiet">Try an example</button></div>'
            f'<span class="h" style="font-size:15px">Or drop it anywhere</span></div></div>')


OPTIONS = [
    ('Same layout, waiting', waiting,
     'The loaded screen without a file: the drawing area asks for the SVG, the settings are already there but faint. Loading a file fills it in, nothing moves.'),
    ('Example open', example_open,
     'You land on the example, already converted, with the compare line. You can try the settings right away; your own file replaces it.'),
    ('Before and after', before_after,
     'The promise on the left, the proof on the right: a drawing split between the SVG and the game.'),
    ('One button', one_button,
     'Almost no words. One big lime button, one hint, the example at the bottom.'),
    ('Poster', poster,
     'Big left-aligned type that says what it does, the actions in the bottom corner.'),
]

SCALE = .5
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def shrunk(board, w, h, label):
    return (f'<figure style="margin:0;display:flex;flex-direction:column;gap:12px"><figcaption class="h" style="font-size:15px">{label}</figcaption>'
            f'<div style="width:{w * SCALE}px;height:{h * SCALE}px;overflow:hidden"><div style="transform:scale({SCALE});transform-origin:0 0">{board}</div></div></figure>')


sections = ''
for i, (title, make, why) in enumerate(OPTIONS):
    row = ''.join(shrunk(make(w, h), w, h, label) for w, h, label in SIZES)
    sections += (f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {title}</h2><p>{why}</p>'
                 f'<div style="display:flex;align-items:flex-start;gap:32px">{row}</div></section>')

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw first screen, round 12</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw first screen, round 12</h1><p>What you see before loading an SVG. Five clearly different directions, each at a desktop and a laptop size. Pick one or more and I'll make variations.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
