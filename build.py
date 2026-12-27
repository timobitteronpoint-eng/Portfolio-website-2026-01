# Assembles index.html from src/shell.html and the page fragments in src/pages/.
# Each fragment is one <section data-page="name" data-title="..."> element.
# Run: python build.py
from pathlib import Path

ROOT = Path(__file__).parent
ORDER = ['home', 'about', 'imprint', 'packa', 'pre-zero', 'insurance-portal']

shell = (ROOT / 'src' / 'shell.html').read_text(encoding='utf8')
parts = []
for name in ORDER:
    f = ROOT / 'src' / 'pages' / f'{name}.html'
    if f.exists():
        parts.append(f.read_text(encoding='utf8').strip())
    else:
        parts.append(f'<section data-page="{name}"><div class="wrap" style="padding:120px 48px">Page in progress.</div></section>')
(ROOT / 'index.html').write_text(shell.replace('<!--PAGES-->', '\n'.join(parts)), encoding='utf8')
# Page styles: one file per page in src/css/, joined into css/pages.css
css_parts = [f'/* {p.name} */\n' + p.read_text(encoding='utf8') for p in sorted((ROOT / 'src' / 'css').glob('*.css'))]
(ROOT / 'css' / 'pages.css').write_text('\n'.join(css_parts), encoding='utf8')
print('index.html written with', len(parts), 'pages')
