/* THE CUPOLA — the Station's seven-window bay, seen from inside.
 * One round window, six around it, in a frame fixed to the camera. framing.js
 * shows it on the opening shot and lets it go: the visitor then passes through
 * the round window, out into space.
 * It has its own small light model (the Sun and the Earth outside, a faint
 * cabin glow inside): a lamp added to the scene would light the planets too.
 */
(function () {
  if (typeof camera === 'undefined') return;
  const RING = 0.72;           // round window, share of the free part of the map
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
        float sheen = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        // sunlight scattered around the window it comes through
        float halo = exp(-2.2 * length(vP.xy / -vP.z - uSun.xy / -uSun.z));
        float wear = 0.82 + 0.18 * sin(vO.x * 9.0 + 2.0 * sin(vO.y * 7.0)) * sin(vO.y * 11.0 + vO.z * 5.0);
        float away = 0.35 + 0.65 * exp(-0.9 * length(vP.xy / -vP.z - uSun.xy / -uSun.z));
        vec3 c = vec3(0.010, 0.013, 0.020) * (0.6 + 0.4 * N.y + 0.8 * N.z)
               + vec3(0.030, 0.045, 0.080) * earth * (0.35 + 0.65 * uDay)
               + vec3(1.00, 0.84, 0.62) * uDay * (sun * 0.9 + sheen * halo * 0.5 + halo * 0.10) * away;
        gl_FragColor = vec4(c * uTint * wear, 1.0);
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
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8).rotateX(Math.PI / 2), mat, 36);
  const at = new THREE.Matrix4();
  for (let i = 0; i < 36; i++) bolts.setMatrixAt(i, at.makeTranslation(1.165 * Math.cos((i + .5) * Math.PI / 18), 1.165 * Math.sin((i + .5) * Math.PI / 18), -0.965));
  group.add(bolts);
  group.traverse(o => { o.raycast = () => {}; o.frustumCulled = false; });   // never in the way of a click
  group.visible = false;
  camera.add(group);
  if (!camera.parent) scene.add(camera);

  const view = new THREE.Matrix4();
  window.Cupola = {
    group,
    // out: 0 seated inside, 1 gone through the window. day: 0 night, 1 the Sun is up.
    update(out, day) {
      group.visible = out < 1;
      bodies.ISS.mesh.visible = out > 0;   // nobody sees the Station from inside it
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
