// ============================================================================
// THE SUN
// Photograph-based photosphere in linear light with real limb darkening
// and one restrained corona. Brightness goes far above 1.0:
// the glare comes from the bloom in demo/cinematic.js.
// Exposes window.SunActivity = { init, update }.
// ============================================================================
(function () {
  'use strict';

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SUN_R = 18;               // matches the sun sphere radius in app.js
  var clock = 0;                // internal seconds, advanced by update(dt)

  var photosphereMat = null;
  var corona = [];              // {sprite, baseScale, phase}

  // --------------------------------------------------------------------------
  // Photosphere: photo texture and limb darkening
  // --------------------------------------------------------------------------
  function makePhotosphere(onReady) {
    // planets-real.js owns which variant of a texture this device gets and
    // when (1k first at high priority, 2k once the scene is up).
    var tx = PlanetsReal.tex('2k_sun.webp', onReady);
    tx.wrapS = THREE.RepeatWrapping;
    photosphereMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMap: { value: tx }, uHighlight: { value: 0 } },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vPos;',
        'varying vec3 vNormalW;',
        'varying vec3 vViewDir; varying float vSize;',
        'void main(){',
        '  vSize=length(modelMatrix[0].xyz);',
        '  vUv=uv; vPos=normalize(position);',
        '  vNormalW=normalize(mat3(modelMatrix)*normal);',
        '  vec4 w=modelMatrix*vec4(position,1.0);',
        '  vViewDir=normalize(cameraPosition-w.xyz);',
        '  gl_Position=projectionMatrix*viewMatrix*w;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform float uTime; uniform sampler2D uMap; uniform float uHighlight;',
        'varying vec2 vUv; varying vec3 vPos; varying vec3 vNormalW; varying vec3 vViewDir; varying float vSize;',
        'void main(){',
        '  vec3 raw = texture2D(uMap, vUv).rgb;',
        // the source photo is a false-colour red-orange; keep its structure but
        // give it the gold-white of a filtered telescope view
        '  float lum = dot(raw, vec3(0.299,0.587,0.114));',
        '  vec3 col = mix(vec3(0.62,0.20,0.035), vec3(1.0,0.66,0.27), smoothstep(0.22,0.88,lum));',
        '  float ndv=clamp(dot(normalize(vNormalW),normalize(vViewDir)),0.0,1.0);',
        // real limb darkening: the edge is dimmer and redder than the centre
        '  col *= mix(vec3(0.42,0.20,0.09), vec3(1.0), pow(ndv,0.55));',
        // the lens stops down close up, so the surface stays readable; from
        // afar the disc is blinding, as it should be
        '  float far = smoothstep(70.0, 260.0, length(cameraPosition) / vSize);',
        '  col = mix(col*1.9, col*3.0 + vec3(5.6,5.0,4.2)*(0.45+0.55*ndv), far);',
        '  col *= 1.0 + 0.45*uHighlight;',
        '  gl_FragColor=vec4(col,1.0);',
        '}'
      ].join('\n')
    });
    return photosphereMat;
  }

  // --------------------------------------------------------------------------
  // Corona: soft additive sprite layers that breathe
  // --------------------------------------------------------------------------
  // One corona, falling off with distance like light scattered in a lens and
  // in the real streamers: bright and tight at the limb, then very faint.
  function makeCorona(sun) {
    var s = 512, cv = document.createElement('canvas');
    cv.width = cv.height = s;
    var ctx = cv.getContext('2d');
    var size = SUN_R * 14, limb = SUN_R / (size / 2);
    var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (var i = 0; i <= 80; i++) {
      var r = Math.pow(i / 80, 1.3);
      var a = r < limb ? 1 : (0.88 * Math.pow(limb / r, 11) + 0.12 * Math.pow(limb / r, 2.6)) * (1 - r);
      g.addColorStop(r, 'rgba(255,232,208,' + (a * 0.6).toFixed(4) + ')');
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(cv), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.scale.set(size, size, 1);
    sun.add(sp);
    corona.push({ sprite: sp, baseScale: size, phase: 0 });
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------
  function init(sun) {
    sun.material.dispose();
    // Hidden until its surface texture is on: otherwise the corona and glow
    // showed round a black disc, then the bloom, then the surface arrived,
    // and the Sun visibly assembled itself in three or four steps.
    sun.visible = false;
    sun.material = makePhotosphere(function () { sun.visible = true; });
    sun.userData.spinSlow = false; // app.js spins it at the mapped real rate
    makeCorona(sun);
    // Only the core photosphere sphere should be clickable. The corona
    // sprites (scale up to 118) are camera-facing and would otherwise
    // create a huge hit halo that swallows clicks on nearby bodies like
    // Mercury. Disable raycast on every decorative child (corona,
    // reticle).
    sun.children.forEach(function (c) { c.raycast = function () {}; });
  }

  function update(dt, playing) {
    if (reducedMotion) dt = 0;
    if (!playing) dt = 0;
    clock += dt;
    if (photosphereMat) photosphereMat.uniforms.uTime.value = clock;

    // corona breathing
    for (var i = 0; i < corona.length; i++) {
      var co = corona[i];
      var b = 1 + 0.015 * Math.sin(clock * 0.6 + co.phase);
      co.sprite.scale.set(co.baseScale * b, co.baseScale * b, 1);
      co.sprite.material.opacity = 0.95 + 0.05 * Math.sin(clock * 0.9 + co.phase);
    }

  }

  window.SunActivity = { init: init, update: update };
})();
