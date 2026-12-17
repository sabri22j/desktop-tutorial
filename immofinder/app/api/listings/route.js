import { getStore } from '@/lib/store';
import { buildCriteria, runSearch } from '@/lib/services/search';
import { sortListings } from '@/lib/services/sort';
import { errorResponse } from '@/lib/admin';
import { publicListing } from '@/lib/api-shape';

// GET /api/listings?ville=Lyon&budgetMax=400000&surface=40&chambres=2&type=appartement&sort=opportunite
export async function GET(request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const state = await getStore();
    const criteria = buildCriteria(params);
    const { listings, stats } = runSearch(state, criteria);
    const sorted = sortListings(listings, params.sort);
    return Response.json({ stats, listings: sorted.map(publicListing) });
  } catch (err) {
    return errorResponse(err.status ? err : Object.assign(err, { status: 400 }));
  }
}
