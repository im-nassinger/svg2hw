"""Writes out/index.html: round 5 of the svg2hw redesign. Mixes what the user liked in round 4:
the one-column layout (2), the before and after line (3) and the floating UI (4).

Principles for this round:
- The drawing is the subject. It gets the most space, and only the view switch touches it.
- Everything else lives in as few places as possible: what you look at, what you change,
  what you take.
- Only the three settings people change most are visible (Strokes, Gradients, Scale). The
  rest are one click away.
- The result is said once, as one sentence. Copy is the only accent.
- One page background, no borders. Concept 4 has one popover surface, because it is one.

The example drawing is woman.svg in this folder (third-party art, gitignored because the
repo is public). It is copied into out/ and shown with <img>.
"""
import pathlib, os, shutil

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
shutil.copyfile('woman.svg', OUT / 'woman.svg')

CSS = """
:root{--bg:#0c0a0f;--sheet:#17141c;--ink:#f1ecf6;--mute:#9a93a6;--faint:#5f5969;--accent:#c8ff4d}
*{box-sizing:border-box}
body{margin:0;background:#050407;color:var(--ink);font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button{white-space:nowrap;font:inherit;border:0;background:none;color:inherit;cursor:pointer;padding:0}
.page{display:flex;flex-direction:column;gap:112px;padding:64px;width:max-content}
.page>header h1{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}
.page>header p{margin:12px 0 0;color:var(--mute);font-size:17px;max-width:760px;line-height:1.5}
.opt h2{margin:0 0 20px;font-size:28px;font-weight:700;letter-spacing:-.01em}
.why{display:grid;grid-template-columns:repeat(3,1fr);gap:48px;margin-top:24px;max-width:1440px}
.why p{margin:0;color:var(--mute);font-size:15px;line-height:1.55}
.why b{display:block;color:var(--ink);font-weight:600;margin-bottom:4px}
.board{position:relative;width:1440px;height:960px;background:var(--bg);overflow:hidden}
.wordmark{font-size:21px;font-weight:800;letter-spacing:-.03em}
.primary{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 26px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;font-size:15px}
.quiet{display:inline-flex;align-items:center;height:48px;font-weight:500;font-size:15px;color:var(--mute)}
.chev{width:10px;height:10px;margin-left:8px;flex:none}
.file{display:inline-flex;align-items:center;gap:12px;font-size:15px;font-weight:500}
.file small{font-size:13px;color:var(--faint);font-weight:400}
.views{display:flex;gap:28px;font-size:14px;font-weight:500}
.views button{color:var(--faint)}
.views button.on{color:var(--ink)}
.pick{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left}
.pick span{font-size:12px;color:var(--faint);font-weight:500}
.pick b{display:inline-flex;align-items:center;font-size:15px;font-weight:500}
.more{font-size:14px;color:var(--mute);font-weight:500}
.result{font-size:15px;color:var(--mute)}
.result b{color:var(--ink);font-weight:500}
.prow{display:flex;justify-content:space-between;align-items:center;min-height:44px;font-size:15px}
.prow span{color:var(--mute)}
.prow b{display:inline-flex;align-items:center;font-weight:500}
.sheet-h{font-size:12px;color:var(--faint);font-weight:500;margin:20px 0 4px}
.art{display:block}
.sentence{font-size:30px;line-height:1.45;letter-spacing:-.015em;color:var(--mute);font-weight:400;margin:0;text-wrap:balance}
.sentence u{color:var(--ink);text-decoration-color:var(--faint);text-decoration-thickness:1px;text-underline-offset:7px;cursor:pointer}
"""

CHEV = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def art(size):
    return f'<img class="art" src="woman.svg" alt="Portrait of a woman" style="width:{size}px;height:{size}px">'


def file_switch():
    return f'<button class="file">woman.svg<small>1 of 4</small>{CHEV}</button>'


def views(active='Game'):
    return '<div class="views">' + ''.join(
        f'<button class="{"on" if v == active else ""}">{v}</button>' for v in ('Game', 'Source', 'Diff')) + '</div>'


def pick(label, value):
    return f'<button class="pick"><span>{label}</span><b>{value}{CHEV}</b></button>'


KEY_PICKS = pick('Strokes', 'Full width') + pick('Gradients', 'Bands, step 12') + pick('Scale', '1')
RESULT = '<span class="result"><b>124 shapes</b>, 0.4% different from your SVG</span>'


def prow(label, value, chev=True):
    return f'<div class="prow"><span>{label}</span><b>{value}{CHEV if chev else ""}</b></div>'


FLOAT_CSS = """
.float{background:rgba(23,20,28,.86);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-radius:22px}
.tag{position:absolute;top:16px;padding:7px 12px;border-radius:999px;background:rgba(12,10,15,.72);backdrop-filter:blur(10px);font-size:13px;font-weight:500}
.seg{display:flex;gap:2px;padding:4px;border-radius:999px}
.seg button{height:36px;padding:0 16px;border-radius:999px;font-size:14px;font-weight:500;color:var(--mute)}
.seg button.on{background:rgba(241,236,246,.1);color:var(--ink)}
.title{display:inline-flex;align-items:center;font-size:32px;font-weight:600;letter-spacing:-.025em}
.title .chev{width:14px;height:14px;margin-left:12px}
.title.s{font-size:22px;letter-spacing:-.02em}.title.s .chev{width:12px;height:12px;margin-left:10px}
.sec{display:flex;justify-content:space-between;align-items:center;min-height:48px;font-size:15px;font-weight:500}
.sec small{font-size:13px;color:var(--faint);font-weight:400}
"""


def compare(size, split=.5, tags=True):
    x = round(size * split)
    t = (f'<span class="tag" style="left:16px;color:var(--mute)">Your SVG</span>'
         f'<span class="tag" style="right:16px">In game</span>') if tags else ''
    return f'''<div style="position:relative;width:{size}px;height:{size}px;flex:none">
  <img class="art" src="woman.svg" alt="" style="position:absolute;inset:0;width:{size}px;height:{size}px">
  <img class="art" src="woman.svg" alt="Portrait of a woman" style="position:absolute;inset:0;width:{size}px;height:{size}px;clip-path:inset(0 0 0 {x}px);filter:saturate(1.15) contrast(1.05)">
  <div style="position:absolute;top:0;bottom:0;left:{x - 1}px;width:2px;background:var(--ink)"></div>
  <div style="position:absolute;top:50%;left:{x}px;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;background:var(--ink)"></div>
  {t}
</div>'''


def seg(items, active, cls='float'):
    return f'<div class="seg {cls}">' + ''.join(
        f'<button class="{"on" if i == active else ""}">{i}</button>' for i in items) + '</div>'


VIEWS = ('Compare', 'Game', 'Diff')
TITLE = f'<button class="title">woman.svg{CHEV}</button>'
TITLE_S = f'<button class="title s">woman.svg{CHEV}</button>'
RESULT_P = '<p class="result" style="margin:0;line-height:1.5"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>'
SETTINGS3 = prow('Strokes', 'Full width') + prow('Gradients', 'Bands, step 12') + prow('Scale', '1')
COPY_STACK = '<div style="display:flex;flex-direction:column;gap:6px"><button class="primary" style="width:100%">Copy LevelXML</button><button class="quiet" style="justify-content:center">Download file</button></div>'
MORE_ROWS = (f'<p class="sheet-h" style="margin-top:4px">Position in the level</p>{prow("Placement", "Centered")}{prow("X and Y", "400, 5200", False)}{prow("ID offset", "0", False)}'
             f'<p class="sheet-h">Output</p>{prow("Merge same-color shapes", "On", False)}{prow("Group shapes", "On", False)}{prow("Stroke precision", "0.25 px", False)}')

# 1 The straight mix: 2's column, 3's compare line, 4's floating view switch.
v1 = f'''<div class="board" style="display:grid;grid-template-columns:1fr 420px">
<section style="position:relative;display:flex;align-items:center;justify-content:center">
  {compare(760)}
  <div style="position:absolute;left:50%;bottom:28px;transform:translateX(-50%)">{seg(VIEWS, 'Compare')}</div>
</section>
<aside style="display:flex;flex-direction:column;padding:40px 56px 52px 8px">
  <span class="wordmark">svg2hw</span>
  <div style="margin-top:88px;display:flex;flex-direction:column;gap:14px">{TITLE}{RESULT_P}</div>
  <div style="margin-top:56px">{SETTINGS3}</div>
  <button class="more" style="align-self:flex-start;margin-top:12px">More settings</button>
  <div style="margin-top:auto">{COPY_STACK}</div>
</aside>
</div>'''
why1 = [('2 with the line from 3', 'The column is unchanged. The drawing is now the comparison: your SVG on the left of the line, the game on the right.'),
        ('The view switch floats on the drawing', 'It only changes the drawing, so it sits on it, centered under the picture, small and out of the way.'),
        ('Labels inside the picture', 'Your SVG and In game sit in the top corners of each half, on small floating tags.')]

# 2 The column floats: the drawing has the whole board, the column is one floating sheet over it.
v2 = f'''<div class="board">
<div style="position:absolute;inset:0;right:420px;display:flex;align-items:center;justify-content:center">{compare(800)}</div>
<span class="wordmark" style="position:absolute;top:40px;left:48px">svg2hw</span>
<div style="position:absolute;left:calc((100% - 420px) / 2);bottom:28px;transform:translateX(-50%)">{seg(VIEWS, 'Compare')}</div>
<aside class="float" style="position:absolute;top:24px;right:24px;bottom:24px;width:380px;display:flex;flex-direction:column;padding:32px 32px 28px">
  <div style="display:flex;flex-direction:column;gap:14px">{TITLE_S}{RESULT_P}</div>
  <div style="margin-top:40px">{SETTINGS3}</div>
  <button class="more" style="align-self:flex-start;margin-top:12px">More settings</button>
  <div style="margin-top:auto">{COPY_STACK}</div>
</aside>
</div>'''
why2 = [('The column becomes a sheet', 'Same order as 2, but on one floating surface, so it reads as a tool laid over the drawing, like the Adjust panel in 4.'),
        ('Inset on every side', 'The sheet keeps 24 px from the edges, so it looks placed, not docked, and the page around it stays one color.'),
        ('Wordmark leaves the column', 'The sheet only holds the work: the file, how it turned out, what to change, Copy.')]

# 3 Quiet column, settings on demand: the column says what and how; Adjust opens a floating sheet over the drawing.
v3 = f'''<div class="board" style="display:grid;grid-template-columns:1fr 420px">
<section style="position:relative;display:flex;align-items:center;justify-content:center">
  {compare(760)}
  <div style="position:absolute;left:50%;bottom:28px;transform:translateX(-50%)">{seg(VIEWS, 'Compare')}</div>
  <div class="float" style="position:absolute;top:96px;right:12px;width:380px;padding:16px 28px 22px">
    <p class="sheet-h" style="margin-top:4px">Shape</p>{SETTINGS3}{MORE_ROWS}
  </div>
</section>
<aside style="display:flex;flex-direction:column;padding:40px 56px 52px 8px">
  <span class="wordmark">svg2hw</span>
  <div style="margin-top:88px;display:flex;flex-direction:column;gap:14px">{TITLE}{RESULT_P}</div>
  <button class="sec" style="margin-top:48px;color:var(--ink)">Adjust<small>Full width, bands, scale 1</small></button>
  <div style="margin-top:auto">{COPY_STACK}</div>
</aside>
</div>'''
why3 = [('The column is just the story', 'Which file, how it turned out, Copy. One line, Adjust, sums up the settings in words.'),
        ('Settings float next to their button', 'Adjust opens one sheet with every setting, beside the column. Shown open here.'),
        ('Nothing is hidden twice', 'No More settings link: the sheet has all of them, grouped, so there is one place to look.')]

# 4 Floating everything: the drawing is the page; a file chip, a view switch and a compact column all float.
v4 = f'''<div class="board">
<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 300px 0 0">{compare(780)}</div>
<div class="float" style="position:absolute;top:24px;left:24px;display:flex;align-items:center;gap:28px;height:56px;padding:0 20px 0 24px;border-radius:999px">
  <span class="wordmark" style="font-size:19px">svg2hw</span>{file_switch()}
</div>
<div style="position:absolute;left:calc(50% - 150px);bottom:24px;transform:translateX(-50%)">{seg(VIEWS, 'Compare')}</div>
<aside class="float" style="position:absolute;top:24px;right:24px;width:340px;padding:24px 28px 24px">
  {RESULT_P}
  <div style="margin-top:20px">{SETTINGS3}</div>
  <button class="more" style="margin-top:8px">More settings</button>
  <button class="primary" style="width:100%;margin-top:24px">Copy LevelXML</button>
</aside>
</div>'''
why4 = [('Three small surfaces, one per job', 'Which file (top left), how to look (bottom), what to change and take (right). Each floats where its job is.'),
        ('The column shrinks to its content', 'It ends right after Copy instead of running the full height, so the drawing has more room around it.'),
        ('Biggest drawing of the five', 'Nothing is docked, so the comparison sits centered in all the free space, with room to grow on bigger screens.')]

# 5 Column with sections: every setting stays in the column, folded into named sections; the view switch floats.
v5 = f'''<div class="board" style="display:grid;grid-template-columns:1fr 420px">
<section style="position:relative;display:flex;align-items:center;justify-content:center">
  {compare(760)}
  <div style="position:absolute;left:50%;bottom:28px;transform:translateX(-50%)">{seg(VIEWS, 'Compare')}</div>
</section>
<aside style="display:flex;flex-direction:column;padding:40px 56px 52px 8px">
  <span class="wordmark">svg2hw</span>
  <div style="margin-top:88px;display:flex;flex-direction:column;gap:14px">{TITLE}{RESULT_P}</div>
  <div style="margin-top:48px">
    <button class="sec" style="width:100%">Shape</button>
    {SETTINGS3}
    <button class="sec" style="width:100%;margin-top:8px">Position<small>Centered, 400, 5200</small></button>
    <button class="sec" style="width:100%">Output<small>Merged, grouped</small></button>
  </div>
  <div style="margin-top:auto">{COPY_STACK}</div>
</aside>
</div>'''
why5 = [('Every setting in one column', 'Nothing floats over the drawing except the view switch. Sections fold, so the column stays short.'),
        ('Folded sections say their values', 'Position and Output show what they are set to, so you know without opening them.'),
        ('Shape is open by default', 'It holds the settings that change the result most. The others are set once per level.')]

boards = [
    ('Column and compare', v1, why1),
    ('Floating column', v2, why2),
    ('Quiet column, Adjust sheet', v3, why3),
    ('Floating everything', v4, why4),
    ('Column with sections', v5, why5),
]

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def why_html(items):
    return '<div class="why">' + ''.join(f'<p><b>{t}</b>{d}</p>' for t, d in items) + '</div>'


sections = ''.join(
    f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {t}</h2>{body}{why_html(why)}</section>'
    for i, (t, body, why) in enumerate(boards))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 5</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 5</h1><p>Built from round 4: the one column from 2, the before and after line from 3, and the floating UI from 4. The five differ in how much floats. Under each board: why things are where they are.</p></header>
{sections}
</div></body></html>'''
html = html.replace('</style>', FLOAT_CSS + '</style>', 1)
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
