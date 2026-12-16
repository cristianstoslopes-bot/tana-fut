import type { Metadata } from 'next';
import { Suspense } from 'react';
import Room from '@/components/mp/Room';

export const metadata: Metadata = { title: 'Sala multiplayer' };

export default async function Page({ params }: PageProps<'/multiplayer/sala/[code]'>) {
  const { code } = await params;
  return (
    <Suspense>
      <Room code={code.toUpperCase()} />
    </Suspense>
  );
}
