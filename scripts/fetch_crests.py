"""Baixa escudos (P154) dos clubes na Wikimedia Commons, apenas com licença livre, e grava clubmeta.json.
Uso: python3 scripts/fetch_crests.py clubmeta_raw.json public/img/c clubmeta.json
Escudos costumam ser marcas registradas: só são usados quando o arquivo na Commons tem licença livre
(em geral, por estarem abaixo do limiar de originalidade ou em domínio público)."""
import json, sys, os, re, time, html, urllib.request, urllib.parse
UA = 'TanaFutPhotoBot/0.1 (educational football quiz; respects Wikimedia API etiquette)'
src, outdir, outf = sys.argv[1:4]
raw = json.load(open(src))
meta = json.load(open(outf)) if os.path.exists(outf) else {}
os.makedirs(outdir, exist_ok=True)
FREE = re.compile(r'^(CC0|CC BY|CC-BY|Public domain|PD|GFDL|Attribution|FAL|Copyrighted free use|No restrictions)', re.I)
def get(url, binary=False):
    for a in range(5):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60)
            return r.read() if binary else json.load(r)
        except Exception as e:
            print('retry', e, file=sys.stderr); time.sleep(15 * (a + 1))
    return None
def strip(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()
todo = {}
for k, m in raw.items():
    meta.setdefault(k, {}).update({x: m[x] for x in ('country', 'stadium', 'league') if m.get(x)})
    if (m.get('founded') or '').isdigit(): meta[k]['founded'] = int(m['founded'])
    if m.get('logo') and 'crest' not in meta[k]:
        todo['File:' + urllib.parse.unquote(m['logo'].rsplit('/', 1)[1])] = k
titles = list(todo)
print('escudos', len(titles), file=sys.stderr)
for i in range(0, len(titles), 50):
    chunk = titles[i:i + 50]
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': 120,
                                'iiextmetadatafilter': 'Artist|LicenseShortName', 'titles': '|'.join(chunk), 'formatversion': 2})
    data = get('https://commons.wikimedia.org/w/api.php?' + q)
    if not data: continue
    norm = {n['to']: n['from'] for n in data['query'].get('normalized', [])}
    for pg in data['query']['pages']:
        if 'imageinfo' not in pg: continue
        ii = pg['imageinfo'][0]; md = ii.get('extmetadata', {})
        lic = strip(md.get('LicenseShortName', {}).get('value'))
        if not FREE.search(lic or ''): continue
        k = todo.get(norm.get(pg['title'], pg['title'])) or todo.get(pg['title'])
        if not k: continue
        img = get(ii['thumburl'], binary=True)
        if not img or len(img) < 300: continue
        open(os.path.join(outdir, k + '.png'), 'wb').write(img)
        meta[k]['crest'] = f'/img/c/{k}.png'
        meta[k]['credit'] = {'author': strip(md.get('Artist', {}).get('value'))[:120] or 'Autor desconhecido', 'license': lic, 'source': ii['descriptionurl']}
        time.sleep(1.1)
    json.dump(meta, open(outf, 'w'), ensure_ascii=False)
    print(i, sum(1 for v in meta.values() if 'crest' in v), file=sys.stderr)
json.dump(meta, open(outf, 'w'), ensure_ascii=False)
print('ok')
