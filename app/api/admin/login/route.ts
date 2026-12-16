import { cookies } from 'next/headers';
import { adminConfigured, checkPassword, COOKIE, makeToken } from '@/lib/server/adminAuth';

const attempts = new Map<string, { n: number; at: number }>();

export async function POST(req: Request) {
  if (!adminConfigured()) return Response.json({ ok: false, error: 'Defina ADMIN_PASSWORD nas variáveis de ambiente para ativar o painel.' }, { status: 503 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const a = attempts.get(ip);
  if (a && a.n >= 5 && Date.now() - a.at < 10 * 60_000) return Response.json({ ok: false, error: 'Muitas tentativas. Tente de novo em 10 minutos.' }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!checkPassword(String(body.password || ''))) {
    attempts.set(ip, { n: (a && Date.now() - a.at < 10 * 60_000 ? a.n : 0) + 1, at: Date.now() });
    return Response.json({ ok: false, error: 'Senha incorreta.' }, { status: 401 });
  }
  attempts.delete(ip);
  const { token, maxAge } = makeToken();
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge });
  return Response.json({ ok: true });
}

export async function DELETE() {
  (await cookies()).delete(COOKIE);
  return Response.json({ ok: true });
}
