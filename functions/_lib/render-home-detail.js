// Server-rendered Spradley listing details; gallery enhancement is kept in a standalone script.
import { esc } from './esc.js';
import { money, availability, tourInquiry, safeHttps, listingPhotos } from './listing-utils.js';

function factRow(label, value) {
  if (value === undefined || value === null || value === '') return '';
  return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
}

function renderGallery(l, photos) {
  const address = esc(l.address);
  const city = esc(l.city);
  const status = esc(availability(l));
  const heading = `<div class="sp-ld-notch"><div class="sp-ld-address"><h1 id="listing-address">${address}</h1></div><p class="sp-ld-city">${city}</p></div>`;
  if (!photos.length) {
    return `<section class="sp-ld-hero sp-ld-hero-empty" aria-labelledby="listing-address">${heading}<div class="sp-ld-photo-empty">Photos coming soon</div><span class="sp-ld-status">${status}</span></section>`;
  }
  const src = esc(photos[0]);
  const open = 'data-open-listing-gallery';
  const gallery = photos.map((photo, index) => `<a class="sp-ld-gallery-item" href="${esc(photo)}" data-listing-photo="${index}" aria-label="Enlarge photo ${index + 1} of ${photos.length}"><img src="${esc(photo)}" alt="${address}, photo ${index + 1}" loading="lazy" decoding="async"><span>Photo ${index + 1}<span aria-hidden="true">›</span></span></a>`).join('');
  return `<section class="sp-ld-hero" aria-labelledby="listing-address">
    <a class="sp-ld-hero-photo" href="${src}" ${open} aria-label="Open property photo gallery"><img src="${src}" alt="Featured photo of ${address}" fetchpriority="high" decoding="async"></a>
    ${heading}<span class="sp-ld-status">${status}</span>
    <a class="sp-ld-view-photos" href="${src}" ${open} aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.4"/><path d="m21 16-5-5L6 21"/></svg><span>View ${photos.length === 1 ? 'photo' : 'all ' + photos.length + ' photos'}</span></a>
    ${photos[1] ? `<a class="sp-ld-preview-tile" href="${src}" ${open} aria-label="Open all ${photos.length} listing photos"><img src="${esc(photos[1])}" alt="" loading="lazy" decoding="async"><span>Photo gallery <span aria-hidden="true">›</span></span></a>` : ''}
  </section>
  <dialog class="sp-ld-gallery" data-listing-gallery aria-labelledby="listing-gallery-title">
    <div class="sp-ld-gallery-header"><div><p class="eyebrow">PROPERTY PHOTOS</p><h2 id="listing-gallery-title">${address}</h2><p>${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} · Select a photo to enlarge it</p></div><button type="button" class="sp-ld-close" data-close-listing-gallery aria-label="Close photo gallery">×</button></div>
    <div class="sp-ld-masonry">${gallery}</div>
  </dialog>
  <dialog class="sp-ld-lightbox" data-listing-lightbox aria-label="Enlarged listing photo">
    <div class="sp-ld-lightbox-bar"><p data-listing-photo-count aria-live="polite"></p><button type="button" class="sp-ld-close" data-close-listing-lightbox aria-label="Back to all photos">×</button></div>
    <div class="sp-ld-lightbox-stage">${photos.length > 1 ? '<button type="button" data-listing-prev aria-label="Previous photo">‹</button>' : ''}<img data-listing-enlarged alt="">${photos.length > 1 ? '<button type="button" data-listing-next aria-label="Next photo">›</button>' : ''}</div>
  </dialog>
  <noscript><details class="sp-ld-card"><summary>View all property photos</summary><ol>${photos.map((p,i) => `<li><a href="${esc(p)}">Photo ${i+1}</a></li>`).join('')}</ol></details></noscript>`;
}

const FACT_ICONS = {
  rent: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="2.2"/><path d="M6 12h.01M18 12h.01"/>',
  beds: '<path d="M3 19v-9m18 9v-5a3 3 0 0 0-3-3H9a4 4 0 0 0-4 4v1m-2 1h18M6 11V8a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v3"/>',
  baths: '<path d="M3 12h18m-16 0v4a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-4m-2 7v2m-10-2v2m0-9V6a2 2 0 0 1 4 0"/>',
  area: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="2.5 2"/><path d="M9 15l6-6m-4 0h4v4"/>'
};
function keyFact(icon, value, label) {
  return `<div><span class="sp-ld-fact-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${FACT_ICONS[icon]}</svg></span><div><strong>${esc(value)}</strong><span>${esc(label)}</span></div></div>`;
}

function renderShareButton(listing) {
  return `<span class="share-home"><button type="button" class="card-tool" data-share="${esc(
    listing.id
  )}" data-address="${esc(listing.address)}" aria-label="Share ${esc(listing.address)}"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"></line><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"></line></svg><span data-share-label>Share</span></button></span>`;
}
const SHARE_SCRIPT = `<script>document.querySelectorAll('[data-share]').forEach(function(btn){btn.addEventListener('click',function(){var url=window.location.origin+'/homes/'+btn.getAttribute('data-share');var label=btn.querySelector('[data-share-label]');(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(url):Promise.reject()).then(function(){if(label){label.textContent='Copied';setTimeout(function(){label.textContent='Share'},2500)}}).catch(function(){prompt('Copy this link',url)})})});</script>`;

function renderVirtualTour(url, address) {
  if (!url) return '';
  return `<section class="rental-detail-section sp-ld-card" id="virtual-tour"><p class="eyebrow">STEP INSIDE</p><h2>Take a look around.</h2><div class="virtual-tour-frame"><iframe class="property-virtual-tour" src="${esc(
    url
  )}" title="Spradley virtual tour for ${esc(
    address
  )}" loading="lazy" allow="autoplay; fullscreen; xr-spatial-tracking" allowfullscreen></iframe></div><div class="virtual-tour-actions"><a class="text-link" href="${esc(
    url
  )}" target="_blank" rel="noreferrer">Open virtual tour in a new tab ›</a></div><p class="rental-disclaimer">Tours may show a similar unit. Confirm the exact layout and finishes with our leasing team.</p></section>`;
}

function renderNearbySchools(listing) {
  const hasCoords = Number.isFinite(listing.lat) && Number.isFinite(listing.lng) && listing.lat !== 0 && listing.lng !== 0;
  const area =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(hasCoords ? `${listing.lat},${listing.lng}` : `${listing.address} ${listing.city}`);
  return `<section class="rental-detail-section nearby-schools sp-ld-card" aria-labelledby="nearby-schools-title" data-schools="${esc(
    listing.id
  )}" data-has-coords="${hasCoords ? '1' : ''}"><p class="eyebrow">GET TO KNOW THE AREA</p><h2 id="nearby-schools-title">Nearby schools.</h2>
  ${
    hasCoords
      ? `<div class="school-results" aria-live="polite" data-schools-results><p class="school-message">Loading nearby schools…</p></div>`
      : `<p>Nearby school locations are unavailable for this address.</p>`
  }
  <div class="school-footer"><a class="text-link" href="${esc(area)}" target="_blank" rel="noreferrer">Explore the area ›</a></div>
</section>`;
}
const SCHOOLS_SCRIPT = `<script>document.querySelectorAll('[data-schools]').forEach(function(section){if(section.getAttribute('data-has-coords')!=='1')return;var id=section.getAttribute('data-schools');var box=section.querySelector('[data-schools-results]');fetch('/api/listings/'+encodeURIComponent(id)+'/schools',{cache:'no-store'}).then(function(r){return r.json()}).then(function(data){if(data.status!=='ready'||!Array.isArray(data.schools))throw 0;if(!data.schools.length){box.innerHTML='<p class="school-message">No nearby schools were returned within five miles.</p>';return}box.innerHTML='<ol class="school-list">'+data.schools.map(function(s,i){var meta=[s.type?s.type[0].toUpperCase()+s.type.slice(1):'',s.grades?'Grades '+s.grades:'',s.distance!=null?s.distance.toFixed(1)+' mi':''].filter(Boolean).join(' · ');return '<li><span class="school-list-number">'+(i+1)+'</span><div><a href="'+s.url+'" target="_blank" rel="nofollow noopener noreferrer">'+s.name+' ›</a><p>'+meta+'</p><p>'+(s.address||'')+'</p></div></li>'}).join('')+'</ol>'}).catch(function(){box.innerHTML='<div class="school-message"><h3>School information is currently unavailable.</h3><p>You can still explore the home’s location on the map.</p></div>'})});</script>`;

function renderListingCardMini(l) {
  const photos = listingPhotos(l);
  const img = photos[0];
  return `<article id="home-${esc(l.id)}" class="listing-card rental-card" aria-label="${esc(l.address)}">
  <div class="rental-photo-carousel">${
    img
      ? `<a href="/homes/${esc(l.id)}"><img src="${esc(img)}" alt="${esc(l.address)} — photo 1" loading="lazy"></a>`
      : `<div class="photo-unavailable">Photos coming soon</div>`
  }<span class="available-label">${esc(availability(l))}</span></div>
  <div class="listing-info"><p class="listing-price">${money(l.rent)} <span>/ month</span></p><a href="/homes/${esc(
    l.id
  )}"><h3>${esc(l.address)}</h3></a><p class="listing-city">${esc(l.city)}</p><div class="listing-specs"><span>${
    l.beds ?? '—'
  } beds</span><span>${l.baths ?? '—'} baths</span><span>${
    l.sqft === null ? 'Contact leasing' : l.sqft.toLocaleString()
  } sq ft</span></div><div class="rental-card-actions"><a class="rental-action-tour" href="${esc(
    safeHttps(l.showing || '') || tourInquiry(l)
  )}">Tour</a>${
    safeHttps(l.apply) ? `<a href="${esc(safeHttps(l.apply))}">Apply</a>` : `<span aria-disabled="true">Apply</span>`
  }<a href="/homes/${esc(l.id)}">View details <span aria-hidden="true">↗</span></a></div></div>
</article>`;
}

// Mirrors generateMetadata() from app/homes/[id]/page.tsx.
export function renderHomeMeta(detail, id) {
  const url = 'https://spradleyproperties.com/homes/' + id;
  if (!detail) {
    return { title: 'Rental home', description: 'Find your next home with Spradley Properties.', canonical: url, ogImage: '' };
  }
  return {
    title: detail.listing.address + ' | Homes for Rent',
    description: (detail.description || '').slice(0, 155) || 'Find your next home with Spradley Properties.',
    canonical: url,
    ogImage: listingPhotos({ ...detail.listing, photos: detail.photos?.length ? detail.photos : detail.listing.photos })[0] || ''
  };
}

// Mirrors the Detail component's body (the <main> content) — matches
// app/homes/[id]/page.tsx's JSX structure and CSS classes.
export function renderHomeDetail(detail, related) {
  const { listing: l, description, facts, amenities, virtualTour, showing } = detail;
  const photos = listingPhotos({ ...l, photos: detail.photos?.length ? detail.photos : l.photos });
  const tourUrl = safeHttps(virtualTour);
  const address = l.address;
  const propertyFacts = [
    ['Property type', facts.Type],
    ['Availability', availability(l)],
    ['Security deposit', money(l.deposit)],
    ['Pets', facts.Pets || 'Contact leasing for pet details'],
    ['Landscaping', facts.Landscaping],
    ['School district', facts['School District']],
    ['HOA', facts.HOA],
    ['Electric', facts.Electric],
    ['Water', facts.Water],
    ['Trash', facts.Trash],
    ['Gas', facts.Gas]
  ]
    .map(([label, value]) => factRow(label, value))
    .join('');

  const structured = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: address,
    url: 'https://spradleyproperties.com/homes/' + l.id,
    description,
    image: photos.slice(0, 4),
    ...(l.rent !== null ? { offers: { '@type': 'Offer', price: l.rent, priceCurrency: 'USD', businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut' } } : {})
  };

  return `<main id="main" class="rental-detail sp-listing-detail wrap">
<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>
<div class="rental-detail-top"><a href="/homes" class="breadcrumb">← Back to available homes</a>${renderShareButton(l)}</div>
${renderGallery(l, photos)}
<div class="rental-detail-layout">
    <section class="sp-ld-card sp-ld-overview" aria-label="Listing at a glance">
      <div class="sp-ld-facts">
        ${keyFact('rent', money(l.rent), 'Monthly rent')}
        ${keyFact('beds', l.beds ?? '—', 'Bedrooms')}
        ${keyFact('baths', l.baths ?? '—', 'Bathrooms')}
        ${keyFact('area', l.sqft == null ? 'Contact leasing' : l.sqft.toLocaleString(), 'Square feet')}
      </div>
    </section>
  <aside class="rental-booking sp-ld-card">
    <p class="eyebrow">PICTURE YOURSELF HERE?</p><h2>${money(l.rent)}<span> / month</span></h2><p class="booking-availability">${esc(availability(l))}</p>
    <div class="booking-cost"><span>Security deposit</span><strong>${money(l.deposit)}</strong></div>
    <a href="${esc(showing || tourInquiry(l))}" class="button red">${showing ? 'Schedule a tour' : 'Ask about a tour'}</a>
    ${safeHttps(l.apply) ? `<a href="${esc(safeHttps(l.apply))}" class="button outline">Apply now</a>` : ''}
    ${tourUrl ? '<a class="sp-ld-tour-shortcut" href="#virtual-tour">View virtual tour <span aria-hidden="true">›</span></a>' : ''}
    <hr><p>Questions? We’re here to help.</p><a href="tel:2547427733" class="booking-phone">254.742.7733</a><a href="${esc(
      tourInquiry(l)
    )}" class="booking-email">Email our leasing team ›</a>
    <p class="rental-disclaimer">Pricing and availability may change. Confirm all fees and terms before applying.</p>
  </aside>
  <div class="sp-ld-stack">
    ${detail.partial ? `<p class="notice">Some property details are temporarily unavailable. Please contact our team to confirm features and terms.</p>` : ''}
    ${renderVirtualTour(tourUrl, address)}
    <section class="rental-detail-section sp-ld-card"><h2>About this home</h2><p class="property-description">${esc(
      description || 'Contact our local leasing team for property features, utilities, and tour availability.'
    )}</p></section>
    <section class="rental-detail-section sp-ld-card"><h2>Property details</h2><dl class="property-facts">${propertyFacts}</dl></section>
    <section class="rental-detail-section sp-ld-card"><h2>Amenities</h2>${
      amenities.length
        ? `<ul class="property-amenities">${amenities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`
        : `<p>Contact Spradley for amenity details.</p>`
    }</section>
    ${renderNearbySchools(l)}
    <section class="rental-detail-section sp-ld-card"><h2>Frequently asked questions</h2>
      <details class="rental-faq" open><summary>How can I see this home?</summary><p>${
        showing ? 'Use the scheduling link to check the showing options for this home.' : 'Contact our leasing team to ask about tour availability.'
      }</p><a class="text-link" href="${esc(showing || tourInquiry(l))}">${showing ? 'Check showing availability' : 'Ask about a tour'} ›</a></details>
      <details class="rental-faq"><summary>What costs should I plan for?</summary><p>Listed monthly rent is ${money(
        l.rent
      )} and the security deposit is ${money(l.deposit)}. Application fees, any recurring charges, and final lease terms should be confirmed with our team.</p></details>
      <details class="rental-faq"><summary>What do I need to apply?</summary><p>Review Spradley’s current requirements before submitting an application.</p><a class="text-link" href="/application-requirements/">Application requirements ›</a></details>
    </section>
  </div>

</div>
${
  related.length
    ? `<section class="related-homes"><p class="eyebrow">KEEP EXPLORING</p><h2>More places to call home.</h2><div class="listing-grid">${related
        .map(renderListingCardMini)
        .join('')}</div></section>`
    : ''
}
${SHARE_SCRIPT}${SCHOOLS_SCRIPT}
</main>`;
}

export function renderHomeNotFound() {
  return `<main id="main" class="wrap section"><p class="eyebrow">LET’S FIND WHAT’S NEXT</p><h1>This home is no longer available.</h1><p>Explore our current listings to find another place to call home.</p><a class="button red" href="/homes">See available homes</a></main>`;
}
export function renderHomeError(id) {
  return `<main id="main" class="wrap section"><h1>We couldn’t load this home.</h1><p>Please try again or contact our leasing team.</p><a href="/homes/${esc(
    id
  )}" class="error-link">Try again</a><a href="/homes" class="error-link">Back to available homes</a></main>`;
}
