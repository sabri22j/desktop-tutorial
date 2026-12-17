// Gabarits HTML des cartes, de la fiche détaillée et des panneaux. Toutes les données sont échappées.
import { KIND_LABEL, LEVEL_LABEL, TYPE_LABEL } from '../core/labels.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
export const num = (n, digits = 0) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: digits });
export const shortPrice = (p) => (p >= 10000 ? `${Math.round(p / 1000)} k€` : `${Math.round(p)} €`);
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function marketLabel(ratio) {
  if (ratio == null) return '';
  const pct = Math.abs(Math.round((ratio - 1) * 100));
  const cls = ratio <= 1 ? 'good' : 'bad';
  return `<b class="${cls}">${pct} % ${ratio <= 1 ? 'sous' : 'au-dessus'} du marché</b>`;
}

export function renderCard(l, { favorite }) {
  const a = l.analysis;
  const proximity = [];
  if (a.school) proximity.push(`<span>${esc(LEVEL_LABEL[a.school.poi.level])} · ${Math.round(a.school.minutes)} min à pied</span>`);
  if (a.transit) proximity.push(`<span>${esc(KIND_LABEL[a.transit.poi.kind])} · ${Math.round(a.transit.minutes)} min à pied</span>`);
  const pm2 = l.price / l.surface;

  return `
  <article class="card" data-id="${esc(l.id)}">
    <div class="card-thumb" style="--src:${esc(l.sourceColor)}">
      <span class="badge" style="background:${esc(l.sourceColor)}">${esc(l.sourceName)}</span>
      <span class="type-chip">${esc(TYPE_LABEL[l.type])}</span>
      ${a.pepite ? '<span class="tag tag-gold">Pépite</span>' : ''}
      ${l.alsoOn.length ? `<span class="tag">Aussi sur ${plural(l.alsoOn.length, 'autre site')}</span>` : ''}
    </div>
    <div class="card-body">
      <div class="card-head">
        <span class="price">${eur(l.price)}${l.transaction === 'location' ? ' <small>/ mois</small>' : ''}</span>
        <span class="score" style="--p:${a.score}" title="Score de compatibilité">${a.score}&nbsp;%</span>
      </div>
      <p class="pm2">${eur(pm2)}/m² ${a.market ? `· marché ${eur(a.market)}/m²` : ''} ${marketLabel(a.ratio)}</p>
      <h3>${esc(l.title)}</h3>
      <p class="meta">${l.rooms ? `${esc(l.rooms)} pièce${l.rooms > 1 ? 's' : ''} · ` : ''}${num(l.surface)} m² · ${num(l.distanceKm, 1)} km${l.dpe ? ` · DPE ${esc(l.dpe)}` : ''}</p>
      ${proximity.length ? `<p class="near">${proximity.join('')}</p>` : ''}
      <div class="card-actions">
        <button class="btn ghost" data-action="detail" data-id="${esc(l.id)}">Détails</button>
        <button class="btn icon fav ${favorite ? 'on' : ''}" data-action="fav" data-id="${esc(l.id)}" aria-pressed="${favorite}" aria-label="${favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}">★</button>
        <a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Voir sur ${esc(l.sourceName)} ↗</a>
      </div>
    </div>
  </article>`;
}

export function renderSources(sources, dataset, enabled) {
  return Object.entries(sources)
    .map(([key, src]) => {
      const on = enabled.includes(key);
      const st = dataset?.sourceStatus.find((s) => s.key === key);
      let label = 'désactivée';
      if (on) label = !st ? '…' : st.ok ? plural(st.count, 'annonce') : 'erreur';
      const err = st && !st.ok ? ' err' : '';
      return `<button class="chip${on ? ' on' : ''}${err}" data-source="${esc(key)}" aria-pressed="${on}" style="--c:${esc(src.color)}" title="${esc(src.kind === 'agence' ? 'Agence immobilière' : 'Portail d’annonces')}">
        <span class="dot"></span><b>${esc(src.name)}</b><small>${esc(label)}</small>
      </button>`;
    })
    .join('');
}

export function renderZonesPanel(zones) {
  if (!zones.length) return '<p class="muted">Aucune zone ne dépasse le seuil de 55 % avec ces critères. Élargissez le rayon ou assouplissez les filtres.</p>';
  const top = zones.slice(0, 3);
  return `
    <h2>Zones recommandées</h2>
    <ul class="zone-list">
      ${top.map((z, i) => `<li><button data-zone="${i}"><span class="zscore" style="--p:${z.score}">${z.score}&nbsp;%</span>
        <span>Autour de <b>${esc(z.label)}</b><small>${eur(z.market)}/m² estimé · ${zones.length} cellules ≥ 55 %</small></span></button></li>`).join('')}
    </ul>`;
}

export function renderDetail(l, { favorite, criteria }) {
  const a = l.analysis;
  const pm2 = l.price / l.surface;
  const maxBar = Math.max(pm2, a.market ?? pm2) * 1.15;
  const bar = (v, cls) => `<i class="${cls}" style="width:${Math.min(100, (v / maxBar) * 100).toFixed(1)}%"></i>`;
  const w = criteria.weights;
  const row = (label, p, weight) =>
    p == null
      ? ''
      : `<li><span>${label}</span><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div><b>${Math.round(p * 100)}&nbsp;%</b><small>poids ${weight}</small></li>`;

  const near = (hit, label) =>
    hit
      ? `<tr><th>${label}</th><td>${esc(hit.poi.name)}</td><td>${Math.round(hit.distance)} m</td><td>${Math.round(hit.minutes)} min à pied</td></tr>`
      : `<tr><th>${label}</th><td colspan="3" class="muted">Non demandé dans les critères</td></tr>`;

  const others = l.alsoOn.length
    ? `<section><h3>Même bien publié aussi sur</h3><ul class="also">${l.alsoOn
        .map((o) => `<li><span class="dot" style="background:${esc(o.sourceColor)}"></span>${esc(o.sourceName)} · <a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">voir l’annonce ↗</a></li>`)
        .join('')}</ul></section>`
    : '';

  const feats = Object.entries(l.features)
    .map(([k, v]) => `<span class="feat ${v ? 'yes' : 'no'}">${v ? '✓' : '✕'} ${esc({ balcon: 'Balcon', jardin: 'Jardin', parking: 'Parking', ascenseur: 'Ascenseur' }[k])}</span>`)
    .join('');

  return `
  <div class="detail">
    <header class="detail-head">
      <span class="badge" style="background:${esc(l.sourceColor)}">${esc(l.sourceName)}</span>
      <span class="muted">${esc(l.sourceKind === 'agence' ? 'Agence' : 'Portail')} · réf. ${esc(l.sourceId)}</span>
      <h2>${esc(l.title)}</h2>
      <p class="muted">${esc(l.zip)} ${esc(l.city)} · à ${num(l.distanceKm, 1)} km du centre recherché</p>
    </header>

    <div class="detail-grid">
      <div class="kpi"><span>Prix</span><b>${eur(l.price)}</b>${l.transaction === 'location' ? '<small>par mois</small>' : ''}</div>
      <div class="kpi"><span>Surface</span><b>${num(l.surface)} m²</b>${l.rooms ? `<small>${esc(l.rooms)} pièce(s)</small>` : ''}</div>
      <div class="kpi"><span>Prix/m²</span><b>${eur(pm2)}</b>${a.ratio != null ? marketLabel(a.ratio) : ''}</div>
      <div class="kpi score-kpi" style="--p:${a.score}"><span>Compatibilité</span><b>${a.score}&nbsp;%</b>${a.pepite ? '<small class="gold">Pépite du secteur</small>' : ''}</div>
    </div>

    <section>
      <h3>Prix/m² comparé au quartier</h3>
      <div class="pm2-compare">
        <div><span>Cette annonce</span><div class="bar-track">${bar(pm2, 'me')}</div><b>${eur(pm2)}</b></div>
        <div><span>Marché local</span><div class="bar-track">${a.market ? bar(a.market, 'market') : ''}</div><b>${a.market ? eur(a.market) : 'n.d.'}</b></div>
      </div>
      <p class="muted small">Référence : ${criteria.transaction === 'achat' ? 'valeurs foncières (DVF) autour du bien' : 'loyers observés dans la zone'}.</p>
    </section>

    <section>
      <h3>Distances réelles</h3>
      <table class="dist">
        ${near(a.school, 'École la plus proche')}
        ${near(a.transit, 'Transport le plus proche')}
      </table>
    </section>

    <section>
      <h3>Détail du score</h3>
      <ul class="parts">
        ${row('Budget', a.parts.budget, w.budget)}
        ${row('Prix/m² vs marché', a.parts.price, w.price)}
        ${row('Proximité écoles', a.parts.school, w.school)}
        ${row('Proximité transports', a.parts.transit, w.transit)}
      </ul>
    </section>

    <div class="pros-cons">
      <section><h3>Avantages</h3>${a.pros.length ? `<ul class="pros">${a.pros.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '<p class="muted">Aucun avantage particulier relevé.</p>'}</section>
      <section><h3>Points de vigilance</h3>${a.cons.length ? `<ul class="cons">${a.cons.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '<p class="muted">Rien à signaler.</p>'}</section>
    </div>

    <section><h3>Équipements</h3><div class="feats">${feats}</div>${l.dpe ? `<p class="muted small">Classe énergétique DPE : ${esc(l.dpe)}</p>` : ''}</section>
    ${others}

    <footer class="detail-actions">
      <button class="btn icon fav ${favorite ? 'on' : ''}" data-action="fav" data-id="${esc(l.id)}" aria-pressed="${favorite}">★ ${favorite ? 'Favori' : 'Ajouter aux favoris'}</button>
      <a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Voir l’annonce originale sur ${esc(l.sourceName)} ↗</a>
    </footer>
    <p class="muted small">Données de démonstration : cette annonce est fictive.</p>
  </div>`;
}

export function renderAlerts(searches, fresh) {
  if (!searches.length) {
    return '<p class="muted">Aucune alerte. Réglez vos filtres puis cliquez sur « Enregistrer l’alerte ».</p>';
  }
  return `<ul class="alert-list">${searches
    .map((s) => {
      const checked = s.lastCheckedAt
        ? `vérifiée à ${new Date(s.lastCheckedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
        : 'jamais vérifiée';
      const list = fresh[s.id] ?? [];
      return `
      <li class="alert" data-id="${esc(s.id)}">
        <div class="alert-head">
          <div><strong>${esc(s.name)}</strong><small class="muted">${esc(checked)} · ${plural(s.seenIds.length, 'annonce')} déjà connue(s)</small></div>
          <div class="alert-actions">
            <button class="btn ghost" data-alert-action="check">Vérifier</button>
            <button class="btn ghost danger" data-alert-action="remove">Supprimer</button>
          </div>
        </div>
        ${list.length
          ? `<p class="fresh-title">${plural(list.length, 'nouvelle annonce compatible')}</p><ul class="fresh">${list
              .map((l) => `<li><button class="link" data-action="detail" data-id="${esc(l.id)}">${esc(l.title)} · ${eur(l.price)} · ${l.analysis.score} %</button></li>`)
              .join('')}</ul>`
          : ''}
      </li>`;
    })
    .join('')}</ul>`;
}

export function renderSearchLinks(links) {
  return `<div class="deeplinks"><span class="muted small">Chercher directement sur les sites (nouvel onglet, sans récupération de données) :</span>
    ${links.map((l) => `<a class="btn ghost small" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)} ↗</a>`).join('')}</div>`;
}
