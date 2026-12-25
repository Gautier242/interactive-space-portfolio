/* Runnable check for the onWindowResize zero guard.  node _test-resize-guard.js
 *
 * A hidden map panel measures 0. Without a guard, aspect becomes Infinity and
 * updateProjectionMatrix writes NaN into the projection matrix, blanking the
 * scene permanently - including after the panel comes back. That failure is
 * silent, so it must not depend on being noticed by eye.
 *
 * Extracts the real function from js/app.js rather than testing a copy.
 */
const fs = require('fs');
const assert = require('assert');

const src = fs.readFileSync(__dirname + '/js/app.js', 'utf8');
function extract(name) {
  const start = src.indexOf(`function ${name}()`);
  assert.notStrictEqual(start, -1, `${name} not found in js/app.js`);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  assert.fail(`${name} has no closing brace`);
}
const fnSrc = extract('fitCameras') + extract('onWindowResize');

function run(w, h, isMobileDevice) {
  const camera = { aspect: 1, updateProjectionMatrix() { this.updated = this.aspect; } };
  const sizes = [];
  const sandbox = {
    leftPanel: { clientWidth: w, clientHeight: h },
    camera,
    isMobileDevice,
    renderer: { setSize: (...a) => sizes.push(a), domElement: { style: {} } },
    moonRenderer: null,
    moonCamera: null,
  };
  const keys = Object.keys(sandbox);
  new Function(...keys, fnSrc + '; onWindowResize();')(...keys.map(k => sandbox[k]));
  return { camera, sizes };
}

for (const mobile of [false, true]) {
  // a hidden panel must not corrupt the camera
  const hidden = run(0, 0, mobile);
  assert.ok(Number.isFinite(hidden.camera.aspect),
    `aspect must stay finite when the panel is hidden, got ${hidden.camera.aspect}`);
  assert.strictEqual(hidden.sizes.length, 0, 'must not resize the renderer to 0x0');

  // zero height alone is enough to produce Infinity, so check it on its own
  const flat = run(800, 0, mobile);
  assert.ok(Number.isFinite(flat.camera.aspect),
    `aspect must stay finite at zero height, got ${flat.camera.aspect}`);
  assert.strictEqual(flat.sizes.length, 0, 'must not resize the renderer to zero height');

  // and the normal path must still work; desktop leaves the canvas style alone
  const normal = run(800, 600, mobile);
  assert.strictEqual(normal.camera.aspect, 800 / 600, 'normal resize still applies');
  assert.deepStrictEqual(normal.sizes, [mobile ? [800, 600] : [800, 600, false]],
    'renderer resized normally');
}

console.log('ok - onWindowResize survives a hidden panel and still resizes normally');
