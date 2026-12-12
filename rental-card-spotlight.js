const spotlightEnabled = matchMedia(
  '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)'
);

export function addRentalSpotlight(card) {
  card.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !spotlightEnabled.matches) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--spotlight-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--spotlight-y', `${event.clientY - bounds.top}px`);
    card.dataset.spotlight = '';
  }, { passive: true });
  card.addEventListener('pointerleave', () => { delete card.dataset.spotlight; });
}
