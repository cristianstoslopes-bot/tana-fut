import type { DB } from './data';
import { POS_LABEL } from './data';
import type { Player } from './types';
import { type Rng, pick, sample, shuffle, randomRng } from './rng';
import { TRIVIA } from './trivia';
import { AWARD_GROUPS, hasAward } from './criteria';

export interface MCQ {
  id: string;
  q: string;
  options: string[]; // já embaralhadas
  answer: string;
  explain?: string;
  photo?: string; // id do jogador para mostrar foto
  level: 1 | 2 | 3;
}

function levelOf(p: Player): 1 | 2 | 3 {
  return p.fame >= 110 ? 1 : p.fame >= 65 ? 2 : 3;
}

function mk(q: string, correct: string, wrong: string[], rng: Rng, extra: Partial<MCQ> = {}): MCQ | null {
  const w = [...new Set(wrong.filter((x) => x && x !== correct))];
  if (w.length < 3) return null;
  const options = shuffle([correct, ...sample(w, 3, rng)], rng);
  return { id: q, q, options, answer: correct, level: 2, ...extra };
}

function poolFor(db: DB, level?: 1 | 2 | 3) {
  const f = db.famous;
  // Modo fácil: só jogadores conhecidos.
  if (level === 1) return f.slice(0, 150);
  if (level === 2) return f.slice(0, 300);
  if (level === 3) return f.slice(100, 450);
  return f.slice(0, 300);
}

type Gen = (db: DB, rng: Rng, p: Player) => MCQ | null;

const NATS_CACHE = new WeakMap<DB, string[]>();
function nats(db: DB) {
  let n = NATS_CACHE.get(db);
  if (!n) {
    const c = new Map<string, number>();
    db.players.forEach((p) => c.set(p.nationality, (c.get(p.nationality) || 0) + 1));
    n = [...c.entries()].filter(([, k]) => k >= 5).map(([k]) => k);
    NATS_CACHE.set(db, n);
  }
  return n;
}

function bigClubs(db: DB) {
  return db.clubs.filter((c) => c.players.length >= 12).map((c) => c.name);
}

export const GENERATORS: Record<string, Gen> = {
  selecao: (db, rng, p) => mk(`Qual seleção ${p.name} defende${p.active ? '' : ' (ou defendeu)'}?`, p.nationality, nats(db), rng, { photo: p.id, explain: `${p.name} é de ${p.nationality}.` }),
  clubeAtual: (db, rng, p) =>
    p.club
      ? mk(p.active ? `Em qual clube ${p.name} joga atualmente?` : `Qual foi o último clube de ${p.name}?`, p.club, bigClubs(db).filter((c) => !p.clubs.some((s) => s.club === c)), rng, {
          photo: p.id,
          explain: `Segundo a Wikidata: ${p.club}.`,
        })
      : null,
  posicao: (_db, rng, p) => mk(`Qual a posição de ${p.name}?`, POS_LABEL[p.pos], Object.values(POS_LABEL), rng, { photo: p.id }),
  nascimento: (_db, rng, p) => {
    if (!p.birth) return null;
    const y = Number(p.birth.slice(0, 4));
    return mk(`Em que ano nasceu ${p.name}?`, String(y), [y - 12, y - 8, y - 5, y + 5, y + 8, y + 12].map(String), rng, { photo: p.id, explain: `${p.name} nasceu em ${y}.` });
  },
  jaJogou: (db, rng, p) => {
    const s = pick(p.clubs, rng);
    const others = db.famous.slice(0, 300).filter((x) => !x.clubs.some((c) => c.clubId === s.clubId));
    return mk(`Qual destes jogadores já defendeu o ${s.club}?`, p.name, sample(others, 8, rng).map((x) => x.name), rng, { explain: `${p.name} jogou no ${s.club}${s.from ? ' a partir de ' + s.from : ''}.` });
  },
  maisAlto: (db, rng, p) => {
    if (!p.height) return null;
    const others = sample(db.famous.slice(0, 300).filter((x) => x.height && Math.abs(x.height - p.height!) >= 10 && x.height < p.height!), 3, rng);
    if (others.length < 3) return null;
    return mk('Qual destes jogadores é o mais alto?', p.name, others.map((x) => x.name), rng, { explain: `${p.name} tem ${p.height} cm; ${others.map((o) => `${o.name} ${o.height} cm`).join(', ')}.` });
  },
  premio: (db, rng, p) => {
    const g = AWARD_GROUPS.find((a) => hasAward(p, a.id) && (a.id === 'ballon' || a.id === 'fifabest' || a.id === 'golden-boy' || a.id === 'bota'));
    if (!g) return null;
    const others = db.famous.slice(0, 300).filter((x) => !hasAward(x, g.id) && x.pos === p.pos);
    return mk(`Qual destes jogadores ganhou o prêmio ${g.label}?`, p.name, sample(others, 6, rng).map((x) => x.name), rng, { explain: `${p.name} está entre os vencedores do ${g.label}.` });
  },
  transferenciaPara: (db, rng, p) => {
    const i = p.clubs.findIndex((s, k) => k < p.clubs.length - 1 && p.clubs[k + 1].from && p.clubs[k + 1].clubId !== s.clubId);
    const idxs = p.clubs.map((_, k) => k).filter((k) => k < p.clubs.length - 1 && p.clubs[k + 1].from && p.clubs[k + 1].clubId !== p.clubs[k].clubId);
    if (i < 0 || !idxs.length) return null;
    const k = pick(idxs, rng);
    const a = p.clubs[k],
      b = p.clubs[k + 1];
    return mk(`Em ${b.from}, ${p.name} deixou o ${a.club}. Para qual clube foi?`, b.club, bigClubs(db).filter((c) => !p.clubs.some((s) => s.club === c)), rng, {
      photo: p.id,
      explain: `${p.name}: ${a.club} → ${b.club} (${b.from}).`,
    });
  },
  transferenciaDe: (db, rng, p) => {
    const idxs = p.clubs.map((_, k) => k).filter((k) => k > 0 && p.clubs[k].from && p.clubs[k - 1].clubId !== p.clubs[k].clubId);
    if (!idxs.length) return null;
    const k = pick(idxs, rng);
    const a = p.clubs[k - 1],
      b = p.clubs[k];
    return mk(`${p.name} chegou ao ${b.club} em ${b.from}. De qual clube ele veio?`, a.club, bigClubs(db).filter((c) => !p.clubs.some((s) => s.club === c)), rng, {
      photo: p.id,
      explain: `${p.name}: ${a.club} → ${b.club} (${b.from}).`,
    });
  },
};

export function playerQuestion(db: DB, rng: Rng, kinds: string[], level?: 1 | 2 | 3): MCQ {
  for (let t = 0; t < 200; t++) {
    const p = pick(poolFor(db, level), rng);
    const g = GENERATORS[pick(kinds, rng)];
    const q = g(db, rng, p);
    if (q) return { ...q, id: q.q + p.id, level: level ?? levelOf(p) };
  }
  return triviaQuestion(rng);
}

export function triviaQuestion(rng: Rng, level?: 1 | 2 | 3, exclude?: Set<string>): MCQ {
  const pool = TRIVIA.filter((t) => (!level || t.level === level) && !exclude?.has(t.q));
  const t = pick(pool.length ? pool : TRIVIA, rng);
  return { id: t.q, q: t.q, options: shuffle(t.options, rng), answer: t.options[0], explain: t.explain, level: t.level };
}

/** Sequência mista de perguntas (trivia + geradas), sem repetir. */
export function questionSet(db: DB, n: number, rng: Rng = randomRng, opts: { trivia?: number; kinds?: string[]; ladder?: boolean } = {}): MCQ[] {
  const kinds = opts.kinds ?? ['selecao', 'clubeAtual', 'posicao', 'nascimento', 'jaJogou', 'maisAlto', 'premio', 'transferenciaPara', 'transferenciaDe'];
  const out: MCQ[] = [];
  const seen = new Set<string>();
  const triviaShare = opts.trivia ?? 0.35;
  let guard = 0;
  while (out.length < n && guard++ < 500) {
    const level: 1 | 2 | 3 | undefined = opts.ladder ? ((out.length < 3 ? 1 : out.length < 7 ? 2 : 3) as 1 | 2 | 3) : undefined;
    const q = rng() < triviaShare ? triviaQuestion(rng, level, seen) : playerQuestion(db, rng, kinds, level);
    if (seen.has(q.id) || seen.has(q.q)) continue;
    seen.add(q.id);
    seen.add(q.q);
    out.push(q);
  }
  return out;
}
