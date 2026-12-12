(async () => {
  const wall = document.querySelector('#spradley-testimonials');
  if (!wall) return;

  // Keep the static section if the exported client replaces the page content.
  new MutationObserver(() => {
    if (wall.isConnected) return;
    const main = document.querySelector('main');
    if (main) main.insertBefore(wall, main.querySelector(':scope > .cta-band'));
  }).observe(document.body, { childList: true, subtree: true });

  const rail = wall.querySelector('[data-review-rail]');
  const cards = wall.querySelector('[data-review-cards]');
  const toggle = wall.querySelector('[data-review-pause]');
  try {
    const response = await fetch('/api/featured-reviews', { signal: AbortSignal.timeout(10000) });
    if (response.ok) {
      const reviews = await response.json();
      const template = cards.querySelector('figure');
      const fresh = document.createDocumentFragment();
      for (const review of reviews) {
        const card = template.cloneNode(true);
        card.dataset.rating = review.rating;
        const stars = card.querySelector('[role="img"]');
        stars.textContent = '★'.repeat(review.rating);
        stars.setAttribute('aria-label', review.rating + ' out of 5 stars');
        card.querySelector('blockquote').textContent = '“' + review.text + '”';
        card.querySelector('cite').textContent = review.name;
        card.querySelector('small').textContent = ['Google review via Birdeye', review.date].filter(Boolean).join(' · ');
        fresh.append(card);
      }
      cards.prepend(fresh);
    }
  } catch {
    // The published excerpt remains available when the widget is offline.
  }
  for (const card of cards.querySelectorAll('figure')) {
    if (!['4', '5'].includes(card.dataset.rating)) card.remove();
  }
  if (!cards.children.length) {
    rail.hidden = true;
    return;
  }
  if (!('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let copy;
  let paused = false;
  let inView = false;
  let frame = 0;
  let previous = 0;
  let fraction = 0;

  function tick(now) {
    const period = copy.offsetTop - cards.offsetTop;
    fraction += Math.min(now - previous, 64) * .019;
    const pixels = Math.floor(fraction);
    fraction -= pixels;
    previous = now;
    if (pixels && period > 0) rail.scrollTop = (rail.scrollTop + pixels) % period;
    frame = requestAnimationFrame(tick);
  }

  function update() {
    cancelAnimationFrame(frame);
    const moving = Boolean(copy && !paused && inView && !document.hidden &&
      !rail.matches(':hover, :focus-within'));
    rail.toggleAttribute('data-scrolling', moving);
    if (moving) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function configure() {
    const canScroll = cards.children.length > 1 &&
      cards.offsetHeight > rail.clientHeight + 1 && !reducedMotion.matches;
    toggle.hidden = !canScroll;
    toggle.textContent = paused ? 'Resume scrolling' : 'Pause scrolling';
    if (canScroll && !paused && !copy) {
      copy = cards.cloneNode(true);
      copy.removeAttribute('data-review-cards');
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      rail.append(copy);
    } else if (copy && (!canScroll || paused)) {
      const period = copy.offsetTop - cards.offsetTop;
      if (period > 0) rail.scrollTop %= period;
      copy.remove();
      copy = undefined;
    }
    update();
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    configure();
  });
  for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
    rail.addEventListener(event, () => queueMicrotask(update));
  }
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', configure);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }).observe(rail);
  const resize = new ResizeObserver(configure);
  resize.observe(cards);
  resize.observe(rail);
  configure();
})();
