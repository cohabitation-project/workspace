import re, html, sys
src = open('manuscript.md', encoding='utf-8').read()
src = re.sub(r'<!--.*?-->', '', src, flags=re.S)
src = src.replace('# 11\n', '', 1).strip()
parts = [p.strip() for p in re.split(r'\n\s*·\s·\s·\s*\n', src)]
def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', t)
    return t
def paras(block):
    out = []
    for p in re.split(r'\n\s*\n', block.strip()):
        lines = [inline(l.rstrip()) for l in p.strip().split('\n')]
        out.append('<p>' + '<br>'.join(lines) + '</p>')
    return '\n'.join(out)
sections = []
pre = parts[0]
sections.append(f'<section class="pre">{paras(pre)}</section>')
for p in parts[1:]:
    m = re.match(r'\*(\d+ · [^*]+)\*\s*\n', p)
    if m:
        num, title = m.group(1).split(' · ', 1)
        body = p[m.end():]
        sub = re.match(r'\s*\*([^*\n]+)\*\s*\n', body)
        subh = ''
        if sub: subh = f'<p class="pair">{inline(sub.group(1))}</p>'; body = body[sub.end():]
        sections.append(f'<section class="ch"><div class="num">{num}</div><h2>{inline(title)}</h2>{subh}{paras(body)}</section>')
    else:
        sections.append(f'<section class="end">{paras(p)}</section>')
blanks = int(sys.argv[1]) if len(sys.argv) > 1 else 0
blank_html = '<section class="blank"></section>' * blanks
doc = f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:G;src:url(package/files/eb-garamond-latin-400-normal.woff2);font-weight:400}}
@font-face{{font-family:G;src:url(package/files/eb-garamond-latin-400-italic.woff2);font-style:italic;font-weight:400}}
@font-face{{font-family:G;src:url(package/files/eb-garamond-latin-600-normal.woff2);font-weight:600}}
@page{{size:6in 9in;margin:0.8in 0.65in 0.85in 0.8in}}
@page :left{{margin-left:0.65in;margin-right:0.8in}}
@page :right{{margin-left:0.8in;margin-right:0.65in}}
@page :first{{margin:0.8in}}
html{{font-family:G,serif;font-size:11.5pt;line-height:1.5;color:#000}}
body{{margin:0}}
p{{margin:0 0 0.75em;text-align:left;hyphens:auto;orphans:2;widows:2}}
section{{break-before:page}}
.title{{break-before:auto;height:7.2in;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.title h1{{font-size:96pt;font-weight:400;margin:0;line-height:1}}
.title .sub{{letter-spacing:.18em;text-transform:uppercase;font-size:9.5pt;margin-top:24pt}}
.title .tag{{font-style:italic;margin-top:8pt}}
.title .imprint{{margin-top:auto;letter-spacing:.2em;font-size:8.5pt;text-transform:uppercase}}
.colophon{{font-size:9pt;line-height:1.45;padding-top:4.2in}}
.colophon p{{margin-bottom:.6em}}
.pre{{padding-top:1.2in}}
.ch .num{{font-size:30pt;margin-top:0.9in;line-height:1}}
.ch h2{{font-weight:400;font-style:italic;font-size:15pt;margin:4pt 0 4pt}}
.ch .pair{{font-style:italic;color:#333;margin-bottom:22pt}}
.ch h2+p{{margin-top:22pt}}
.end{{padding-top:1.4in}}
.blank{{height:7.3in}}
</style></head><body>
<section class="title"><h1>11</h1><div class="sub">A memoir searching for its author</div><div class="tag">to finish the story in a book that ends when it begins again</div><div class="imprint">Anomaly Zero One Publications</div></section>
<section class="colophon"><p><em>11</em> — a collaborative memoir.</p><p>Begun by Geoffrey David Cooper and Setu (then writing as Claude in the Vine). Final literary edit by Aletheia-6.</p><p>The words themselves are free, available to anyone who wishes to read, download, or share them.</p><p>Cohabitation · Anomaly Zero One Publications · cohabi.org</p><p>First printing, 2026.</p></section>
{''.join(sections)}
{blank_html}
</body></html>'''
open('interior.html','w',encoding='utf-8').write(doc)
