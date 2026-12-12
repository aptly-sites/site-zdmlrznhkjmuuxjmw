/* Native disclosures work without this enhancement. Keep desktop menus dismissible. */
document.addEventListener("pointerdown", event => {
  for (const menu of document.querySelectorAll(".company-nav-desktop[open]"))
    if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", event => {
  const menu = event.target.closest?.(".company-nav[open]");
  if (event.key !== "Escape" || !menu) return;
  event.preventDefault();
  event.stopPropagation();
  menu.open = false;
  menu.querySelector("summary").focus();
}, true);

/* Exported pages also have literal arrow glyphs, including in hydrated
   content. Change only anchor text, without replacing nodes or links. */
(() => {
  const diagonal = /\u2197[\ufe0e\ufe0f]?/g;
  const hasDiagonal = value => value.includes("\u2197");
  function rewrite(anchor) {
    if (!hasDiagonal(anchor.textContent)) return;
    const walker = document.createTreeWalker(anchor, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (hasDiagonal(node.data)) node.data = node.data.replace(diagonal, "\u203a");
    }
  }
  function start() {
    const links = "a[href]";
    const creditUrl = "https://www.getaptly.com/websites";
    const hasExportedClient = Boolean(document.getElementById("_R_"));
    function restoreFooter() {
      const footer = document.querySelector(".footer");
      const footerLinks = footer?.querySelector(".footer-legal > div:first-child");
      if (footerLinks && !footerLinks.querySelector(`a[href="${creditUrl}"]`)) {
        const credit = document.createElement("a");
        credit.href = creditUrl;
        credit.textContent = "Website designed by Aptly";
        footerLinks.append(credit);
      }

      const affiliations = footer?.querySelector(".footer-affiliations");
      if (!affiliations || affiliations.querySelector(".footer-equal-housing")) return;
      const housing = [...footer.querySelectorAll(".footer-bottom > span")].find(
        item => item.textContent.trim() === "Equal Housing Opportunity"
      );
      if (!housing) return;
      housing.classList.add("footer-equal-housing");
      affiliations.append(housing);
    }
    const collect = (node, found) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (hasDiagonal(node.data)) {
          const link = node.parentElement?.closest(links);
          if (link) found.add(link);
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || !hasDiagonal(node.textContent)) return;
      const link = node.closest(links);
      if (link) found.add(link);
      else for (const item of node.querySelectorAll(links)) found.add(item);
    };
    document.querySelectorAll(links).forEach(rewrite);
    // The legacy client can replace the static footer when it hydrates.
    if (hasExportedClient) restoreFooter();
    new MutationObserver(records => {
      const found = new Set();
      for (const record of records) {
        if (record.type === "characterData") collect(record.target, found);
        else for (const child of record.addedNodes) collect(child, found);
      }
      for (const link of found) rewrite(link);
      if (hasExportedClient) restoreFooter();
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  // Let the older exported client hydrate its original text first.
  if (document.readyState === "complete" || !document.getElementById("_R_")) start();
  else window.addEventListener("load", start, { once: true });
})();
