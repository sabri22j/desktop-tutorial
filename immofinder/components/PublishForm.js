'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CITIES } from '@/lib/data/cities';

export default function PublishForm() {
  const router = useRouter();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    const f = new FormData(e.currentTarget);
    const body = {
      title: f.get('title'), transaction: f.get('transaction'), type: f.get('type'),
      price: f.get('price'), surface: f.get('surface'), rooms: f.get('rooms'),
      city: f.get('city'), description: f.get('description'), dpe: f.get('dpe'),
      features: Object.fromEntries(['balcon', 'jardin', 'parking', 'ascenseur'].map((k) => [k, f.get(k) === 'on'])),
    };
    const res = await fetch('/api/publier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? 'Publication impossible.');
    router.push(`/annonce/${encodeURIComponent(data.id)}`);
  }

  return (
    <form className="publish" onSubmit={submit}>
      <label className="field">Titre<input name="title" required minLength={5} maxLength={120} placeholder="T3 lumineux avec balcon" /></label>
      <div className="row2">
        <label className="field">Transaction
          <select name="transaction"><option value="achat">Vente</option><option value="location">Location</option></select>
        </label>
        <label className="field">Type
          <select name="type"><option value="appartement">Appartement</option><option value="maison">Maison</option><option value="studio">Studio</option></select>
        </label>
      </div>
      <div className="row2">
        <label className="field">Prix (€)<input name="price" type="number" min="1" required /></label>
        <label className="field">Surface (m²)<input name="surface" type="number" min="5" max="1000" required /></label>
      </div>
      <div className="row2">
        <label className="field">Pièces<input name="rooms" type="number" min="0" max="20" /></label>
        <label className="field">Ville
          <select name="city" required>{CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}</select>
        </label>
      </div>
      <label className="field">Classe énergétique (DPE)
        <select name="dpe" defaultValue=""><option value="">Non renseigné</option>{['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((d) => <option key={d} value={d}>{d}</option>)}</select>
      </label>
      <fieldset className="checks">
        <legend>Équipements</legend>
        {['balcon', 'jardin', 'parking', 'ascenseur'].map((k) => (
          <label key={k} className="check"><input type="checkbox" name={k} /> {k[0].toUpperCase() + k.slice(1)}</label>
        ))}
      </fieldset>
      <label className="field">Description<textarea name="description" rows={5} maxLength={2000} placeholder="Décrivez le bien." /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn primary big" disabled={busy}>{busy ? 'Publication…' : 'Publier gratuitement'}</button>
    </form>
  );
}
