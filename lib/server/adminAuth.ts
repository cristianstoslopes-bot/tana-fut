import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'tanafut_admin';
const MAX_AGE = 60 * 60 * 8; // 8 horas

const secret = () => process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || '';
export const adminConfigured = () => !!process.env.ADMIN_PASSWORD;

function sign(exp: number) {
  return createHmac('sha256', secret()).update(`admin.${exp}`).digest('hex');
}
export function makeToken() {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  return { token: `${exp}.${sign(exp)}`, maxAge: MAX_AGE };
}
export function verifyToken(token?: string) {
  if (!token || !adminConfigured()) return false;
  const [e, sig] = token.split('.');
  const exp = Number(e);
  if (!exp || exp < Date.now() / 1000 || !sig) return false;
  const a = Buffer.from(sig, 'hex'), b = Buffer.from(sign(exp), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
export function checkPassword(pw: string) {
  const real = process.env.ADMIN_PASSWORD || '';
  if (!real) return false;
  const a = createHmac('sha256', 'pw').update(pw).digest(), b = createHmac('sha256', 'pw').update(real).digest();
  return timingSafeEqual(a, b);
}
