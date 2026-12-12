// Render numeric Rent Manager detail URLs as static HTML with live listing data.
import { getDetail, getListings } from '../_lib/listings.js';
import { renderHomeDetail, renderHomeMeta, renderHomeNotFound, renderHomeError } from '../_lib/render-home-detail.js';
import { esc } from '../_lib/esc.js';

const HOME_ID_PATH = /^\/homes\/(\d+)\/?$/;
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
  const match = HOME_ID_PATH.exec(url.pathname);
  if (!match || !['GET', 'HEAD'].includes(request.method)) return next();
  const id = match[1];

  const shell = await fetchShell(env, url);
  if (!shell) return next(); // no shell available — fall through to whatever static serving finds

  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

  let detail;
  try {
    detail = await getDetail(id);
  } catch {
    const page = withMeta(shell, renderHomeMeta(null, id)).replace(MAIN_CONTENT_PATTERN, () => renderHomeError(id));
    return new Response(page, { headers, status: 503 });
  }

  if (!detail) {
    const page = withMeta(shell, renderHomeMeta(null, id)).replace(MAIN_CONTENT_PATTERN, renderHomeNotFound);
    return new Response(page, { headers, status: 404 });
  }

  const related = (await getListings().catch(() => []))
    .filter(v => v.id !== id)
    .slice(0, 3);

  const meta = renderHomeMeta(detail, id);
  const page = withMeta(shell, meta).replace(MAIN_CONTENT_PATTERN, () => renderHomeDetail(detail, related));
  headers['X-Robots-Tag'] = 'index, follow';

  if (request.method === 'HEAD') return new Response(null, { headers });
  return new Response(page, { headers });
}
