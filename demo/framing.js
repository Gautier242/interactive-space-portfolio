/* OPENING SHOT — sunrise over the Earth.
 * The camera hangs just behind the Earth, on its night side, looking back at
 * the Sun: a huge crescent in the foreground, the other planets far beyond.
 * The Sun starts hidden and rises once the welcome card is closed. Then, as on
 * board, day and night follow one another: it crosses the window, sets on the
 * other side, and rises again, a sixteenth of a day told in under a minute.
 * It is seen from inside the Station's Cupola (cupola.js), which the visitor
 * leaves by moving. Zooming out from here leads to the whole system.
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
  const RISE = 16, DAY = 12, NIGHT = 6, LAP = 2 * RISE + DAY + NIGHT;   // seconds: rise, day, set, night
  const RAD = Math.PI / 180;

  const e = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), aim = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const welcoming = () => !!document.querySelector('.wel-backdrop');
  const over = t => Math.cos(Math.PI * (ease(t, RISE, RISE + DAY) + ease(t, LAP - NIGHT, LAP)));
  const ease = (x, a, b) => THREE.MathUtils.smootherstep(x, a, b);
  let clock = still ? RISE : 0, rise = 0;   // clock: seconds since the first sunrise began; rise: 0 night, 1 the Sun is up
  function place() {
    const t = clock % LAP;
    rise = Math.min(1, t / RISE, Math.max(0, (LAP - NIGHT - t) / RISE));
    // the Sun goes over to the other side by day, and comes back unseen by night
    const side01 = over(t);
    const b = bodies.Earth;
    out.set(Math.cos(b.angle), 0, Math.sin(b.angle));
    side.crossVectors(UP, out);
    e.copy(out).multiplyScalar(b.orbit);
    const s = panel.clientHeight > panel.clientWidth ? TALL : WIDE;
    const swing = (s.from + (s.to - s.from) * (1 - Math.pow(1 - rise, 2.2))) * RAD;
    const off = s.dist * Math.sin(swing);
    camera.position.copy(e).addScaledVector(out, s.dist * Math.cos(swing))
      .addScaledVector(side, off * Math.sin(s.lean * side01 * RAD)).addScaledVector(UP, off * Math.cos(s.lean * side01 * RAD));
    aim.copy(e).addScaledVector(out, s.aimOut).addScaledVector(side, s.aimSide * side01).addScaledVector(UP, s.aimUp);
    camera.lookAt(aim);
  }
  // The Moon keeps the Sun company: a thin crescent above the horizon, that sets
  // behind the Earth at midday and comes out on the other side.
  function moon() {
    const m = bodies.Moon, a = bodies.Earth.angle + Math.PI + 36 * RAD * over(clock % LAP);
    m.angle = a / 3;   // app.js moonSpeed
    m.mesh.position.copy(bodies.Earth.mesh.position);
    m.mesh.position.x += Math.cos(a) * m.moonDist;
    m.mesh.position.z += Math.sin(a) * m.moonDist;
  }
  place();

  // Seated in the Cupola from the moment the opening view is placed until the
  // camera leaves it, whatever moves it: a gesture, a flight, a key. Measured
  // around the Earth, which carries the view along. A shared link starts outside.
  const OUT = 1.1;   // seconds to pass through the window
  let seated = !new URLSearchParams(location.search).get('p'), out01 = seated ? 0 : 1;
  const seat = { at: new THREE.Vector3(), look: new THREE.Vector3() }, now3 = { at: new THREE.Vector3(), look: new THREE.Vector3() };
  function pose(p) {
    const a = bodies.Earth.angle;
    p.at.copy(camera.position).applyAxisAngle(UP, a).sub(e.set(bodies.Earth.orbit, 0, 0));
    p.look.set(0, 0, -1).applyQuaternion(camera.quaternion).applyAxisAngle(UP, a);
  }
  // Has anything but the shot itself moved the camera since the last picture?
  function left() {
    pose(now3);
    return now3.at.distanceTo(seat.at) > 0.001 || now3.look.distanceTo(seat.look) > 0.001;
  }
  function cupola(dt) {
    dt = Math.min(0.25, dt);   // real time: a slow device must not stay stuck in the window
    out01 = still ? +!seated : THREE.MathUtils.clamp(out01 + (seated ? -dt : dt) / OUT, 0, 1);
    Cupola.update(out01, rise);
  }

  // Until the first real interaction the shot holds the camera. After it, the
  // days still go by for whoever sits in the Cupola, until they move.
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
  let last = performance.now() / 1000, lastAngle = bodies.Earth.angle;
  // called by app.js once the bodies have moved, just before it draws
  function step(now) {
    const real = Math.max(0, now - last), dt = Math.min(0.05, real);
    last = now;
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
    root.classList.toggle('sunrise', directing && !window.__tourDriving && !welcoming() && clock < RISE &&
      !(typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive));   // tour3.css: quiet buttons
    label();
    if (window.__tourDriving) { seated = false; flight = null; cupola(real); return; }
    if (flight) {
      flight.t = still ? 1 : Math.min(1, flight.t + Math.min(0.25, real) / 1.4);
      const k = ease(flight.t, 0, 1);
      camera.position.lerpVectors(flight.at, SYSTEM, k);
      camera.quaternion.copy(flight.turn).slerp(systemTurn, k);
      if (flight.t === 1) flight = null;
      cupola(real);
      return;
    }
    // Once the visitor drives, keep carrying them along with the Earth while
    // they are near it, and let go progressively as they pull back.
    const w = 1 - THREE.MathUtils.smoothstep(camera.position.length(), 160, 320);
    if (moved && w > 0 && !directing) {
      turn.setFromAxisAngle(UP, -moved * w);
      camera.position.applyQuaternion(turn);
      camera.quaternion.premultiply(turn);
    }
    if (seated && !directing && left()) seated = false;
    if (seated || directing) {
      // the Sun waits for the visitor, over the lights of the American coast
      if (welcoming()) { if (globe && !still) globe.rotation.y = 0.2; }
      else if (!still) clock += dt;
      place();
      pose(seat);
      if (seated) moon();
    }
    cupola(real);
  }

  // The button between the two views. Closing a project comes back to the one
  // the visitor chose last.
  const SYSTEM = new THREE.Vector3(250, 200, 250);
  const systemTurn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(SYSTEM, new THREE.Vector3(), UP));
  let system = false, flight = null, labelled = null;
  const button = document.createElement('button');
  button.type = 'button';
  const phone = root.classList.contains('mobile-device');
  button.className = 'view-switch ' + (phone ? 'm-btn' : 'map-btn');
  function label() {
    const inside = seated && !(typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive);
    if (labelled === inside) return;
    labelled = inside;
    button.textContent = (inside ? 'Solar system' : 'Cupola') + (phone ? '' : ' view');
  }
  label();
  button.addEventListener('click', () => {
    system = labelled;
    if (!system) { document.getElementById('btnReset').click(); return; }
    directing = seated = false;
    flight = { t: 0, at: camera.position.clone(), turn: camera.quaternion.clone() };
  });
  panel.appendChild(button);
  // whoever takes the camera on the way keeps it
  ['pointerdown', 'wheel', 'keydown'].forEach(t => window.addEventListener(t, () => { flight = null; }, { capture: true, passive: true }));

  // Lets the publication flights (camera.js) take the camera without this
  // loop fighting them, and give it back afterwards.
  window.__framing = {
    step,
    get opening() { return directing && !window.__tourDriving; },   // reticles.js: no brackets on the opening shot
    get seated() { return seated; },   // mobile.js: resizing the map must not push the visitor out
    suspend() { window.__tourDriving = true; },
    resume() { window.__tourDriving = false; },
    // Coming back after an early gesture stopped the sunrise: the Sun is up,
    // not the night they left.
    place() {
      if (system) { flight = null; camera.position.copy(SYSTEM); camera.quaternion.copy(systemTurn); return; }
      if (!directing) clock = RISE; place(); lastAngle = bodies.Earth.angle; pose(seat); seated = true; out01 = 0;
    },
    set rise(v) { clock = v * RISE; },
    set clock(v) { clock = v; },
  };
})();
