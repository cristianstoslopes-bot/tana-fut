import PlayerProfile from '@/components/PlayerProfile';

export default async function Page({ params }: PageProps<'/jogadores/[id]'>) {
  const { id } = await params;
  return <PlayerProfile id={id} />;
}
