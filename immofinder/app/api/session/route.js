import { SESSION_COOKIE } from '@/lib/auth';
import { getStore } from '@/lib/store';

export async function POST(request) {
  const { userId } = await request.json();
  const state = await getStore();
  const user = state.users.find((u) => u.id === userId && u.status === 'actif');
  if (!user) return Response.json({ error: 'Compte inconnu ou désactivé' }, { status: 400 });
  const res = Response.json({ user: { id: user.id, name: user.name, role: user.role } });
  res.headers.set('Set-Cookie', `${SESSION_COOKIE}=${user.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
  return res;
}

export async function DELETE() {
  const res = Response.json({ ok: true });
  res.headers.set('Set-Cookie', `${SESSION_COOKIE}=; Path=/; Max-Age=0`);
  return res;
}
