import { getStore } from '@/lib/store';
import { collectSource } from '@/lib/services/collector';
import { requireAdmin, errorResponse } from '@/lib/admin';

// POST { sourceId } ou { all: true }
export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const state = await getStore();
    const ids = body.all ? [...state.sources.keys()] : [body.sourceId];
    const runs = [];
    for (const id of ids) runs.push(await collectSource(state, id, { now: Date.now() }));
    return Response.json({ runs });
  } catch (err) {
    return errorResponse(err);
  }
}
