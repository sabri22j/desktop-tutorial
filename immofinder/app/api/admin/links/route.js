import { getStore } from '@/lib/store';
import { checkLink } from '@/lib/services/links';
import { requireAdmin, errorResponse } from '@/lib/admin';

// POST { listingId } ou { all: true } — vérifie les liens des annonces actives.
export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const state = await getStore();
    const ids = body.all
      ? [...state.listings.values()].filter((l) => !l.hidden && !l.expiredAt).map((l) => l.id)
      : [body.listingId];
    let checked = 0;
    for (const id of ids) {
      await checkLink(state, id, { now: Date.now(), live: Boolean(body.live) });
      checked++;
    }
    return Response.json({ checked });
  } catch (err) {
    return errorResponse(err);
  }
}
