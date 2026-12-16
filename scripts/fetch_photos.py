"""Baixa miniaturas (250px) das fotos dos jogadores na Wikimedia Commons e registra autor e licença.
Uso: python3 scripts/fetch_photos.py raw.json public/img/p credits.json"""
import json, sys, os, re, time, html, urllib.request, urllib.parse
UA = 'TanaFutPhotoBot/0.1 (educational football quiz; respects Wikimedia API etiquette)'
raw, outdir, credf = sys.argv[1], sys.argv[2], sys.argv[3]
base = json.load(open(raw))['base']
credits = json.load(open(credf)) if os.path.exists(credf) else {}
os.makedirs(outdir, exist_ok=True)
FREE = re.compile(r'^(CC0|CC BY|CC-BY|Public domain|PD|GFDL|Attribution|FAL|CC BY-SA|Copyrighted free use|No restrictions)', re.I)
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
for k, b in base.items():
    if not b.get('img') or k in credits: continue
    title = 'File:' + urllib.parse.unquote(b['img'].rsplit('/', 1)[1])
    todo[title] = k
titles = list(todo)
print('baixando', len(titles), file=sys.stderr)
for i in range(0, len(titles), 50):
    chunk = titles[i:i + 50]
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': 250,
                                'iiextmetadatafilter': 'Artist|LicenseShortName|UsageTerms', 'titles': '|'.join(chunk), 'formatversion': 2})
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
        if not img or len(img) < 1500: continue
        open(os.path.join(outdir, k + '.jpg'), 'wb').write(img)
        credits[k] = {'author': strip(md.get('Artist', {}).get('value'))[:120] or 'Autor desconhecido', 'license': lic, 'source': ii['descriptionurl']}
        time.sleep(1.1)
    json.dump(credits, open(credf, 'w'), ensure_ascii=False)
    print(i, len(credits), file=sys.stderr)
print('ok', len(credits))
