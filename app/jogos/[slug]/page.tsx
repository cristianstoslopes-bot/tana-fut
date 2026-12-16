import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import GameRunner from '@/components/GameRunner';
import AdSlot from '@/components/AdSlot';
import MoreGames from '@/components/MoreGames';
import { GAMES, gameBySlug } from '@/lib/games';

export function generateStaticParams() {
  return GAMES.filter((g) => g.category !== 'Multiplayer').map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<'/jogos/[slug]'>): Promise<Metadata> {
  const g = gameBySlug((await params).slug);
  return g ? { title: g.name, description: g.short } : {};
}

export default async function Page({ params, searchParams }: PageProps<'/jogos/[slug]'>) {
  const { slug } = await params;
  const sp = await searchParams;
  const g = gameBySlug(slug);
  if (!g) notFound();
  if (g.slug === 'leilao') redirect('/leilao');
  if (g.category === 'Multiplayer') redirect(`/multiplayer?modo=${g.slug}`);
  const seed = typeof sp.desafio === 'string' && sp.desafio.length <= 80 ? sp.desafio : undefined;
  const pts = typeof sp.pts === 'string' && /^\d{1,5}$/.test(sp.pts) ? Number(sp.pts) : undefined;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div className="min-w-0">
        <GameRunner key={slug + (seed || '')} slug={slug} daily={sp.diario === '1'} challenge={seed ? { seed, pts } : undefined} />
      </div>
      <aside className="space-y-5 pt-6 lg:sticky lg:top-20 lg:self-start">
        <AdSlot format="box" />
        <MoreGames current={slug} />
      </aside>
    </div>
  );
}
