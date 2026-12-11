// Ported from app/api/areas/[slug]/schools/route.ts — logic unchanged.
// GREAT_SCHOOLS is a server-side secret; keep the older name as a fallback.
import { communities } from '../../../_lib/communities.js';
import { fetchCitySchools, fetchSchools } from '../../../_lib/schools.js';

const headers = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' };
let active = 0;

export async function onRequestGet({ params, env, request }) {
  const { slug } = params;
  const city = communities.find(c => c.slug === slug);
  if (!city) return Response.json({ status: 'unavailable' }, { status: 404, headers });
  if (!(env.GREAT_SCHOOLS || env.GREATSCHOOLS_API_KEY) || active >= 3) return Response.json({ status: 'unavailable' }, { status: 503, headers });
  active++;
  try {
    const key = env.GREAT_SCHOOLS || env.GREATSCHOOLS_API_KEY;
    const nearby = new URL(request.url).searchParams.get('nearby') === '1';
    const schools = nearby ? await fetchSchools(city.lat, city.lng, key) : await fetchCitySchools(city.name.replace('’', "'"), key);
    return Response.json({ status: 'ready', schools }, { headers });
  } catch {
    return Response.json({ status: 'unavailable' }, { status: 503, headers });
  } finally {
    active--;
  }
}
