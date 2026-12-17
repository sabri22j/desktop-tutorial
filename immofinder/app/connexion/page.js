'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Comptes de démonstration (aucun mot de passe). En production : Supabase Auth.
const ACCOUNTS = [
  { id: 'u-claire', label: 'Claire Martin', role: 'Utilisateur' },
  { id: 'u-marc', label: 'Marc Dubois', role: 'Utilisateur' },
  { id: 'u-admin', label: 'Administrateur démo', role: 'Administrateur' },
];

export default function Connexion() {
  const router = useRouter();
  const [err, setErr] = useState('');
  async function login(userId) {
    const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }) });
    if (!res.ok) return setErr('Connexion impossible.');
    router.refresh();
    router.push('/');
  }
  return (
    <section className="wrap page narrow">
      <h1 className="h2">Connexion</h1>
      <p className="notice">Démonstration : choisissez un compte. Aucun mot de passe n’est demandé dans cette version.</p>
      <ul className="accounts">
        {ACCOUNTS.map((a) => (
          <li key={a.id}>
            <button className="btn ghost big" onClick={() => login(a.id)}>{a.label} <span className="muted small">— {a.role}</span></button>
          </li>
        ))}
      </ul>
      {err && <p className="error">{err}</p>}
    </section>
  );
}
