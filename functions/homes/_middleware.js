// Serve readable listing URLs as HTML and redirect older links by Rent Manager ID.
import { getDetail, getListings } from '../_lib/listings.js';
import { renderHomeDetail, renderHomeMeta, renderHomeNotFound, renderHomeError } from '../_lib/render-home-detail.js';
import { esc } from '../_lib/esc.js';
import { listingPath } from '../../listing-url.js';

const HOME_DETAIL_PATH = /^\/homes\/(?:[a-z0-9]+(?:-[a-z0-9]+)*-)?(\d+)\/?$/i;
const MAIN_CONTENT_PATTERN = '<!-- spradley-listing-content -->';
const SHELL_PATH = '/_shell/listing/index.html';

async function fetchShell(env, base) {
  const res = await env.ASSETS.fetch(new URL(SHELL_PATH, base));
  return res.ok ? res.text() : null;
}

function withMeta(shell, meta) {
  const title = esc(meta.title);
  const description = esc(meta.description);
  return shell.replace('<!-- spradley-listing-meta -->', () => [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${esc(meta.canonical)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${esc(meta.canonical)}">`,
    meta.ogImage ? `<meta property="og:image" content="${esc(meta.ogImage)}">` : ''
  ].join(''));
}

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const match = HOME_DETAIL_PATH.exec(url.pathname);
  if (!match || !['GET', 'HEAD'].includes(request.method)) return next();
  const id = match[1];
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  async function respond(meta, render, status) {
    if (request.method === 'HEAD') return new Response(null, { headers, status });
    const shell = await fetchShell(env, url);
    if (!shell) return next();
    const page = withMeta(shell, meta).replace(MAIN_CONTENT_PATTERN, render);
    return new Response(page, { headers, status });
  }

  let detail;
  let listings;
  const unavailableMeta = renderHomeMeta(null, url.pathname);
  try {
    listings = await getListings();
    const listing = listings.find(item => item.id === id);
    if (!listing) return respond(unavailableMeta, renderHomeNotFound, 404);

    const canonicalPath = listingPath(listing);
    if (url.pathname !== canonicalPath) {
      return new Response(null, {
        status: 301,
        headers: { Location: canonicalPath + url.search, 'Cache-Control': 'public, max-age=300' }
      });
    }
    detail = await getDetail(id);
  } catch {
    return respond(unavailableMeta, () => renderHomeError(url.pathname), 503);
  }

  if (!detail) return respond(unavailableMeta, renderHomeNotFound, 404);
  const related = listings.filter(v => v.id !== id).slice(0, 3);
  headers['X-Robots-Tag'] = 'index, follow';
  return respond(renderHomeMeta(detail), () => renderHomeDetail(detail, related), 200);
}
