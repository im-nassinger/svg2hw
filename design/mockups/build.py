"""Writes out/index.html: round 3 of the svg2hw redesign, five variations of Desk.

Rules: one page background, no borders, no panels. Group by spacing, alignment and
type. The accent marks only the primary action and the active state.

The example drawing is the windmill SVG from ~/Downloads (not committed: third-party
art). It is copied into out/ and shown with <img>.
"""
import pathlib, os, shutil

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
ART_SRC = pathlib.Path.home() / 'Downloads' / 'mohamed_hassan-windmill-10392174.svg'
shutil.copyfile(ART_SRC, OUT / 'windmill.svg')
ASPECT = 699.99 / 496.97

CSS = """
:root{--bg:#0c0a0f;--ink:#f1ecf6;--mute:#8d8698;--faint:#5c5666;--accent:#c8ff4d;--warn:#ffb347}
*{box-sizing:border-box}
body{margin:0;background:#050407;color:var(--ink);font-family:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button{white-space:nowrap;font:inherit;border:0;background:none;color:inherit;cursor:pointer;padding:0}
.page{display:flex;flex-direction:column;gap:96px;padding:56px;width:max-content}
.page>header h1{margin:0;font-size:40px;font-weight:700;letter-spacing:-.02em}
.page>header p{margin:8px 0 0;color:var(--mute);font-size:16px}
.page nav{display:flex;gap:24px;margin-top:16px;font-family:'JetBrains Mono',monospace;font-size:13px}
.page nav a{color:var(--mute);text-decoration:none}.page nav a:hover{color:var(--ink)}
.opt h2{margin:0 0 20px;font-size:26px;font-weight:700;letter-spacing:-.01em}
.opt h2 span{color:var(--mute);font-weight:400;font-size:16px;margin-left:14px}
.board{position:relative;width:1440px;height:960px;background:var(--bg);overflow:hidden}
.mono{white-space:nowrap;font-family:'JetBrains Mono',monospace}
.lab{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--faint)}
.mute{color:var(--mute)}.ink{color:var(--ink)}.acc{color:var(--accent)}.warn{color:var(--warn)}.faint{color:var(--faint)}
.wordmark{font-size:22px;font-weight:800;letter-spacing:-.03em}
.primary{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 22px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;font-size:15px}
.textbtn{display:inline-flex;align-items:center;height:44px;font-weight:500;font-size:15px;color:var(--mute)}
.tabs{display:flex;gap:28px;font-size:15px}
.tabs button{color:var(--mute);font-weight:500}
.tabs button.on{color:var(--ink);text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:10px}
.choice{display:flex;gap:16px;font-size:14px}
.choice button{color:var(--faint)}.choice button.on{color:var(--ink);font-weight:600}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16px;min-height:36px;font-size:14px}
.row>span:first-child{color:var(--mute)}
.row .v{font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--ink)}
.row .v i{font-style:normal;color:var(--faint);margin-left:4px}
.group{display:flex;flex-direction:column}
.group>.lab{margin-bottom:12px}
.group>.head{margin-bottom:10px;font-size:17px;font-weight:600;letter-spacing:-.01em}
.files{display:flex;flex-direction:column}
.files button{display:flex;justify-content:space-between;align-items:baseline;min-height:36px;font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--mute);text-align:left}
.files button.on{color:var(--ink)}
.files button em{font-style:normal;color:var(--faint);font-size:12px}
.files button em.warn{color:var(--warn)}
.stat{display:flex;flex-direction:column;gap:6px}
.stat b{font-size:20px;font-weight:600;letter-spacing:-.02em}
.stat.big b{font-size:40px;letter-spacing:-.03em;line-height:1}
.art{display:block}
.compact .row{min-height:30px;font-size:13px}
.compact .row .v{font-size:12px}
.compact .choice{font-size:13px;gap:12px}
.compact .files button{min-height:30px;font-size:12px}
"""

FILES = [('windmill.svg', '0.4%'), ('girl.svg', '0.1%'), ('city.svg', '0.2%'), ('marine-world.svg', '1.5%')]
STATS = [('Shapes', '212'), ('Vertices', '4,816'), ('Largest shape', '96'), ('Size', '700 by 497')]


def files(active=0):
    out = ''
    for i, (name, diff) in enumerate(FILES):
        on = ' class="on"' if i == active else ''
        cls = ' class="warn"' if diff == '1.5%' else ''
        out += f'<button{on}><span>{name}</span><em{cls}>{diff}</em></button>'
    return f'<div class="files">{out}</div>'


def file_tabs(active=0):
    out = ''
    for i, (name, diff) in enumerate(FILES):
        color = 'var(--ink)' if i == active else 'var(--mute)'
        dc = 'var(--warn)' if diff == '1.5%' else 'var(--faint)'
        out += f'<button class="mono" style="font-size:13px;color:{color}">{name}<span style="color:{dc};margin-left:10px">{diff}</span></button>'
    return f'<div style="display:flex;gap:36px;align-items:baseline">{out}<button class="mono" style="font-size:13px;color:var(--faint)">Add SVGs</button></div>'


def tabs(active='Game', items=('Game', 'Source', 'Diff')):
    return '<div class="tabs" role="tablist">' + ''.join(
        f'<button class="{"on" if t == active else ""}">{t}</button>' for t in items) + '</div>'


def choice(options, active):
    return '<div class="choice">' + ''.join(
        f'<button class="{"on" if o == active else ""}">{o}</button>' for o in options) + '</div>'


def row(name, value, unit=''):
    u = f'<i>{unit}</i>' if unit else ''
    return f'<div class="row"><span>{name}</span><span class="v">{value}{u}</span></div>'


def row_choice(name, options, active):
    return f'<div class="row"><span>{name}</span>{choice(options, active)}</div>'


def toggle_row(name, on=True):
    state = '<span class="v acc">On</span>' if on else '<span class="v faint">Off</span>'
    return f'<div class="row"><span>{name}</span>{state}</div>'


def group(title, *rows, head=False):
    t = f'<span class="head">{title}</span>' if head else f'<span class="lab">{title}</span>'
    return f'<div class="group">{t}{"".join(rows)}</div>'


def stat(name, value, big=False):
    return f'<div class="stat{" big" if big else ""}"><span class="lab">{name}</span><b>{value}</b></div>'


def stats(names=None, gap=40, big=False):
    items = [s for s in STATS if names is None or s[0] in names]
    return f'<div style="display:flex;gap:{gap}px">' + ''.join(stat(n, v, big) for n, v in items) + '</div>'


def drawing(height):
    return f'<img class="art" src="windmill.svg" alt="Windmills by a canal" style="height:{height}px;width:{round(height * ASPECT)}px">'


def readout(extra=''):
    return f'<span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;Fit{extra}&nbsp;&nbsp;&nbsp;<span class="acc">0.4% differs</span></span>'


def shape(head=False):
    return group('Shape',
                 row_choice('Strokes', ['Full width', '1px', 'Ignore'], 'Full width'),
                 row('Stroke precision', '0.25', 'px'),
                 row_choice('Gradients', ['Bands', 'Average'], 'Bands'),
                 row('Color step', '12'), head=head)


def place(head=False):
    return group('Placement',
                 row_choice('Layout', ['Centered', 'Shared frame'], 'Centered'),
                 row('Scale', '1'), row('X', '400'), row('Y', '5200'), head=head)


def output(head=False):
    return group('Output',
                 row('ID offset', '0'), toggle_row('Group shapes'), toggle_row('Merge same-color shapes'), head=head)


def files_group(head=False):
    t = '<span class="head">Files</span>' if head else '<span class="lab">Files</span>'
    return f'<div class="group">{t}{files()}<button class="mono faint" style="font-size:13px;text-align:left;min-height:36px">Add SVGs</button></div>'


# 1 Refined: the round 2 Desk, with a bigger drawing, a viewer bar above it and a caption of numbers below.
v1 = f'''<div class="board" style="display:flex;flex-direction:column;padding:36px 56px 48px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <span class="wordmark">svg2hw</span>
  <div style="display:flex;align-items:center;gap:28px"><button class="textbtn">Download</button><button class="primary">Copy LevelXML</button></div>
</header>
<div style="display:flex;justify-content:space-between;align-items:center;margin-top:28px">{tabs()}{readout()}</div>
<div style="display:flex;justify-content:center;margin-top:24px">{drawing(450)}</div>
<div class="mono mute" style="display:flex;justify-content:center;gap:32px;font-size:12px;margin-top:16px"><span>212 shapes</span><span>4,816 vertices</span><span>700 by 497</span></div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:64px;margin-top:auto">{files_group()}{shape()}{place()}{output()}</div>
</div>'''

# 2 Hero numbers: drawing on the left of the top half, the result in big numbers on its right.
v2 = f'''<div class="board" style="display:flex;flex-direction:column;padding:36px 56px 48px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:center;gap:56px"><span class="wordmark">svg2hw</span>{tabs()}</div>
  <span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;Fit</span>
</header>
<div style="display:flex;gap:64px;margin-top:32px;align-items:stretch">
  {drawing(470)}
  <div style="flex:1;display:flex;flex-direction:column;gap:32px">
    <div class="stat big"><span class="lab">Differs from your SVG</span><b class="acc">0.4%</b></div>
    <div class="stat big"><span class="lab">Shapes</span><b>212</b></div>
    <div class="stat big"><span class="lab">Vertices</span><b>4,816</b></div>
    <p class="warn" style="margin:0;font-size:13px;line-height:1.5">5 paths cross themselves. Their curves were refitted.</p>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px"><button class="primary" style="width:100%">Copy LevelXML</button><button class="textbtn" style="justify-content:center">Download</button></div>
  </div>
</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:64px;margin-top:auto">{files_group()}{shape()}{place()}{output()}</div>
</div>'''

# 3 Files on top: the files are a line under the header, and the last column ends in the action.
v3 = f'''<div class="board" style="display:flex;flex-direction:column;padding:36px 56px 48px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:baseline;gap:56px"><span class="wordmark">svg2hw</span>{file_tabs()}</div>
  <span class="mono mute" style="font-size:12px">Converting</span>
</header>
<div style="display:flex;justify-content:space-between;align-items:center;margin-top:36px">{tabs()}{readout()}</div>
<div style="display:flex;justify-content:center;margin-top:24px">{drawing(440)}</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:64px;margin-top:auto">
  {shape()}{place()}{output()}
  <div class="group"><span class="lab">Result</span>{row('Shapes', '212')}{row('Vertices', '4,816')}{row('Size', '700 by 497')}
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px"><button class="textbtn">Download</button><button class="primary">Copy LevelXML</button></div></div>
</div>
</div>'''

# 4 Headings: section names in the display face instead of small caps, more air, quieter header.
v4 = f'''<div class="board" style="display:flex;flex-direction:column;padding:40px 64px 52px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <span class="wordmark">svg2hw</span>
  <div style="display:flex;align-items:center;gap:40px">{tabs()}<button class="primary">Copy LevelXML</button></div>
</header>
<div style="position:relative;display:flex;justify-content:center;margin-top:40px">
  {drawing(460)}
  <span class="mono mute" style="position:absolute;left:0;bottom:0;font-size:12px;line-height:2">212 shapes<br>4,816 vertices<br>700 by 497</span>
  <span class="mono mute" style="position:absolute;right:0;bottom:0;font-size:12px;line-height:2;text-align:right">263%<br>Fit<br><span class="acc">0.4% differs</span></span>
</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:72px;margin-top:auto">{files_group(True)}{shape(True)}{place(True)}{output(True)}</div>
</div>'''

# 5 Dense: smaller type, the biggest drawing, five columns, everything else in the header.
v5 = f'''<div class="board compact" style="display:flex;flex-direction:column;padding:28px 48px 36px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:center;gap:48px"><span class="wordmark" style="font-size:19px">svg2hw</span>{tabs()}</div>
  <div style="display:flex;align-items:center;gap:28px"><span class="mono mute" style="font-size:12px">212 shapes&nbsp;&nbsp;&nbsp;4,816 vertices&nbsp;&nbsp;&nbsp;263%&nbsp;&nbsp;&nbsp;<span class="acc">0.4% differs</span></span><button class="textbtn">Download</button><button class="primary">Copy LevelXML</button></div>
</header>
<div style="display:flex;justify-content:center;margin-top:24px">{drawing(560)}</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr 1fr;gap:48px;margin-top:auto">
  {files_group()}
  {group('Strokes', row_choice('Mode', ['Full width', '1px', 'Ignore'], 'Full width'), row('Precision', '0.25', 'px'))}
  {group('Gradients', row_choice('Mode', ['Bands', 'Average'], 'Bands'), row('Color step', '12'))}
  {place()}
  {output()}
</div>
</div>'''

boards = [
    ('Refined', 'bigger drawing, viewer bar above, numbers as a caption', v1),
    ('Hero numbers', 'the result in big numbers beside the drawing', v2),
    ('Files on top', 'files as a line in the header, the last column ends in Copy', v3),
    ('Headings', 'section names in the display face, numbers framing the drawing', v4),
    ('Dense', 'biggest drawing, five tight columns, stats in the header', v5),
]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;family=JetBrains+Mono:wght@400;500;700&amp;display=swap" rel="stylesheet">'
sections = ''.join(
    f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {t}<span>{sub}</span></h2>{body}</section>'
    for i, (t, sub, body) in enumerate(boards))
nav = ''.join(f'<a href="#o{i + 1}">{i + 1}. {t}</a>' for i, (t, _, _) in enumerate(boards))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 3</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 3: Desk variations</h1><p>One background, no borders, no panels. Grouped by space and type.</p><nav>{nav}</nav></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
