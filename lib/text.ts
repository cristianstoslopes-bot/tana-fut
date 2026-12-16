/** Normaliza texto: sem acentos, minúsculo, só letras/números e espaços simples. */
export function norm(s: unknown): string {
  return String(s ?? '')
    .replace(/[øØ]/g, 'o')
    .replace(/[æÆ]/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[đĐ]/g, 'd')
    .replace(/[łŁ]/g, 'l')
    .replace(/[ıİ]/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function lettersOnly(s: string): string {
  return norm(s).replace(/[^a-z]/g, '');
}

/** Distância de edição limitada (para aceitar pequenos erros de digitação). */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j < cur.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

/** Compara uma resposta livre com uma lista de nomes aceitos. */
export function matchesAnswer(input: string, accepted: string[]): boolean {
  const n = norm(input);
  if (n.length < 2) return false;
  return accepted.some((a) => {
    const t = norm(a);
    if (!t) return false;
    if (t === n) return true;
    const last = t.split(' ').pop() ?? '';
    if (last.length >= 4 && last === n) return true;
    const tol = t.length >= 8 ? 2 : t.length >= 5 ? 1 : 0;
    return tol > 0 && editDistance(n, t, tol) <= tol;
  });
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function ageFrom(birth?: string, death?: string): number | undefined {
  if (!birth) return undefined;
  const b = new Date(birth + 'T12:00:00');
  const e = death ? new Date(death + 'T12:00:00') : new Date();
  let a = e.getFullYear() - b.getFullYear();
  const m = e.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && e.getDate() < b.getDate())) a--;
  return a;
}

export function fmtDate(iso?: string) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
