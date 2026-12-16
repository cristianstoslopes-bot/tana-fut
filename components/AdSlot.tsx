import Link from 'next/link';

/** Espaço publicitário. Enquanto não há anunciante, mostra o convite "Anuncie aqui" com link para a página de contato. */
export default function AdSlot({ format = 'banner', className = '' }: { format?: 'banner' | 'box' | 'faixa'; className?: string }) {
  const size = format === 'box' ? 'min-h-[250px]' : format === 'faixa' ? 'min-h-[64px]' : 'min-h-[100px]';
  return (
    <aside aria-label="Espaço publicitário" className={`relative ${size} ${className}`}>
      <Link
        href="/anuncie"
        className={`flex h-full ${size} flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-gold/50 bg-gold/5 p-4 text-center transition hover:border-gold hover:bg-gold/10`}
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-dim">Publicidade</span>
        <b className="h-display text-3xl text-gold">Anuncie aqui</b>
        <span className="text-xs text-mute">Sua marca para quem vive futebol. Clique e veja os formatos.</span>
      </Link>
    </aside>
  );
}
