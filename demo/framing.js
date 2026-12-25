/* OPENING SHOT — sunrise over the Earth.
 * The camera hangs just behind the Earth, on its night side, looking back at
 * the Sun: a huge crescent in the foreground, the other planets far beyond.
 * It travels with the Earth so the composition holds, with a slow sway that
 * surrenders the moment the visitor touches anything. Zooming out from here
 * leads to the whole system.
 */
(function () {
  const panel = document.getElementById('leftPanel');
  if (!panel || typeof camera === 'undefined') return;

  // Where everything stands when the curtain rises (radians, added to the
  // Earth's own angle for the planets). Random positions used to put a
  // different planet in the way on every visit.
  const EARTH = 1.1;
  const CAST = { Mercury: 2.5, Venus: 2.75, Mars: 3.5, Jupiter: 2.86, Saturn: 3.36, Uranus: 3.05, Neptune: 2.7 };
  bodies.Earth.angle = EARTH;
  Object.keys(CAST).forEach(n => { if (bodies[n]) bodies[n].angle = EARTH + CAST[n]; });
  // satellites run at a multiple of their angle (app.js: Moon x8, ISS x12)
  if (bodies.Moon) bodies.Moon.angle = (EARTH + 1.9) / 8;
  if (bodies.ISS) bodies.ISS.angle = (EARTH - 1.2) / 12;

  // Camera relative to the Earth, in scene units: away from the Sun,
  // sideways, up; then the point looked at, on the same axes.
  const TALL = { out: 21, side: 5.5, up: 7.5, aimOut: -60, aimSide: 0, aimUp: 3 };
  const WIDE = { out: 17, side: 9, up: 6, aimOut: -60, aimSide: 8, aimUp: 3 };

  const e = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), aim = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let sway = 0;
  function place() {
    const b = bodies.Earth;
    out.set(Math.cos(b.angle), 0, Math.sin(b.angle));
    side.crossVectors(UP, out);
    e.copy(out).multiplyScalar(b.orbit);
    const s = panel.clientHeight > panel.clientWidth ? TALL : WIDE;
    camera.position.copy(e).addScaledVector(out, s.out).addScaledVector(side, s.side + Math.sin(sway) * 1.2).addScaledVector(UP, s.up + Math.sin(sway * 0.7) * 0.5);
    aim.copy(e).addScaledVector(out, s.aimOut).addScaledVector(side, s.aimSide).addScaledVector(UP, s.aimUp);
    camera.lookAt(aim);
  }
  place();

  // Motion on arrival reads as "alive"; motion that fights your input reads
  // as broken. So the shot stops permanently on the first real interaction.
  let directing = true;
  const EVENTS = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  const stop = () => {
    if (document.querySelector('.wel-backdrop')) return;   // closing the welcome card is not steering
    directing = false;
    EVENTS.forEach(t => window.removeEventListener(t, stop, true));
  };
  EVENTS.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const turn = new THREE.Quaternion();
  let last = performance.now(), lastAngle = bodies.Earth.angle;
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, ((now || performance.now()) - last) / 1000);
    last = now || performance.now();
    const moved = bodies.Earth.angle - lastAngle;
    lastAngle = bodies.Earth.angle;
    if (window.__tourDriving) return;
    if (directing) {
      if (!still) sway += dt * 0.09;
      place();
      return;
    }
    // Once the visitor drives, keep carrying them along with the Earth while
    // they are near it, and let go progressively as they pull back.
    const w = 1 - THREE.MathUtils.smoothstep(camera.position.length(), 160, 320);
    if (!moved || w <= 0) return;
    turn.setFromAxisAngle(UP, -moved * w);
    camera.position.applyQuaternion(turn);
    camera.quaternion.premultiply(turn);
  })();

  // Lets the publication flights (camera.js) take the camera without this
  // loop fighting them, and give it back afterwards.
  window.__framing = {
    get opening() { return directing && !window.__tourDriving; },   // reticles.js: no brackets on the opening shot
    suspend() { window.__tourDriving = true; },
    resume() { window.__tourDriving = false; },
    place,
  };
})();
