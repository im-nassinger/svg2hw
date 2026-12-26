"""Writes out/index.html: 5 minimal layouts for the svg2hw redesign.

Rule for this round: one page background, no borders, no panels. Group by spacing,
alignment and type. The accent marks only the primary action and the active state.
"""
import pathlib, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
art = open('art.txt', encoding='utf8').read().strip()

CSS = """
:root{--bg:#0c0a0f;--ink:#f1ecf6;--mute:#8d8698;--faint:#5c5666;--accent:#c8ff4d;--warn:#ffb347;--well:#131118}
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
.mute{color:var(--mute)}.ink{color:var(--ink)}.acc{color:var(--accent)}.warn{color:var(--warn)}
.wordmark{font-size:22px;font-weight:800;letter-spacing:-.03em}
.primary{display:inline-flex;align-items:center;height:44px;padding:0 22px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;font-size:15px}
.textbtn{display:inline-flex;align-items:center;height:44px;font-weight:500;font-size:15px;color:var(--ink)}
.textbtn.m{color:var(--mute)}
.tabs{display:flex;gap:28px;font-size:15px}
.tabs button{color:var(--mute);font-weight:500}
.tabs button.on{color:var(--ink);text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:10px}
.choice{display:flex;gap:16px;font-size:14px}
.choice button{color:var(--faint)}.choice button.on{color:var(--ink);font-weight:600}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16px;min-height:36px;font-size:14px}
.row>span:first-child{color:var(--mute)}
.row .v{font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--ink)}
.row .v i{font-style:normal;color:var(--faint);margin-left:4px}
.group{display:flex;flex-direction:column;gap:4px}
.group .lab{margin-bottom:8px}
.files{display:flex;flex-direction:column}
.files button{display:flex;justify-content:space-between;align-items:baseline;min-height:36px;font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--mute);text-align:left}
.files button.on{color:var(--ink)}
.files button em{font-style:normal;color:var(--faint);font-size:12px}
.files button em.warn{color:var(--warn)}
.art{aspect-ratio:320/208}
.stat{display:flex;flex-direction:column;gap:6px}
.stat b{font-size:28px;font-weight:600;letter-spacing:-.02em}
.stat.small b{font-size:20px}
.converting{font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--mute)}
"""

FILES = [('example.svg', '0.1%'), ('city.svg', '0.1%'), ('strokes.svg', '0.1%'), ('tseries.svg', '1.5%')]


def files(active=0):
    out = ''
    for i, (name, diff) in enumerate(FILES):
        on = ' class="on"' if i == active else ''
        cls = ' class="warn"' if diff == '1.5%' else ''
        out += f'<button{on}><span>{name}</span><em{cls}>{diff}</em></button>'
    return f'<div class="files">{out}</div>'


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
    state = '<span class="v acc">On</span>' if on else '<span class="v" style="color:var(--faint)">Off</span>'
    return f'<div class="row"><span>{name}</span>{state}</div>'


def group(title, *rows):
    return f'<div class="group"><span class="lab">{title}</span>{"".join(rows)}</div>'


def stat(name, value, small=False):
    return f'<div class="stat{" small" if small else ""}"><span class="lab">{name}</span><b>{value}</b></div>'


def drawing(width):
    return f'<div class="art" style="width:{width}px">{art}</div>'


SHAPE = group('Shape',
              row_choice('Strokes', ['Full width', '1px', 'Ignore'], 'Full width'),
              row('Stroke precision', '0.25', 'px'),
              row_choice('Gradients', ['Bands', 'Average'], 'Bands'),
              row('Color step', '12'))
PLACE = group('Placement',
              row_choice('Layout', ['Centered', 'Shared frame'], 'Centered'),
              row('Scale', '1'), row('X', '400'), row('Y', '5200'))
OUTPUT = group('Output',
               row('ID offset', '0'), toggle_row('Group shapes'), toggle_row('Merge same-color shapes'))

# 1 Inspector: file list, one quiet canvas well, property column.
v1 = f'''<div class="board" style="display:grid;grid-template-columns:240px 1fr 320px;gap:48px;padding:40px 48px">
<aside style="display:flex;flex-direction:column;gap:40px">
  <span class="wordmark">svg2hw</span>
  <div class="group"><span class="lab">Files</span>{files()}</div>
  <div style="flex:1"></div>
  <button class="textbtn m" style="justify-content:flex-start">Add SVGs</button>
</aside>
<section style="display:flex;flex-direction:column;gap:20px;min-width:0">
  <div style="display:flex;justify-content:space-between;align-items:center;height:44px">{tabs()}<span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;<span class="acc">0.1% differs</span></span></div>
  <div style="flex:1;display:flex;align-items:center;justify-content:center;border-radius:20px;background:var(--well)">{drawing(620)}</div>
  <div style="display:flex;gap:48px;padding-top:8px">{stat('Shapes', '6', True)}{stat('Vertices', '59', True)}{stat('Largest shape', '14', True)}{stat('Size', '320 by 208', True)}</div>
</section>
<aside style="display:flex;flex-direction:column;gap:36px">
  <div style="height:44px"></div>
  {PLACE}{SHAPE}{OUTPUT}
  <div style="flex:1"></div>
  <div style="display:flex;justify-content:space-between;align-items:center"><button class="textbtn m">Download</button><button class="primary">Copy LevelXML</button></div>
</aside>
</div>'''

# 2 Canvas and dock: the drawing is the page, one floating dock is the only surface.
v2 = f'''<div class="board">
<header style="position:absolute;top:40px;left:48px;right:48px;display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:baseline;gap:28px"><span class="wordmark">svg2hw</span><span class="mono" style="font-size:13px">example.svg <span style="color:var(--faint)">&nbsp;1 of 4</span></span></div>
  <span class="converting">Converting</span>
</header>
<div style="position:absolute;top:120px;left:48px;width:920px;height:640px;display:flex;align-items:center;justify-content:center">{drawing(900)}</div>
<aside style="position:absolute;top:120px;right:48px;width:340px;display:flex;flex-direction:column;gap:36px">{PLACE}{SHAPE}{OUTPUT}</aside>
<div style="position:absolute;left:50%;bottom:40px;transform:translateX(-50%);display:flex;align-items:center;gap:40px;height:64px;padding:0 10px 0 32px;border-radius:999px;background:#17141c">
  {tabs()}
  <span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;Fit</span>
  <span class="mono acc" style="font-size:13px">0.1% differs</span>
  <span class="mono mute" style="font-size:13px">6 shapes&nbsp;&nbsp;&nbsp;59 vertices</span>
  <button class="primary">Copy LevelXML</button>
</div>
</div>'''

# 3 Compare: source and game side by side, settings in one line, numbers in the footer.
inline = ''.join(f'<span style="display:flex;gap:10px;align-items:baseline"><span class="mute" style="font-size:14px">{k}</span><span class="mono" style="font-size:13px">{v}</span></span>' for k, v in [
    ('Layout', 'Centered'), ('Strokes', 'Full width'), ('Gradients', 'Bands'), ('Step', '12'),
    ('Scale', '1'), ('X', '400'), ('Y', '5200'), ('Merge', '<span class="acc">On</span>')])
fileline = ''.join(f'<button class="mono" style="font-size:13px;color:{"var(--ink)" if i == 0 else "var(--faint)"}">{n}</button>' for i, (n, _) in enumerate(FILES))
v3 = f'''<div class="board" style="display:flex;flex-direction:column;padding:40px 56px;gap:40px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:baseline;gap:48px"><span class="wordmark">svg2hw</span><div style="display:flex;gap:28px">{fileline}<button class="mono" style="font-size:13px;color:var(--mute)">Add</button></div></div>
  <button class="primary">Copy LevelXML</button>
</header>
<div style="display:flex;gap:36px;align-items:baseline">{inline}<button class="mono acc" style="font-size:13px;margin-left:auto">All settings</button></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:56px;flex:1">
  <div style="display:flex;flex-direction:column;gap:20px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:18px;font-weight:600">Your SVG</span><span class="lab">Browser</span></div><div style="flex:1;display:flex;align-items:center">{drawing(636)}</div></div>
  <div style="display:flex;flex-direction:column;gap:20px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:18px;font-weight:600">In game</span>{tabs('Game', ('Game', 'Diff', 'Handles'))}</div><div style="flex:1;display:flex;align-items:center">{drawing(636)}</div></div>
</div>
<footer style="display:flex;align-items:flex-end;justify-content:space-between">
  <div style="display:flex;align-items:baseline;gap:14px"><span style="font-size:56px;font-weight:600;letter-spacing:-.03em;line-height:1">0.1%</span><span class="mute" style="font-size:16px">of pixels differ</span></div>
  <div style="display:flex;gap:56px">{stat('Shapes', '6', True)}{stat('Vertices', '59', True)}{stat('Largest', '14', True)}{stat('Size', '320 by 208', True)}</div>
</footer>
</div>'''

# 4 Desk: drawing on top, everything else in four even columns below it.
v4 = f'''<div class="board" style="display:flex;flex-direction:column;padding:40px 56px;gap:32px">
<header style="display:flex;justify-content:space-between;align-items:center">
  <div style="display:flex;align-items:center;gap:56px"><span class="wordmark">svg2hw</span>{tabs()}</div>
  <div style="display:flex;align-items:center;gap:28px"><span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;<span class="acc">0.1% differs</span></span><button class="textbtn m">Download</button><button class="primary">Copy LevelXML</button></div>
</header>
<div style="height:470px;display:flex;align-items:center;justify-content:center">{drawing(700)}</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:64px">
  <div class="group"><span class="lab">Files</span>{files()}<button class="mono mute" style="font-size:13px;text-align:left;min-height:36px">Add SVGs</button></div>
  {SHAPE}{PLACE}
  <div style="display:flex;flex-direction:column;gap:28px">{OUTPUT}<div style="display:flex;gap:40px">{stat('Shapes', '6', True)}{stat('Vertices', '59', True)}</div></div>
</div>
</div>'''

# 5 Editorial: big type, the file is the headline, settings read top to bottom on the left.
v5 = f'''<div class="board" style="display:grid;grid-template-columns:400px 1fr;gap:80px;padding:48px 64px">
<aside style="display:flex;flex-direction:column;gap:36px">
  <span class="wordmark">svg2hw</span>
  {PLACE}{SHAPE}{OUTPUT}
</aside>
<section style="display:flex;flex-direction:column;gap:28px;min-width:0">
  <div style="display:flex;justify-content:space-between;align-items:flex-start">
    <div><div style="display:flex;gap:20px;align-items:baseline;margin-bottom:10px">{''.join(f'<button class="mono" style="font-size:13px;color:{"var(--ink)" if i == 0 else "var(--faint)"}">{n}</button>' for i, (n, _) in enumerate(FILES))}<button class="mono mute" style="font-size:13px">Add</button></div>
    <h3 style="margin:0;font-size:64px;font-weight:600;letter-spacing:-.035em;line-height:1">example.svg</h3></div>
    <button class="primary" style="margin-top:8px">Copy LevelXML</button>
  </div>
  <p class="mute" style="margin:0;font-size:17px;max-width:640px;line-height:1.5"><span class="ink">6 shapes</span> and <span class="ink">59 vertices</span>, 320 by 208. <span class="acc">0.1%</span> of pixels differ from your SVG.</p>
  <div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px">{tabs()}<span class="mono mute" style="font-size:13px">263%&nbsp;&nbsp;&nbsp;Fit</span></div>
  <div style="flex:1;display:flex;align-items:center;justify-content:center">{drawing(780)}</div>
</section>
</div>'''

boards = [
    ('Inspector', 'files, one canvas, a property column', v1),
    ('Canvas and dock', 'the drawing is the page, one floating dock', v2),
    ('Compare', 'your SVG next to the game, settings in one line', v3),
    ('Desk', 'drawing on top, four columns below', v4),
    ('Editorial', 'the file is the headline, settings down the left', v5),
]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;family=JetBrains+Mono:wght@400;500;700&amp;display=swap" rel="stylesheet">'
sections = ''.join(
    f'<section class="opt" id="o{i + 1}"><h2>{i + 1}. {t}<span>{sub}</span></h2>{body}</section>'
    for i, (t, sub, body) in enumerate(boards))
nav = ''.join(f'<a href="#o{i + 1}">{i + 1}. {t}</a>' for i, (t, _, _) in enumerate(boards))
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign, round 2</title>{FONTS}<style>{CSS}</style></head>
<body><div class="page">
<header><h1>svg2hw redesign, round 2</h1><p>One background, no borders, no panels. Grouped by space and type.</p><nav>{nav}</nav></header>
{sections}
</div></body></html>'''
(OUT / 'index.html').write_text(html, encoding='utf8')
print('wrote', OUT / 'index.html')
