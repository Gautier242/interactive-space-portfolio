/* FIGURE — the way to the detailed text of a project. The button on top, the
 * title, the summary and the figure all lead there; the link under the figure
 * opens the largest file we ship, where the browser's own "save image" works.
 * A project with `steps` tells its figure picture by picture: it plays by
 * itself until the reader picks a step or presses Pause.
 */
(function () {
  const sheet = document.getElementById('detailView');

  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function bringUp(el) {
    const top = sheet.querySelector('.detail-header').getBoundingClientRect().bottom + 12;
    sheet.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: still.matches ? 'auto' : 'smooth' });
  }
  function goToFullText() {
    const text = sheet.querySelector('.full-text');
    if (!text) return;
    text.focus({ preventScroll: true });
    bringUp(text);
  }

  sheet.addEventListener('click', e => {
    if (e.target.closest('a') || String(getSelection())) return;   // a link, or text being selected
    if (e.target.closest('#toFull, #detailTitle, #detailLead, #detailImg, #detailDesc > :not(.full-text)')) goToFullText();
  });

  const STEP_MS = 5000;
  const img = document.getElementById('detailImg'), box = document.getElementById('figSteps');
  let timer = 0, turn = 0;

  window.figureSteps = function (item) {
    clearInterval(timer);
    turn++;                         // a picture still loading for the last project is dropped
    img.parentElement.style.background = '';
    box.hidden = !item.steps;
    box.innerHTML = '';
    if (!item.steps) return;

    box.innerHTML = '<div class="row"><button type="button" class="play"></button>'
      + item.steps.map(([, label], i) => `<button type="button" aria-pressed="false">${i + 1}. ${label}</button>`).join('')
      + '</div><p></p>';
    const [play, ...buttons] = box.querySelectorAll('button'), text = box.querySelector('p');
    item.steps.forEach(([src]) => { new Image().src = src; });
    let at = 0;

    async function show(i, fade = true) {
      const mine = ++turn, [src, label, says] = item.steps[at = i];
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
      text.textContent = says;
      document.getElementById('figFull').href = src;
      const next = new Image();
      next.src = src;
      await next.decode().catch(() => {});
      if (mine !== turn) return;
      // the last picture stays behind while the next one fades in over it
      if (fade) img.parentElement.style.background = `url("${img.currentSrc}") center / contain no-repeat`;
      img.srcset = '';
      img.src = src;
      img.alt = `${label}: ${says}`;
      if (fade && !still.matches) img.animate({ opacity: [0, 1] }, 700);
    }
    function run(on) {
      clearInterval(timer);
      timer = on ? setInterval(() => sheet.classList.contains('active') ? show((at + 1) % item.steps.length) : run(false), STEP_MS) : 0;
      play.textContent = on ? 'Pause' : 'Play';
      text.setAttribute('aria-live', on ? 'off' : 'polite');
    }
    play.onclick = () => run(!timer);
    buttons.forEach((b, i) => { b.onclick = () => {
      run(false);
      show(i);
      if (img.getBoundingClientRect().bottom > sheet.getBoundingClientRect().bottom) bringUp(box);
    }; });
    show(0, false);
    run(!still.matches);
  };
})();
