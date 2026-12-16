import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import GameRunner from '@/components/GameRunner';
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
  if (g.category === 'Multiplayer') redirect(`/multiplayer?modo=${g.slug}`);
  return <GameRunner key={slug} slug={slug} daily={sp.diario === '1'} />;
}
