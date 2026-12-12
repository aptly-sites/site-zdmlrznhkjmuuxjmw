import { beginPageLoading } from '/page-loading.js';
import { addRentalSpotlight } from '/rental-card-spotlight.js';
import { listingPath } from '/listing-url.js';

const page = document.querySelector('.rs-page');
const $ = (selector, root = page) => root.querySelector(selector);
const $$ = (selector, root = page) => [...root.querySelectorAll(selector)];
const form = $('#rs-toolbar'), field = name => form.elements.namedItem(name);
const cards = $('#rs-cards'), status = $('#rs-status'), mapPanel = $('#rs-map-layout');
const formatter = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0});
const money = v => formatter.format(v);
const normalize = v => String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const cityOf = h => String(h.city ?? '').split(',')[0].trim();
const present = v => typeof v === 'number' && Number.isFinite(v);
const shortlist = new Map();
let all = [], matches = [], loaded = false, active = '', view = 'list', beds = 0, baths = 0;
let map, L, markers, pinById = new Map(), mapLoading = false, mapFailed = false, opener, budget = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const allowedPhoto = raw => safeHref(raw, ['rm12filereader.rentmanager.com']);
function safeHref(raw, hosts) {
  try { const p = new URL(raw); return p.protocol === 'https:' && !p.username && !p.password && hosts.includes(p.hostname) ? p.href : ''; } catch { return ''; }
}
function node(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text) n.textContent = text;
  return n;
}
function photoUrls(h) { return [...new Set([h.image,...(Array.isArray(h.photos)?h.photos:[])].map(allowedPhoto).filter(Boolean))]; }
function link(text, url) { const a = node('a','',text); a.href = url; return a; }
function cityOptions(name, values, selected = '') {
  const select = field(name);
  select.replaceChildren(select.options[0], ...values.map(v => new Option(v,v)));
  select.value = values.find(v => normalize(v) === normalize(selected)) || '';
}
function readURL() {
  const p = new URLSearchParams(location.search);
  field('q').value = (p.get('q') || p.get('search') || '').slice(0,120);
  cityOptions('city', [...new Set(all.map(cityOf).filter(Boolean))].sort(), p.get('city'));
  if (p.get('city') && !field('city').value && !field('q').value) field('q').value = p.get('city').slice(0,120);
  cityOptions('type', [...new Set(all.map(h=>h.propertyType).filter(v=>typeof v==='string' && v))].sort(), p.get('type'));
  field('min').value = p.get('min') || '';
  field('max').value = p.get('max') || p.get('rent') || '';
  field('available').value = p.get('available') === 'now' ? 'now' : '';
  field('sort').value = ['default','price-asc','price-desc'].includes(p.get('sort')) ? p.get('sort') : 'photos';
  beds = Number(p.get('beds')); if (![0,1,2,3,4,5].includes(beds)) beds=0;
  baths = Number(p.get('baths')); if (![0,1,1.5,2,3,4].includes(baths)) baths=0;
  field('exact').checked = p.get('exact') === '1';
  setView(p.get('view') === 'map' ? 'map' : 'list', false);
}
function writeURL() {
  const p = new URLSearchParams(location.search);
  ['q','search','city','min','max','rent','beds','baths','exact','type','available','sort','view'].forEach(k=>p.delete(k));
  for (const k of ['q','city','min','max','type','available','sort']) {
    const v=field(k).value.trim(); if (v && !(k==='sort' && v==='photos')) p.set(k,v);
  }
  if (beds) p.set('beds',beds);
  if (baths) p.set('baths',baths);
  if (field('exact').checked) p.set('exact','1');
  if (view==='map') p.set('view','map');
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+location.hash);
}
function available(h) {
  const raw = String(h.available ?? '').trim();
  if (!raw || /^(now|available now)$/i.test(raw)) return true;
  const t = Date.parse(raw); if (!Number.isFinite(t)) return false;
  const today = new Date(); today.setHours(23,59,59,999); return t<=today.getTime();
}
function filters(ignorePrice=false) {
  const q=normalize(field('q').value), city=field('city').value, type=field('type').value;
  const min=field('min').value,max=field('max').value,exact=field('exact').checked;
  return all.filter(h=>
    (!q || normalize(h.address+' '+h.city).includes(q)) &&
    (!city || cityOf(h)===city) &&
    (!type || h.propertyType===type) &&
    (!beds || (present(h.beds) && (exact?h.beds===beds:h.beds>=beds))) &&
    (!baths || (present(h.baths) && h.baths>=baths)) &&
    (!field('available').value || available(h)) &&
    (ignorePrice || !min || (present(h.rent) && h.rent >= Number(min))) &&
    (ignorePrice || !max || (present(h.rent) && h.rent <= Number(max))));
}
function histogram() {
  const rents=filters(true).map(h=>h.rent).filter(present);
  const bars=$('.rs-hist'), ends=$('.rs-endpoints');
  $('[data-hist-label]').textContent='Monthly rent · '+rents.length+' '+(rents.length===1?'home':'homes');
  const sliders=$$('input[type=range]', $('#rs-sliders'));
  $('#rs-sliders').hidden=!rents.length;
  if (!rents.length) { bars.replaceChildren(); ends.replaceChildren(); return; }
  const min=Math.min(...rents),max=Math.max(...rents), buckets=new Array(16).fill(0);
  rents.forEach(r=>buckets[Math.min(15,Math.floor((r-min)*16/Math.max(1,max-min)))]++);
  sliders.forEach((s,i)=>{s.min=String(min);s.max=String(Math.max(min+1,max));s.disabled=min===max;s.value=field(i?'max':'min').value||String(i?max:min);});
  const peak=Math.max(...buckets);
  bars.replaceChildren(...buckets.map(v=>{const b=node('span'); b.style.height=String(Math.max(3,v/peak*100))+'%'; return b;}));
  ends.replaceChildren(node('span','',money(min)),node('span','',money(max)));
}
function makeCard(h, comparison=false) {
  const card = node('article','rs-card');
  if (!comparison) {
    card.dataset.home=h.id;
    addRentalSpotlight(card);
  }
  const url=listingPath(h), photos=photoUrls(h), media=node('div','rs-card-media');
  const pic=link('Photo unavailable',url);
  pic.setAttribute('aria-label','View details for '+h.address);
  media.append(pic); card.append(media);
  if (photos.length) {
    const img=node('img'); img.loading='lazy'; img.decoding='async'; pic.append(img);
    img.addEventListener('error',()=>{img.hidden=true;});
    let pos=0;
    const show=()=>{img.hidden=false;img.src=photos[pos];img.alt=h.address+' – photo '+(pos+1);};
    show();
    if (photos.length>1 && !comparison) for (const dir of [-1,1]) {
      const b=node('button',dir<0?'rs-photo-prev':'rs-photo-next',dir<0?'‹':'›');
      b.type='button'; b.setAttribute('aria-label',(dir<0?'Previous':'Next')+' photo of '+h.address);
      b.addEventListener('click',()=>{pos=(pos+dir+photos.length)%photos.length;show();});
      media.append(b);
    }
  }
  const info=node('div','rs-card-info');
  info.append(node('p','rs-rent',present(h.rent)?money(h.rent)+'/mo':'Rent on request'));
  const title=node('h3'); title.append(link(h.address,url)); info.append(title,node('p','',String(h.city??'')));
  const facts=[present(h.beds)?h.beds===0?'Studio':h.beds+' beds':'',present(h.baths)?h.baths+' baths':'',present(h.sqft)?h.sqft.toLocaleString('en-US')+' sq ft':''].filter(Boolean);
  if(facts.length)info.append(node('p','',facts.join(' · ')));
  const actions=node('div','rs-card-links');
  let tour=safeHref(h.showing,['app.tenantturner.com','www.tenantturner.com','tenantturner.com']);
  let apply=safeHref(h.apply,['sprad.twa.rentmanager.com']);
  if(tour)actions.append(link('Tour',tour));
  if(apply)actions.append(link('Apply',apply));
  actions.append(link('View details ↗',url));
  if (!comparison) {
    const b=node('button','','Compare'); b.type='button'; b.dataset.compare=h.id;
    b.setAttribute('aria-label','Compare '+h.address); b.setAttribute('aria-pressed',String(shortlist.has(h.id)));
    b.addEventListener('click',()=>{if(shortlist.has(h.id))shortlist.delete(h.id);else if(shortlist.size<3) shortlist.set(h.id,h); refreshCompare();});
    const share=node('button','','Share'); share.type='button';share.setAttribute('aria-label','Share '+h.address);
    share.addEventListener('click',async()=>{try{const href=new URL(url,location.origin).href;if(navigator.share){await navigator.share({title:h.address,url:href});}else{await navigator.clipboard.writeText(href);share.textContent='Copied';}}catch{}});
    actions.append(b,share); card.addEventListener('focusin',()=>activate(h.id));
  }
  info.append(actions);card.append(info);return card;
}
function refreshCompare() {
  const bar=$('#rs-compare-bar');
  bar.hidden=shortlist.size===0;
  $('span',bar).textContent=shortlist.size+' of 3 homes selected';
  $('[data-compare-open]',bar).disabled=shortlist.size<2;
  $$('[data-compare]').forEach(b=>{
    const selected=shortlist.has(b.dataset.compare);
    b.setAttribute('aria-pressed',String(selected));
    b.disabled=!selected&&shortlist.size>=3;
  });
}
function activate(id, showCard=false) {
  if (!id) return;
  active=id;
  $$('[data-home]').forEach(c=>c.classList.toggle('is-active',c.dataset.home===id));
  pinById.forEach((pin,key)=>pin.getElement()?.classList.toggle('is-active',key===id));
  if (showCard) {
    const c=$('[data-home="'+id+'"]');
    if(c) cards.scrollTo({left:cards.scrollLeft+c.getBoundingClientRect().left-cards.getBoundingClientRect().left-(cards.clientWidth-c.clientWidth)/2,behavior:reduceMotion.matches?'auto':'smooth'});
  }
}
function drawMap() {
  if(!map||view!=='map') return;
  map.invalidateSize();
  markers.clearLayers();pinById.clear();
  const valid=matches.filter(h=>present(h.lat)&&present(h.lng)&&Math.abs(h.lat)<=90&&Math.abs(h.lng)<=180&&(h.lat||h.lng));
  for(const home of valid){
    const marker=L.marker([home.lat,home.lng],{alt:home.address,icon:L.divIcon({className:'rs-pin',html:'<span>'+(present(home.rent)?money(home.rent):'Home')+'</span>',iconSize:[70,26],iconAnchor:[35,13]})});
    marker.on('click',()=>activate(home.id,true));marker.addTo(markers);pinById.set(home.id,marker);
  }
  if(valid.length)map.fitBounds(valid.map(h=>[h.lat,h.lng]),{padding:[36,36],maxZoom:14,animate:false});
  else map.setView([31.09,-97.38],10,{animate:false});
  const missing=matches.length-valid.length;
  $('#rs-map-message').textContent=missing?missing+' '+(missing===1?'matching home has':'matching homes have')+' no map pin; still shown below.':'';
  activate(active);
}
async function ensureMap() {
  if(mapLoading||map||mapFailed||view!=='map')return;
  mapLoading=true;
  const target=$('#rs-map');target.textContent='Loading the map…';
  try {
    L=(await import('/_next/static/chunks/leaflet-src-Ct8E_Ymf.js')).default;
    target.textContent='';
    map=L.map(target,{scrollWheelZoom:false}).setView([31.09,-97.38],10);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>{$('#rs-map-message').textContent='Map tiles are temporarily unavailable. All matching homes remain listed.';}).addTo(map);
    markers=L.layerGroup().addTo(map);drawMap();
  }catch{mapFailed=true;target.textContent='The map is unavailable. You can still browse the matching homes below.';}
  finally{mapLoading=false;}
}
function setView(next, record=true) {
  view=next;page.dataset.view=next;mapPanel.hidden=next!=='map';
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===next)));
  if(record)writeURL();
  if(view==='map'){if(map)drawMap();else ensureMap();activate(active,true);}
}
function render(record=true) {
  if(!loaded)return;
  const min=field('min').value,max=field('max').value;
  const invalid=Boolean((min && Number(min)<0)||(max && Number(max)<0)||(min&&max&&Number(min)>Number(max)));
  $('[data-price-error]').hidden=!invalid;
  $('[data-label="price"]').textContent=min&&max?money(Number(min))+'–'+money(Number(max)):min?money(Number(min))+'+':max?'Up to '+money(Number(max)):'Price range';
  $('[data-label="beds"]').textContent=[beds?beds+(field('exact').checked?' beds':'+ beds'):'',baths?baths+'+ baths':''].filter(Boolean).join(', ')||'Beds & baths';
  $('[data-label="more"]').textContent=(field('type').value||field('available').value)?'More filters ('+(Number(Boolean(field('type').value))+Number(Boolean(field('available').value)))+')':'More filters';
  $$('[data-beds]').forEach(b=>{b.setAttribute('aria-pressed',String(Number(b.dataset.beds)===beds));if(Number(b.dataset.beds))b.textContent=b.dataset.beds+(field('exact').checked?'':'+');});
  $$('[data-baths]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.baths)===baths)));
  matches=invalid?[]:filters();
  const sort=field('sort').value;
  if(sort==='price-asc'||sort==='price-desc') matches.sort((a,b)=>!present(a.rent)?Number(present(b.rent)):!present(b.rent)?-1:(sort==='price-asc'?a.rent-b.rent:b.rent-a.rent));
  if(sort==='photos')matches.sort((a,b)=>Number(Boolean(photoUrls(b).length))-Number(Boolean(photoUrls(a).length)));
  status.textContent=invalid?'Check the rent range.':matches.length?matches.length+' available '+(matches.length===1?'home':'homes'):all.length?'No homes match these filters. Try resetting them.':'No rentals are currently available.';
  cards.replaceChildren(...matches.map(h=>makeCard(h)));
  $('.rs-row-tools').hidden=matches.length<2;
  $$('[data-close]').forEach(b=>b.textContent='See '+matches.length+' '+(matches.length===1?'result':'results'));
  active=matches.some(h=>h.id===active)?active:matches[0]?.id||'';
  histogram();refreshCompare();drawMap();activate(active);
  if(record)writeURL();
}
let searchTimer, scrollTimer;
form.addEventListener('input',e=>{
  clearTimeout(searchTimer);
  if(e.target.dataset.rentSlider){
    const key=e.target.dataset.rentSlider,value=Number(e.target.value);
    const other=key==='min'?'max':'min',bound=Number(field(other).value);
    field(key).value = String(field(other).value?(key==='min'?Math.min(value,bound):Math.max(value,bound)):value);
  }
  if(e.target.name==='q')searchTimer=setTimeout(render,165);else render();
});
form.addEventListener('submit',e=>{e.preventDefault();render();});
form.addEventListener('reset',()=>{beds=0;baths=0;requestAnimationFrame(()=>{closeMenus();render();});});
$$('[data-beds]').forEach(b=>b.addEventListener('click',()=>{beds=Number(b.dataset.beds);render();}));
$$('[data-baths]').forEach(b=>b.addEventListener('click',()=>{baths=Number(b.dataset.baths);render();}));
const menus=$$('.rs-dropdown');
function closeMenus(except, focus=false){for(const d of menus)if(d!==except && d.open){d.open=false;if(focus)$('summary',d).focus();}}
menus.forEach(d=>d.addEventListener('toggle',()=>{if(d.open)closeMenus(d);}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!page.querySelector('dialog[open]'))closeMenus(null,true);});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.rs-dropdown'))closeMenus();});
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>closeMenus(null,true)));
$$('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
function step(dir) {
  const i=matches.findIndex(h=>h.id===active);
  activate(matches[Math.max(0,Math.min(matches.length-1,i+dir))]?.id,true);
}
$$('[data-step]').forEach(b=>b.addEventListener('click',()=>step(Number(b.dataset.step))));
cards.addEventListener('keydown',e=>{if(view==='map'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}});
cards.addEventListener('scroll',()=>{if(view!=='map')return;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
  const mid=cards.getBoundingClientRect().left+cards.clientWidth/2;
  const closest=$$('[data-home]').reduce((pick,c)=>{const r=c.getBoundingClientRect(),d=Math.abs((r.left+r.right)/2-mid);return !pick||d<pick.d?{c,d}:pick;},null);
  if(closest)activate(closest.c.dataset.home);
},105);},{passive:true});
const afford=$('#rs-afford'), calc=$('#rs-afford-form');
$$('[data-afford]').forEach(b=>b.addEventListener('click',()=>{opener=b.closest('.rs-dropdown')?.querySelector('summary')||b;closeMenus();budget=null;calc.reset();$('#rs-afford-result').textContent='';$('[data-afford-apply]').hidden=true;afford.showModal();}));
calc.addEventListener('submit',e=>{e.preventDefault();const income=Number(new FormData(calc).get('income'));if(!(income>0&&Number.isFinite(income)))return;
  budget=Math.floor(income*.30);$('#rs-afford-result').textContent='Estimated monthly rent: '+money(budget)+'.';$('[data-afford-apply]').hidden=false;});
$('[data-afford-apply]').addEventListener('click',()=>{if(budget===null)return;field('max').value=String(budget);if(Number(field('min').value)>budget)field('min').value='';afford.close();render();});
const compare=$('#rs-compare');
$('[data-compare-open]').addEventListener('click',e=>{opener=e.currentTarget;$('#rs-compare-content').replaceChildren(...[...shortlist.values()].map(h=>makeCard(h,true)));compare.showModal();});
$('[data-compare-clear]').addEventListener('click',()=>{shortlist.clear();refreshCompare();});
$$('dialog').forEach(d=>{$('[data-dialog-close]',d).addEventListener('click',()=>d.close());d.addEventListener('close',()=>opener?.focus());});
addEventListener('popstate',()=>{if(loaded){readURL();render(false);}});
async function load() {
  $('#rs-retry').hidden=true;status.textContent='Finding your next home…';
  cards.setAttribute('aria-busy', 'true');
  const stopLoading = beginPageLoading('Loading available homes…', { announce: false });
  try {
    const res=await fetch('/api/listings',{signal:AbortSignal.timeout(14000)});
    if(!res.ok)throw Error('Listings unavailable');
    const data=await res.json();if(!Array.isArray(data.listings))throw Error('Invalid listings');
    all=[...new Map(data.listings.filter(h=>h&&/^\d+$/.test(String(h.id))&&typeof h.address==='string'&&h.address.trim()).map(h=>[String(h.id),{...h,id:String(h.id)}])).values()];
    loaded=true;readURL();render(false);
  }catch{loaded=false;status.textContent='Current availability is temporarily unavailable.';$('#rs-retry').hidden=false;}
  finally {
    cards.removeAttribute('aria-busy');
    stopLoading();
  }
}
$('[data-retry]').addEventListener('click',load);
load();
