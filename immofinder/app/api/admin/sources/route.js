import { getStore } from '@/lib/store';
import { requireAdmin, errorResponse } from '@/lib/admin';

// POST { name, kind, url, mode } — enregistre une source. Sans adaptateur de code, elle est en mode « lien ».
export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const name = String(body.name ?? '').trim();
    const url = String(body.url ?? '').trim();
    if (!name) throw Object.assign(new Error('Nom requis'), { status: 400 });
    if (!/^https:\/\//.test(url)) throw Object.assign(new Error('L’URL doit commencer par https://'), { status: 400 });
    const state = await getStore();
    const id = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
    const kind = body.kind === 'agence' ? 'agence' : body.kind === 'partenaire' ? 'partenaire' : 'portail';
    state.sources.set(id, { id, key: id, name, kind, color: '#1e3a5f', url, mode: 'lien', lastRunAt: null, lastStatus: 'jamais collectée' });
    return Response.json({ id });
  } catch (err) {
    return errorResponse(err);
  }
}
