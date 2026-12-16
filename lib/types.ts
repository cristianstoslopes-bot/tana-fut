export type Pos = 'GOL' | 'DEF' | 'MEI' | 'ATA';

export interface Credit {
  author: string;
  license: string;
  source: string; // página do arquivo na Wikimedia Commons
  edit?: string; // alteração feita (ex.: fundo removido)
}

export interface Stint {
  clubId: string;
  club: string;
  from?: number;
  to?: number;
  apps?: number;
  goals?: number;
  num?: number;
}

export interface Player {
  id: string; // QID da Wikidata
  name: string; // nome conhecido
  fullName?: string;
  aliases: string[];
  photo?: string; // caminho local em /img/p
  credit?: Credit;
  nationality: string;
  region: string; // continente
  birth?: string; // AAAA-MM-DD
  death?: string;
  pos: Pos;
  posDetail?: string;
  /** Posições em inglês, como na Wikidata (P413). */
  posList?: string[];
  height?: number; // cm
  foot?: string;
  club?: string; // clube atual ou último conhecido
  clubId?: string;
  active: boolean;
  clubs: Stint[];
  national?: { team: string; apps?: number; goals?: number };
  number?: number;
  awards: string[];
  fame: number; // número de artigos da Wikipédia (sitelinks)
  /** Está na lista atual da Série A/B (modo Brasileirão do leilão). */
  brLeague?: boolean;
  bio: string;
}

export interface Club {
  id: string;
  name: string;
  crest?: string;
  credit?: Credit;
  country?: string;
  league?: string;
  stadium?: string;
  founded?: number;
  /** Cores oficiais em hexadecimal (Wikidata P6364). */
  colors?: string[];
  players: string[];
}

export interface Dataset {
  generatedAt: string;
  source: string;
  players: Player[];
  clubs: Club[];
}
