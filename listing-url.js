export function listingPath(listing) {
  const slug = [listing.address, listing.city]
    .filter(Boolean)
    .join(' ')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 140)
    .replace(/-+$/, '');
  return '/homes/' + (slug ? slug + '-' : '') + listing.id;
}
