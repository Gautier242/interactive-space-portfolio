// ============================================================================
// FIRST LIGHT — spacecraft & hardware builders
// Procedural, primitive-based models with canvas-generated solar-cell and
// MLI-foil textures. Deliberately no external assets. Each builder returns a
// THREE.Group sized like the model it replaces so orbits/raycasts are stable.
// Exposes window.Spacecraft = { buildISS, buildHWO, buildStarship,
//                               buildViper, buildLRO, dress }.
// ============================================================================
(function () {
  'use strict';

  // ---- shared canvas textures ---------------------------------------------
  var texCache = {};

  function solarCellTexture() {
    if (texCache.solar) return texCache.solar;
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, '#101f42');
    g.addColorStop(0.5, '#1b3563');
    g.addColorStop(1, '#0d1a38');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(150,180,230,0.5)';
    ctx.lineWidth = 1;
    for (var x = 0; x <= 256; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
    for (var y = 0; y <= 128; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(220,235,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(256, 64); ctx.stroke();
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    texCache.solar = tex;
    return tex;
  }

  function mliTexture() {
    if (texCache.mli) return texCache.mli;
    var cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#a3791c';
    ctx.fillRect(0, 0, 128, 128);
    // crinkled foil: random bright/dark facets
    for (var i = 0; i < 480; i++) {
      var x = Math.random() * 128, y = Math.random() * 128;
      var w = 2 + Math.random() * 9, h = 2 + Math.random() * 9;
      var l = 0.32 + Math.random() * 0.5;
      ctx.fillStyle = 'rgba(' + Math.round(215 * l + 40) + ',' + Math.round(165 * l + 25) + ',' + Math.round(45 * l) + ',0.5)';
      ctx.fillRect(x, y, w, h);
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    texCache.mli = tex;
    return tex;
  }

  function radiatorTexture() {
    if (texCache.rad) return texCache.rad;
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#dfe4e8';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = 'rgba(150,158,168,0.7)';
    ctx.lineWidth = 2;
    for (var x = 6; x < 128; x += 10) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 64); ctx.stroke(); }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    texCache.rad = tex;
    return tex;
  }

  // ---- shared materials -----------------------------------------------------
  function matSolar() {
    return new THREE.MeshStandardMaterial({
      map: solarCellTexture(), color: 0x7d88a8,
      metalness: 0.3, roughness: 0.55,
      emissive: 0x0a1830, emissiveIntensity: 0.4,
      side: THREE.DoubleSide
    });
  }
  function matMLI() {
    return new THREE.MeshStandardMaterial({
      map: mliTexture(), color: 0xffffff,
      metalness: 0.75, roughness: 0.45
    });
  }
  function matWhite() {
    return new THREE.MeshStandardMaterial({ color: 0xe8e6e1, metalness: 0.25, roughness: 0.55 });
  }
  function matSteel() {
    return new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.95, roughness: 0.3 });
  }
  function matDark() {
    return new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.6, roughness: 0.55 });
  }
  function matRadiator() {
    return new THREE.MeshStandardMaterial({ map: radiatorTexture(), metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide });
  }

  // ============================================================================
  // ISS — integrated truss, 8 solar wings, radiators, module stack, Canadarm
  // ============================================================================
  function buildISS() {
    var g = new THREE.Group();
    var steel = matSteel();
    var white = matWhite();
    var solar = matSolar();

    // main truss: segmented lattice look via alternating box sections
    for (var s = -5; s < 5; s++) {
      var seg = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.34), s % 2 ? steel : matDark());
      seg.position.x = s + 0.5;
      g.add(seg);
    }

    // 4 solar array wing pairs (P6/P4/S4/S6-style) on rotating joints
    [-4.6, -3.4, 3.4, 4.6].forEach(function (tx, i) {
      var joint = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12), white);
      joint.rotation.z = Math.PI / 2;
      joint.position.set(tx, 0, 0);
      g.add(joint);
      [1, -1].forEach(function (dir) {
        var wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 3.4), solar);
        wing.position.set(tx, 0, dir * 2.05);
        g.add(wing);
        var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6), steel);
        mast.rotation.x = Math.PI / 2;
        mast.position.set(tx, 0, dir * 2.05);
        g.add(mast);
      });
    });

    // radiators near center, angled
    [-1.6, 1.6].forEach(function (tx) {
      var rad = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.015, 1.9), matRadiator());
      rad.position.set(tx, -0.55, 0.2);
      rad.rotation.x = 0.45;
      g.add(rad);
    });

    // pressurized module stack along Z through the truss center
    function module(r, len, z, mat_) {
      var mm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat_ || white);
      mm.rotation.x = Math.PI / 2;
      mm.position.set(0, -0.05, z);
      g.add(mm);
      return mm;
    }
    module(0.34, 1.6, 2.1);            // Zvezda
    module(0.36, 1.4, 0.9, matMLI());  // Zarya (gold MLI)
    module(0.3, 0.7, 0.0);             // Unity node
    module(0.35, 1.5, -0.9);           // Destiny lab
    module(0.3, 0.7, -1.9);            // Harmony
    // Kibo + Columbus stubs, perpendicular
    var kibo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 16), white);
    kibo.rotation.z = Math.PI / 2;
    kibo.position.set(0.85, -0.05, -1.9);
    g.add(kibo);
    var columbus = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.8, 16), white);
    columbus.rotation.z = Math.PI / 2;
    columbus.position.set(-0.75, -0.05, -1.9);
    g.add(columbus);
    // cupola
    var cupola = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), matDark());
    cupola.rotation.x = Math.PI;
    cupola.position.set(0, -0.38, 0);
    g.add(cupola);
    // Canadarm2
    var armSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), white);
    armSeg1.position.set(0.6, 0.45, -0.4);
    armSeg1.rotation.z = 0.7;
    g.add(armSeg1);
    var armSeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), white);
    armSeg2.position.set(1.5, 0.85, -0.4);
    armSeg2.rotation.z = -0.5;
    g.add(armSeg2);

    g.scale.set(0.5, 0.5, 0.5);
    return g;
  }

  // ============================================================================
  // HWO — after the concept pictured on the project's own sheet: a foil barrel
  // of hexagonal section, cut on a slant so its long lip shades the opening,
  // with a segmented mirror at the bottom and arrays trailing behind.
  // Mirrors are silver, not gold: HWO is to observe in the ultraviolet, which
  // gold absorbs. The final design is not chosen.
  // ============================================================================
  function foilBump() {
    if (texCache.foil) return texCache.foil;
    var cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    ctx.lineCap = 'round';
    // soft creases: each is a stack of widening faint strokes
    for (var i = 0; i < 420; i++) {
      var x = Math.random() * 512, y = Math.random() * 512, a = (Math.random() - 0.5) * 2.2, l = 12 + Math.random() * 60;
      ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
      for (var w = 2; w < 14; w += 3) {
        ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5 - 6, x + Math.cos(a) * l, y + Math.sin(a) * l);
        ctx.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return texCache.foil = tex;
  }

  function buildHWO() {
    var g = new THREE.Group();
    var steel = matSteel(), dark = matDark();
    function add(geo, mat, x, y, z, rx) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      g.add(m);
      return m;
    }
    function beam(a, b, r, mat) {
      var A = new THREE.Vector3().fromArray(a), d = new THREE.Vector3().fromArray(b).sub(A), len = d.length();
      var m = add(new THREE.CylinderGeometry(r, r, len, 8), mat, A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }

    // barrel: three foil skins on six booms
    var HEX = [[0.68, 1], [1.24, 0], [0.68, -1], [-0.68, -1], [-1.24, 0], [-0.68, 1]], REAR = -1.8;
    function lip(y) { return 1.45 - 1.05 * y; }
    function foil(color, rough) {
      return new THREE.MeshStandardMaterial({
        color: color, metalness: 1, roughness: rough, side: THREE.DoubleSide, bumpMap: foilBump(), bumpScale: 0.009
      });
    }
    var gold = foil(0xf0b93a, 0.36), amber = foil(0xb8741c, 0.42);
    [1, 0.965, 0.93].forEach(function (f, layer) {
      var pos = [], uv = [];
      HEX.forEach(function (A, i) {
        var B = HEX[(i + 1) % 6], za = lip(A[1]) - layer * 0.05, zb = lip(B[1]) - layer * 0.05;
        var q = [[A, za, 0], [A, REAR, 0], [B, REAR, 1], [A, za, 0], [B, REAR, 1], [B, zb, 1]];
        q.forEach(function (v) {
          pos.push(v[0][0] * f, v[0][1] * f, v[1]);
          uv.push(v[1] * 0.9 + i * 0.37, v[2] * 1.05 + i * 0.23);
        });
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      add(geo, layer === 2 ? amber : gold, 0, 0, 0);
    });
    HEX.forEach(function (A, i) {
      var B = HEX[(i + 1) % 6];
      beam([A[0], A[1], lip(A[1]) + 0.02], [A[0], A[1], REAR - 0.12], 0.035, steel);
      beam([A[0], A[1], REAR], [B[0], B[1], REAR], 0.05, dark);
      beam([A[0] * 0.93, A[1] * 0.93, lip(A[1]) - 0.1], [B[0] * 0.93, B[1] * 0.93, lip(B[1]) - 0.1], 0.018, dark);
    });
    var end = new THREE.Shape(HEX.map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    dark.side = THREE.DoubleSide;
    add(new THREE.ShapeGeometry(end), dark, 0, 0, REAR);

    // primary: each hexagon is tilted to follow the bowl, so each one catches
    // a slightly different part of the sky
    var R = 0.2, FOCUS = 5, seg = new THREE.CylinderGeometry(R * 0.972, R * 0.972, 0.03, 6);
    seg.rotateX(Math.PI / 2);
    var glass = new THREE.InstancedMesh(seg, new THREE.MeshStandardMaterial({ color: 0xeef2f7, metalness: 1, roughness: 0.06 }), 19);
    var o = new THREE.Object3D(), n = 0;
    for (var q = -2; q <= 2; q++) for (var r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      var x = R * Math.sqrt(3) * (q + r / 2), y = R * 1.5 * r;
      o.position.set(x, y, REAR + 0.35 + (x * x + y * y) / (2 * FOCUS));
      o.lookAt(0, 0, REAR + FOCUS);
      o.updateMatrix(); glass.setMatrixAt(n++, o.matrix);
    }
    g.add(glass);

    // spacecraft bus and antenna under the tail, radiators, solar arrays
    add(new THREE.BoxGeometry(1.0, 0.5, 0.7), steel, 0, -0.85, REAR - 0.4);
    beam([0, -1.05, REAR - 0.3], [0, -1.45, REAR - 0.1], 0.018, dark);
    var dish = add(new THREE.SphereGeometry(0.2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 3), matWhite(), 0, -1.6, REAR - 0.1);
    dish.material.side = THREE.DoubleSide;
    var cells = matSolar();
    [-1, 1].forEach(function (d) {
      add(new THREE.BoxGeometry(0.62, 0.03, 1.0), dark, d * 0.36, -0.6, REAR - 1.2);
      [0, 1].forEach(function (k) {
        var p = add(new THREE.BoxGeometry(0.62, 0.025, 2.0), cells, d * (0.95 + k * 0.72), -0.7, REAR - 1.45);
        p.rotation.z = d * 0.12;
      });
      beam([d * 0.4, -0.7, REAR - 0.55], [d * 2.0, -0.66, REAR - 0.55], 0.025, steel);
    });
    return g;
  }

  // ============================================================================
  // Starship — smooth lathe hull, black TPS half-shell, flaps, legs, raptors
  // ============================================================================
  function buildStarship() {
    var g = new THREE.Group();
    var steel = new THREE.MeshStandardMaterial({ color: 0xd6d9dd, metalness: 0.98, roughness: 0.26 });
    var tps = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.4, roughness: 0.62 });

    // hull profile: cylinder flowing into an ogive nose
    var pts = [];
    pts.push(new THREE.Vector2(1.45, 0));
    pts.push(new THREE.Vector2(1.45, 5.6));
    pts.push(new THREE.Vector2(1.42, 6.2));
    pts.push(new THREE.Vector2(1.28, 7.2));
    pts.push(new THREE.Vector2(1.0, 8.1));
    pts.push(new THREE.Vector2(0.6, 8.85));
    pts.push(new THREE.Vector2(0.0, 9.4));
    var hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), steel);
    g.add(hull);

    // TPS tile belly: same profile, half revolution, hair larger
    var ptsT = pts.map(function (p) { return new THREE.Vector2(p.x * 1.015, p.y); });
    var belly = new THREE.Mesh(new THREE.LatheGeometry(ptsT, 24, -Math.PI / 2, Math.PI), tps);
    g.add(belly);

    // forward flaps
    [1, -1].forEach(function (dir) {
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.75), tps);
      f.position.set(dir * 1.35, 7.5, 0);
      f.rotation.z = dir * -0.12;
      g.add(f);
    });
    // aft flaps
    [1, -1].forEach(function (dir) {
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 1.05), tps);
      f.position.set(dir * 1.5, 1.35, 0);
      f.rotation.z = dir * -0.1;
      g.add(f);
    });

    // landing legs
    for (var i = 0; i < 4; i++) {
      var a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.6, 8), matDark());
      leg.position.set(Math.cos(a) * 1.35, 0.4, Math.sin(a) * 1.35);
      leg.rotation.z = Math.cos(a) * 0.42;
      leg.rotation.x = -Math.sin(a) * 0.42;
      g.add(leg);
    }

    // raptor skirt
    for (var r = 0; r < 3; r++) {
      var a2 = (r / 3) * Math.PI * 2;
      var eng = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.5, 12), matDark());
      eng.position.set(Math.cos(a2) * 0.5, 0.05, Math.sin(a2) * 0.5);
      g.add(eng);
    }

    g.scale.set(0.5, 0.5, 0.5);
    return g;
  }

  // ============================================================================
  // VIPER — solar panels on three sides, camera mast, dish, grouser wheels
  // ============================================================================
  function buildViper() {
    var g = new THREE.Group(), i;
    var white = new THREE.MeshStandardMaterial({ color: 0xdcdad4, metalness: 0.05, roughness: 0.6 });
    var frame = new THREE.MeshStandardMaterial({ color: 0xaeb2b8, metalness: 0.8, roughness: 0.42 });
    var dark = new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.4, roughness: 0.6 });
    var foil = matMLI();
    foil.bumpMap = mliTexture(); foil.bumpScale = 0.02;
    var glass = new THREE.MeshStandardMaterial({ color: 0x05070a, metalness: 0.2, roughness: 0.08 });
    var lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 1.6 });
    var cells = new THREE.MeshStandardMaterial({ map: viperCellTexture(), metalness: 0.15, roughness: 0.22 });

    function put(geo, mat, x, y, z, rx, ry, rz) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx || 0, ry || 0, rz || 0);
      g.add(m);
      return m;
    }
    function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
    function rod(r, l, seg) { return new THREE.CylinderGeometry(r, r, l, seg || 12); }

    // chassis: foil belly, white upper body, radiator deck
    put(box(1.3, 0.34, 1.7), foil, 0, 0.72, 0);
    put(box(1.34, 0.78, 1.76), white, 0, 1.24, 0);
    put(box(1.46, 0.05, 1.86), frame, 0, 1.655, 0);
    put(box(1.32, 0.03, 1.1), white, 0, 1.69, -0.3);
    for (i = 0; i < 7; i++) put(box(1.28, 0.02, 0.018), frame, 0, 1.712, -0.78 + i * 0.16);
    put(box(0.4, 0.14, 0.3), foil, -0.4, 1.76, 0.5);
    put(box(0.26, 0.1, 0.22), white, 0.02, 1.74, 0.62);

    // solar panels on the left, right and rear, tipped up toward a polar Sun
    function panel(w, x, z, ry) {
      var p = new THREE.Group();
      var plate = new THREE.Mesh(box(w, 0.92, 0.03), frame);
      var face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.07, 0.85), cells);
      face.position.z = 0.017;
      p.add(plate, face);
      p.position.set(x, 1.2, z);
      p.rotation.order = 'YXZ';
      p.rotation.set(-0.12, ry, 0);
      g.add(p);
    }
    panel(1.72, 0.76, 0, Math.PI / 2);
    panel(1.72, -0.76, 0, -Math.PI / 2);
    panel(1.36, 0, -0.97, Math.PI);

    // front: hazard cameras, instrument bay, headlights
    put(box(0.9, 0.34, 0.05), dark, 0, 1.16, 0.9);
    [0.5, -0.5].forEach(function (x) {
      put(rod(0.075, 0.07, 20), frame, x, 1.42, 0.92, Math.PI / 2);
      put(rod(0.06, 0.02, 20), lamp, x, 1.42, 0.965, Math.PI / 2);
      put(rod(0.035, 0.06), glass, x * 0.6, 1.42, 0.92, Math.PI / 2);
    });

    // mast: stereo cameras between two lamps
    put(rod(0.075, 0.12, 16), frame, 0.3, 1.74, 0.6);
    put(rod(0.038, 0.95, 16), white, 0.3, 2.2, 0.6);
    put(rod(0.06, 0.1, 16), frame, 0.3, 2.66, 0.6);
    put(box(0.56, 0.15, 0.17), white, 0.3, 2.78, 0.6);
    put(box(0.5, 0.11, 0.02), dark, 0.3, 2.78, 0.69);
    [0.09, -0.09].forEach(function (x) { put(rod(0.038, 0.05, 20), glass, 0.3 + x, 2.78, 0.705, Math.PI / 2); });
    [0.2, -0.2].forEach(function (x) { put(rod(0.032, 0.03, 20), lamp, 0.3 + x, 2.78, 0.705, Math.PI / 2); });
    var cable = new THREE.CatmullRomCurve3([[0.34, 1.7, 0.52], [0.36, 1.95, 0.54], [0.345, 2.35, 0.56], [0.33, 2.7, 0.55]]
      .map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    put(new THREE.TubeGeometry(cable, 16, 0.011, 6), dark, 0, 0, 0);

    // steerable dish and whip antenna
    put(rod(0.03, 0.42), frame, -0.42, 1.88, -0.55);
    put(rod(0.055, 0.1, 16), dark, -0.42, 2.1, -0.55, Math.PI / 2);
    var dish = put(new THREE.SphereGeometry(0.3, 32, 10, 0, Math.PI * 2, 0, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xe4e2dc, metalness: 0.05, roughness: 0.55, side: THREE.DoubleSide }), -0.42, 2.4, -0.4);
    dish.rotation.x = Math.PI + 0.75;
    put(rod(0.009, 0.62, 6), frame, 0.6, 1.98, -0.75);

    // wheels: open hub, spokes, thin rim, grousers. Suspension arm on each.
    var rim = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 40, 1, true);
    var rimMat = new THREE.MeshStandardMaterial({ color: 0x8d9095, metalness: 0.75, roughness: 0.5, side: THREE.DoubleSide });
    var lip = new THREE.TorusGeometry(0.42, 0.014, 6, 40), blade = box(0.045, 0.33, 0.014), spoke = box(0.39, 0.05, 0.022);
    var N = 24, mx = new THREE.Matrix4(), ro = new THREE.Matrix4();
    g.userData.wheels = [];
    [[-0.85, 0.45, 0.72], [-0.85, 0.45, -0.72], [0.85, 0.45, 0.72], [0.85, 0.45, -0.72]].forEach(function (wp) {
      var wheel = new THREE.Group(), spin = new THREE.Group(), n;
      spin.add(new THREE.Mesh(rim, rimMat), new THREE.Mesh(rod(0.1, 0.3, 20), frame));
      [0.16, -0.16].forEach(function (y) {
        var l = new THREE.Mesh(lip, frame); l.rotation.x = Math.PI / 2; l.position.y = y; spin.add(l);
      });
      var blades = new THREE.InstancedMesh(blade, rimMat, N), spokes = new THREE.InstancedMesh(spoke, frame, 16);
      for (n = 0; n < N; n++) blades.setMatrixAt(n, mx.makeRotationY(n / N * Math.PI * 2).multiply(ro.makeTranslation(0.435, 0, 0)));
      for (n = 0; n < 16; n++) spokes.setMatrixAt(n, mx.makeRotationY((n % 8) / 8 * Math.PI * 2).multiply(ro.makeTranslation(0.22, n < 8 ? 0.11 : -0.11, 0)));
      spin.add(blades, spokes);
      wheel.add(spin);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wp[0], wp[1], wp[2]);
      g.add(wheel);
      g.userData.wheels.push(spin);
      var s = wp[0] > 0 ? 1 : -1, end = wp[2] > 0 ? 1 : -1;
      put(rod(0.055, 0.34, 14), dark, s * 0.6, 0.45, wp[2], 0, 0, Math.PI / 2);
      put(box(0.07, 0.09, 0.62), frame, s * 0.6, 0.6, wp[2] - end * 0.22, end * 0.5);
    });

    // Built with its front (mast cameras, headlights) on +z, but the rover
    // drives along -z (moon-mission.js stepRover). Turn the whole body round;
    // the wheel spin then also matches the direction of travel.
    var body180 = new THREE.Group();
    while (g.children.length) body180.add(g.children[0]);
    body180.rotation.y = Math.PI;
    g.add(body180);

    // moon dust: everything gets greyer toward the ground
    var DUST = new THREE.Color(0x7d766b), CLEAN = new THREE.Color(0xffffff), tint = new THREE.Color(), at = new THREE.Vector3();
    body180.traverse(function (o) {
      if (!o.isMesh || o.material === lamp) return;
      o.updateMatrix();
      var inWheel = o.parent !== body180, p = o.geometry.attributes.position, col = [];
      for (var k = 0; k < p.count; k++) {
        var h = inWheel ? 0 : at.fromBufferAttribute(p, k).applyMatrix4(o.matrix).y;
        tint.copy(DUST).lerp(CLEAN, Math.min(1, Math.max(0, (h - 0.5) / 1.1)));
        col.push(tint.r, tint.g, tint.b);
      }
      o.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      o.material.vertexColors = true;
    });

    g.scale.set(0.36, 0.36, 0.36);
    return g;
  }

  // dark cells with clipped corners, fine silver busbars
  function viperCellTexture() {
    if (texCache.cells) return texCache.cells;
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), P = 64, x, y;
    cv.width = 768; cv.height = 384;
    c.fillStyle = '#b9bec6'; c.fillRect(0, 0, 768, 384);
    for (y = 0; y < 384; y += P) for (x = 0; x < 768; x += P) {
      var t = Math.random() * 10;
      c.fillStyle = 'rgb(' + Math.round(9 + t * 0.5) + ',' + Math.round(12 + t * 0.7) + ',' + Math.round(27 + t * 1.3) + ')';
      c.beginPath();
      [[9, 2], [55, 2], [62, 9], [62, 55], [55, 62], [9, 62], [2, 55], [2, 9]].forEach(function (p, k) { c[k ? 'lineTo' : 'moveTo'](x + p[0], y + p[1]); });
      c.fill();
      c.fillStyle = 'rgba(190,200,215,0.55)';
      c.fillRect(x + 21, y + 2, 1.5, 60); c.fillRect(x + 42, y + 2, 1.5, 60);
    }
    texCache.cells = new THREE.CanvasTexture(cv);
    texCache.cells.anisotropy = 8;
    return texCache.cells;
  }

  // ============================================================================
  // LRO — MLI bus, single offset solar array, parabolic HGA on boom
  // ============================================================================
  // ============================================================================
  // LRO — gold MLI bus, nadir instrument deck (LROC NACs, WAC), single
  // 3-panel solar wing on a yoke, high-gain dish on a long boom, star
  // trackers and radiator. Proportions follow the real orbiter layout.
  // ============================================================================
  function buildLRO() {
    var g = new THREE.Group();
    var steel = matSteel();
    var dark = matDark();
    var mli = matMLI();
    var white = matWhite();

    // main bus: tall gold-wrapped box
    var bus = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.44), mli);
    g.add(bus);

    // white avionics radiator on the anti-sun face
    var radiator = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.36), white);
    radiator.position.set(0.24, 0, 0);
    g.add(radiator);

    // --- nadir instrument deck (pointing "down" toward the Moon) ---
    // LROC narrow-angle cameras: twin parallel telescopes
    [-0.08, 0.08].forEach(function (dx) {
      var nac = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.34, 12), white);
      nac.position.set(dx, -0.5, 0.08);
      g.add(nac);
      var aperture = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 12), dark);
      aperture.position.set(dx, -0.67, 0.08);
      g.add(aperture);
    });
    // wide-angle camera + smaller instruments
    var wac = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), dark);
    wac.position.set(0.12, -0.44, -0.12);
    g.add(wac);
    var lola = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), dark);
    lola.position.set(-0.13, -0.44, -0.1);
    g.add(lola);

    // star trackers: two angled cylinders near the top
    [0.3, -0.1].forEach(function (dz, i) {
      var st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 10), dark);
      st.position.set(-0.14 + i * 0.1, 0.42, dz - 0.1);
      st.rotation.x = 0.5;
      st.rotation.z = 0.35;
      g.add(st);
    });

    // --- solar wing: yoke boom + 3 hinged panels with cell texture ---
    var yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), steel);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(-0.4, 0.08, 0);
    g.add(yoke);
    for (var i = 0; i < 3; i++) {
      var panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.62), matSolar());
      panel.position.set(-0.78 - i * 0.43, 0.08, 0);
      // slight accordion articulation between hinged sections
      panel.rotation.z = (i % 2 ? -1 : 1) * 0.05;
      g.add(panel);
      if (i < 2) {
        var hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 8), steel);
        hinge.rotation.x = Math.PI / 2;
        hinge.position.set(-0.995 - i * 0.43, 0.08, 0);
        g.add(hinge);
      }
    }

    // --- high-gain antenna: long two-segment boom + parabolic dish ---
    var boom1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), steel);
    boom1.rotation.z = Math.PI / 2;
    boom1.position.set(0.48, 0.22, 0);
    g.add(boom1);
    var elbow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), steel);
    elbow.position.set(0.73, 0.22, 0);
    g.add(elbow);
    var boom2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.4, 8), steel);
    boom2.position.set(0.73, 0.42, 0);
    g.add(boom2);

    var dishPts = [];
    for (var d = 0; d <= 10; d++) {
      var r = (d / 10) * 0.24;
      dishPts.push(new THREE.Vector2(r, r * r * 1.5));
    }
    var dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 24),
      new THREE.MeshStandardMaterial({ color: 0xf0eee9, metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }));
    dish.position.set(0.73, 0.62, 0);
    g.add(dish);
    // feed horn on tripod
    var feed = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.1, 8), dark);
    feed.position.set(0.73, 0.72, 0);
    g.add(feed);

    // omni antennas
    [-0.18, 0.18].forEach(function (dz) {
      var omni = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), steel);
      omni.position.set(0, 0.46, dz);
      g.add(omni);
    });

    return g;
  }

  // ============================================================================
  // Starship HLS, the lunar lander: painted white, 52 m by 9 m, no flaps and no
  // heat shield, a belt of solar panels, landing engines halfway up, a lift.
  // ============================================================================
  function hullTexture() {
    if (texCache.hull) return texCache.hull;
    var W = 1024, H = 1024, RING = 64;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    // white paint over welded steel rings: tone varies ring by ring
    for (var y = 0; y < H; y += RING) {
      var v = 222 + Math.random() * 18 | 0;
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 3) + ')';
      ctx.fillRect(0, y, W, RING);
      for (var i = 0; i < 260; i++) {              // rolling marks run around
        ctx.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255,' : '120,118,112,') + (0.02 + Math.random() * 0.05) + ')';
        ctx.fillRect(Math.random() * W, y + Math.random() * RING, 40 + Math.random() * 260, 1);
      }
      ctx.fillStyle = 'rgba(90,92,96,0.7)'; ctx.fillRect(0, y, W, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, y + 2, W, 1);
      var xs = Math.random() * W;                  // one vertical seam per ring
      ctx.fillStyle = 'rgba(60,64,70,0.55)'; ctx.fillRect(xs, y, 2, RING);
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    texCache.hull = tex;
    return tex;
  }

  // Exhaust in vacuum: no flame tail, a faint blue bell that spreads at once.
  function plume() {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.6, 7, 40, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying float h, f; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position,1.0);' +
        ' f = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float power; varying float h, f; void main(){' +
        ' vec3 c = mix(vec3(0.16,0.30,0.95), vec3(1.0,0.78,0.62), pow(h, 5.0));' +
        ' gl_FragColor = vec4(c * power * f * f * (0.10 * h + 1.1 * pow(h, 6.0)), 1.0); }'
    }));
    m.position.y = -3.6;
    m.visible = false;
    return m;
  }

  function buildStarshipHLS() {
    var g = new THREE.Group();
    var hullMat = new THREE.MeshStandardMaterial({
      map: hullTexture(), bumpMap: hullTexture(), bumpScale: 0.01, color: 0xd6d6d2,
      metalness: 0.1, roughness: 0.55
    });
    var dark = matDark();
    var steel = matSteel();

    // hull: 1.5-radius barrel, then an ogive nose
    var R = 1.5, SHOULDER = 12.6, TOP = 17.3;
    function radiusAt(y) { return y < SHOULDER ? R : R * Math.cos((y - SHOULDER) / (TOP - SHOULDER) * Math.PI / 2); }
    var pts = [new THREE.Vector2(1.28, 0), new THREE.Vector2(R, 0.25)];
    for (var i = 0; i <= 14; i++) {
      var hy = SHOULDER + i / 14 * (TOP - SHOULDER);
      pts.push(new THREE.Vector2(Math.max(radiusAt(hy), 0.001), hy));
    }
    var hullGeo = new THREE.LatheGeometry(pts, 48);
    // a lathe spreads v by point, not by height: weld rings would bunch up at the nose
    for (var u = 0, uv = hullGeo.attributes.uv, hp = hullGeo.attributes.position; u < uv.count; u++) uv.setY(u, hp.getY(u) / 9.6);
    var hull = new THREE.Mesh(hullGeo, hullMat);
    hull.name = 'hull';
    g.add(hull);

    // a part set on the skin at height y, facing outwards
    function onSkin(mesh, a, y, out) {
      var holder = new THREE.Group();
      holder.rotation.y = -a;
      holder.position.y = y;
      mesh.position.x = radiusAt(y) + (out || 0);
      holder.add(mesh);
      g.add(holder);
      return mesh;
    }

    // docking port at the tip
    var hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.3, 20), dark);
    hatch.position.y = 16.95;
    g.add(hatch);

    // belt of solar panels under the nose: black, unlike the blue wings elsewhere
    var panel = new THREE.MeshStandardMaterial({ color: 0x08080a, metalness: 0.3, roughness: 0.45 });
    for (var s = 0; s < 12; s++) {
      onSkin(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.7), panel), s / 12 * Math.PI * 2, 11.7, 0.02);
    }

    // crew cabin: a row of windows leaning with the nose
    for (var w = 0; w < 7; w++) {
      var win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.26), dark);
      onSkin(win, 0.2 + w * 0.26, 13.6, -0.01).rotation.z = 0.17;
    }

    // landing engines halfway up, so that they do not blast the soil
    for (var t2 = 0; t2 < 12; t2++) {
      var ta = t2 / 12 * Math.PI * 2 + (t2 % 2 ? -0.1 : 0.1);
      onSkin(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.42), dark), ta, 8.4, 0.01);
      onSkin(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.3, 12), steel), ta, 8.3, 0.1).rotation.z = 0.5;
    }

    // airlock, and the lift that takes the crew down to the ground
    var LIFT = 0.72;
    onSkin(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.9), dark), LIFT, 10.0, 0.01);
    onSkin(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 1.0), steel), LIFT, 9.42, 0.35);
    [-0.4, 0.4].forEach(function (dz) {
      onSkin(new THREE.Mesh(new THREE.BoxGeometry(0.06, 8.8, 0.06), steel), LIFT, 5.0, 0.05).position.z = dz;
    });
    var cage = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.9), steel);
    onSkin(cage, LIFT, 3.1, 0.4);
    var rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.3, roughness: 0.6, wireframe: true }));
    onSkin(rail, LIFT, 3.4, 0.4);

    // legs: four stout lattice legs with foot pads
    for (var l = 0; l < 4; l++) {
      var la = (l / 4) * Math.PI * 2 + Math.PI / 4;
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 2.6, 10), steel);
      leg.position.set(Math.cos(la) * 1.85, 0.9, Math.sin(la) * 1.85);
      leg.rotation.z = Math.cos(la) * 0.5;
      leg.rotation.x = -Math.sin(la) * 0.5;
      g.add(leg);
      var foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 14), dark);
      foot.position.set(Math.cos(la) * 2.45, 0.05, Math.sin(la) * 2.45);
      g.add(foot);
      var brace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), steel);
      brace.position.set(Math.cos(la) * 1.55, 2.1, Math.sin(la) * 1.55);
      brace.rotation.z = Math.cos(la) * 0.28;
      brace.rotation.x = -Math.sin(la) * 0.28;
      g.add(brace);
    }

    // engine section: recessed dark skirt + three visible raptor bells
    var skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.3, 0.5, 32, 1, true), dark);
    skirt.position.y = 0.1;
    g.add(skirt);
    for (var e = 0; e < 3; e++) {
      var ea = (e / 3) * Math.PI * 2;
      var bellPts = [];
      for (var bi = 0; bi <= 6; bi++) {
        var bt = bi / 6;
        bellPts.push(new THREE.Vector2(0.14 + bt * bt * 0.22, -bt * 0.55));
      }
      var bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 18),
        new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.9, roughness: 0.35 }));
      bell.position.set(Math.cos(ea) * 0.55, 0.35, Math.sin(ea) * 0.55);
      g.add(bell);
    }

    g.add(g.userData.plume = plume());
    return g;
  }

  // ============================================================================
  // Dressing — a metal's colour is what it reflects, and space gives it nothing.
  // Mostly black, with a warm source, a blue one (a planet's glow) and two thin
  // strips: hulls get moving streaks instead of an even grey.
  // ============================================================================
  var envTex = null;
  function spaceEnv(renderer) {
    if (envTex) return envTex;
    var s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 d; float lobe(vec3 n, vec3 a, float p){ return pow(max(dot(n, normalize(a)), 0.0), p); }' +
        ' void main(){ vec3 n = normalize(d); vec3 c = vec3(0.022,0.026,0.036);' +
        ' c += vec3(1.0,0.86,0.68) * (3.2 * lobe(n, vec3(0.7,0.45,0.5), 14.0) + 1.6 * lobe(n, vec3(-0.8,0.3,-0.6), 20.0));' +
        ' c += vec3(0.20,0.42,0.95) * (0.28 * lobe(n, vec3(-0.3,-0.8,0.4), 3.0));' +
        ' c += vec3(0.75,0.85,1.0) * (1.3 * lobe(n, vec3(-0.75,0.1,0.65), 40.0) + 1.3 * lobe(n, vec3(0.6,-0.05,-0.8), 40.0));' +
        ' gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}'
    })));
    var pm = new THREE.PMREMGenerator(renderer);
    envTex = pm.fromScene(s).texture;
    pm.dispose();
    return envTex;
  }

  // NASA's models carry flat colours and no metal at all; the part each
  // material covers was checked by false-colour render. [name, colour, metal, rough, texture]
  var REAL = [
    [/^lambert7SG/, 0xffffff, 0.55, 0.32, 'wing'],            // ISS solar wings
    [/solarpanel-(\d|bak)/, 0xffffff, 0.2, 0.55, 'cells'],     // LRO array
    [/^lambert4SG/, 0x16244a, 0.3, 0.45],                     // ISS Russian arrays
    [/^soyuz_blinn4SG/, 0xf1f3f5, 0.1, 0.35, 'radiator'],     // ISS radiators
    [/^lambert3SG/, 0x8d9096, 0.9, 0.42],                     // ISS truss
    [/^apollohorns/, 0xb99a62, 0.9, 0.4],                     // ISS array masts
    [/^(blinn|anisotropic|initialShading|lambert|soyuz|bended)/, 0xdcdad4, 0.35, 0.42], // ISS modules
    [/gold|thermal|mainbox/i, 0xe0a13c, 1, 0.34],
    [/bronze/i, 0xb98a55, 1, 0.38],
    [/silver|dish|default/i, 0xd9dce0, 0.9, 0.35],
    [/gr[ea]y/i, 0x6d7076, 0.8, 0.45]
  ];
  // The wings and radiators have no texture coordinates: lay them flat on the
  // two longest sides of the part.
  function planarUV(geo, size) {
    geo.computeBoundingBox();
    var e = geo.boundingBox.getSize(new THREE.Vector3()).toArray(), p = geo.attributes.position;
    var ax = [0, 1, 2].sort(function (a, b) { return e[b] - e[a]; }), uv = new Float32Array(p.count * 2);
    for (var i = 0; i < p.count; i++) {
      var v = [p.getX(i), p.getY(i), p.getZ(i)];
      uv[2 * i] = v[ax[0]] / size; uv[2 * i + 1] = v[ax[1]] / size;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  function longest(geo) {
    geo.computeBoundingBox();
    return Math.max.apply(null, geo.boundingBox.getSize(new THREE.Vector3()).toArray());
  }

  function dress(renderer, obj) {
    obj.traverse(function (o) {
      var m = o.isMesh && o.material;
      if (!m || !m.isMeshStandardMaterial) return;
      var rule = m.name && REAL.filter(function (r) { return r[0].test(m.name); })[0];
      if (rule && rule[4] && !o.geometry.attributes.uv) planarUV(o.geometry, longest(o.geometry) / { wing: 9, radiator: 14, cells: 2 }[rule[4]]);
      if (m.userData.dressed) return;
      m.userData.dressed = true;
      if (rule) {
        m.color.setHex(rule[1]); m.metalness = rule[2]; m.roughness = rule[3];
        if (rule[4]) m.map = rule[4] === 'radiator' ? radiatorTexture() : solarCellTexture();
      }
      if (rule || !m.name) m.color.convertSRGBToLinear();
      if (m.map) m.map.encoding = THREE.sRGBEncoding;
      m.envMap = spaceEnv(renderer);
      m.needsUpdate = true;
    });
  }

  window.Spacecraft = {
    dress: dress,
    buildISS: buildISS,
    buildStarshipHLS: buildStarshipHLS,
    buildHWO: buildHWO,
    buildStarship: buildStarship,
    buildViper: buildViper,
    buildLRO: buildLRO
  };
})();
