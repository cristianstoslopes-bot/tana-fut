import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Manrope } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

const display = Barlow_Condensed({ variable: '--font-display', subsets: ['latin'], weight: ['700', '800'] });
const sans = Manrope({ variable: '--font-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'TANA FUT — jogos e quizzes de futebol', template: '%s · TANA FUT' },
  description: 'Quizzes, grades, bingo, draft e salas multiplayer com mais de 2.000 jogadores reais. Grátis, em português e sem cadastro.',
};

export const viewport: Viewport = { themeColor: '#050b08', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable} antialiased`}>
      <body className="bg-field flex min-h-screen flex-col font-sans">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
