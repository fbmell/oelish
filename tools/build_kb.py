#!/usr/bin/env python3
"""Bygger data/kb/*.json ud fra tools/viden/*.txt (egen redaktion). Kør fra repoets rod: python tools/build_kb.py"""
import json, math, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
V, K = R / 'tools' / 'viden', R / 'data' / 'kb'
K.mkdir(parents=True, exist_ok=True)
TYPES = set('ilsubwmka')

def rows(name, n):
    for i, l in enumerate((V / name).read_text(encoding='utf-8').splitlines(), 1):
        if not l.strip() or l.startswith('#'): continue
        c = [x.strip() for x in l.split('|')]
        if len(c) != n: raise SystemExit(f'{name}:{i}: {len(c)} felter, ventede {n}: {l[:80]}')
        yield c
lst = lambda s, sep=',': [x.strip() for x in s.split(sep) if x.strip()]
def rng(s):
    a, b = s.split('-'); return [float(a) if '.' in a else int(a), float(b) if '.' in b else int(b)]
def out(name, comment, key, data):
    p = K / name; p.write_text(json.dumps({'_comment': comment, key: data}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    print(f'{name}: {len(data)} {key}, {p.stat().st_size // 1024} kB')

foods = []
AX = {'body', 'acid', 'bitter', 'sweet', 'roast'}
for fid, name, group, types, struct, stile, tip in rows('mad.txt', 7):
    st = {}
    for x in lst(struct):
        k, v = x.split(':'); assert k in AX, x; st[k] = rng(v)
    assert set(lst(types)) <= TYPES, types
    foods.append({'id': fid, 'name': name, 'group': group, 'types': lst(types), 'struct': st, 'stile': lst(stile), 'tip': tip})
fname = {f['id']: f['name'] for f in foods}

stile = []
for c in rows('stile.txt', 20):
    sid, name, typ, syn, body, acid, bitter, sweet, roast, abv, ibu, aromas, food, aging, origin, co, parents, glass, temp, text = c
    assert typ in TYPES, (sid, typ)
    for f in lst(food): assert f in fname, (sid, f)
    s = {'id': sid, 'name': name, 'color': typ, 'syn': lst(syn, ';'), 'body': int(body), 'acid': int(acid), 'bitter': int(bitter), 'sweet': int(sweet), 'roast': int(roast), 'abv': rng(abv), 'ibu': rng(ibu),
         'aromas': lst(aromas), 'food': lst(food), 'aging': rng(aging), 'origin': origin, 'co': co, 'glass': glass, 'temp': temp, 'text': text, '_p': lst(parents)}
    assert all(1 <= s[a] <= 5 for a in AX), sid
    stile.append(s)
by = {s['id']: s for s in stile}
assert len(by) == len(stile), 'dobbelt stil-id'
for s in stile:
    ps = s.pop('_p')
    for p in ps: assert p in by, (s['id'], p)
    if ps: s['_par'] = ps
for s in stile:
    if s.get('_par'): s['parents'] = [{'id': p, 'name': by[p]['name'], 'origin': by[p]['origin'], 'parents': [{'id': q, 'name': by[q]['name']} for q in by[p].get('_par', [])]} for p in s['_par']]
    ch = [c['id'] for c in stile if s['id'] in c.get('_par', [])]
    if ch: s['children'] = ch
def sim(a, b):
    d = math.sqrt(sum((a[x] - b[x]) ** 2 for x in AX)) / math.sqrt(16 * 5) * 1.9
    ar = len(set(a['aromas']) & set(b['aromas'])) / min(len(a['aromas']), len(b['aromas']))
    ab = abs(sum(a['abv']) - sum(b['abv'])) / 2 / 8
    return max(0, .47 * (1 - min(1, d)) + .26 * ar + .21 * (a["color"] == b["color"]) + .06 * (1 - min(1, ab)))
for s in stile: s['similar'] = [[i, round(v, 3)] for v, i in sorted(((sim(s, o), o['id']) for o in stile if o is not s), reverse=True)[:8]]
for s in stile: s.pop('_par', None)
for f in foods:
    for g in f['stile']: assert g in by, (f['id'], g)

regions = []
for rid, name, co, lat, lon, st, al, text in rows('regioner.txt', 8):
    for g in lst(st): assert g in by, (rid, g)
    regions.append({'id': rid, 'name': name, 'co': co, 'parent': None, 'lat': float(lat), 'lon': float(lon), 'stile': lst(st), 'aliases': lst(al, ';'), 'text': text, 'children': None})
countries = []
for cid, num, name, st, al, text in rows('lande.txt', 6):
    for g in lst(st): assert g in by, (cid, g)
    countries.append({'id': cid, 'num': int(num), 'name': name, 'stile': lst(st), 'aliases': lst(al, ';'), 'text': text, 'regions': [r['id'] for r in regions if r['co'] == cid]})
cs = {c['id'] for c in countries}
for r in regions: assert r['co'] in cs, r['id']
for s in stile: assert s['co'] in cs, s['id']

humle = []
for hid, name, co, use, alfa, aromas, al, par, st, text in rows('humle.txt', 10):
    assert use in ('aroma', 'bitter', 'begge') and co in cs, hid
    for g in lst(st): assert g in by, (hid, g)
    humle.append({'id': hid, 'name': name, 'co': co, 'use': use, 'alfa': rng(alfa), 'aromas': lst(aromas), 'aliases': lst(al, ';'), 'par': par, 'stile': lst(st), 'text': text})

out('stile.json', 'Genereres af tools/build_kb.py ud fra tools/viden/stile.txt (Ølish-redaktion). Struktur 1-5. aging = typisk holdbarhed i år (0 = drik frisk).', 'stile', stile)
out('humle.json', 'Genereres af tools/build_kb.py ud fra tools/viden/humle.txt (Ølish-redaktion).', 'humle', humle)
out('regions.json', 'Genereres af tools/build_kb.py. Koordinater er omtrentlige midtpunkter.', 'regions', regions)
out('countries.json', 'Genereres af tools/build_kb.py. num = ISO 3166-1 numerisk (id i Natural Earth/world-atlas).', 'countries', countries)
out('foods.json', 'Genereres af tools/build_kb.py ud fra tools/viden/mad.txt (Ølish-redaktion).', 'foods', foods)
L = json.loads((V / 'laer.json').read_text(encoding='utf-8'))['lessons']
for l in L:
    for q in l['quiz']: assert 0 <= q['c'] < len(q['a']) and len(q['a']) == 4, (l['id'], q['q'])
out('learn.json', 'Genereres af tools/build_kb.py ud fra tools/viden/laer.json (Ølish-redaktion).', 'lessons', L)
print('typer:', {t: sum(s['color'] == t for s in stile) for t in sorted(TYPES)})
