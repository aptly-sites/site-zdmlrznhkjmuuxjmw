const waitBeforeShowing = 450;
const visibleLoads = new Set();
const panel = document.createElement('div');
panel.className = 'page-loading';
panel.hidden = true;
panel.setAttribute('aria-hidden', 'true');
panel.innerHTML = `
  <span class="page-loading-art">
    <span class="page-loading-flip">
      <span class="page-loading-cards"><i></i><i></i><i></i></span>
      <span class="page-loading-logo"><img src="/images/logo.webp" width="682" height="200" alt=""></span>
    </span>
  </span>
  <span class="page-loading-label"></span>
`;
const label = panel.querySelector('.page-loading-label');
const announcement = document.createElement('div');
announcement.className = 'page-loading-announcement';
announcement.setAttribute('role', 'status');

function mountIndicator() {
  if (!panel.isConnected) document.body.append(panel, announcement);
}

function updateIndicator() {
  const loading = [...visibleLoads].at(-1);
  panel.hidden = !loading;
  label.textContent = loading?.message || '';
  announcement.textContent = loading?.announce ? loading.message : '';
}

export function beginPageLoading(message, { announce = true } = {}) {
  const load = { message, announce };
  mountIndicator();
  const delay = setTimeout(() => {
    mountIndicator();
    visibleLoads.add(load);
    updateIndicator();
  }, waitBeforeShowing);
  return () => {
    clearTimeout(delay);
    if (visibleLoads.delete(load)) updateIndicator();
  };
}

let stopNavigation;
function watchNavigation(url, signal) {
  stopNavigation?.();
  const message = url.pathname === '/homes' || url.pathname === '/homes/'
    ? 'Opening rental search…'
    : 'Loading page…';
  stopNavigation = beginPageLoading(message);
  const stop = stopNavigation;
  if (signal) signal.addEventListener('abort', stop, { once: true });
  else setTimeout(stop, 30000);
}

if (window.navigation) {
  window.navigation.addEventListener('navigate', event => {
    if (event.destination.sameDocument || event.hashChange || event.downloadRequest != null || event.formData) return;
    const url = new URL(event.destination.url);
    if (url.origin === location.origin && !event.signal.aborted) watchNavigation(url, event.signal);
  });
} else {
  document.addEventListener('click', event => {
    if (event.button !== 0 || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download')) return;
    const target = link.target || document.querySelector('base[target]')?.target;
    if (target && target.toLowerCase() !== '_self') return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    queueMicrotask(() => {
      if (!event.defaultPrevented) watchNavigation(url);
    });
  });
}
window.addEventListener('pagehide', () => stopNavigation?.());
