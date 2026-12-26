/* MOON SURFACE VIEW — simplified and restricted.
 *
 * Asked for:
 *   - keep the ORIGINAL procedural LRO here (preferred over the NASA model
 *     at this scale), so real-models.js must not touch the Moon scene
 *   - only the objects that are actually on/above the Moon are selectable:
 *     Starship, VIPER, LRO, Earth — plus the Sun, and only while it is
 *     genuinely above the horizon
 *   - no orbital accuracy needed here: a fixed Moon with Earth (and the Sun)
 *     moving in the sky is enough
 */
(function () {
  // 1. Keep the procedural LRO on the Moon. real-models.js checks this flag
  //    before swapping, so setting it early is enough to opt out.
  const guard = setInterval(() => {
    if (typeof moonLRO !== 'undefined' && moonLRO) {
      moonLRO.userData.keepProcedural = true;
      clearInterval(guard);
    }
  }, 300);
  setTimeout(() => clearInterval(guard), 120000);

  // 2. No Sun disc in the Moon's sky.
  //    At the south-pole site the Sun sits at grazing elevation and is not
  //    what you are meant to be looking at; the version I added read as a
  //    bright blob parked beside Starship. The directional light already
  //    carries the lighting story through the long shadows.
  const SHOW_SUN = false;

  let moonSun = null;
  function ensureSun() {
    if (!SHOW_SUN) return;
    if (moonSun || typeof moonScene === 'undefined' || !moonScene) return;
    const g = new THREE.Mesh(
      new THREE.SphereGeometry(6, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
    );
    g.userData = { name: 'Sun', type: 'clickable' };
    // Low in the sky: the long shadows are what make a lunar scene read.
    g.position.set(-180, 55, -260);
    moonScene.add(g);

    // A SpriteMaterial with no map draws its full quad — which rendered as
    // an opaque beige SQUARE hanging in the lunar sky. A sprite glow needs
    // an actual radial-falloff texture.
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.00, 'rgba(255,246,220,0.95)');
    grd.addColorStop(0.18, 'rgba(255,238,190,0.55)');
    grd.addColorStop(0.45, 'rgba(255,228,160,0.16)');
    grd.addColorStop(1.00, 'rgba(255,220,140,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 64, 64);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.scale.set(34, 34, 1);
    halo.raycast = () => {};          // decoration must not be clickable
    g.add(halo);
    moonSun = g;
  }

  // 3. Two places to stand, both on the ground at a person's eye height.
  //    HLS project: in front of the lander. ESA project: in front of a big
  //    rock, with neither the lander nor any point of VIPER's lap in view.
  const EYE = 2.4;
  const standAt = (x, z) => moonCamera.position.set(x, MoonMission.heightAt(x, z) + EYE, z);

  function standByLander() {
    const box = new THREE.Box3().setFromObject(moonStarship.getObjectByName('hull'));
    const foot = moonStarship.userData.baseY, tall = box.max.y - box.min.y + STARSHIP_HOP;
    // Fill the band left free between the top buttons and the toolbar (phone).
    // With a project open it is a sliver: half the height at least, or the
    // lander is a speck.
    const help = document.querySelector('.m-help'), dock = document.querySelector('.m-dock'), h = leftPanel.clientHeight;
    const phone = help && help.offsetHeight, top = phone ? help.offsetTop + help.offsetHeight : 0, low = phone ? dock.offsetTop : h;
    const half = Math.tan(moonCamera.fov * Math.PI / 360);
    const back = tall / 2 / (0.8 * Math.max(0.5, (low - top) / h) * half);
    // On the Sun's side, with the Earth in the sky. VIPER would cross the edge
    // of a wide picture: it waits on the part of its lap furthest from it.
    standAt(moonStarship.position.x + Math.cos(1.9) * back, moonStarship.position.z + Math.sin(1.9) * back);
    viperParked = true;
    moonViperAngle = Math.PI / 2;
    lookOnMoon(moonStarship.position.x, foot + tall / 2 - (1 - (top + low) / h) * half * back, moonStarship.position.z);
  }

  // The biggest rock with a clear view, lit from the side so it has relief, and nothing man-made
  // within 50 degrees of the line of sight. The ground never changes: look once.
  let rock = null;
  function findRock() {
    const side = Math.atan2(150, 130) + 0.8, away = 50 * Math.PI / 180;
    const gear = [moonStarship.position];
    for (let i = 0; i < 16; i++) gear.push({ x: Math.cos(i * Math.PI / 8) * VIPER_LOOP, z: Math.sin(i * Math.PI / 8) * VIPER_LOOP });
    const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (const b of MoonMission.boulders.slice().sort((p, q) => q.r - p.r)) {
      for (let i = 0; i < 17; i++) {
        const a = side + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1, back = b.r * 3.5;
        const x = b.x + Math.cos(a) * back, z = b.z + Math.sin(a) * back;
        if (gear.some(g => turn(Math.atan2(g.z - z, g.x - x), a + Math.PI) < away)) continue;
        if (MoonMission.boulders.some(o => o !== b && Math.hypot(o.x - (x + b.x) / 2, o.z - (z + b.z) / 2) < o.r + back / 2)) continue;
        return { b, x, z };
      }
    }
  }
  function standByRock() {
    rock = rock || findRock();
    viperParked = false;
    standAt(rock.x, rock.z);
    lookOnMoon(rock.b.x, MoonMission.heightAt(rock.b.x, rock.b.z) + rock.b.r * 0.4, rock.b.z);
  }

  // ---- warm the Moon scene ---------------------------------------------
  // Clicking the Moon took ~10s to show anything. Measured: building the
  // scene is only 258ms — the other ~9.9s is the FIRST RENDER compiling
  // shaders and uploading textures for 154 objects. So build it and
  // precompile on idle, long before anyone clicks. renderer.compile() does
  // exactly this without drawing a frame.
  let warmed = false;
  function warmMoon() {
    if (warmed) return;
    warmed = true;
    try {
      if (typeof moonScene === 'undefined' || !moonScene) {
        if (typeof initMoonSurface === 'function') initMoonSurface();
      }
      if (typeof moonRenderer !== 'undefined' && moonRenderer && moonScene && moonCamera) {
        // compile() alone left ~6.8s of stall: it prepares programs but the
        // textures only upload on the first real draw. Actually rendering a
        // frame (to the hidden canvas) pays that cost here instead.
        moonRenderer.compile(moonScene, moonCamera);
        moonRenderer.render(moonScene, moonCamera);
      }
    } catch (e) { console.warn('[moon-view] warm failed', e); warmed = false; }
  }
  if ('requestIdleCallback' in window) requestIdleCallback(warmMoon, { timeout: 8000 });
  else setTimeout(warmMoon, 6000);

  // Frame it in the SAME tick app.js sets its overview pose. A rAF watcher
  // necessarily runs a frame later, so the overview was rendering for a few
  // frames first and read as a jump between two moon views. initMoonSurface
  // runs synchronously inside zoomToBody, so by the time it returns the
  // scene and its objects exist and can be framed immediately.
  const rawZoom = window.zoomToBody;
  if (typeof rawZoom === 'function') {
    window.zoomToBody = function (name) {
      const r = rawZoom.apply(this, arguments);
      if (name === 'Moon' || name === 'Starship') {
        restrict();
        (name === 'Moon' ? standByRock : standByLander)();
      }
      return r;
    };
  }

  let wasOnMoon = false;
  (function watchEntry() {
    requestAnimationFrame(watchEntry);
    const on = typeof moonSurfaceActive !== 'undefined' && moonSurfaceActive;
    if (on === wasOnMoon) return;
    wasOnMoon = on;
    if (!on) return;
    if (window.__objReadout) window.__objReadout.setInfo(false, { silent: true });
    restrict();
  })();

  // app.js builds its own list of clickable objects per click; rather than
  // patch three call sites, untag what must not be picked.
  function restrict() {
    if (typeof moonScene === 'undefined' || !moonScene) return;
    ensureSun();
    const allowed = new Set(['Starship', 'VIPER', 'LRO', 'Earth']);
    moonScene.traverse(o => {
      const n = o.userData && o.userData.name;
      if (!n) return;
      if (!allowed.has(n) && o.userData.type === 'clickable') {
        o.userData.type = null;
      }
    });
    // The Sun is only a target while it is actually up.
    if (moonSun) {
      const up = moonSun.position.y > 2;
      moonSun.userData.type = up ? 'clickable' : null;
      moonSun.visible = up;
    }
  }

  let tries = 0;
  const iv = setInterval(() => {
    if (typeof moonScene !== 'undefined' && moonScene) { restrict(); clearInterval(iv); }
    if (++tries > 600) clearInterval(iv);
  }, 500);
})();
