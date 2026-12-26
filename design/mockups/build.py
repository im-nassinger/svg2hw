import pathlib, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = pathlib.Path(os.environ.get('MOCKUP_OUT', 'out'))
OUT.mkdir(exist_ok=True)
art = open('art.txt', encoding='utf8').read().strip()

MONO = "font-family: 'JetBrains Mono', ui-monospace, monospace"
DISP = "font-family: 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif"

def label(t, extra=''):
    return f'<span style="{MONO}; font-size: 12px; letter-spacing: .04em; color: #9a93a6; {extra}">{t}</span>'

def seg(name, options, active, bg='#1e1a25'):
    btns = ''
    for o in options:
        if o == active:
            btns += f'<button style="flex: 1; white-space: nowrap; min-height: 40px; padding: 0 10px; border-radius: 10px; background: #f1ecf6; color: #0c0a0f; {DISP}; font-weight: 600; font-size: 14px">{o}</button>'
        else:
            btns += f'<button style="flex: 1; white-space: nowrap; min-height: 40px; padding: 0 10px; border-radius: 10px; background: transparent; color: #9a93a6; {DISP}; font-weight: 500; font-size: 14px">{o}</button>'
    return f'<div style="display: flex; flex-direction: column; gap: 8px">{label(name)}<div role="group" aria-label="{name}" style="display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: {bg}">{btns}</div></div>'

def field(name, value, unit='', bg='#1e1a25'):
    u = f'<span style="color: #9a93a6">{unit}</span>' if unit else ''
    return f'<label style="display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0">{label(name)}<span style="display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 0 14px; border-radius: 12px; background: {bg}; {MONO}; font-size: 14px; color: #f1ecf6"><input value="{value}" aria-label="{name}" style="background: transparent; color: #f1ecf6; width: 100%; outline: none">{u}</span></label>'

def tabs(active='Game', bg='#1e1a25'):
    out = ''
    for t in ['Game', 'Source', 'Diff']:
        if t == active:
            out += f'<button style="min-height: 40px; padding: 0 18px; border-radius: 10px; background: {{{{accent}}}}; color: #0c0a0f; {DISP}; font-weight: 700; font-size: 14px">{t}</button>'
        else:
            out += f'<button style="min-height: 40px; padding: 0 18px; border-radius: 10px; background: transparent; color: #f1ecf6; {DISP}; font-weight: 500; font-size: 14px">{t}</button>'
    return f'<div role="tablist" aria-label="View" style="display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: {bg}">{out}</div>'

def toggle(name, on=True, bg='#1e1a25'):
    knob_bg = '{{accent}}' if on else '#29242f'
    pos = 'flex-end' if on else 'flex-start'
    return f'<button aria-pressed="{str(on).lower()}" style="display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 14px; border-radius: 14px; background: {bg}; color: #f1ecf6; {DISP}; font-size: 14px; font-weight: 500"><span style="display: flex; justify-content: {pos}; width: 32px; height: 18px; padding: 3px; border-radius: 9px; background: #29242f; box-sizing: border-box"><span style="width: 12px; height: 12px; border-radius: 6px; background: {knob_bg}"></span></span>{name}</button>'

def stat(name, value, bg='#15121a'):
    return f'<div style="display: flex; flex-direction: column; gap: 6px; padding: 14px 18px; border-radius: 14px; background: {bg}; min-width: 0">{label(name)}<span style="{DISP}; font-size: 22px; font-weight: 700; color: #f1ecf6">{value}</span></div>'

def btn(text, primary=False, bg='#1e1a25'):
    if primary:
        return f'<button style="min-height: 48px; padding: 0 22px; border-radius: 14px; background: {{{{accent}}}}; color: #0c0a0f; {DISP}; font-weight: 700; font-size: 15px">{text}</button>'
    return f'<button style="min-height: 48px; padding: 0 22px; border-radius: 14px; background: {bg}; color: #f1ecf6; {DISP}; font-weight: 600; font-size: 15px">{text}</button>'

def chip(text, bg='#1e1a25', color='#f1ecf6'):
    return f'<span style="display: inline-flex; align-items: center; min-height: 32px; padding: 0 12px; border-radius: 10px; background: {bg}; color: {color}; {MONO}; font-size: 13px">{text}</span>'

def logo(sub=True):
    s = f'<span style="{MONO}; font-size: 13px; color: #9a93a6">SVG files to Happy Wheels art</span>' if sub else ''
    return f'<div style="display: flex; align-items: baseline; gap: 14px"><span style="{DISP}; font-size: 26px; font-weight: 800; color: #f1ecf6; letter-spacing: -.02em">svg2hw</span>{s}</div>'

def files(active=0, bg='#1e1a25'):
    rows = [('example.svg', '0.1%'), ('city.svg', '0.1%'), ('strokes.svg', '0.1%'), ('tseries.svg', '1.5%')]
    out = ''
    for i, (n, d) in enumerate(rows):
        b = bg if i == active else 'transparent'
        dc = '#ffb347' if d == '1.5%' else '#9a93a6'
        out += f'<button style="display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 0 14px; border-radius: 12px; background: {b}; color: #f1ecf6; {MONO}; font-size: 14px; text-align: left"><span>{n}</span><span style="color: {dc}; font-size: 12px">{d}</span></button>'
    return f'<div style="display: flex; flex-direction: column; gap: 2px">{out}</div>'

def viewer(height, bg='#1e1a25', pad=40):
    return f'<div style="display: flex; align-items: center; justify-content: center; height: {height}px; padding: {pad}px; border-radius: 16px; background: {bg}; box-sizing: border-box"><div style="width: 100%; max-width: {int((height-2*pad)*320/208)}px; aspect-ratio: 320 / 208">{art}</div></div>'

def readout():
    return f'<div style="display: flex; gap: 8px; align-items: center">{chip("263%")}{chip("0.1% differs", "#c8ff4d22", "{{accent}}")}</div>'

def xml(lines=6, bg='#0c0a0f'):
    code = '&lt;levelXML&gt;\n&lt;info v="1.87" x="300" y="5100" c="11"/&gt;\n&lt;groups&gt;\n&lt;g x="560" y="5304" r="0" ox="-560" oy="-5304"&gt;\n&lt;sh t="4" p0="560" p1="5304" p2="320" p3="208" p8="12575743"&gt;\n&lt;v f="t" id="1" n="14" v0="-160_-104" v1="160_-104" /&gt;'
    code = '\n'.join(code.split('\n')[:lines])
    return f'<pre style="margin: 0; padding: 18px 20px; border-radius: 14px; background: {bg}; color: #9a93a6; {MONO}; font-size: 12px; line-height: 1.7; white-space: pre-wrap; overflow: hidden">{code}</pre>'

def root(inner, gap=24, pad='32px 40px'):
    return f'<main style="width: 1440px; height: 960px; box-sizing: border-box; padding: {pad}; background: #0c0a0f; color: #f1ecf6; {DISP}; display: flex; flex-direction: column; gap: {gap}px; overflow: hidden">{inner}</main>'

# 1 Workbench
v1 = root(f'''
<header style="display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0">{logo()}</h1><nav style="display: flex; gap: 24px; {MONO}; font-size: 14px"><a href="#">How it works</a><a href="#">GitHub</a></nav></header>
<div style="display: flex; gap: 24px; flex: 1; min-height: 0">
<aside style="width: 320px; flex: none; display: flex; flex-direction: column; gap: 28px; padding: 22px; border-radius: 24px; background: #15121a; box-sizing: border-box">
<div style="display: flex; flex-direction: column; gap: 12px"><div style="display: flex; justify-content: space-between; align-items: center">{label('FILES')}<button style="min-height: 32px; padding: 0 12px; border-radius: 10px; background: #1e1a25; color: #f1ecf6; {MONO}; font-size: 12px">Add SVGs</button></div>{files()}</div>
{seg('PLACEMENT', ['Centered', 'Shared frame'], 'Centered')}
{seg('STROKES', ['Full width', '1px line', 'Ignore'], 'Full width')}
<div style="display: flex; gap: 10px">{field('SCALE', '1')}{field('X', '400')}{field('Y', '5200')}</div>
<button style="align-self: flex-start; background: transparent; color: #9a93a6; {MONO}; font-size: 13px; padding: 0; min-height: 32px">More options</button>
</aside>
<section style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 16px; padding: 16px; border-radius: 24px; background: #15121a">
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px">{tabs()}<div style="display: flex; gap: 12px; align-items: center">{readout()}{toggle('Handles', False)}</div></div>
{viewer(520)}
</div>
<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px">{stat('SHAPES', '6')}{stat('VERTICES', '59')}{stat('LARGEST SHAPE', '14')}{stat('SIZE', '320 by 208')}</div>
<div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 12px 22px; border-radius: 18px; background: #15121a"><span style="{MONO}; font-size: 14px; color: #9a93a6">LevelXML ready, 6 shapes</span><div style="display: flex; gap: 8px">{btn('Show XML')}{btn('Download')}{btn('Copy LevelXML', True)}</div></div>
</section>
</div>''')

# 2 Viewer first, floating panels
v2 = f'''<main style="position: relative; width: 1440px; height: 960px; background: #131118; color: #f1ecf6; {DISP}; overflow: hidden">
<div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 120px 420px 140px 80px"><div style="width: 100%; aspect-ratio: 320 / 208">{art}</div></div>
<header style="position: absolute; top: 24px; left: 24px; display: flex; align-items: center; gap: 12px; padding: 10px 10px 10px 22px; border-radius: 20px; background: #1e1a25e6"><h1 style="margin: 0">{logo(False)}</h1><button style="display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 14px; border-radius: 12px; background: #29242f; color: #f1ecf6; {MONO}; font-size: 14px">example.svg<span style="color: #9a93a6">1 of 4</span></button></header>
<div style="position: absolute; top: 24px; left: 50%; transform: translateX(-60%); display: flex; gap: 8px; align-items: center">{tabs('Game', '#1e1a25e6')}</div>
<aside style="position: absolute; top: 24px; right: 24px; bottom: 24px; width: 360px; display: flex; flex-direction: column; gap: 26px; padding: 24px; border-radius: 24px; background: #15121af2; box-sizing: border-box">
<h2 style="margin: 0; font-size: 20px; font-weight: 700">Settings</h2>
{seg('PLACEMENT', ['Centered', 'Shared frame'], 'Centered')}
{seg('STROKES', ['Full width', '1px line', 'Ignore'], 'Full width')}
<div style="display: flex; gap: 10px">{field('SCALE', '1')}{field('X', '400')}{field('Y', '5200')}</div>
<div style="display: flex; flex-direction: column; gap: 8px">{label('VIEW')}{toggle('Show handles', True)}</div>
<div style="flex: 1"></div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">{stat('SHAPES', '6', '#1e1a25')}{stat('VERTICES', '59', '#1e1a25')}</div>
<div style="display: flex; gap: 8px">{btn('Download')}<div style="flex: 1; display: flex">{btn('Copy LevelXML', True).replace('min-height', 'flex: 1; min-height')}</div></div>
</aside>
<div style="position: absolute; left: 24px; bottom: 24px; display: flex; gap: 8px; align-items: center; padding: 8px; border-radius: 16px; background: #1e1a25e6">{chip('263%', '#29242f')}{chip('0.1% differs', '#c8ff4d22', '{{accent}}')}{chip('Fit', '#29242f')}</div>
</main>'''

# 3 Steps, single column like the portfolio sections
def step(n, title, sub):
    return f'<div style="display: flex; align-items: baseline; gap: 18px"><span style="{MONO}; font-size: 14px; color: {{{{accent}}}}">0{n}</span><div style="display: flex; flex-direction: column; gap: 6px"><h2 style="margin: 0; font-size: 34px; font-weight: 700; letter-spacing: -.02em">{title}</h2><p style="margin: 0; font-size: 16px; color: #9a93a6; text-wrap: pretty">{sub}</p></div></div>'
v3 = root(f'''
<header style="display: flex; align-items: center; justify-content: space-between; width: 1040px; margin: 0 auto"><h1 style="margin: 0">{logo()}</h1><nav style="display: flex; gap: 24px; {MONO}; font-size: 14px"><a href="#">How it works</a><a href="#">GitHub</a></nav></header>
<div style="width: 1040px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px">
<section style="display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 22px 24px; border-radius: 24px; background: #15121a">{step(1, 'Drop your SVGs', 'Four files loaded. Each one is converted as you change the settings.')}<div style="display: flex; gap: 8px">{chip('example.svg', '#29242f')}{chip('city.svg')}{chip('strokes.svg')}{chip('tseries.svg')}{btn('Add')}</div></section>
<section style="display: flex; flex-direction: column; gap: 18px; padding: 24px; border-radius: 24px; background: #15121a">
<div style="display: flex; justify-content: space-between; align-items: flex-start">{step(2, 'Check it like the game draws it', 'Drawn with the game&#39;s own renderer. Diff marks what differs from your SVG.')}{readout()}</div>
<div style="display: flex; gap: 18px"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px"><div style="display: flex; justify-content: space-between">{tabs()}{toggle('Handles', False)}</div>{viewer(360)}</div>
<div style="width: 300px; flex: none; display: flex; flex-direction: column; gap: 20px">{seg('PLACEMENT', ['Centered', 'Shared frame'], 'Centered')}{seg('STROKES', ['Full width', '1px line', 'Ignore'], 'Full width')}<div style="display: flex; gap: 10px">{field('SCALE', '1')}{field('X', '400')}{field('Y', '5200')}</div></div></div>
</section>
<section style="display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 22px 24px; border-radius: 24px; background: #15121a">{step(3, 'Paste it into the editor', '6 shapes, 59 vertices. In the level editor: Import, then paste.')}<div style="display: flex; gap: 8px">{btn('Download')}{btn('Copy LevelXML', True)}</div></section>
</div>''', gap=28)

# 4 Three panes, dense tool
v4 = root(f'''
<header style="display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0">{logo()}</h1><div style="display: flex; gap: 8px">{btn('Add SVGs')}{btn('Copy LevelXML', True)}</div></header>
<div style="display: flex; gap: 16px; flex: 1; min-height: 0">
<aside style="width: 260px; flex: none; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-radius: 22px; background: #15121a; box-sizing: border-box">{label('FILES')}{files()}<div style="flex: 1"></div><div style="padding: 16px; border-radius: 14px; background: #1e1a25; display: flex; flex-direction: column; gap: 6px"><span style="font-weight: 600; font-size: 14px">Drop more SVGs here</span><span style="{MONO}; font-size: 12px; color: #9a93a6">or click to pick files</span></div></aside>
<section style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 22px; background: #15121a">
<div style="display: flex; align-items: center; justify-content: space-between">{tabs()}<div style="display: flex; gap: 8px">{readout()}{toggle('Handles', True)}</div></div>
<div style="flex: 1; display: flex">{viewer(700).replace('height: 700px', 'flex: 1')}</div>
</section>
<aside style="width: 340px; flex: none; display: flex; flex-direction: column; gap: 22px; padding: 20px; border-radius: 22px; background: #15121a; box-sizing: border-box">
{seg('PLACEMENT', ['Centered', 'Shared frame'], 'Centered')}
{seg('STROKES', ['Full width', '1px line', 'Ignore'], 'Full width')}
<div style="display: flex; gap: 10px">{field('SCALE', '1')}{field('X', '400')}{field('Y', '5200')}</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">{stat('SHAPES', '6', '#1e1a25')}{stat('VERTICES', '59', '#1e1a25')}</div>
<div style="display: flex; flex-direction: column; gap: 8px; flex: 1; min-height: 0"><div style="display: flex; justify-content: space-between; align-items: center">{label('LEVELXML')}<button style="background: transparent; color: #9a93a6; {MONO}; font-size: 12px; min-height: 32px">Download</button></div>{xml(6)}</div>
</aside>
</div>''', gap=20, pad='24px 28px')

# 5 Side by side compare
v5 = root(f'''
<header style="display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0">{logo()}</h1><div style="display: flex; gap: 8px; align-items: center">{chip('example.svg', '#29242f')}{chip('city.svg')}{chip('strokes.svg')}{chip('tseries.svg')}{btn('Add')}</div></header>
<div style="display: flex; align-items: flex-end; gap: 16px; padding: 18px 20px; border-radius: 22px; background: #15121a">
<div style="width: 300px">{seg('PLACEMENT', ['Centered', 'Shared frame'], 'Centered')}</div>
<div style="width: 360px">{seg('STROKES', ['Full width', '1px line', 'Ignore'], 'Full width')}</div>
<div style="display: flex; gap: 10px; flex: 1">{field('SCALE', '1')}{field('X', '400')}{field('Y', '5200')}</div>
</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; flex: 1; min-height: 0">
<div style="display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 22px; background: #15121a"><div style="display: flex; justify-content: space-between; align-items: center; min-height: 40px; padding: 0 6px"><span style="font-weight: 700; font-size: 17px">Your SVG</span>{label('AS THE BROWSER DRAWS IT')}</div><div style="flex: 1; display: flex">{viewer(440).replace('height: 440px', 'flex: 1')}</div></div>
<div style="display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 22px; background: #15121a"><div style="display: flex; justify-content: space-between; align-items: center; min-height: 40px; padding: 0 6px"><span style="font-weight: 700; font-size: 17px">In game</span><div style="display: flex; gap: 8px">{chip('Diff')}{chip('Handles')}</div></div><div style="flex: 1; display: flex">{viewer(440).replace('height: 440px', 'flex: 1')}</div></div>
</div>
<div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 12px 22px; border-radius: 20px; background: #15121a"><div style="display: flex; gap: 28px; align-items: baseline"><span style="{DISP}; font-size: 22px; font-weight: 700; color: {{{{accent}}}}">0.1% differs</span><span style="{MONO}; font-size: 14px; color: #9a93a6">6 shapes</span><span style="{MONO}; font-size: 14px; color: #9a93a6">59 vertices</span><span style="{MONO}; font-size: 14px; color: #9a93a6">320 by 208</span></div><div style="display: flex; gap: 8px">{btn('Show XML')}{btn('Download')}{btn('Copy LevelXML', True)}</div></div>
''', gap=18, pad='28px 36px')

boards = [('Workbench', v1), ('Viewer first', v2), ('Three steps', v3), ('Three panes', v4), ('Side by side', v5)]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&amp;family=JetBrains+Mono:wght@400;500;700&amp;display=swap" rel="stylesheet">'
sections = ''
for i, (title, body) in enumerate(boards):
    sections += f'<section id="o{i+1}" style="display: flex; flex-direction: column; gap: 16px"><h2 style="margin: 0; {DISP}; font-size: 28px; font-weight: 700; color: #f1ecf6">{i+1}. {title}</h2>{body}</section>'
nav = ''.join(f'<a href="#o{i+1}">{i+1}. {t}</a>' for i, (t, _) in enumerate(boards))
html = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>svg2hw redesign</title>{FONTS}
<style>
body{{margin:0;background:#0c0a0f}}
a{{color:#c8ff4d}}a:hover{{color:#f1ecf6}}
button{{font:inherit;border:0;cursor:pointer}}
input{{font:inherit;border:0}}
</style></head>
<body><div style="display: flex; flex-direction: column; gap: 80px; padding: 40px; width: max-content">
<header style="display: flex; flex-direction: column; gap: 12px"><h1 style="margin: 0; {DISP}; font-size: 40px; color: #f1ecf6">svg2hw redesign, 5 layouts</h1><nav style="display: flex; gap: 24px; {MONO}; font-size: 14px">{nav}</nav></header>
{sections}
</div></body></html>"""
(OUT / 'index.html').write_text(html.replace('{{accent}}', '#c8ff4d'), encoding='utf8')
print('wrote', OUT / 'index.html')
