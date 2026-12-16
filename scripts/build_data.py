"""Gera public/data/players.json a partir do raw.json extraído da Wikidata (CC0).
Uso: python3 scripts/build_data.py saida.json credits.json clubmeta.json raw1.json [raw2.json ...]"""
import json, os, re, sys, datetime, collections
out_path = sys.argv[1]
credits = json.load(open(sys.argv[2])) if os.path.exists(sys.argv[2]) else {}
cmeta = json.load(open(sys.argv[3])) if os.path.exists(sys.argv[3]) else {}
base, teams = {}, []
for f in sys.argv[4:]:
    r = json.load(open(f)); base.update(r['base']); teams += r['teams']
BLACKLIST = {'Q7085', 'Q103835'}
POS_FIX = {'Q142794': 'ATA', 'Q11571': 'ATA', 'Q615': 'ATA'}

SHORT = {
 'Futbol Club Barcelona':'Barcelona','Associazione Calcio Milan':'Milan','Real Madrid Club de Fútbol':'Real Madrid','Juventus Football Club':'Juventus',
 'Football Club Internazionale Milano':'Inter de Milão','Chelsea Football Club':'Chelsea','Arsenal Football Club':'Arsenal','Manchester United Football Club':'Manchester United',
 'Associazione Sportiva Roma':'Roma','FC Bayern München':'Bayern de Munique','Manchester City Football Club':'Manchester City','Paris Saint-Germain':'PSG',
 'Liverpool Football Club':'Liverpool','Club Atlético de Madrid':'Atlético de Madrid','Amsterdamsche Football Club Ajax':'Ajax','Everton Football Club':'Everton',
 'Tottenham Hotspur Football Club':'Tottenham','Olympique de Marseille':'Olympique de Marseille','Sevilla Fútbol Club':'Sevilla','West Ham United Football Club':'West Ham',
 'Association Sportive de Monaco Football Club':'Monaco','Borussia Dortmund':'Borussia Dortmund','ACF Fiorentina':'Fiorentina','Valencia Club de Fútbol':'Valencia',
 'Sport Lisboa e Benfica':'Benfica','São Paulo Futebol Clube':'São Paulo','Fenerbahçe Spor Kulübü':'Fenerbahçe','Villarreal Club de Fútbol':'Villarreal',
 'Clube de Regatas do Flamengo':'Flamengo','Aston Villa Football Club':'Aston Villa','Galatasaray Spor Kulübü':'Galatasaray','Società Sportiva Lazio':'Lazio',
 'Società Sportiva Calcio Napoli':'Napoli','Futebol Clube do Porto':'Porto','Newcastle United Football Club':'Newcastle','Unione Calcio Sampdoria':'Sampdoria',
 'Club Atlético River Plate':'River Plate','Olympique Lyonnais':'Lyon','Real Sociedad de Fútbol':'Real Sociedad','Genoa Cricket and Football Club':'Genoa',
 'Sport Club Corinthians Paulista':'Corinthians','Beşiktaş Jimnastik Kulübü':'Beşiktaş','Atalanta Bergamasca Calcio':'Atalanta','Sporting Clube de Portugal':'Sporting',
 'Bayer 04 Leverkusen':'Bayer Leverkusen','Real Madrid Castilla Club de Fútbol':'Real Madrid Castilla','Crystal Palace Football Club':'Crystal Palace','Santos Futebol Clube':'Santos',
 'Fulham Football Club':'Fulham','Lille Olympique Sporting Club Métropole':'Lille','Parma Calcio 1913':'Parma','Verein für Bewegungsspiele Stuttgart 1893':'Stuttgart',
 'Torino Football Club':'Torino','Leicester City Football Club':'Leicester','Fluminense Football Club':'Fluminense','Fußball-Club Gelsenkirchen-Schalke 04':'Schalke 04',
 'Club Atlético Boca Juniors':'Boca Juniors','Sociedade Esportiva Palmeiras':'Palmeiras','Club de Regatas Vasco da Gama':'Vasco da Gama','Botafogo de Futebol e Regatas':'Botafogo',
 'Grêmio Foot-Ball Porto Alegrense':'Grêmio','Sport Club Internacional':'Internacional','Cruzeiro Esporte Clube':'Cruzeiro','Clube Atlético Mineiro':'Atlético Mineiro',
 'Club Athletico Paranaense':'Athletico-PR','Esporte Clube Bahia':'Bahia','Real Betis Balompié':'Betis','Athletic Club':'Athletic Bilbao','Southampton Football Club':'Southampton',
 'Feyenoord Rotterdam':'Feyenoord','Hamburger Sport-Verein':'Hamburgo','Sportverein Werder Bremen von 1899':'Werder Bremen','Verein für Leibesübungen Wolfsburg':'Wolfsburg',
 'Rasenballsport Leipzig':'RB Leipzig','Eintracht Frankfurt':'Eintracht Frankfurt','Borussia Mönchengladbach':'Borussia Mönchengladbach','Bologna Football Club 1909':'Bologna',
 'Udinese Calcio':'Udinese','Cagliari Calcio':'Cagliari','Hellas Verona Football Club':'Verona','Paris Football Club':'Paris FC','Football Club des Girondins de Bordeaux':'Bordeaux',
 'Stade Rennais Football Club':'Rennes','Olympique Gymnaste Club Nice Côte d\'Azur':'Nice','Al-Nassr':'Al-Nassr','Al-Hilal':'Al-Hilal','Inter Miami Club de Fútbol':'Inter Miami',
 'Los Angeles Galaxy':'LA Galaxy','Club Atlético Independiente':'Independiente','Racing Club':'Racing','Club Nacional de Football':'Nacional','Club Atlético Peñarol':'Peñarol',
 'Celtic Football Club':'Celtic','Rangers Football Club':'Rangers','Leeds United Football Club':'Leeds United','Wolverhampton Wanderers Football Club':'Wolverhampton',
 'Brighton & Hove Albion Football Club':'Brighton','Club Internacional de Fútbol Miami':'Inter Miami','Red Bull Bragantino':'RB Bragantino','Fortaleza Esporte Clube':'Fortaleza','Clube Atlético Mineiro':'Atlético-MG','Mirassol Futebol Clube':'Mirassol','Como 1907':'Como','Esporte Clube Vitória':'Vitória','Sport Club do Recife':'Sport','Ceará Sporting Club':'Ceará','Esporte Clube Juventude':'Juventude','Associação Atlética Portuguesa':'Portuguesa','Nottingham Forest Football Club':'Nottingham Forest','Blackburn Rovers Football Club':'Blackburn Rovers',
 'Real Club Deportivo de La Coruña':'Deportivo La Coruña','Real Club Celta de Vigo':'Celta de Vigo','Real Club Deportivo Espanyol de Barcelona':'Espanyol','Getafe Club de Fútbol':'Getafe',
 'Málaga Club de Fútbol':'Málaga','Real Zaragoza':'Real Zaragoza','Club Atlético Osasuna':'Osasuna','Futbol Club Barcelona Atlètic':'Barcelona B','Al-Ittihad':'Al-Ittihad',
 'Sporting Club de Braga':'Braga','Panathinaikos':'Panathinaikos','Olympiacos':'Olympiacos','Shakhtar Donetsk':'Shakhtar Donetsk','Dynamo Kyiv':'Dínamo de Kiev',
}
CUT = [r'\bFootball Club\b', r'\bFutbol Club\b', r'\bFútbol Club\b', r'\bClub de Fútbol\b', r'\bAssociazione Calcio\b', r'\bAssociazione Sportiva\b', r'\bSocietà Sportiva Calcio\b',
       r'\bSocietà Sportiva\b', r'\bFutebol Clube\b', r'\bFutebol e Regatas\b', r'\bEsporte Clube\b', r'\bSpor Kulübü\b', r'\bF\.C\.', r'\bA\.F\.C\.', r'\bS\.C\.', r'\bC\.F\.', r'^FC ', r' FC$', r'^AFC ', r' AFC$', r'^SC ', r' SC$', r' CF$', r'^CF ']

SHORT.update({
  'Real Club Deportivo de A Coruña': 'Deportivo La Coruña', 'Reial Club Deportiu Espanyol de Barcelona': 'Espanyol',
  'Borussia Verein für Leibesübungen 1900 Mönchengladbach e. V.': 'Borussia Mönchengladbach', 'Real Club Deportivo Mallorca': 'Mallorca',
  "Olympique Gymnaste Club de Nice Côte d'Azur": 'Nice', 'Football Club de Nantes': 'Nantes', 'Football Club de Metz': 'Metz',
  '1. Fußball-Club Köln 01/07': 'Colônia', 'Hrvatski Nogometni Klub Hajduk Split': 'Hajduk Split', 'Futbolniy Klub Dynamo Kyiv': 'Dínamo de Kiev',
  'Futbolniy Klub Shakhtar': 'Shakhtar Donetsk', 'Association Sportive de Saint-Étienne Loire': 'Saint-Étienne', 'Calcio Como': 'Como',
  'Koninklijke Racing Club Genk': 'Genk', 'Unione Sportiva Sassuolo Calcio': 'Sassuolo', "Club Atlético Newell's Old Boys": "Newell's Old Boys",
  'Club Estudiantes de La Plata': 'Estudiantes', 'Unión Deportiva Las Palmas': 'Las Palmas', 'Racing Club de Lens': 'Lens',
  'Racing Club de Strasbourg Alsace': 'Strasbourg', 'Club Atlético San Lorenzo de Almagro': 'San Lorenzo', 'Sporting Clube de Braga': 'Braga',
  'Sporting Club Bastiais': 'Bastia', 'Association de la Jeunesse Auxerroise': 'Auxerre', 'Ascoli Calcio 1898': 'Ascoli',
  'Club Deportivo Leganés': 'Leganés', 'Koninklijke Atletiek Associatie Gent': 'Gent', 'Coritiba Foot Ball Club': 'Coritiba',
  'Unión Deportiva Almería': 'Almería', 'Football Club Lorient-Bretagne Sud': 'Lorient', 'PFC CSKA Moscovo': 'CSKA Moscou',
  'İstanbul Büyükşehir Belediyespor': 'İstanbul Başakşehir', 'Fußball-Club Basel 1893': 'Basel', 'SBV Vitesse': 'Vitesse', 'A.C. Monza': 'Monza',
  'Club Brugge K.V.': 'Club Brugge', 'Fußball- und Sportverein Mainz 05': 'Mainz 05', 'Turn- und Sportverein München von 1860': '1860 Munique',
  'Karlsruher Sport-Club Mühlburg-Phönix': 'Karlsruher SC', 'Düsseldorfer Turn- und Sportverein Fortuna 1895': 'Fortuna Düsseldorf', 'Le Havre Athletic Club Football': 'Le Havre',
  'Espérance Sportive Troyes Aube Champagne': 'Troyes', 'Montpellier Hérault Sport Club': 'Montpellier', 'Dijon Football Côte d\'Or': 'Dijon', 'Grupo Desportivo Estoril Praia': 'Estoril',
  'Real Club Recreativo de Huelva': 'Recreativo de Huelva', 'Real Racing Club de Santander': 'Racing Santander', 'Tigres de la Universidad Autónoma de Nuevo León': 'Tigres UANL', 'Association du Servette': 'Servette', 'Hertha BSC': 'Hertha Berlim',
})
CUT += [r' Association$', r'^Club Atlético ', r'^Club Deportivo ', r'^Unión Deportiva ', r'^Real Club Deportivo ', r'^Racing Club de ',
        r'^Association Sportive de ', r'^Unione Sportiva ', r' Calcio( \d{4})?$', r'^Calcio ', r'^Futbolniy Klub ', r'^Hrvatski Nogometni Klub ',
        r'^Koninklijke ', r'^de ', r' K\.V\.$', r'^A\.C\. ', r'^PFC ', r'^Sporting Clube de ', r' Foot Ball Club$', r'\bFußball-Club\b', r'^1\. ',
        r' Sports Club$', r' Kulübü( Derneği)?$', r'^Sport-Club ', r'^Sportverein ', r'^Verein für Leibesübungen ', r'^Sportklub ', r'^U\.S\. ', r'^L\.R\. ', r' Unión Deportiva$',
        r'^Sociedad Deportiva ', r'^Associação Atlética ', r'^Associação Desportiva ', r'^Associação ', r'^Real Club ', r'^Club Social y Deportivo ', r'^Asociación Atlética ', r' Soccer Club$', r'^Corporación Deportiva ']

def short(name):
    if not name: return name
    if name in SHORT: return SHORT[name]
    s = name
    for c in CUT: s = re.sub(c, '', s).strip()
    s = re.sub(r'\s+', ' ', s).strip(' ,-')
    return s or name

def posmap(ps):
    pri = []
    if any(p in ('goalkeeper','goaltender') for p in ps): return 'GOL'
    for p in ps:
        if p in ('goalkeeper','goaltender'): pri.append('GOL')
        elif p in ('defender','centre-back','full-back','sweeper','right-back','left-back','wing-back','stopper','centerhalf'): pri.append('DEF')
        elif p in ('midfielder','wing half','attacking midfielder','defensive midfielder','central midfielder','playmaker','wide midfielder'): pri.append('MEI')
        elif p in ('forward','winger','centre-forward','left winger','right winger','inside forward','attacker','second striker','inverted winger','striker'): pri.append('ATA')
    if 'ATA' in pri and 'DEF' not in pri: return 'ATA'
    return pri[0] if pri else None

NATFIX = {'Reino dos Países Baixos':'Países Baixos','Império do Japão':'Japão','Alemanha Ocidental':'Alemanha','Polónia':'Polônia','Eslovénia':'Eslovênia','Roménia':'Romênia','Irão':'Irã','Chéquia':'Tchéquia','Checoslováquia':'Tchecoslováquia','Arménia':'Armênia','Macedónia do Norte':'Macedônia do Norte','Quénia':'Quênia','Benim':'Benin','Togolesa':'Togo','Reino da Dinamarca':'Dinamarca','Euskal-Erria':'Espanha','Trindade e Tobago':'Trinidad e Tobago','República Federal da Jugoslávia':'Sérvia','Vietname':'Vietnã','Letónia':'Letônia','Estónia':'Estônia','Gâmbia':'Gâmbia','Reino de Itália':'Itália','Segunda República Polaca':'Polônia'}
REG = {
 'Europa':'Espanha Inglaterra Itália França Alemanha Países Baixos Portugal Croácia Bélgica Rússia Suíça Sérvia Dinamarca Suécia Turquia Polônia Ucrânia País de Gales Tchéquia Escócia Noruega Grécia Irlanda Eslovênia Bósnia e Herzegovina Áustria Hungria Jugoslávia Islândia Romênia Eslováquia Reino Unido Irlanda do Norte Bulgária Finlândia Tchecoslováquia Montenegro Albânia Geórgia Armênia Macedônia do Norte Kosovo União Soviética Bielorrússia Letónia Lituânia Estónia Luxemburgo Chipre Israel Kosovo Moldávia',
 'América do Sul':'Brasil Argentina Uruguai Colômbia Chile Peru Equador Paraguai Venezuela Bolívia',
 'África':'Nigéria Costa do Marfim Gana Camarões Marrocos Senegal Egito Argélia Tunísia Mali Guiné África do Sul Togo Zâmbia Gabão Burkina Faso Congo República Democrática do Congo Angola Cabo Verde Libéria Quênia Benin Zimbábue Guiné Equatorial',
 'Ásia':'Japão Coreia do Sul Irã Arábia Saudita China Austrália Catar Emirados Árabes Unidos Iraque Uzbequistão Coreia do Norte Índia Tailândia Indonésia Jordânia Síria',
 'Oceania':'Fiji Taiti Nova Zelândia',
 'América do Norte e Central':'Estados Unidos México Canadá Costa Rica Jamaica Honduras Panamá Trinidad e Tobago El Salvador Guatemala Haiti Curaçau',
}
REGION = {}
for r, s in REG.items():
    for n in ['Bósnia e Herzegovina','País de Gales','Irlanda do Norte','Reino Unido','Macedônia do Norte','União Soviética','Costa do Marfim','África do Sul','Burkina Faso','República Democrática do Congo','Cabo Verde','Guiné Equatorial','Coreia do Sul','Nova Zelândia','Arábia Saudita','Emirados Árabes Unidos','Coreia do Norte','Estados Unidos','Costa Rica','Trinidad e Tobago','El Salvador','Países Baixos']:
        if n in s: REGION[n] = r; s = s.replace(n, '')
    for n in s.split(): REGION[n] = r

YOUTH = re.compile(r'(\bU-?\d{2}\b|\bsub-?\d{2}\b|\bunder-\d{2}\b|olímpic|olympic|\bB$|\bII$|reserves|youth|academy|castilla|atlètic$|juvenil|primavera|jong |feminino|femenino|women|féminin|frauen|\bC$)', re.I)
def yr(s): return int(s[:4]) if s and s[:4].lstrip('-').isdigit() and not s.startswith('-') else None
def num(s):
    try: return int(float(s))
    except: return None

AWARD_KEEP = re.compile(r'(Bola de Ouro|Ballon|FIFA|Bota de Ouro|Golden|Melhor|Jogador do Ano|Futebolista do Ano|Prémio|Prêmio|Troféu|Puskás|Yashin|Kopa|Hall)', re.I)

by_p = collections.defaultdict(list)
for t in teams: by_p[t['p']].append(t)

players = []; clubs = {}
this_year = datetime.date.today().year
for k, b in base.items():
    if k in BLACKLIST: continue
    pos = POS_FIX.get(k) or posmap(b['pos'])
    if not pos: continue
    if any(x in ('linebacker','running back','coach') for x in b['pos']) and len(b['pos'])<=2 and pos is None: continue
    nat = (b['nats'] or b['cits'] or [None])[0]
    if not nat: continue
    nat = NATFIX.get(nat, nat)
    name = b['pt'] or b['en'] or b['full']
    if not name or re.match(r'^Q\d+$', name): continue
    stints = []; national = None
    for t in by_p.get(k, []):
        lbl = t['pt'] or t['en']
        if not lbl: continue
        if t['nat'] or re.search(r'(seleção|national|selección)', lbl, re.I):
            if YOUTH.search(lbl): continue
            a, g = num(t['apps']), num(t['goals'])
            if national is None or (a or 0) > (national.get('apps') or 0):
                national = {'team': lbl.replace('Seleção ', 'Seleção ').strip(), 'apps': a, 'goals': g}
            continue
        if YOUTH.search(lbl): continue
        s = {'clubId': t['t'], 'club': short(lbl), 'from': yr(t['start']), 'to': yr(t['end']), 'apps': num(t['apps']), 'goals': num(t['goals']), 'num': num(t['num'])}
        stints.append({x: y for x, y in s.items() if y is not None})
    # junta duplicatas (mesmo clube, mesmo início)
    seen = {}; uniq = []
    for s in stints:
        key = (s['clubId'], s.get('from'))
        if key in seen: continue
        seen[key] = 1; uniq.append(s)
    uniq.sort(key=lambda s: (s.get('from') or 9999, s.get('to') or 9999))
    merged = []
    for s in uniq:
        if merged and merged[-1]['clubId'] == s['clubId']:
            m = merged[-1]
            if 'to' in s: m['to'] = max(m.get('to', 0), s['to'])
            else: m.pop('to', None)
            for f in ('apps', 'goals'):
                if f in s: m[f] = m.get(f, 0) + s[f]
        else: merged.append(dict(s))
    uniq = merged
    if not uniq: continue
    # pessoas famosas por outra coisa (políticos, cantores, dirigentes) que constam como jogadores na Wikidata
    if national is None and len(uniq) <= 1 and b.get('sl', 0) >= 40: continue
    birth = b['birth'][:10] if b['birth'] and not b['birth'].startswith('-') else None
    death = b['death'][:10] if b['death'] and not b['death'].startswith('-') else None
    by = int(birth[:4]) if birth else None
    open_ = [s for s in uniq if 'to' not in s and s.get('from')]
    active = bool(open_) and not death and by is not None and by >= this_year - 41
    cur = max(open_, key=lambda s: s['from']) if active else max(uniq, key=lambda s: (s.get('to') or s.get('from') or 0))
    h = None
    if b['h']:
        try:
            hv = float(b['h']); h = round(hv*100) if hv < 3 else round(hv)
            if not 150 <= h <= 210: h = None
        except: pass
    awards = [a for a in b['awards'] if AWARD_KEEP.search(a)][:12]
    cr = credits.get(k)
    aliases = set()
    if b['en'] and b['en'] != name: aliases.add(b['en'])
    if b['full'] and b['full'] != name: aliases.add(b['full'])
    parts = name.split()
    if len(parts) > 1: aliases.add(parts[-1])
    region = REGION.get(nat, 'Outros')
    PT = {'GOL':'goleiro','DEF':'defensor','MEI':'meio-campista','ATA':'atacante'}
    cl = []
    for s in uniq:
        if s['club'] not in cl: cl.append(s['club'])
    bio = f"{PT[pos].capitalize()} {('nascido em ' + str(by)) if by else ''} ({nat})".replace('  ', ' ')
    bio += f". Passou por {', '.join(cl[:-1])} e {cl[-1]}" if len(cl) > 1 else f". Carreira no {cl[0]}"
    if national and national.get('apps'): bio += f". Pela seleção: {national['apps']} jogos e {national.get('goals') or 0} gols"
    bio += '.' + (' Em atividade.' if active else '')
    p = {'id': k, 'name': name, 'fullName': b['full'] if b['full'] and b['full'] != name else None, 'aliases': sorted(aliases),
         'photo': (f'/img/pf/{k}.jpg' if os.path.exists(os.path.join(os.path.dirname(out_path), '..', 'img', 'pf', k + '.jpg')) else f'/img/p/{k}.jpg') if cr else None,
         'credit': cr and {**{x: cr[x] for x in ('author','license','source')}, **({'edit': 'Fundo removido pelo TANA FUT'} if os.path.exists(os.path.join(os.path.dirname(out_path), '..', 'img', 'pf', k + '.jpg')) else {})},
         'posList': b['pos'][:4] or None,
         'nationality': nat, 'region': region, 'birth': birth, 'death': death, 'pos': pos, 'posDetail': (b['pos'] or [None])[0],
         'height': h, 'foot': b['foot'], 'club': cur['club'], 'clubId': cur['clubId'], 'active': active, 'clubs': uniq,
         'national': national, 'number': cur.get('num'), 'awards': awards, 'fame': b['sl'], 'bio': bio}
    p = {x: y for x, y in p.items() if y is not None}
    players.append(p)
    for s in uniq:
        c = clubs.setdefault(s['clubId'], {'id': s['clubId'], 'name': s['club'], 'players': []})
        if k not in c['players']: c['players'].append(k)

if cmeta:
    for cid, m in cmeta.items():
        if cid in clubs: clubs[cid].update({x: y for x, y in m.items() if y is not None})
# Cores oficiais (Wikidata P6364 → P465), usadas para desenhar a camisa do clube.
_cc = os.environ.get('CLUB_COLORS')
if _cc and os.path.exists(_cc):
    for cid, hexes in json.load(open(_cc)).items():
        if cid in clubs:
            seen = []
            for h in hexes:
                h = '#' + h.strip('#').upper()
                if len(h) == 7 and h not in seen: seen.append(h)
            if seen: clubs[cid]['colors'] = seen[:3]
clist = sorted(clubs.values(), key=lambda c: -len(c['players']))
players.sort(key=lambda p: -p['fame'])
json.dump({'generatedAt': datetime.date.today().isoformat(), 'source': 'Wikidata (CC0) e Wikimedia Commons (licenças por foto)',
           'players': players, 'clubs': clist}, open(out_path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(players), 'jogadores', len(clist), 'clubes', sum(1 for p in players if p.get('photo')), 'com foto', collections.Counter(p['region'] for p in players))
