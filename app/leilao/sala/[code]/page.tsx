import type { Metadata } from 'next';
import { Suspense } from 'react';
import LeilaoRoom from '@/components/leilao/LeilaoRoom';

export const metadata: Metadata = { title: 'Sala do Leilão TANA' };

export default async function Page({ params }: PageProps<'/leilao/sala/[code]'>) {
  const { code } = await params;
  return (
    <Suspense>
      <LeilaoRoom code={code.toUpperCase()} />
    </Suspense>
  );
}
