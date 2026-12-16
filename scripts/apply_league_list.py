"""Marca no players.json quem está na lista atual da Série A e B (scripts/data/brasileirao_2026.json).

Uso: python3 scripts/apply_league_list.py public/data/players.json scripts/data/brasileirao_2026.json [credits.json raw.json...]

- Jogador da lista que existe no banco: recebe o clube atual da lista, fica "em atividade" e ganha brLeague.
- Jogador da lista sem cadastro na Wikidata: vira um registro simples (sem foto, aparece a camisa do clube).
O modo Brasileirão do leilão usa só quem tem brLeague.
"""
import json, os, re, sys, unicodedata

out_path, list_path = sys.argv[1], sys.argv[2]
db = json.load(open(out_path))
lst = json.load(open(list_path))['jogadores']
players = db['players']
by_id = {p['id']: p for p in players}
clubs = {c['id']: c for c in db['clubs']}
credits = json.load(open(sys.argv[3])) if len(sys.argv) > 3 and os.path.exists(sys.argv[3]) else {}
raw = {}
for f in sys.argv[4:]:
    raw.update(json.load(open(f))['base'])
img_dir = os.path.join(os.path.dirname(out_path), '..', 'img')

REGION = {'Portugal': 'Europa', 'Itália': 'Europa', 'Dinamarca': 'Europa', 'Países Baixos': 'Europa',
          'Marrocos': 'África', 'Congo': 'África', 'Gana': 'África'}
PT = {'GOL': 'Goleiro', 'DEF': 'Defensor', 'MEI': 'Meio-campista', 'ATA': 'Atacante'}
EN = {'GOL': 'goalkeeper', 'DEF': 'defender', 'MEI': 'midfielder', 'ATA': 'forward'}


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def club_of(e):
    cid = e.get('clubId') or 'x-' + slug(e['club'])
    if cid not in clubs:
        c = {'id': cid, 'name': e['club'], 'players': [], 'country': 'Brasil'}
        clubs[cid] = c
        db['clubs'].append(c)
    return cid, clubs[cid]['name']


for p in players:
    p.pop('brLeague', None)

made = marked = 0
for e in lst:
    cid, cname = club_of(e)
    p = by_id.get(e.get('qid', ''))
    if p:
        marked += 1
        if p.get('clubId') != cid:
            stints = p.setdefault('clubs', [])
            if not any(s.get('clubId') == cid and 'to' not in s for s in stints):
                stints.append({'clubId': cid, 'club': cname, 'from': 2026})
        p.update(club=cname, clubId=cid, active=True, brLeague=True)
        if p['name'] != e['name']:  # nome pelo qual é conhecido hoje
            p['aliases'] = sorted(set(p.get('aliases', [])) | {p['name']})
            p.setdefault('fullName', p['name'])
            p['name'] = e['name']
        p.pop('death', None)
        # posição do jogador na lista manda no setor
        if p.get('pos') != e['pos'][0]:
            p['pos'] = e['pos'][0]
            p['posList'] = [EN[x] for x in e['pos']]
            p['posDetail'] = EN[e['pos'][0]]
    else:
        made += 1
        pid = e.get('qid') or 'br-' + slug(e['club'] + '-' + e['name'])
        nat = e.get('country', 'Brasil')
        b = raw.get(pid, {})
        pos = e['pos'][0]
        p = {'id': pid, 'name': e['name'], 'aliases': [], 'nationality': nat,
             'region': REGION.get(nat, 'América do Sul'), 'pos': pos, 'posDetail': EN[pos],
             'posList': [EN[x] for x in e['pos']], 'club': cname, 'clubId': cid, 'active': True,
             'clubs': [{'clubId': cid, 'club': cname, 'from': 2026}], 'awards': [], 'fame': 12,
             'bio': f"{PT[pos]} ({nat}). Joga no {cname}. Em atividade.", 'brLeague': True}
        if (b.get('birth') or '')[:1].isdigit():
            p['birth'] = b['birth'][:10]
        cr = credits.get(pid)
        if cr:
            cut = os.path.exists(os.path.join(img_dir, 'pf', pid + '.jpg'))
            if cut or os.path.exists(os.path.join(img_dir, 'p', pid + '.jpg')):
                p['photo'] = f"/img/{'pf' if cut else 'p'}/{pid}.jpg"
                p['credit'] = {**{x: cr[x] for x in ('author', 'license', 'source')}, **({'edit': 'Fundo removido pelo TANA FUT'} if cut else {})}
        players.append(p)
        by_id[pid] = p
    if p['id'] not in clubs[cid]['players']:
        clubs[cid]['players'].append(p['id'])

json.dump(db, open(out_path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'lista: {len(lst)} | no banco: {marked} | criados: {made}')
