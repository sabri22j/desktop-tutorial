import { getStore } from '@/lib/store';
import { collectSource } from '@/lib/services/collector';

// Tâche planifiée (ex. toutes les 6 h) : collecte de toutes les sources + vérification des liens.
// Protégée par CRON_SECRET (en-tête Authorization: Bearer <CRON_SECRET>).
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Non autorisé' }, { status: 401 });
  }
  const state = await getStore();
  const runs = [];
  for (const id of state.sources.keys()) runs.push(await collectSource(state, id, { now: Date.now() }));
  return Response.json({ runs: runs.map((r) => ({ source: r.sourceName, status: r.status, created: r.created, updated: r.updated, expired: r.expired, errors: r.errors })) });
}
