'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';

export default function UserMenu({ user }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!user) return <Link href="/connexion" className="btn small">Se connecter</Link>;
  async function logout() {
    setBusy(true);
    await fetch('/api/session', { method: 'DELETE' });
    router.refresh();
    router.push('/');
    setBusy(false);
  }
  return (
    <span className="usermenu">
      <span className="muted">{user.name}{user.role === 'admin' ? ' · admin' : ''}</span>
      <button className="btn small ghost" onClick={logout} disabled={busy}>Déconnexion</button>
    </span>
  );
}
