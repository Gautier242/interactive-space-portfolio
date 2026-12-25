/* FIGURE — the figure of a project could not be opened or saved, although it
 * is the whole point of a publication card. Clicking it opens the largest
 * file we ship in a new tab, where every browser's own "save image" works:
 * no lightbox to build or maintain.
 */
(function () {
  var img = document.getElementById('detailImg');
  if (!img) return;

  // srcset picks a variant to fit the panel; the -1000 file is the largest
  // we ship, so ask for that one explicitly rather than whatever was chosen.
  function fullSrc() {
    var s = img.currentSrc || img.src || '';
    return s.replace(/-(?:400|640)\.webp$/, '-1000.webp');
  }
  img.style.cursor = 'zoom-in';
  img.setAttribute('title', 'Open the figure full size');
  img.addEventListener('click', function (e) {
    e.stopPropagation();
    var u = fullSrc();
    if (u) window.open(u, '_blank', 'noopener');
  });

})();
