const locations={temple:{point:[31.111259,-97.353610],label:"Temple StoreMore"},belton:{point:[31.099429,-97.515763],label:"Double D Boat & Mini Storage"}};
const target=document.getElementById("storage-map");
const status=document.getElementById("storage-map-status");
const buttons=[...document.querySelectorAll("[data-location]")];
const cards=Object.fromEntries(Object.keys(locations).map(key=>[key,document.getElementById("storage-"+key)]));
const markers={};
try {
  const {default:L}=await import("/_next/static/chunks/leaflet-src-Ct8E_Ymf.js");
  target.replaceChildren();
  const map=L.map(target,{scrollWheelZoom:false}).fitBounds(Object.values(locations).map(x=>x.point),{padding:[45,45],maxZoom:13});
  let tileFailed=false;
  const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
  tiles.on("tileerror",()=>{
    tileFailed=true;
    if(!Object.values(markers).some(marker=>marker.isPopupOpen())) status.textContent="Map tiles are unavailable. Addresses and directions are still on the location cards.";
  }).addTo(map);
  function select(key,fromCard){
    const place=locations[key];
    for(const k of Object.keys(locations)){
      const on=k===key;
      cards[k].classList.toggle("is-active",on);
      markers[k].getElement()?.classList.toggle("is-active",on);
      buttons.find(button=>button.dataset.location===k)?.setAttribute("aria-pressed",String(on));
    }
    status.textContent=place.label+" selected."+(tileFailed?" Use the card for driving directions.":"");
    if(fromCard) {
      if(window.matchMedia("(max-width: 760px)").matches) target.scrollIntoView({behavior:"instant",block:"center"});
      map.panTo(place.point,{animate:false});
      markers[key].openPopup();
    }
  }
  for(const [key,place] of Object.entries(locations)){
    const popup=document.createElement("div");
    const title=document.createElement("strong");
    title.textContent=place.label;
    const link=document.createElement("a");
    link.href="#storage-"+key;
    link.textContent="View location details";
    popup.append(title,document.createElement("br"),link);
    markers[key]=L.marker(place.point,{title:place.label,alt:"Show "+place.label,icon:L.divIcon({className:"ll-storage-marker",iconSize:[26,26],iconAnchor:[13,13],popupAnchor:[0,-13]})}).addTo(map).bindPopup(popup);
    markers[key].on("click",()=>select(key,false));
  }
  for(const button of buttons){
    button.hidden=false;
    button.addEventListener("click",()=>select(button.dataset.location,true));
  }
}catch{
  target.replaceChildren(Object.assign(document.createElement("p"),{textContent:"The map could not load. Use the location cards for addresses and directions."}));
  status.textContent="";
}
