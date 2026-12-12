import { listingPath } from '/listing-url.js';

(() => {
  const result = document.querySelector('[data-rental-results]');
  const status = document.querySelector('[data-rental-status]');
  if (!result || !status) return;
  const form = document.querySelector('[data-rental-filters]');
  const unit = document.querySelector('[data-legacy-unit]');
  const params = new URLSearchParams(location.search);
  const text = (v) => typeof v === 'string' ? v : '';
  const normalized = (v) => text(v).trim().toLowerCase().replace(/[\s,]+/g, ' ');
  const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  function add(parent, tag, value) {
    const el = document.createElement(tag);
    if (value) el.textContent = value;
    parent.append(el);
    return el;
  }
  function listingCard(item) {
    const card = document.createElement('article');
    card.className = 'legacy-rent-card';
    try {
      const src = new URL(item.image);
      if (src.protocol === 'https:' && src.hostname === 'rm12filereader.rentmanager.com') {
        const img = add(card,'img'); img.src=src.href; img.alt=''; img.loading='lazy'; img.decoding='async';
      }
    } catch {}
    const info = add(card,'div');
    const title = add(info,'h2');
    const link = add(title,'a',item.address); link.href=listingPath(item);
    add(info,'p',text(item.city));
    const facts = [
      Number.isFinite(item.rent) ? dollars.format(item.rent)+'/mo' : '',
      Number.isFinite(item.beds) ? (item.beds===0 ? 'Studio' : item.beds+' bed') : '',
      Number.isFinite(item.baths) ? item.baths+' bath' : '',
    ].filter(Boolean).join(' · ');
    if (facts) add(info,'p',facts);
    const more=add(info,'a','View rental details');more.href=link.href;more.className='sg-more';
    more.setAttribute('aria-label','View rental details for '+item.address);
    return card;
  }
  function render(items, message) {
    result.replaceChildren(...items.map(listingCard));
    status.textContent=message;
  }
  async function load() {
    try {
      const r=await fetch('/api/listings',{signal:AbortSignal.timeout(14000)});
      if (!r.ok) throw new Error('listing feed unavailable');
      const data=await r.json();
      if (!Array.isArray(data.listings)) throw new Error('invalid feed');
      const items=data.listings.filter(l => l && /^\d+$/.test(text(l.id)) && text(l.address));
      if (unit) {
        const id=params.get('id');
        const address=normalized(params.get('unit'));
        const matches=items.filter(l=>id && /^\d+$/.test(id) ? l.id===id : address && normalized(l.address)===address);
        render(matches.length===1 ? matches : [], matches.length===1 ? 'This listing is currently available.' : 'This saved listing could not be matched to a current rental.');
        return;
      }
      if (form) {
        form.elements.namedItem('search').value=(params.get('search') || params.get('city') || '').slice(0,100);
        function filter() {
          const q=normalized(form.elements.namedItem('search').value);
          const beds=Number(form.elements.namedItem('beds').value);
          const rent=Number(form.elements.namedItem('rent').value);
          const found=items.filter(l => (!q || normalized(l.address+' '+text(l.city)).includes(q)) && (!beds || (Number.isFinite(l.beds) && l.beds>=beds)) && (!rent || (Number.isFinite(l.rent) && l.rent<=rent)));
          render(found, found.length ? found.length+' available '+(found.length===1?'home':'homes') : items.length ? 'No available homes match those filters.' : 'There are no rentals in the current inventory.');
        }
        form.hidden=false;
        form.addEventListener('input',filter);
        form.addEventListener('submit',e=>{e.preventDefault();filter();});
        form.addEventListener('reset',()=>requestAnimationFrame(filter));
        filter();
      }
    } catch {
      render([],'Current availability is temporarily unavailable.');
      const button=add(status,'button','Try again');
      button.type='button';
      button.className='legacy-retry';
      button.addEventListener('click',()=>{ status.textContent='Loading available homes…';load(); });
      const phone=add(status,'a','Call the leasing team');
      phone.href='tel:+12547427733'; phone.className='legacy-retry';
    }
  }
  load();
})();
