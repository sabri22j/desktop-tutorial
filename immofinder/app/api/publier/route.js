import { getStore } from '@/lib/store';
import { createPublication } from '@/lib/services/publish';
import { currentUser, errorResponse } from '@/lib/admin';

// POST : publie une annonce gratuite (utilisateur connecté requis).
export async function POST(request) {
  try {
    const user = await currentUser();
    if (!user) throw Object.assign(new Error('Connectez-vous pour publier une annonce.'), { status: 401 });
    const body = await request.json();
    const listing = createPublication(await getStore(), body, user);
    return Response.json({ id: listing.id });
  } catch (err) {
    return errorResponse(err.status ? err : Object.assign(err, { status: 400 }));
  }
}
