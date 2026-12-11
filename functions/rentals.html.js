// Preserve the legacy .html URL without sending visitors through a redirect.
export async function onRequestGet({ env, request }) {
  const path = new URL(request.url);
  path.pathname = '/rentals/';
  return env.ASSETS.fetch(path);
}
