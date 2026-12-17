'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CITIES } from '@/lib/data/cities';

const BUDGETS = [0, 100000, 150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000];
const SURFACES = [0, 20, 30, 40, 50, 60, 80, 100, 120];

export default function SearchForm({ defaults = {} }) {
  const router = useRouter();
  const [v, setV] = useState({
    ville: defaults.ville ?? 'Lyon', transaction: defaults.transaction ?? 'achat',
    budgetMin: defaults.budgetMin ?? '0', budgetMax: defaults.budgetMax ?? '400000',
    type: defaults.type ?? 'tous', surface: defaults.surface ?? '0', chambres: defaults.chambres ?? '0',
  });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (val !== '' && val !== '0' && val !== 'tous') p.set(k, val);
    if (v.budgetMin === '0') p.delete('budgetMin');
    router.push(`/recherche?${p.toString()}`);
  }

  return (
    <form className="search" onSubmit={submit} role="search">
      <div className="seg" role="radiogroup" aria-label="Transaction">
        {[['achat', 'Acheter'], ['location', 'Louer']].map(([val, label]) => (
          <label key={val} className={v.transaction === val ? 'on' : ''}>
            <input type="radio" name="transaction" value={val} checked={v.transaction === val} onChange={set('transaction')} />
            {label}
          </label>
        ))}
      </div>
      <div className="grid">
        <label className="field wide">
          <span>Ville, code postal ou quartier</span>
          <input name="ville" list="villes" value={v.ville} onChange={set('ville')} placeholder="Lyon, 69006, Croix-Rousse…" required />
          <datalist id="villes">
            {CITIES.map((c) => <option key={c.name} value={c.name} />)}
            {CITIES.flatMap((c) => c.districts.map((d) => <option key={d} value={d} />))}
          </datalist>
        </label>
        <label className="field">
          <span>Budget minimum</span>
          <select value={v.budgetMin} onChange={set('budgetMin')}>
            {BUDGETS.map((b) => <option key={b} value={b}>{b ? `${b.toLocaleString('fr-FR')} €` : 'Aucun minimum'}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Budget maximum</span>
          <select value={v.budgetMax} onChange={set('budgetMax')}>
            {BUDGETS.filter((b) => b > 0).map((b) => <option key={b} value={b}>{`${b.toLocaleString('fr-FR')} €`}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Type de logement</span>
          <select value={v.type} onChange={set('type')}>
            <option value="tous">Tous</option>
            <option value="appartement">Appartement</option>
            <option value="maison">Maison</option>
            <option value="studio">Studio</option>
          </select>
        </label>
        <label className="field">
          <span>Surface minimale</span>
          <select value={v.surface} onChange={set('surface')}>
            {SURFACES.map((s) => <option key={s} value={s}>{s ? `${s} m² et plus` : 'Indifférent'}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Nombre de chambres</span>
          <select value={v.chambres} onChange={set('chambres')}>
            {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n ? `${n} et plus` : 'Indifférent'}</option>)}
          </select>
        </label>
      </div>
      <button type="submit" className="btn primary big">Rechercher les meilleures opportunités</button>
    </form>
  );
}
