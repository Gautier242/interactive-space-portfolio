/* OPENING SHOT — sunrise over the Earth.
 * The camera hangs just behind the Earth, on its night side, looking back at
 * the Sun: a huge crescent in the foreground, the other planets far beyond.
 * The Sun starts hidden and rises once the welcome card is closed. The shot
 * travels with the Earth, then sways slowly, and surrenders the moment the
 * visitor touches the 3D view. Zooming out from here
 * leads to the whole system.
 */
(function () {
  const panel = document.getElementById('leftPanel');
  if (!panel || typeof camera === 'undefined') return;

  // Where everything stands when the curtain rises (radians, added to the
  // Earth's own angle for the planets). Random positions used to put a
  // different planet in the way on every visit.
  const EARTH = 1.1;
  const CAST = { Mercury: 1.05, Venus: 0.9, Mars: 3.95, Jupiter: 2.2, Saturn: 4.6, Uranus: 2.6, Neptune: 5.9 };
  bodies.Earth.angle = EARTH;
  Object.keys(CAST).forEach(n => { if (bodies[n]) bodies[n].angle = EARTH + CAST[n]; });
  // moons and the ISS run at three times their angle (app.js moonSpeed)
  if (bodies.Moon) bodies.Moon.angle = (EARTH + 1.9) / 3;
  if (bodies.ISS) bodies.ISS.angle = (EARTH - 1.2) / 3;

  // Camera around the Earth, `dist` from its centre. `from` and `to` are its
  // angle off the Sun's axis: at `from` the Earth hides the Sun, at `to` it has
  // risen. `lean` is how far that swing goes sideways rather than up. The point
  // looked at is far beyond, on the Sun's side: outwards, sideways, up.
  const TALL = { dist: 15, from: 19, to: 33, lean: 25, aimOut: -60, aimSide: 0, aimUp: 0 };
  const WIDE = { dist: 13, from: 25, to: 38.5, lean: 48, aimOut: -60, aimSide: 6, aimUp: 0 };
  const RISE = 16;   // seconds
  const RAD = Math.PI / 180;

  const e = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), aim = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const welcoming = () => !!document.querySelector('.wel-backdrop');
  let sway = 0, rise = still ? 1 : 0;   // rise: 0 night, 1 the Sun is up
  function place() {
    const b = bodies.Earth;
    out.set(Math.cos(b.angle), 0, Math.sin(b.angle));
    side.crossVectors(UP, out);
    e.copy(out).multiplyScalar(b.orbit);
    const s = panel.clientHeight > panel.clientWidth ? TALL : WIDE;
    const swing = (s.from + (s.to - s.from) * (1 - Math.pow(1 - rise, 2.2)) + Math.sin(sway) * 1.2) * RAD;
    const off = s.dist * Math.sin(swing);
    camera.position.copy(e).addScaledVector(out, s.dist * Math.cos(swing))
      .addScaledVector(side, off * Math.sin(s.lean * RAD)).addScaledVector(UP, off * Math.cos(s.lean * RAD));
    aim.copy(e).addScaledVector(out, s.aimOut).addScaledVector(side, s.aimSide).addScaledVector(UP, s.aimUp);
    camera.lookAt(aim);
  }
  place();

  // Motion on arrival reads as "alive"; motion that fights your input reads
  // as broken. So the shot stops permanently on the first real interaction.
  let directing = true;
  const EVENTS = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  const stop = ev => {
    if (welcoming()) return;   // closing the welcome card is not steering
    if (ev.type !== 'keydown' && !panel.contains(ev.target)) return;   // nor is scrolling the projects
    if (ev.target.closest && ev.target.closest('.t3-replay, .m-help, .obj-toggle, .map-layout')) return;   // nor reading the help
    directing = false;
    EVENTS.forEach(t => window.removeEventListener(t, stop, true));
  };
  EVENTS.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
  const root = document.documentElement;
  const globe = bodies.Earth.mesh.userData.spinTarget;
  const turn = new THREE.Quaternion();
  let last = performance.now(), lastAngle = bodies.Earth.angle;
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, ((now || performance.now()) - last) / 1000);
    last = now || performance.now();
    const moved = bodies.Earth.angle - lastAngle;
    lastAngle = bodies.Earth.angle;
    // Seen from the Earth the Sun is a small blinding disc, not the globe the
    // system view needs: it shrinks as the camera comes near the Earth.
    // Closer in than the Earth, the visitor is looking at the Sun itself.
    const near = Math.max(THREE.MathUtils.smoothstep(camera.position.distanceTo(bodies.Earth.mesh.position), 28, 110),
      1 - THREE.MathUtils.smoothstep(camera.position.length(), 80, 97));
    sun.scale.setScalar(0.38 + 0.62 * near);
    // and it only dazzles right beside the Earth, never over the map
    SunActivity.glare = 1 - Math.max(near, THREE.MathUtils.smoothstep(camera.position.distanceTo(bodies.Earth.mesh.position), 28, 50));
    orbits.forEach(l => { l.visible = near > 0.02; });   // edge-on they pile up into stripes
    root.classList.toggle('sunrise', directing && !window.__tourDriving && !welcoming() && rise < 1 &&
      !(typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive));   // tour3.css: quiet buttons
    if (window.__tourDriving) return;
    if (directing) {
      if (!still) {
        // the Sun waits for the visitor, over the lights of the American coast
        if (!welcoming()) rise = Math.min(1, rise + dt / RISE);
        else if (globe) globe.rotation.y = 0.2;
        if (rise === 1) sway += dt * 0.07;
      }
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
    // Coming back after an early gesture stopped the sunrise: the Sun is up,
    // or the visitor would be returned to the night for good.
    place() { if (!directing) rise = 1; place(); },
    set rise(v) { rise = v; },
  };
})();
