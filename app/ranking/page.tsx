import type { Metadata } from 'next';
import RankingPage from '@/components/RankingPage';

export const metadata: Metadata = { title: 'Ranking' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display mb-4 text-6xl">Ranking</h1>
      <RankingPage />
    </div>
  );
}
