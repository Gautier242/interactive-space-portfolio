/* LAYOUT — full screen for the map, and the width of the reading panel.
 * Desktop only: the phone stacks the panels and has its own split stops.
 */
(function () {
  if (document.documentElement.classList.contains('mobile-device')) return;

  const left = document.getElementById('leftPanel');
  if (!left) return;

  const ICON_FULL = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>';
  const ICON_EXIT = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/></svg>';
  const box = document.createElement('div');
  box.className = 'map-layout';
  box.innerHTML = '<button type="button" class="map-btn map-full"></button>';
  const view = left.querySelector('.view-switch');   // framing.js
  if (view) box.appendChild(view);
  left.appendChild(box);
  const full = box.querySelector('.map-full');

  function syncFull() {
    const on = document.fullscreenElement === left;
    full.innerHTML = (on ? ICON_EXIT : ICON_FULL) + '<span>' + (on ? 'Exit full screen' : 'Full screen') + '</span>';
    full.title = on ? 'Back to the map and the reading panel (Esc)' : 'Show the solar system on the whole screen';
    full.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  }
  syncFull();
  full.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (left.requestFullscreen) left.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    syncFull();
    if (typeof onWindowResize === 'function') onWindowResize();
  });
  // no Fullscreen API (older Safari on a desktop): no button
  if (!left.requestFullscreen) full.hidden = true;

  // ---- the reading panel: drag its edge, or read over the whole window -----
  const root = document.documentElement, panel = document.querySelector('.right');
  const KEY = 'panelWidth';           // % of the window
  let share = NaN;
  try { share = parseFloat(localStorage.getItem(KEY)); } catch (_) {}
  const grip = document.createElement('div');
  grip.className = 'panel-grip';
  grip.tabIndex = 0;
  grip.title = 'Drag to resize. Double-click to reset.';
  Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Width of the projects panel', 'aria-valuemin': 20, 'aria-valuemax': 80 })
    .forEach(([k, v]) => grip.setAttribute(k, v));
  panel.after(grip);
  const measured = () => panel.getBoundingClientRect().width / innerWidth * 100;
  function setShare(v, keep) {
    share = Math.min(80, Math.max(20, v));
    if (share) root.style.setProperty('--user-w', share + 'vw');
    else root.style.removeProperty('--user-w');
    grip.setAttribute('aria-valuenow', Math.round(share || 54));
    if (keep) try { share ? localStorage.setItem(KEY, share) : localStorage.removeItem(KEY); } catch (_) {}
  }
  setShare(share);

  // ---- fold the panel away: its arrow, then a button or the bar to reopen ----
  const button = (cls, text, html) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.title = text; b.setAttribute('aria-label', text); b.innerHTML = html;
    return b;
  };
  const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const folder = button('panel-fold', 'Hide the projects, show the solar system alone', ARROW);
  const opener = button('panel-open', 'Show the projects', ARROW + '<span>Projects</span>');
  document.querySelector('.section-title').prepend(folder);
  panel.before(opener);
  const folded = () => root.classList.contains('panel-folded');
  const fold = on => root.classList.toggle('panel-folded', on);   // showDetail() unfolds too
  folder.addEventListener('click', () => { setWide(false); fold(true); opener.focus(); });
  opener.addEventListener('click', () => { fold(false); folder.focus(); });

  let from = null;                    // pointer x and share where the drag began
  grip.addEventListener('pointerdown', e => {
    if (e.button) return;
    grip.setPointerCapture(e.pointerId);
    from = [e.clientX, measured()];
    root.classList.add('sizing');
  });
  grip.addEventListener('pointermove', e => {
    if (!from || e.clientX === from[0]) return;
    fold(false);
    setShare(from[1] + (from[0] - e.clientX) / innerWidth * 100);
  });
  grip.addEventListener('lostpointercapture', e => {
    fold(false);                      // a plain click reopens it
    if (from && e.clientX !== from[0]) setShare(measured(), true);   // what the window really allowed
    from = null;
    root.classList.remove('sizing');
  });
  grip.addEventListener('dblclick', () => setShare(NaN, true));
  grip.addEventListener('keydown', e => {
    const step = { ArrowLeft: 4, ArrowRight: -4 }[e.key];
    if (!step) return;
    e.preventDefault(); e.stopPropagation();
    if (folded()) return fold(step < 0);
    setShare((share || measured()) + step, true);
  });

  // ---- the button bar: drag it by its dots to any free place on the map -----
  const bar = document.querySelector('.controls'), BAR = 'barPlace';
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'bar-grip';
  handle.title = 'Drag to move this bar. Double-click to put it back.';
  handle.setAttribute('aria-label', 'Move this bar with the arrow keys');
  handle.innerHTML = '<svg width="10" height="16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="2" cy="14" r="1.5"/><circle cx="8" cy="14" r="1.5"/></svg>';
  bar.prepend(handle);
  let spot = [.5, 0];                // fractions of the free map: 0 left/bottom, 1 right/top
  function setPlace(x, y, keep) {
    spot = [x, y].map(v => Math.min(1, Math.max(0, v)));
    bar.style.setProperty('--bar-x', spot[0]);
    bar.style.setProperty('--bar-y', spot[1]);
    bar.classList.toggle('at-top', spot[1] > .5);
    if (keep) try { localStorage.setItem(BAR, spot.join()); } catch (_) {}
  }
  try {
    const kept = (localStorage.getItem(BAR) || '').split(',').map(parseFloat);
    if (kept.length === 2 && kept.every(isFinite)) setPlace(...kept);
  } catch (_) {}
  // How far the bar can travel, measured from the stylesheet's own limits.
  function travel() {
    const now = spot, at = (x, y) => { setPlace(x, y); return bar.getBoundingClientRect(); };
    const a = at(0, 0), b = at(1, 1);
    setPlace(...now);
    return [Math.max(1, b.left - a.left), Math.max(1, a.top - b.top)];
  }
  let grab = null;
  handle.addEventListener('pointerdown', e => {
    if (e.button) return;
    handle.setPointerCapture(e.pointerId);
    grab = { x: e.clientX, y: e.clientY, spot, room: travel() };
  });
  handle.addEventListener('pointermove', e => {
    if (grab) setPlace(grab.spot[0] + (e.clientX - grab.x) / grab.room[0], grab.spot[1] + (grab.y - e.clientY) / grab.room[1]);
  });
  handle.addEventListener('lostpointercapture', () => { grab = null; setPlace(...spot, true); });
  handle.addEventListener('dblclick', () => setPlace(.5, 0, true));
  handle.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key];
    if (!step) return;
    e.preventDefault(); e.stopPropagation();
    const room = travel();
    setPlace(spot[0] + step[0] / room[0], spot[1] + step[1] / room[1], true);
  });

  // ---- the list and a project share one choice: beside the map, or over it ---
  const wides = [['.section-title', 'list-wide'], ['.detail-header', 'detail-wide']].map(([row, cls]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wide-btn ' + cls;
    b.addEventListener('click', () => setWide(!root.classList.contains('read-wide')));
    document.querySelector(row + ' .text-size-controls').before(b);
    return b;
  });
  function setWide(on) {
    root.classList.toggle('read-wide', on);
    for (const b of wides) {
      b.textContent = on ? 'Show solar system' : 'Expand';
      b.title = on ? 'Back to the solar system beside the text' : 'Read over the whole window';
    }
  }
  setWide(false);

  // ---- full screen keeps the portfolio in view ------------------------------
  // With the reading panel gone, hovering a body that holds a project shows
  // a small card beside the pointer: its figure, title and one line. Only a
  // click on the card leaves full screen and opens the project; a click on
  // the body itself selects it and flies there as usual, in full screen, with
  // its project opened unseen behind. A quiet signature sits bottom left,
  // like a video's credit.
  const isFull = () => document.fullscreenElement === left;
  const pubsFor = name => (typeof PUBS !== 'undefined' ? PUBS : []).filter(p => p.body === name);
  const short = t => {
    const s = String(t || '').replace(/<[^>]+>/g, '');
    return s.length <= 120 ? s : s.slice(0, s.lastIndexOf(' ', 117)) + '…';
  };

  const sig = document.createElement('div');
  sig.className = 'fs-sign';
  sig.innerHTML = '<b>Gautier Bardi de Fourtou</b> · AI for space exploration · ' +
    (typeof PUBS !== 'undefined' ? PUBS.length : '') + ' projects on this map';
  left.appendChild(sig);

  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'fs-card';
  card.hidden = true;
  left.appendChild(card);
  let shown = null;   // the publication on the card

  // Hover intent. The card opens beside the OBJECT after a short dwell, never
  // under the pointer, so a click on the object stays a click on the object.
  // It stays while the pointer is on the object, on the card, or on its way
  // between them, and goes GRACE ms after it is on neither. Resting on the
  // object IGNORED ms without going to the card reads as "not for me": the
  // card fades and stays away until the pointer leaves the object and
  // comes back.
  const DWELL = 150, GRACE = 350, IGNORED = 3000;
  let over;             // object with a project under the pointer (null: none)
  let snoozed = null;   // object whose card was ignored
  let onCard = false, tDwell = 0, tHide = 0, tIgnore = 0, tFade = 0;
  const ptr = [0, 0];   // pointer, panel px

  function fillCard(name) {
    const list = pubsFor(name), pub = list[0];
    shown = pub;
    card.innerHTML =
      '<img src="' + pub.img + '" srcset="' + (window.imgSrcset ? window.imgSrcset(pub.img) : '') + '" sizes="132px" alt="">' +
      '<span class="fs-txt"><b>' + pub.title + '</b><span>' + short(pub.summary || pub.desc) + '</span>' +
      '<em>' + (list.length > 1 ? list.length + ' projects here · ' : '') + 'Click to read the project →</em></span>';
  }

  // Beside the object, on the side with room; beside the pointer when the
  // object is too big for that; never under the pointer. Placed once: a card
  // that rode with Starship's hops slid away from the pointer on its way.
  function place() {
    const at = window.__objReadout.where(shown.body);
    if (!at) return;
    const w = card.offsetWidth, h = card.offsetHeight, W = left.clientWidth, H = left.clientHeight;
    let x = at.x1 + 18;
    if (x + w > W - 12) x = at.x0 - 18 - w;
    if (x < 12) x = ptr[0] + 28 + w > W - 12 ? ptr[0] - 28 - w : ptr[0] + 28;
    x = Math.min(Math.max(12, x), W - w - 12);
    let y = Math.min(Math.max(12, (at.y0 + at.y1) / 2 - h / 2), H - h - 12);
    if (ptr[0] >= x - 8 && ptr[0] <= x + w + 8 && ptr[1] >= y - 8 && ptr[1] <= y + h + 8) {
      y = ptr[1] + 28 + h > H - 12 ? ptr[1] - 28 - h : ptr[1] + 28;
    }
    card.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }

  function showCard(name) {
    clearTimeout(tFade);
    card.classList.remove('fs-fade');
    card.hidden = false;
    if (!shown || shown.body !== name) { fillCard(name); place(); }
    armIgnore();
  }
  function hideCard() {
    [tDwell, tHide, tIgnore, tFade].forEach(clearTimeout);
    card.hidden = true; card.classList.remove('fs-fade');
    shown = null; onCard = false;
  }
  function hideSoon() { clearTimeout(tHide); tHide = setTimeout(hideCard, GRACE); }
  function armIgnore() {
    clearTimeout(tIgnore);
    tIgnore = setTimeout(() => {
      if (onCard || !shown || over !== shown.body) return;
      snoozed = over;
      card.classList.add('fs-fade');
      tFade = setTimeout(hideCard, 300);
    }, IGNORED);
  }

  left.addEventListener('pointermove', e => {
    if (!isFull() || !window.__objReadout || !window.__objReadout.pick) return;
    if (card.contains(e.target)) return;
    const r = left.getBoundingClientRect();
    ptr[0] = e.clientX - r.left; ptr[1] = e.clientY - r.top;
    let n = window.__objReadout.pick((ptr[0] / r.width) * 2 - 1, -(ptr[1] / r.height) * 2 + 1);
    if (n && !pubsFor(n).length) n = null;
    if (n === over) return;
    if (over && over === snoozed) snoozed = null;    // left it: it may come back
    over = n;
    clearTimeout(tDwell); clearTimeout(tIgnore);
    if (!n || n === snoozed) { if (shown) hideSoon(); return; }
    if (shown && shown.body === n) { clearTimeout(tHide); armIgnore(); return; }
    tDwell = setTimeout(() => { if (over === n) { clearTimeout(tHide); showCard(n); } }, DWELL);
  });
  card.addEventListener('pointerenter', () => {
    onCard = true; over = undefined;                  // re-read on the way out
    clearTimeout(tHide); clearTimeout(tIgnore); clearTimeout(tFade);
    card.classList.remove('fs-fade');
  });
  card.addEventListener('pointerleave', () => { onCard = false; hideSoon(); });
  left.addEventListener('pointerleave', hideCard);
  // a click on the map flies the camera: the card would be left pointing at
  // where the object was. Close it; the dwell starts again from here.
  left.addEventListener('pointerdown', e => {
    if (card.contains(e.target)) return;
    hideCard(); over = undefined;
  });

  // open the project the way a list click does (detail view + flight). On the
  // Moon a list click would leave the Moon world (app.js), so there it opens
  // the project the way a click on the Moon object does, staying put.
  function openPub(pub) {
    const go = () => {
      if (typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive && typeof showDetail === 'function') {
        showDetail(pub);
        if (typeof highlightPublication === 'function') highlightPublication(pub.body);
        return;
      }
      const el = document.querySelector('.pub-card[data-id="' + pub.id + '"]');
      if (el) el.click();
      else if (typeof showDetail === 'function') showDetail(pub);
    };
    if (isFull()) {
      viaCard = true;
      document.addEventListener('fullscreenchange', () => setTimeout(go, 60), { once: true });
      document.exitFullscreen();
    } else go();
  }
  card.addEventListener('click', e => { e.stopPropagation(); if (shown) openPub(shown); });

  // Leaving full screen on the Moon by any other way than a card shows the
  // Moon's own paper (ESA, body Moon), the one entering the Moon selects:
  // clicks on Starship or LRO in full screen may have opened theirs behind.
  // The Moon itself is never offered as a card there: it is the ground.
  let viaCard = false;
  document.addEventListener('fullscreenchange', () => {
    if (isFull()) return;
    hideCard();
    const moonPub = typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive && !viaCard &&
                    pubsFor('Moon')[0];
    viaCard = false;
    if (moonPub && typeof showDetail === 'function') {
      showDetail(moonPub);
      if (typeof highlightPublication === 'function') highlightPublication('Moon');
    }
  });
})();
