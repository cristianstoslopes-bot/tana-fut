import { cookies } from 'next/headers';
import { adminConfigured, COOKIE, verifyToken } from '@/lib/server/adminAuth';

export async function GET() {
  const ok = verifyToken((await cookies()).get(COOKIE)?.value);
  return Response.json({ ok, configured: adminConfigured(), supabase: !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY), sportsApi: !!process.env.SPORTS_API_KEY });
}
