/* VARIANT B — CINEMATIC REALISM
 * Replaces the flat forward render with a graded HDR pipeline:
 * the scene is drawn in linear light into a half-float buffer, very bright
 * parts bloom, then one last pass exposes, tone-maps (ACES) and grades it.
 * The sky is the real one: catalogued stars and a faint Milky Way.
 * Additive: app.js is untouched. We take over the draw call by swapping
 * renderer.render.
 */
(function () {
  if (typeof renderer === 'undefined' || typeof scene === 'undefined') return;

  // ---- 1. tone mapping + colour ---------------------------------------
  // Switching outputEncoding to sRGB without also tagging the source
  // textures as sRGB is the classic wash-out bug: the albedo maps get
  // treated as linear, then gamma-encoded on the way out, and every planet
  // blows to white. Tag the colour maps first, then grade.
  // Tone mapping happens in the final pass, on the whole image. outputEncoding
  // stays sRGB because real-models.js reads it; it has no effect on the buffer.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputEncoding = THREE.sRGBEncoding;

  scene.traverse(o => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    mats.forEach(m => {
      // colour-carrying maps are sRGB; data maps (normal/rough/spec) are not
      ['map', 'emissiveMap'].forEach(slot => {
        if (m[slot] && m[slot].encoding !== THREE.sRGBEncoding) {
          m[slot].encoding = THREE.sRGBEncoding;
          m[slot].needsUpdate = true;
        }
      });
      m.needsUpdate = true;
    });
  });

  // ---- 2. shadows: deliberately OFF ------------------------------------
  // Measured, not assumed: enabling them cost 25 of 41 fps — 60% of the
  // frame budget. The light source here is a PointLight, whose shadow is a
  // CUBE map, so every frame re-renders the whole scene six times at
  // 2048². What that buys at system scale is a few pixels of terminator
  // nobody can see. Eclipses and Saturn's ring shadow would be genuinely
  // nice up close, but they need a distance-gated DirectionalLight
  // substituted per focused body, not a global point shadow.
  renderer.shadowMap.enabled = false;

  const mobile = document.documentElement.classList.contains('mobile-device');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 3. the real sky -------------------------------------------------
  // 19,054 stars to magnitude 7.2 (d3-celestial, from Hipparcos), 8 bytes each:
  // unit direction as int16 x3, magnitude, colour index. Built in equatorial
  // axes, then tilted by the obliquity so our orbits lie on the real ecliptic.
  // The sky is at infinity: it follows the camera and never shifts.
  scene.traverse(o => {
    if (o.isPoints && o.geometry.attributes.position.count > 5000) o.visible = false;
  });
  const sky = new THREE.Group();
  sky.rotation.x = -23.44 * Math.PI / 180;
  scene.add(sky);

  const starMat = new THREE.ShaderMaterial({
    uniforms: { uDpr: { value: 1 }, uFade: { value: 1 }, uSize: { value: mobile ? 1.25 : 1.7 } },
    vertexShader: `
      attribute vec2 star;            // magnitude, B-V
      uniform float uDpr, uFade, uSize;
      varying vec3 vCol;
      varying float vSoft;
      void main() {
        vec3 d = normalize(mat3(modelMatrix) * position);
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 5000.0, 1.0);
        float m = star.x;
        float px = uSize + max(0.0, 2.6 - m) * 0.55;
        gl_PointSize = px * uDpr;
        float I = 2.4 * pow(10.0, -0.25 * (m - 2.0));
        vec3 c = star.y < 0.4 ? mix(vec3(0.62,0.76,1.0), vec3(1.0), clamp((star.y+0.3)/0.7,0.0,1.0))
                              : mix(vec3(1.0), vec3(1.0,0.60,0.32), clamp((star.y-0.4)/1.3,0.0,1.0));
        vCol = c * I * uFade;
        vSoft = px;
      }`,
    fragmentShader: `
      varying vec3 vCol;
      varying float vSoft;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-r * r * 3.2) * (1.0 - smoothstep(0.8, 1.0, r));
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  fetch('assets/textures/stars.bin').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(buf => {
    const n = buf.byteLength >> 3, view = new DataView(buf);
    const pos = new Float32Array(n * 3), star = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = view.getInt16(i * 8 + k * 2, true) / 32767;
      star[i * 2] = view.getUint8(i * 8 + 6) / 25 - 1.5;
      star[i * 2 + 1] = (view.getUint8(i * 8 + 7) - 40) / 80;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('star', new THREE.BufferAttribute(star, 2));
    const pts = new THREE.Points(g, starMat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    pts.raycast = () => {};
    pts.userData.parallax = 1;        // camera.js finds the sky by this mark
    sky.add(pts);
    window.skyStars = pts;            // the Moon view shows the same sky
  }).catch(e => console.warn('[sky] stars unavailable', e));

  // NASA Deep Star Maps 2020 (Milky Way only, no bright stars). Kept very
  // faint, with its grey floor removed, so the black stays black.
  PlanetsReal.onStage('hires', () => {
    new THREE.TextureLoader().load(`assets/textures/${mobile ? 2 : 4}k_milkyway.webp`, t => {
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      const mw = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
        uniforms: { map: { value: t }, uFade: starMat.uniforms.uFade },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            vec3 d = mat3(modelMatrix) * position;
            gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 6000.0, 1.0);
          }`,
        fragmentShader: `
          uniform sampler2D map; uniform float uFade;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float ra = atan(-d.z, d.x);
            vec2 uv = vec2(fract(0.5 - ra / 6.2831853), asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
            vec3 c = pow(texture2D(map, uv).rgb, vec3(2.2));
            gl_FragColor = vec4(max(c - 0.095, 0.0) * 0.085 * uFade, 1.0);
          }`,
        side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
      }));
      mw.frustumCulled = false;
      mw.renderOrder = -10;
      mw.raycast = () => {};
      sky.add(mw);
    });
  }, 20000);

  // ---- 4. the image: half-float buffer, bloom, final grade --------------
  // Light above 1.0 has to survive until the end, or the Sun and a white cloud
  // would be the same white. Desktop also gets 2x antialiasing here (drawing
  // into a buffer bypasses the canvas's own); three's default of 4x cost 8 ms
  // more per frame on a high-density screen.
  const hdr = renderer.capabilities.isWebGL2 &&
    !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
  const opts = {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat,
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
  };
  const frame = hdr && !mobile
    ? new THREE.WebGLMultisampleRenderTarget(1, 1, opts)
    : new THREE.WebGLRenderTarget(1, 1, opts);
  if (hdr && !mobile) frame.samples = 2;

  // Only what outshines sunlit ground blooms: the Sun, glints, brightest stars.
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.30, 0.80, hdr ? 1.9 : 0.9);
  // A mirror-like panel can catch the Sun thousands of times over; cap what
  // feeds the bloom so a glint stays a glint instead of fogging the frame.
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );',
    'gl_FragColor = min( mix( outputColor, texel, alpha ), vec4( 7.0 ) );');
  // The stock pass ends by blending the glow back into `frame`, which makes the
  // GPU antialias that whole buffer a second time (16 ms full-screen on a
  // high-density display). It gets a one-pixel target instead, and the grade
  // adds the glow itself.
  hp.uniforms.tFrame = { value: frame.texture };
  hp.fragmentShader = hp.fragmentShader.replace(/tDiffuse/g, 'tFrame');
  const sink = new THREE.WebGLRenderTarget(1, 1);
  if (hdr) {
    [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]
      .forEach(t => { t.texture.type = THREE.HalfFloatType; });
  }

  const grade = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: frame.texture }, tGlow: { value: bloom.renderTargetsHorizontal[0].texture }, uExposure: { value: 1.0 },
      uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
      uSun: { value: new THREE.Vector2() }, uFlare: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse, tGlow; uniform float uExposure, uTime, uFlare; uniform vec2 uRes, uSun;
      varying vec2 vUv;
      // ACES filmic curve, Stephen Hill's fit
      vec3 aces(vec3 c) {
        c = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * c;
        c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
        return clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * c, 0.0, 1.0);
      }
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // What a wide cinema lens does with the Sun in frame: a thin horizontal
      // streak, a little veil, two faint reflections across the centre.
      vec3 flare(float aspect) {
        vec2 k = vec2(aspect, 1.0), p = (vUv - uSun) * k;
        float y = abs(p.y), x = abs(p.x);
        vec3 f = vec3(0.30, 0.55, 1.0) * (0.55 * exp(-y * 260.0) + 0.10 * exp(-y * 45.0)) * exp(-x * 2.2);
        f += vec3(1.0, 0.90, 0.78) * 0.07 * exp(-length(p) * 4.5);
        vec2 axis = (vec2(0.5) - uSun) * k;
        float a = length(p - axis * 1.55), b = length(p - axis * 2.5);
        f += vec3(0.35, 0.75, 0.65) * 0.018 * (1.0 - smoothstep(0.045, 0.055, a));
        f += vec3(0.75, 0.45, 0.25) * 0.012 * smoothstep(0.02, 0.12, b) * (1.0 - smoothstep(0.12, 0.135, b));
        return f * uFlare;
      }
      void main() {
        vec4 glow = texture2D(tGlow, vUv);
        vec3 c = min(texture2D(tDiffuse, vUv).rgb + glow.rgb * glow.a, vec3(60.0)) * uExposure;
        if (uFlare > 0.0) c += flare(uRes.x / uRes.y);
        // soft lens falloff toward the corners
        vec2 d = (vUv - 0.5) * vec2(min(uRes.x / uRes.y, 1.4), 1.0);
        c *= 1.0 - 0.42 * smoothstep(0.25, 0.95, length(d));
        // cool shadows, neutral-warm highlights
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= mix(vec3(0.93, 1.0, 1.10), vec3(1.02, 1.0, 0.97), smoothstep(0.0, 0.45, l));
        // deeper shadows, firmer highlights, pivoting on mid grey
        c *= pow(max(l, 1e-4) / 0.18, 0.12);
        c = aces(c / 0.6);
        c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        // film grain: barely visible, and it hides banding in the dark gradients
        c += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.018;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const screen = new THREE.FullScreenQuad(grade);

  // The bloom is the largest per-frame cost and it is a blur; ?bloom=0.5
  // runs it at half resolution to compare.
  const BLOOM_SCALE = parseFloat(new URLSearchParams(location.search).get('bloom')) || 1;
  function sizeFrame() {
    const el = document.getElementById('leftPanel');
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = renderer.getPixelRatio();
    frame.setSize(Math.round(w * dpr), Math.round(h * dpr));
    bloom.setSize(Math.max(1, Math.round(w * BLOOM_SCALE)),
                  Math.max(1, Math.round(h * BLOOM_SCALE)));
    grade.uniforms.uRes.value.set(w, h);
    starMat.uniforms.uDpr.value = dpr;
  }
  sizeFrame();
  window.addEventListener('resize', sizeFrame);
  // Reallocating every buffer on each frame of a divider drag is expensive:
  // wait until the panel settles, on the same 150 ms as the renderer (app.js
  // panelResized). Phones change size in discrete stops and resize at once.
  let idle = 0;
  new ResizeObserver(() => {
    if (mobile) { sizeFrame(); return; }
    clearTimeout(idle);
    idle = setTimeout(sizeFrame, 150);
  }).observe(document.getElementById('leftPanel'));

  // How much of the Sun the lens sees: 0 when it is out of frame or behind a
  // body. Half hidden, the flare moves to the part that still shows.
  const toSun = new THREE.Vector3(), toBody = new THREE.Vector3(), glow = new THREE.Vector3();
  const blockers = ['Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
    .map(n => bodies[n]).filter(Boolean);
  function aimFlare() {
    const dist = camera.position.length(), sunR = Math.asin(Math.min(1, 18 * sun.scale.x / dist));
    toSun.copy(camera.position).multiplyScalar(-1 / dist);
    glow.set(0, 0, 0);
    let seen = THREE.MathUtils.smoothstep(dist, 45, 100);   // no flare while studying the Sun itself
    for (const b of blockers) {
      toBody.copy(b.mesh.position).sub(camera.position);
      const d = toBody.length();
      if (d > dist || d < b.size) continue;
      const gap = toSun.angleTo(toBody) - Math.asin(b.size / d);        // Sun's centre above the limb
      const open = THREE.MathUtils.clamp((gap / sunR + 1) / 2, 0, 1);
      if (open < 1) glow.copy(toSun).multiplyScalar(d).sub(toBody).normalize().multiplyScalar(18 * sun.scale.x * (1 - open));
      seen *= Math.sqrt(open);
    }
    glow.project(camera);
    const edge = Math.max(Math.abs(glow.x), Math.abs(glow.y));
    if (glow.z > 1) seen = 0;
    grade.uniforms.uSun.value.set(glow.x * 0.5 + 0.5, glow.y * 0.5 + 0.5);
    grade.uniforms.uFlare.value = seen * (1 - THREE.MathUtils.smoothstep(edge, 0.95, 1.25));
  }

  // ---- 5. take over the draw call -------------------------------------
  // app.js calls renderer.render(scene, camera) inside its own rAF. We
  // intercept that one call rather than forking the loop, so every bit of
  // existing camera/animation logic keeps running unchanged.
  const rawRender = renderer.render.bind(renderer);
  renderer.render = function (sc, cam) {
    if (sc !== scene || cam !== camera) return rawRender(sc, cam);
    starMat.uniforms.uFade.value = starMat.opacity;   // camera.js dims the sky close up on phones
    if (!still) grade.uniforms.uTime.value = (performance.now() / 41 | 0) % 97;   // grain at 24 fps
    aimFlare();
    renderer.setRenderTarget(frame);
    rawRender(scene, camera);
    bloom.render(renderer, null, sink, 0, false);
    renderer.setRenderTarget(null);
    screen.render(renderer);
  };
})();
