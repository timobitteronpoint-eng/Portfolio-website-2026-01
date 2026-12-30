# Builds the website from src/shell.html and the page fragments in src/pages/.
# Each fragment is one <section data-page="name" data-title="..."> element; links between pages are written as #name.
#   site/index.html, packa.html ...  one file per page, for timobitterdesign.com (/packa, /about ...)
#   ../artifact/index.html           all pages in one file with #name links, for the claude.ai artifact
# Run: python build.py
import hashlib
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).parent
URL = 'https://timobitterdesign.com/'
# name: (title, description)
PAGES = {
    'home': ('Timo Bitter – Experience Design', 'Timo Bitter – product and experience designer. Case studies, design principles and contact.'),
    'about': ('About me – Timo Bitter – Experience Design', 'User Experience specialist with 5 years of experience in B2B SaaS + 4 Years in branding.'),
    'imprint': ('Imprint & Privacy – Timo Bitter – Experience Design', 'Imprint and privacy policy.'),
    'packa': ('Packa customer success – Timo Bitter – Experience Design', 'How I saved customer success cost for a leading packaging reporting tool. A case study by Timo Bitter.'),
    'pre-zero': ('Pre Zero – Timo Bitter – Experience Design', 'How I helped people to find recycled products next door. A case study by Timo Bitter.'),
    'insurance-portal': ('Insurance customer portal – Timo Bitter – Experience Design', 'How I built a customer portal for insurance partners. A case study by Timo Bitter.'),
}

# Page styles: one file per page in src/css/, joined into css/pages.css
css_parts = [f'/* {p.name} */\n' + p.read_text(encoding='utf8') for p in sorted((ROOT / 'src' / 'css').glob('*.css'))]
(ROOT / 'css' / 'pages.css').write_text('\n'.join(css_parts), encoding='utf8')

shell = (ROOT / 'src' / 'shell.html').read_text(encoding='utf8')
parts = {n: (ROOT / 'src' / 'pages' / f'{n}.html').read_text(encoding='utf8').strip() for n in PAGES}

# One file with everything
single = ROOT.parent / 'artifact' / 'index.html'
single.parent.mkdir(exist_ok=True)
single.write_text(shell.replace('<!--PAGES-->', '\n'.join(parts.values())), encoding='utf8')

# A new version number whenever a style or script changes, so browsers never mix old and new files
def version(m):
    return f'{m[1]}?v={hashlib.md5((ROOT / m[1]).read_bytes()).hexdigest()[:8]}"'
base = re.sub(r'((?:css|js)/[\w.]+)"', version, shell)
base = re.sub(r'<meta name="claude:search"[^>]*>\n', '', base)

# Old addresses like /#packa lead to the new page
OLD = "<script>if (/^#(" + '|'.join(n for n in PAGES if n != 'home') + ")$/.test(location.hash)) location.replace(location.hash.slice(1) + (location.protocol === 'file:' ? '.html' : ''));</script>\n"

for name, (title, text) in PAGES.items():
    home = name == 'home'
    address = URL + ('' if home else name)
    head = f'<link rel="canonical" href="{address}">\n'
    if name == 'imprint':
        head = '<meta name="robots" content="noindex">\n'
    head += ''.join(f'<meta property="og:{k}" content="{escape(v)}">\n' for k, v in {
        'type': 'website', 'site_name': 'Timo Bitter', 'title': title, 'description': text, 'url': address,
        'image': URL + 'assets/shared/video-still-v2.jpg', 'image:width': '2880', 'image:height': '1620'}.items())
    head += '<meta name="twitter:card" content="summary_large_image">\n'
    page = base.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + (OLD if home else ''))
    page = re.sub(r'<title>.*?</title>', lambda m: f'<title>{escape(title)}</title>', page)
    page = re.sub(r'<meta name="description"[^>]*>\n', lambda m: f'<meta name="description" content="{escape(text)}">\n' + head, page)
    page = page.replace('<!--PAGES-->', parts[name].replace('<section data-page=', '<section class="on" data-page=', 1))
    # Current page in header and footer
    page = re.sub(rf'(<a (?:class="navlink" )?href="#{name}")(?=>)', r'\1 aria-current="page"', page) if not home else page
    page = page.replace('href="#"', 'href="./"')
    page = re.sub(r'href="#(' + '|'.join(PAGES) + ')"', r'href="\1"', page)
    assert 'href="#' not in page, name
    (ROOT / ('index.html' if home else f'{name}.html')).write_text(page, encoding='utf8')

urls = ''.join(f'  <url><loc>{URL}{"" if n == "home" else n}</loc></url>\n' for n in PAGES if n != 'imprint')
(ROOT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', encoding='utf8')
(ROOT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {URL}sitemap.xml\n', encoding='utf8')
print(len(PAGES), 'pages written')
