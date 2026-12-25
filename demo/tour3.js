/* HOW TO EXPLORE — a labelled button that opens a short text legend.
 *
 * This used to launch a guided demo that drove the real camera. It read as
 * lag: its zoom was 18 instant camera jumps (the wheel handler applies the
 * whole step in one event) and the toolbar step fired nine actions in 15.8 s.
 * Text cannot stutter, so the demo is gone and the original legend
 * (#legendText, index.html) is back, shortened.
 *
 * The rover tour (rover-tour.js) still reuses the .t3-* pill styles.
 */
(function () {
  const panel = document.getElementById('leftPanel');
  if (!panel) return;
  const legend = document.getElementById('legendText');

  // labelled help affordance: a bare "?" was not readable as "show me how"
  const replay = document.createElement('button');
  replay.className = 't3-replay show';
  replay.type = 'button';
  replay.setAttribute('aria-controls', 'legendText');
  replay.innerHTML =
    `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"
       stroke-linecap="round" stroke-linejoin="round">
       <circle cx="9" cy="9" r="7.2"/><path d="M9 12.6v.01"/>
       <path d="M6.9 6.7a2.2 2.2 0 1 1 2.3 2.6v.9"/></svg>
     <span>How to explore</span>`;
  panel.appendChild(replay);

  // The help button follows the context: driving VIPER needs driving help,
  // not the solar-system legend.
  const replayLabel = replay.querySelector('span');
  function inRover() {
    return typeof roverPOVMode !== 'undefined' && roverPOVMode &&
           typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive;
  }
  // shiftScene's state; declared before syncHelp, whose first call is immediate
  let shift = 0, lastKey = '';
  (function syncHelp() {
    requestAnimationFrame(syncHelp);
    const want = inRover() ? 'How to drive' : 'How to explore';
    if (replayLabel.textContent !== want) replayLabel.textContent = want;
    if (legend) replay.setAttribute('aria-expanded', legend.classList.contains('active'));
    shiftScene();
  })();

  // While the legend is open it covers the top of the map, and with it the
  // top of the Sun's neighbourhood. Slide the rendered picture down so the
  // middle of the scene moves a third of the way towards the middle of the
  // space left between the legend's bottom edge and the bottom of the map. This is the camera's view
  // offset, a pure screen-space shift: the camera does not move, so follow,
  // zoom and framing are untouched, and picking stays right because the
  // offset is part of the projection the raycaster reads. Eased in and out.
  // Desktop only (phones never show this legend); not on the Moon view,
  // which renders with its own camera.
  function shiftScene() {
    if (typeof camera === 'undefined' || !legend) return;
    const onMoon = typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive;
    const w = panel.clientWidth, h = panel.clientHeight;
    let want = 0;
    if (legend.classList.contains('active') && !onMoon && h) {
      const below = legend.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      // a third of the way to centring the scene in the free space: enough
      // to clear the Sun from under the legend, while the map stays put
      want = Math.max(0, Math.min(h * 0.3, below / 2)) / 3;
    }
    shift += (want - shift) * 0.12;
    if (Math.abs(want - shift) < 0.3) shift = want;
    const key = shift ? `${w}x${h}@${shift.toFixed(1)}` : '';
    if (key === lastKey) return;
    lastKey = key;
    sceneShift = shift;
    fitCameras();
  }

  replay.addEventListener('click', e => {
    e.stopPropagation();
    if (inRover()) {
      if (typeof window.restartRoverTour === 'function') window.restartRoverTour();
      return;
    }
    if (typeof toggleHelp === 'function') toggleHelp();
  });

  // The legend no longer opens by itself: the welcome card (welcome.js)
  // greets the visitor, then makes this button pulse until it is used.
})();
