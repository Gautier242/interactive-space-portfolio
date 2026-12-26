// ============================================================================
// FIRST LIGHT — MISSION: VIPER
// Lunar terrain heightfield with carved craters, baked regolith relief, stones,
// polar mountains, low-Sun lighting, wheel prints, ballistic dust, velocity-based driving physics, and the mission HUD
// (intro card, instrument readouts, exit control). All procedural.
// Exposes window.MoonMission.
// ============================================================================
(function () {
  'use strict';

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = document.documentElement.classList.contains('mobile-device');

  // --------------------------------------------------------------------------
  // Deterministic heightfield: value-noise fbm + explicit crater depressions.
  // heightAt(x, z) is the single source of truth — the terrain mesh, the rover
  // and the rocks all sample it, so nothing ever floats or sinks.
  // --------------------------------------------------------------------------
  function hash2(ix, iz) {
    var h = (ix * 374761393 + iz * 668265263) | 0;
    h = (h ^ (h >> 13)) | 0;
    h = (h * 1274126177) | 0;
    return ((h ^ (h >> 16)) >>> 0) / 2147483648;      // the xor always clears the top bit
  }
  function vnoise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z);
    var fx = x - ix, fz = z - iz;
    var ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    var a = hash2(ix, iz), b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return 0.5 * (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz);   // 0 to 0.5: the hills are tuned for it
  }
  function fbm2(x, z) {
    var v = 0, amp = 0.5, f = 1;
    for (var o = 0; o < 4; o++) {
      v += amp * vnoise(x * f, z * f);
      f *= 2.03; amp *= 0.5;
    }
    return v;
  }

  // fixed crater field (seeded by index so it is identical every load)
  var CRATERS = [];
  (function () {
    for (var i = 0; i < 26; i++) {
      var r1 = 0.5 * hash2(i * 7 + 1, i * 13 + 5);      // halves: same hills as ever
      var r2 = 0.5 * hash2(i * 11 + 3, i * 5 + 9);
      var r3 = 0.5 * hash2(i * 17 + 7, i * 3 + 2);
      CRATERS.push({
        x: (r1 - 0.5) * 420,
        z: (r2 - 0.5) * 420,
        r: 6 + r3 * 22,
        d: 0.8 + r3 * 2.6       // depth scales with radius
      });
    }
    // keep the landing zone (rover start / starship) mostly flat
    CRATERS.forEach(function (c) {
      if (Math.hypot(c.x, c.z) < 40) { c.r *= 0.45; c.d *= 0.35; }
    });
  })();

  function heightAt(x, z) {
    // rolling regolith
    var h = fbm2(x * 0.012 + 31.7, z * 0.012 + 17.3) * 5.0 - 2.5;
    h += fbm2(x * 0.06 + 7.1, z * 0.06 + 3.9) * 1.1 - 0.55;
    // craters: smooth bowl + raised rim
    for (var i = 0; i < CRATERS.length; i++) {
      var c = CRATERS[i];
      var dx = x - c.x, dz = z - c.z, reach = c.r * 1.6;
      if (dx * dx + dz * dz < reach * reach) {
        var d = Math.sqrt(dx * dx + dz * dz) / c.r;
        if (d < 1.0) {
          var bowl = Math.cos(d * Math.PI) * 0.5 + 0.5;  // 1 center -> 0 rim
          h -= bowl * c.d;
        }
        var rim = Math.exp(-Math.pow((d - 1.05) * 3.2, 2.0));
        h += rim * c.d * 0.35;
      }
    }
    // flatten the immediate landing zone
    var homeDist = Math.hypot(x, z);
    if (homeDist < 30) h *= Math.max(homeDist / 30, 0.15);
    return h;
  }

  // --------------------------------------------------------------------------
  // Regolith: a small tileable tile of craters and grain, baked once, read at
  // three scales. R,G = slope, B = height. The low Sun does the rest.
  // --------------------------------------------------------------------------
  function bakeDetail(N) {
    var H = new Float32Array(N * N), i, x, y;
    function wrapNoise(px, py, period, salt) {
      var ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var x0 = ix % period, x1 = (ix + 1) % period, y0 = iy % period + salt, y1 = (iy + 1) % period + salt;
      var a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var v = 0;
      for (var p = 8, amp = 5; p <= N / 2; p *= 2, amp *= 0.52) v += (wrapNoise(x / N * p, y / N * p, p, p * 31) - 0.5) * amp * 0.5;
      H[y * N + x] = v * N / 512;
    }
    // many small craters, few large ones
    for (i = 0; i < 420; i++) {
      var cx = hash2(i, 901) * N, cy = hash2(i, 1733) * N;
      var r = Math.min(0.0055 * Math.pow(hash2(i, 2857) * 0.5 + 0.004, -0.62), 0.12) * N;
      var worn = 0.25 + hash2(i, 3541) * 0.75, R = Math.ceil(r * 1.7);
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
        var d = Math.hypot(dx, dy) / r;
        if (d > 1.7) continue;
        var bowl = d < 1 ? (d * d - 1) * 0.30 : 0;
        var rim = 0.09 * Math.exp(-Math.pow((d - 1.03) * (d < 1 ? 5 : 2.6), 2));
        var k = ((Math.floor(cy + dy) + N) % N) * N + (Math.floor(cx + dx) + N) % N;
        H[k] += (bowl + rim) * r * worn;
      }
    }
    var px8 = new Uint8Array(N * N * 4);
    function b8(v) { return Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5))); }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var o = (y * N + x) * 4;
      px8[o] = b8((H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * 0.5);
      px8[o + 1] = b8((H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * 0.5);
      px8[o + 2] = b8(H[y * N + x] / (N * 0.02));
      px8[o + 3] = 255;
    }
    var t = new THREE.DataTexture(px8, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }

  var detailTex;
  // Adds the baked relief to a standard material. `rock` maps it round a stone.
  function regolith(mat, rock) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uDetail = { value: detailTex };
      sh.vertexShader = 'varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vP = position;');
      sh.fragmentShader = 'uniform sampler2D uDetail;\nvarying vec3 vP;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (rock
          ? 'vec4 dA = texture2D(uDetail, vP.xy * 0.31 + vP.z * 0.17), dB = texture2D(uDetail, vP.zy * 0.83 + vP.x * 0.29);\n' +
            'diffuseColor.rgb *= 0.62 + 0.76 * dA.b;'
          : 'vec2 q = vP.xz;\n' +
            'vec4 dB = texture2D(uDetail, mat2(0.80, 0.60, -0.60, 0.80) * q / 41.0);\n' +
            'vec4 dC = texture2D(uDetail, mat2(0.28, -0.96, 0.96, 0.28) * q / 233.0);\n' +
            // two turned copies of the fine relief, swapped patch by patch: one alone shows its tiles
            'const mat2 T = mat2(0.62, -0.785, 0.785, 0.62);\n' +
            'float patchy = smoothstep(0.42, 0.58, 0.5 * dB.b + 0.5 * texture2D(uDetail, q.yx / 67.0).b);\n' +
            'vec4 dA = texture2D(uDetail, q / 7.3), dA2 = texture2D(uDetail, T * q / 11.9 + 0.37);\n' +
            'vec4 dD = texture2D(uDetail, T * q / 1.7);\n' +
            'vec2 slA = mix((dA.rg - 0.5), (dA2.rg - 0.5) * T, patchy) * (0.35 + 0.9 * dC.b);\n' +
            'dA = mix(dA, dA2, patchy);\n' +
            'diffuseColor.rgb *= 0.40 + 0.26 * dD.b + 0.34 * dA.b + 0.30 * dB.b + 0.30 * dC.b;'))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (rock
          ? 'normal = normalize(normal + vec3(dA.rg + dB.rg - 1.0, 0.0) * 0.9);'
          : 'vec2 sl = slA * 1.1 + (dD.rg - 0.5) * T * 0.9;\n' +
            'sl += (dB.rg - 0.5) * mat2(0.80, 0.60, -0.60, 0.80) * 0.95;\n' +
            'sl += (dC.rg - 0.5) * mat2(0.28, -0.96, 0.96, 0.28) * 0.65;\n' +
            'normal = normalize(normal - (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xyz);'));
    };
    mat.customProgramCacheKey = function () { return rock ? 'rock' : 'ground'; };
    return mat;
  }

  // --------------------------------------------------------------------------
  // Terrain: fine mesh where the rover drives, then the polar mountains
  // --------------------------------------------------------------------------
  var TERRAIN_SIZE = 500;

  function mountains(x, z) {
    var r = Math.hypot(x, z);
    var up = Math.min(1, Math.max(0, (r - 270) / 480));
    if (!up) return 0;
    var n = fbm2(x * 0.0042 + 11.3, z * 0.0042 + 57.1);
    var ridge = 1 - Math.abs(fbm2(x * 0.011 + 3.7, z * 0.011 + 8.8) * 2.13 - 1);
    return up * up * (3 - 2 * up) * (Math.pow(n, 1.6) * 150 + ridge * ridge * 34 - 22);
  }

  function buildTerrain(moonScene) {
    detailTex = bakeDetail(isMobile ? 256 : 512);
    var mat = regolith(new THREE.MeshStandardMaterial({ color: 0x393734, roughness: 1, metalness: 0 }));

    // vertices are packed toward the landing site, where the camera is low
    var segs = isMobile ? 160 : 288, half = TERRAIN_SIZE / 2;
    var geo = new THREE.PlaneGeometry(2, 2, segs, segs);
    geo.rotateX(-Math.PI / 2); // rotate geometry, not mesh: world coords stay simple
    var pos = geo.attributes.position, i, x, z;
    function spread(u) { return half * u * (0.45 + 0.55 * u * u); }
    for (i = 0; i < pos.count; i++) {
      x = spread(pos.getX(i)); z = spread(pos.getZ(i));
      pos.setXYZ(i, x, heightAt(x, z), z);
    }
    geo.computeVertexNormals();
    var terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = terrain.castShadow = true;
    moonScene.add(terrain);

    // horizon: starts just under the edge of the mesh above
    var A = isMobile ? 180 : 360, R = isMobile ? 18 : 34, pts = [], idx = [];
    for (var k = 0; k <= R; k++) for (var a = 0; a <= A; a++) {
      var r = 236 * Math.pow(1900 / 236, k / R), th = a / A * Math.PI * 2;
      x = Math.cos(th) * r; z = Math.sin(th) * r;
      var inside = Math.max(Math.abs(x), Math.abs(z)) < half;
      pts.push(x, heightAt(x, z) + mountains(x, z) - (inside ? 1.5 : 0), z);
      if (k < R && a < A) {
        var q = k * (A + 1) + a;
        idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1);
      }
    }
    var far = new THREE.BufferGeometry();
    far.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    far.setIndex(idx);
    far.computeVertexNormals();
    moonScene.add(new THREE.Mesh(far, mat));

    scatterStones(moonScene);
    buildTracks(moonScene);
    return terrain;
  }

  // --------------------------------------------------------------------------
  // Stones: a rounded lump with a few broken faces, in three shapes
  // --------------------------------------------------------------------------
  function stoneGeometry(seed, detail) {
    var src = new THREE.IcosahedronGeometry(1, detail).attributes.position;
    var map = {}, pts = [], idx = [], cuts = [], i, v = new THREE.Vector3();
    for (i = 0; i < 13; i++) {
      cuts.push(new THREE.Vector3(hash2(seed, i) - 0.5, hash2(seed, i + 40) - 0.5, hash2(seed, i + 80) - 0.5).normalize());
    }
    for (i = 0; i < src.count; i++) {
      v.fromBufferAttribute(src, i).normalize();
      var key = Math.round(v.x * 1e3) + '|' + Math.round(v.y * 1e3) + '|' + Math.round(v.z * 1e3);
      if (map[key] === undefined) {
        map[key] = pts.length / 3;
        var r = 0.78 + 0.5 * vnoise(v.x * 1.7 + v.z * 0.9 + seed * 7 + 9, v.y * 1.7 - v.z * 1.3 + 9);
        cuts.forEach(function (c, n) {
          var d = v.dot(c), lim = 0.50 + 0.24 * hash2(seed, n + 120);
          if (d * r > lim) r = lim / d;
        });
        r += 0.05 * (vnoise(v.x * 7 + v.z * 3 + 40, v.y * 7 - v.z * 4 + 40) - 0.5);
        pts.push(v.x * r * 1.15, v.y * r * 0.78, v.z * r);
      }
      idx.push(map[key]);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  var boulders = [];            // big enough to stop the rover: {x, z, r}
  function scatterStones(moonScene) {
    var mat = regolith(new THREE.MeshStandardMaterial({ color: 0x393734, roughness: 1, metalness: 0 }), true);
    var total = isMobile ? 700 : 1700, lots = [[], [], [], []];
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (var i = 0; i < total; i++) {
      var size = Math.min(0.045 * Math.pow(hash2(i, 77) * 0.5 + 0.0015, -0.62), 2.4);
      var th = hash2(i, 311) * Math.PI * 2, r = 4 + 135 * Math.pow(hash2(i, 523) * 0.6, 0.8);
      var x = Math.cos(th) * r, z = Math.sin(th) * r;
      if (Math.hypot(x + 15, z + 20) < 6 + size) continue;            // Starship pad
      if (size > 0.3 && r < 19) continue;                             // rover's own loop
      if (size > 0.3) boulders.push({ x: x, z: z, r: size });
      e.set(hash2(i, 5) * 0.7, hash2(i, 6) * 6.28, hash2(i, 7) * 0.7);
      m.compose(new THREE.Vector3(x, heightAt(x, z) + size * 0.22, z), q.setFromEuler(e), new THREE.Vector3(size, size, size));
      lots[size > 0.3 ? 1 + i % 3 : 0].push(m.clone());
    }
    lots.forEach(function (list, n) {
      if (!list.length) return;
      var mesh = new THREE.InstancedMesh(stoneGeometry(n + 3, n ? 7 : 2), mat, list.length);
      list.forEach(function (mm, k) { mesh.setMatrixAt(k, mm); });
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = function () {};
      moonScene.add(mesh);
    });
  }

  // The samples to collect: few, spread out, and green under a tall green beam,
  // because every other stone on the Moon is grey.
  var SAMPLES = 6;
  function buildSamples(moonScene) {
    var cv = document.createElement('canvas');
    cv.width = 4; cv.height = 128;
    var c = cv.getContext('2d'), fade = c.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, 'rgba(255,255,255,0)'); fade.addColorStop(1, 'rgba(255,255,255,.75)');
    c.fillStyle = fade; c.fillRect(0, 0, 4, 128);
    var glow = { color: 0x3dff8f, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
    var beamGeo = new THREE.CylinderGeometry(0.1, 0.1, 14, 10, 1, true), ringGeo = new THREE.RingGeometry(1.15, 1.35, 48);
    var beamMat = new THREE.MeshBasicMaterial(Object.assign({ map: new THREE.CanvasTexture(cv) }, glow));
    var ringMat = new THREE.MeshBasicMaterial(Object.assign({ opacity: 0.7 }, glow));
    beamGeo.translate(0, 7, 0); ringGeo.rotateX(-Math.PI / 2);
    var out = [], shapes = [stoneGeometry(21, 6), stoneGeometry(22, 6), stoneGeometry(23, 6)];
    // the spacing asked for shrinks at each failed draw, so the loop always ends
    for (var gap = 26; out.length < SAMPLES; gap *= 0.995) {
      var x = (Math.random() - 0.5) * 100, z = (Math.random() - 0.5) * 100;
      if (Math.hypot(x + 15, z + 20) < 8 || Math.hypot(x, z) < 6 ||
          boulders.some(function (b) { return Math.hypot(b.x - x, b.z - z) < b.r + 3; }) ||
          out.some(function (r) { return Math.hypot(r.position.x - x, r.position.z - z) < gap; })) continue;
      var rock = new THREE.Mesh(shapes[out.length % 3], regolith(new THREE.MeshStandardMaterial({ color: 0x2fae62, emissive: 0x0d5a2c, roughness: 0.8, metalness: 0 }), true));
      var size = 0.5 + Math.random() * 0.1;
      rock.castShadow = rock.receiveShadow = true;
      rock.userData = { id: out.length, run: 0, y: heightAt(x, z) + 0.15, size: size, turn: Math.random() * 6.28 };
      rock.position.set(x, rock.userData.y, z);
      rock.visible = false;               // shown only while driving
      var mark = new THREE.Group(), beam = new THREE.Mesh(beamGeo, beamMat), ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.12;
      beam.raycast = ring.raycast = function () {};
      mark.add(beam, ring);
      mark.scale.setScalar(1 / size);
      rock.add(mark);
      rock.userData.mark = mark;
      moonScene.add(rock);
      out.push(rock);
    }
    resetSamples(out);
    return out;
  }

  // Everything back on the ground, as built. `run` tells a pickup animation
  // still in the air that its rock has been put back.
  function resetSamples(rocks) {
    rocks.forEach(function (r) {
      var u = r.userData;
      u.collected = false; u.run++; u.mark.visible = true;
      r.position.y = u.y; r.scale.setScalar(u.size); r.rotation.set(0, u.turn, 0);
      r.material.emissive.setHex(0x0d5a2c); r.material.emissiveIntensity = 1;
    });
    window.rocksCollected = 0;
    distTotal = 0; startedAt = null; clearTimeout(rewardTimer); rewardTimer = null;
    if (rewardEl) rewardEl.classList.remove('visible');
    if (moonViper) gild(false);
  }

  // --------------------------------------------------------------------------
  // Wheel tracks: a recycled strip of pressed-soil prints
  // --------------------------------------------------------------------------
  var tracks, trackIndex = 0, lastPrint = null;
  var GAUGE = 0.64, PRINT = 0.3;

  function buildTracks(moonScene) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    var c = cv.getContext('2d'), n;
    c.filter = 'blur(2px)';
    c.fillStyle = 'rgba(58,56,53,0.5)'; c.fillRect(9, -8, 46, 80);
    for (n = -1; n < 5; n++) {
      c.fillStyle = 'rgba(18,17,16,0.6)'; c.fillRect(10, n * 16 + 2, 44, 5);
      c.fillStyle = 'rgba(128,125,119,0.35)'; c.fillRect(10, n * 16 + 9, 44, 3);
    }
    c.fillStyle = 'rgba(132,129,123,0.4)'; c.fillRect(5, -8, 4, 80);   // soil pushed aside
    c.fillStyle = 'rgba(14,14,13,0.45)'; c.fillRect(55, -8, 4, 80);
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    var geo = new THREE.PlaneGeometry(0.3, PRINT * 1.03);
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, metalness: 0 });
    // drawn a hair nearer the eye, so uneven ground never swallows a print
    mat.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n gl_Position = projectionMatrix * vec4(mvPosition.xyz * 0.985, 1.0);');
    };
    tracks = new THREE.InstancedMesh(geo, mat, isMobile ? 1600 : 4000);
    tracks.count = 0;
    tracks.frustumCulled = false;
    tracks.receiveShadow = true;
    tracks.raycast = function () {};
    moonScene.add(tracks);
  }

  var trM = new THREE.Matrix4(), trQ = new THREE.Quaternion(), trP = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function drawTracks(rover) {
    if (!tracks) return;
    var p = rover.position;
    if (lastPrint && Math.hypot(p.x - lastPrint.x, p.z - lastPrint.z) < PRINT) return;
    lastPrint = { x: p.x, z: p.z };
    var cap = tracks.instanceMatrix.count, h = rover.rotation.y, lx = Math.cos(h), lz = -Math.sin(h);
    [1, -1].forEach(function (side) {
      trP.set(p.x + lx * GAUGE * side, 0, p.z + lz * GAUGE * side);
      trP.y = heightAt(trP.x, trP.z) + 0.01;
      tracks.setMatrixAt(trackIndex, trM.compose(trP, trQ.copy(rover.quaternion), one));
      trackIndex = (trackIndex + 1) % cap;
      tracks.count = Math.min(cap, tracks.count + 1);
    });
    tracks.instanceMatrix.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Dust: with no air there is no cloud. Every grain flies its own arc and
  // falls back at lunar gravity.
  // --------------------------------------------------------------------------
  var GRAINS = isMobile ? 500 : 1400, dust, dustVel = [], dustIndex = 0;

  function initDust(moonScene) {
    var pos = new Float32Array(GRAINS * 3).fill(-9999);
    for (var i = 0; i < GRAINS; i++) dustVel.push(null);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x6f6c67, size: 0.017, transparent: true, opacity: 0.75, depthWrite: false }));
    dust.frustumCulled = false;
    dust.raycast = function () {};
    moonScene.add(dust);
  }

  function emitDust(rover, back, speed) {
    if (reducedMotion) return;
    var h = rover.rotation.y, lx = Math.cos(h), lz = -Math.sin(h), p = dust.geometry.attributes.position;
    for (var n = Math.ceil(speed * (isMobile ? 0.8 : 2)); n > 0; n--) {
      var side = n % 2 ? 1 : -1, x = rover.position.x + (lx * side * (GAUGE + (Math.random() - 0.5) * 0.25)) + back.x * 0.55;
      var z = rover.position.z + (lz * side * (GAUGE + (Math.random() - 0.5) * 0.25)) + back.z * 0.55;
      var push = speed * (0.12 + Math.random() * 0.3), spread = (Math.random() - 0.5) * 0.5;
      p.setXYZ(dustIndex, x, heightAt(x, z) + 0.08, z);
      dustVel[dustIndex] = [back.x * push + lx * spread, speed * (0.05 + Math.random() * Math.random() * 0.22), back.z * push + lz * spread];
      dustIndex = (dustIndex + 1) % GRAINS;
    }
  }

  function updateDust(dt) {
    var p = dust.geometry.attributes.position, live = false;
    for (var i = 0; i < GRAINS; i++) {
      var v = dustVel[i];
      if (!v) continue;
      live = true;
      v[1] -= 1.62 * dt;
      var x = p.getX(i) + v[0] * dt, y = p.getY(i) + v[1] * dt, z = p.getZ(i) + v[2] * dt;
      if (v[1] < 0 && y < heightAt(x, z)) { dustVel[i] = null; y = -9999; }
      p.setXYZ(i, x, y, z);
    }
    if (live) p.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Light: one hard low Sun, its bounce off the soil, and nothing else
  // --------------------------------------------------------------------------
  var SUN = new THREE.Vector3(130, 46, 150).normalize(), sunLight;

  function initLight(moonScene, moonRenderer) {
    moonRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    moonRenderer.outputEncoding = THREE.sRGBEncoding;
    moonRenderer.shadowMap.enabled = true;
    moonRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    moonScene.add(new THREE.HemisphereLight(0x0b0f18, 0x8f8a80, 0.55));
    sunLight = new THREE.DirectionalLight(0xfff4e6, 4.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.setScalar(isMobile ? 1024 : 2048);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 420;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.06;
    moonScene.add(sunLight, sunLight.target);
    aimShadows(null);
  }

  // The shadow map covers a small area: keep it round the rover while driving,
  // moved by whole shadow pixels so the edges do not crawl.
  var shU = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize();
  var shV = new THREE.Vector3().crossVectors(SUN, shU), shBox = 0;
  function aimShadows(rover) {
    var box = rover ? 34 : 75, cam = sunLight.shadow.camera, t = sunLight.target.position;
    if (box !== shBox) {
      shBox = box;
      cam.left = cam.bottom = -box; cam.right = cam.top = box;
      cam.updateProjectionMatrix();
    }
    if (rover) t.copy(rover.position); else t.set(0, 0, 0);
    var px = 2 * box / sunLight.shadow.mapSize.x, u = t.dot(shU), v = t.dot(shV);
    t.addScaledVector(shU, Math.round(u / px) * px - u).addScaledVector(shV, Math.round(v / px) * px - v);
    sunLight.position.copy(t).addScaledVector(SUN, 200);
  }

  // Metal and glass need something to reflect: black sky, lit ground, the Sun.
  function dressCraft(moonRenderer, groups) {
    var s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16);
    s.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { sun: { value: SUN } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 sun; varying vec3 d; void main(){ vec3 n = normalize(d); float s = max(dot(n,sun),0.0);' +
        ' vec3 c = mix(vec3(0.30,0.285,0.26), vec3(0.004), smoothstep(-0.03,0.02,n.y));' +
        ' gl_FragColor = vec4(c + vec3(1.0,0.95,0.88)*(pow(s,220.0)*22.0), 1.0);\n#include <encodings_fragment>\n}'
    })));
    var pm = new THREE.PMREMGenerator(moonRenderer), env = pm.fromScene(s).texture;
    pm.dispose();
    var seen = [];
    groups.forEach(function (grp) {
      grp.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = !(o.material && o.material.blending === THREE.AdditiveBlending); // a flame casts none
        var m = o.material;
        if (!m || !m.isMeshStandardMaterial || seen.indexOf(m) >= 0) return;
        seen.push(m);
        m.envMap = env;
        m.color.convertSRGBToLinear();
        if (m.map) m.map.encoding = THREE.sRGBEncoding;
        m.needsUpdate = true;
      });
    });
  }

  // --------------------------------------------------------------------------
  // Driving physics: velocity + inertia, terrain following, chassis tilt
  // --------------------------------------------------------------------------
  var drive = { v: 0 };

  function stepRover(rover, state, boost, animationSpeed, dt) {
    var accel = 14.0, drag = 2.2, maxV = 9.0 * (boost ? 1.9 : 1.0) * Math.max(animationSpeed, 0.25);
    if (state.forward) drive.v += accel * dt;
    if (state.backward) drive.v -= accel * dt * 0.7;
    drive.v -= drive.v * drag * dt;
    drive.v = Math.max(-maxV * 0.55, Math.min(maxV, drive.v));
    if (Math.abs(drive.v) < 0.01 && !state.forward && !state.backward) drive.v = 0;

    var turn = 1.6 * dt * (drive.v >= 0 ? 1 : -1);
    if (state.left) rover.rotation.y += turn;
    if (state.right) rover.rotation.y -= turn;

    var fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(rover.quaternion);
    rover.position.addScaledVector(fwd, drive.v * dt);

    // clamp to explorable area
    var lim = TERRAIN_SIZE * 0.46;
    rover.position.x = Math.max(-lim, Math.min(lim, rover.position.x));
    rover.position.z = Math.max(-lim, Math.min(lim, rover.position.z));

    // boulders stop the rover instead of passing through it
    boulders.forEach(function (b) {
      var dx = rover.position.x - b.x, dz = rover.position.z - b.z, d = Math.hypot(dx, dz), min = b.r + 0.75;
      if (d < min && d > 0) { rover.position.x = b.x + dx / d * min; rover.position.z = b.z + dz / d * min; }
    });

    // terrain following + chassis attitude from fore/aft & left/right samples
    var x = rover.position.x, z = rover.position.z;
    var h = heightAt(x, z);
    rover.position.y = h;
    var ahead = heightAt(x + fwd.x * 1.4, z + fwd.z * 1.4);
    var behindH = heightAt(x - fwd.x * 1.4, z - fwd.z * 1.4);
    var right = new THREE.Vector3(1, 0, 0).applyQuaternion(rover.quaternion);
    var rH = heightAt(x + right.x * 1.1, z + right.z * 1.1);
    var lH = heightAt(x - right.x * 1.1, z - right.z * 1.1);
    var targetPitch = Math.atan2(behindH - ahead, 2.8);
    var targetRoll = Math.atan2(lH - rH, 2.2);
    rover.rotation.x += (targetPitch - rover.rotation.x) * Math.min(1, dt * 6);
    rover.rotation.z += (targetRoll - rover.rotation.z) * Math.min(1, dt * 6);

    // wheel spin
    if (rover.userData.wheels) {
      rover.userData.wheels.forEach(function (w) {
        w.rotation.y -= drive.v * dt / 0.34; // rolls without slipping
      });
    }

    // dust + tracks while moving
    if (Math.abs(drive.v) > 0.6) {
      var back = fwd.clone().multiplyScalar(-Math.sign(drive.v));
      emitDust(rover, back, Math.abs(drive.v));
      drawTracks(rover);
    }
    return drive.v;
  }

  // --------------------------------------------------------------------------
  // HUD + reward card (DOM)
  // --------------------------------------------------------------------------
  var hudEl, rewardEl, act, distTotal = 0, lastPos = null, startedAt = null, rewardTimer = null;

  function el(id) { return document.getElementById(id); }

  // actions: { exit, project, again }
  function buildHUD(actions) {
    if (hudEl) return;
    act = actions;
    var panel = el('leftPanel');
    hudEl = document.createElement('div');
    hudEl.id = 'missionHud';
    hudEl.innerHTML =
      '<div class="hud-count"><b id="hudRocks"></b><span>green rocks</span></div>' +
      '<div class="hud-near"><svg id="hudArrow" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2 20 21 12 16.5 4 21Z" fill="currentColor"/></svg>' +
      '<span>Nearest</span><b id="hudNear"></b></div>' +
      '<div class="hud-drive"><span><i id="hudSpeed">0.0</i> m/s</span><span>heading <i id="hudHeading">000</i>°</span><span><i id="hudDist">0</i> m driven</span></div>';
    panel.appendChild(hudEl);

    var exitBtn = document.createElement('button');
    exitBtn.id = 'missionExit';
    exitBtn.type = 'button';
    exitBtn.textContent = 'Exit mission';
    exitBtn.addEventListener('click', function () { act.exit(); });
    panel.appendChild(exitBtn);

    rewardEl = document.createElement('div');
    rewardEl.id = 'missionReward';
    rewardEl.setAttribute('role', 'status');
    rewardEl.innerHTML =
      '<svg class="rw-medal" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 4h10l4 18-8 4zM44 4H34l-4 18 8 4z" fill="#3d7bd9"/><circle cx="32" cy="41" r="19" fill="#f2b632"/><circle cx="32" cy="41" r="14.5" fill="none" stroke="#fff3c9" stroke-width="2"/><path d="m32 31 3 6.6 7.2.8-5.4 4.9 1.5 7.1L32 46.8l-6.300 3.600 1.500-7.100-5.400-4.900 7.200-.8z" fill="#fff3c9"/></svg>' +
      '<h3>Mission complete</h3>' +
      '<p class="rw-score"></p>' +
      '<p class="rw-fact">VIPER turns gold. NASA designed the real rover to look for water ice near the Moon\'s South Pole.</p>' +
      '<div class="rw-do"><button type="button" data-do="project">Read the VIPER project</button>' +
      '<button type="button" data-do="again">Play again</button>' +
      '<button type="button" data-do="exit">Back to the Moon</button></div>';
    rewardEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]');
      if (b) act[b.dataset.do]();
    });
    panel.appendChild(rewardEl);
  }

  // The prize stays on the rover until the game is played again
  function gild(on) {
    moonViper.traverse(function (o) {
      var m = o.material;
      if (!m || !m.isMeshStandardMaterial) return;
      if (!m.userData.plain) m.userData.plain = m.color.getHex();
      m.color.setHex(on ? 0xffa01e : m.userData.plain);
    });
  }

  function reward() {
    var s = Math.round((performance.now() - startedAt) / 1000);
    rewardEl.querySelector('.rw-score').textContent = moonRocks.length + ' rocks · ' +
      Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s · ' + Math.round(distTotal) + ' m driven';
    rewardEl.classList.add('visible');
  }

  function showMission(actions) {
    buildHUD(actions);
    // a finished game starts afresh, an unfinished one goes on
    if (rocksCollected === moonRocks.length) resetSamples(moonRocks);
    hudEl.classList.add('visible');
    el('missionExit').classList.add('visible');
    lastPos = null;
  }

  function hideMission() {
    if (!hudEl) return;
    clearTimeout(rewardTimer); rewardTimer = null;
    [hudEl, rewardEl, el('missionExit')].forEach(function (e) { e.classList.remove('visible'); });
  }

  function updateHUD(rover, speed) {
    if (!hudEl || !hudEl.classList.contains('visible')) return;
    if (startedAt === null) startedAt = performance.now();
    if (lastPos) distTotal += rover.position.distanceTo(lastPos);
    lastPos = rover.position.clone();
    var ry = rover.rotation.y, near = Infinity, dx = 0, dz = 0;
    moonRocks.forEach(function (r) {
      var x = r.position.x - rover.position.x, z = r.position.z - rover.position.z, d = Math.hypot(x, z);
      if (!r.userData.collected && d < near) { near = d; dx = x; dz = z; }
    });
    var done = near === Infinity, arrow = el('hudArrow');
    if (!done) {
      var deg = Math.round(Math.atan2(dx * Math.cos(ry) - dz * Math.sin(ry), -dx * Math.sin(ry) - dz * Math.cos(ry)) * 180 / Math.PI);
      arrow.dataset.deg = deg;
      arrow.style.transform = 'rotate(' + deg + 'deg)';
    }
    hudEl.classList.toggle('done', done);
    el('hudNear').textContent = done ? 'all found' : Math.round(near) + ' m';
    el('hudRocks').textContent = rocksCollected + '/' + moonRocks.length;
    el('hudSpeed').textContent = Math.abs(speed).toFixed(1);
    el('hudHeading').textContent = String(Math.round((-ry * 180 / Math.PI % 360 + 360) % 360) % 360).padStart(3, '0');
    el('hudDist').textContent = Math.round(distTotal);
    // once the rover's blue glint is over it turns gold, and is seen before the card covers it
    if (done && !rewardTimer) rewardTimer = setTimeout(function () { gild(true); rewardTimer = setTimeout(reward, 1800); }, 900);
  }

  window.MoonMission = {
    heightAt: heightAt,
    buildTerrain: buildTerrain,
    buildSamples: buildSamples,
    resetSamples: resetSamples,
    boulders: boulders,
    initLight: initLight,
    aimShadows: aimShadows,
    dressCraft: dressCraft,
    sun: SUN,
    initDust: initDust,
    updateDust: updateDust,
    stepRover: stepRover,
    showMission: showMission,
    hideMission: hideMission,
    updateHUD: updateHUD
  };
})();
