import type { Metadata } from 'next';
import AdminPanel from '@/components/AdminPanel';

export const metadata: Metadata = { title: 'Painel admin', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display mb-4 text-6xl">Painel admin</h1>
      <AdminPanel />
    </div>
  );
}
