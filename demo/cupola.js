/* THE CUPOLA — the Station's seven-window bay, seen from inside.
 * One round window, six around it, in a frame fixed to the camera. framing.js
 * shows it on demand; leaving it, the visitor passes through the round window,
 * out into space.
 * It has its own small light model (the Sun and the Earth outside, a faint
 * cabin glow inside): a lamp added to the scene would light the planets too.
 */
(function () {
  if (typeof camera === 'undefined') return;
  const RING = 0.56;           // round window, share of the free part of the map
  const HUB = 1.43, RIM = 1.58, RIM_Z = -0.7;   // hexagon around it, outer hexagon nearer the eye

  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uSun: { value: new THREE.Vector3() }, uEarth: { value: new THREE.Vector3() }, uDay: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `
      varying vec3 vN, vP, vO;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vO = p.xyz;
        vN = normalMatrix * n;
        p = modelViewMatrix * p; vP = p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 uSun, uEarth, uTint; uniform float uDay;
      varying vec3 vN, vP, vO;
      void main() {
        vec3 N = normalize(vN); if (dot(N, vP) > 0.0) N = -N;
        vec3 L = normalize(uSun - vP), E = normalize(uEarth - vP), V = normalize(-vP);
        float sun = max(dot(N, L), 0.0), earth = max(dot(N, E) * 0.6 + 0.4, 0.0);
        // brushed aluminium: fine streaks along each piece, and what surrounds it
        // seen in them, the bright Earth on one side, the Sun, the dark cabin
        float grain = fract(sin(floor((vO.x + vO.y) * 420.0) * 12.9898) * 43758.5453) - 0.5;
        N = normalize(N + vec3(grain * 0.10, -grain * 0.10, 0.0));
        vec3 R = reflect(-V, N);
        float gap = length(vP.xy / -vP.z - uSun.xy / -uSun.z);     // to the Sun, in the window
        float away = 0.30 + 0.70 * exp(-0.9 * gap), halo = exp(-2.2 * gap);
        float glint = pow(max(dot(R, L), 0.0), 14.0) + 0.35 * pow(max(dot(R, L), 0.0), 3.0);
        float blue = smoothstep(-0.2, 1.0, dot(R, E));
        float edge = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float lamp = pow(max(dot(R, normalize(vec3(0.25, 0.75, 0.6))), 0.0), 6.0);   // the cabin behind
        vec3 metal = vec3(0.91, 0.92, 0.95) * (0.94 + 0.12 * grain);
        vec3 c = metal * (vec3(0.026, 0.030, 0.038) * (0.7 + 0.5 * N.y + 0.6 * N.z)
               + vec3(0.085, 0.095, 0.115) * lamp
               + vec3(0.050, 0.085, 0.160) * (blue + 0.4 * earth) * (0.25 + 0.75 * uDay)
               + vec3(1.00, 0.86, 0.68) * uDay * (sun * 0.42 + glint * 0.9 + edge * halo * 0.6 + halo * 0.10) * away);
        gl_FragColor = vec4(c * uTint, 1.0);
      }`,
  });
  const dark = mat.clone();    // seals and bolts; shares the lights below
  ['uSun', 'uEarth', 'uDay'].forEach(k => { dark.uniforms[k] = mat.uniforms[k]; });
  dark.uniforms.uTint.value.setScalar(0.45);

  const group = new THREE.Group();
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m || mat); group.add(o); return o; };
  const corner = (r, i, z) => new THREE.Vector3(r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3), z);
  // a beam between two points, its flat face towards the axis of the bay
  function beam(a, b, wide, deep, m) {
    const o = add(new THREE.BoxGeometry(wide, deep, a.distanceTo(b)), m);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.up.set(o.position.x, o.position.y, 0).normalize();
    o.lookAt(b);
    return o;
  }

  // the round window's plate, hexagon outside, and its seals
  const plate = new THREE.Shape();
  for (let i = 0; i < 6; i++) { const c = corner(HUB, i, 0); plate[i ? 'lineTo' : 'moveTo'](c.x, c.y); }
  plate.closePath();
  plate.holes.push(new THREE.Path().absarc(0, 0, 1.06, 0, Math.PI * 2 * 96 / 97, false));
  add(new THREE.ExtrudeGeometry(plate, { depth: 0.07, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 48 })).position.z = -1.06;
  add(new THREE.TorusGeometry(1.03, 0.03, 10, 96), dark).position.z = -1;
  add(new THREE.TorusGeometry(1.1, 0.012, 8, 96)).position.z = -0.965;
  for (let i = 0; i < 6; i++) {
    beam(corner(HUB, i, -1), corner(RIM, i, RIM_Z), 0.13, 0.08);
    beam(corner(HUB, i, -0.97), corner(RIM, i, RIM_Z + 0.03), 0.05, 0.09, dark);
    beam(corner(RIM, i, RIM_Z), corner(RIM, i + 1, RIM_Z), 0.1, 0.1);
  }
  // the cabin around the visitor, open only through the windows
  const wall = add(new THREE.CylinderGeometry(RIM, RIM * 1.15, 1.1, 6, 1, true).toNonIndexed());
  wall.geometry.computeVertexNormals();
  wall.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ');
  wall.position.z = RIM_Z + 0.55;
  // what makes it the Cupola: a crank for each window's shutter, on the plate
  for (let i = 0; i < 6; i++) {
    const a = (i + .5) * Math.PI / 3, k = new THREE.Group();
    const part = (geo, z, m) => { const o = new THREE.Mesh(geo.rotateX(Math.PI / 2), m || mat); o.position.z = z; k.add(o); return o; };
    part(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 24), 0.02, dark);
    part(new THREE.CylinderGeometry(0.055, 0.06, 0.07, 6), 0.06);
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), 0.11, dark);
    k.position.set(1.36 * Math.cos(a - .52), 1.36 * Math.sin(a - .52), -0.965);
    k.scale.setScalar(0.8);
    group.add(k);
  }
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8).rotateX(Math.PI / 2), mat, 36);
  const at = new THREE.Matrix4();
  for (let i = 0; i < 36; i++) bolts.setMatrixAt(i, at.makeTranslation(1.165 * Math.cos((i + .5) * Math.PI / 18), 1.165 * Math.sin((i + .5) * Math.PI / 18), -0.965));
  group.add(bolts);
  group.traverse(o => { o.raycast = () => {}; o.frustumCulled = false; });   // never in the way of a click
  group.visible = false;
  camera.add(group);
  if (!camera.parent) scene.add(camera);

  // From here one sees the Earth, the Sun and the Moon: the planets are far too
  // big in this model not to spoil the window. The layer also takes them away
  // from the pointer, which would name things nobody sees.
  const OUTSIDE = ['Earth', 'Moon'], HIDDEN = 1;
  let alone = false;
  function hideTheRest(on) {
    if (!on && !alone) return;
    alone = on;
    Object.keys(bodies).forEach(n => {
      if (OUTSIDE.includes(n)) return;
      bodies[n].mesh.visible = !on;
      bodies[n].mesh.traverse(o => o.layers.set(on ? HIDDEN : 0));   // every time: models arrive late
    });
    moonOrbits.forEach(o => { o.line.visible = !on; });
  }

  // Between the Earth and the Sun the Moon would only show its night side, a black
  // hole in the sky: here its light comes from the Sun's side of the window.
  const moon = bodies.Moon.mesh, moonSun = { value: new THREE.Vector3() };
  moon.traverse(o => { if (o.material && o.material.uniforms) o.material.uniforms.uSunPos = moonSun; });
  const air = bodies.Earth.mesh.userData.spinTarget.userData.air, airK = air.material.uniforms.uK.value;
  const eye = new THREE.Vector3(), across = new THREE.Vector3();
  // From the Station it is smaller than the Sun; it takes back the size the map
  // needs as the visitor pulls away, or at once when a flight goes to it.
  const SMALL = 0.2;
  let size = 1;
  function lightTheMoon(inside) {
    if (inside) size = SMALL;
    else if (size < 1) {
      const far = window.__tourDriving ? 1 : THREE.MathUtils.smoothstep(camera.position.distanceTo(bodies.Earth.mesh.position), 40, 160);
      size = Math.max(size, SMALL + (1 - SMALL) * far);
    }
    moon.scale.setScalar(size);
    const near = size < 1;
    moonSun.value.set(0, 0, 0);
    if (!near) return;
    eye.copy(camera.position).sub(moon.position).normalize();
    across.copy(moon.position).negate().normalize();
    across.addScaledVector(eye, -across.dot(eye)).normalize().addScaledVector(eye, 0.25);
    moonSun.value.copy(moon.position).addScaledVector(across, 100);
  }

  const view = new THREE.Matrix4();
  window.Cupola = {
    group,
    // out: 0 seated inside, 1 gone through the window. day: 0 night, 1 the Sun is up.
    update(out, day) {
      group.visible = out < 1;
      hideTheRest(out === 0);
      lightTheMoon(out === 0);
      air.visible = out < 1; air.material.uniforms.uK.value = airK * (1 - out);
      if (!group.visible) return;
      const h = leftPanel.clientHeight, r = RING * Math.min(leftPanel.clientWidth - coveredWidth(), h) / h * Math.tan(camera.fov * Math.PI / 360);
      group.scale.set(r, r, 1);
      group.position.z = 1.15 * out * out;
      camera.updateMatrixWorld();
      view.copy(camera.matrixWorld).invert();
      mat.uniforms.uSun.value.set(0, 0, 0).applyMatrix4(view);
      mat.uniforms.uEarth.value.copy(bodies.Earth.mesh.position).applyMatrix4(view);
      mat.uniforms.uDay.value = THREE.MathUtils.smoothstep(day, 0.05, 0.5);
    },
  };
})();
