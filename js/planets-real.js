// ============================================================================
// v3 — photorealistic planetary rendering
// Real imagery-derived textures (Solar System Scope, CC BY 4.0) for the nine
// textured bodies + Earth's Moon; Earth gets a day/night/ocean/cloud shader with
// a drifting cloud layer; Saturn's ring uses the real ring-alpha strip with an
// analytic planet shadow; every planet carries its true axial tilt. Small
// moons and asteroids (no public imagery at useful resolution) use muted
// procedural crater/ice/band materials so they read as grey rocky bodies.
// Exposes window.PlanetsReal = { createPlanet, addRing, applySunTexture,
//                                setHighlight, update }.
// ============================================================================
(function () {
  'use strict';

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var timeUniforms = [];
  var cloudShift = { value: 0 };   // shared by every Earth

  // ---- load order ------------------------------------------------------------
  // The page loads in stages so what a visitor sees first is complete first:
  //   1. the welcome card (welcome.js, before any 3D script)
  //   2. the two publication figures at the top of the list (app.js) and a
  //      coarse solar system: every planet map at 1024x512, ~0.7 MB instead
  //      of 3.2 MB, the Sun's first and at high priority   -> 'coarse'
  //   3. the publication figures further down the list (app.js) -> 'pubs'
  //   4. every planet map at 2048x1024, swapped into the same Texture object,
  //      so close-ups are full resolution                    -> 'hires'
  //   5. the 3D spacecraft models (real-models.js)
  // Each stage also starts on its own after a timeout, so a failed or slow
  // file can delay the next one but never block it.
  var stages = {};
  function stage(name) {
    if (stages[name]) return;
    stages[name] = true;
    document.dispatchEvent(new Event('load:' + name));
  }
  // fn runs once `name` is reached, or after fallbackMs, whichever is first
  function onStage(name, fn, fallbackMs) {
    var done = false;
    function go() { if (!done) { done = true; fn(); } }
    if (stages[name]) return go();
    document.addEventListener('load:' + name, go, { once: true });
    if (fallbackMs) setTimeout(go, fallbackMs);
  }

  // 1024x512 copies. Twelve maps at 2048x1024 are 25.2M pixels (about 134 MB
  // of texture memory with mipmaps); the copies are a quarter of that.
  // Phones stay on them for good, except Moon, Mercury and Mars (BUMPY):
  // BUMP below derives their crater relief from texture luminance at a UV
  // offset tuned for 2048 px, so they always end on the 2k map.
  var HALF = {
    '2k_earth_clouds.webp':     '1k_earth_clouds.webp',
    '2k_earth_daymap.webp':     '1k_earth_daymap.webp',
    '2k_earth_nightmap.webp':   '1k_earth_nightmap.webp',
    '2k_sun.webp':              '1k_sun.webp',
    '2k_jupiter.webp':          '1k_jupiter.webp',
    '2k_saturn.webp':           '1k_saturn.webp',
    '2k_venus_atmosphere.webp': '1k_venus_atmosphere.webp',
    '2k_uranus.webp':           '1k_uranus.webp',
    '2k_neptune.webp':          '1k_neptune.webp',
    '2k_moon.webp':             '1k_moon.webp',
    '2k_mercury.webp':          '1k_mercury.webp',
    '2k_mars.webp':             '1k_mars.webp'
  };
  var BUMPY = { '2k_moon.webp': 1, '2k_mercury.webp': 1, '2k_mars.webp': 1 };
  var HALF_RES = document.documentElement.classList.contains('mobile-device');

  function loadImg(url, priority, cb) {
    var img = new Image();
    img.fetchPriority = priority;
    img.decoding = 'async';
    img.src = url;
    // Already in memory (the Sun's map is preloaded by index.html): use it
    // now, so it is on the very first frame instead of one task later.
    if (img.complete && img.naturalWidth) return cb(img);
    img.onload = function () { cb(img); };
    img.onerror = function () { cb(null); };
  }

  var pending = 0, upgrades = [];
  // Every planet map goes through here (sun-activity.js too). onLoad fires
  // when the first image is on the texture.
  function tex(file, onLoad) {
    var t = new THREE.Texture();
    t.anisotropy = 8;
    if (/\.jpe?g$/.test(file)) t.format = THREE.RGBFormat;   // as TextureLoader did
    var small = HALF[file];
    if (small && (!HALF_RES || BUMPY[file])) upgrades.push({ t: t, file: file });
    pending++;
    loadImg('assets/textures/' + (small || file), file === '2k_sun.webp' ? 'high' : 'auto', function (img) {
      if (img) { t.image = img; t.needsUpdate = true; }
      if (onLoad) onLoad(t);
      if (--pending === 0) stage('coarse');
    });
    return t;
  }

  // Desktop only: the two bodies people look at from close up get a 4096 map,
  // once everything else (spacecraft included) has had time to arrive.
  var BIG = {
    '2k_earth_daymap.webp': 1, '2k_earth_nightmap.webp': 1, '2k_earth_clouds.webp': 1
  };
  onStage('hires', function () {
    if (HALF_RES) return;
    setTimeout(function () {
      upgrades.forEach(function (u) {
        if (!BIG[u.file]) return;
        loadImg('assets/textures/' + u.file.replace('2k_', '4k_'), 'low', function (img) {
          if (img) { u.t.image = img; u.t.needsUpdate = true; }
        });
      });
    }, 1500);
  });

  // Stage 4. All tex() calls happen while app.js builds the scene, before any
  // image can finish, so 'coarse' cannot fire early.
  onStage('pubs', function () {
    var left = upgrades.length;
    if (!left) return stage('hires');
    upgrades.forEach(function (u) {
      loadImg('assets/textures/' + u.file, 'low', function (img) {
        if (img) { u.t.image = img; u.t.needsUpdate = true; }
        if (--left === 0) stage('hires');
      });
    });
  }, 15000);


  // ---- real axial tilts (degrees) -----------------------------------------
  var TILT = {
    Mercury: 0.03, Venus: 2.6, Earth: 23.4, Moon: 6.7, Mars: 25.2,
    Jupiter: 3.1, Saturn: 26.7, Uranus: 97.8, Neptune: 28.3
  };

  var MAPS = {
    Mercury: '2k_mercury.webp',
    Venus: '2k_venus_atmosphere.webp',
    Moon: '2k_moon.webp',
    Mars: '2k_mars.webp',
    Jupiter: '2k_jupiter.webp',
    Saturn: '2k_saturn.webp',
    Uranus: '2k_uranus.webp',
    Neptune: '2k_neptune.webp'
  };

  // ==========================================================================
  // Earth: textured day/night shader + specular ocean glint + cloud sphere
  // ==========================================================================
  var LIGHT = [
    '// Everything below is computed in linear light and may exceed 1.0: the final',
    '// pass in demo/cinematic.js exposes and tone-maps it, as a camera would.',
    'vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }',
    'const float SUNLIGHT = 2.1;',
    'uniform vec3 uSunPos;   // world origin unless a scene sets it (the Moon view does)',
    '// sunlight reddens as it grazes the horizon through an atmosphere',
    'vec3 dusk(float ndl){ return mix(vec3(1.0,0.36,0.12), vec3(1.0,0.97,0.93), smoothstep(0.0,0.30,ndl)); }',
    '// hovered body: brighter, with a soft rim, so it reads as clickable while',
    '// keeping its surface (it used to be washed out to white)',
    'vec3 hover(vec3 col, float on, vec3 N, vec3 V){',
    '  float rim = pow(1.0 - clamp(dot(N,V),0.0,1.0), 6.0);',
    '  return col * (1.0 + 0.5*on) + vec3(0.55,0.72,1.0) * on * 0.7*rim;',
    '}'
  ].join('\n');

  var EARTH_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormalW;',
    'varying vec3 vWorldPos;',
    'varying vec3 vEast;',
    'varying vec3 vCenter;',
    'varying vec3 vPole;',
    'void main() {',
    '  vUv = uv;',
    '  vNormalW = normalize(mat3(modelMatrix) * normal);',
    '  vEast = mat3(modelMatrix) * vec3(normal.z, 0.0, -normal.x);',
    '  vPole = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));',
    '  vCenter = modelMatrix[3].xyz;',
    '  vec4 world = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = world.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * world;',
    '}'
  ].join('\n');

  var EARTH_FRAG = [
    'uniform sampler2D dayMap;',
    'uniform sampler2D nightMap;',
    'uniform sampler2D cloudMap;',
    'uniform float uCloudShift;',
    'uniform float uHighlight;',
    'varying vec2 vUv;',
    'varying vec3 vNormalW;',
    'varying vec3 vWorldPos;',
    'varying vec3 vEast;',
    'void main() {',
    '  vec3 N = normalize(vNormalW);',
    '  vec3 L = normalize(uSunPos - vWorldPos);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  vec3 T = vEast / max(length(vEast), 0.02);',
    '  vec3 B = cross(N, T);',
    '  float ndl = dot(N, L);',
    '  float cosLat = max(length(vEast), 0.15);',
    '  vec3 raw = texture2D(dayMap, vUv).rgb;',
    '  float ocean = smoothstep(0.02, 0.16, raw.b - raw.r) * (1.0 - smoothstep(0.35, 0.6, raw.g));',
    '  vec3 ground = lin(raw);',
    '  // deep water is almost black from orbit; the map paints it bright blue',
    '  ground = mix(ground * 1.15, ground * vec3(0.38,0.62,0.48), ocean);',
    '  // small-scale relief on land, from the map brightness',
    '  float h0 = raw.g;',
    '  float hE = texture2D(dayMap, vUv + vec2(0.0007,0.0)).g;',
    '  float hN = texture2D(dayMap, vUv + vec2(0.0,0.0010)).g;',
    '  vec3 Nb = normalize(N - (T*(hE-h0) + B*(hN-h0)) * 1.6 * (1.0-ocean));',
    '  // clouds sit above the ground: they cast a shadow displaced away from the Sun',
    '  vec2 cuv = vUv + vec2(uCloudShift, 0.0);',
    '  float cloud = pow(texture2D(cloudMap, cuv).r, 1.25);',
    '  vec2 toSun = vec2(dot(L,T)/(6.2832*cosLat), dot(L,B)/3.1416) * 0.010;',
    '  float shade = pow(texture2D(cloudMap, cuv + toSun).r, 1.25);',
    '  // cloud tops have relief too: brighter on the side facing the Sun',
    '  float puff = clamp((cloud - shade) * 1.1, -0.35, 0.35);',
    '  float direct = clamp((ndl + 0.035) / 1.035, 0.0, 1.0);',
    '  float directG = clamp((dot(Nb,L) + 0.035) / 1.035, 0.0, 1.0) * smoothstep(-0.05,0.05,ndl);',
    '  vec3 sunCol = dusk(ndl) * SUNLIGHT;',
    '  vec3 col = ground * directG * (1.0 - 0.72*shade) * sunCol;',
    '  // the Sun mirrored on open water: a broad sheen and a tight core',
    '  vec3 H = normalize(L + V);',
    '  float nh = max(dot(N,H), 0.0);',
    '  float fr = 0.03 + 0.97*pow(1.0 - max(dot(V,H),0.0), 5.0);',
    '  col += sunCol * ocean * (1.0-cloud) * fr * (pow(nh,55.0)*2.6 + pow(nh,420.0)*9.0) * smoothstep(0.0,0.12,ndl);',
    '  col = mix(col, vec3(0.80,0.82,0.85) * (direct * (1.0 + puff)) * sunCol, clamp(cloud*1.05,0.0,0.97));',
    '  // air: blue scattering that thickens toward the limb',
    '  float ndv = clamp(dot(N,V),0.0,1.0);',
    '  float air = 0.045 + 0.85*pow(1.0-ndv, 3.2);',
    '  vec3 airCol = mix(vec3(0.70,0.32,0.16), vec3(0.16,0.42,0.95), smoothstep(-0.02,0.28,ndl));',
    '  col = mix(col, airCol * direct * 1.15, clamp(air,0.0,0.85));',
    '  // city lights, only where it is truly night, veiled by the clouds',
    '  vec3 n = texture2D(nightMap, vUv).rgb;',
    '  float city = pow(max(n.r - 0.06, 0.0) * 1.07, 1.7);',
    '  float night = 1.0 - smoothstep(-0.16, 0.0, ndl);',
    '  col += vec3(1.0,0.60,0.26) * city * 1.7 * night * (1.0 - 0.8*cloud) * (0.35 + 0.65*ndv);',
    '  // starlight and airglow: the night side is dark, not a hole',
    '  col += (ground*0.8 + vec3(0.02,0.03,0.05)*cloud) * vec3(0.5,0.7,1.0) * 0.11 * ndv;',
    '  col = hover(col, uHighlight, N, V);',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  // ==========================================================================
  // Generic textured planet: Lambert terminator + tiny highlight uniform,
  // done as a shader so day/night falloff matches Earth and stays crisp.
  // ==========================================================================
  var PLANET_FRAG = [
    'uniform sampler2D map;',
    'uniform sampler2D ringMap;',
    'uniform float uRing;',
    'uniform float uHighlight;',
    'uniform float uNightFloor;',
    'uniform float uGain;',
    'uniform float uBump;',
    'varying vec2 vUv;',
    'varying vec3 vNormalW;',
    'varying vec3 vWorldPos;',
    'varying vec3 vEast;',
    'varying vec3 vCenter;',
    'varying vec3 vPole;',
    'float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }',
    'void main() {',
    '  vec3 N = normalize(vNormalW);',
    '  vec3 L = normalize(uSunPos - vWorldPos);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  vec3 raw = texture2D(map, vUv).rgb;',
    '  float ndl = dot(N, L);',
    '  float ndv = max(dot(N, V), 0.0);',
    '  float lit;',
    '  if (uBump > 0.0) {',
    '    // airless rock: texture brightness as height, so craters catch the light',
    '    // and stretch out near the terminator',
    '    vec2 e = vec2(0.0012, 0.0012);',
    '    float hC = lum(raw);',
    '    float hR = lum(texture2D(map, vUv + vec2(e.x, 0.0)).rgb);',
    '    float hU = lum(texture2D(map, vUv + vec2(0.0, e.y)).rgb);',
    '    vec3 T = vEast / max(length(vEast), 0.02);',
    '    vec3 B = cross(N, T);',
    '    vec3 Nb = normalize(N - (T*(hR-hC) + B*(hU-hC)) * uBump);',
    '    float nb = max(dot(Nb, L), 0.0) * smoothstep(-0.04, 0.05, ndl);',
    '    // dusty regolith (Lommel-Seeliger): no darkening toward the lit limb',
    '    lit = mix(nb, 1.5 * nb / (nb + ndv + 0.05), 0.45);',
    '  } else {',
    '    // deep atmosphere: soft terminator, darker limb',
    '    lit = pow(clamp((ndl + 0.03) / 1.03, 0.0, 1.0), 1.1) * (0.62 + 0.38*pow(ndv, 0.5));',
    '  }',
    '  if (uRing > 0.0) {',
    '    // shadow of the rings on the globe: follow the sunbeam to the ring plane',
    '    float k = dot(vCenter - vWorldPos, vPole) / dot(L, vPole);',
    '    if (k > 0.0) {',
    '      float r = length(vWorldPos + L*k - vCenter) / uRing;',
    '      float a = texture2D(ringMap, vec2((r - 1.24) / 1.03, 0.5)).a * step(1.24, r) * step(r, 2.27);',
    '      lit *= 1.0 - 0.85*a;',
    '    }',
    '  }',
    '  vec3 alb = lin(mix(vec3(lum(raw)), raw, 0.82)) * uGain;',
    '  vec3 col = alb * lit * vec3(1.0,0.97,0.93) * SUNLIGHT + alb * uNightFloor;',
    '  col = hover(col, uHighlight, N, V);',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  // per-body relief strength: strong on airless cratered worlds, none on gas
  var BUMP = { Moon: 3.0, Mercury: 3.0, Mars: 2.2 };
  // The photo maps are all stretched to near white; these bring each body back
  // toward its real reflectance relative to the others.
  var GAIN = { Moon: 0.5, Venus: 0.55, Saturn: 0.58, Mercury: 0.6, Mars: 0.8, Uranus: 0.75, Jupiter: 0.8 };

  // ==========================================================================
  // Procedural material for small moons/asteroids (no public imagery):
  // muted grey/tan crater and ice surfaces, same lighting model.
  // ==========================================================================
  var NOISE = [
    'vec3 hash3(vec3 p) {',
    '  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),',
    '           dot(p, vec3(269.5, 183.3, 246.1)),',
    '           dot(p, vec3(113.5, 271.9, 124.6)));',
    '  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);',
    '}',
    'float noise3(vec3 p) {',
    '  vec3 i = floor(p); vec3 f = fract(p);',
    '  vec3 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(dot(hash3(i + vec3(0,0,0)), f - vec3(0,0,0)),',
    '                     dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),',
    '                 mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)),',
    '                     dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),',
    '             mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)),',
    '                     dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),',
    '                 mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)),',
    '                     dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);',
    '}',
    'float fbm(vec3 p) {',
    '  float v = 0.0; float a = 0.5;',
    '  for (int k = 0; k < 5; k++) { v += a * noise3(p); p *= 2.03; a *= 0.5; }',
    '  return v;',
    '}',
    'float ridged(vec3 p) {',
    '  float v = 0.0; float a = 0.55;',
    '  for (int k = 0; k < 4; k++) { v += a * (1.0 - abs(noise3(p))); p *= 2.15; a *= 0.5; }',
    '  return v;',
    '}'
  ].join('\n');

  var ROCK_VERT = [
    'varying vec3 vPos;',
    'varying vec3 vNormalW;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vPos = normalize(position);',
    '  vNormalW = normalize(mat3(modelMatrix) * normal);',
    '  vec4 world = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = world.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * world;',
    '}'
  ].join('\n');

  var ROCK_FRAG = [
    'uniform float uHighlight;',
    'uniform vec3 uColDeep;',
    'uniform vec3 uColMid;',
    'uniform vec3 uColHigh;',
    'uniform float uScale;',
    'uniform float uCrater;',
    'uniform float uContrast;',
    'varying vec3 vPos;',
    'varying vec3 vNormalW;',
    'varying vec3 vWorldPos;',
    NOISE, LIGHT,
    'void main() {',
    '  vec3 p = vPos;',
    '  float v = fbm(p * uScale) * 0.5 + 0.5;',
    '  float cr = ridged(p * uScale * 3.7);',
    '  v = mix(v, v * (0.62 + 0.38 * cr), uCrater);',
    '  v = clamp((v - 0.5) * uContrast + 0.5, 0.0, 1.0);',
    '  vec3 col = mix(uColDeep, uColMid, smoothstep(0.12, 0.55, v));',
    '  col = mix(col, uColHigh, smoothstep(0.58, 0.92, v));',
    '  vec3 N = normalize(vNormalW);',
    '  vec3 L = normalize(uSunPos - vWorldPos);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  float nb = max(dot(N, L), 0.0) * (1.0 + (v-0.5)*uCrater*0.8);',
    '  float lit = mix(nb, 1.5 * nb / (nb + max(dot(N,V),0.0) + 0.05), 0.45);',
    '  col = col * lit * vec3(1.0,0.97,0.93) * SUNLIGHT + col*0.006;',
    '  col = hover(col, uHighlight, N, V);',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  // muted, astronomer-plausible albedos for the untextured bodies
  var ROCK_RECIPES = {
    Io:       { deep: 0x6b5a28, mid: 0xb0a058, high: 0xd8cfa0, scale: 3.6, crater: 0.5, contrast: 1.0 },
    Europa:   { deep: 0x8d8578, mid: 0xc7c0b2, high: 0xe8e4da, scale: 3.0, crater: 0.2, contrast: 0.8 },
    Ganymede: { deep: 0x4e463c, mid: 0x9a8d7d, high: 0xc4bbac, scale: 3.1, crater: 0.65, contrast: 1.0 },
    Callisto: { deep: 0x322e28, mid: 0x6f675c, high: 0x9d9587, scale: 3.6, crater: 1.0, contrast: 1.15 },
    Titan:    { deep: 0x8a6428, mid: 0xc09040, high: 0xe0bc7a, scale: 2.0, crater: 0.0, contrast: 0.6 },
    Enceladus:{ deep: 0xb0bcc4, mid: 0xdde5ea, high: 0xf8fafc, scale: 3.4, crater: 0.3, contrast: 0.7 },
    Rhea:     { deep: 0x5c5852, mid: 0x9d9992, high: 0xcfcbc4, scale: 3.4, crater: 0.85, contrast: 1.0 },
    Ceres:    { deep: 0x3c3a36, mid: 0x767370, high: 0xa5a2a0, scale: 3.8, crater: 1.0, contrast: 1.1 },
    Vesta:    { deep: 0x554a3c, mid: 0x998b76, high: 0xc4b8a4, scale: 3.9, crater: 1.0, contrast: 1.15 },
    Pallas:   { deep: 0x454650, mid: 0x84848f, high: 0xb2b2bd, scale: 3.8, crater: 1.0, contrast: 1.1 }
  };

  function v3c(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

  function makeEarthMaterial() {
    var clouds = tex('2k_earth_clouds.webp');
    clouds.wrapS = THREE.RepeatWrapping;   // they drift round the globe
    return new THREE.ShaderMaterial({
      uniforms: {
        dayMap: { value: tex('2k_earth_daymap.webp') },
        nightMap: { value: tex('2k_earth_nightmap.webp') },
        cloudMap: { value: clouds },
        uCloudShift: cloudShift,
        uHighlight: { value: 0 }
      },
      vertexShader: EARTH_VERT,
      fragmentShader: LIGHT + '\n' + EARTH_FRAG
    });
  }

  function makeTexturedMaterial(name) {
    return new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex(MAPS[name]) },
        uHighlight: { value: 0 },
        uNightFloor: { value: 0.006 },
        uGain: { value: GAIN[name] || 1 },
        ringMap: { value: null },
        uRing: { value: 0 },
        uBump: { value: BUMP[name] || 0 }
      },
      vertexShader: EARTH_VERT,
      fragmentShader: LIGHT + '\n' + PLANET_FRAG
    });
  }

  function makeRockMaterial(r) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uHighlight: { value: 0 },
        uColDeep: { value: v3c(r.deep) },
        uColMid: { value: v3c(r.mid) },
        uColHigh: { value: v3c(r.high) },
        uScale: { value: r.scale },
        uCrater: { value: r.crater },
        uContrast: { value: r.contrast }
      },
      vertexShader: ROCK_VERT,
      fragmentShader: ROCK_FRAG
    });
  }

  // ==========================================================================
  // Air seen edge-on: a shell slightly larger than the globe, drawn behind it.
  // Brightness follows how close each sightline passes to the surface.
  // color, thickness (planet radii), strength, twilight = how orange it turns
  // ==========================================================================
  var AIR = {
    Earth:   { c: [0.20, 0.46, 1.0],  h: 0.060, k: 1.7, twilight: 1 },
    Venus:   { c: [1.0, 0.82, 0.55],  h: 0.030, k: 1.0, twilight: 0.3 },
    Mars:    { c: [0.85, 0.55, 0.40], h: 0.022, k: 0.5, twilight: 0 },
    Titan:   { c: [0.95, 0.60, 0.25], h: 0.060, k: 0.9, twilight: 0 },
    Uranus:  { c: [0.50, 0.85, 0.95], h: 0.022, k: 0.6, twilight: 0 },
    Neptune: { c: [0.25, 0.45, 1.0],  h: 0.022, k: 0.8, twilight: 0 }
  };
  var AIR_VERT = [
    'varying vec3 vWorldPos;',
    'varying vec3 vCenter;',
    'void main() {',
    '  vec4 world = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = world.xyz;',
    '  vCenter = modelMatrix[3].xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * world;',
    '}'
  ].join('\n');
  var AIR_FRAG = [
    'uniform vec3 uSunPos;',
    'uniform vec3 uColor;',
    'uniform float uR;',
    'uniform float uH;',
    'uniform float uK;',
    'uniform float uTwilight;',
    'varying vec3 vWorldPos;',
    'varying vec3 vCenter;',
    'void main() {',
    '  vec3 dir = normalize(vWorldPos - cameraPosition);',
    '  vec3 P = cameraPosition + dir * dot(vCenter - cameraPosition, dir) - vCenter;',
    '  float h = clamp((length(P) / uR - 1.0) / uH, 0.0, 1.0);',
    '  float dens = exp(-h * 4.2) * (1.0 - h);',
    '  vec3 L = normalize(uSunPos - vCenter);',
    '  float mu = dot(normalize(P), L);',
    '  float ahead = max(dot(dir, L), 0.0);',
    '  // lit side, plus the bright ring when the Sun is behind the planet',
    '  float lit = smoothstep(-0.30, 0.35, mu) + pow(ahead, 6.0) * smoothstep(-0.75, 0.1, mu) * 1.1;',
    '  vec3 warm = mix(uColor, vec3(1.0,0.42,0.14), uTwilight * (1.0 - smoothstep(-0.25, 0.22, mu)) * (1.0 - h));',
    '  vec3 col = warm * dens * lit * uK;',
    '  // right where the Sun is about to rise, the air itself blazes',
    '  col += mix(vec3(1.0,0.72,0.42), uColor + 0.35, h) * dens * pow(ahead, 260.0) * 4.0 * uK;',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  function addAir(target, name, radius) {
    var a = AIR[name];
    if (!a) return;
    var shell = new THREE.Mesh(
      new THREE.SphereGeometry(radius * (1 + a.h) * 1.004, 96, 64),
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Vector3(a.c[0], a.c[1], a.c[2]) },
          uR: { value: radius }, uH: { value: a.h }, uK: { value: a.k },
          uTwilight: { value: a.twilight }
        },
        vertexShader: AIR_VERT, fragmentShader: AIR_FRAG,
        side: THREE.BackSide, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    shell.raycast = function () {};
    target.add(shell);
  }

  // ==========================================================================
  // Real sidereal rotation periods (hours), signed: negative = retrograde.
  // Source: NASA Planetary Fact Sheet. Tidally-locked moons are not listed
  // here — they rotate once per orbit and are handled in app.js.
  // ==========================================================================
  var ROTATION_HOURS = {
    Sun: 609.12,          // ~25.4 day equatorial
    Mercury: 1407.6,
    Venus: -5832.5,       // retrograde
    Earth: 23.9345,
    Mars: 24.6229,
    Jupiter: 9.925,
    Saturn: 10.656,
    Uranus: -17.24,       // retrograde
    Neptune: 16.11,
    Ceres: 9.074,
    Vesta: 5.342,
    Pallas: 7.813
  };
  var TIDAL_MOONS = ['Moon', 'Io', 'Europa', 'Ganymede', 'Callisto', 'Titan', 'Enceladus', 'Rhea'];

  // Perceptual mapping: real periods span ~580x (Venus vs Jupiter), which would
  // freeze the slow rotators. Compress with an exponent curve, normalized so
  // Earth spins at BASE rad/frame at 1x. Correct sign (direction) and ordering
  // are preserved; the curve only makes the extremes watchable.
  var SPIN_BASE = 0.010;        // Earth's rad/frame at 1x
  var SPIN_EXP = 0.40;
  function spinSpeedFor(name) {
    var T = ROTATION_HOURS[name];
    if (!T) return SPIN_BASE;   // unlisted bodies fall back to Earth-ish
    var mag = SPIN_BASE * Math.pow(23.9345 / Math.abs(T), SPIN_EXP);
    return T < 0 ? -mag : mag;
  }

  // createPlanet returns a tilt group: outer group carries the real axial
  // tilt, the inner sphere spins. userData.spinTarget lets the existing
  // rotation code spin the right node; userData.spinSpeed / tidalLock drive it.
  function createPlanet(d) {
    var name = d.name;
    var geo = new THREE.SphereGeometry(d.size, 128, 96);
    var mesh;

    if (name === 'Earth') {
      mesh = new THREE.Mesh(geo, makeEarthMaterial());
    } else if (MAPS[name]) {
      mesh = new THREE.Mesh(geo, makeTexturedMaterial(name));
    } else if (ROCK_RECIPES[name]) {
      mesh = new THREE.Mesh(geo, makeRockMaterial(ROCK_RECIPES[name]));
    } else {
      mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: d.color, roughness: d.roughness || 0.7, metalness: 0
      }));
    }

    addAir(mesh, name, d.size);

    var tidal = TIDAL_MOONS.indexOf(name) !== -1;
    var spin = spinSpeedFor(name);

    var tiltDeg = TILT[name] || 0;
    if (!tiltDeg) {
      mesh.userData.spinTarget = mesh;
      mesh.userData.spinSpeed = spin;
      mesh.userData.tidalLock = tidal;
      return mesh;
    }
    var group = new THREE.Group();
    group.rotation.z = tiltDeg * Math.PI / 180;
    group.add(mesh);
    group.userData.spinTarget = mesh;
    group.userData.spinSpeed = spin;
    group.userData.tidalLock = tidal;
    return group;
  }

  function sunSpinSpeed() { return spinSpeedFor('Sun'); }

  // ==========================================================================
  // Saturn ring: real ring strip mapped radially, planet shadow analytic
  // ==========================================================================
  var RING_VERT = [
    'varying vec3 vLocal;',
    'varying vec3 vWorldPos;',
    'varying vec3 vPlanetPos;',
    'varying vec3 vAxis;',
    'void main() {',
    '  vLocal = position;',
    '  vAxis = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));',
    '  vec4 world = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = world.xyz;',
    '  vPlanetPos = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * world;',
    '}'
  ].join('\n');

  var RING_FRAG = [
    'uniform sampler2D ringMap;',
    'uniform float uInner;',
    'uniform float uOuter;',
    'varying vec3 vLocal;',
    'varying vec3 vWorldPos;',
    'varying vec3 vPlanetPos;',
    'varying vec3 vAxis;',
    'void main() {',
    '  float r = length(vLocal.xy);',
    '  float t = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);',
    '  vec4 c = texture2D(ringMap, vec2(t, 0.5));',
    '  vec3 L = normalize(-vWorldPos);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  // shadow of the globe across the rings',
    '  float planetR = uInner / 1.24;',
    '  float along = dot(vPlanetPos, -L);',
    '  float perp = length(vPlanetPos + L * along);',
    '  float behind = step(length(vPlanetPos), length(vWorldPos));',
    '  float sun = 1.0 - (1.0 - smoothstep(planetR * 0.96, planetR * 1.03, perp)) * behind;',
    '  // sunlit face, or light filtering through from the other side',
    '  float face = dot(vAxis, L) * dot(vAxis, V) > 0.0 ? 1.0 : 0.35;',
    '  float glow = pow(max(dot(-V, L), 0.0), 8.0) * 1.2;   // ice sparkles when backlit',
    '  vec3 col = lin(c.rgb) * SUNLIGHT * (0.95 * face + glow) * sun + lin(c.rgb) * 0.006;',
    '  gl_FragColor = vec4(col, c.a);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  function addRing(planetGroup, planetSize) {
    var inner = planetSize * 1.24;   // ~ real proportions: C ring to A ring
    var outer = planetSize * 2.27;
    var geo = new THREE.RingGeometry(inner, outer, 180, 2);
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        ringMap: { value: tex('2k_saturn_ring_alpha.png') },
        uInner: { value: inner },
        uOuter: { value: outer }
      },
      vertexShader: RING_VERT,
      fragmentShader: LIGHT + '\n' + RING_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    // the globe needs the same strip to receive the ring shadow
    var globe = planetGroup.userData.spinTarget.material.uniforms;
    globe.ringMap.value = mat.uniforms.ringMap.value;
    globe.uRing.value = planetSize;
    // ring is added to the tilt group, so it shares Saturn's 26.7° obliquity
    planetGroup.add(ring);
    return ring;
  }

  // ==========================================================================
  // Optional photoreal sun (A/B candidate; applied only when explicitly
  // called). Real photosphere texture, slow rotation, restrained warm glow.
  // ==========================================================================
  function applySunTexture(sun) {
    sun.material.dispose();
    sun.material = new THREE.MeshBasicMaterial({ map: tex('2k_sun.webp') });
    sun.userData.spinSlow = true;

    var cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    var ctx = cv.getContext('2d');
    var g = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 214, 145, 0.5)');
    g.addColorStop(0.35, 'rgba(255, 180, 90, 0.22)');
    g.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(cv),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    glow.scale.set(85, 85, 1);
    sun.add(glow);
  }

  function setHighlight(root, on) {
    var hit = false;
    root.traverse(function (node) {
      if (node.material && node.material.uniforms && node.material.uniforms.uHighlight) {
        node.material.uniforms.uHighlight.value = on ? 1 : 0;
        hit = true;
      }
    });
    return hit;
  }

  var lastT = 0;
  function update(t) {
    if (reducedMotion) return;
    var dt = lastT ? Math.min(0.05, t - lastT) : 0.016;
    lastT = t;
    cloudShift.value = (cloudShift.value + dt * 0.0014) % 1;   // clouds drift over the surface
    for (var j = 0; j < timeUniforms.length; j++) timeUniforms[j].value = t;
  }

  window.PlanetsReal = {
    tex: tex,
    onStage: onStage,
    stage: stage,
    createPlanet: createPlanet,
    addRing: addRing,
    applySunTexture: applySunTexture,
    setHighlight: setHighlight,
    update: update,
    sunSpinSpeed: sunSpinSpeed
  };
})();
