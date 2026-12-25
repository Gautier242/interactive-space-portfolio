/* CAMERA — zoom that actually reaches the object, true follow, and a
 * composed "hero" view when a publication is opened.
 *
 * Three defects this fixes, all in the original wheel/follow logic:
 *
 * 1. ZOOM FLOOR. The wheel handler pivoted around a point 30% of the
 *    camera's distance FROM THE SUN along the view direction, then clamped
 *    the pivot offset to a minimum length of 10. Near a small body that
 *    bottoms out ~10 units away — an ISS 4 units across can never fill the
 *    frame however hard you scroll. Now the pivot is the thing you are
 *    actually looking at, and the floor is derived from that object's own
 *    radius, so every object can be inspected closely.
 *
 * 2. FOLLOW WAS A NO-OP. app.js did
 *        offset = camPos - target;  camPos = target + offset
 *    which is the identity — it only re-aimed. The object then orbited out
 *    of frame while the camera sat still. We store the offset once and
 *    re-apply it, so the camera rides along.
 *
 * 3. NO COMPOSED VIEW. Opening a publication cut to whatever angle the
 *    camera happened to hold. Now it settles on a lit three-quarter view.
 */
(function () {
  const canvas = document.getElementById('canvas3d');
  if (!canvas || typeof camera === 'undefined') return;

  const V = () => new THREE.Vector3();
  const _a = V(), _b = V(), _c = V();
  const UPV = V().set(0, 1, 0);

  // ---- what are we looking at? -----------------------------------------
  let follow = null;          // { name, mesh, offset:Vector3 }

  function meshFor(name) {
    if (typeof bodies !== 'undefined' && bodies[name]) return bodies[name].mesh;
    if (name === 'Sun' && typeof sun !== 'undefined') return sun;
    return null;
  }

  const radii = new WeakMap();
  const _box = new THREE.Box3(), _size = V();
  function radiusOf(mesh) {
    let r = radii.get(mesh);
    if (r === undefined) {
      const own = mesh.geometry && mesh.geometry.parameters && mesh.geometry.parameters.radius;
      if (own) r = own;
      else { _box.setFromObject(mesh); _box.getSize(_size); r = Math.max(_size.x, _size.y, _size.z) / 2 || 1; }
      radii.set(mesh, r);
    }
    return r;
  }

  // ---- zoom -------------------------------------------------------------
  // Intercept before the original canvas listener so its clamp never runs.
  document.addEventListener('wheel', e => {
    if (e.target !== canvas) return;
    if (typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive) return;
    e.preventDefault();
    e.stopPropagation();          // suppress app.js's own wheel handler

    // In proportion to the gesture: a mouse sends one event of 100-120 px per
    // notch (x1.18), a trackpad sends dozens of 2-10 px ones. A pinch arrives
    // as ctrl + wheel with much smaller numbers.
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    if (e.metaKey || ctrlHeld) {  // Cmd, or Ctrl on Windows and Linux: slide
      follow = null; flying = null;
      pan(-e.deltaX * unit, -e.deltaY * unit);
      return;
    }
    const px = e.deltaY * unit;
    const k = e.ctrlKey ? 0.01 : 0.0016;
    zoomBy(Math.exp(Math.max(-0.2, Math.min(0.2, px * k))));
  }, { capture: true, passive: false });

  // ---- how far away is what we are looking at? ---------------------------
  // The body that looks biggest among those in front of the camera sets the
  // depth of the view. Pan, orbit and free zoom all work at that depth, so a
  // drag carries the picture with the pointer whether it shows the ISS or the
  // whole system. Held for the length of a drag, or the pace would jump when
  // another body becomes the biggest.
  let held = null;
  function viewDistance() {
    if (held) return held.d;
    camera.getWorldDirection(_b);
    let best = 0, d = Math.max(6, camera.position.length() * 0.35), r = 0;
    const weigh = (mesh, size) => {
      const v = mesh.getWorldPosition(_c).sub(camera.position);
      const ahead = v.dot(_b), look = size / v.length();
      if (ahead > 0.7 * v.length() && look > best) { best = look; d = ahead; r = size; }
    };
    for (const n in bodies) if (bodies[n].mesh) weigh(bodies[n].mesh, bodies[n].size || radiusOf(bodies[n].mesh));
    if (typeof sun !== 'undefined') weigh(sun, radiusOf(sun));
    viewDistance.size = r;
    return d;
  }
  canvas.addEventListener('pointerdown', () => { held = null; held = { d: viewDistance() }; }, true);
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => { held = null; }, true));

  // Slide the view by dx, dy screen pixels.
  function pan(dx, dy) {
    const unit = 2 * viewDistance() * Math.tan(camera.fov * Math.PI / 360) / canvas.clientHeight;
    camera.updateMatrixWorld();
    camera.position
      .addScaledVector(_a.setFromMatrixColumn(camera.matrixWorld, 0), -dx * unit)
      .addScaledVector(_a.setFromMatrixColumn(camera.matrixWorld, 1), dy * unit);
  }

  // ---- keyboard ----------------------------------------------------------
  // Arrows slide the view, + and - zoom, while the map is what the visitor is
  // using: not in the text of a project, a field, a drag handle or on the Moon,
  // where the arrows drive the rover.
  const SLIDE = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  const ZOOM = { '+': 1, '=': 1, '-': -1, '_': -1 };
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
  const down = new Set();
  let ctrlHeld = false;   // a real Ctrl key: a pinch also says ctrlKey, with no key pressed
  let inText = false;
  let last = 0;
  window.addEventListener('pointerdown', e => { inText = !!e.target.closest('.right'); }, true);

  const mapHasKeys = () => {
    const el = document.activeElement;
    return !(typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive)
      && !inText && !document.querySelector('.wel-backdrop')
      && !(document.documentElement.classList.contains('read-wide') && document.querySelector('.detail-view.active'))
      && !(el && el.closest('input, select, textarea, .right, .panel-grip, .bar-grip'));
  };
  function slide(now) {
    if (!down.size) return;
    const step = Math.min(50, now - last) * 0.5;      // 500 px per second
    last = now;
    let x = 0, y = 0;
    for (const k of down) { x += SLIDE[k][0]; y += SLIDE[k][1]; }
    pan(x * step, y * step);
    requestAnimationFrame(slide);
  }
  function releaseKeys() {
    if (down.size) held = null;
    down.clear();
    ctrlHeld = false;
    stopZoom();
  }
  window.addEventListener('keydown', e => {
    if (e.key === 'Control' && !MAC) ctrlHeld = true;
    if (e.metaKey || e.ctrlKey || e.altKey || !mapHasKeys()) return;
    if (SLIDE[e.key]) {
      e.preventDefault();
      if (down.has(e.key)) return;
      follow = null; flying = null;
      if (!down.size) {
        held = null; held = { d: viewDistance() };
        last = performance.now();
        requestAnimationFrame(slide);
      }
      down.add(e.key);
    } else if (ZOOM[e.key]) {
      e.preventDefault();
      startZoom(ZOOM[e.key]);
    }
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'Control') ctrlHeld = false;
    if (e.key === 'Meta') releaseKeys();   // macOS drops the keyup of keys let go under Cmd
    if (down.delete(e.key) && !down.size) held = null;
    if (ZOOM[e.key]) stopZoom();
  });
  window.addEventListener('blur', releaseKeys);

  // One zoom for every input. The wheel used to own this maths inline; touch
  // then grew a second, wrong copy in app.js that pivoted on
  // getCurrentViewTarget() — a point 100 units IN FRONT of the camera, not a
  // centre to orbit — which threw the camera backwards on every pinch frame.
  // step > 1 pulls back, step < 1 moves closer.
  function zoomBy(step) {
    // Never while a flight is running. This function mutates follow.offset,
    // and the flight reads that offset every frame to decide where it is
    // going — so a zoom mid-flight multiplies the offset by the distance the
    // camera has not covered yet, and the flight then chases the inflated
    // target. Mobile hit this every time: opening a publication starts the
    // flight AND changes the split, and the split calls zoomBy. The camera
    // ended up thousands of units out, past Neptune, so every body looked
    // like it had stopped zooming. Desktop has no split control, which is
    // exactly why it only ever broke on the phone.
    if (flying) return;
    // Pivot: the followed body if there is one, else a point ahead of the
    // camera at its current viewing distance.
    let pivot, minDist;
    if (follow && follow.mesh) {
      pivot = follow.mesh.getWorldPosition(_a.set(0, 0, 0));
      // Let the visitor get to ~1.6 radii — close enough to inspect a
      // spacecraft, far enough not to clip through it.
      minDist = Math.max(radiusOf(follow.mesh) * 1.6, 0.6);
    } else {
      const d = viewDistance();
      camera.getWorldDirection(_b);
      pivot = _a.copy(camera.position).add(_b.multiplyScalar(d));
      minDist = Math.max(viewDistance.size * 1.6, 0.6);
    }
    _c.subVectors(camera.position, pivot);
    let len = _c.length() * step;
    len = Math.max(minDist, Math.min(3000, len));
    camera.position.copy(pivot).add(_c.normalize().multiplyScalar(len));
    camera.lookAt(pivot);
    if (follow) follow.offset.subVectors(camera.position, pivot);
  }

  // ---- stars thin out as you close in -----------------------------------
  // Up close the sky sits ON the object you came in to look at and the
  // speckle fights its surface detail. Worse for the three shells
  // cinematic.js adds than for the stock field, because those are
  // sizeAttenuation:false - fixed-size screen dots that do not shrink as you
  // approach anything.
  //
  // FOUR layers draw this sky, not one: app.js's 25k-point starField, which
  // cinematic.js then mutes to 0.35, plus cinematic's own 9000/4000/900
  // parallax shells. Fading only the first is nearly invisible. They are
  // collected off the scene rather than from a global, because cinematic
  // keeps its starLayers array private to its own IIFE.
  //
  // Fade on the distance the camera is actually VIEWING at - the same pivot
  // zoomBy uses - not on the distance to the nearest body. Nearest-body was
  // tried first and dimmed the default wide view to 28%: from the opening
  // pose an outer planet's orbit passes within ~47 units of the camera while
  // the shot is still the whole system.
  //
  // Free-flying in to a planet with nothing focused keeps the full sky: there
  // is no view target to measure against, and distance from the Sun says
  // nothing out at Jupiter. Every zoom that has a subject - opening a
  // publication, and the wheel, pinch or double-tap after it, which all keep
  // the follow lock - is covered.
  // ?starfade=0 restores the shipped constant starfield for comparison.
  // Driven by how much of the system the view takes in, not by raw distance:
  // half the world-space height visible at the subject, d * tan(fov/2). Orbit
  // radii are fixed (Mercury 50, Venus 70, Earth 100, Mars 135, Jupiter 210,
  // Saturn 270, Uranus 330, Neptune 390 - app.js:1565-1585), so this reads the
  // ZOOM rather than what happens to be in frame. Planets drift along their
  // orbits constantly; a measure that counted the ones actually on screen
  // would brighten and dim on its own while nothing was being touched.
  //   <= 22  a single body and its moons - Earth hero framing sits at ~13
  //   >= 80  reaches past the Venus orbit, so several planets can be in shot
  const STAR_WIDE = 80;        // this much of the system in view: full sky
  const STAR_TIGHT = 22;       // down to one object: as dim as it goes
  // How dim it goes is a taste call that needs a real screen, so it is a knob:
  // ?starfade=0 is off entirely (the shipped constant sky), ?starfade=0.4 sets
  // the floor to 40% of each layer's own brightness. Default 0.18.
  // Phones only. This runs every frame and writes four material opacities, and
  // it was the one thing added to the DESKTOP render path in the session that
  // introduced it - which is a standing "do not change desktop". On a laptop
  // the sky is constant again, exactly as it shipped. ?starfade=1 forces it on
  // anywhere, if it is ever wanted there.
  const _sf = new URLSearchParams(location.search).get('starfade');
  const STAR_FADE = _sf === '1' ||
    (_sf !== '0' && document.documentElement.classList.contains('mobile-device'));
  const STAR_MIN = (+_sf > 0 && +_sf < 1) ? +_sf : 0.18;
  const _s = V();
  let starMats = null;         // [{ mat, base }], collected once
  let _starD = null;

  function collectStars() {
    const out = [];
    if (typeof scene === 'undefined' || !scene) return out;
    scene.traverse(o => {
      if (!o.isPoints || !o.material) return;
      // cinematic's shells carry a parallax radius; the stock field is the
      // only other Points object in this scene with a star-sized count.
      const isShell = o.userData && o.userData.parallax;
      const isStock = o.geometry && o.geometry.attributes.position &&
                      o.geometry.attributes.position.count > 20000;
      if (!isShell && !isStock) return;
      o.material.transparent = true;
      out.push({ mat: o.material, base: o.material.opacity });
    });
    return out;
  }

  function fadeStars() {
    if (!STAR_FADE) return;
    if (typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive) return;
    // cinematic.js builds its shells before this file loads, but collect
    // lazily anyway and retry until something is there.
    if (!starMats || !starMats.length) starMats = collectStars();
    if (!starMats.length) return;
    const d = (follow && follow.mesh)
      ? camera.position.distanceTo(follow.mesh.getWorldPosition(_s)) - radiusOf(follow.mesh)
      : camera.position.length();
    // half the world height the view covers at that distance
    const span = d * Math.tan(camera.fov * Math.PI / 360);
    _starD = span;
    const t = Math.max(0, Math.min(1, (span - STAR_TIGHT) / (STAR_WIDE - STAR_TIGHT)));
    const k = STAR_MIN + (1 - STAR_MIN) * t;
    for (let i = 0; i < starMats.length; i++) {
      starMats[i].mat.opacity = starMats[i].base * k;
    }
  }

  // ---- true follow ------------------------------------------------------
  const _q = new THREE.Quaternion();
  // What this loop last wrote. Anything else in camera.position at the top of
  // the next frame was put there by the visitor — the +/- buttons, a drag, a
  // pinch — and has to be honoured, not overwritten. Without this the follow
  // loop stomped every control once a publication was open, so the view felt
  // frozen: you could press zoom and nothing happened, because the next frame
  // put the camera straight back.
  const _written = V();
  let hasWritten = false;
  (function followTick() {
    requestAnimationFrame(followTick);
    // ride the loop that already exists rather than adding a second rAF
    fadeStars();
    if (!follow || !follow.mesh) { hasWritten = false; return; }
    if (typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive) { hasWritten = false; return; }
    follow.mesh.getWorldPosition(_a);
    // absorb whatever the visitor did into the offset we ride at
    if (hasWritten && !flying && camera.position.distanceToSquared(_written) > 1e-8) {
      if (follow.localOffset) {
        follow.mesh.getWorldQuaternion(_q);
        follow.localOffset.subVectors(camera.position, _a).applyQuaternion(_q.invert());
      } else {
        follow.offset.subVectors(camera.position, _a);
      }
    }
    // Press play and the body runs along its orbit while a fixed world offset
    // stays put, so the Sun swings round behind it: a quarter orbit later the
    // view is the terminator, half an orbit later the night side. Turn the
    // offset with the body's angle round the Sun instead, so the face we were
    // shown stays the lit one. Whatever the visitor did to the offset (zoom,
    // +/-) is kept, only carried round. Not for the Sun itself, nor for the
    // face-framed bodies, whose offset lives in their own frame.
    if (!follow.localOffset && !flying && _a.x * _a.x + _a.z * _a.z > 1) {
      const az = Math.atan2(_a.z, _a.x);
      if (follow.az !== undefined && az !== follow.az) {
        follow.offset.applyAxisAngle(UPV, follow.az - az);
      }
      follow.az = az;
    }
    if (follow.localOffset) {
      // These bodies spin on their own axis, so a fixed WORLD offset slides
      // around the object as it rotates — HWO ended up 66° off its aperture
      // instead of the intended 10°. Carrying the offset in the object's
      // local frame keeps the camera parked in front of the face.
      follow.mesh.getWorldQuaternion(_q);
      camera.position.copy(_a).add(_b.copy(follow.localOffset).applyQuaternion(_q));
    } else {
      camera.position.copy(_a).add(follow.offset);
    }
    camera.lookAt(_a);
    _written.copy(camera.position);
    hasWritten = true;
  })();

  // ---- composed hero view ----------------------------------------------
  // Put the camera off the Sun→object axis so the object shows a mostly lit
  // face with a visible terminator — flat-on lighting reads as a sticker,
  // fully back-lit hides the subject.
  const SUN_OFFSET_DEG = 28;
  const FILL = 0.42;             // fraction of viewport height the body fills

  // Some craft have a definite "front" that the Sun-side rule gets wrong.
  // A telescope points AWAY from the Sun — its sunshield faces sunward — so
  // the lit-side view shows its back. For these, frame the face instead,
  // in the object's own local space.
  const FACE = {
    HWO: new THREE.Vector3(0.75, 0.3, 1),   // sunlit flank, with the opening (+Z) in view
  };

  function heroPose(mesh, name) {
    const target = mesh.getWorldPosition(V());
    const r = radiusOf(mesh);
    let dist = Math.max(r * 2.2, r / Math.tan((camera.fov * Math.PI / 360)) / FILL);
    // beside a wide reading panel the free part of the map can be narrower
    // than tall: keep the body whole, with air on both sides
    const free = Math.max(300, canvas.clientWidth - coveredWidth());
    dist *= Math.max(1, FILL * canvas.clientHeight / (0.62 * free));
    // The Lunar Foundation Model is about the Moon; LRO is how it is pinned to
    // the map. Framed to fill, the orbiter is a speck against black — pull
    // back far enough that the Moon it orbits is in the shot with it.
    if (name === 'LRO' && typeof bodies !== 'undefined' && bodies.Moon && bodies.Moon.mesh) {
      const moonPos = bodies.Moon.mesh.getWorldPosition(V());
      dist = Math.max(dist, moonPos.distanceTo(target) * 2.6);
    }

    const face = FACE[name];
    if (face) {
      const dir = face.clone()
        .applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion()))
        .normalize();
      // Only a slight lift and swing. Enough that it reads as an object in
      // space rather than a flat elevation drawing, but not so much that the
      // aperture turns edge-on — at 0.22/0.30 the primary was nearly hidden.
      const up = V().set(0, 1, 0);
      const side = V().crossVectors(up, dir).normalize();
      dir.addScaledVector(up, 0.10).addScaledVector(side, 0.13).normalize();
      return { target, pos: target.clone().addScaledVector(dir, dist) };
    }

    // direction from Sun to object; camera sits near that line, offset in
    // azimuth so the lit side faces us, and lifted slightly for depth
    const sunPos = (typeof sun !== 'undefined') ? sun.getWorldPosition(V()) : V();
    const toObj = V().subVectors(target, sunPos);
    if (toObj.lengthSq() < 1e-6) toObj.set(1, 0, 0);
    toObj.normalize();

    // The camera must sit on the SUN'S side of the object to see a lit face.
    // Placing it along +toObj puts it beyond the object looking back at the
    // night side — which framed the ISS against Earth's dark limb.
    const toSun = toObj.clone().negate();
    const up = V().set(0, 1, 0);
    const side = V().crossVectors(up, toSun).normalize();
    const a = SUN_OFFSET_DEG * Math.PI / 180;
    const dir = V()
      .addScaledVector(toSun, Math.cos(a))
      .addScaledVector(side, Math.sin(a))
      .addScaledVector(up, 0.30)
      .normalize();

    return { target, pos: unblocked(target, dir, dist, mesh) };
  }

  // Sun-side framing still leaves the ISS behind Earth about as often as not:
  // being lit says nothing about what sits between us and it. Swing the
  // camera around the target until the sight line is clear, keeping the first
  // angle that works so the pose stays as close to the lit one as possible.
  function occluder(from, target, selfMesh) {
    if (typeof bodies === 'undefined') return null;
    const seg = V().subVectors(target, from);
    const segLen = seg.length();
    if (segLen < 1e-6) return null;
    seg.divideScalar(segLen);
    for (const key in bodies) {
      const m = bodies[key] && bodies[key].mesh;
      if (!m || m === selfMesh) continue;
      const c = m.getWorldPosition(V());
      // clamped, so a camera parked inside or against a planet counts too
      const t = Math.min(Math.max(V().subVectors(c, from).dot(seg), 0), segLen);
      const perp = V().copy(from).addScaledVector(seg, t).distanceTo(c);
      // The globe itself, not its bounding box: Earth's box takes in its glow
      // and measures 10.7 for a radius of 7, so every angle on the ISS (13 out)
      // looked blocked and the search gave up behind the planet.
      if (perp < Math.min(radiusOf(m), bodies[key].size || Infinity) * 1.25) return key;
    }
    return null;
  }

  // Lift over the blocker before swinging round it. Swinging up to 180° about
  // the vertical cleared the sight line but walked the camera round to the
  // night side: measured at 63° from the Sun for the ISS and 88° for LRO,
  // against ~33° for an unblocked body. Raising the camera keeps it on the
  // Sun's side, and the swings that remain stop at 45°, so the subject stays
  // mostly lit whatever is in the way.
  function unblocked(target, dir, dist, selfMesh) {
    const up = V().set(0, 1, 0);
    const best = target.clone().addScaledVector(dir, dist);
    if (!occluder(best, target, selfMesh)) return best;
    const side = V().crossVectors(up, dir).normalize();
    const tries = [[0, 25], [0, 45], [25, 25], [-25, 25], [45, 35], [-45, 35], [0, 65]];
    for (const [yaw, lift] of tries) {
      const d2 = dir.clone()
        .applyAxisAngle(side, -lift * Math.PI / 180)
        .applyAxisAngle(up, yaw * Math.PI / 180).normalize();
      const pos = target.clone().addScaledVector(d2, dist);
      if (!occluder(pos, target, selfMesh)) return pos;
    }
    return best;                                    // nothing clear; keep the lit pose
  }

  // ---- key light --------------------------------------------------------
  // The scene is lit by one point light at the Sun, which is correct and is
  // exactly why the ISS opened as a black silhouette against Earth's night
  // side: swinging to an unblocked angle does not help if that angle is unlit.
  //
  // A directional fill is parented to the camera, so it always shines along
  // the view direction with no per-frame work and no distance falloff (a
  // PointLight with decay would be worth nothing 1000 units out). It is only
  // on while a body is focused, so the rest of the system keeps its real
  // terminator.
  const keyLight = new THREE.DirectionalLight(0xcfe0ff, 0);
  keyLight.position.set(0.45, 0.8, 1);        // over the viewer's shoulder
  keyLight.target.position.set(0, 0, -1);     // ...pointing where we look
  camera.add(keyLight);
  camera.add(keyLight.target);
  // the camera is not in the graph in this app, so it needs updating itself
  if (!camera.parent) scene.add(camera);
  const KEY_ON = 0.85;
  function setKey(on) { keyLight.intensity = on ? KEY_ON : 0; }

  // Tie it to "a publication is open", not to `follow` — follow persists until
  // Reset, and a headlight left on permanently washes out every planet's
  // terminator, which is the look the map is for.
  const detailEl = document.getElementById('detailView');
  if (detailEl) {
    new MutationObserver(() => {
      if (detailEl.classList.contains('active')) return;
      // Closing a publication returns the map to the view you landed on, so
      // the X is always a way out — including out of the Moon surface view,
      // which otherwise swallowed every later click.
      setKey(false);
      follow = null;
      flying = null;
      exitSurface();
      const F = window.__framing;
      if (F && F.place) { F.resume && F.resume(); F.place(); }
    }).observe(detailEl, { attributes: true, attributeFilter: ['class'] });
  }

  // Metal needs something to reflect; the models that load late are dressed
  // by real-models.js as they arrive.
  PlanetsReal.onStage('coarse', () => ['ISS', 'HWO', 'Starship', 'LRO', 'VIPER'].forEach(n => {
    if (bodies[n]) Spacecraft.dress(renderer, bodies[n].mesh);
  }), 8000);

  let flying = null;
  function flyTo(name, opts) {
    const mesh = meshFor(name);
    if (!mesh) return false;
    const { target, pos } = heroPose(mesh, name);
    const from = camera.position.clone();
    const t0 = performance.now();
    const ms = (opts && opts.ms) || 900;
    flying = true;
    // framing.js's idle drift calls place() every frame and only stops on the
    // first real pointer/wheel/key event. A publication opened any other way
    // (the tour, a deep link, a programmatic open) would be fought frame for
    // frame and the camera would never leave the default pose. Suspend it for
    // the duration; closing the publication resumes and re-places it.
    if (window.__framing && window.__framing.suspend) window.__framing.suspend();
    follow = { name, mesh, offset: V().subVectors(pos, target) };
    setKey(true);

    // Face-framed bodies spin, so remember where to sit in THEIR frame.
    if (FACE[name]) {
      const wq = mesh.getWorldQuaternion(new THREE.Quaternion());
      follow.localOffset = follow.offset.clone().applyQuaternion(wq.clone().invert());
    }

    const leg = follow;                 // this flight's own target
    (function step(now) {
      // The flight can be cancelled mid-air now that closing a publication
      // clears the follow lock. Hold the leg locally and stop if it is no
      // longer the current one, rather than dereferencing a null `follow`.
      if (follow !== leg) return;
      // Clamp BOTH ends. A rAF timestamp is the time the frame started, which
      // can be EARLIER than the performance.now() captured when flyTo was
      // called mid-frame — so t went negative, and the easing curve happily
      // extrapolates: at t = -2 it returns e = 8, and lerpVectors then threw
      // the camera eight times PAST its target, thousands of units out. Every
      // body after that looked like it had stopped zooming. It depended on
      // where in the frame the tap landed, which is why it came and went and
      // survived a reload, and why a phone (longer frames) hit it far more
      // often than a desktop.
      const t = Math.min(1, Math.max(0, ((now || performance.now()) - t0) / ms));
      const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      mesh.getWorldPosition(_a);
      let want;
      if (leg.localOffset) {
        mesh.getWorldQuaternion(_q);
        want = _a.clone().add(leg.localOffset.clone().applyQuaternion(_q));
      } else {
        want = _a.clone().add(leg.offset);
      }
      camera.position.lerpVectors(from, want, e);
      camera.lookAt(_a);
      if (t < 1) requestAnimationFrame(step);
      else {
        flying = null;
        if (!leg.localOffset) leg.offset.subVectors(camera.position, _a);
      }
    })(t0);
    return true;
  }

  // ---- hook publication opening ----------------------------------------
  // Wrap zoomToBody rather than editing app.js. Moon and VIPER keep their
  // own dedicated views, so pass those straight through.
  // Starship, VIPER and LRO have their own presence on the Moon surface.
  // LRO is shown from outside, in the solar-system view — it is the map's
  // handle on the Lunar Foundation Model, not a thing you stand next to.
  const ON_SURFACE = { Starship: 1, VIPER: 1 };

  // The same teardown app.js performs when you tap Earth in the Moon sky.
  // app.js has no callable helper for it, so it is spelled out here rather
  // than editing app.js.
  function exitSurface() {
    try { if (typeof roverPOVMode !== 'undefined' && roverPOVMode) leaveRoverMode(); } catch (_) {}
    try { moonSurfaceActive = false; } catch (_) {}
    if (typeof restoreSimState === 'function') restoreSimState();
    const c = document.getElementById('moonSurface');
    if (c) c.classList.remove('active');
    if (typeof MoonMission !== 'undefined' && MoonMission.hideMission) MoonMission.hideMission();
  }
  const rawZoom = window.zoomToBody;
  if (typeof rawZoom === 'function') {
    window.zoomToBody = function (name) {
      if (name === 'Moon' || name === 'VIPER') return rawZoom.call(this, name);
      // Anything that is not ON the surface has to leave the surface view
      // first. Without this, one visit to the Moon or VIPER left
      // moonSurfaceActive true and every later publication fell through to
      // rawZoom, so the main map never moved again — Sun, Mars and Earth all
      // looked broken until a reload, and the moon canvas stayed on top.
      if (typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive) {
        if (ON_SURFACE[name]) return rawZoom.call(this, name);
        exitSurface();
      }
      // Hold the scene still on the hero view. heroPose puts the camera on the
      // Sun's side of the object and centres it, so a stationary body is the
      // best-lit, best-framed picture of it the map can give — which is the
      // point of opening a publication. Press play and it all resumes, with
      // followTick riding the object as it moves.
      //
      // This was removed once, on the reading that a stopped scene looks like
      // a broken page. It does not: the hard freeze in that report was an
      // infinite MutationObserver loop in a since-deleted file, and the "no
      // button works" report was VIPER, where pausing also gates
      // MoonMission.stepRover and really did kill the drive arrows. VIPER and
      // Moon return early above and never reach this line, so driving stays
      // live. app.js's own copy of this pause in showDetail stays removed for
      // the same reason: showDetail runs for VIPER too.
      if (typeof pausedPlanets !== 'undefined') {
        pausedPlanets = true;
        const b = document.getElementById('btnPause');
        if (b) b.className = 'is-play';
      }
      if (typeof cameraFollowTarget !== 'undefined') cameraFollowTarget = null;  // disable app.js's re-aim
      if (!flyTo(name)) return rawZoom.call(this, name);
    };
  }

  // ---- reset clears the lock -------------------------------------------
  const reset = document.getElementById('btnReset');
  if (reset) reset.addEventListener('click', () => { follow = null; flying = null; setKey(false); }, true);

  // After the hero view lands, the visitor owns the camera. The follow lock
  // re-applies camera.position every frame, which silently fights pan and
  // orbit — the drag moves the camera and the next frame puts it back. So
  // once they drag, the lock is released and manual control is absolute.
  // Play/pause and zoom keep working either way.
  canvas.addEventListener('pointerdown', () => {
    if (!follow) return;
    let moved = 0;
    const onMove = e => {
      moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
      if (moved > 6) follow = null;         // hand the camera over for good
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
  }, true);

  window.__cam = {
    flyTo,
    zoomBy,
    pan,
    viewDistance,
    clear() { follow = null; setKey(false); },
    get keyLight() { return keyLight; },
    get following() { return follow && follow.name; },
    // layers 0 means fadeStars never got past its guards
    get stars() {
      return { layers: starMats ? starMats.length : 0, d: _starD, on: STAR_FADE,
               op: (starMats || []).map(x => +x.mat.opacity.toFixed(3)),
               base: (starMats || []).map(x => x.base) };
    },
    // the pose the follow loop will settle on, for verification
    get pose() {
      if (!follow) return null;
      const p = follow.mesh.getWorldPosition(V());
      return { name: follow.name, gap: +(follow.localOffset || follow.offset).length().toFixed(1),
               targetLen: +p.length().toFixed(1) };
    },
  };
})();
