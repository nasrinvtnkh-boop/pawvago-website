/* Dashboard only: the trip builder's documents block (checklist, "Before you book", official sources)
   moves from the journey preview panel into the "Documents" part of the trip panel further down.
   The panel then keeps only the flight distance. Nodes are moved, not copied, so the checklist's
   ticks and progress keep working. Visitors on the homepage are not affected (no slot there). */
(() => {
  let pack = null, timer;
  function relocate() {
    const results = document.querySelector('#pvTripBuilderSlot #pvj-results');
    const slot = document.getElementById('pvModeDocsSlot');
    if (!results || !slot) return;
    if (!results.querySelector(':scope > #pvj-air-box')) return; // train and road keep their panel as before
    const fresh = results.querySelector(':scope > .pvj-doc-pack');
    if (fresh) pack = fresh;
    if (pack && pack.parentElement !== slot) slot.replaceChildren(pack);
  }
  const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(relocate, 60); });
  const start = () => { observer.observe(document.body, {childList: true, subtree: true}); relocate(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
