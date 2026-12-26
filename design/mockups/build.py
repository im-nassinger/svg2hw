"""Writes out/index.html: round 7 of the svg2hw redesign.

Round 6 feedback: never show a list of files. Most people upload one SVG, copy and close
the page, so the page handles one file: its name, Open another SVG, and drop anywhere.

Feedback so far: the one column (round 4, 2), the before and after line (round 4, 3) and the
floating UI (round 4, 4) were liked. Round 5 glued them together and left the column mostly
empty, with floating surfaces over plain page. Rules for this round:
- The drawing bleeds: it runs the full height of the board, edge to edge, no frame.
- Only what sits on the drawing gets a background. Nothing floats over plain page.
- The column holds what earns its height (the result, the settings, Copy), as one block.
- One page background, no borders, Copy is the only accent.

The example drawing is woman.svg in this folder (third-party art, gitignored because the repo
is public).
"""
import pathlib, os, shutil

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
shutil.copyfile('woman.svg', OUT / 'woman.svg')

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
"""

CHEV = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def compare(size, tags=True):
    x = size // 2
    t = (f'<span class="tag on-art" style="left:20px;color:var(--mute)">Your SVG</span>'
         f'<span class="tag on-art" style="right:20px">In game</span>') if tags else ''
    return f'''<div style="position:relative;width:{size}px;height:{size}px;flex:none">
  <img src="woman.svg" alt="" style="position:absolute;inset:0;width:{size}px;height:{size}px">
  <img src="woman.svg" alt="Portrait of a woman" style="position:absolute;inset:0;width:{size}px;height:{size}px;clip-path:inset(0 0 0 {x}px);filter:saturate(1.15) contrast(1.05)">
  <div style="position:absolute;top:0;bottom:0;left:{x - 1}px;width:2px;background:var(--ink)"></div>
  <div style="position:absolute;top:50%;left:{x}px;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:var(--ink)"></div>
  {t}
</div>'''


def views(style):
    items = ('Compare', 'Game', 'Diff')
    return f'<div class="seg on-art" style="position:absolute;{style}">' + ''.join(
        f'<button class="{"on" if i == "Compare" else ""}">{i}</button>' for i in items) + '</div>'


def prow(label, value, chev=True, small=''):
    s = f'<small style="margin-right:12px">{small}</small>' if small else ''
    return f'<div class="prow"><span>{label}</span><b>{s}{value}{CHEV if chev else ""}</b></div>'


SETTINGS3 = prow('Strokes', 'Full width') + prow('Gradients', 'Bands, step 12') + prow('Scale', '1')
RESULT = '<p class="result"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>'
COPY = '<div style="display:flex;flex-direction:column;align-items:center;gap:14px"><button class="primary">Copy LevelXML</button><button class="quiet">Download file</button></div>'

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


OPEN = '<button class="quiet" style="font-size:14px">Open another SVG</button>'
TITLE = '<span style="font-size:34px;font-weight:600;letter-spacing:-.03em;line-height:1.1">woman.svg</span>'

# 0 The first screen: before a file, the page asks for one thing.
v0 = f'''<div class="board">
<span class="wordmark" style="position:absolute;top:40px;left:48px">svg2hw</span>
<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center">
  <h3 style="margin:0;font-size:84px;font-weight:600;letter-spacing:-.045em;line-height:.95">Drop an SVG<br><span style="color:var(--faint)">anywhere.</span></h3>
  <p class="result" style="font-size:18px;max-width:520px">It becomes shapes you paste straight into the Happy Wheels level editor.</p>
  <button class="primary" style="width:auto;padding:0 32px;margin-top:12px">Choose a file</button>
</div>
</div>'''
why0 = [('One thing to do', 'Before a file, there is nothing to set or check, so the page only asks for the file.'),
        ('The whole page is the target', 'Dropping works anywhere, so there is no box to aim at, and no border to draw.'),
        ('Same after it loads', 'Dropping another file later replaces the drawing. That is the whole file handling.')]

# 1 Buy box: like a product page, the column is one block, centered, that ends in Copy.
v1 = f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section style="position:relative">{compare(960)}{views('left:50%;bottom:28px;transform:translateX(-50%)')}</section>
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 56px">
  <span class="wordmark" style="position:absolute;top:40px;left:56px">svg2hw</span>
  <div style="display:flex;flex-direction:column;gap:12px;align-items:flex-start">{TITLE}{OPEN}</div>
  <p class="result" style="margin-top:28px"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>
  <div style="margin-top:36px">{SETTINGS3}</div>
  <button class="quiet" style="margin-top:6px;font-size:14px">More settings</button>
  <div style="margin-top:40px">{COPY}</div>
</aside>
</div>'''
why1 = [('One block, one ending', 'Name, result, the three settings, Copy. It reads top to bottom like a product page and ends on the action.'),
        ('Centered, not stretched', 'The block sits in the middle of the column, so there is no gap between the settings and Copy.'),
        ('One file at a time', 'The name is the title. Open another SVG, or a drop anywhere, replaces it.')]

# 2 Mirror: left of the line is your SVG, right of it is the game version with its settings and Copy.
def stack(label, value):
    return f'<div style="display:flex;flex-direction:column;gap:4px"><span class="h">{label}</span><b style="display:inline-flex;align-items:center;font-weight:500;font-size:15px">{value}{CHEV}</b></div>'


v2 = f'''<div class="board" style="display:grid;grid-template-columns:1fr 960px 1fr">
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 32px 0 40px">
  <span class="wordmark" style="position:absolute;top:40px;left:40px">svg2hw</span>
  <span style="font-size:24px;font-weight:600;letter-spacing:-.02em">Your SVG</span>
  <div style="margin-top:28px;display:flex;flex-direction:column;gap:18px">
    <div style="display:flex;flex-direction:column;gap:4px"><span class="h">File</span><b style="font-weight:500;font-size:15px">woman.svg</b></div>
    <div style="display:flex;flex-direction:column;gap:4px"><span class="h">Size</span><b style="font-weight:500;font-size:15px">300 by 300 mm</b></div>
    <div style="display:flex;flex-direction:column;gap:4px"><span class="h">Paths</span><b style="font-weight:500;font-size:15px">297</b></div>
  </div>
  <div style="margin-top:32px">{OPEN}</div>
</aside>
<section style="position:relative">{compare(960, tags=False)}{views('left:50%;bottom:28px;transform:translateX(-50%)')}</section>
<aside style="display:flex;flex-direction:column;justify-content:center;padding:0 40px 0 32px">
  <span style="font-size:24px;font-weight:600;letter-spacing:-.02em">In game</span>
  <div style="margin-top:28px;display:flex;flex-direction:column;gap:18px">{stack('Strokes', 'Full width')}{stack('Gradients', 'Bands, step 12')}{stack('Scale', '1')}</div>
  <button class="quiet" style="margin-top:24px;font-size:14px">More settings</button>
  <p class="result" style="margin-top:32px"><b>124 shapes</b>, 0.4%<br>different from yours.</p>
  <button class="primary" style="margin-top:20px;height:48px;font-size:15px">Copy</button>
</aside>
</div>'''
why2 = [('Left of the line is the input', 'Your SVG and what it is made of sit beside the half that shows it.'),
        ('Right of the line is the output', 'The settings that shape the game version, the result and Copy sit beside the half that shows it.'),
        ('Both sides start level', 'Each side is one centered block with a heading at the same height, so the screen is symmetric around the line.')]

# 3 Result first: the column opens with how close it came out, then every setting, then Copy.
v3 = f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section style="position:relative">{compare(960)}{views('left:50%;bottom:28px;transform:translateX(-50%)')}</section>
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 48px 0 56px">
  <div style="position:absolute;top:40px;left:56px;right:48px;display:flex;justify-content:space-between;align-items:baseline"><span class="wordmark">svg2hw</span>{OPEN}</div>
  <div style="display:flex;flex-direction:column;gap:14px">
    <span class="h">woman.svg</span>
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
why3 = [('Lead with the answer', 'The first thing you want to know is how close it came out, so it is the biggest thing in the column.'),
        ('Every setting, none hidden', 'The shape settings are open; Position and Output show their values in one line each and open on click.'),
        ('The file is a caption', 'You came with one drawing, so its name is a small label over the result, and Open another sits by the wordmark.')]

# 4 Show, don't name: settings are small pictures of what each choice does.
v4 = f'''<div class="board" style="display:grid;grid-template-columns:960px 1fr">
<section style="position:relative">{compare(960)}{views('left:50%;bottom:28px;transform:translateX(-50%)')}</section>
<aside style="position:relative;display:flex;flex-direction:column;justify-content:center;padding:0 48px 0 56px">
  <div style="position:absolute;top:40px;left:56px;right:48px;display:flex;justify-content:space-between;align-items:baseline"><span class="wordmark">svg2hw</span>{OPEN}</div>
  <div style="display:flex;flex-direction:column;gap:40px">
    {pics('Strokes', [('Full width', stroke_pic(5), True), ('1 px line', stroke_pic(1.2), False), ('None', stroke_pic(0), False)])}
    {pics('Gradients', [('Bands', bands_pic(), True), ('One color', average_pic(), False)])}
  </div>
  <div style="margin-top:32px">{prow('Color step', '12', False)}{prow('Scale', '1', False)}</div>
  <button class="quiet" style="margin-top:6px;font-size:14px">More settings</button>
  <div style="margin-top:40px;display:flex;flex-direction:column;gap:24px">{RESULT}{COPY}</div>
</aside>
</div>'''
why4 = [('Pictures instead of words', 'Each choice shows what it does to a shape: a thick outline, a thin one, none; bands or one flat color.'),
        ('The choices fill the column', 'The pictures give the column its weight, so there is no gap between the settings and Copy.'),
        ('Numbers stay as numbers', 'Color step and scale have no picture worth drawing, so they are plain rows under the pictures.')]

boards = [
    ('First screen', v0, why0),
    ('Buy box', v1, why1),
    ('Mirror', v2, why2),
    ('Result first', v3, why3),
    ('Show, don\'t name', v4, why4),
]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def why_html(items):
    return '<div class="why">' + ''.join(f'<p><b>{t}</b>{d}</p>' for t, d in items) + '</div>'


sections = ''.join(
    f'<section class="opt" id="o{i}"><h2>{i}. {t}</h2>{body}{why_html(why)}</section>'
    for i, (t, body, why) in enumerate(boards))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 7</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 7</h1><p>One file at a time: most people drop one SVG, copy and leave. 0 is the first screen, shared by all. 1 to 4 are the page after the drop. The drawing bleeds edge to edge, only what sits on it gets a background, and every column is one block with no empty stretch.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
