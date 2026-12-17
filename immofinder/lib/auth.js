// Authentification de démonstration : un compte choisi sur la page de connexion, mémorisé dans un cookie.
// En production : Supabase Auth (e-mail / mot de passe, OAuth) et rôles dans la table profiles (voir sql/schema.sql).
import { getStore } from './store/index.js';

export const SESSION_COOKIE = 'if_user';

export async function userFromCookie(value) {
  if (!value) return null;
  const state = await getStore();
  return state.users.find((u) => u.id === value && u.status === 'actif') ?? null;
}
