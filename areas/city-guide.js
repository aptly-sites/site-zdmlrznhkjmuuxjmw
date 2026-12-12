import { addRentalSpotlight } from '/rental-card-spotlight.js';

(() => {
  const statGrid = document.querySelector('.city-metric-grid');
  if (statGrid && 'IntersectionObserver' in window) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (reduceMotion.matches) return;
      const format = new Intl.NumberFormat('en-US');
      const stats = Array.from(statGrid.querySelectorAll('[data-count-up]'), element => ({
        element, end: Number(element.dataset.countUp), prefix: element.dataset.countPrefix,
      }));
      const start = performance.now();
      function countUp(now) {
        const progress = reduceMotion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 850));
        const eased = 1 - (1 - progress) ** 3;
        for (const { element, end, prefix } of stats) {
          element.textContent = prefix + format.format(Math.round(eased * end));
        }
        if (progress < 1) requestAnimationFrame(countUp);
      }
      requestAnimationFrame(countUp);
    }, { threshold: .25 });
    observer.observe(statGrid);
  }

  const nav = document.querySelector('.city-section-nav');
  if (nav) {
    const header = document.querySelector('.floating-header');
    const page = document.documentElement;
    const city = nav.querySelector('[data-city-switch]');
    const jump = nav.querySelector('[data-city-jump]');
    const links = nav.querySelector('.city-section-nav-links');
    const linksBySection = new Map(Array.from(links.querySelectorAll('a'), link => [link.hash.slice(1), link]));
    linksBySection.set('city-weather', linksBySection.get('city-market'));
    linksBySection.set('city-services', linksBySection.get('owner-inquiry'));
    const main = nav.closest('main');
    const sections = Array.from(main.querySelectorAll(':scope > section[id]'), section => ({
      link: linksBySection.get(section.id), section,
    })).filter(item => item.link);
    let activeLink;
    let frame = 0;

    function updateNavigation() {
      frame = 0;
      const headerHeight = Math.ceil(header?.getBoundingClientRect().bottom || 0);
      const navHeight = nav.offsetHeight;
      page.style.setProperty('--city-header-height', headerHeight + 'px');
      page.style.setProperty('--city-nav-height', navHeight + 'px');
      const active = sections.findLast(({ section }) =>
        section.getBoundingClientRect().top <= headerHeight + navHeight + 24) || sections[0];
      if (!active || active.link === activeLink) return;
      activeLink?.removeAttribute('aria-current');
      activeLink = active.link;
      activeLink.setAttribute('aria-current', 'location');
      jump.value = activeLink.hash;
      const track = links.getBoundingClientRect();
      if (track.width) {
        const item = activeLink.getBoundingClientRect();
        const offset = item.left < track.left ? item.left - track.left : Math.max(0, item.right - track.right);
        if (offset) links.scrollBy({ left: offset, behavior: 'instant' });
      }
    }

    function scheduleNavigation() {
      if (!frame) frame = requestAnimationFrame(updateNavigation);
    }

    function navigateTo(hash) {
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      if (location.hash !== hash) history.pushState(null, '', hash);
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    }

    city.addEventListener('change', () => { if (city.value) location.assign(city.value); });
    jump.addEventListener('change', () => navigateTo(jump.value));
    nav.dataset.ready = '';
    updateNavigation();
    window.addEventListener('scroll', scheduleNavigation, { passive: true });
    window.addEventListener('resize', scheduleNavigation);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(scheduleNavigation);
      observer.observe(nav);
      observer.observe(main);
      if (header) observer.observe(header);
    }
  }

  for (const card of document.querySelectorAll('#city-homes [data-city-photos]')) {
    addRentalSpotlight(card);

    const photos = JSON.parse(card.dataset.cityPhotos);
    const photo = card.querySelector('.rental-photo-carousel img');
    const dots = card.querySelector('.photo-count, .photo-indicator');
    let current = 0;
    for (const [selector, step] of [['.photo-prev',-1], ['.photo-next',1]]) {
      const button = card.querySelector(selector);
      if (!button) continue;
      button.hidden = photos.length < 2;
      button.addEventListener('click', () => {
        if (!photo || photos.length < 2) return;
        current = (current + step + photos.length) % photos.length;
        photo.src = photos[current];
        photo.alt = card.getAttribute('aria-label') + ', photo ' + (current + 1);
        if (dots) dots.textContent = (current + 1) + '/' + photos.length;
      });
    }
    const share = card.querySelector('button[aria-label^="Share "]');
    const href = card.querySelector('a[href^="/homes/"]')?.href;
    if (!share || !href) continue;
    const label = share.getAttribute('aria-label');
    const status = document.createElement('span');
    status.className = 'city-share-status';
    status.setAttribute('role', 'status');
    share.closest('.rental-card-heading').after(status);
    if (!navigator.share && !navigator.clipboard?.writeText) { share.hidden = true; continue; }
    share.addEventListener('click', async () => {
      try {
        if (navigator.share) await navigator.share({title: label.slice(6), url: href});
        else { await navigator.clipboard.writeText(href); status.textContent = 'Link copied'; }
      } catch(error) {
        if (error.name !== 'AbortError') status.textContent = 'Open the listing to copy its link.';
      }
    });
  }
})();
