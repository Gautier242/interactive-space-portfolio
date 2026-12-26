/* FIGURE — the way to the detailed text of a project. The button on top, the
 * title, the summary and the figure all lead there; the link under the figure
 * opens the largest file we ship, where the browser's own "save image" works.
 */
(function () {
  const sheet = document.getElementById('detailView');

  function goToFullText() {
    const text = sheet.querySelector('.full-text');
    if (!text) return;
    const top = sheet.querySelector('.detail-header').getBoundingClientRect().bottom + 12;
    text.focus({ preventScroll: true });
    sheet.scrollBy({ top: text.getBoundingClientRect().top - top,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  sheet.addEventListener('click', e => {
    if (e.target.closest('a') || String(getSelection())) return;   // a link, or text being selected
    if (e.target.closest('#toFull, #detailTitle, #detailLead, #detailImg, #detailDesc > :not(.full-text)')) goToFullText();
  });
})();
