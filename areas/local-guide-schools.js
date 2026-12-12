import './greatschools-map.js?v=2';
let leaflet;
function grades(value) {
  const number = x => /^p/i.test(x) ? -1 : /^k/i.test(x) ? 0 : Number(x);
  const levels = new Set();
  for (const [,first,last=first] of value.matchAll(/\b(PRE[- ]?K|PK|K|1[0-2]|[1-9])\b(?:\s*[-–—]\s*(PRE[- ]?K|PK|K|1[0-2]|[1-9])\b)?/gi)) {
    for (let i=number(first); i<=number(last); i++) levels.add(i<0?'p':i<=5?'e':i<=8?'m':'h');
  }
  return [...levels];
}
function show(host) {
  const {sgSchools:slug,listingSchools:id,city,lat,lng}=host.dataset;
  const endpoint = id
    ? '/api/listings/'+encodeURIComponent(id)+'/schools'
    : '/api/areas/'+encodeURIComponent(slug)+'/schools?nearby=1';
  leaflet ||= import('/_next/static/chunks/leaflet-src-Ct8E_Ymf.js').catch(() => {});
  host.replaceChildren();
  window.mountGreatSchoolsMap(host,{
    mode:'nearby',city,center:[Number(lat),Number(lng)],radiusMiles:5,showSearch:true,showCenterMarker:Boolean(id),
    title:id ? 'Nearby schools' : 'Schools',
    description:id
      ? 'Explore schools within five miles of this rental. Confirm enrollment and attendance boundaries with the district.'
      : `Explore up to 10 schools within five miles of the center of ${city}. Contact the district to confirm enrollment and attendance boundaries.`,
    async loadSchools({signal}) {
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
      const [response]=await Promise.all([fetch(endpoint,{signal:requestSignal,cache:'no-store'}),leaflet]);
      if(!response.ok) throw new Error('School map unavailable');
      const data=await response.json();
      if(data.status!=='ready'||!Array.isArray(data.schools)) throw new Error('School map unavailable');
      return data.schools.map(s=>({...s,street:s.street??s.address,point:[s.lat,s.lng],distanceMiles:s.distance,gradeLevels:grades(s.grades||''),profileUrl:s.url}));
    },
    tiles:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'},
    attribution:{url:'https://www.greatschools.org/',logoUrl:'/images/greatschools-logo.png',notice:'School data provided by GreatSchools.org © '+new Date().getFullYear()+'. All rights reserved.'}
  });
}
for(const host of document.querySelectorAll('[data-sg-schools], [data-listing-schools]')){
  if(!('IntersectionObserver' in window)){ show(host); continue; }
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();show(host);}},{rootMargin:'240px'});
  observer.observe(host);
}
