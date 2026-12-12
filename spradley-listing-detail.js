/* Progressive enhancement: photo links still point directly to the source images without a dialog. */
(() => {
  let state;
  const isUnmodified = (event) => !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  function init(gallery, lightbox) {
    const items = [...gallery.querySelectorAll("[data-listing-photo]")];
    const image = lightbox.querySelector("[data-listing-enlarged]");
    const count = lightbox.querySelector("[data-listing-photo-count]");
    let index = 0, source, tile, touchStart;
    function show(next) {
      index = (next + items.length) % items.length;
      const link = items[index];
      image.src = link.href;
      image.alt = link.querySelector("img").alt;
      count.textContent = "Photo " + (index + 1) + " of " + items.length;
    }
    gallery.addEventListener("close", () => source?.focus({preventScroll:true}));
    lightbox.addEventListener("close", () => {
      image.removeAttribute("src");
      tile?.focus({preventScroll:true});
    });
    lightbox.addEventListener("keydown", event => {
      if (items.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      show(index + (event.key === "ArrowLeft" ? -1 : 1));
    });
    image.addEventListener("touchstart", e => {touchStart=e.changedTouches[0]?.clientX}, {passive:true});
    image.addEventListener("touchend", e => {
      const distance=(e.changedTouches[0]?.clientX ?? touchStart)-touchStart;
      if(items.length>1 && Math.abs(distance)>55) show(index+(distance<0?1:-1));
      touchStart=undefined;
    },{passive:true});
    return {gallery,lightbox,show,
      open(trigger){source=trigger;gallery.showModal();gallery.querySelector("[data-close-listing-gallery]").focus();},
      enlarge(link){tile=link;show(Number(link.dataset.listingPhoto));lightbox.showModal();lightbox.querySelector("[data-close-listing-lightbox]").focus();},
      previous(){show(index-1);},next(){show(index+1);}
    };
  }
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !state) return;
    const dialog = state.lightbox.open ? state.lightbox : state.gallery.open ? state.gallery : null;
    if (!dialog) return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  }, true);
  document.addEventListener("click", event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger=target.closest("[data-open-listing-gallery]");
    if (trigger && isUnmodified(event)) {
      const main=trigger.closest(".sp-listing-detail");
      const gallery=main?.querySelector("[data-listing-gallery]");
      const lightbox=main?.querySelector("[data-listing-lightbox]");
      if (!gallery?.showModal || !lightbox?.showModal) return;
      if (state?.gallery!==gallery) state=init(gallery,lightbox);
      event.preventDefault();
      if (!gallery.open) state.open(trigger);
      return;
    }
    if (!state) return;
    const link=target.closest("[data-listing-photo]");
    if (link && state.gallery.contains(link) && isUnmodified(event)) {
      event.preventDefault();if(!state.lightbox.open)state.enlarge(link);
    } else if(target.closest("[data-close-listing-gallery]") || target===state.gallery) state.gallery.close();
    else if(target.closest("[data-close-listing-lightbox]") || target===state.lightbox) state.lightbox.close();
    else if(target.closest("[data-listing-prev]")) state.previous();
    else if(target.closest("[data-listing-next]")) state.next();
  });
})();
