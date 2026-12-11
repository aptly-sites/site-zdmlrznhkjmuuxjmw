(() => {
  for (const card of document.querySelectorAll('#city-homes [data-city-photos]')) {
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
    share.after(status);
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
