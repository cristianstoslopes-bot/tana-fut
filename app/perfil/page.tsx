import type { Metadata } from 'next';
import ProfilePage from '@/components/ProfilePage';

export const metadata: Metadata = { title: 'Meu perfil' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display mb-4 text-6xl">Meu perfil</h1>
      <ProfilePage />
    </div>
  );
}
