import { getStore } from '@/lib/store';
import { hideDuplicate } from '@/lib/services/duplicates';
import { requireAdmin, errorResponse } from '@/lib/admin';

// POST { duplicateId, primaryId } — masque un doublon confirmé.
export async function POST(request) {
  try {
    await requireAdmin();
    const { duplicateId, primaryId } = await request.json();
    hideDuplicate(await getStore(), duplicateId, primaryId);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
