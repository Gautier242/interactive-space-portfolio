// ============================================================================
// FIRST LIGHT — spacecraft & hardware builders
// Procedural, primitive-based models with canvas-generated solar-cell and
// MLI-foil textures. Deliberately no external assets. Each builder returns a
// THREE.Group sized like the model it replaces so orbits/raycasts are stable.
// Exposes window.Spacecraft = { buildISS, buildHWO, buildStarship,
//                               buildViper, buildLRO }.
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

  function hexMirrorTexture() {
    if (texCache.hex) return texCache.hex;
    var cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#c79a2a';
    ctx.fillRect(0, 0, 256, 256);
    var R = 30;
    ctx.strokeStyle = 'rgba(60,42,8,0.9)';
    ctx.lineWidth = 3;
    for (var row = -1; row < 6; row++) {
      for (var col = -1; col < 6; col++) {
        var cx = col * R * 1.74 + (row % 2 ? R * 0.87 : 0) + 20;
        var cy = row * R * 1.5 + 20;
        ctx.beginPath();
        for (var k = 0; k < 6; k++) {
          var a = Math.PI / 3 * k + Math.PI / 6;
          var px = cx + R * Math.cos(a), py = cy + R * Math.sin(a);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        var shade = 0.85 + Math.random() * 0.3;
        ctx.fillStyle = 'rgba(' + Math.round(214 * shade) + ',' + Math.round(168 * shade) + ',' + Math.round(52 * shade) + ',1)';
        ctx.fill();
        ctx.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(cv);
    texCache.hex = tex;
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
  // HWO — segmented primary mirror, barrel baffle, layered sunshield, bus
  // ============================================================================
  function buildHWO() {
    var g = new THREE.Group();
    var steel = matSteel();
    var dark = matDark();

    // barrel baffle housing the primary
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.6, 32, 1, true), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.3;
    g.add(barrel);

    // segmented primary mirror face
    var mirror = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.1, 32),
      new THREE.MeshStandardMaterial({
        map: hexMirrorTexture(),
        metalness: 0.9, roughness: 0.12,
        emissive: 0x6b5210, emissiveIntensity: 0.25
      })
    );
    mirror.rotation.x = Math.PI / 2;
    mirror.position.z = -0.3;
    g.add(mirror);

    // secondary mirror on struts, out front
    var sec = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), steel);
    sec.rotation.x = Math.PI / 2;
    sec.position.z = 1.8;
    g.add(sec);
    for (var i = 0; i < 3; i++) {
      var a = (i / 3) * Math.PI * 2 + 0.5;
      var strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), steel);
      // lean each strut from the barrel rim in toward the secondary mirror
      strut.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.95);
      strut.rotation.x = Math.PI / 2;
      strut.rotation.y = -Math.cos(a) * 0.19;
      strut.rotation.x += Math.sin(a) * 0.19;
      g.add(strut);
    }

    // spacecraft bus behind the mirror
    var bus = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.1), matMLI());
    bus.position.z = -1.15;
    g.add(bus);

    // five-layer kite sunshield below/behind
    for (var l = 0; l < 5; l++) {
      var shield = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2 - l * 0.06, 2.2 - l * 0.06, 0.012, 4),
        new THREE.MeshStandardMaterial({
          color: l % 2 ? 0xd8d4ce : 0xc0bcb6,
          metalness: 0.85, roughness: 0.3,
          side: THREE.DoubleSide
        })
      );
      shield.rotation.x = Math.PI / 2;
      shield.rotation.y = Math.PI / 4;
      shield.position.z = -1.9 - l * 0.09;
      g.add(shield);
    }

    // solar panel + HGA on the bus
    var panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.02, 0.7), matSolar());
    panel.position.set(0, -1.0, -1.3);
    g.add(panel);
    var dish = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), steel);
    dish.position.set(0, 0.75, -1.5);
    dish.rotation.x = -0.8;
    g.add(dish);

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
  // Starship HLS — stainless lathe hull with ring-weld texture, ogive nose,
  // landing-thruster pods, raptor skirt, beefy legs. More faithful to the
  // lunar lander configuration (no aero flaps, no TPS belly).
  // ============================================================================
  function steelHullTexture() {
    if (texCache.hull) return texCache.hull;
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 512;
    var ctx = cv.getContext('2d');
    // brushed stainless base
    var g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#c2c6cb');
    g.addColorStop(0.35, '#d8dbdf');
    g.addColorStop(0.65, '#cdd1d5');
    g.addColorStop(1, '#b9bdc2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    // vertical brushed streaks
    for (var i = 0; i < 700; i++) {
      var x = Math.random() * 256, y = Math.random() * 512, h = 12 + Math.random() * 46;
      ctx.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '120,126,132') + ',' + (0.03 + Math.random() * 0.05) + ')';
      ctx.fillRect(x, y, 1, h);
    }
    // horizontal ring welds (the signature look)
    ctx.strokeStyle = 'rgba(96,102,108,0.55)';
    ctx.lineWidth = 1.5;
    for (var yw = 30; yw < 512; yw += 36) {
      ctx.beginPath(); ctx.moveTo(0, yw); ctx.lineTo(256, yw); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(0, yw + 1.5); ctx.lineTo(256, yw + 1.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(96,102,108,0.55)';
    }
    // subtle vertical panel seams
    ctx.strokeStyle = 'rgba(110,116,122,0.28)';
    ctx.lineWidth = 1;
    for (var xs = 32; xs < 256; xs += 64) {
      ctx.beginPath(); ctx.moveTo(xs, 0); ctx.lineTo(xs, 512); ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    texCache.hull = tex;
    return tex;
  }

  function buildStarshipHLS() {
    var g = new THREE.Group();
    var hullMat = new THREE.MeshStandardMaterial({
      map: steelHullTexture(),
      metalness: 0.85,
      roughness: 0.32
    });
    var dark = matDark();
    var steel = matSteel();

    // hull profile: 1.5-radius barrel flowing into an ogive nose, ~13 tall
    var pts = [];
    pts.push(new THREE.Vector2(1.28, 0));
    pts.push(new THREE.Vector2(1.5, 0.25));
    pts.push(new THREE.Vector2(1.5, 8.6));
    for (var i = 1; i <= 10; i++) {
      var t = i / 10;
      // ogive: circular-arc falloff to the tip
      var r = 1.5 * Math.cos(t * Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(r, 0.001), 8.6 + t * 4.4));
    }
    pts.push(new THREE.Vector2(0, 13));
    var hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), hullMat);
    g.add(hull);

    // nosecap docking hatch
    var hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 20), dark);
    hatch.position.y = 12.6;
    g.add(hatch);

    // crew windows near the nose
    for (var w = 0; w < 4; w++) {
      var wa = (w / 4) * Math.PI * 2 + 0.4;
      var wr = 1.06;
      var win = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14), dark);
      win.position.set(Math.cos(wa) * wr, 10.4, Math.sin(wa) * wr);
      win.rotation.z = Math.PI / 2;
      win.rotation.y = -wa;
      g.add(win);
    }

    // landing-thruster pods: two dark rings of small nozzles high on the hull
    [8.0, 8.45].forEach(function (py) {
      for (var t2 = 0; t2 < 6; t2++) {
        var a = (t2 / 6) * Math.PI * 2 + (py > 8.2 ? 0.26 : 0);
        var pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 10), dark);
        pod.position.set(Math.cos(a) * 1.52, py, Math.sin(a) * 1.52);
        pod.rotation.z = Math.PI / 2;
        pod.rotation.y = -a;
        g.add(pod);
      }
    });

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

    return g;
  }

  window.Spacecraft = {
    buildISS: buildISS,
    buildStarshipHLS: buildStarshipHLS,
    buildHWO: buildHWO,
    buildStarship: buildStarship,
    buildViper: buildViper,
    buildLRO: buildLRO
  };
})();
