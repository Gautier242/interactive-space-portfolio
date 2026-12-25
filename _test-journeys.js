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

async function visit(browser, opts, mobile) {
  const p = await open(browser, opts);
  assert.ok(await p.locator('.wel-card').isVisible(), 'welcome card is shown first');
  await p.click('.wel-go');
  await p.waitForSelector('.wel-backdrop', { state: 'detached' });
  assert.strictEqual(await p.evaluate(() => document.documentElement.classList.contains('mobile-device')), mobile);

  // closing the card is not steering: the opening shot runs until a real gesture
  const opening = () => p.evaluate(() => window.__framing.opening);
  assert.strictEqual(await opening(), true, 'the opening shot survives the welcome card');
  // meanwhile the buttons step back, and the first gesture brings them forward
  await p.waitForFunction(() => document.documentElement.classList.contains('sunrise'), null, { timeout: 3000 });
  // the pointer left where the card was must not light up the Earth behind it
  if (!mobile) {
    await p.mouse.move(250, 700); await p.waitForTimeout(400);
    assert.strictEqual(await p.evaluate(() => bodies.Earth.mesh.children[0].material.uniforms.uHighlight.value), 0, 'nothing is lit during the sunrise');
  }
  await p.keyboard.press('Shift');
  assert.strictEqual(await opening(), false, 'the first gesture ends the opening shot');
  await p.waitForFunction(() => !document.documentElement.classList.contains('sunrise'), null, { timeout: 3000 });

  const ids = await p.$$eval('.pub-card', c => c.map(x => x.dataset.id));
  assert.deepStrictEqual([...ids].sort(), [...IDS].sort(), 'all nine projects are listed');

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
  assert.strictEqual(await p.evaluate(() => window.moonRocks.length), 15, 'fifteen samples to collect');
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

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
  const checks = {
    'desktop visit': () => visit(browser, { viewport: { width: 1440, height: 900 } }, false),
    'phone visit': () => visit(browser, devices['iPhone 13'], true),
    'shared project links': () => deepLinks(browser, IDS),
  };
  let failed = 0;
  await Promise.all(Object.entries(checks).map(async ([name, fn]) => {
    try { await fn(); console.log('ok - ' + name); }
    catch (e) { failed++; console.log('FAILED - ' + name + '\n' + e.message.slice(0, 600)); }
  }));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
