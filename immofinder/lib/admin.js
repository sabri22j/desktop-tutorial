// Contrôle d'accès administrateur pour les routes et pages d'administration.
import { cookies } from 'next/headers';
import { SESSION_COOKIE, userFromCookie } from './auth.js';

export async function currentUser() {
  const value = cookies().get(SESSION_COOKIE)?.value;
  return userFromCookie(value);
}

export async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== 'admin') {
    const err = new Error('Accès réservé aux administrateurs');
    err.status = 403;
    throw err;
  }
  return user;
}

export function errorResponse(err) {
  return Response.json({ error: err.message }, { status: err.status ?? 500 });
}
