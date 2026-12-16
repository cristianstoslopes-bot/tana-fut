/** Gerador pseudoaleatório com semente (mulberry32), para desafios iguais para todos no mesmo dia. */
export type Rng = () => number;

export function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export function makeRng(seed: string | number): Rng {
  let a = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomRng: Rng = () => Math.random();

export function pick<T>(arr: readonly T[], rng: Rng = randomRng): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffle<T>(arr: readonly T[], rng: Rng = randomRng): T[] {
  const r = [...arr];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function sample<T>(arr: readonly T[], n: number, rng: Rng = randomRng): T[] {
  return shuffle(arr, rng).slice(0, n);
}

export function int(a: number, b: number, rng: Rng = randomRng) {
  return Math.floor(a + rng() * (b - a + 1));
}
