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
