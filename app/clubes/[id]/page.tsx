import ClubProfile from '@/components/ClubProfile';

export default async function Page({ params }: PageProps<'/clubes/[id]'>) {
  const { id } = await params;
  return <ClubProfile id={id} />;
}
