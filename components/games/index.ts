import type { ComponentType } from 'react';
import type { GameProps } from './types';
import Raridade from './Raridade';
import Craquele from './Craquele';
import EscalacaoPerdida from './EscalacaoPerdida';
import Trajetoria from './Trajetoria';
import Bingo from './Bingo';
import Conexoes from './Conexoes';
import QuemSouEu from './QuemSouEu';
import ClubeMisterioso from './ClubeMisterioso';
import Grade from './Grade';
import MaisOuMenos from './MaisOuMenos';
import OrdemCerta from './OrdemCerta';
import SuperDraft from './SuperDraft';
import QuemEOCraque from './QuemEOCraque';
import CampoMinado from './CampoMinado';
import ListaCompleta from './ListaCompleta';
import PressaoAlta from './PressaoAlta';
import Temperatura from './Temperatura';
import Corrente from './Corrente';
import JogoDaVelha from './JogoDaVelha';
import Impostor from './Impostor';
import { QuizJogador, Trivia, ConhecimentoGeral, QueSelecao, Mercado, QuemENaFoto } from './simple';

/** Jogos solo, indexados pelo slug de lib/games.ts. Os modos multiplayer abrem /multiplayer. */
export const GAME_COMPONENTS: Record<string, ComponentType<GameProps>> = {
  raridade: Raridade,
  craquele: Craquele,
  'escalacao-perdida': EscalacaoPerdida,
  trajetoria: Trajetoria,
  bingo: Bingo,
  conexoes: Conexoes,
  'quiz-jogador': QuizJogador,
  'quem-sou-eu': QuemSouEu,
  'quem-e-na-foto': QuemENaFoto,
  'clube-misterioso': ClubeMisterioso,
  grade: Grade,
  'mais-ou-menos': MaisOuMenos,
  trivia: Trivia,
  'que-selecao': QueSelecao,
  mercado: Mercado,
  'ordem-certa': OrdemCerta,
  'super-draft': SuperDraft,
  'conhecimento-geral': ConhecimentoGeral,
  'quem-e-o-craque': QuemEOCraque,
  'campo-minado': CampoMinado,
  'lista-completa': ListaCompleta,
  'pressao-alta': PressaoAlta,
  temperatura: Temperatura,
  corrente: Corrente,
  'jogo-da-velha': JogoDaVelha,
  impostor: Impostor,
};
