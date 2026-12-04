// BizNav Tour & Travel hero: the Golden Triangle as a floating miniature world.
//
// mountTour(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors for the page's labels
//
// The suite's own demo trip, told on a diorama of Delhi, Agra and Jaipur:
//   p 0    night: website enquiries fly in to the operator's office in Delhi,
//          the guests' flight lands
//   p .25  the departures board flips; 25 seats fill, some held
//   p .5   the eight kinds of supplier rise from where they work and ring the
//          trip, each turning confirmed
//   p .75  sunrise: the train to Agra and the Taj, then the road to Jaipur
//   p 1    golden hour: the boarding pass, trip completed, Tour Miles earned
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountTour(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  let W = el.clientWidth || 900, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const PR = Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !narrow; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);
  const isGL2 = renderer.capabilities.isWebGL2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 400);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o }));
  const glow = (color, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false, ...o }));
  const mesh = (geo, mat, parent = scene, shadow = true) => { const m = new THREE.Mesh(keep(geo), mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  // palette (the BizNav tokens only)
  const P = { ink: 0x0f1115, ink2: 0x181d23, ink3: 0x23262e, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d };

  // ---- the map: Delhi, Agra and Jaipur placed from their real coordinates -------
  const toXZ = (lat, lon) => [(lon - 77.0) * 5.2, -(lat - 27.6) * 5.2];
  const DEL = toXZ(28.61, 77.21), AGR = toXZ(27.18, 78.01), JAI = toXZ(26.91, 75.79);
  const SW = 27, SD = 19;                       // slab size
  const RIVER = [[2.7, -9.6], [2.3, -6.6], [3.1, -3.9], [4.2, -1.2], [5.7, 1.0], [7.2, 1.7], [9.6, 3.2], [13.6, 4.6]];
  const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); const px = a[0] + dx * t - x, pz = a[1] + dz * t - z; return Math.sqrt(px * px + pz * pz); };
  const polyDist = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) { d = Math.min(d, segDist(x, z, pts[i], pts[i + 1])); } return d; };
  const CITIES = [DEL, AGR, JAI];
  const rawH = (x, z) => {
    let h = 0.32 + 0.16 * Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.47 - 0.4) + 0.1 * Math.sin(x * 1.3 + z * 0.9) + 0.06 * Math.sin(x * 2.7 - z * 2.1);
    // the Aravalli ridge, running south-west to north-east past Jaipur
    const dr = segDist(x, z, [-12.5, 7.5], [-2.2, -7.8]);
    h += 1.15 * Math.exp(-dr * dr / 2.0) * (0.65 + 0.35 * Math.sin(x * 2.2 + z * 1.4));
    // Amber, on its hill north of Jaipur
    h += 1.1 * Math.exp(-((x - (JAI[0] + 0.2)) ** 2 + (z - (JAI[1] - 2.0)) ** 2) / 0.9);
    // the Yamuna's valley
    const dv = polyDist(x, z, RIVER);
    h -= 0.42 * Math.exp(-dv * dv / 0.5);
    return h;
  };
  const height = (x, z) => {
    let h = rawH(x, z);
    CITIES.forEach(([cx, cz]) => { const d = Math.hypot(x - cx, z - cz); h = lerp(h, 0.22, ss(2.1, 1.1, d)); });
    const ex = SW / 2 - 0.8 - Math.abs(x), ez = SD / 2 - 0.8 - Math.abs(z);
    return Math.max(0.02, h * ss(0, 1.4, Math.min(ex, ez)));
  };

  // ---- sky: a dome whose colours run from night to sunrise to golden hour ---------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uDay: { value: 0 }, uGold: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uDay, uGold; varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 nightTop = vec3(.34,.53,.80), nightHor = vec3(.78,.86,.95);
        vec3 dawnTop = vec3(.30,.40,.62), dawnHor = vec3(.72,.55,.62);
        vec3 goldTop = vec3(.26,.24,.34), goldHor = vec3(.88,.70,.72);
        vec3 top = mix(mix(nightTop, dawnTop, uDay), goldTop, uGold);
        vec3 hor = mix(mix(nightHor, dawnHor, uDay), goldHor, uGold);
        vec3 c = mix(hor, top, smoothstep(-.05, .55, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(.55,.18,-.8)))), 12.);
        c += vec3(.9,.66,.8) * sun * (uDay * .55 + uGold * .35);
        c = mix(c, vec3(.82,.86,.91), smoothstep(-.05,-.45,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(160, 40, 20)), skyMat));
  const starGeo = keep(new THREE.BufferGeometry());
  { const n = 900, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = V(Math.random() - 0.5, Math.random() * 0.8 + 0.05, Math.random() - 0.5).normalize().multiplyScalar(120); a.set([v.x, v.y, v.z], i * 3); } starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
  const starMat = keep(new THREE.PointsMaterial({ color: C(P.soft).multiplyScalar(1.4), size: 0.35, transparent: true, depthWrite: false, toneMapped: false }));
  scene.add(new THREE.Points(starGeo, starMat));
  scene.fog = new THREE.FogExp2(0xd6e0ec, 0.009);

  // ---- light ----------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xe9eef2, 0x181d23, 0.5); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xf6f8fa, 1.2);
  key.position.set(14, 18, 10); key.castShadow = !narrow;
  key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 60 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7f9aae, 0.7); rim.position.set(-14, 6, -12); scene.add(rim);

  // ---- the slab: a museum plinth with a glowing rim, floating over cloud ---------
  const world = new THREE.Group(); scene.add(world);
  {
    const s = new THREE.Shape(), w = SW / 2, d = SD / 2, r = 1.6;
    s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d);
    s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 8 });
    g.rotateX(Math.PI / 2);
    const slab = mesh(g, std(0x1a1720, { roughness: 0.6 }), world);
    slab.position.y = -0.02;
    // rim light lines along the top and the bottom edge
    const pts = s.getSpacedPoints(160).map((p) => V(p.x, 0.06, p.y));
    const rimCurve = new THREE.CatmullRomCurve3(pts, true);
    mesh(new THREE.TubeGeometry(rimCurve, 240, 0.045, 6, true), glow(P.plum2, 2.0), world, false);
    const low = new THREE.CatmullRomCurve3(pts.map((p) => V(p.x * 1.004, -2.5, p.z * 1.004)), true);
    mesh(new THREE.TubeGeometry(low, 240, 0.03, 6, true), glow(P.plum4, 1.6), world, false);
  }
  // under-glow and drifting cloud below the slab
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;
  const under = mesh(new THREE.PlaneGeometry(46, 34), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), world, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -3.3;
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: softDot, color: C(P.rose).multiplyScalar(0.5), transparent: true, opacity: 0.35, depthWrite: false })));
    const a = Math.random() * Math.PI * 2, rad = 10 + Math.random() * 14;
    sp.position.set(Math.cos(a) * rad, -4.5 - Math.random() * 3, Math.sin(a) * rad * 0.8);
    const sc = 6 + Math.random() * 8; sp.scale.set(sc, sc * 0.45, 1);
    sp.userData = { a, rad, s: 0.01 + Math.random() * 0.02 };
    world.add(sp); clouds.push(sp);
  }

  // ---- terrain: faceted, low-poly hills with the river cut into them -------------
  let terrainMat;
  {
    const g = new THREE.PlaneGeometry(SW - 1.0, SD - 1.0, 112, 78); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { pos.setY(i, height(pos.getX(i), pos.getZ(i))); }
    const ng = g.toNonIndexed(); g.dispose(); keep(ng);
    const p2 = ng.attributes.position, col = new Float32Array(p2.count * 3);
    const cLow = C(0xb4c4a8), cMid = C(0xc6c7ba), cHill = C(0xc4ccd2), cTop = C(0xe0e7ec), cBank = C(0xa6bccb), tmp = new THREE.Color();
    for (let i = 0; i < p2.count; i += 3) {
      const y = (p2.getY(i) + p2.getY(i + 1) + p2.getY(i + 2)) / 3, x = (p2.getX(i) + p2.getX(i + 1) + p2.getX(i + 2)) / 3, z = (p2.getZ(i) + p2.getZ(i + 1) + p2.getZ(i + 2)) / 3;
      if (y < 0.3) { tmp.copy(cLow).lerp(cMid, y / 0.3); } else if (y < 0.8) { tmp.copy(cMid).lerp(cHill, (y - 0.3) / 0.5); } else { tmp.copy(cHill).lerp(cTop, Math.min(1, (y - 0.8) / 0.8)); }
      if (polyDist(x, z, RIVER) < 0.7) { tmp.lerp(cBank, 0.6); }
      // fields: a patchwork of slightly different tints on the plains
      if (y < 0.55) { const f = (Math.sin(x * 3.1) * Math.cos(z * 2.7) > 0.3) ? 1.12 : (Math.sin(x * 1.7 + z * 2.3) > 0.6 ? 0.9 : 1); tmp.multiplyScalar(f); }
      for (let k = 0; k < 3; k++) { col.set([tmp.r, tmp.g, tmp.b], (i + k) * 3); }
    }
    ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
    ng.computeVertexNormals();
    terrainMat = std(0xffffff, { vertexColors: true, flatShading: true, roughness: 0.9 });
    const t = new THREE.Mesh(ng, terrainMat);
    t.receiveShadow = true; world.add(t);
  }
  // the Yamuna: a glowing ribbon of water
  const ribbon = (pts2, width, yOff, mat, samples = 160) => {
    const curve = new THREE.CatmullRomCurve3(pts2.map(([x, z]) => V(x, 0, z)));
    const pts = curve.getSpacedPoints(samples);
    const pos = [], idx = [];
    pts.forEach((p, i) => {
      const t = curve.getTangentAt(i / samples); const n = V(-t.z, 0, t.x).normalize().multiplyScalar(width / 2);
      [p.clone().add(n), p.clone().sub(n)].forEach((q) => { pos.push(q.x, height(q.x, q.z) + yOff, q.z); });
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.add(m);
    return { curve, mesh: m };
  };
  const waterMat = keep(new THREE.MeshStandardMaterial({ color: 0x2c343a, emissive: C(P.plum4), emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 }));
  ribbon(RIVER, 0.42, 0.03, waterMat, 200);

  // ---- the routes: rail to Agra, roads to Jaipur and back to Delhi ---------------
  const RAIL = [[DEL[0] + 0.1, DEL[1] + 0.5], [1.6, -3.1], [2.5, -1.4], [3.7, 0.4], [AGR[0] - 0.5, AGR[1] - 0.4]];
  const ROAD1 = [[AGR[0] - 0.3, AGR[1] + 0.5], [2.8, 3.6], [0.2, 3.3], [-2.6, 3.9], [JAI[0] + 0.7, JAI[1] + 0.2]];
  const ROAD2 = [[JAI[0] + 0.3, JAI[1] - 0.6], [-4.7, 0.8], [-2.7, -2.0], [-0.7, -4.1], [DEL[0] - 0.5, DEL[1] + 0.2]];
  const rail = ribbon(RAIL, 0.22, 0.04, std(0x242b30, { roughness: 0.6 }));
  const road1 = ribbon(ROAD1, 0.3, 0.04, std(0x24212a, { roughness: 0.85 }));
  const road2 = ribbon(ROAD2, 0.3, 0.04, std(0x24212a, { roughness: 0.85 }));
  // rail sleepers and road dashes, glowing softly at night
  const dashMat = glow(P.plum2, 1.2), sleeperMat = std(0x3d454a);
  const strip = (curve, n, geo, mat, every = 1) => {
    const im = new THREE.InstancedMesh(keep(geo), mat, Math.ceil(n / every)); const o = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < n; i += every) { const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u); o.position.set(p.x, height(p.x, p.z) + 0.06, p.z); o.rotation.set(0, Math.atan2(t.x, t.z), 0); o.updateMatrix(); im.setMatrixAt(k++, o.matrix); }
    im.count = k; world.add(im); return im;
  };
  strip(rail.curve, 120, new THREE.BoxGeometry(0.3, 0.02, 0.05), sleeperMat);
  strip(road1.curve, 90, new THREE.BoxGeometry(0.03, 0.012, 0.16), dashMat, 2);
  strip(road2.curve, 90, new THREE.BoxGeometry(0.03, 0.012, 0.16), dashMat, 2);

  // ---- city lights: blocks with lit windows ---------------------------------------
  const winTex = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#16131a'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 4; y += 10) { for (let x = 6; x < w - 4; x += 12) { const r = Math.random(); g.fillStyle = r > 0.72 ? (r > 0.92 ? '#C9D5DE' : '#F6F8FA') : '#242B30'; g.fillRect(x, y, 7, 6); } }
  }).t;
  const blockMat = keep(new THREE.MeshStandardMaterial({ color: 0x424a50, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.1, roughness: 0.7 }));
  const blocks = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 1, 1)), blockMat, 140);
  blocks.castShadow = true; blocks.receiveShadow = true;
  {
    const o = new THREE.Object3D(); let k = 0;
    const put = (cx, cz, n, rmin, rmax, hmin, hmax, avoid) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = rmin + Math.random() * (rmax - rmin), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.8;
        if (avoid && avoid(x, z)) { continue; }
        const w = 0.22 + Math.random() * 0.3, hh = hmin + Math.random() * (hmax - hmin);
        o.position.set(x, height(x, z) + hh / 2, z); o.scale.set(w, hh, w * (0.8 + Math.random() * 0.5)); o.rotation.set(0, Math.random() * 0.6, 0); o.updateMatrix();
        blocks.setMatrixAt(k++, o.matrix);
      }
    };
    const nearLm = (pts) => (x, z) => pts.some(([px, pz, rr2]) => Math.hypot(x - px, z - pz) < rr2);
    put(DEL[0], DEL[1], 46, 0.8, 2.0, 0.25, 1.1, nearLm([[DEL[0] - 0.9, DEL[1] + 0.6, 0.8], [DEL[0] + 0.5, DEL[1] + 0.6, 0.7], [DEL[0] - 0.3, DEL[1] - 0.2, 0.6]]));
    put(AGR[0], AGR[1], 30, 1.0, 2.0, 0.18, 0.6, nearLm([[AGR[0] + 0.3, AGR[1] + 0.2, 1.4]]));
    put(JAI[0], JAI[1], 34, 0.9, 2.0, 0.18, 0.6, nearLm([[JAI[0], JAI[1] + 0.3, 0.9], [JAI[0] + 1.1, JAI[1] + 0.9, 0.6]]));
    blocks.count = k;
  }
  world.add(blocks);

  // ---- night light pools under the cities, and their names with the itinerary days ----
  const pools = CITIES.map(([cx, cz], i) => {
    const m = mesh(new THREE.PlaneGeometry(i ? 4.6 : 5.6, i ? 4.0 : 4.8), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), world, false);
    m.rotation.x = -Math.PI / 2; m.position.set(cx, height(cx, cz) + 0.05, cz); return m;
  });
  const cityLabel = (name, days) => canvasTex(512, 150, (g, w) => {
    g.fillStyle = '#ffffff'; g.font = '700 64px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(name, w / 2, 70);
    g.fillStyle = '#C9D5DE'; g.font = '700 30px Work Sans, system-ui, sans-serif'; g.fillText(days, w / 2, 118);
    g.fillStyle = 'rgba(201,213,222,.7)'; g.fillRect(w / 2 - 40, 134, 80, 3);
  }).t;
  const labels = [[DEL, 'KUALA LUMPUR', 'DAY 1 · DAY 6', 2.6], [AGR, 'MALACCA', 'DAYS 2 TO 3', 2.9], [JAI, 'PENANG', 'DAYS 4 TO 5', 2.5]].map(([[cx, cz], n, d, y]) => {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: cityLabel(n, d), transparent: true, depthWrite: false, toneMapped: false })));
    sp.position.set(cx, height(cx, cz) + y, cz); sp.scale.set(2.2, 0.64, 1); world.add(sp);
    const stem = mesh(new THREE.CylinderGeometry(0.006, 0.006, y - 0.6, 4), glow(P.plum2, 1.4, { transparent: true, opacity: 0.6 }), world, false); stem.position.set(cx, height(cx, cz) + (y - 0.6) / 2 + 0.1, cz);
    return sp;
  });
  // an engraved plaque on the front of the plinth
  {
    const plaque = canvasTex(1600, 160, (g, w, h) => {
      g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#C9D5DE'; g.font = '700 58px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('PENINSULA HERITAGE TOUR', w / 2, 74);
      g.fillStyle = 'rgba(201,213,222,.7)'; g.font = '600 30px Work Sans, system-ui, sans-serif'; g.fillText('KUALA LUMPUR · MALACCA · PENANG   ·   6 DAYS · 5 NIGHTS   ·   KUL-PKG-01', w / 2, 128);
    }).t;
    const pl = mesh(new THREE.PlaneGeometry(10, 1.0), keep(new THREE.MeshBasicMaterial({ map: plaque, transparent: true, toneMapped: false, color: C(0xffffff).multiplyScalar(1.3) })), world, false);
    pl.position.set(0, -1.15, SD / 2 + 0.13);
  }

  // ---- trees and villages on the plains -------------------------------------------
  {
    const treeMat = std(0x404c54, { roughness: 0.95, flatShading: true });
    const trees = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.12, 0)), treeMat, 620);
    trees.castShadow = true;
    const cyp = new THREE.InstancedMesh(keep(new THREE.ConeGeometry(0.07, 0.34, 6)), std(0x38424a, { roughness: 0.95, flatShading: true }), 300);
    cyp.castShadow = true; let kc = 0;
    const huts = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.16, 0.12, 0.2)), blockMat, 110);
    const o = new THREE.Object3D(); let kt = 0, kh = 0;
    const clear = (x, z) => CITIES.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > 2.2) && polyDist(x, z, RIVER) > 0.5 && polyDist(x, z, RAIL) > 0.35 && polyDist(x, z, ROAD1) > 0.35 && polyDist(x, z, ROAD2) > 0.35 && Math.hypot(x - (DEL[0] - 3.6), z - (DEL[1] - 1.4)) > 2.0;
    for (let i = 0; i < 4000 && kt < 620; i++) {
      const x = (Math.random() - 0.5) * (SW - 2.5), z = (Math.random() - 0.5) * (SD - 2.5);
      if (!clear(x, z)) { continue; }
      // trees cluster: denser along the river and in the hills
      const want = polyDist(x, z, RIVER) < 2.0 ? 0.7 : rawH(x, z) > 0.75 ? 0.5 : 0.18;
      if (Math.random() > want) { continue; }
      const s = 0.6 + Math.random() * 0.7;
      o.position.set(x, height(x, z) + 0.1 * s, z); o.scale.set(s, s * 1.25, s); o.rotation.set(0, Math.random() * 3, 0); o.updateMatrix();
      if (Math.random() < 0.35 && kc < 300) { o.position.y = height(x, z) + 0.16 * s; o.updateMatrix(); cyp.setMatrixAt(kc++, o.matrix); } else { trees.setMatrixAt(kt++, o.matrix); }
    }
    for (let i = 0; i < 2000 && kh < 110; i++) {
      const x = (Math.random() - 0.5) * (SW - 3), z = (Math.random() - 0.5) * (SD - 3);
      if (!clear(x, z) || rawH(x, z) > 0.6) { continue; }
      o.position.set(x, height(x, z) + 0.06, z); o.scale.set(1, 1, 1); o.rotation.set(0, Math.random() * 3, 0); o.updateMatrix(); huts.setMatrixAt(kh++, o.matrix);
    }
    trees.count = kt; huts.count = kh; cyp.count = kc; world.add(trees, huts, cyp);
  }

  // ---- landmarks --------------------------------------------------------------------
  const marble = std(P.soft, { roughness: 0.45, emissive: C(P.soft), emissiveIntensity: 0.06 });
  const sand = std(0x9a8f82, { roughness: 0.85 });          // weathered laterite/granite stone (neutral, not Indian red)
  const pink = std(P.plum2, { roughness: 0.7, emissive: C(P.plum2), emissiveIntensity: 0.05 });
  const onion = (r, h) => { const pts = []; const prof = [[0, 0], [1, 0], [1.18, 0.22], [1.12, 0.5], [0.78, 0.8], [0.32, 1.02], [0.08, 1.16], [0, 1.24]]; prof.forEach(([a, b]) => pts.push(new THREE.Vector2(a * r, b * h))); return new THREE.LatheGeometry(pts, 24); };
  const chhatri = (parent, x, y, z, s, mat) => {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const c = mesh(new THREE.CylinderGeometry(0.015 * s, 0.015 * s, 0.14 * s, 6), mat, g); c.position.set(Math.cos(a) * 0.07 * s, 0.07 * s, Math.sin(a) * 0.07 * s); }
    const top = mesh(new THREE.CylinderGeometry(0.11 * s, 0.11 * s, 0.025 * s, 12), mat, g); top.position.y = 0.15 * s;
    const d = mesh(onion(0.075 * s, 0.11 * s), mat, g); d.position.y = 0.16 * s;
    return g;
  };
  // Putra Mosque, Putrajaya: rose-granite prayer hall, arched iwans, a grand dome, minarets, on the lake
  const mosque = std(0xd98fb0, { roughness: 0.55, emissive: C(0xd98fb0), emissiveIntensity: 0.05 });
  const mosqueD = std(0xc06f94, { roughness: 0.5, emissive: C(0xc06f94), emissiveIntensity: 0.06 }); // deeper rose for the dome
  const taj = new THREE.Group(); world.add(taj);
  {
    const [x, z] = [AGR[0] + 0.35, AGR[1] + 0.05]; taj.position.set(x, height(x, z), z);
    const s = 1.35;
    mesh(new THREE.BoxGeometry(2.3 * s, 0.16 * s, 2.3 * s), mosque, taj).position.y = 0.08 * s;
    const hall = mesh(new THREE.CylinderGeometry(0.72 * s, 0.72 * s, 0.82 * s, 8), mosque, taj); hall.position.y = 0.57 * s; hall.rotation.y = Math.PI / 8;
    // a pointed (ogee) arch for the iwans — reads as a mosque entrance
    const archShape = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h * 0.62); sh.quadraticCurveTo(-w / 2, h * 0.9, 0, h); sh.quadraticCurveTo(w / 2, h * 0.9, w / 2, h * 0.62); sh.lineTo(w / 2, 0); sh.closePath(); return new THREE.ShapeGeometry(sh, 8); };
    const recess = std(0x2f485a, { roughness: 0.6, emissive: C(0xc9d5de), emissiveIntensity: 0.18 });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, n = V(Math.sin(a), 0, Math.cos(a));
      const pish = mesh(new THREE.BoxGeometry(0.62 * s, 1.0 * s, 0.08 * s), mosque, taj); pish.position.copy(n.clone().multiplyScalar(0.7 * s)).add(V(0, 0.64 * s, 0)); pish.rotation.y = a;
      const big = mesh(archShape(0.4 * s, 0.72 * s), recess, taj, false); big.position.copy(n.clone().multiplyScalar(0.745 * s)).add(V(0, 0.2 * s, 0)); big.rotation.y = a;
      [-1, 1].forEach((sd) => {
        const side = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(sd * 0.47 * s);
        const sm = mesh(archShape(0.15 * s, 0.26 * s), recess, taj, false); sm.position.copy(n.clone().multiplyScalar(0.64 * s)).add(side).add(V(0, 0.22 * s, 0)); sm.rotation.y = a;
        const sm2 = mesh(archShape(0.15 * s, 0.26 * s), recess, taj, false); sm2.position.copy(n.clone().multiplyScalar(0.64 * s)).add(side).add(V(0, 0.56 * s, 0)); sm2.rotation.y = a;
      });
    }
    // the grand rose dome (bigger and rounder than an onion — Putra Mosque's signature)
    const drum = mesh(new THREE.CylinderGeometry(0.4 * s, 0.42 * s, 0.24 * s, 24), mosqueD, taj); drum.position.y = 1.08 * s;
    const dome = mesh(new THREE.SphereGeometry(0.46 * s, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), mosqueD, taj); dome.position.y = 1.2 * s;
    const fin = mesh(new THREE.CylinderGeometry(0.01 * s, 0.025 * s, 0.26 * s, 8), std(0xf0c24a, { metalness: 0.7, roughness: 0.3, emissive: C(0xf0c24a), emissiveIntensity: 0.2 }), taj); fin.position.y = 1.86 * s;
    // small flanking domes on the hall corners
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const sd = mesh(new THREE.SphereGeometry(0.16 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mosqueD, taj); sd.position.set(a * 0.5 * s, 1.0 * s, b * 0.5 * s); });
    // four minarets at the corners
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
      const m = new THREE.Group(); m.position.set(a * 1.02 * s, 0.16 * s, b * 1.02 * s); taj.add(m);
      mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 1.3 * s, 10), mosque, m).position.y = 0.65 * s;
      [0.45, 0.85, 1.2].forEach((yy) => { mesh(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.03 * s, 12), mosqueD, m).position.y = yy * s; });
      mesh(new THREE.SphereGeometry(0.075 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mosqueD, m).position.y = 1.32 * s;
      mesh(new THREE.CylinderGeometry(0.006 * s, 0.012 * s, 0.1 * s, 6), std(0xf0c24a, { emissive: C(0xf0c24a), emissiveIntensity: 0.2 }), m).position.y = 1.44 * s;
    });
    // the lake in front (Putrajaya), its surface catching the sky — no formal garden
    const lake = mesh(new THREE.PlaneGeometry(2.8 * s, 1.9 * s), keep(new THREE.MeshStandardMaterial({ color: 0x8fb2cf, emissive: C(0x7fa8c8), emissiveIntensity: 0.22, roughness: 0.12, metalness: 0.5 })), taj, false);
    lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0.02, 2.35 * s);
    const plaza = mesh(new THREE.PlaneGeometry(2.6 * s, 0.5 * s), std(0xbcc6cd, { roughness: 0.9 }), taj, false); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, 1.4 * s);
  }
  // A Famosa (Porta de Santiago), Malacca: a weathered stone gateway with an arch, crest and fort walls
  const hawa = new THREE.Group(); world.add(hawa);
  {
    const [x, z] = [JAI[0], JAI[1] + 0.3]; hawa.position.set(x, height(x, z), z);
    const stone = std(0x9a8f82, { roughness: 0.95 });
    const stoneD = std(0x7d7266, { roughness: 0.95 });
    const dark = std(0x2a2630, { roughness: 0.9, emissive: C(0xc9d5de), emissiveIntensity: 0.12 });
    const w = 1.5, h = 1.15, d = 0.5;
    mesh(new THREE.BoxGeometry(w, h, d), stone, hawa).position.set(0, h / 2, 0);
    // the arched gate opening
    const archShape2 = (aw, ah) => { const sh = new THREE.Shape(); sh.moveTo(-aw / 2, 0); sh.lineTo(-aw / 2, ah * 0.55); sh.quadraticCurveTo(-aw / 2, ah, 0, ah); sh.quadraticCurveTo(aw / 2, ah, aw / 2, ah * 0.55); sh.lineTo(aw / 2, 0); sh.closePath(); return new THREE.ShapeGeometry(sh, 10); };
    const op = mesh(archShape2(0.5, 0.78), dark, hawa, false); op.position.set(0, 0.02, d / 2 + 0.003);
    // the stepped crest above the arch
    mesh(new THREE.BoxGeometry(1.0, 0.18, d + 0.04), stoneD, hawa).position.set(0, h + 0.09, 0);
    mesh(new THREE.BoxGeometry(0.6, 0.16, d + 0.02), stone, hawa).position.set(0, h + 0.26, 0);
    mesh(new THREE.BoxGeometry(0.26, 0.14, d), stoneD, hawa).position.set(0, h + 0.4, 0);
    // battlement stubs + short fort walls to each side
    [-1, 1].forEach((sd) => { mesh(new THREE.BoxGeometry(0.16, 0.22, d), stoneD, hawa).position.set(sd * (w / 2 - 0.1), h + 0.11, 0); });
    [-1, 1].forEach((sd) => { mesh(new THREE.BoxGeometry(0.8, 0.66, 0.34), stone, hawa).position.set(sd * (w / 2 + 0.42), 0.33, -0.08); });
  }
  // Amber Fort on its hill, walls along the ridge
  {
    const [x, z] = [JAI[0] + 0.2, JAI[1] - 2.0]; const y = height(x, z);
    const g = new THREE.Group(); g.position.set(x, y - 0.05, z); world.add(g);
    mesh(new THREE.BoxGeometry(1.0, 0.36, 0.6), sand, g).position.y = 0.18;
    mesh(new THREE.BoxGeometry(0.5, 0.22, 0.4), sand, g).position.set(0.1, 0.47, 0);
    [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].forEach(([a, b]) => { const t = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), sand, g); t.position.set(a, 0.25, b); chhatri(g, a, 0.5, b, 0.9, sand); });
    for (let i = 0; i < 9; i++) { const wx = x + 0.6 + i * 0.22, wz = z + 0.15 - i * 0.12; const wall = mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), sand, world); wall.position.set(wx, height(wx, wz) + 0.06, wz); wall.rotation.y = 0.5; }
  }
  // Delhi: India Gate, a stretch of the Red Fort by the river, and the operator's office
  const office = new THREE.Group(); world.add(office);
  let beam, halo;
  {
    // Petronas Towers, KL: twin tapered steel towers with a skybridge and pinnacles
    const gx = DEL[0] - 0.9, gz = DEL[1] + 0.6; const gg = new THREE.Group(); gg.position.set(gx, height(gx, gz), gz); world.add(gg);
    const steel = keep(new THREE.MeshStandardMaterial({ color: 0x9fb2c4, metalness: 0.82, roughness: 0.3, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.45 }));
    const twin = (dx) => {
      const t = new THREE.Group(); t.position.x = dx; gg.add(t);
      [[0.17, 0, 0.92], [0.145, 0.92, 0.5], [0.12, 1.42, 0.4], [0.095, 1.82, 0.32]].forEach(([r, y0, h]) => { const c = mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 16), steel, t); c.position.y = y0 + h / 2; });
      mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), steel, t).position.y = 2.16;
      mesh(new THREE.ConeGeometry(0.052, 0.3, 12), steel, t).position.y = 2.33;
      mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.32, 6), std(0xf0c24a, { emissive: C(0xf0c24a), emissiveIntensity: 0.3 }), t).position.y = 2.64;
    };
    twin(-0.3); twin(0.3);
    // the double-decker skybridge at mid-height
    mesh(new THREE.BoxGeometry(0.6, 0.045, 0.09), steel, gg).position.set(0, 1.18, 0);
    mesh(new THREE.BoxGeometry(0.6, 0.045, 0.09), steel, gg).position.set(0, 1.27, 0);
    [-0.14, 0.14].forEach((bx) => mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), steel, gg).position.set(bx, 1.13, 0));
    const fx = DEL[0] + 0.55, fz = DEL[1] + 0.65; const fg = new THREE.Group(); fg.position.set(fx, height(fx, fz), fz); fg.rotation.y = -0.4; world.add(fg);
    mesh(new THREE.BoxGeometry(1.4, 0.26, 0.12), sand, fg).position.y = 0.13;
    [-0.7, 0, 0.7].forEach((xx) => { const b = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.38, 10), sand, fg); b.position.set(xx, 0.19, 0); chhatri(fg, xx, 0.38, 0, 0.9, marble); });
    const ox = DEL[0] - 0.3, oz = DEL[1] - 0.25; office.position.set(ox, height(ox, oz), oz);
    const tower = mesh(new THREE.BoxGeometry(0.42, 1.5, 0.42), keep(new THREE.MeshStandardMaterial({ color: 0x2c2633, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.3, roughness: 0.4, metalness: 0.3 })), office); tower.position.y = 0.75;
    mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), glow(P.plum2, 1.8), office, false).position.y = 1.52;
    halo = mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 48), glow(P.plum2, 2.6), office, false); halo.rotation.x = Math.PI / 2; halo.position.y = 1.7;
    beam = mesh(new THREE.CylinderGeometry(0.03, 0.11, 6, 12, 1, true), keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(1.5), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })), office, false);
    beam.position.y = 4.6;
  }
  // a heritage hotel in Jaipur and hotels in Delhi and Agra (the hotel supplier's rooms)
  const hotelAt = (x, z, w, h, d) => { const m = mesh(new THREE.BoxGeometry(w, h, d), blockMat, world); m.position.set(x, height(x, z) + h / 2, z); return m; };
  hotelAt(JAI[0] + 1.15, JAI[1] + 0.95, 0.9, 0.34, 0.5); hotelAt(DEL[0] + 1.3, DEL[1] - 0.5, 0.36, 0.9, 0.36); hotelAt(AGR[0] - 1.1, AGR[1] + 0.9, 0.5, 0.42, 0.4);
  // the airport: a runway with edge lights, south-west of Delhi
  const RWY = { x: DEL[0] - 3.6, z: DEL[1] - 1.4, a: 0.42, len: 4.2 };
  {
    const g = new THREE.Group(); g.position.set(RWY.x, height(RWY.x, RWY.z) + 0.02, RWY.z); g.rotation.y = RWY.a; world.add(g);
    const r = mesh(new THREE.PlaneGeometry(0.4, RWY.len), std(0x1d1a22, { roughness: 0.9 }), g, false); r.rotation.x = -Math.PI / 2; r.receiveShadow = true;
    const lights = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.02, 6, 4)), glow(P.plum2, 2.5), 60); const o = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < 30; i++) { [-1, 1].forEach((sd) => { o.position.set(sd * 0.22, 0.02, -RWY.len / 2 + i * (RWY.len / 29)); o.updateMatrix(); lights.setMatrixAt(k++, o.matrix); }); }
    g.add(lights);
    const term = mesh(new THREE.BoxGeometry(0.8, 0.22, 0.3), blockMat, g); term.position.set(0.7, 0.11, 0.4);
  }

  // ---- vehicles -----------------------------------------------------------------------
  const plane = new THREE.Group(); world.add(plane);
  {
    const body = std(P.soft, { metalness: 0.5, roughness: 0.3 }), acc = std(P.plum4, { metalness: 0.4, roughness: 0.4 });
    const f = mesh(new THREE.CapsuleGeometry(0.07, 0.6, 6, 12), body, plane); f.rotation.x = Math.PI / 2;
    const wing = new THREE.Shape(); wing.moveTo(0, 0.1); wing.lineTo(0.42, -0.08); wing.lineTo(0.42, -0.14); wing.lineTo(0, -0.04); wing.lineTo(-0.42, -0.14); wing.lineTo(-0.42, -0.08); wing.closePath();
    const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.015, bevelEnabled: false }); wg.rotateX(Math.PI / 2);
    mesh(wg, acc, plane).position.set(0, 0, 0.02);
    const tg = new THREE.ExtrudeGeometry(wing, { depth: 0.012, bevelEnabled: false }); tg.rotateX(Math.PI / 2); tg.scale(0.38, 1, 0.5);
    mesh(tg, acc, plane).position.set(0, 0.02, -0.3);
    mesh(new THREE.BoxGeometry(0.012, 0.13, 0.12), acc, plane).position.set(0, 0.08, -0.32);
    [[0.42, 0xf6f8fa], [-0.42, 0xc9d5de]].forEach(([xx, c]) => { mesh(new THREE.SphereGeometry(0.018, 6, 4), glow(c, 3), plane, false).position.set(xx, 0, -0.1); });
  }
  const makeCar = (len, w, h, color, winColor) => {
    const g = new THREE.Group();
    const b = mesh(new THREE.BoxGeometry(w, h, len), std(color, { roughness: 0.5, metalness: 0.2 }), g); b.position.y = h / 2 + 0.03;
    const win = mesh(new THREE.BoxGeometry(w * 1.02, h * 0.28, len * 0.86), glow(winColor, 1.3), g, false); win.position.y = h * 0.72 + 0.03;
    const hl = mesh(new THREE.SphereGeometry(0.02, 6, 4), glow(0xf9fbfc, 3.5), g, false); hl.position.set(0, h * 0.4, len / 2 + 0.01);
    world.add(g); return g;
  };
  const train = [0, 1, 2, 3, 4].map((i) => makeCar(i ? 0.34 : 0.3, 0.12, 0.12, i ? P.soft : P.plum4, i ? 0xf6f8fa : 0xc9d5de));
  const coach = makeCar(0.42, 0.15, 0.16, P.soft, 0xc9d5de);
  const car = makeCar(0.22, 0.11, 0.09, P.plum4, 0xf6f8fa);
  [...train, coach, car].forEach((v) => v.scale.setScalar(1.6));
  // hot-air balloons over Jaipur (the activity supplier's sunrise flights)
  const stripeTex = canvasTex(64, 16, (g) => { const cs = ['#C9D5DE', '#54768E', '#E9EEF2', '#7F9AAE']; for (let i = 0; i < 8; i++) { g.fillStyle = cs[i % 4]; g.fillRect(i * 8, 0, 8, 16); } }).t;
  const balloons = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const env = mesh(new THREE.LatheGeometry([0, 0.12, 0.24, 0.3, 0.32, 0.29, 0.2, 0.06, 0].map((r, k) => new THREE.Vector2(r, k * 0.08)), 20), std(0xffffff, { map: stripeTex, roughness: 0.6, emissive: C(P.plum2), emissiveIntensity: 0.12 }), g);
    env.position.y = 0.1;
    mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), std(0x50606b), g).position.y = -0.02;
    const fl = mesh(new THREE.SphereGeometry(0.025, 6, 4), glow(0xf6f8fa, 3), g, false); fl.position.y = 0.06;
    g.userData = { x: JAI[0] - 1.2 + i * 0.8, z: JAI[1] - 0.8 - i * 0.5, y: 1.6 + i * 0.35, ph: i * 2.1 };
    world.add(g); balloons.push(g);
  }

  // ---- 1. enquiry cards flying in to the office -----------------------------------
  const cardTex = (title, line) => canvasTex(512, 280, (g, w, h) => {
    rr(g, 6, 6, w - 12, h - 12, 34); g.fillStyle = 'rgba(24,20,30,.92)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = '#7F9AAE'; rr(g, 34, 34, 150, 40, 20); g.fill(); g.fillStyle = '#fff'; g.font = '800 22px Work Sans, system-ui, sans-serif'; g.fillText('ENQUIRY', 52, 62);
    g.fillStyle = '#ffffff'; g.font = '700 40px "Work Sans", system-ui, sans-serif'; g.fillText(title, 34, 140);
    g.fillStyle = '#C9D5DE'; g.font = '500 28px Work Sans, system-ui, sans-serif'; g.fillText(line, 34, 196);
    g.fillStyle = 'rgba(201,213,222,.5)'; g.fillRect(34, 226, 440, 3);
  }).t;
  const CARDS = [['Peninsula Heritage', '4 adults · 12 Dec'], ['Penang & Highlands', '2 adults · tea country'], ['Langkawi Beach Escape', 'family of 4'], ['Dubai & Maldives', '2 adults · visa help'], ['Peninsula Heritage', 'via Skyline Holidays'], ['China Panorama', '3 adults · Jan']];
  const cards = CARDS.map(([t, l], i) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.8, 0.98)), keep(new THREE.MeshBasicMaterial({ map: cardTex(t, l), transparent: true, depthWrite: false, toneMapped: false })));
    const a = -2.5 + i * 0.85, from = V(Math.cos(a) * 12, 3.2 + (i % 3) * 1.2, Math.sin(a) * 9 + 1);
    m.userData = { from, ph: i / CARDS.length };
    scene.add(m); return m;
  });

  // ---- 2. the departures board and the seat map -----------------------------------
  const board = new THREE.Group(); world.add(board);
  const BX = DEL[0] - 2.5, BZ = DEL[1] - 1.0, BY = height(BX, BZ);
  board.position.set(BX, BY, BZ); board.rotation.y = 0.28;
  const ROWS = [['PENINSULA HERITAGE', '12 DEC', '18/25', 'BOARDING'], ['PENANG & HIGHLANDS', '18 DEC', '14/20', 'OPEN'], ['LANGKAWI BEACH', '12 DEC', '28/30', 'FINAL SEATS'], ['DUBAI & MALDIVES', '22 DEC', '09/16', 'OPEN'], ['CHINA PANORAMA', '05 JAN', '11/18', 'OPEN']];
  const flapState = ROWS.map((r) => r.map((cell) => cell.split('').map(() => ' ')));
  const boardC = canvasTex(1200, 620, () => {});
  const drawBoard = () => {
    const g = boardC.g, w = 1200, h = 620;
    g.fillStyle = '#0c0b10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#C9D5DE'; g.font = '800 30px Work Sans, system-ui, sans-serif'; g.fillText('DEPARTURES', 36, 54);
    g.fillStyle = 'rgba(201,213,222,.55)'; g.font = '700 20px Work Sans, system-ui, sans-serif';
    [['PACKAGE', 36], ['DATE', 510], ['SEATS', 690], ['STATUS', 850]].forEach(([t, x]) => g.fillText(t, x, 96));
    const cols = [36, 510, 690, 850], cw = 24, chh = 54;
    flapState.forEach((row, ri) => {
      const y = 118 + ri * 96;
      row.forEach((cell, ci) => {
        cell.forEach((ch, k) => {
          const x = cols[ci] + k * (cw + 2);
          g.fillStyle = '#1b1920'; rr(g, x, y, cw, chh, 4); g.fill();
          g.fillStyle = '#0a090d'; g.fillRect(x, y + chh / 2 - 1, cw, 2);
          const status = ci === 3;
          g.fillStyle = status ? (ROWS[ri][3] === 'BOARDING' ? '#8fd8a6' : ROWS[ri][3] === 'FINAL SEATS' ? '#C9D5DE' : '#E9EEF2') : '#E9EEF2';
          g.font = '700 32px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillText(ch, x + cw / 2, y + 39); g.textAlign = 'left';
        });
      });
    });
    boardC.t.needsUpdate = true;
  };
  drawBoard();
  {
    const face = mesh(new THREE.PlaneGeometry(3.6, 1.86), keep(new THREE.MeshBasicMaterial({ map: boardC.t, toneMapped: false })), board, false); face.position.set(0, 2.05, 0.07);
    const frame = mesh(new THREE.BoxGeometry(3.8, 2.06, 0.12), std(0x1c1a22, { metalness: 0.5, roughness: 0.4 }), board); frame.position.set(0, 2.05, 0);
    [-1.6, 1.6].forEach((xx) => { mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), std(0x2a2630, { metalness: 0.6 }), board).position.set(xx, 0.55, 0); });
    mesh(new THREE.BoxGeometry(3.9, 0.05, 0.16), glow(P.plum2, 1.6), board, false).position.set(0, 3.1, 0);
  }
  let flapT = -1;                                  // seconds since the flip started; -1 = idle
  const seats = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.16, 0.06, 0.16)), keep(new THREE.MeshBasicMaterial({ toneMapped: false })), 25);
  const seatBacks = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.16, 0.14, 0.03)), keep(new THREE.MeshBasicMaterial({ toneMapped: false })), 25);
  const seatGroup = new THREE.Group(); world.add(seatGroup);
  {
    seatGroup.position.set(BX + 0.25, height(BX, BZ) + 0.85, BZ + 1.6); seatGroup.rotation.set(0.55, 0.28, 0, 'YXZ'); seatGroup.scale.setScalar(1.45);
    const frameRing = mesh(new THREE.RingGeometry(0.86, 0.9, 4, 1), glow(P.plum2, 1.6, { side: THREE.DoubleSide, transparent: true }), seatGroup, false); frameRing.rotation.set(-Math.PI / 2, 0, Math.PI / 4); frameRing.scale.set(1.15, 1, 1);
    const plate = mesh(new THREE.PlaneGeometry(1.7, 1.5), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), seatGroup, false);
    plate.rotation.x = -Math.PI / 2;
    const o = new THREE.Object3D();
    for (let i = 0; i < 25; i++) {
      const r = Math.floor(i / 5), c = i % 5; const x = -0.56 + c * 0.28 + (c >= 2 ? 0.06 : 0), z = -0.5 + r * 0.25;
      o.position.set(x, 0.05, z); o.updateMatrix(); seats.setMatrixAt(i, o.matrix);
      o.position.set(x, 0.12, z - 0.07); o.updateMatrix(); seatBacks.setMatrixAt(i, o.matrix);
      seats.setColorAt(i, C(0x2f353a)); seatBacks.setColorAt(i, C(0x2f353a));
    }
    seatGroup.add(seats, seatBacks);
  }

  // ---- 3. the eight supplier holograms -------------------------------------------
  const holoMat = (k = 1) => keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(1.1 * k), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const lineMat = () => keep(new THREE.LineBasicMaterial({ color: C(P.plum2).multiplyScalar(2.2), transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false }));
  const holoPart = (geo, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(keep(geo), holoMat()); m.position.set(x, y, z); parent.add(m);
    const e = new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo, 25)), lineMat()); e.position.copy(m.position); parent.add(e);
    return { m, e };
  };
  const ICONS = {
    hotel: (g) => { holoPart(new THREE.BoxGeometry(0.34, 0.62, 0.28), g, 0, 0.31, 0); holoPart(new THREE.BoxGeometry(0.5, 0.06, 0.4), g, 0, 0.03, 0); },
    airline: (g) => { const f = holoPart(new THREE.CapsuleGeometry(0.06, 0.46, 4, 8), g, 0, 0.3, 0); f.m.rotation.x = f.e.rotation.x = Math.PI / 2; holoPart(new THREE.BoxGeometry(0.66, 0.02, 0.12), g, 0, 0.3, 0.02); holoPart(new THREE.BoxGeometry(0.02, 0.14, 0.1), g, 0, 0.38, -0.24); },
    transport: (g) => { holoPart(new THREE.BoxGeometry(0.28, 0.26, 0.62), g, 0, 0.22, 0); [-0.2, 0.2].forEach((zz) => [-0.15, 0.15].forEach((xx) => { const w = holoPart(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), g, xx, 0.07, zz); w.m.rotation.z = w.e.rotation.z = Math.PI / 2; })); },
    guide: (g) => { holoPart(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), g, 0, 0.35, 0); holoPart(new THREE.BoxGeometry(0.26, 0.16, 0.01), g, 0.13, 0.6, 0); const r = holoPart(new THREE.TorusGeometry(0.2, 0.012, 6, 32), g, 0, 0.2, 0); r.m.rotation.x = r.e.rotation.x = Math.PI / 2; },
    activity: (g) => { holoPart(new THREE.LatheGeometry([0, 0.12, 0.2, 0.24, 0.22, 0.14, 0.05].map((r2, k) => new THREE.Vector2(r2, k * 0.08)), 12), g, 0, 0.26, 0); holoPart(new THREE.BoxGeometry(0.08, 0.06, 0.08), g, 0, 0.12, 0); },
    visa: (g) => { holoPart(new THREE.BoxGeometry(0.36, 0.5, 0.06), g, 0, 0.3, 0); holoPart(new THREE.TorusGeometry(0.1, 0.014, 6, 24), g, 0, 0.3, 0.04); },
    insurance: (g) => { const s = new THREE.Shape(); s.moveTo(0, 0.32); s.quadraticCurveTo(0.2, 0.3, 0.24, 0.26); s.quadraticCurveTo(0.24, 0.02, 0, -0.1); s.quadraticCurveTo(-0.24, 0.02, -0.24, 0.26); s.quadraticCurveTo(-0.2, 0.3, 0, 0.32); holoPart(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), g, 0, 0.2, 0); },
    photographer: (g) => { holoPart(new THREE.BoxGeometry(0.42, 0.26, 0.16), g, 0, 0.3, 0); const l = holoPart(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 16), g, 0, 0.3, 0.14); l.m.rotation.x = l.e.rotation.x = Math.PI / 2; holoPart(new THREE.BoxGeometry(0.1, 0.05, 0.08), g, 0.1, 0.45, 0); },
  };
  const labelTex = (name, status, okc) => canvasTex(320, 96, (g, w, h) => {
    rr(g, 4, 4, w - 8, h - 8, 24); g.fillStyle = 'rgba(15,17,21,.85)'; g.fill(); g.lineWidth = 3; g.strokeStyle = okc ? '#8fd8a6' : '#C9D5DE'; g.stroke();
    g.fillStyle = '#fff'; g.font = '700 34px "Work Sans", system-ui, sans-serif'; g.fillText(name, 24, 46);
    g.fillStyle = okc ? '#8fd8a6' : '#C9D5DE'; g.font = '800 20px Work Sans, system-ui, sans-serif'; g.fillText(status, 24, 76);
  }).t;
  const SUPS = [
    ['hotel', 'Hotel', [JAI[0] + 1.15, JAI[1] + 0.95]], ['airline', 'Airline', [RWY.x, RWY.z]], ['transport', 'Transport', [0.2, 3.3]], ['guide', 'Guide', [AGR[0] - 0.6, AGR[1] - 0.9]],
    ['activity', 'Activity', [JAI[0] - 0.6, JAI[1] - 1.2]], ['visa', 'Visa', [DEL[0] - 0.3, DEL[1] - 0.25]], ['insurance', 'Insurance', [DEL[0] + 0.9, DEL[1] - 0.8]], ['photographer', 'Photographer', [AGR[0] + 0.35, AGR[1] + 1.6]],
  ];
  const RING = { c: V(-0.4, 3.6, -0.2), r: 5.4 };
  const orbitMat = keep(new THREE.LineBasicMaterial({ color: C(P.plum2).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  {
    const pts = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; pts.push(V(RING.c.x + Math.cos(a) * RING.r, RING.c.y, RING.c.z + Math.sin(a) * RING.r * 0.62)); }
    const orbit = new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), orbitMat); orbit.frustumCulled = false; scene.add(orbit);
  }
  const coreMat = keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(2.4), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  const core = new THREE.Mesh(keep(new THREE.OctahedronGeometry(0.45, 0)), coreMat); core.position.copy(RING.c); scene.add(core);
  const coreEdge = new THREE.LineSegments(keep(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.45, 0))), keep(new THREE.LineBasicMaterial({ color: C(P.plum2).multiplyScalar(2.6), transparent: true, opacity: 0, toneMapped: false })));
  coreEdge.position.copy(RING.c); scene.add(coreEdge);
  const sups = SUPS.map(([k, name, [hx, hz]], i) => {
    const g = new THREE.Group(); scene.add(g);
    const icon = new THREE.Group(); g.add(icon); ICONS[k](icon);
    const ped = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 6)), holoMat(1.2)); g.add(ped);
    const ringMat = keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(2), toneMapped: false, transparent: true }));
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.36, 0.02, 6, 6)), ringMat); ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; g.add(ring);
    const reqTex = labelTex(name, 'REQUESTED', false), okTex = labelTex(name, 'CONFIRMED', true);
    const lab = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: reqTex, transparent: true, depthWrite: false, toneMapped: false })));
    lab.scale.set(1.15, 0.345, 1); lab.position.y = 1.0; g.add(lab);
    const a = -Math.PI / 2 - 0.35 + (i / SUPS.length) * Math.PI * 2;
    const home = V(hx, height(hx, hz) + 0.25, hz);
    const ringPos = V(RING.c.x + Math.cos(a) * RING.r, RING.c.y + Math.sin(i * 1.7) * 0.25, RING.c.z + Math.sin(a) * RING.r * 0.62);
    // a beam from the hologram down to where the supplier works
    const bg = keep(new THREE.BufferGeometry()); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const bl = new THREE.Line(bg, keep(new THREE.LineBasicMaterial({ color: C(P.plum2).multiplyScalar(1.6), transparent: true, opacity: 0, toneMapped: false, depthWrite: false })));
    bl.frustumCulled = false; scene.add(bl);
    g.visible = false;
    return { g, icon, ring, ringMat, lab, okTex, reqTex, home, ringPos, bl, ok: false };
  });

  // ---- 4. the boarding pass and the Tour Miles that rise from the trip ------------
  const passC = canvasTex(1024, 440, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.5, '#E9EEF2'); grd.addColorStop(1, '#C9D5DE');
    rr(g, 6, 6, w - 12, h - 12, 40); g.fillStyle = grd; g.fill();
    g.fillStyle = '#54768E'; g.font = '800 26px Work Sans, system-ui, sans-serif'; g.fillText('BOARDING PASS · PENINSULA HERITAGE TOUR', 50, 72);
    g.fillStyle = '#3E5A6E'; g.font = '700 84px "Work Sans", system-ui, sans-serif'; g.fillText('KUL · MKZ · PEN', 50, 170);
    g.font = '700 24px Work Sans, system-ui, sans-serif'; g.fillStyle = '#7F9AAE';
    [['DEPARTS', 50], ['DAYS', 300], ['TRAVELLERS', 450]].forEach(([a, x]) => { g.fillText(a, x, 236); });
    g.fillStyle = '#3E5A6E'; g.font = '700 46px "Work Sans", system-ui, sans-serif'; [['12 DEC', 50], ['6', 300], ['4', 450]].forEach(([b, x]) => g.fillText(b, x, 290));
    for (let i = 0; i < 90; i++) { g.fillStyle = i % 3 ? '#3E5A6E' : 'rgba(62,90,110,.4)'; g.fillRect(50 + i * 7, 330, i % 4 ? 3 : 5, 60); }
    g.save(); g.translate(820, 230); g.rotate(-0.25); g.strokeStyle = '#15803d'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 104, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#15803d'; g.textAlign = 'center'; g.font = '800 34px Work Sans, system-ui, sans-serif'; g.fillText('TRIP', 0, -20); g.fillText('COMPLETED', 0, 20); g.font = '800 22px Work Sans, system-ui, sans-serif'; g.fillText('+1,800 TOUR MILES', 0, 58); g.restore();
  });
  const pass = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.6, 1.55)), keep(new THREE.MeshBasicMaterial({ map: passC.t, transparent: true, toneMapped: false, side: THREE.DoubleSide })));
  scene.add(pass); pass.visible = false;
  const MILES = 260, milesPos = new Float32Array(MILES * 3), milesSeed = [];
  for (let i = 0; i < MILES; i++) { const c = CITIES[i % 3]; milesSeed.push({ x: c[0] + (Math.random() - 0.5) * 2.4, z: c[1] + (Math.random() - 0.5) * 2, s: 0.4 + Math.random() * 0.8, o: Math.random() }); }
  const milesGeo = keep(new THREE.BufferGeometry()); milesGeo.setAttribute('position', new THREE.BufferAttribute(milesPos, 3));
  const milesMat = keep(new THREE.PointsMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(2.4), size: 0.22, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const miles = new THREE.Points(milesGeo, milesMat); miles.frustumCulled = false; scene.add(miles);

  // ---- bloom (sanitised), as on the other pages ------------------------------------------
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))); const quadScene = new THREE.Scene(); quadScene.add(quad);
  const rtType = isGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
  let rtMain, rtA, rtB, rtC, rtD;
  const sizeRTs = () => {
    const w = Math.max(2, Math.floor(W * PR)), h = Math.max(2, Math.floor(H * PR));
    [rtMain, rtA, rtB, rtC, rtD].forEach((r) => r && r.dispose());
    rtMain = new THREE.WebGLRenderTarget(w, h, { type: rtType, samples: isGL2 ? 4 : 0 });
    const small = (d) => new THREE.WebGLRenderTarget(Math.max(1, w >> d), Math.max(1, h >> d), { type: rtType, depthBuffer: false });
    rtA = small(1); rtB = small(1); rtC = small(2); rtD = small(2);
  };
  sizeRTs();
  const SAN = 'vec3 safe(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 24.); }';
  const vsQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const brightM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.0, 2.2, l), 1.); }` }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }` }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .55 + safe(texture2D(tB2, vUv).rgb) * .8;
        float v = smoothstep(1.3, .35, length(vUv - .5) * 1.55); c *= mix(.72, 1., v); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  compM.toneMapped = true;
  const pass2 = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  let bloomOK = true;
  const renderFrame = () => {
    if (!bloomOK) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    try {
      renderer.setRenderTarget(rtMain); renderer.render(scene, camera);
      brightM.uniforms.tSrc.value = rtMain.texture; pass2(brightM, rtA);
      blurM.uniforms.tSrc.value = rtA.texture; blurM.uniforms.uDir.value.set(1 / rtA.width, 0); pass2(blurM, rtB);
      blurM.uniforms.tSrc.value = rtB.texture; blurM.uniforms.uDir.value.set(0, 1 / rtA.height); pass2(blurM, rtA);
      blurM.uniforms.tSrc.value = rtA.texture; blurM.uniforms.uDir.value.set(1 / rtC.width, 0); pass2(blurM, rtC);
      blurM.uniforms.tSrc.value = rtC.texture; blurM.uniforms.uDir.value.set(0, 1 / rtC.height); pass2(blurM, rtD);
      compM.uniforms.tScene.value = rtMain.texture; compM.uniforms.tB1.value = rtA.texture; compM.uniforms.tB2.value = rtD.texture;
      pass2(compM, null);
    } catch (e) { bloomOK = false; console.warn('[tour3d] bloom disabled', e); }
  };

  // ---- camera: five shots, blended along the scroll ------------------------------------
  // each shot: target, distance, azimuth (from +z, degrees), elevation (degrees)
  const SHOTS = [
    { t: V(-0.3, 0.4, 0.6), d: 33, az: -4, el: 40 },
    { t: V(BX + 0.3, 1.25, BZ + 1.0), d: 9.6, az: -8, el: 19 },
    { t: V(-0.3, 2.4, -0.2), d: 25, az: 10, el: 33 },
    { t: V(3.3, 0.7, 0.2), d: 11.5, az: -58, el: 21 },
    { t: V(-0.2, 1.8, 0.8), d: 26, az: -8, el: 26 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);
  const placeOn = (obj, curve, u, lift = 0) => { const p = curve.getPointAt(u), t = curve.getTangentAt(u); obj.position.set(p.x, height(p.x, p.z) + 0.03 + lift, p.z); obj.rotation.set(0, Math.atan2(t.x, t.z), 0); return obj.position; };

  let first = true, alive = true, active = true, lastP = -1, simT = 0, lastFlapP = -1;
  const clock = new THREE.Clock();
  const sc = new THREE.Color();
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    const dt = Math.min(0.05, clock.getDelta());
    const p = Math.min(1, Math.max(0, opts.getProgress ? opts.getProgress() : 0));
    if (opts.reduced && !first && Math.abs(p - lastP) < 1e-4) { return; }
    lastP = p; if (!opts.reduced) { simT += dt; }
    const t = opts.reduced ? 4 : simT;

    // time of day: night for the enquiries, sunrise on the trip, golden hour at the end
    const day = ss(0.55, 0.72, p), gold = ss(0.86, 1, p);
    skyMat.uniforms.uDay.value = day; skyMat.uniforms.uGold.value = gold;
    starMat.opacity = 0;
    key.intensity = lerp(1.7, 2.7, day) + gold * 0.4; key.color.set(day > 0.5 ? 0xf6f8fa : 0xfff1ef);
    terrainMat.color.setScalar(lerp(1.05, 1.25, day));
    renderer.toneMappingExposure = lerp(1.04, 1.12, day);
    key.position.set(lerp(-6, 16, day), lerp(10, 9, day) + gold * 4, lerp(-12, -6, day));
    hemi.intensity = lerp(0.92, 1.1, day);
    blockMat.emissiveIntensity = lerp(0.32, 0.25, day) + gold * 0.2;
    scene.fog.color.set(day > 0.4 ? 0xcdd8e6 : 0xd6e0ec); scene.fog.density = lerp(0.009, 0.007, day);
    halo.rotation.z = t * 0.8; beam.material.opacity = 0.32 * (1 - day * 0.75);
    pools.forEach((m) => { m.material.opacity = lerp(0.4, 0.2, day); });
    labels.forEach((l, i) => { l.material.opacity = 1 - ss(0.38, 0.44, p) * (1 - ss(0.58, 0.64, p)); });
    clouds.forEach((c) => { c.userData.a += c.userData.s * dt * 0.2; c.position.x = Math.cos(c.userData.a) * c.userData.rad; c.position.z = Math.sin(c.userData.a) * c.userData.rad * 0.8; c.material.opacity = lerp(0.25, 0.5, day); });
    balloons.forEach((b) => { const u = b.userData; b.position.set(u.x + Math.sin(t * 0.2 + u.ph) * 0.3, height(u.x, u.z) + u.y + Math.sin(t * 0.7 + u.ph) * 0.08, u.z); });

    // 1. enquiries fly in to the office while it is night
    const enqK = 1 - ss(0.12, 0.2, p);
    const target = office.position.clone().add(V(0, 1.7, 0));
    cards.forEach((c) => {
      const k = opts.reduced ? 0.6 : ((t * 0.12 + c.userData.ph) % 1);
      const from = c.userData.from, mid = from.clone().lerp(target, 0.5).add(V(0, 3, 0));
      const a = 1 - k;
      c.position.set(a * a * from.x + 2 * a * k * mid.x + k * k * target.x, a * a * from.y + 2 * a * k * mid.y + k * k * target.y, a * a * from.z + 2 * a * k * mid.z + k * k * target.z);
      c.lookAt(camera.position);
      const s2 = (1 - ss(0.82, 1, k)) * ss(0, 0.08, k);
      c.scale.setScalar(Math.max(0.001, s2 * (narrow ? 1.25 : 1)));
      c.material.opacity = enqK; c.visible = enqK > 0.01;
    });
    halo.scale.setScalar(1 + 0.15 * Math.sin(t * 6) * enqK);
    // the guests' flight lands at night, and takes off again at the end
    {
      const loop = (t * 0.11) % 1;
      const dir = V(Math.sin(RWY.a), 0, Math.cos(RWY.a));
      const rw0 = V(RWY.x, height(RWY.x, RWY.z) + 0.08, RWY.z).add(dir.clone().multiplyScalar(-RWY.len / 2));
      let pos, ahead;
      if (p < 0.5) {
        const k = opts.reduced ? 0.7 : loop;
        const start = rw0.clone().add(dir.clone().multiplyScalar(-11)).add(V(0, 4.5, 0));
        pos = start.clone().lerp(rw0, Math.min(1, k * 1.2)); if (k > 0.83) { pos = rw0.clone().add(dir.clone().multiplyScalar((k - 0.83) * 14)); }
        ahead = pos.clone().add(dir.clone().add(V(0, k < 0.83 ? -0.36 : 0, 0)));
      } else {
        const k = opts.reduced ? 0.3 : loop;
        pos = rw0.clone().add(dir.clone().multiplyScalar(k * 14)).add(V(0, Math.max(0, k - 0.18) * 7, 0));
        ahead = pos.clone().add(dir.clone().add(V(0, k > 0.18 ? 0.5 : 0, 0)));
      }
      plane.position.copy(pos); plane.lookAt(ahead);
      plane.visible = p < 0.3 || p > 0.88;
      plane.scale.setScalar(narrow ? 1.4 : 1.15);
    }

    // 2. the board flips as the departure shot arrives; the seats fill
    if (p > 0.17 && lastFlapP <= 0.17) { flapT = 0; }
    if (first) { flapT = 0; }
    lastFlapP = p;
    if (flapT >= 0) {
      flapT += opts.reduced ? 10 : dt;
      const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/&';
      ROWS.forEach((row, ri) => row.forEach((cell, ci) => cell.split('').forEach((ch, k) => {
        const settle = 0.25 + ri * 0.12 + ci * 0.08 + k * 0.03;
        flapState[ri][ci][k] = flapT >= settle ? ch : (ch === ' ' ? ' ' : CH[Math.floor(Math.random() * CH.length)]);
      })));
      drawBoard();
      if (flapT > 2.2) { flapT = -1; }
    }
    // after the departure shot the board retracts into the ground, and rises again for the last shot
    const sink = ss(0.4, 0.47, p) * (1 - ss(0.9, 0.97, p));
    board.position.y = BY - sink * 3.3; board.visible = sink < 0.99;
    const seatK = ss(0.16, 0.24, p) * (1 - ss(0.4, 0.46, p));
    const booked = Math.round(12 + 6 * ss(0.22, 0.32, p)), held = 4;
    seatGroup.visible = seatK > 0.01;
    if (seatGroup.visible) {
      for (let i = 0; i < 25; i++) {
        if (i < booked) { sc.set(P.plum2).multiplyScalar(1.25); } else if (i < booked + held) { sc.set(P.plum4).multiplyScalar(1.4 + Math.sin(t * 6) * 0.4); } else { sc.set(0x2f353a); }
        sc.multiplyScalar(seatK); seats.setColorAt(i, sc); seatBacks.setColorAt(i, sc);
      }
      seats.instanceColor.needsUpdate = true; seatBacks.instanceColor.needsUpdate = true;
    }

    // 3. suppliers rise and ring the trip, then confirm one by one
    let confirmed = 0;
    const ringK = ss(0.44, 0.5, p) * (1 - ss(0.55, 0.6, p));
    orbitMat.opacity = ringK * 0.7; coreMat.opacity = ringK * 0.5; coreEdge.material.opacity = ringK; core.rotation.y = coreEdge.rotation.y = t * 0.6; core.position.y = coreEdge.position.y = RING.c.y + Math.sin(t * 1.4) * 0.12;
    sups.forEach((s, i) => {
      const rise = ss(0.38 + i * 0.008, 0.48 + i * 0.008, p) * (1 - ss(0.56, 0.62, p));
      s.g.visible = rise > 0.01;
      if (!s.g.visible) { s.bl.material.opacity = 0; return; }
      const lift = s.home.clone().add(V(0, 1.4, 0));
      const pos = rise < 0.5 ? s.home.clone().lerp(lift, rise * 2) : lift.clone().lerp(s.ringPos, (rise - 0.5) * 2);
      s.g.position.copy(pos);
      s.g.scale.setScalar((narrow ? 1.9 : 1.6) * (0.4 + 0.6 * rise));
      s.icon.rotation.y = t * 0.8 + i;
      const ok = p > 0.47 + i * 0.012;
      if (ok !== s.ok) { s.ok = ok; s.lab.material.map = ok ? s.okTex : s.reqTex; s.lab.material.needsUpdate = true; s.ringMat.color.set(ok ? P.ok : P.plum2).multiplyScalar(ok ? 3.2 : 2); }
      if (ok) { confirmed++; }
      const b = s.bl.geometry.attributes.position; b.setXYZ(0, pos.x, pos.y, pos.z); b.setXYZ(1, s.home.x, s.home.y, s.home.z); b.needsUpdate = true;
      s.bl.material.opacity = rise * (1 - ss(0.5, 0.56, p)) * 0.55;
    });

    // 4. the trip: the train to Agra at sunrise, then the road to Jaipur, then back to Delhi
    const legA = ss(0.6, 0.8, p), legB = ss(0.78, 0.88, p), legC = ss(0.88, 0.98, p);
    train.forEach((c, i) => { placeOn(c, rail.curve, Math.max(0, Math.min(1, 0.16 + legA * 0.8 - i * 0.034))); });
    placeOn(coach, road1.curve, Math.min(0.995, legB * 0.98 + 0.01));
    placeOn(car, road2.curve, Math.min(0.995, legC * 0.98 + 0.01));
    const vehicle = p < 0.79 ? train[0].position : p < 0.88 ? coach.position : car.position;
    const leg = p < 0.79 ? 0 : p < 0.88 ? 1 : 2;

    // 5. golden hour: the boarding pass rises; Tour Miles drift up from the cities
    const passK = ss(0.9, 0.99, p);
    pass.visible = passK > 0.01;
    milesMat.opacity = ss(0.88, 0.96, p);
    if (milesMat.opacity > 0.01) {
      milesSeed.forEach((m, i) => { const yy = ((t * 0.18 * m.s + m.o) % 1) * 5; milesPos[i * 3] = m.x + Math.sin(t + i) * 0.1; milesPos[i * 3 + 1] = height(m.x, m.z) + 0.2 + yy; milesPos[i * 3 + 2] = m.z; });
      milesGeo.attributes.position.needsUpdate = true;
    }

    // camera
    const seg = Math.min(3, Math.floor(p * 4)), local = ss(0.12, 0.88, p * 4 - seg);
    const A = SHOTS[seg], B = SHOTS[seg + 1];
    const aspect = W / H, dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.75)));
    const closeCap = aspect < 0.7 ? 1.75 : 1.3;
    const dA = A.d * (A.d < 15 ? Math.min(dk, closeCap) : dk), dB = B.d * (B.d < 15 ? Math.min(dk, closeCap) : dk);
    const d = lerp(dA, dB, local);
    const az = (lerp(A.az, B.az, local) + mouseX * 3 + (opts.reduced ? 0 : Math.sin(t * 0.07) * 2)) * Math.PI / 180;
    const elv = (lerp(A.el, B.el, local) - mouseY * 1.5) * Math.PI / 180;
    const look = A.t.clone().lerp(B.t, local);
    // the trip shot follows the vehicle
    const followK = ss(0.6, 0.66, p) * (1 - ss(0.88, 0.95, p));
    look.lerp(vehicle.clone().add(V(0, 0.5, 0)), followK * 0.65);
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * 0.16 * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (aspect < 0.9) { const lift = d * 0.08; want.y -= lift; look.y -= lift; }
    if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();
    if (pass.visible) {
      const toCam = camera.position.clone().sub(camLook).normalize();
      right.subVectors(camera.position, camLook).cross(up).normalize();
      pass.position.copy(camLook).add(V(0, lerp(-1.8, 0.2, passK), 0)).add(toCam.multiplyScalar(lerp(4, 9, passK))).addScaledVector(right, aspect < 0.9 ? 0 : -2.4);
      pass.lookAt(camera.position); pass.scale.setScalar((narrow ? 1.7 : 1.35) * (0.6 + 0.4 * passK));
    }

    renderFrame();
    if (opts.onFrame) {
      opts.onFrame({
        enquiry: proj(office.position.clone().add(V(0, 1.9, 0))),
        departure: proj(board.position.clone().add(V(0, 3.2, 0))),
        suppliers: proj(RING.c.clone().add(V(0, 1.2, 0))),
        trip: proj(vehicle.clone().add(V(0, 0.4, 0))),
        home: proj(pass.visible ? pass.position.clone().add(V(0, 1.0, 0)) : SHOTS[4].t),
        booked, held, sup: confirmed, leg, fly: p < 0.79 ? legA : legB,
      });
    }
  };
  frame();

  return {
    scene, camera, renderer,
    setActive(b) { active = !!b; if (active) { clock.getDelta(); } },
    dispose() {
      alive = false; ro.disconnect(); window.removeEventListener('pointermove', onMove);
      disposables.forEach((d) => d.dispose && d.dispose());
      [rtMain, rtA, rtB, rtC, rtD].forEach((r) => r && r.dispose());
      renderer.dispose(); el.innerHTML = '';
    },
  };
}
