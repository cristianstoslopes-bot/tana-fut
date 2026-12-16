'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { loadOverrides, POS_ORDER, saveOverrides, searchPlayers, useDB, type Overrides } from '@/lib/data';
import { localReports, setLocalReports, supabase, type Report } from '@/lib/remote';
import { DAILY_GAMES } from '@/lib/games';
import { TRIVIA } from '@/lib/trivia';
import { LINEUPS } from '@/lib/lineups';
import { todayKey } from '@/lib/text';
import type { Player, Pos } from '@/lib/types';
import PlayerPhoto from './PlayerPhoto';
import { Loading } from './kit';

type Session = { ok: boolean; configured: boolean; supabase: boolean; sportsApi: boolean };
const TABS = ['Visão geral', 'Jogadores', 'Importar CSV', 'Denúncias', 'Desafios', 'Integrações'] as const;
const FREE_LICENSE = /^(CC0|CC BY|CC-BY|Public domain|Domínio público|PD|GFDL|FAL)/i;

export default function AdminPanel() {
  const [session, setSession] = useState<Session | null>(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const refresh = () => fetch('/api/admin/session', { cache: 'no-store' }).then((r) => r.json()).then(setSession).catch(() => setErr('Não foi possível verificar a sessão.'));
  useEffect(() => {
    refresh();
  }, []);

  if (!session) return <Loading text="Verificando acesso…" />;
  if (!session.configured)
    return (
      <div className="card mx-auto max-w-lg space-y-2 p-6">
        <h2 className="h-display text-3xl">Painel desativado</h2>
        <p className="text-mute">Para ativar, defina a variável de ambiente <code>ADMIN_PASSWORD</code> (e opcionalmente <code>ADMIN_SECRET</code>) no servidor e reinicie. Veja <code>.env.example</code>.</p>
      </div>
    );
  if (!session.ok)
    return (
      <form
        className="card mx-auto max-w-sm space-y-3 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr('');
          const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
          const j = await r.json().catch(() => ({}));
          if (!j.ok) setErr(j.error || 'Falha no login.');
          else refresh();
        }}
      >
        <h2 className="h-display text-3xl">Entrar no painel</h2>
        <input type="password" className="input w-full" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Senha de administrador" autoComplete="current-password" aria-label="Senha" />
        {err && <p className="text-sm text-bad">{err}</p>}
        <button className="btn-neon w-full" disabled={!pw}>Entrar</button>
      </form>
    );
  return <Dashboard session={session} onLogout={async () => { await fetch('/api/admin/login', { method: 'DELETE' }); refresh(); }} />;
}

function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const { db, error } = useDB();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Visão geral');
  const [ov, setOv] = useState<Overrides>(() => loadOverrides());
  const [msg, setMsg] = useState('');
  const persist = (o: Overrides, m: string) => {
    saveOverrides(o);
    setOv(o);
    setMsg(m + ' Recarregue a página para os jogos usarem a alteração.');
  };
  if (error) return <p className="card p-6 text-bad">{error}</p>;
  if (!db) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => <button key={t} className={t === tab ? 'chip chip-on' : 'chip'} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
        <button className="btn-ghost ml-auto min-h-9 text-sm" onClick={onLogout}>Sair</button>
      </div>
      <p className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold">
        As edições ficam neste navegador. Para publicar para todos, use “Exportar players.json” e substitua <code>public/data/players.json</code> no projeto (ou rode o script de dados de novo).
      </p>
      {msg && <p className="text-sm text-neon" role="status">{msg}</p>}

      {tab === 'Visão geral' && <Overview />}
      {tab === 'Jogadores' && <PlayersAdmin ov={ov} persist={persist} />}
      {tab === 'Importar CSV' && <CsvImport ov={ov} persist={persist} />}
      {tab === 'Denúncias' && <Reports online={session.supabase} />}
      {tab === 'Desafios' && <Daily />}
      {tab === 'Integrações' && <Integrations session={session} />}
    </div>
  );

  function Overview() {
    const withPhoto = db!.players.filter((p) => p.photo).length;
    const active = db!.players.filter((p) => p.active).length;
    const stats: [string, string | number][] = [
      ['Jogadores', db!.players.length],
      ['Com foto livre', `${withPhoto} (${Math.round((withPhoto / db!.players.length) * 100)}%)`],
      ['Em atividade', active],
      ['Clubes', db!.clubs.length],
      ['Clubes com escudo', db!.clubs.filter((c) => c.crest).length],
      ['Perguntas de trivia', TRIVIA.length],
      ['Escalações históricas', LINEUPS.length],
      ['Edições locais', Object.keys(ov.players).length + ov.added.length + ov.hidden.length],
    ];
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map(([l, v]) => (
            <div key={l} className="card p-4"><div className="text-xs font-bold uppercase text-mute">{l}</div><div className="h-display text-4xl text-neon">{v}</div></div>
          ))}
        </div>
        <p className="text-sm text-mute">Banco gerado em {new Date(db!.generatedAt).toLocaleString('pt-BR')} · fonte: {db!.source}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => download('players.json', JSON.stringify({ generatedAt: new Date().toISOString(), source: db!.source, players: db!.players, clubs: db!.clubs }))}>Exportar players.json</button>
          <button className="btn" onClick={() => download('tanafut-edicoes.json', JSON.stringify(ov, null, 2))}>Exportar só as edições</button>
          <button className="btn-ghost text-bad" onClick={() => { if (confirm('Descartar todas as edições locais?')) persist({ players: {}, hidden: [], added: [] }, 'Edições descartadas.'); }}>Descartar edições</button>
        </div>
      </div>
    );
  }
}

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ------------- Jogadores ------------- */
function PlayersAdmin({ ov, persist }: { ov: Overrides; persist: (o: Overrides, m: string) => void }) {
  const { db } = useDB();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Player | null>(null);
  const results = useMemo(() => (db && q.trim() ? searchPlayers(db, q, 12) : db ? db.famous.slice(0, 12) : []), [db, q]);
  if (!db) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <section className="card space-y-2 p-4">
        <input className="input w-full" placeholder="Buscar jogador" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar jogador" />
        <ul className="space-y-1">
          {results.map((p) => (
            <li key={p.id}>
              <button className={`flex w-full items-center gap-2 rounded-lg p-2 text-left ${sel?.id === p.id ? 'bg-neon/15' : 'hover:bg-turf'}`} onClick={() => setSel(p)}>
                <PlayerPhoto p={p} size={36} />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-xs text-mute">{p.id}</span>
              </button>
            </li>
          ))}
        </ul>
        {ov.hidden.length > 0 && (
          <div className="pt-2 text-sm">
            <b>Ocultos ({ov.hidden.length})</b>
            <ul>{ov.hidden.map((id) => <li key={id} className="flex justify-between"><span>{id}</span><button className="text-neon underline" onClick={() => persist({ ...ov, hidden: ov.hidden.filter((x) => x !== id) }, `${id} voltou a aparecer.`)}>Reexibir</button></li>)}</ul>
          </div>
        )}
      </section>
      {sel ? <PlayerEditor key={sel.id} p={sel} ov={ov} persist={persist} /> : <p className="card p-6 text-mute">Escolha um jogador para editar dados, foto e crédito.</p>}
    </div>
  );
}

function PlayerEditor({ p, ov, persist }: { p: Player; ov: Overrides; persist: (o: Overrides, m: string) => void }) {
  const [f, setF] = useState({
    name: p.name, nationality: p.nationality, pos: p.pos, club: p.club || '', photo: p.photo || '',
    author: p.credit?.author || '', license: p.credit?.license || '', source: p.credit?.source || '',
  });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => {
    if (f.name.trim().length < 2) return setErr('Nome muito curto.');
    if (f.photo) {
      if (!/^(\/img\/|https:\/\/upload\.wikimedia\.org\/)/.test(f.photo)) return setErr('A foto deve estar em /img/… ou em upload.wikimedia.org.');
      if (!f.author.trim() || !FREE_LICENSE.test(f.license) || !/^https?:\/\//.test(f.source)) return setErr('Foto exige autor, licença livre (CC BY, CC BY-SA, CC0, domínio público…) e link da fonte.');
    }
    const patch: Partial<Player> = { name: f.name.trim(), nationality: f.nationality.trim(), pos: f.pos as Pos, club: f.club.trim() || undefined, photo: f.photo || undefined, credit: f.photo ? { author: f.author.trim(), license: f.license.trim(), source: f.source.trim() } : undefined };
    persist({ ...ov, players: { ...ov.players, [p.id]: patch } }, `${f.name} salvo.`);
    setErr('');
  };
  return (
    <section className="card space-y-3 p-4">
      <div className="flex items-center gap-3">
        <PlayerPhoto p={{ ...p, photo: f.photo || undefined }} size={72} />
        <div><h3 className="h-display text-3xl">{p.name}</h3><a className="text-xs text-neon underline" href={`https://www.wikidata.org/wiki/${p.id}`} target="_blank" rel="noopener noreferrer">{p.id} na Wikidata</a></div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">Nome<input className="input mt-1 w-full" value={f.name} onChange={set('name')} /></label>
        <label className="text-sm">Nacionalidade<input className="input mt-1 w-full" value={f.nationality} onChange={set('nationality')} /></label>
        <label className="text-sm">Posição<select className="input mt-1 w-full" value={f.pos} onChange={set('pos')}>{POS_ORDER.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="text-sm">Clube atual (texto)<input className="input mt-1 w-full" value={f.club} onChange={set('club')} /></label>
        <label className="text-sm sm:col-span-2">Foto (caminho /img/… ou URL upload.wikimedia.org)<input className="input mt-1 w-full" value={f.photo} onChange={set('photo')} /></label>
        <label className="text-sm">Autor da foto<input className="input mt-1 w-full" value={f.author} onChange={set('author')} /></label>
        <label className="text-sm">Licença<input className="input mt-1 w-full" value={f.license} onChange={set('license')} placeholder="CC BY-SA 4.0" /></label>
        <label className="text-sm sm:col-span-2">Link da fonte<input className="input mt-1 w-full" value={f.source} onChange={set('source')} /></label>
      </div>
      {err && <p className="text-sm text-bad">{err}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-neon" onClick={save}>Salvar</button>
        {ov.players[p.id] && <button className="btn" onClick={() => { const o = { ...ov.players }; delete o[p.id]; persist({ ...ov, players: o }, 'Edição desfeita.'); }}>Desfazer edição</button>}
        <button className="btn-ghost text-bad" onClick={() => persist({ ...ov, hidden: [...new Set([...ov.hidden, p.id])] }, `${p.name} ocultado dos jogos.`)}>Ocultar dos jogos</button>
      </div>
    </section>
  );
}

/* ------------- CSV ------------- */
const CSV_COLS = ['id', 'name', 'nationality', 'pos', 'club', 'birth', 'photo', 'photo_author', 'photo_license', 'photo_source'];
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',' || c === ';') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

function CsvImport({ ov, persist }: { ov: Overrides; persist: (o: Overrides, m: string) => void }) {
  const { db } = useDB();
  const [text, setText] = useState('');
  const [report, setReport] = useState<{ ok: Player[]; errors: string[] } | null>(null);
  const check = () => {
    const rows = parseCsv(text.trim());
    const head = rows.shift()?.map((h) => h.trim().toLowerCase()) || [];
    const miss = ['id', 'name', 'nationality', 'pos'].filter((c) => !head.includes(c));
    if (miss.length) return setReport({ ok: [], errors: [`Cabeçalho sem as colunas obrigatórias: ${miss.join(', ')}`] });
    const ok: Player[] = [], errors: string[] = [];
    rows.forEach((r, i) => {
      const g = (k: string) => (r[head.indexOf(k)] ?? '').trim();
      const line = i + 2;
      if (!/^[A-Za-z0-9_-]{2,40}$/.test(g('id'))) return errors.push(`Linha ${line}: id inválido.`);
      if (!POS_ORDER.includes(g('pos') as Pos)) return errors.push(`Linha ${line}: posição deve ser GOL, DEF, MEI ou ATA.`);
      if (g('name').length < 2 || !g('nationality')) return errors.push(`Linha ${line}: nome e nacionalidade são obrigatórios.`);
      if (g('birth') && !/^\d{4}(-\d{2}-\d{2})?$/.test(g('birth'))) return errors.push(`Linha ${line}: nascimento deve ser AAAA-MM-DD.`);
      if (g('photo') && (!g('photo_author') || !FREE_LICENSE.test(g('photo_license')) || !/^https?:\/\//.test(g('photo_source')))) return errors.push(`Linha ${line}: foto sem autor, licença livre ou fonte.`);
      const existing = db?.byId.get(g('id'));
      ok.push({
        ...(existing || { aliases: [], region: 'Outros', clubs: [], awards: [], fame: 20, bio: '', active: !!g('club') }),
        id: g('id'), name: g('name'), nationality: g('nationality'), pos: g('pos') as Pos,
        club: g('club') || existing?.club, birth: g('birth') || existing?.birth,
        photo: g('photo') || existing?.photo,
        credit: g('photo') ? { author: g('photo_author'), license: g('photo_license'), source: g('photo_source') } : existing?.credit,
      } as Player);
    });
    setReport({ ok, errors });
  };
  const apply = () => {
    if (!report || !db) return;
    const players = { ...ov.players };
    const added = [...ov.added];
    for (const p of report.ok) {
      if (db.byId.has(p.id) && !ov.added.some((a) => a.id === p.id)) players[p.id] = { name: p.name, nationality: p.nationality, pos: p.pos, club: p.club, birth: p.birth, photo: p.photo, credit: p.credit };
      else {
        const i = added.findIndex((a) => a.id === p.id);
        if (i >= 0) added[i] = p; else added.push(p);
      }
    }
    persist({ ...ov, players, added }, `${report.ok.length} linha(s) importada(s).`);
    setReport(null);
    setText('');
  };
  return (
    <section className="card space-y-3 p-4">
      <p className="text-sm text-mute">Colunas aceitas: <code>{CSV_COLS.join(', ')}</code>. Obrigatórias: id, name, nationality, pos. Se o id já existir, os dados são atualizados. Foto só entra com autor, licença livre e fonte.</p>
      <input type="file" accept=".csv,text/csv" className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} aria-label="Arquivo CSV" />
      <textarea className="input min-h-40 w-full font-mono text-xs" value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder={'id,name,nationality,pos,club\nQ123,Fulano,Brasil,ATA,Santos'} aria-label="Conteúdo CSV" />
      <div className="flex gap-2">
        <button className="btn" disabled={!text.trim()} onClick={check}>Validar</button>
        <button className="btn-neon" disabled={!report || !report.ok.length} onClick={apply}>Importar {report?.ok.length ?? 0} linha(s)</button>
      </div>
      {report && report.errors.length > 0 && <ul className="max-h-48 overflow-auto text-sm text-bad">{report.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
    </section>
  );
}

/* ------------- Denúncias ------------- */
function Reports({ online }: { online: boolean }) {
  const [list, setList] = useState<Report[]>(() => localReports());
  const [remote, setRemote] = useState<{ id: number; target: string; reason: string; created_at: string; status?: string }[] | null>(null);
  const [rerr, setRerr] = useState('');
  useEffect(() => {
    const s = supabase();
    if (!s) return;
    s.from('reports').select('*').order('created_at', { ascending: false }).limit(100).then(({ data, error }) => (error ? setRerr(error.message) : setRemote(data)));
  }, []);
  const toggle = (id: string) => {
    const l = list.map((r) => (r.id === id ? { ...r, status: r.status === 'aberta' ? 'resolvida' as const : 'aberta' as const } : r));
    setList(l);
    setLocalReports(l);
  };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card p-4">
        <h3 className="h-display mb-2 text-2xl">Neste aparelho ({list.length})</h3>
        {!list.length && <p className="text-sm text-mute">Nenhuma denúncia.</p>}
        <ul className="space-y-2 text-sm">
          {list.map((r) => (
            <li key={r.id} className={`rounded-lg p-2 ${r.status === 'aberta' ? 'bg-turf' : 'bg-turf opacity-50'}`}>
              <b>{r.target}</b> <span className="text-xs text-dim">{new Date(r.at).toLocaleString('pt-BR')}</span>
              <p>{r.reason}</p>
              <button className="text-xs text-neon underline" onClick={() => toggle(r.id)}>{r.status === 'aberta' ? 'Marcar como resolvida' : 'Reabrir'}</button>
            </li>
          ))}
        </ul>
      </section>
      <section className="card p-4">
        <h3 className="h-display mb-2 text-2xl">Online (Supabase)</h3>
        {!online && <p className="text-sm text-mute">Supabase não configurado: as denúncias dos usuários ficam só no aparelho de cada um.</p>}
        {rerr && <p className="text-sm text-bad">{rerr}</p>}
        {remote && (
          <ul className="space-y-2 text-sm">
            {remote.map((r) => <li key={r.id} className="rounded-lg bg-turf p-2"><b>{r.target}</b> <span className="text-xs text-dim">{new Date(r.created_at).toLocaleString('pt-BR')}</span><p>{r.reason}</p></li>)}
            {!remote.length && <li className="text-mute">Nenhuma denúncia.</li>}
          </ul>
        )}
        {online && <p className="mt-2 text-xs text-dim">Leitura exige a política de admin descrita em supabase/schema.sql.</p>}
      </section>
    </div>
  );
}

/* ------------- Desafios ------------- */
function Daily() {
  const day = todayKey();
  return (
    <section className="card space-y-2 p-4">
      <p className="text-sm text-mute">Os desafios diários são gerados automaticamente a partir da data ({day}) e do nome do jogo, então são iguais para todos sem precisar cadastrar nada. Abra para conferir a partida de hoje:</p>
      <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
        {DAILY_GAMES.map((g) => <li key={g.slug}><Link className="btn w-full justify-between" href={`/jogos/${g.slug}?diario=1`}>{g.name}<span className="text-xs text-dim">semente {day}:{g.slug}</span></Link></li>)}
      </ul>
    </section>
  );
}

/* ------------- Integrações ------------- */
function Integrations({ session }: { session: Session }) {
  const rows: [string, boolean, string][] = [
    ['Supabase (ranking global, salas online, denúncias)', session.supabase, 'Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY e rode supabase/schema.sql.'],
    ['API esportiva licenciada (dados de mercado/valores)', session.sportsApi, 'Defina SPORTS_API_KEY e implemente o adaptador em lib/server/sportsApi.ts (estrutura pronta, sem provedor escolhido).'],
    ['Wikidata + Wikimedia Commons (dados e fotos)', true, 'Atualize rodando scripts/build_data.py e scripts/fetch_photos.py (veja o README).'],
  ];
  return (
    <section className="card p-4">
      <ul className="space-y-2">
        {rows.map(([name, ok, how]) => (
          <li key={name} className="flex items-start gap-3 rounded-lg bg-turf p-3 text-sm">
            <span className={`mt-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${ok ? 'bg-neon text-pitch' : 'bg-gold/20 text-gold'}`}>{ok ? 'Ativo' : 'Falta configurar'}</span>
            <span><b>{name}</b><span className="block text-mute">{how}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
