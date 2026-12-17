import {
  ArrowLeftRight, ArrowUpDown, BookOpen, Bomb, Brain, Camera, CircleHelp, ClipboardList, DoorOpen, Flag, Gavel, Gem, Grid3x3,
  Hash, LayoutGrid, Link, ListChecks, ListOrdered, Route, Search, Shield, Shirt, SpellCheck, Swords, Thermometer, Ticket, Timer,
  Trophy, UserSearch, Users, VenetianMask, Zap, type LucideIcon,
} from 'lucide-react';

/** Ícone de cada jogo (Lucide, licença ISC). */
const ICONS: Record<string, LucideIcon> = {
  raridade: Gem,
  craquele: SpellCheck,
  'escalacao-perdida': Shirt,
  trajetoria: Route,
  bingo: Ticket,
  conexoes: LayoutGrid,
  'quiz-jogador': CircleHelp,
  'quem-sou-eu': UserSearch,
  'quem-e-na-foto': Camera,
  'clube-misterioso': Shield,
  grade: Hash,
  'mais-ou-menos': ArrowUpDown,
  trivia: BookOpen,
  'que-selecao': Flag,
  mercado: ArrowLeftRight,
  'ordem-certa': ListOrdered,
  'super-draft': ClipboardList,
  'conhecimento-geral': Brain,
  'quem-e-o-craque': Search,
  'campo-minado': Bomb,
  'lista-completa': ListChecks,
  'pressao-alta': Timer,
  temperatura: Thermometer,
  corrente: Link,
  'jogo-da-velha': Grid3x3,
  impostor: VenetianMask,
  'mp-quiz': Zap,
  'mp-duelo': Swords,
  leilao: Gavel,
  'mp-draft': Users,
  salas: DoorOpen,
};

export default function GameSymbol({ slug, size = 24, className }: { slug: string; size?: number; className?: string }) {
  const I = ICONS[slug] ?? Trophy;
  return <I size={size} strokeWidth={2.2} className={className} aria-hidden />;
}
