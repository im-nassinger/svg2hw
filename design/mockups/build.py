"""Writes out/index.html: round 4 of the svg2hw redesign, five concepts with intent.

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


# 1 Look, change, take. Three bands from top to bottom, in the order you use them.
v1 = f'''<div class="board">
<header style="position:absolute;top:36px;left:170px;right:170px;display:flex;justify-content:space-between;align-items:center">
  <span class="wordmark">svg2hw</span>{file_switch()}
</header>
<div style="position:absolute;top:112px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:22px">{views()}{art(600)}</div>
<footer style="position:absolute;left:170px;right:170px;bottom:52px;display:flex;justify-content:space-between;align-items:flex-end">
  <div style="display:flex;gap:44px;align-items:flex-end">{KEY_PICKS}<button class="more" style="padding-bottom:2px">More settings</button></div>
  <div style="display:flex;gap:28px;align-items:center">{RESULT}<button class="primary">Copy LevelXML</button></div>
</footer>
</div>'''
why1 = [('Read it top to bottom', 'File on top, the drawing in the middle, the controls and Copy under it. That is the order you use them.'),
        ('Three settings, not fifteen', 'Strokes, gradients and scale change the result most. Position, IDs and grouping wait under More settings.'),
        ('The result sits by Copy', 'You check the numbers right before you copy, so they share a line with the button.')]

# 2 One column. Everything you read or touch is in one column, in order; the drawing has the rest.
v2 = f'''<div class="board" style="display:grid;grid-template-columns:1fr 420px">
<section style="position:relative;display:flex;align-items:center;justify-content:center">
  <div style="position:absolute;top:40px;left:56px">{views()}</div>
  {art(760)}
</section>
<aside style="display:flex;flex-direction:column;padding:40px 56px 52px 8px">
  <span class="wordmark">svg2hw</span>
  <div style="margin-top:88px;display:flex;flex-direction:column;gap:14px">
    <button style="display:inline-flex;align-items:center;font-size:32px;font-weight:600;letter-spacing:-.025em">woman.svg{CHEV.replace('class="chev"', 'class="chev" style="width:14px;height:14px;margin-left:12px"')}</button>
    <p class="result" style="margin:0;line-height:1.5"><b>124 shapes</b> and 4,816 vertices.<br>0.4% different from your SVG.</p>
  </div>
  <div style="margin-top:56px">{prow('Strokes', 'Full width')}{prow('Gradients', 'Bands, step 12')}{prow('Scale', '1')}</div>
  <button class="more" style="align-self:flex-start;margin-top:12px">More settings</button>
  <div style="margin-top:auto;display:flex;flex-direction:column;gap:6px">
    <button class="primary" style="width:100%">Copy LevelXML</button>
    <button class="quiet" style="justify-content:center">Download file</button>
  </div>
</aside>
</div>'''
why2 = [('One place to look', 'Everything that is not the drawing is in the right column, so the eye only ever goes to two places.'),
        ('The column reads as a story', 'Which file, how it turned out, what you can change, then Copy at the end, where the column finishes.'),
        ('The file is the title', 'You are working on one drawing at a time, so its name is the biggest text. The other three are in its menu.')]

# 3 Before and after. The drawing answers "does it look right?" by itself: drag to compare.
v3 = f'''<div class="board">
<header style="position:absolute;top:36px;left:170px;right:170px;display:flex;justify-content:space-between;align-items:center">
  <span class="wordmark">svg2hw</span>{file_switch()}
</header>
<div style="position:absolute;top:112px;left:50%;transform:translateX(-50%);width:640px;height:640px">
  <img class="art" src="woman.svg" alt="" style="position:absolute;inset:0;width:640px;height:640px">
  <img class="art" src="woman.svg" alt="Portrait of a woman" style="position:absolute;inset:0;width:640px;height:640px;clip-path:inset(0 0 0 50%);filter:saturate(1.15) contrast(1.05)">
  <div style="position:absolute;top:-8px;bottom:-8px;left:319px;width:2px;background:var(--ink)"></div>
  <div style="position:absolute;top:50%;left:320px;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;background:var(--ink)"></div>
  <span style="position:absolute;top:-34px;left:0;font-size:14px;font-weight:500;color:var(--mute)">Your SVG</span>
  <span style="position:absolute;top:-34px;right:0;font-size:14px;font-weight:500">In game</span>
</div>
<footer style="position:absolute;left:170px;right:170px;bottom:52px;display:flex;justify-content:space-between;align-items:flex-end">
  <div style="display:flex;gap:44px;align-items:flex-end">{KEY_PICKS}<button class="more" style="padding-bottom:2px">More settings</button></div>
  <div style="display:flex;gap:28px;align-items:center">{RESULT}<button class="primary">Copy LevelXML</button></div>
</footer>
</div>'''
why3 = [('The comparison is the tool', 'The point of the page is to see whether the game version matches. Dragging one line does that better than three tabs.'),
        ('Labels sit on what they name', 'Your SVG over the left half, In game over the right half. No legend to decode.'),
        ('Same bottom line as 1', 'Settings on the left, result and Copy on the right, so the two concepts can be mixed.')]

# 4 Nothing until you ask. The page is the drawing and Copy; settings open as one popover.
v4 = f'''<div class="board">
<header style="position:absolute;top:36px;left:56px;right:56px;display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:center;gap:48px"><span class="wordmark">svg2hw</span>{file_switch()}</div>
  <div style="display:flex;align-items:center;gap:32px"><button class="quiet" style="color:var(--ink)">Adjust</button><button class="primary">Copy LevelXML</button></div>
</header>
<div style="position:absolute;top:120px;left:56px;right:56px;bottom:56px;display:flex;align-items:center;justify-content:center">{art(720)}</div>
<div style="position:absolute;left:56px;bottom:48px">{views()}</div>
<div style="position:absolute;right:56px;bottom:48px" class="result"><b>124 shapes</b>, 0.4% different</div>
<div style="position:absolute;top:104px;right:56px;width:380px;padding:12px 28px 24px;border-radius:24px;background:var(--sheet)">
  {prow('Strokes', 'Full width')}{prow('Gradients', 'Bands')}{prow('Color step', '12', False)}{prow('Scale', '1', False)}
  <p class="sheet-h">Position in the level</p>
  {prow('Placement', 'Centered')}{prow('X and Y', '400, 5200', False)}
  <p class="sheet-h">Output</p>
  {prow('Merge same-color shapes', 'On', False)}{prow('Group shapes', 'On', False)}
</div>
</div>'''
why4 = [('Most visits are drop and copy', 'So the closed page shows only the drawing, the file and Copy. Shown here with Adjust open.'),
        ('One surface, when it is needed', 'Settings appear next to the button that opened them and close when you click the drawing.'),
        ('Corners hold what the drawing needs', 'View switch bottom left, the result bottom right, both small, both about the drawing above them.')]

# 5 Settings as a sentence. What it will do is written out, and each value is a choice you can click.
v5 = f'''<div class="board">
<header style="position:absolute;top:36px;left:200px;right:200px;display:flex;justify-content:space-between;align-items:center">
  <span class="wordmark">svg2hw</span>{file_switch()}
</header>
<div style="position:absolute;top:104px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:20px">{views()}{art(520)}</div>
<div style="position:absolute;left:200px;right:200px;bottom:52px;display:flex;flex-direction:column;gap:36px">
  <p class="sentence">Strokes at <u>full width</u>, gradients in <u>bands</u> every <u>12</u> levels, drawn at scale <u>1</u> and <u>centered</u> in the level.</p>
  <div style="display:flex;justify-content:space-between;align-items:center">
    <div style="display:flex;gap:36px;align-items:center">{RESULT}<button class="more">More settings</button></div>
    <button class="primary">Copy LevelXML</button>
  </div>
</div>
</div>'''
why5 = [('Says what it will do', 'Instead of a form, one sentence describes the conversion. Each underlined word is a menu.'),
        ('No labels needed', 'The sentence is its own label, so the settings take one line of text instead of a grid.'),
        ('Room for the drawing', 'Everything below the drawing is two lines: what it does, and what came out with Copy.')]

boards = [
    ('Look, change, take', v1, why1),
    ('One column', v2, why2),
    ('Before and after', v3, why3),
    ('Nothing until you ask', v4, why4),
    ('Settings as a sentence', v5, why5),
]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;display=swap" rel="stylesheet">'


def why_html(items):
    return '<div class="why">' + ''.join(f'<p><b>{t}</b>{d}</p>' for t, d in items) + '</div>'


sections = ''.join(
    f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {t}</h2>{body}{why_html(why)}</section>'
    for i, (t, body, why) in enumerate(boards))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 4</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 4</h1><p>Five concepts, each built around one idea. The drawing gets the space, three settings are visible and the rest wait one click away, the result is one sentence, and Copy is the only accent. Under each board: why things are where they are.</p></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
