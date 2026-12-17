import { getStore } from '@/lib/store';
import { requireAdmin, errorResponse } from '@/lib/admin';

// PATCH { userId, role?, status? }
export async function PATCH(request) {
  try {
    const me = await requireAdmin();
    const body = await request.json();
    const state = await getStore();
    const u = state.users.find((x) => x.id === body.userId);
    if (!u) throw Object.assign(new Error('Utilisateur introuvable'), { status: 404 });
    if (u.id === me.id && (body.status === 'desactive' || body.role === 'user')) {
      throw Object.assign(new Error('Vous ne pouvez pas retirer vos propres droits'), { status: 400 });
    }
    if (body.role) u.role = body.role === 'admin' ? 'admin' : 'user';
    if (body.status) u.status = body.status === 'desactive' ? 'desactive' : 'actif';
    return Response.json({ user: u });
  } catch (err) {
    return errorResponse(err);
  }
}
