import Link from 'next/link';
import { currentUser } from '@/lib/admin';
import { getStore } from '@/lib/store';
import { duplicateGroups } from '@/lib/services/duplicates';
import { CollectButtons, CollectOne, LinkCheckButton, HideDuplicate, AddSourceForm, UserControls } from '@/components/admin/AdminActions';

export const dynamic = 'force-dynamic';
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export default async function Admin() {
  const me = await currentUser();
  if (!me || me.role !== 'admin') {
    return (
      <section className="wrap page narrow">
        <h1 className="h2">Administration</h1>
        <p className="error">Accès réservé aux administrateurs.</p>
        <p><Link href="/connexion" className="btn">Se connecter</Link></p>
      </section>
    );
  }
  const state = await getStore();
  const all = [...state.listings.values()];
  const active = all.filter((l) => !l.hidden && !l.expiredAt);
  const dups = duplicateGroups(state);
  const linkCounts = active.reduce((acc, l) => { const k = l.linkStatus ?? 'non vérifié'; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  const sources = [...state.sources.values()];
  const statsBySource = Object.fromEntries(sources.map((s) => [s.key ?? s.id, {
    active: active.filter((l) => l.source === (s.key ?? s.id)).length,
    expired: all.filter((l) => l.source === (s.key ?? s.id) && l.expiredAt).length,
    hidden: all.filter((l) => l.source === (s.key ?? s.id) && l.hidden).length,
  }]));

  return (
    <section className="wrap page admin">
      <h1 className="h2">Tableau de bord administrateur</h1>
      <p className="notice">Données de démonstration. Les liens et les collectes sont simulés tant qu’aucune source réelle n’est branchée.</p>

      <div className="kpis">
        <div><span>Annonces actives</span><b>{active.length}</b></div>
        <div><span>Expirées</span><b>{all.filter((l) => l.expiredAt).length}</b></div>
        <div><span>Doublons à valider</span><b>{dups.length}</b></div>
        <div><span>Sources</span><b>{sources.length}</b></div>
        <div><span>Erreurs de collecte</span><b>{state.runs.filter((r) => r.status !== 'ok').length}</b></div>
      </div>

      <section className="block">
        <h2 className="h3">Sources</h2>
        <CollectButtons sources={sources} />
        <table className="table">
          <thead><tr><th>Source</th><th>Type</th><th>Mode</th><th>Annonces actives</th><th>Expirées</th><th>Dernière collecte</th><th>État</th><th></th></tr></thead>
          <tbody>
            {sources.map((s) => {
              const k = s.key ?? s.id;
              return (
                <tr key={s.id}>
                  <td><span className="dot" style={{ background: s.color }} /> {s.name}</td>
                  <td>{s.kind}</td>
                  <td><span className={`pill ${s.mode}`}>{s.mode === 'demo' ? 'démo' : 'lien'}</span></td>
                  <td>{statsBySource[k]?.active ?? 0}</td>
                  <td>{statsBySource[k]?.expired ?? 0}</td>
                  <td>{fmt(s.lastRunAt)}</td>
                  <td><span className={`state ${s.lastStatus}`}>{s.lastStatus}</span></td>
                  <td><CollectOne sourceId={s.id} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h3 className="h4">Ajouter une source</h3>
        <AddSourceForm />
        <p className="muted small">Une source ajoutée ici est enregistrée en mode « lien » : elle n’est collectée qu’après le branchement d’un adaptateur autorisé dans lib/services/collector.js.</p>
      </section>

      <section className="block">
        <h2 className="h3">Vérification des liens</h2>
        <LinkCheckButton count={active.length} />
        <ul className="statuslist">
          {Object.entries(linkCounts).map(([k, n]) => <li key={k}><b>{n}</b> {k}</li>)}
        </ul>
      </section>

      <section className="block">
        <h2 className="h3">Doublons détectés ({dups.length})</h2>
        {dups.length === 0 && <p className="muted">Aucun doublon à valider.</p>}
        <ul className="dups">
          {dups.slice(0, 40).map((g) => (
            <li key={g.id}>
              <div><b>{g.title}</b> · {g.city} · {g.price.toLocaleString('fr-FR')} €</div>
              <div className="small">Gardé : {g.sourceName}. Également publié sur : {g.alsoOn.map((o) => o.sourceName).join(', ')}.</div>
              {g.alsoOn.map((o) => <HideDuplicate key={o.id} duplicateId={o.id} primaryId={g.id} />)}
            </li>
          ))}
        </ul>
      </section>

      <section className="block">
        <h2 className="h3">Dernières collectes</h2>
        <table className="table">
          <thead><tr><th>Date</th><th>Source</th><th>Statut</th><th>Lues</th><th>Nouvelles</th><th>Mises à jour</th><th>Expirées</th><th>Rejetées</th><th>Erreurs</th></tr></thead>
          <tbody>
            {state.runs.slice(0, 20).map((r) => (
              <tr key={r.id}>
                <td>{fmt(r.startedAt)}</td><td>{r.sourceName}</td>
                <td><span className={`state ${r.status === 'ok' ? 'ok' : 'erreur'}`}>{r.status}</span></td>
                <td>{r.fetched}</td><td>{r.created}</td><td>{r.updated}</td><td>{r.expired}</td><td>{r.rejected}</td>
                <td className="small">{r.errors.slice(0, 2).join(' · ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="block">
        <h2 className="h3">Utilisateurs</h2>
        <table className="table">
          <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {state.users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role === 'admin' ? 'Administrateur' : 'Utilisateur'}</td>
                <td><span className={`state ${u.status}`}>{u.status}</span></td>
                <td><UserControls user={u} me={me.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
