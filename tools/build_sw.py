#!/usr/bin/env python3
"""Skriver listen over app-filer (HTML, CSS, JS, ikoner, vidensbase) ind i sw.js mellem markørerne.
Kør efter at have tilføjet eller omdøbt en fil under js/ (UGENTLIG.md nævner det). Versionen i cachenavnet følger listens indhold."""
import hashlib, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files = ['./', 'index.html', 'css/oelish.css', 'manifest.webmanifest', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png', 'js/app.js?v=1']
for d in ['js', 'js/lib', 'js/views']:
    for f in sorted(os.listdir(os.path.join(ROOT, d))):
        if f.endswith('.js') and not (d == 'js' and f == 'app.js'):
            files.append(f'{d}/{f}')
sw = os.path.join(ROOT, 'sw.js'); s = open(sw, encoding='utf-8').read()
h = hashlib.sha1('\n'.join(files).encode()).hexdigest()[:8]  # skifter, når filerne skifter navn; indholdet holdes frisk af 'nettet først'
block = '// <app-filer>\nconst SHELL = ' + json.dumps(files, ensure_ascii=False) + ';\nconst SHELL_V = ' + json.dumps('oelish-app-' + h) + ';\n// </app-filer>'
s = re.sub(r'// <app-filer>.*?// </app-filer>', block, s, flags=re.S)
open(sw, 'w', encoding='utf-8').write(s)
print(len(files), 'filer,', 'cache', 'oelish-app-' + h)
