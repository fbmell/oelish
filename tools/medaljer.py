"""Medaljer fra tre store ølkonkurrencer, læst fra konkurrencernes egne vinderlister → scrape/medaljer.json
   World Beer Cup og European Beer Star (PDF-vinderlister) og Brussels Beer Challenge (resultatsiden).
   Kør: python -X utf8 tools/medaljer.py [mappe til de hentede lister]   (kræver pdftotext). Listerne kommer i april, november og november."""
import html, json, os, re, subprocess, sys, time, urllib.request
D = sys.argv[1] if len(sys.argv) > 1 else 'tools/cache/medaljer'; os.makedirs(D, exist_ok=True)
WBC = {2026: 'https://cdn.worldbeercup.org/wp-content/uploads/2026/04/23075637/WBC26-Winners-List-2.pdf', 2025: 'https://cdn.worldbeercup.org/wp-content/uploads/2025/05/27092752/WBC-list-25-updated.pdf',
       2024: 'https://cdn.worldbeercup.org/wp-content/uploads/2024/04/24102943/WBC-24.pdf', 2023: 'https://cdn.brewersassociation.org/wp-content/uploads/2023/05/10164117/WBC23-Winners-List.pdf', 2022: 'https://cdn.worldbeercup.org/wp-content/uploads/2026/05/11104056/WBC22-Winners-List.pdf'}
Y = [2026, 2025, 2024, 2023, 2022]; M = {'gold': 3, 'silver': 2, 'silber': 2, 'bronze': 1}; out = []
def get(name, url):
    p = os.path.join(D, name)
    if not (os.path.exists(p) and os.path.getsize(p) > 2000):
        time.sleep(.7); r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read(); open(p, 'wb').write(r)
    return p
pdf = lambda p, *a: subprocess.run(['pdftotext', '-enc', 'UTF-8', *a, p, '-'], capture_output=True).stdout.decode('utf-8', 'replace')
def add(c, y, m, b, n, k=None):
    b, n = (re.sub(r'\s+', ' ', x).strip(' ,') for x in (b, n))
    if b and n: out.append(dict(c=c, y=y, m=M[m.lower()], b=b, n=n, **({'k': k} if k else {})))
for y in Y:
    t = re.sub(r'\s+', ' ', re.sub(r'\d+ \| Wor\w+\.com|Winners List', ' ', pdf(get(f'wbc{y % 100}.pdf', WBC[y]))))
    for part in re.split(r'Category:? (?=\d+:)', t)[1:]:
        k = re.match(r'(\d+): (.*?)\s*[-–]?\s*\d+ Entries', part)
        if not k or int(k[1]) > 200: continue
        for m in re.finditer(r'(Gold|Silver|Bronze): (.*?)(?=(?:Gold|Silver|Bronze): |$)', part[k.end():]):
            f = m[2].strip().split(', ')
            if len(f) < 4: continue
            add('World Beer Cup', y, m[1], ', '.join(f[1:-2]) if len(f) == 4 else f[-3], ', '.join(f[:-3]), k[2].strip())
for y in Y:
    for l in pdf(get(f'ebs{y}.pdf', f'https://european-beer-star.com/ebs-wAssets/docs/gewinnerliste-en/Gewinner_{y}.pdf'), '-layout').split('\n'):
        m = re.search(r'\b(GOLD|SILVER|SILBER|BRONZE)\s{2,}(\S.*)', l)
        if m:
            f = re.split(r'\s{2,}', m[2].strip())
            if len(f) >= 3: add('European Beer Star', y, m[1], f[0], f[2])
for y in Y:
    n = 1; p = 1
    while p <= n:
        t = open(get(f'bbc{y}{"" if p == 1 else "-" + str(p)}.html', f'https://results.brusselsbeerchallenge.com/en/{y}' + (f'?page={p}' if p > 1 else '')), encoding='utf-8').read()
        n = max([n] + [int(x) for x in re.findall(r'[?&]page=(\d+)', t)]); p += 1
        for c in t.split('<div class="card shadow-sm lift')[1:]:
            m = re.search(r'-(gold|silver|bronze)-?medal|alt="(Gold|Silver|Bronze) Medal', c, re.I); c = c[c.find('card-body'):]; h = re.search(r'<h3[^>]*>(.*?)</h3>', c, re.S); f = [html.unescape(x).strip() for x in re.findall(r'<span>\s*(.*?)\s*</span>', c, re.S)]; k = re.search(r'text-primary">(.*?)</span>', c)
            if m and h and f: add('Brussels Beer Challenge', y, m[1] or m[2], f[0], html.unescape(h[1]), html.unescape(k[1]).split(' : ')[-1] if k else None)
json.dump(dict(_comment='Skrives af tools/medaljer.py. m: 3 guld, 2 sølv, 1 bronze.', m=out), open('scrape/medaljer.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
import collections; print(collections.Counter((x['c'], x['y']) for x in out)); print([x for x in out if x['c'][0] == 'W'][:3], [x for x in out if x['c'][0] == 'E'][:3], [x for x in out if x['c'][:2] == 'Br'][:5])
