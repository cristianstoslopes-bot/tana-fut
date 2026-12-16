import type { DB } from '@/lib/data';
import type { Rng } from '@/lib/rng';

export interface GameResult {
  score: number;
  correct: number;
  total: number;
  won: boolean;
  summary: string;
  lines?: string[]; // detalhes mostrados na tela final
}

export interface GameProps {
  db: DB;
  rng: Rng;
  daily: boolean;
  onFinish: (r: GameResult) => void;
}
