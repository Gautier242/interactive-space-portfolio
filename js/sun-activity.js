// ============================================================================
// THE SUN
// Photograph-based photosphere with real limb darkening, shown as through a
// solar filter: matte at every distance, so it never drowns the map. Only
// `glare` (0..1, set by demo/framing.js near the Earth) makes it dazzle.
// Around it one shader draws the corona, the prominences on the limb and the
// coronal mass ejections; each one starts with a flare on the surface.
// Exposes window.SunActivity = { init, update, erupt, glare }.
// ============================================================================
(function () {
  'use strict';

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SUN_R = 18;               // matches the sun sphere radius in app.js
  var clock = 0;                // internal seconds, advanced by update(dt)

  var photosphereMat = null;
  var haloMat = null;
  var ERUPTION = 18, PAUSE = 7;  // clock seconds (the clock runs at twice real time)
  var phase = -0.2;             // of the current eruption: 0..1, negative while quiet
  var axis = { value: null };   // world direction it leaves in, shared by both shaders

  // --------------------------------------------------------------------------
  // Photosphere: photo texture and limb darkening
  // --------------------------------------------------------------------------
  function makePhotosphere(onReady) {
    // planets-real.js owns which variant of a texture this device gets and
    // when (1k first at high priority, 2k once the scene is up).
    var tx = PlanetsReal.tex('2k_sun.webp', onReady);
    tx.wrapS = THREE.RepeatWrapping;
    photosphereMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tx }, uHighlight: { value: 0 }, uGlare: { value: 0 },
        uAxis: axis, uFlash: { value: 0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vNormalW;',
        'varying vec3 vViewDir;',
        'void main(){',
        '  vUv=uv;',
        '  vNormalW=normalize(mat3(modelMatrix)*normal);',
        '  vec4 w=modelMatrix*vec4(position,1.0);',
        '  vViewDir=normalize(cameraPosition-w.xyz);',
        '  gl_Position=projectionMatrix*viewMatrix*w;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap; uniform float uHighlight, uGlare, uFlash; uniform vec3 uAxis;',
        'varying vec2 vUv; varying vec3 vNormalW; varying vec3 vViewDir;',
        'void main(){',
        '  vec3 raw = texture2D(uMap, vUv).rgb;',
        // the source photo is a false-colour red-orange; keep its structure but
        // give it the deep orange-gold of a filtered telescope view
        '  float lum = dot(raw, vec3(0.299,0.587,0.114));',
        '  vec3 col = mix(vec3(0.30,0.055,0.006), vec3(1.0,0.46,0.11), smoothstep(0.15,0.95,lum));',
        '  float ndv=clamp(dot(normalize(vNormalW),normalize(vViewDir)),0.0,1.0);',
        // real limb darkening: the edge is dimmer and redder than the centre
        '  col *= mix(vec3(0.42,0.20,0.09), vec3(1.0), pow(ndv,0.55));',
        '  col = mix(col*0.62, col*2.0 + vec3(3.6,3.2,2.7)*(0.45+0.55*ndv), uGlare);',
        // the flare: a bright knot and its glow where the eruption leaves
        '  float k = 1.0 - dot(normalize(vNormalW), uAxis);',
        '  col += uFlash * (vec3(2.2,1.7,1.1)*exp(-k*900.0*(0.6+lum)) + vec3(0.9,0.42,0.12)*exp(-k*90.0));',
        '  col *= 1.0 + 0.45*uHighlight;',
        '  gl_FragColor=vec4(col,1.0);',
        '}'
      ].join('\n')
    });
    return photosphereMat;
  }

  // --------------------------------------------------------------------------
  // Corona, prominences and mass ejections: one quad facing the camera, in
  // units of the Sun's radius. The sphere itself hides what is behind it.
  // --------------------------------------------------------------------------
  function makeHalo(sun) {
    haloMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGlare: { value: 0 }, uAxis: axis, uPhase: { value: -1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vDir; varying float vLimb;
        void main() {
          float R = ${SUN_R.toFixed(1)} * length(modelMatrix[0].xyz);
          vec3 c = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, n = normalize(-c);
          vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), n)), y = cross(n, x);
          vec3 v = x * position.x + y * position.y;
          vDir = v * mat3(viewMatrix);                 // back to world axes
          // up close the visible edge of a sphere is wider than its radius
          vLimb = 1.0 / sqrt(max(0.05, 1.0 - R * R / dot(c, c)));
          gl_Position = projectionMatrix * vec4(c + v * R, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime, uGlare, uPhase; uniform vec3 uAxis;
        varying vec3 vDir; varying float vLimb;
        float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float noise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.0) + 0.15 * noise(p * 4.3 + 3.0); }
        // thin bright threads, the way magnetic field lines hold the gas
        float threads(vec3 p) { float a = 1.0 - abs(2.0 * fbm(p) - 1.0); return pow(a, 9.0); }
        float bell(float x) { return exp(-x * x); }
        void main() {
          float r = length(vDir) / vLimb, h = max(r - 1.0, 0.0);
          if (r < 0.9 || r > 6.0) discard;
          vec3 d = normalize(vDir);
          // corona: tight at the limb, thin streamers further out
          float rays = pow(fbm(d * 4.0 + uTime * 0.01), 2.0) * 2.2;
          vec3 c = vec3(1.0, 0.62, 0.30) * (0.17 * exp(-h * 13.0) + 0.10 * rays * exp(-h * 2.4)) * (1.0 + 1.5 * uGlare);
          // prominences: glowing gas standing on the limb
          float p = smoothstep(0.54, 0.72, noise(d * 5.0 + vec3(uTime * 0.012)));
          float gas = threads(d * 13.0 + vec3(0.0, h * 9.0 - uTime * 0.03, h * 6.0));
          c += vec3(1.0, 0.24, 0.05) * p * (0.25 + 1.6 * gas) * exp(-h * 15.0) * 0.9;
          // mass ejection: bright front, dark cavity, bright core of cool gas
          if (uPhase > 0.0) {
            float grow = 0.05 + 0.50 * uPhase;   // half a solar radius high at the most
            float up = (r * dot(d, uAxis) - 1.0) / grow;                      // 0 at the surface, 1 at the front
            float side = r * dot(d, normalize(cross(uAxis, cameraPosition))) / grow;
            float open = 0.30 + 0.70 * sqrt(clamp(up, 0.0, 1.0));             // narrow foot, wide head
            float a = side / open;
            // turbulence: nothing in it is a clean curve
            vec3 w = vec3(a * 3.2, up * 3.2, uTime * 0.04);
            a += (fbm(w) - 0.5) * 0.34; up += (fbm(w + 19.0) - 0.5) * 0.30 * smoothstep(0.0, 0.4, up);
            // strands run from the foot to the front
            float strands = threads(vec3(a * 11.0, up * 2.4, 5.0)), n = fbm(vec3(a * 9.0, up * 9.0, 2.0));
            float e = length(vec2((up - 0.5) / 0.5, a / 0.46));
            float inside = 1.0 - smoothstep(0.80, 1.08, e);
            float front = bell((e - 0.96) / (e > 0.96 ? 0.13 : 0.24)) * (0.10 + 0.90 * smoothstep(0.15, 0.9, up)) * (0.35 + 1.1 * n);
            float body = inside * (0.05 * n + 0.10 * strands) * smoothstep(0.0, 0.3, up);
            float core = inside * bell((up - 0.36 - 0.5 * a * a - (n - 0.5) * 0.3) / 0.13) * bell(a / 0.22) * (0.9 * n + 1.1 * strands);
            float legs = inside * bell((abs(a) - 0.16) / 0.06) * step(0.0, up) * (1.0 - smoothstep(0.1, 0.45, up)) * (0.2 + strands);
            float life = smoothstep(0.0, 0.06, uPhase) * pow(1.0 - uPhase, 1.4);
            c += life * (vec3(1.0, 0.60, 0.32) * (front * (0.42 + 0.35 * strands) + body) + vec3(1.0, 0.33, 0.10) * (core + legs));
          }
          gl_FragColor = vec4(c * (1.0 - smoothstep(3.5, 6.0, r)), 1.0);
        }`
    });
    var quad = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), haloMat);
    quad.frustumCulled = false;   // the shader places it, not the matrix
    sun.add(quad);
  }

  // Starts an eruption on the edge of the Sun as seen from here, where it
  // shows best. `at` (0..1) enters it part way.
  function erupt(at) {
    var out = camera.position.clone().normalize(), a = Math.random() * Math.PI * 2;
    var x = new THREE.Vector3(0, 1, 0).cross(out).normalize(), y = out.clone().cross(x);
    axis.value.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a) * 0.8)
      .addScaledVector(out, 0.3).normalize();
    phase = at || 0;
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------
  function init(sun) {
    sun.material.dispose();
    axis.value = new THREE.Vector3(1, 0, 0);
    // Hidden until its surface texture is on: otherwise the corona and glow
    // showed round a black disc, then the bloom, then the surface arrived,
    // and the Sun visibly assembled itself in three or four steps.
    sun.visible = false;
    sun.material = makePhotosphere(function () { sun.visible = true; });
    sun.userData.spinSlow = false; // app.js spins it at the mapped real rate
    makeHalo(sun);
    // Only the sphere is clickable: the halo faces the camera and would
    // swallow clicks on nearby bodies like Mercury.
    sun.children.forEach(function (c) { c.raycast = function () {}; });
  }

  function update(dt, playing) {
    // capped: at a year per second the planets race, the gas must not
    dt = reducedMotion || !playing ? 0 : Math.min(dt, 0.08);
    clock += dt;
    var before = phase;
    phase += dt / (phase < 0 ? PAUSE : ERUPTION);
    if (before < 0 && phase >= 0) erupt();
    if (phase > 1) phase = -1;
    var glare = window.SunActivity.glare;
    haloMat.uniforms.uTime.value = clock;
    haloMat.uniforms.uPhase.value = phase;
    haloMat.uniforms.uGlare.value = photosphereMat.uniforms.uGlare.value = glare;
    // the flare flashes first and dies while the cloud climbs
    photosphereMat.uniforms.uFlash.value = phase < 0 ? 0 : Math.min(1, phase / 0.03) * Math.exp(-phase * 7);
  }

  window.SunActivity = { init: init, update: update, erupt: erupt, glare: 0 };
})();
