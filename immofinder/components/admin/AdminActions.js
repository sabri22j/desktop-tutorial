'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

async function call(url, method, body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
  return data;
}

export function useAction() {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn, done) {
    setBusy(true); setMsg('');
    try {
      const r = await fn();
      setMsg(done(r));
      router.refresh();
    } catch (e) {
      setMsg(`Échec : ${e.message}`);
    } finally {
      setBusy(false);
    }
  }
  return { run, msg, busy };
}

export function CollectButtons({ sources }) {
  const { run, msg, busy } = useAction();
  return (
    <div className="adminbar">
      <button className="btn primary" disabled={busy} onClick={() => run(() => call('/api/admin/collect', 'POST', { all: true }), (r) => {
        const err = r.runs.filter((x) => x.status !== 'ok').length;
        return `Collecte terminée pour ${r.runs.length} source(s)${err ? ` · ${err} en erreur` : ''}.`;
      })}>Collecter toutes les sources</button>
      <span className="muted small">{msg}</span>
      <span className="hidden">{sources.length}</span>
    </div>
  );
}

export function CollectOne({ sourceId }) {
  const { run, msg, busy } = useAction();
  return (
    <span className="inline">
      <button className="btn small ghost" disabled={busy} onClick={() => run(() => call('/api/admin/collect', 'POST', { sourceId }), (r) => {
        const x = r.runs[0];
        return x.status === 'ok' ? `${x.fetched} lu(s), ${x.created} nouvelle(s), ${x.expired} expirée(s)` : `Erreur : ${x.errors[0]}`;
      })}>Collecter</button>
      {msg && <span className="small muted"> {msg}</span>}
    </span>
  );
}

export function LinkCheckButton({ count }) {
  const { run, msg, busy } = useAction();
  return (
    <div className="adminbar">
      <button className="btn ghost" disabled={busy} onClick={() => run(() => call('/api/admin/links', 'POST', { all: true }), (r) => `${r.checked} lien(s) vérifié(s) (simulation en démonstration).`)}>
        Vérifier les {count} liens
      </button>
      <span className="muted small">{msg}</span>
    </div>
  );
}

export function HideDuplicate({ duplicateId, primaryId }) {
  const { run, msg, busy } = useAction();
  return (
    <span className="inline">
      <button className="btn small ghost danger" disabled={busy} onClick={() => run(() => call('/api/admin/duplicates', 'POST', { duplicateId, primaryId }), () => 'Doublon masqué.')}>Masquer ce doublon</button>
      {msg && <span className="small muted"> {msg}</span>}
    </span>
  );
}

export function AddSourceForm() {
  const { run, msg, busy } = useAction();
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => call('/api/admin/sources', 'POST', { name: f.get('name'), kind: f.get('kind'), url: f.get('url') }), () => {
      e.currentTarget.reset();
      return 'Source enregistrée en mode lien. Elle sera collectée dès qu’un adaptateur autorisé sera branché.';
    });
  }
  return (
    <form className="addsource" onSubmit={submit}>
      <input name="name" placeholder="Nom de la source" required />
      <select name="kind" defaultValue="agence"><option value="agence">Agence</option><option value="portail">Portail</option><option value="partenaire">Flux partenaire</option></select>
      <input name="url" type="url" placeholder="https://…" required />
      <button className="btn primary" disabled={busy}>Ajouter la source</button>
      {msg && <p className="small muted">{msg}</p>}
    </form>
  );
}

export function UserControls({ user, me }) {
  const { run, msg, busy } = useAction();
  const patch = (body) => run(() => call('/api/admin/users', 'PATCH', { userId: user.id, ...body }), () => 'Compte mis à jour.');
  return (
    <span className="inline">
      <button className="btn small ghost" disabled={busy || user.id === me} onClick={() => patch({ role: user.role === 'admin' ? 'user' : 'admin' })}>
        {user.role === 'admin' ? 'Retirer admin' : 'Rendre admin'}
      </button>
      <button className="btn small ghost danger" disabled={busy || user.id === me} onClick={() => patch({ status: user.status === 'actif' ? 'desactive' : 'actif' })}>
        {user.status === 'actif' ? 'Désactiver' : 'Réactiver'}
      </button>
      {msg && <span className="small muted"> {msg}</span>}
    </span>
  );
}
