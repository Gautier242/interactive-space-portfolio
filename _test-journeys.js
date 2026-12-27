/* Browser check of the journeys that must never break.
 *   python3 -m http.server 4331 --bind 127.0.0.1   (from the repo root)
 *   node _test-journeys.js [url]
 * Needs Playwright and Chrome; set PLAYWRIGHT to the package folder if it is
 * not resolvable. Analytics are blocked, so a run never counts as a visit.
 */
const assert = require('assert');
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const URL_ = process.argv[2] || 'http://127.0.0.1:4331/';
const IDS = ['mit', 'swot', 'rover', 'lunarfm', 'esa', 'isu', 'hwo', 'megsai', 'sunerfs'];

async function open(browser, opts, query = '') {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && r.url().startsWith(URL_)) page.errors.push(r.status() + ' ' + r.url());
  });
  await page.route(u => !u.href.startsWith(URL_) && /^http/.test(u.href), r => r.abort());
  await page.goto(URL_ + query, { waitUntil: 'load' });
  return page;
}
const detailOpen = p => p.waitForSelector('#detailView.active', { timeout: 15000 });
const title = p => p.locator('#detailTitle').innerText();

// On a phone the buttons share a small map with the landing site.
async function phoneLanding(browser) {
  const p = await open(browser, devices['iPhone 13']);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.evaluate(() => zoomToBody('Starship'));
  await p.waitForFunction(() => moonSurfaceActive, null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => {
    const left = document.getElementById('leftPanel'), dock = document.querySelector('.m-dock'), help = document.querySelector('.m-help');
    const px = v => { v.project(moonCamera); return [(v.x + 1) / 2 * left.clientWidth, (1 - v.y) / 2 * left.clientHeight].map(Math.round); };
    const at = o => px(o.getWorldPosition(new THREE.Vector3()));
    // Starship hops: judge it standing on the ground.
    const hop = moonStarship.position.y - (moonStarship.userData.baseY || 0);
    const foot = moonStarship.getWorldPosition(new THREE.Vector3()), nose = foot.clone().setY(new THREE.Box3().setFromObject(moonStarship).max.y - hop);
    foot.y -= hop;
    return { top: help.offsetTop + help.offsetHeight, bottom: dock.offsetTop, width: left.clientWidth, starship: px(foot), nose: px(nose) };
  });
  for (const [x, y] of [seen.starship, seen.nose])
    assert.ok(x > 0 && x < seen.width && y > seen.top && y < seen.bottom, 'landing is clear of the buttons: ' + JSON.stringify(seen));
  // the real lander is about 52 m tall and 9 m wide
  const slim = await p.evaluate(() => { const s = new THREE.Box3().setFromObject(moonStarship.getObjectByName('hull')).getSize(new THREE.Vector3()); return s.y / s.x; });
  assert.ok(slim > 5.5 && slim < 6.1, 'lander has its real proportions: ' + slim.toFixed(2));
  const sides = await p.evaluate(() => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => MoonMission.boulders.filter(s => s.x * a > 0 && s.z * b > 0).length));
  assert.ok(Math.min(...sides) > 5, 'boulders lie all around, not on one side: ' + sides);
  assert.deepEqual([...new Set(p.errors)], [], 'no script error on the Moon');
  await p.close();
}

// With the projects open beside it, the whole lander (legs included) must stand
// in the free part of the window with some air around it.
async function desktopLanding(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.evaluate(() => zoomToBody('Starship'));
  await p.waitForFunction(() => moonSurfaceActive, null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => {
    const left = document.getElementById('leftPanel');
    const hop = moonStarship.position.y - (moonStarship.userData.baseY || 0), b = new THREE.Box3().setFromObject(moonStarship);
    const base = moonStarship.getWorldPosition(new THREE.Vector3()).y - hop, xs = [];
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) for (const y of [base, b.max.y - hop])
      xs.push(Math.round((new THREE.Vector3(x, y, z).project(moonCamera).x + 1) / 2 * left.clientWidth));
    const bare = [];
    moonViper.traverse(o => { if (o.isMesh && o.material.vertexColors && !o.geometry.attributes.color) bare.push(o.type + (o.isInstancedMesh ? ' instanced' : '')); });
    const blue = [];
    moonStarship.traverse(o => { if (o.isMesh && o.material.color && (o.material.emissive && o.material.emissive.b > 0.05 || o.material.color.b > o.material.color.r + 0.1)) blue.push(o.material.color.getHexString()); });
    return { blue, from: Math.min(...xs), to: Math.max(...xs), free: left.clientWidth - coveredWidth(), bare };
  });
  assert.ok(seen.from >= 24 && seen.to <= seen.free - 24, 'whole lander stands clear of the edges: ' + JSON.stringify(seen));
  assert.deepEqual(seen.blue, [], 'the panels around the lander are black, not blue');
  assert.deepEqual(seen.bare, [], 'every dusted rover part has its colours');
  assert.deepEqual([...new Set(p.errors)], [], 'no script error on the Moon');
  await p.close();
}

// ISU opens on the ground in front of the lander, ESA in front of a big rock
// with neither the lander nor VIPER anywhere on its lap in the picture.
async function moonSubjects(browser, opts) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  // seen from space the craft stay details on the Moon (size over its diameter, hidden parts included)
  const share = await p.evaluate(() => Object.fromEntries(['Starship', 'VIPER', 'LRO'].map(n => {
    const m = bodies[n].mesh.clone(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    m.children.filter(c => c.isLineSegments).forEach(c => m.remove(c));
    const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    return [n, Math.max(s.x, s.y, s.z) / (2 * bodies.Moon.size)];
  })));
  assert.ok(share.Starship < 0.35 && share.VIPER < 0.12 && share.LRO < 0.5, 'small craft around the Moon: ' + JSON.stringify(share));
  for (const id of ['isu', 'esa', 'isu']) {
    await p.evaluate(() => hideDetail());
    await p.click(`.pub-card[data-id="${id}"] .pub-title`);
    await p.waitForFunction(() => moonSurfaceActive, null, { timeout: 15000 });
    await p.waitForTimeout(1200);
    const s = await p.evaluate(() => {
      const w = leftPanel.clientWidth, free = w - coveredWidth(), c = moonCamera.position;
      const seen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(moonCamera), px = (v.x + 1) / 2 * w; return v.z < 1 && Math.abs(v.y) < 1 && px > 0 && px < free; };
      const spots = viperParked ? [moonViperAngle] : [...Array(24)].map((_, i) => i * Math.PI / 12);
      const lap = spots.filter(a => { const x = Math.cos(a) * VIPER_LOOP, z = Math.sin(a) * VIPER_LOOP; return seen(x, MoonMission.heightAt(x, z) + 1, z); }).length;
      const foot = moonStarship.userData.baseY, hls = [1, 8, 15].filter(y => seen(-15, foot + y, -20)).length;
      const near = MoonMission.boulders.filter(b => b.r > 1.5 && Math.hypot(b.x - c.x, b.z - c.z) < b.r * 5 && seen(b.x, MoonMission.heightAt(b.x, b.z) + b.r * 0.4, b.z)).length;
      return { eye: c.y - MoonMission.heightAt(c.x, c.z), lap, hls, near };
    });
    assert.ok(s.eye > 1 && s.eye < 4, id + ' is seen standing on the ground: ' + JSON.stringify(s));
    assert.equal(s.lap, 0, id + ': VIPER stays out of the picture');
    if (id === 'isu') assert.equal(s.hls, 3, 'the lander is in the picture: ' + JSON.stringify(s));
    else assert.ok(s.hls === 0 && s.near > 0, 'a big rock, no lander: ' + JSON.stringify(s));
  }
  // turning around the subject never goes under the ground
  assert.ok(await p.evaluate(() => { for (let i = 0; i < 40; i++) orbitMoon(30, -40); const c = moonCamera.position; return c.y > MoonMission.heightAt(c.x, c.z); }), 'the camera stays above the ground');
  assert.deepEqual([...new Set(p.errors)], [], 'no script error on the Moon');
  await p.close();
}

// The button leads into the Station's Cupola: the Sun rises in the round window,
// the Station itself is not in sight, and moving goes out into space. Reset and
// closing a project come back to the solar system, never here.
async function cupola(browser, opts, mobile) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  if (opts.fullMap) await p.click('.map-full');
  const enter = async () => { await (mobile ? p.tap('.view-switch') : p.click('.view-switch')); await p.waitForFunction(() => __framing.seated && Cupola.group.visible, null, { timeout: 3000 }); await p.waitForTimeout(300); };
  await enter();
  const look = () => p.evaluate(() => {
    const left = document.getElementById('leftPanel'), w = left.clientWidth, h = left.clientHeight, g = Cupola.group;
    const px = v => { v.project(camera); return new THREE.Vector2((v.x + 1) / 2 * w, (1 - v.y) / 2 * h); };
    const mid = px(g.localToWorld(new THREE.Vector3(0, 0, -1))), rim = px(g.localToWorld(new THREE.Vector3(1, 0, -1)));
    return { shown: g.visible, sun: px(sun.position.clone()).distanceTo(mid) / rim.distanceTo(mid), mid: mid.x / (w - coveredWidth()),
      ring: rim.distanceTo(mid) / Math.min(w - coveredWidth(), h) * 2, iss: bodies.ISS.mesh.visible };
  });
  const inside = async what => {
    const s = await look();
    assert.ok(s.shown && !s.iss, what + ': in the Cupola, no Station outside ' + JSON.stringify(s));
    assert.ok(Math.abs(s.mid - .5) < .02 && s.ring > .55 && s.ring < .9, what + ': the round window fills the free map ' + JSON.stringify(s));
    return s;
  };
  for (const r of [.3, .6, 1]) {
    await p.evaluate(r => { __framing.clock = 16 * r; }, r); await p.waitForTimeout(250);
    const s = await inside('rise ' + r);
    assert.ok(s.sun < .85, 'the Sun rises in the round window: ' + JSON.stringify(s));
    assert.strictEqual(await p.evaluate(() => bodies.Mars.mesh.children.some(c => c.isLineSegments && c.visible)), false, 'no brackets in the Cupola');
  }
  // a whole day goes by: the Sun crosses, sets on the other side, and rises again
  const sunAt = async t => {
    await p.evaluate(t => { __framing.clock = t; }, t); await p.waitForTimeout(250);
    await inside('clock ' + t);
    return p.evaluate(() => {
      const d = sun.position.clone().sub(camera.position).normalize(), e = bodies.Earth.mesh.position.clone().sub(camera.position);
      const up = d.angleTo(e) - Math.asin(7 / e.length()), v = sun.position.clone().project(camera);
      return { up, x: v.x };
    });
  };
  const noon = await sunAt(36), night = await sunAt(82), dawn = await sunAt(92 + 14);
  assert.ok(noon.up > 0 && night.up < 0 && dawn.up > 0, 'day, night, then day again ' + JSON.stringify({ noon, night, dawn }));
  const [rises, sets] = [await sunAt(12), await sunAt(60)];
  assert.ok((rises.x - noon.x) * (sets.x - noon.x) < 0, 'it sets on the other side ' + JSON.stringify({ rises, noon, sets }));
  const outside = () => p.evaluate(() => Object.keys(bodies).filter(n => bodies[n].mesh.visible).sort().join());
  assert.strictEqual(await outside(), 'Earth,Moon', 'only the Earth, the Moon and the Sun from the Cupola');
  // calm even at the highest time speed: neither the view nor the globe races
  const pace = await p.evaluate(async () => {
    const was = animationSpeed, look = () => camera.getWorldDirection(new THREE.Vector3()), globe = bodies.Earth.mesh.userData.spinTarget;
    animationSpeed = 10;
    let worst = 0;
    for (const t of [24, 36, 70, 82]) {
      __framing.clock = t;
      await new Promise(r => setTimeout(r, 200));
      const sunSide = () => camera.position.clone().sub(bodies.Earth.mesh.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), bodies.Earth.angle);
      const a = sunSide(), g = globe.rotation.y, t0 = performance.now();
      await new Promise(r => setTimeout(r, 500));
      const s = (performance.now() - t0) / 1000, deg = 180 / Math.PI / s;
      worst = Math.max(worst, a.angleTo(sunSide()) * deg, Math.abs(globe.rotation.y - g) * deg);
    }
    animationSpeed = was;
    return worst;
  });
  assert.ok(pace < 8, 'the view stays calm, degrees a second: ' + pace);
  // the Moon is a small disc, smaller than the Sun, also on the way out
  const moonDeg = () => p.evaluate(() => bodies.Moon.size * bodies.Moon.mesh.scale.x * 2 / camera.position.distanceTo(bodies.Moon.mesh.position) * 180 / Math.PI);
  const size = await moonDeg();
  assert.ok(size > 0.5 && size < 3, 'the Moon has a believable size: ' + size);
  await sunAt(16);
  const gone = async what => {
    await p.waitForTimeout(1800);
    assert.ok((await outside()).includes('Mars'), what + ': the planets are back');
    assert.strictEqual(await p.evaluate(() => bodies.Earth.mesh.userData.spinTarget.userData.air.visible), false, what + ': no glow around the Earth');
    const s = await look();
    assert.ok(!s.shown && s.iss, what + ' goes out into space ' + JSON.stringify(s));
  };
  const reset = () => p.evaluate(() => document.getElementById('btnReset').click());
  if (mobile) await p.tap('#btnZoomIn');
  else { await p.mouse.move(300, 450); await p.mouse.wheel(0, 12); }
  await p.waitForTimeout(400);
  assert.ok(await moonDeg() < 6, 'and does not swell on the way out: ' + await moonDeg());
  await gone('moving');
  const system = async what => {
    await gone(what);
    assert.ok(await p.evaluate(() => !__framing.seated && camera.position.length() > 300), what + ' comes back to the solar system');
    assert.strictEqual(await p.evaluate(() => bodies.Moon.mesh.scale.x), 1, what + ': the Moon has its size back');
  };
  await enter(); await reset(); await system('Reset');
  await enter();
  await p.evaluate(() => showDetail(PUBS.find(x => x.body === 'ISS')));
  await gone('opening a project');
  await p.evaluate(() => hideDetail()); await system('closing a project');
  assert.deepEqual([...new Set(p.errors)], [], 'no script error in the Cupola');
  await p.context().close();
}

// A shared project link goes straight to its object, and with reduced motion
// the Cupola steps aside at once.
async function cupolaAside(browser) {
  let p = await open(browser, { viewport: { width: 1280, height: 800 } }, '?p=swot');
  await detailOpen(p);
  assert.strictEqual(await p.evaluate(() => Cupola.group.visible), false, 'no Cupola on a shared link');
  await p.context().close();
  p = await open(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.click('.view-switch'); await p.waitForTimeout(250);
  assert.strictEqual(await p.evaluate(() => Cupola.group.visible), true, 'the Cupola is there with reduced motion');
  await p.mouse.move(300, 450); await p.mouse.wheel(0, 120); await p.waitForTimeout(250);
  assert.strictEqual(await p.evaluate(() => Cupola.group.visible), false, 'and leaves without moving');
  assert.deepEqual([...new Set(p.errors)], []);
  await p.context().close();
}

// A browser that cannot draw, or stops drawing, says so instead of a black map.
async function noPicture(browser, opts) {
  let p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForTimeout(800);
  assert.ok(!await p.locator('.no-picture').count(), 'no message while the map draws');
  // How much of the map is lit, on a real picture of the page.
  const lit = async () => p.evaluate(async src => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 240) n++;
    return n / (d.length / 4);
  }, 'data:image/png;base64,' + (await p.screenshot({ clip: opts.isMobile ? { x: 60, y: 115, width: 260, height: 70 } : { x: 100, y: 150, width: 450, height: 550 } })).toString('base64'));
  const before = await lit();
  await p.evaluate(() => { window.lose = renderer.getContext().getExtension('WEBGL_lose_context'); lose.loseContext(); });
  await p.waitForSelector('.no-picture button', { timeout: 3000 });
  assert.ok(await p.evaluate(() => { const b = document.querySelector('.no-picture button').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('.no-picture'); }), 'the message is not covered');
  await p.evaluate(() => lose.restoreContext());
  await p.waitForSelector('.no-picture', { state: 'detached', timeout: 3000 });
  await p.waitForTimeout(1200);
  const after = await lit();
  assert.ok(before > 0.002 && after > before * 0.6, 'the map is drawn again: ' + before + ' then ' + after);
  assert.deepEqual([...new Set(p.errors)], [], 'no script error when the picture comes back');
  await p.context().close();

  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : get.call(this, t, ...a); }; });
  p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(URL_, { waitUntil: 'domcontentloaded' }).catch(() => {});   // the page stops its own loading
  await p.waitForSelector('.no-picture', { timeout: 8000 });
  await p.waitForTimeout(800);
  assert.equal(await p.locator('.no-picture a').innerText(), 'Classic portfolio', 'the classic portfolio is one click away');
  assert.ok(!await p.locator('.wel-backdrop').count(), 'no welcome card over the message');
  assert.ok(errors.length <= 1, 'no flood of errors: ' + errors.length);
  await ctx.close();
}

async function visit(browser, opts, mobile) {
  const p = await open(browser, opts);
  assert.ok(await p.locator('.wel-card').isVisible(), 'welcome card is shown first');
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  assert.strictEqual(await p.evaluate(() => document.documentElement.classList.contains('mobile-device')), mobile);

  // it opens on the solar system; the Cupola is only behind its button
  const start = await p.evaluate(() => ({ far: camera.position.length(), cupola: Cupola.group.visible, seated: __framing.seated }));
  assert.ok(start.far > 200 && !start.cupola && !start.seated, 'opens on the solar system: ' + JSON.stringify(start));

  const ids = await p.$$eval('.pub-card', c => c.map(x => x.dataset.id));
  assert.deepStrictEqual([...ids].sort(), [...IDS].sort(), 'all nine projects are listed');

  if (!mobile) assert.ok(await p.locator('#objScale').isVisible(), 'the map says it is not to scale');

  // the list narrows to one institution and comes back
  const listed = () => p.$$eval('.pub-card', c => c.filter(x => x.offsetHeight).map(x => x.dataset.id).sort().join());
  await p.click('.pub-filter button:text-is("NASA JPL")', { timeout: 3000 });
  assert.strictEqual(await listed(), 'hwo,rover,swot', 'only the JPL projects are left');
  await p.click('.pub-filter button:text-is("All")');
  assert.strictEqual(await listed(), [...IDS].sort().join(), 'All brings every project back');

  // the planets move
  const angle = () => p.evaluate(() => bodies.Earth.angle);
  const a0 = await angle();
  await p.waitForFunction(a => bodies.Earth.angle !== a, a0, { timeout: 10000 });

  // calm, and by the clock: same pace on a 60 Hz and a 120 Hz screen
  const pace = await p.evaluate(async () => {
    const run = ms => new Promise(r => { const t = performance.now(), a = bodies.Earth.angle; setTimeout(() => r((bodies.Earth.angle - a) / (performance.now() - t) * 1000), ms); });
    const normal = await run(1500);
    const raf = window.requestAnimationFrame;            // half the frames
    window.requestAnimationFrame = f => raf(() => raf(f));
    const half = await run(1500);
    window.requestAnimationFrame = raf;
    return { normal, half };
  });
  assert.ok(pace.normal > 0.02 && pace.normal < 0.06, 'a year lasts two to five minutes: ' + JSON.stringify(pace));
  assert.ok(Math.abs(pace.half / pace.normal - 1) < 0.25, 'same pace at half the frame rate: ' + JSON.stringify(pace));

  // open a project, then come back to the list
  await p.locator('.pub-card[data-id="swot"] .pub-title').click();
  await detailOpen(p);
  assert.match(await title(p), /Space to Sea/i);
  await p.evaluate(() => hideDetail());
  await p.waitForSelector('#detailView.active', { state: 'detached' });

  // the VIPER game starts, drives and exits
  await p.waitForFunction(() => !!moonViper, null, { timeout: 15000 });
  await p.evaluate(() => enterRoverMode());
  const pos = () => p.evaluate(() => moonViper.position.toArray());
  const p0 = await pos();
  await p.keyboard.down('ArrowUp');
  await p.waitForFunction(a => Math.hypot(moonViper.position.x - a[0], moonViper.position.z - a[2]) > 0.5, p0, { timeout: 15000 });
  await p.keyboard.up('ArrowUp');
  await p.evaluate(() => exitRoverToMoon());
  assert.strictEqual(await p.evaluate(() => roverPOVMode), false);
  assert.deepStrictEqual(p.errors, [], 'no script error and no missing file');
  await p.context().close();
}

async function deepLinks(browser, ids) {
  for (const id of ids) {
    const p = await open(browser, { viewport: { width: 1280, height: 800 } }, '?p=' + id);
    await detailOpen(p);
    const want = await p.evaluate(i => { const d = document.createElement('div'); d.innerHTML = PUBS.find(x => x.id === i).title; return d.textContent; }, id);
    assert.strictEqual((await p.locator('#detailTitle').textContent()).trim(), want.trim(), '?p=' + id);
    assert.deepStrictEqual(p.errors, []);
    await p.context().close();
  }
}

// The reading panel floats over the map: it must never sit on a control, and
// what the camera looks at must stay in the middle of the part left visible.
async function nothingUnderThePanel(browser, width, height) {
  const p = await open(browser, { viewport: { width, height } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.keyboard.press('Shift');
  const clear = async (state, wanted) => {
    await p.waitForTimeout(700);
    const hidden = await p.evaluate(sel => {
      const panel = document.querySelector('.right').getBoundingClientRect();
      return sel.filter(s => {
        const el = document.querySelector(s), r = el && el.getBoundingClientRect();
        if (!r || !r.width) return true;
        if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) return true;
        if (r.right > panel.left && r.left < panel.right && r.bottom > panel.top && r.top < panel.bottom) return true;
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return getComputedStyle(el).pointerEvents !== 'none' && !(top && (el.contains(top) || top.contains(el)));
      });
    }, wanted);
    assert.deepStrictEqual(hidden, [], state + ' at ' + width + ' px: covered or off screen');
  };
  const map = ['#btnReset', '#btnPause', '#btnSpeed', '#btnPan', '.t3-replay', '.map-full', '.obj-toggle', '.view-switch'];
  const floats = await p.evaluate(() => document.getElementById('leftPanel').clientWidth === innerWidth);
  assert.ok(floats, 'the map fills the window behind the panel');
  await clear('list', map);
  const cut = await p.evaluate(() => ['.header .name', '.header .sub'].filter(q => {
    const e = document.querySelector(q);
    return !e.offsetHeight || e.scrollWidth > e.clientWidth || e.getBoundingClientRect().bottom > document.querySelector('.t3-replay').getBoundingClientRect().top;
  }));
  assert.deepStrictEqual(cut, [], 'name and role shown in full at ' + width + ' px');

  await p.click('#btnReset');
  await p.waitForTimeout(4000);
  const off = await p.evaluate(() => {
    const v = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(50).add(camera.position).project(camera);
    const free = document.querySelector('.right').getBoundingClientRect().left;
    return (v.x + 1) / 2 * document.getElementById('leftPanel').clientWidth - free / 2;
  });
  assert.ok(Math.abs(off) < 5, 'the shot is centred in the free area, off by ' + Math.round(off) + ' px');

  await p.locator('.pub-card[data-id="swot"] .pub-title').click();
  await detailOpen(p);
  await clear('project open', map);

  await p.evaluate(() => hideDetail());
  await p.waitForTimeout(1500);
  await p.evaluate(() => zoomToBody('Moon'));
  await p.waitForFunction(() => !!moonViper, null, { timeout: 15000 });
  await p.waitForFunction(() => moonSurfaceActive, null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => enterRoverMode());
  // no arrow buttons here: a computer drives with the keyboard
  await clear('driving VIPER', ['#btnReset', '#missionHud', '#missionExit']);
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// Wherever a craft is on its orbit, opening its project must show it, and not
// the planet that happens to be in between.
async function nothingInFrontOfTheCraft(browser) {
  const p = await open(browser, { viewport: { width: 1280, height: 800 } }, '?p=mit');
  await detailOpen(p);
  await p.waitForTimeout(2500);                    // flight over, scene paused
  const hidden = await p.evaluate(async () => {
    const bad = [], at = m => m.getWorldPosition(new THREE.Vector3());
    for (const [craft, planet] of [['ISS', 'Earth'], ['HWO', 'Earth'], ['LRO', 'Moon']]) {
      const m = bodies[craft].mesh, home = m.position.clone(), c = at(bodies[planet].mesh);
      const R = bodies[planet].size, d = at(m).distanceTo(c);
      for (let deg = 0; deg < 360; deg += 30) {
        const a = deg * Math.PI / 180;
        m.position.set(c.x + Math.cos(a) * d, c.y, c.z + Math.sin(a) * d);
        m.updateMatrixWorld(true);
        __cam.flyTo(craft, { ms: 30 });
        await new Promise(r => setTimeout(r, 250));
        const sight = new THREE.Line3(camera.position.clone(), at(m));
        const gap = sight.closestPointToPoint(c, true, new THREE.Vector3()).distanceTo(c);
        if (gap < R * 1.02) bad.push(craft + ' ' + deg);
      }
      m.position.copy(home);
    }
    return bad;
  });
  assert.deepStrictEqual(hidden, [], 'hidden behind its planet');
  await p.context().close();
}

// Dragging carries what is on screen at the pace of the pointer, near or far,
// and a trackpad's stream of small wheel events is not a stream of full notches.
async function dragAndZoomPace(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const at = name => p.evaluate(n => {
    camera.updateMatrixWorld();
    const v = (n === 'Sun' ? sun : bodies[n].mesh).getWorldPosition(new THREE.Vector3());
    const far = camera.position.distanceTo(v); v.project(camera);
    const c = document.getElementById('leftPanel');
    return { x: (v.x + 1) / 2 * c.clientWidth, y: (1 - v.y) / 2 * c.clientHeight, far };
  }, name);
  const drag = async (dx, dy) => {
    await p.mouse.move(200, 600); await p.mouse.down();
    await p.mouse.move(200 + dx, 600 + dy, { steps: 12 }); await p.mouse.up();
    await p.waitForTimeout(150);
  };
  const moved = async (name, dx, dy) => {
    const a = await at(name); await drag(dx, dy); const b = await at(name);
    assert.ok(Math.abs(b.x - a.x - dx) < 25 && Math.abs(b.y - a.y - dy) < 25,
      `${name} follows a drag of ${dx},${dy}: moved ${Math.round(b.x - a.x)},${Math.round(b.y - a.y)}`);
  };
  await p.evaluate(() => zoomToBody('Earth'));
  await p.waitForTimeout(1500);
  await moved('Earth', 90, 40);
  await p.evaluate(() => { __cam.clear(); camera.position.set(250, 200, 250); camera.lookAt(0, 0, 0); });
  await p.waitForTimeout(100);
  await moved('Sun', 90, 40);

  await p.evaluate(() => zoomToBody('Earth'));
  await p.waitForTimeout(1500);
  await p.mouse.move(200, 600);
  const near = (await at('Earth')).far;
  for (let i = 0; i < 20; i++) await p.mouse.wheel(0, 4);
  await p.waitForTimeout(200);
  const slow = (await at('Earth')).far / near;
  assert.ok(slow > 1.02 && slow < 1.3, 'a short trackpad swipe zooms a little: x' + slow.toFixed(2));
  await p.mouse.wheel(0, 100);
  await p.waitForTimeout(200);
  const notch = (await at('Earth')).far / near / slow;
  assert.ok(notch > 1.1 && notch < 1.25, 'one mouse notch: x' + notch.toFixed(2));
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// The keyboard moves the view as the mouse does, without stealing keys from the
// text of a project, and Cmd (Ctrl elsewhere) turns two-finger scroll into a slide.
async function keyboard(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.waitForTimeout(1500);
  const pose = () => p.evaluate(() => camera.position.toArray());
  const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const at = () => p.evaluate(() => {
    camera.updateMatrixWorld();
    const v = bodies.Earth.mesh.getWorldPosition(new THREE.Vector3());
    const far = camera.position.distanceTo(v); v.project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, far };
  });
  const hold = async (key, ms = 400) => { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key); await p.waitForTimeout(100); };
  const earth = async () => { await p.evaluate(() => { pausedPlanets = true; zoomToBody('Earth'); }); await p.waitForTimeout(1800); };
  await p.mouse.move(200, 600);

  await earth();
  let a = await at(); await hold('ArrowRight'); let b = await at();
  assert.ok(b.x < a.x - 60, `right arrow slides the view: Earth went ${Math.round(b.x - a.x)} px`);
  await hold('ArrowLeft'); const c = await at();
  assert.ok(c.x > b.x + 60, 'left arrow slides it back');

  await earth();
  a = await at(); await hold('+', 200); b = await at();
  assert.ok(b.far < a.far * 0.95, 'plus moves closer');
  await hold('-', 400); assert.ok((await at()).far > b.far * 1.05, 'minus moves away');

  await earth();
  a = await at(); await p.click('#btnZoomIn'); b = await at();
  assert.ok(b.far < a.far && Math.abs(b.x - a.x) < 5, 'the + button closes in on the body in view');

  await earth();
  a = await at(); await p.mouse.move(200, 600);
  await p.keyboard.down('Meta'); await p.mouse.wheel(120, 0); await p.keyboard.up('Meta');
  await p.waitForTimeout(150); b = await at();
  assert.ok(b.x < a.x - 60 && Math.abs(b.far / a.far - 1) < 0.1, 'Cmd + scroll slides, no zoom');
  await earth();
  a = await at();
  await p.evaluate(() => document.querySelector('#leftPanel canvas').dispatchEvent(
    new WheelEvent('wheel', { deltaY: 15, ctrlKey: true, bubbles: true, cancelable: true })));
  await p.waitForTimeout(100);
  assert.ok((await at()).far > a.far * 1.08, 'a pinch still zooms');

  // macOS never sends the keyup of a key released while Cmd is down
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(100);
  await p.evaluate(() => dispatchEvent(new Event('blur')));
  await p.waitForTimeout(100);
  a = await pose(); await p.waitForTimeout(400);
  assert.ok(gap(a, await pose()) < 0.01, 'nothing drifts after the window loses focus');
  await p.keyboard.up('ArrowRight');

  await p.click('.pub-card[data-id="isu"]'); await detailOpen(p); await p.waitForTimeout(2500);
  await p.click('.detail-view p:not([hidden])');
  a = await pose(); await hold('ArrowDown'); await hold('+', 150);
  assert.ok(gap(a, await pose()) < 0.01, 'keys belong to the text once it is clicked');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// The help says how to move with this computer's own keys, in a card that stays
// clear of the panel and of the button bar, and that Escape closes.
async function howToExplore(browser, width, height) {
  for (const [platform, key] of [['MacIntel', 'Cmd'], ['Win32', 'Ctrl']]) {
    const c = await browser.newContext({ viewport: { width, height } });
    await c.addInitScript(v => Object.defineProperty(navigator, 'platform', { get: () => v }), platform);
    const p = await c.newPage();
    await p.goto(URL_, { waitUntil: 'load' });
    await p.click('.wel-go');
    await p.waitForSelector('.wel-backdrop', { state: 'detached' });
    await p.click('.t3-replay');
    const text = await p.locator('#legendText').innerText();
    assert.ok(text.includes(key) && !text.includes(key === 'Cmd' ? 'Ctrl' : 'Cmd'), platform + ' reads ' + key);
    for (const word of ['Drag', 'Scroll', 'Moon', 'not to scale']) assert.ok(text.includes(word), 'help mentions ' + word);
    const box = sel => p.locator(sel).boundingBox();
    const [h, bar, right] = [await box('#legendText'), await box('.controls'), await box('.right')];
    assert.ok(h.x >= 0 && h.x + h.width <= right.x, 'help clear of the panel');
    assert.ok(h.y + h.height <= bar.y, `help clear of the bar: ${Math.round(h.y + h.height)} / ${Math.round(bar.y)}`);
    await p.keyboard.press('Escape');
    assert.ok(!await p.locator('#legendText').isVisible(), 'Escape closes the help');
    await c.close();
  }
}

// The projects are what the page is for: they get half the window or more, the
// visitor sets the exact share, and the object stays whole in what is left.
// Every visible text of the list and of a project, by day and by night. The
// glass lets the map through, so each text is tried over black and over white.
function weakText(root) {
  const rgba = c => { const n = c.match(/[\d.]+/g).map(Number); return n.length > 3 ? n : [...n, 1]; };
  const over = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3]));
  const lum = c => c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const weak = [];
  for (const el of document.querySelector(root).querySelectorAll('*')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (root === '.right' && el.closest('.detail-view')) continue;
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      layers.unshift(rgba(getComputedStyle(e).backgroundColor));
      if (e.classList.contains('right')) break;
    }
    const worst = Math.min(...[[0, 0, 0], [255, 255, 255]].map(behind => {
      const bg = layers.reduce((b, l) => over(l, b), behind);
      const [a, b] = [lum(over(rgba(getComputedStyle(el).color), bg)), lum(bg)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    }));
    if (worst < 4.5) weak.push(`${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}" ${worst.toFixed(1)}`);
  }
  return [...new Set(weak)];
}
async function dayAndNight(browser, opts) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForTimeout(700);
  assert.deepStrictEqual(await p.evaluate(weakText, '.right'), [], 'list readable');
  const sheet = () => p.evaluate(() => getComputedStyle(document.getElementById('detailView')).backgroundColor);
  const openIsu = async () => { await p.click('.pub-card[data-id="isu"]'); await detailOpen(p); await p.waitForTimeout(700); };
  await openIsu();
  const icon = () => p.evaluate(() => [...document.querySelectorAll('.read-mode svg')].filter(e => e.getClientRects().length).map(e => e.getAttribute('class')).join());
  assert.doesNotMatch(await sheet(), /255, 255, 255/, 'a project opens on the dark page');
  assert.strictEqual(await icon(), 'to-book', 'a book offers the reading page');
  assert.deepStrictEqual(await p.evaluate(weakText, '.detail-view'), [], 'project readable on the dark page');
  await p.click('.read-mode');
  await p.waitForTimeout(400);
  assert.match(await sheet(), /^rgb\(255, 255, 255\)$/, 'the book turns the page white');
  assert.strictEqual(await icon(), 'to-film', 'a film offers the dark page');
  assert.deepStrictEqual(await p.evaluate(weakText, '.detail-view'), [], 'project readable on the white page');
  await p.goto(URL_, { waitUntil: 'load' });
  await p.click('.wel-go');
  await openIsu();
  assert.match(await sheet(), /^rgb\(255, 255, 255\)$/, 'the choice is remembered');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// On the Moon, one click opens the project of LRO, and of the rover, which also
// starts the drive.
async function moonClicks(browser, opts) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.waitForFunction(() => !!moonViper, null, { timeout: 15000 });
  await p.evaluate(() => { zoomToBody('Moon'); frameMoonOverview(); });
  await p.waitForTimeout(2500);
  // LRO is a few pixels wide and moving: a near click is enough
  // the angle at which something on a circle is clear of the panel and of the buttons
  const clearSpot = (radius, y) => p.evaluate(([radius, y]) => {
    animationSpeed = 0;   // held still
    const free = leftPanel.clientWidth - coveredWidth(), v = new THREE.Vector3();
    for (let a = 0; a < 6.3; a += 0.1) {
      v.set(Math.cos(a) * radius, y, Math.sin(a) * radius).project(moonCamera);
      const x = (v.x + 1) / 2 * leftPanel.clientWidth;
      if (v.z < 1 && x > 60 && x < free - 80 && v.y < 0.6 && v.y > -0.78) return a;
    }
  }, [radius, y]);
  const lro = await clearSpot(35, 20);
  assert.ok(lro !== undefined, 'LRO crosses the picture');
  await p.evaluate(a => { moonLROAngle = a; }, lro);
  await p.waitForTimeout(300);
  const near = await p.evaluate(() => {
    const r = document.getElementById('moonSurface').getBoundingClientRect(), v = moonLRO.getWorldPosition(new THREE.Vector3()).project(moonCamera);
    return [r.left + (v.x + 1) / 2 * r.width + 20, r.top + (1 - v.y) / 2 * r.height + 15];
  });
  await p.mouse.click(...near);
  await detailOpen(p);
  assert.strictEqual(await title(p), await p.evaluate(() => PUBS.find(x => x.id === 'lunarfm').title));
  // LRO is shown close up, in space: back to the Moon for the rover
  await p.evaluate(() => hideDetail());
  await p.waitForSelector('#detailView.active', { state: 'detached' });
  await p.evaluate(() => { zoomToBody('Moon'); frameMoonOverview(); moonCamera.position.set(0, 25, 45); lookOnMoon(0, 0, 0); });   // turned to the rover's lap
  await p.waitForTimeout(300);
  const spot = await clearSpot(12, 0);
  assert.ok(spot !== undefined, 'VIPER crosses the picture');
  await p.evaluate(a => { moonViperAngle = a; }, spot);
  await p.waitForTimeout(1500);
  const at = await p.evaluate(() => {
    const r = document.getElementById('moonSurface').getBoundingClientRect(), ray = new THREE.Raycaster();
    const c = new THREE.Box3().setFromObject(moonViper).getCenter(new THREE.Vector3()).project(moonCamera);
    for (let d = 0; d < 60; d += 3) for (let a = 0; a < 6.3; a += .5) {
      const x = (c.x + 1) / 2 * r.width + d * Math.cos(a), y = (1 - c.y) / 2 * r.height + d * Math.sin(a);
      ray.setFromCamera(new THREE.Vector2(x / r.width * 2 - 1, 1 - y / r.height * 2), moonCamera);
      if (ray.intersectObject(moonViper, true).length) return [r.left + x, r.top + y];
    }
  });
  await p.mouse.click(...at);
  await detailOpen(p);
  assert.strictEqual(await title(p), await p.evaluate(() => PUBS.find(x => x.id === 'rover').title));
  assert.ok(await p.evaluate(() => roverPOVMode && document.querySelector('#detailDesc').offsetHeight > 0), 'driving, with the text beside');
  const p0 = await p.evaluate(() => moonViper.position.toArray());
  await p.keyboard.down('ArrowUp');
  await p.waitForFunction(a => Math.hypot(moonViper.position.x - a[0], moonViper.position.z - a[2]) > 0.5, p0, { timeout: 15000 });
  await p.keyboard.up('ArrowUp');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// a project opens on its summary, then its detailed text beside the owner's own figure
async function shortText(browser, opts) {
  const p = await open(browser, opts), phone = !!(opts && opts.isMobile);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  for (const part of ['.pub-title', '.pub-image', '.pub-desc']) {
    const el = p.locator('.pub-card[data-id="swot"] ' + part);
    if (!await el.isVisible()) continue;   // the phone list leaves the summary out
    await el.click();
    await detailOpen(p);
    assert.ok(await p.evaluate(() => document.getElementById('detailDesc').offsetHeight > 100), `detailed text shown from ${part}`);
    await p.evaluate(() => hideDetail());
  }
  const all = [];
  for (const id of IDS) {
    await p.evaluate(i => openProjectById(i), id);
    await p.waitForTimeout(400);
    all.push(await p.evaluate(id => {
      const x = PUBS.find(q => q.id === id), $ = i => document.getElementById(i), flat = t => t.replace(/\s+/g, '');
      const box = document.createElement('div'); box.innerHTML = x.extendedDesc;
      const text = $('detailDesc').getBoundingClientRect(), fig = $('detailImg').getBoundingClientRect(), c = document.querySelector('.detail-content');
      return { id, long: box.textContent.split(/\s+/).length > 90, whole: flat($('detailDesc').textContent).endsWith(flat(box.textContent)),
        lead: $('detailLead').offsetHeight > 0 && $('detailLead').innerHTML === new DOMParser().parseFromString(x.summary, 'text/html').body.innerHTML,
        first: $('detailLead').getBoundingClientRect().bottom <= Math.min(fig.top, text.top),
        own: $('detailImg').src.endsWith(x.imgAnimated || '') && $('detailImg').src.includes((x.imgAnimated || x.img).replace(/.*\/|(-1000)?\.webp/g, '')), heads: $('detailDesc').querySelectorAll('h4').length,
        beside: text.left >= fig.right && text.top < innerHeight / 2,
        wide: c.scrollWidth - c.clientWidth };
    }, id));
  }
  assert.strictEqual(all.length, 9);
  assert.deepStrictEqual(all.filter(x => !x.long || !x.whole || !x.lead || !x.first || !x.own || x.heads || (!phone && !x.beside) || x.wide > 1), [], 'every project: summary, then the whole text beside its figure');
  assert.strictEqual(await p.evaluate(() => PUBS.find(x => x.id === 'swot').imgAnimated), 'images/swot.webp', 'SWOT keeps its animation');
  assert.deepStrictEqual(await p.evaluate(weakText, '.detail-view'), [], 'readable as it opens');
  await p.click('.read-mode');
  await p.waitForTimeout(400);
  assert.deepStrictEqual(await p.evaluate(weakText, '.detail-view'), [], 'readable in the other mode');
  await p.evaluate(() => showAbout());
  assert.ok(await p.evaluate(() => document.querySelector('.detail-content').innerText.length > 300), 'About keeps its text');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// Every full line reaches both edges, in the list and in a project, whatever the
// width of the panel; and the text opens two steps smaller than it used to.
async function justified(browser, opts) {
  const p = await open(browser, opts), phone = !!(opts && opts.isMobile);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const ragged = list => p.evaluate(list => list.flatMap(q => [...document.querySelectorAll(q)].filter(e => e.offsetHeight && e.textContent.trim()).filter(e => {
    const c = getComputedStyle(e), box = e.parentElement, b = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight);
    return c.textAlign !== 'justify' || room - e.getBoundingClientRect().width > 2;
  }).map(() => q)), list);
  assert.deepStrictEqual([...new Set(await ragged(['.pub-title', '.pub-desc']))], [], 'the list is justified');
  await p.evaluate(() => openProjectById('swot'));
  await detailOpen(p);
  const sheet = ['.detail-title', '#detailDesc'];
  assert.deepStrictEqual(await ragged(sheet), [], 'a project is justified');
  if (!phone) {
    const size = () => p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('detailDesc')).fontSize));
    const opened = await size();
    assert.ok(Math.abs(opened - 14.4) < .1, 'text opens at 14.4 px: ' + opened);
    await p.click('.detail-header button[title="Increase text size"]');
    assert.ok(await size() > opened + 1, 'the first press on + already shows');
    for (const w of ['30vw', '75vw']) {
      await p.evaluate(w => document.documentElement.style.setProperty('--user-w', w), w);
      await p.waitForTimeout(700);
      assert.deepStrictEqual(await ragged(sheet), [], 'still justified at ' + w);
    }
  }
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// The list of projects takes the whole window too, with the same button as a
// project; the choice holds from one to the other, and folding ends it.
async function wideList(browser, width) {
  const p = await open(browser, { viewport: { width, height: 800 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const share = async () => { await p.waitForTimeout(600); return p.evaluate(() => { const r = document.querySelector('.right'); return getComputedStyle(r).visibility === 'hidden' ? 0 : r.offsetWidth / innerWidth; }); };
  const inside = () => p.evaluate(() => {
    const t = document.querySelector('.section-title'), r = t.getBoundingClientRect(), all = [...t.querySelectorAll('button')].map(b => b.getBoundingClientRect());
    return t.scrollWidth <= t.clientWidth && all.every(b => b.left >= r.left && b.right <= r.right) && all.every((a, i) => all.every((b, j) => i >= j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
  });
  const before = await share(), cover = await p.evaluate(() => coveredWidth());
  assert.ok(await inside(), 'the title row holds its buttons');
  assert.strictEqual(await p.textContent('.list-wide'), 'Expand');
  await p.click('.list-wide');
  assert.ok(await share() > 0.9, 'the list takes the whole window');
  assert.ok(await inside(), 'the title row holds its buttons, wide');
  assert.strictEqual(await p.textContent('.list-wide'), 'Show solar system');
  assert.strictEqual(await p.evaluate(() => coveredWidth()), cover, 'the map stays put behind');
  await p.click('.pub-card[data-id="swot"] .pub-title');
  await detailOpen(p);
  assert.ok(await share() > 0.9, 'a project opened from it is as wide');
  await p.click('.detail-back');
  assert.ok(await share() > 0.9, 'and leads back to the wide list');
  await p.click('.list-wide');
  assert.ok(Math.abs(await share() - before) < 0.01, 'the button gives the map back');
  await p.click('.list-wide');
  await p.click('.panel-fold');
  assert.strictEqual(await share(), 0, 'the arrow still folds the wide list');
  assert.ok(await p.locator('.controls').isVisible(), 'and shows the map with its buttons');
  await p.click('.panel-open');
  assert.ok(Math.abs(await share() - before) < 0.01, 'which comes back beside the map');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// The projects panel folds away with its arrow, and comes back with the button,
// the bar, or by opening a project; a project has its own arrow to the list.
async function foldPanel(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const width = async () => { await p.waitForTimeout(600); return p.evaluate(async () => { await Promise.all(document.querySelector('.right').getAnimations().map(a => a.finished)); const r = document.querySelector('.right'); return getComputedStyle(r).visibility === 'hidden' ? 0 : r.getBoundingClientRect().width; }); };
  const full = await width();
  const fold = async () => { await p.click('.panel-fold'); assert.strictEqual(await width(), 0, 'the arrow folds the panel'); };
  await fold();
  assert.ok(await p.evaluate(() => coveredWidth() < 40), 'the map is centred in the whole window');
  assert.ok(await p.evaluate(() => document.activeElement.matches('.panel-open')), 'the keyboard lands on the button that brings it back');
  await p.keyboard.press('Enter');
  assert.strictEqual(await width(), full, 'the button brings it back');
  await fold();
  const b = await p.locator('.panel-grip').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  assert.ok(x < 1440, 'the bar stays within reach');
  await p.mouse.click(x, y);
  assert.strictEqual(await width(), full, 'a click on the bar brings it back');
  await fold();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 600, y, { steps: 6 }); await p.mouse.up();
  const pulled = await width();
  assert.ok(Math.abs(pulled - 600) < 40, 'pulling the bar opens it as far as pulled: ' + pulled);
  await fold();
  await p.evaluate(() => openProjectById('swot'));
  assert.ok(await width() > 500, 'opening a project brings the panel back');
  await p.click('.detail-wide');
  assert.strictEqual(await p.textContent('.detail-wide'), 'Show solar system');
  await p.click('.detail-wide');
  await p.click('.detail-back');
  assert.ok(!await p.evaluate(() => document.getElementById('detailView').classList.contains('active')), 'the arrow returns to the list');
  await p.waitForSelector('.pub-card', { state: 'visible', timeout: 3000 });   // the list fades back
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// One button goes from the solar system to the Cupola and back, beside the other
// map buttons; a project closes on the solar system.
async function viewSwitch(browser, opts, mobile) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const press = () => mobile ? p.tap('.view-switch') : p.click('.view-switch');
  const says = async (text, seated) => {
    await p.waitForFunction(([t, s]) => document.querySelector('.view-switch').textContent.trim().startsWith(t) && __framing.seated === s, [text, seated], { timeout: 8000 });
  };
  const system = async far => {
    await p.waitForFunction(d => camera.position.length() > d, far, { timeout: 8000 });
    const seen = await p.evaluate(() => { camera.updateMatrixWorld(); return ['Mercury', 'Venus', 'Earth', 'Mars'].filter(n => { const v = bodies[n].mesh.getWorldPosition(new THREE.Vector3()).project(camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; }); });
    assert.deepStrictEqual(seen, ['Mercury', 'Venus', 'Earth', 'Mars'], 'the planets are in the picture');
  };
  await says('Cupola', false);
  await system(300);
  if (opts.viewport && opts.viewport.width >= 1240) assert.strictEqual(await p.evaluate(() => new Set(['.t3-replay', '.obj-toggle', '.map-full', '.view-switch'].map(q => document.querySelector(q).getBoundingClientRect().top)).size), 1, 'the four buttons are side by side');
  await press();
  await says('Solar system', true);
  await press();
  await system(mobile ? 300 : 400);
  await says('Cupola', false);
  await p.evaluate(() => openProjectById('swot'));
  await detailOpen(p);
  await p.waitForTimeout(1500);
  if (opts.viewport && opts.viewport.width >= 1240) assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.detail-grid')).gridTemplateColumns.split(' ').length), 2, 'the figure stays beside the text');
  await p.evaluate(() => hideDetail());
  await system(300);
  await says('Cupola', false);
  await p.evaluate(() => zoomToBody('Moon'));
  await p.waitForFunction(() => moonSurfaceActive, null, { timeout: 15000 });
  await says('Cupola', false);
  await press();
  await says('Solar system', true);
  assert.ok(!await p.evaluate(() => moonSurfaceActive), 'it leaves the Moon too');
  const clash = await p.evaluate(() => { const a = document.querySelector('.view-switch').getBoundingClientRect();
    return ['.t3-replay', '.m-help', '.m-expand', '.obj-toggle', '.map-full', '.controls'].filter(q => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); return b && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); });
  assert.deepStrictEqual(clash, [], 'it covers no other button');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

async function projectsFirst(browser) {
  const panel = p => p.evaluate(() => document.querySelector('.right').getBoundingClientRect().width / innerWidth);
  // then the width animation itself: a busy machine can stretch it past 700 ms
  const settle = async p => {
    await p.waitForTimeout(700);
    await p.evaluate(() => Promise.all(document.querySelector('.right').getAnimations().map(a => a.finished)));
  };
  for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
    const p = await open(browser, { viewport: { width, height } });
    await p.click('.wel-go');
    await settle(p);
    assert.ok(await panel(p) >= 0.5, `list takes half of ${width} px: ${await panel(p)}`);
    await p.click('.pub-card[data-id="swot"]');
    await detailOpen(p);
    await p.waitForTimeout(3500);
    assert.ok(await panel(p) >= 0.5, `project takes half of ${width} px`);
    const d = await p.evaluate(() => {
      const b = bodies.Earth, at = b.mesh.getWorldPosition(new THREE.Vector3());
      const c = document.getElementById('canvas3d'), far = at.distanceTo(camera.position);
      const r = Math.tan(Math.asin(b.size / far)) / Math.tan(camera.fov * Math.PI / 360) * c.clientHeight / 2;
      const x = (at.project(camera).x + 1) / 2 * c.clientWidth, free = document.querySelector('.right').getBoundingClientRect().left;
      return { off: x - free / 2, left: x - r, right: free - x - r };
    });
    assert.ok(Math.abs(d.off) < 5, `Earth centred beside the project at ${width} px: off by ${Math.round(d.off)}`);
    assert.ok(d.left > 40 && d.right > 40, `Earth whole beside the project at ${width} px: ${JSON.stringify(d)}`);
    await p.context().close();
  }

  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await settle(p);
  const blind = await p.evaluate(() => [...document.querySelectorAll('.pub-card')]
    .filter(c => !c.querySelector('.pub-desc').offsetHeight).map(c => c.dataset.id));
  assert.deepStrictEqual(blind, [], 'every project has its summary in the list');

  const before = await panel(p);
  const grip = async () => { const b = await p.locator('.panel-grip').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let [x, y] = await grip();
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 144, y, { steps: 6 }); await p.mouse.up();
  await settle(p);
  const dragged = await panel(p);
  assert.ok(Math.abs(before - dragged - 0.1) < 0.02, `the edge follows the pointer: ${before} to ${dragged}`);
  await p.reload();
  await settle(p);
  assert.ok(Math.abs(await panel(p) - dragged) < 0.01, 'the chosen width is remembered');
  if (await p.locator('.wel-go').isVisible().catch(() => false)) await p.click('.wel-go');
  await settle(p);
  await p.focus('.panel-grip');
  await p.keyboard.press('ArrowLeft');
  await settle(p);
  assert.ok(await panel(p) > dragged + 0.01, 'arrow keys widen the panel');
  [x, y] = await grip();
  await p.mouse.dblclick(x, y);
  await settle(p);
  assert.ok(Math.abs(await panel(p) - before) < 0.01, 'a double click restores the width');

  await p.click('.pub-card[data-id="swot"]');
  await detailOpen(p);
  await p.click('.detail-wide');
  await settle(p);
  assert.ok(await panel(p) > 0.9, 'the project can take the whole window');
  await p.click('.detail-wide');
  await settle(p);
  assert.ok(Math.abs(await panel(p) - before) < 0.01, 'and give it back');
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// The Sun is a surface to look at, not a lamp in
// the eyes: no white-out, no rays across the map, and it throws off eruptions.
async function matteSun(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.mouse.move(300, 450);
  await p.waitForTimeout(1500);                     // the welcome card swallows the wheel while it closes
  await p.mouse.wheel(0, 40);
  const look = async (dist, erupt) => {
    await p.evaluate(([dist, erupt]) => {
      camera.position.set(0.45, 0.42, 0.79).normalize().multiplyScalar(dist);
      camera.lookAt(0, 0, 0);
      if (erupt) SunActivity.erupt(erupt);
    }, [dist, erupt]);
    await p.waitForTimeout(400);                    // the Sun's scale follows the camera
    const at = await p.evaluate(() => {
      const c = new THREE.Vector3(0, 0, 0).project(camera), d = camera.position.length();
      return { x: (c.x + 1) / 2 * innerWidth, y: (1 - c.y) / 2 * innerHeight,
        px: 18 * sun.scale.x / d / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2 };
    });
    const png = (await p.screenshot({ clip: { x: 0, y: 130, width: 600, height: 640 } })).toString('base64');
    return p.evaluate(async ([png, at]) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
      const g = new OffscreenCanvas(600, 640).getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, 600, 640).data, X = at.x, Y = at.y - 130;
      let disc = 0, white = 0, light = 0, limb = 0, ring = 0, ringN = 0, outside = 0;
      const row = { on: [], off: [] };
      for (let y = 0; y < 640; y++) for (let x = 0; x < 600; x++) {
        const i = (y * 600 + x) * 4, r = Math.hypot(x - X, y - Y) / at.px, l = (d[i] + d[i + 1] + d[i + 2]) / 3;
        if (r < 0.95) { disc++; light += l; if (Math.min(d[i], d[i + 1], d[i + 2]) > 225) white++; }
        if (r > 1.03 && r < 1.35) limb += l;
        if (r > 1.04 && r < 1.12) { ring += l; ringN++; }
        if (r > 1.7 && r < 4) outside += l;
        if (Math.abs(x - X) > 150) {
          const k = Math.abs(y - Y) < 2 ? 'on' : Math.abs(Math.abs(y - Y) - 25) < 4 ? 'off' : null;
          if (k) row[k].push(l);
        }
      }
      // the median: a planet on that line is not a ray
      const mid = a => a.sort((u, v) => u - v)[a.length >> 1];
      return { white: white / disc, light: light / disc, ray: mid(row.on) - mid(row.off), limb, ring: ring / ringN, outside };
    }, [png, at]);
  };
  for (const dist of [160, 420, 900]) {
    const s = await look(dist);
    assert(s.light > 60, `the Sun is in the picture from ${dist}: ${s.light}`);
    assert(s.white < 0.03, `the Sun is not a white disc from ${dist}: ${(s.white * 100).toFixed(0)}% white`);
    assert(s.ray < 6, `no ray crosses the map from ${dist}: +${s.ray.toFixed(1)}`);
  }
  // eruptions also start by themselves: a negative phase keeps the first look quiet
  const quiet = await look(160, -1), burst = await look(160, 0.1);
  // between two eruptions nothing burns round the disc (the owner's wish, 26/12)
  assert(quiet.ring < 62, `no ring of fire: ${quiet.ring.toFixed(1)}`);
  assert(burst.limb > quiet.limb * 1.03, `an eruption leaves the Sun: ${quiet.limb | 0} -> ${burst.limb | 0}`);
  const late = await look(160, 0.5);
  for (const b of [burst, late]) assert(b.outside < quiet.outside * 1.05, `and stays small beside it: ${quiet.outside | 0} -> ${b.outside | 0}`);
  // one every two or three seconds, whatever the speed of time
  const starts = await p.evaluate(() => new Promise(done => {
    animationSpeed = 6; SunActivity.erupt(0.01);
    const t0 = performance.now(), at = []; let was = 1;
    (function look() {
      const p = SunActivity.phase; if (was < 0 && p >= 0) at.push(performance.now() - t0); was = p;
      performance.now() - t0 < 9000 ? requestAnimationFrame(look) : done(at);
    })();
  }));
  assert(starts.length >= 2 && starts[1] - starts[0] > 1900 && starts[1] - starts[0] < 4000, `eruptions at ${starts.map(Math.round)} ms`);
  assert(!p.errors.length, p.errors.join('\n'));
  await p.context().close();
}

// The speed menu belongs to the bar: same glass and round shape, centred on its button.
async function speedMenu(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.click('#btnSpeed');
  await p.click('#speedDropdown [data-speed="2"]');
  await p.click('#btnSpeed');
  const m = await p.evaluate(() => {
    const menu = document.getElementById('speedDropdown'), a = menu.getBoundingClientRect(), b = document.getElementById('btnSpeed').getBoundingClientRect();
    return { off: Math.abs(a.left + a.width / 2 - b.left - b.width / 2), radius: parseFloat(getComputedStyle(menu).borderRadius),
      on: [...menu.querySelectorAll('.active')].map(x => x.textContent).join() };
  });
  assert.ok(m.off < 1.5, 'menu centred on its button: ' + m.off);
  assert.ok(m.radius >= 20, 'menu as round as the bar: ' + m.radius);
  assert.strictEqual(m.on, '2x', 'current speed is marked');
  assert.deepStrictEqual(p.errors, []);
  await p.close();
}

// The bar can be put anywhere on the map and never leaves it.
async function movableBar(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  const box = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }, sel);
  const inside = async (sel, what) => {
    const b = await box(sel), limit = await p.evaluate(() => { const r = document.querySelector('.right').getBoundingClientRect(); return r.width ? r.left : innerWidth; });
    assert.ok(b.x >= 0 && b.y >= 80 && b.r <= limit && b.b <= innerH, what + ' stays on the map: ' + JSON.stringify({ b, limit }));
  };
  const innerH = 900, start = await box('.controls');
  const drag = async (x, y) => {
    const g = await box('.bar-grip');
    await p.mouse.move((g.x + g.r) / 2, (g.y + g.b) / 2);
    await p.mouse.down(); await p.mouse.move(x, y, { steps: 5 }); await p.mouse.up();
  };
  await drag(1200, 5);
  await inside('.controls', 'bar in the top right corner');
  assert.ok((await box('.controls')).y < 250, 'bar went up');
  await p.click('#btnSpeed');
  await inside('#speedDropdown', 'speed menu near the top');
  await p.keyboard.press('Escape');
  await p.evaluate(() => { document.querySelector('.panel-grip').focus(); });
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(500);
  await inside('.controls', 'bar after widening the panel');
  await p.reload();
  await p.waitForSelector('.wel-go'); await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  assert.ok((await box('.controls')).y < 250, 'place remembered');
  await p.dblclick('.bar-grip');
  assert.ok(Math.abs((await box('.controls')).y - start.y) < 1, 'double-click puts it back');
  await p.focus('.bar-grip'); await p.keyboard.press('ArrowUp');
  assert.ok((await box('.controls')).y < start.y - 5, 'arrow keys move it too');
  assert.deepStrictEqual(p.errors, []);
  await p.close();
}

// The rocks to collect must stand out, be findable, and be worth finding.
async function rockGame(browser, opts) {
  const p = await open(browser, opts);
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.evaluate(() => zoomToBody('Moon'));
  await p.waitForFunction(() => !!moonViper && moonSurfaceActive, null, { timeout: 15000 });
  await p.evaluate(() => enterRoverMode());
  const look = () => p.evaluate(() => moonRocks.map(r => ({
    x: r.position.x, y: +r.position.y.toFixed(3), z: r.position.z, scale: +r.scale.x.toFixed(3), shown: r.visible && !!r.parent,
    green: r.material.color.g > 1.5 * r.material.color.r && r.material.color.g > 1.5 * r.material.color.b })));
  const home = await look(), n = home.length;
  assert.ok(n >= 5 && n <= 8, 'a handful of samples, not ' + n);
  assert.ok(home.every(r => r.green && r.shown), 'samples are green among grey stones');
  const gap = Math.min(...home.flatMap((a, i) => home.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z))));
  assert.ok(gap > 8, 'samples are spread out, closest pair ' + gap.toFixed(1));
  const count = p.locator('#hudRocks'), near = p.locator('#hudNear'), prize = p.locator('#missionReward');
  await count.waitFor(); await near.waitFor();
  const under = await p.evaluate(() => {
    const h = document.getElementById('missionHud').getBoundingClientRect();
    return [...document.querySelectorAll('a, button, .rov-hint')].filter(e => {
      const r = e.getBoundingClientRect();
      return e.checkVisibility() && r.width && r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top
        && (e.matches('.rov-hint') || e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
    }).map(e => e.id || e.className || e.textContent);
  });
  assert.deepStrictEqual(under, [], 'the count hides no button, link or hint');
  assert.strictEqual(await count.innerText(), '0/' + n);

  // the arrow points up when the nearest rock is straight ahead
  const aim = await p.evaluate(async () => {
    const r = moonRocks[0].position;
    moonViper.position.set(r.x, moonViper.position.y, r.z + 5); moonViper.rotation.y = 0;
    await new Promise(f => setTimeout(f, 300));
    return { arrow: +document.getElementById('hudArrow').dataset.deg, text: document.getElementById('hudNear').innerText };
  });
  assert.ok(Math.abs(aim.arrow) < 25 && /^[45] m$/.test(aim.text), 'nearest rock is 5 m ahead: ' + JSON.stringify(aim));

  const collectAll = async () => {
    for (let i = 0; i < n; i++) {
      await p.evaluate(i => { moonViper.position.x = moonRocks[i].position.x; moonViper.position.z = moonRocks[i].position.z; }, i);
      await p.waitForFunction(i => moonRocks[i].userData.collected, i, { timeout: 15000 });
    }
    await prize.waitFor({ state: 'visible', timeout: 15000 });
  };
  await collectAll();
  assert.strictEqual(await count.innerText(), n + '/' + n);
  await p.waitForTimeout(700);
  const box = await prize.boundingBox(), v = p.viewportSize();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= v.width && box.y + box.height <= v.height, 'reward fits the screen: ' + JSON.stringify(box));
  const reach = await prize.locator('button').evaluateAll(bs => bs.filter(b => {
    const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !b.contains(top);
  }).map(b => b.textContent));
  assert.deepStrictEqual(reach, [], 'nothing covers the reward buttons');

  await p.evaluate(() => { moonViper.position.x = 0; moonViper.position.z = 0; });
  await prize.locator('[data-do="again"]').click();
  await prize.waitFor({ state: 'hidden' });
  await p.waitForTimeout(1200);                    // a pickup still in the air must not undo the reset
  assert.match(await count.innerText(), /^[01]\//);
  const back = await look();
  const left = back.filter((r, i) => !(r.shown && r.scale === home[i].scale && r.y === home[i].y));
  assert.ok(left.length <= 1, 'rocks are back as they were: ' + JSON.stringify(left));

  await collectAll();
  await prize.locator('[data-do="project"]').click();
  await detailOpen(p);
  assert.match(await title(p), /VIPER|rover/i);
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();
}

// Read at the very moment each picture is drawn, at the fastest speed: the Earth
// glides evenly over the whole map, stays put in the view of its own project,
// and no bracket or planet blinks.
async function steadyPicture(browser) {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } });
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  await p.mouse.move(300, 450); await p.mouse.wheel(0, 120);
  await p.waitForTimeout(1800);
  const film = () => p.evaluate(() => new Promise(done => {
    animationSpeed = 3;                             // the x6 button
    const draw = renderer.render, seen = [], light = new Set();
    renderer.render = function (sc, cam) {
      if (cam === camera) {
        camera.updateMatrixWorld();                 // the renderer has not done it yet
        const v = bodies.Earth.mesh.position.clone().project(camera);
        seen.push([v.x * innerWidth / 2, v.y * innerHeight / 2]);
        bodies.Mars.mesh.children.filter(c => c.isLineSegments).forEach(c => light.add(c.material.opacity.toFixed(3)));
      }
      const r = draw.apply(this, arguments);
      if (seen.length === 90) {
        renderer.render = draw;
        const steps = a => a.slice(1).map((q, i) => [q[0] - a[i][0], q[1] - a[i][1]]), most = a => Math.max(...a.map(q => Math.hypot(...q)));
        done({ light: [...light], move: most(steps(seen)), jerk: most(steps(steps(seen))) });
      }
      return r;
    };
  }));
  const s = await film();
  assert.ok(s.jerk < 0.5, 'the Earth glides evenly at x6: ' + s.jerk + ' px');
  await p.evaluate(() => document.querySelector('.pub-card[data-id="swot"]').click());
  await p.waitForTimeout(5000);
  // Opening a project pauses time: start it again, or a still Earth proves nothing.
  const earth = () => p.evaluate(() => { pausedPlanets = false; return bodies.Earth.mesh.position.toArray(); });
  const from = await earth(), near = await film(), to = await earth();
  assert.ok(Math.hypot(...to.map((v, i) => v - from[i])) > 0.1, 'the Earth travels while it is filmed');
  assert.ok(near.move < 0.5, 'the Earth stays put in the view of its project: ' + near.move + ' px');
  assert.strictEqual(s.light.length, 1, 'the brackets do not blink: ' + s.light);
  assert.deepStrictEqual([...new Set(p.errors)], []);
  await p.context().close();
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
  const checks = {
    'desktop visit': () => visit(browser, { viewport: { width: 1440, height: 900 } }, false),
    'phone visit': () => visit(browser, devices['iPhone 13'], true),
    'desktop landing beside the projects': () => desktopLanding(browser),
    'ISU and ESA on the ground': () => moonSubjects(browser, { viewport: { width: 1440, height: 900 } }),
    'ISU and ESA on the ground, wide': () => moonSubjects(browser, { viewport: { width: 1920, height: 1000 } }),
    'ISU and ESA on the ground, phone': () => moonSubjects(browser, devices['iPhone 13']),
    'phone landing clear of the buttons': () => phoneLanding(browser),
    'controls clear of the panel': () => nothingUnderThePanel(browser, 1440, 900),
    'controls clear of the panel, small window': () => nothingUnderThePanel(browser, 1100, 700),
    'controls clear of the panel, half a screen': () => nothingUnderThePanel(browser, 800, 700),
    'craft in sight all along their orbit': () => nothingInFrontOfTheCraft(browser),
    'cupola': () => cupola(browser, { viewport: { width: 1440, height: 900 } }, false),
    'cupola, full map': () => cupola(browser, { viewport: { width: 1440, height: 900 }, fullMap: true }, false),
    'cupola, phone': () => cupola(browser, devices['iPhone 13'], true),
    'cupola steps aside': () => cupolaAside(browser),
    'no picture': () => noPicture(browser, { viewport: { width: 1440, height: 900 } }),
    'no picture, phone': () => noPicture(browser, devices['iPhone 13']),
    'steady picture': () => steadyPicture(browser),
    'matte Sun': () => matteSun(browser),
    'drag and zoom pace': () => dragAndZoomPace(browser),
    'keyboard': () => keyboard(browser),
    'how to explore': () => howToExplore(browser, 1440, 900),
    'how to explore, small window': () => howToExplore(browser, 1100, 700),
    'rock game': () => rockGame(browser, { viewport: { width: 1440, height: 900 } }),
    'rock game, phone': () => rockGame(browser, devices['iPhone 13']),
    'speed menu': () => speedMenu(browser),
    'movable bar': () => movableBar(browser),
    'projects first': () => projectsFirst(browser),
    'view switch': () => viewSwitch(browser, { viewport: { width: 1440, height: 900 } }),
    'view switch, small window': () => viewSwitch(browser, { viewport: { width: 1000, height: 700 } }),
    'view switch, laptop': () => viewSwitch(browser, { viewport: { width: 1240, height: 720 } }),
    'view switch, phone': () => viewSwitch(browser, devices['iPhone 13'], true),
    'view switch, narrow phone': () => viewSwitch(browser, devices['iPhone SE'], true),
    'fold the panel': () => foldPanel(browser),
    'wide list': () => wideList(browser, 1440),
    'wide list, small window': () => wideList(browser, 900),
    'justified': () => justified(browser, { viewport: { width: 1440, height: 900 } }),
    'justified, phone': () => justified(browser, devices['iPhone 13']),
    'day and night': () => dayAndNight(browser, { viewport: { width: 1440, height: 900 } }),
    'clicks on the Moon': () => moonClicks(browser, { viewport: { width: 1440, height: 900 } }),
    'short text': () => shortText(browser, { viewport: { width: 1440, height: 900 } }),
    'short text, phone': () => shortText(browser, devices['iPhone 13']),
    'day and night, phone': () => dayAndNight(browser, devices['iPhone 13']),
    'shared project links': () => deepLinks(browser, IDS),
  };
  let failed = 0;
  // one at a time: the driving pace is measured, and parallel 3D pages starve each other
  for (const [name, fn] of Object.entries(checks)) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
    try { await fn(); console.log('ok - ' + name); }
    catch (e) { failed++; console.log('FAILED - ' + name + '\n' + e.message.slice(0, 600)); }
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
