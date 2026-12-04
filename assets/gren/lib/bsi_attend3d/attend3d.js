// BizNav Smart Attendance: procedural 3D office entrance for the /attendance-management hero.
// Loaded as a native ES module (NOT part of an Odoo asset bundle). three.js is bundled locally in ../three/.
// mountEntrance(el, opts) -> { setProgress(p), setOffsets(hero, stage), setActive(b), dispose() }
// Scroll progress p (0..1) drives: lobby -> an employee walks in -> face match at the kiosk
//   -> the punch flies to the live board -> the geofence and the whole floor -> final framing.
// Meanwhile other staff tap NFC cards at the door reader, and those punches reach the board too.
// opts.onFrame(anchors) gets screen-space {x,y,vis} for 'door','kiosk','reader','board','ring'.
export async function mountEntrance(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Shared BizNav palette, the same tokens every product page uses.
  const C = {
    ink: 0x0f1115, ink2: 0x181d23, ink3: 0x23262e, plum: 0x54768e, plum6: 0x3e5a6e,
    plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d, page: 0xf6f8f7,
  };
  const HEX = (n) => '#' + n.toString(16).padStart(6, '0');

  let W = el.clientWidth || 800, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ink);
  scene.fog = new THREE.Fog(0x15121a, 20, 48);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);

  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.userData = { c, g };
    return t;
  };
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...o }));
  const basic = (o) => keep(new THREE.MeshBasicMaterial({ toneMapped: false, ...o }));
  const geo = (g) => keep(g);
  const mesh = (g, m, shadow = true) => {
    const x = new THREE.Mesh(g, m); if (shadow) { x.castShadow = true; x.receiveShadow = true; } return x;
  };

  // ---------------------------------------------------------------- lighting
  scene.add(new THREE.HemisphereLight(C.plum2, C.ink, .55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(8, 15, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(narrow ? 1024 : 2048, narrow ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const doorLight = new THREE.PointLight(C.plum2, 26, 18, 1.6); doorLight.position.set(0, 3.2, -10.6); scene.add(doorLight);
  const kioskLight = new THREE.PointLight(C.plum4, 9, 9, 1.8); kioskLight.position.set(2.1, 1.7, -4.4); scene.add(kioskLight);
  const wash = new THREE.PointLight(C.plum2, 14, 14, 1.6); wash.position.set(0, 3.4, -7.4); scene.add(wash);
  [-4.5, 4.5].forEach((x) => { const l = new THREE.PointLight(C.soft, 5, 15, 1.8); l.position.set(x, 6.6, -4); scene.add(l); });

  // ------------------------------------------------------------------- floor
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#171A1D'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(127,154,174,.22)'; g.lineWidth = 2;
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const p = (i / n) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(6, 5);
  const floor = mesh(geo(new THREE.PlaneGeometry(48, 40)), std(0xffffff, { map: floorTex, roughness: .34, metalness: .22 }), false);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // -------------------------------------------- back wall with the entrance
  const wallTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = HEX(C.ink3); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.035)';
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h);
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  // A faint plum emissive so the wall reads as a surface; at plain ink it
  // vanished into the background and the doorway floated in a void.
  const wallMat = std(0xffffff, { map: wallTex, roughness: .82, emissive: C.plum6, emissiveIntensity: .26 });
  const WALL_Z = -9, DOOR_W = 4.8, DOOR_H = 4.4, WALL_H = 7.6, WALL_W = 34;
  const side = (WALL_W - DOOR_W) / 2;
  const wallL = mesh(geo(new THREE.BoxGeometry(side, WALL_H, .4)), wallMat);
  wallL.position.set(-(DOOR_W / 2 + side / 2), WALL_H / 2, WALL_Z);
  const wallR = wallL.clone(); wallR.position.x *= -1;
  const lintel = mesh(geo(new THREE.BoxGeometry(DOOR_W, WALL_H - DOOR_H, .4)), wallMat);
  lintel.position.set(0, DOOR_H + (WALL_H - DOOR_H) / 2, WALL_Z);
  scene.add(wallL, wallR, lintel);

  // Daylight beyond the doors: the brightest thing in the shot, so the eye
  // goes to the entrance first.
  const outside = mesh(geo(new THREE.PlaneGeometry(14, 9)), basic({
    map: canvasTex(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .62, 10, w / 2, h * .62, w * .7);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, HEX(C.plum2)); gr.addColorStop(1, HEX(C.plum6));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
  }), false);
  outside.position.set(0, 4.2, -12.6); scene.add(outside);

  // door frame and the sliding glass leaves
  const frameMat = std(C.plum4, { emissive: C.plum4, emissiveIntensity: .35, roughness: .4, metalness: .4 });
  const jambG = geo(new THREE.BoxGeometry(.16, DOOR_H, .5));
  [-1, 1].forEach((s) => { const j = mesh(jambG, frameMat); j.position.set(s * DOOR_W / 2, DOOR_H / 2, WALL_Z); scene.add(j); });
  const head = mesh(geo(new THREE.BoxGeometry(DOOR_W + .32, .16, .5)), frameMat); head.position.set(0, DOOR_H, WALL_Z); scene.add(head);
  const glassMat = keep(new THREE.MeshPhysicalMaterial({
    color: C.plum2, transparent: true, opacity: .16, roughness: .05, metalness: .1, depthWrite: false,
  }));
  const leafG = geo(new THREE.BoxGeometry(DOOR_W / 2 - .1, DOOR_H - .1, .05));
  const leaves = [-1, 1].map((s) => {
    const l = mesh(leafG, glassMat, false); l.position.set(s * (DOOR_W / 4), DOOR_H / 2, WALL_Z + .05); scene.add(l);
    return { mesh: l, s };
  });

  // ceiling light strips
  const stripMat = basic({ color: C.soft });
  [-4.5, 0, 4.5].forEach((x) => {
    const s = mesh(geo(new THREE.BoxGeometry(.18, .06, 9)), stripMat, false); s.position.set(x, 7.2, -4.5); scene.add(s);
  });

  // ------------------------------------------------------------ face kiosk
  const KIOSK = V(2.6, 0, -5.2);
  const KIOSK_YAW = -Math.PI / 4;          // screen faces the walking path and the camera
  const kiosk = new THREE.Group(); kiosk.position.copy(KIOSK); kiosk.rotation.y = KIOSK_YAW; scene.add(kiosk);
  const metal = std(C.ink3, { roughness: .35, metalness: .7 });
  const kBase = mesh(geo(new THREE.BoxGeometry(.72, .08, .52)), metal); kBase.position.y = .04;
  const kPole = mesh(geo(new THREE.CylinderGeometry(.055, .07, 1.18, 16)), metal); kPole.position.y = .63;
  const tablet = new THREE.Group(); tablet.position.y = 1.36; tablet.rotation.x = -.26;
  const tBody = mesh(geo(new THREE.BoxGeometry(.96, .68, .06)), std(C.ink, { roughness: .3, metalness: .6 }));
  tablet.add(tBody);
  kiosk.add(kBase, kPole, tablet);

  // The screen is a live canvas. It shows the app's states, never a drawn face:
  // a dashed guide and an outline silhouette, then the match and the punch.
  const scr = canvasTex(512, 360, () => {});
  const screen = new THREE.Mesh(geo(new THREE.PlaneGeometry(.88, .6)), basic({ map: scr }));
  screen.position.z = .032; tablet.add(screen);
  let scrKey = '';
  function drawScreen(state, k) {
    const key = state + ':' + Math.round(k * 24);
    if (key === scrKey) return; scrKey = key;
    const { g } = scr.userData, w = 512, h = 360;
    g.fillStyle = HEX(C.page); g.fillRect(0, 0, w, h);
    g.fillStyle = HEX(C.plum); g.font = '800 17px Work Sans, sans-serif'; g.fillText('SMART ATTENDANCE', 26, 40);
    g.fillStyle = HEX(C.ink); g.font = '700 26px Work Sans, sans-serif';
    g.fillText(state === 'done' ? 'Checked in' : 'Face check-in', 26, 74);
    // viewfinder
    const vx = 26, vy = 92, vw = 230, vh = 236;
    g.fillStyle = HEX(C.ink2); roundRect(g, vx, vy, vw, vh, 16); g.fill();
    // outline silhouette only (no features)
    g.strokeStyle = 'rgba(201,213,222,.55)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(vx + vw / 2, vy + 98, 40, 50, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(vx + vw / 2, vy + vh + 6, 82, 64, 0, Math.PI, 0); g.stroke();
    // dashed guide
    g.setLineDash([9, 8]); g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(vx + vw / 2, vy + 104, 66, 82, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    if (state === 'scan') {
      const y = vy + 14 + (vh - 28) * k;
      const gr = g.createLinearGradient(0, y - 18, 0, y + 18);
      gr.addColorStop(0, 'rgba(201,213,222,0)'); gr.addColorStop(.5, 'rgba(201,213,222,.85)'); gr.addColorStop(1, 'rgba(201,213,222,0)');
      g.fillStyle = gr; g.fillRect(vx, y - 18, vw, 36);
    }
    // right column: confidence ring + status
    const cx = 380, cy = 178, r = 58;
    const conf = state === 'ready' ? 0 : state === 'scan' ? k * .9 : .94;
    g.lineWidth = 11; g.strokeStyle = HEX(C.soft);
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = state === 'match' || state === 'done' ? HEX(C.ok) : HEX(C.plum);
    g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * conf); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = HEX(C.ink); g.font = '700 34px Work Sans, sans-serif'; g.textAlign = 'center';
    g.fillText(conf.toFixed(2), cx, cy + 12);
    g.fillStyle = HEX(C.plum6); g.font = '700 14px Work Sans, sans-serif'; g.fillText('CONFIDENCE', cx, cy + r + 30);
    const label = state === 'ready' ? 'Ready' : state === 'scan' ? 'Matching' : 'Nurul A.';
    g.fillStyle = state === 'done' ? HEX(C.ok) : HEX(C.ink); g.font = '700 20px Work Sans, sans-serif';
    g.fillText(label, cx, 330); g.textAlign = 'left';
    scr.needsUpdate = true;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // geofence: a ring on the floor around the kiosk, plus an expanding pulse
  const ringMat = basic({ color: C.plum2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(geo(new THREE.RingGeometry(3.05, 3.2, 128)), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(KIOSK.x, .012, KIOSK.z); scene.add(ring);
  const pulseMat = basic({ color: C.plum2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const pulse = new THREE.Mesh(geo(new THREE.RingGeometry(.96, 1, 96)), pulseMat);
  pulse.rotation.x = -Math.PI / 2; pulse.position.set(KIOSK.x, .014, KIOSK.z); scene.add(pulse);

  // ------------------------------------------------------ NFC door reader
  const READER = V(-1.75, 0, -8.15);
  const reader = new THREE.Group(); reader.position.copy(READER); reader.rotation.y = .5; scene.add(reader);
  const rPost = mesh(geo(new THREE.BoxGeometry(.2, 1.2, .14)), metal); rPost.position.y = .6;
  const rHead = mesh(geo(new THREE.BoxGeometry(.32, .4, .08)), std(C.ink, { roughness: .3, metalness: .5 }));
  rHead.position.set(0, 1.32, .02);
  const rLed = mesh(geo(new THREE.PlaneGeometry(.2, .2)), basic({ color: C.plum4 }), false);
  rLed.position.set(0, 1.34, .065);
  reader.add(rPost, rHead, rLed);

  // ------------------------------------------------------------ live board
  // Mounted on the wall beside the entrance, in the door's plane: a lobby
  // display, and it stays inside the frame instead of hanging off its edge.
  const BOARD = V(5.4, 3.5, -8.74);
  const board = new THREE.Group(); board.position.copy(BOARD); scene.add(board);
  const bFrame = mesh(geo(new THREE.BoxGeometry(3.04, 2.14, .1)), std(C.ink, { roughness: .3, metalness: .5 }));
  board.add(bFrame);
  const bTex = canvasTex(660, 460, () => {});
  const bScreen = new THREE.Mesh(geo(new THREE.PlaneGeometry(2.9, 2.02)), basic({ map: bTex }));
  bScreen.position.z = .055; board.add(bScreen);
  const ROWS = [
    ['Nurul A.', 'FACE', '09:01'], ['Tan W.', 'CARD', '09:02'], ['Mei Ling', 'FACE', '09:02'],
    ['Suresh P.', 'CARD', '09:03'], ['Siti R.', 'FACE', '09:04'], ['Ryan F.', 'CARD', '09:04'],
  ];
  let boardN = -1;
  function drawBoard(n) {
    if (n === boardN) return; boardN = n;
    const { g } = bTex.userData, w = 660, h = 460;
    g.fillStyle = HEX(C.page); g.fillRect(0, 0, w, h);
    g.fillStyle = HEX(C.ok); g.beginPath(); g.arc(34, 40, 7, 0, Math.PI * 2); g.fill();
    g.font = '800 19px Work Sans, sans-serif'; g.fillText('LIVE', 50, 47);
    g.fillStyle = '#63738b'; g.fillText('ATTENDANCE TODAY', 102, 47);
    for (let i = 0; i < n; i++) {
      const y = 76 + i * 58;
      g.fillStyle = HEX(C.soft); roundRect(g, 24, y, w - 48, 48, 10); g.fill();
      const gr = g.createLinearGradient(40, y + 8, 72, y + 40); gr.addColorStop(0, HEX(C.plum4)); gr.addColorStop(1, HEX(C.plum));
      g.fillStyle = gr; g.beginPath(); g.arc(58, y + 24, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = HEX(C.ink); g.font = '700 21px Work Sans, sans-serif'; g.fillText(ROWS[i][0], 90, y + 31);
      const card = ROWS[i][1] === 'CARD';
      g.fillStyle = card ? '#ffffff' : HEX(C.soft);
      roundRect(g, 430, y + 12, 74, 25, 6); g.fill();
      if (card) { g.strokeStyle = HEX(C.rose); g.lineWidth = 2; g.stroke(); }
      g.fillStyle = HEX(C.plum6); g.font = '800 14px Work Sans, sans-serif'; g.fillText(ROWS[i][1], card ? 446 : 445, y + 30);
      g.fillStyle = '#63738b'; g.font = '700 18px Work Sans, sans-serif'; g.fillText(ROWS[i][2], 540, y + 31);
    }
    g.fillStyle = HEX(C.plum); g.font = '800 30px Work Sans, sans-serif';
    g.fillText(String(n), 28, h - 26);
    g.fillStyle = '#63738b'; g.font = '700 18px Work Sans, sans-serif'; g.fillText('checked in', 28 + (n > 9 ? 40 : 22), h - 30);
    bTex.needsUpdate = true;
  }

  // ------------------------------------------------- faceless mannequins
  // Deliberately featureless: a premium, architectural figure instead of a
  // drawn face, which is what made the previous hero read as a cartoon.
  const capsule = (r, l) => geo(new THREE.CapsuleGeometry(r, l, 6, 14));
  const torsoG = capsule(.2, .52), headG = geo(new THREE.SphereGeometry(.16, 24, 18));
  const legG = capsule(.075, .6), armG = capsule(.06, .48);
  function makePerson(body, limb) {
    const root = new THREE.Group();
    const torso = mesh(torsoG, std(body, { roughness: .5 })); torso.position.y = 1.06;
    const headM = mesh(headG, std(C.soft, { roughness: .45 })); headM.position.y = 1.63;
    const pivot = (x, y, g, m) => {
      const p = new THREE.Group(); p.position.set(x, y, 0);
      const limbM = mesh(g, m); limbM.position.y = -(g.parameters.length / 2 + g.parameters.radius); p.add(limbM);
      root.add(p); return p;
    };
    const limbMat = std(limb, { roughness: .55 });
    const legL = pivot(-.1, .8, legG, limbMat), legR = pivot(.1, .8, legG, limbMat);
    const armL = pivot(-.27, 1.36, armG, limbMat), armR = pivot(.27, 1.36, armG, limbMat);
    root.add(torso, headM);
    return { root, legL, legR, armL, armR };
  }
  const gait = (P, t, amt) => {
    const s = Math.sin(t) * .55 * amt;
    P.legL.rotation.x = s; P.legR.rotation.x = -s; P.armL.rotation.x = -s * .8; P.armR.rotation.x = s * .8;
    P.root.position.y = Math.abs(Math.sin(t)) * .045 * amt;
  };

  // the scroll-driven employee: walks in, faces the kiosk, then heads in
  const hero = makePerson(C.plum, C.plum6); scene.add(hero.root);
  // where the employee stands: in front of the screen, along its facing normal
  const STAND = V(KIOSK.x - .7, 0, KIOSK.z + .7);
  const inPath = new THREE.CatmullRomCurve3([V(0, 0, -12.6), V(0, 0, -9.3), V(.6, 0, -6.9), STAND.clone()]);
  const outPath = new THREE.CatmullRomCurve3([STAND.clone(), V(3.9, 0, -3.6), V(6.6, 0, -2.2), V(9.6, 0, -1.4)]);
  const FACE_KIOSK = Math.atan2(KIOSK.x - STAND.x, KIOSK.z - STAND.z);

  // ambient staff, tapping cards at the door reader on their own clock
  const AMB_N = 3, AMB_PERIOD = 15;
  const ambPath = new THREE.CatmullRomCurve3([V(-.3, 0, -12.8), V(-.4, 0, -9.3), V(-1.2, 0, -7.7), V(-2.6, 0, -5.4), V(-5.6, 0, -2.6), V(-9.5, 0, -1.2)]);
  const amb = [];
  for (let i = 0; i < AMB_N; i++) {
    const P = makePerson([C.plum6, C.plum4, C.ink3][i], [C.ink3, C.plum6, C.plum][i]);
    P.root.visible = false; scene.add(P.root); amb.push({ P, off: i * (AMB_PERIOD / AMB_N), fired: false });
  }

  // punch tokens: glowing, with a short fading trail
  const tokG = geo(new THREE.IcosahedronGeometry(.085, 1));
  const makeToken = (color) => {
    const m = new THREE.Mesh(tokG, basic({ color, transparent: true, opacity: 0 }));
    const trail = [];
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(tokG, basic({ color, transparent: true, opacity: 0, depthWrite: false }));
      t.scale.setScalar(.75 - i * .1); scene.add(t); trail.push(t);
    }
    scene.add(m); return { m, trail, hist: [] };
  };
  const heroTok = makeToken(C.plum2);
  const ambToks = Array.from({ length: AMB_N }, () => makeToken(C.rose));
  const SCREEN_W = V(0, 0, 0);
  const bez = (a, c, b, t, out) => {
    const u = 1 - t;
    return out.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z);
  };
  const boardTarget = BOARD.clone().add(V(-.5, -.1, .12));
  function flyToken(tok, from, t) {
    const vis = t > 0 && t < 1;
    const ctrl = V((from.x + boardTarget.x) / 2, Math.max(from.y, boardTarget.y) + 2.2, (from.z + boardTarget.z) / 2);
    if (vis) bez(from, ctrl, boardTarget, t, tok.m.position);
    tok.m.material.opacity = vis ? 1 : 0;
    tok.hist.unshift(tok.m.position.clone()); if (tok.hist.length > 12) tok.hist.pop();
    tok.trail.forEach((tr, i) => {
      const p = tok.hist[(i + 1) * 2];
      if (p && vis) { tr.position.copy(p); tr.material.opacity = (1 - i / tok.trail.length) * .6; } else { tr.material.opacity = 0; }
    });
  }

  // atmosphere: slow dust in the light from the doors
  const DUST = narrow ? 160 : 360;
  const dpos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dpos[i * 3] = (Math.random() - .5) * 22; dpos[i * 3 + 1] = Math.random() * 7; dpos[i * 3 + 2] = -Math.random() * 14 + 2;
  }
  const dGeo = geo(new THREE.BufferGeometry()); dGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dGeo, keep(new THREE.PointsMaterial({
    color: C.plum2, size: .045, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  scene.add(dust);

  // ------------------------------------------------------------- camera rig
  // Keyframes: target t, distance d, azimuth a, elevation e. Same construction
  // as the school hostel so both heroes move the same way.
  const K = [
    { t: V(1.4, 1.6, -6.4), d: 17.5, a: .44, e: .3 },   // the lobby
    { t: V(.3, 1.7, -8.8), d: 10.5, a: .2, e: .15 },    // someone at the doors
    { t: V(2.1, 1.35, -5), d: 4.8, a: .82, e: .13 },    // over the shoulder at the kiosk
    // K3-K5 were solved by projecting the display, kiosk, ring and doorway
    // through this camera and keeping every corner inside the usable area
    // (below the header, above the crumbs). Eyeballed values clipped all three.
    { t: V(4.4, 2.2, -6.8), d: 13, a: .5, e: .26 },     // the punch flies up to the wall display
    { t: V(1.8, .8, -6.2), d: 20, a: .3, e: .5 },       // the geofence and the floor
    { t: V(3, 2, -6.6), d: 13, a: .3, e: .16 },         // final framing
  ];
  const cur = { t: V(0, 0, 0), d: 0, a: 0, e: 0 };
  const lerpK = (k, s) => { cur.t.lerp(k.t, s); cur.d += (k.d - cur.d) * s; cur.a += (k.a - cur.a) * s; cur.e += (k.e - cur.e) * s; };
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), wantPos = V(0, 0, 0), wantLook = V(0, 0, 0);

  let tp = 0, p = 0, alive = true, active = true;
  let hOff = opts.heroOffset || 0, sOff = opts.stageOffset || 0;
  const ambient = opts.ambient !== false;
  let tmx = 0, tmy = 0, mx = 0, my = 0;
  const onMove = (e) => { tmx = (e.clientX / window.innerWidth) * 2 - 1; tmy = (e.clientY / window.innerHeight) * 2 - 1; };
  window.addEventListener('pointermove', onMove, { passive: true });

  const ro = new ResizeObserver(() => {
    W = el.clientWidth; H = el.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
  });
  ro.observe(el);

  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const v3 = V(0, 0, 0);
  const proj = (x, y, z) => { v3.set(x, y, z).project(camera); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, vis: v3.z > -1 && v3.z < 1 }; };
  const clock = new THREE.Clock();
  let first = true;
  const tmpTan = V(0, 0, 0);

  drawScreen('ready', 0); drawBoard(2);

  (function loop() {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (!active) { clock.getDelta(); return; }
    clock.getDelta();
    const T = clock.elapsedTime;
    p += (tp - p) * (first ? 1 : .09);
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;
    const s1 = ss(.1, .28, p), s2 = ss(.3, .48, p), s3 = ss(.5, .66, p), s4 = ss(.7, .86, p), s5 = ss(.88, .97, p);

    // --- the employee
    const walkIn = ss(.03, .3, p), walkOut = ss(.72, .94, p);
    if (walkOut > 0) {
      outPath.getPoint(walkOut, hero.root.position); outPath.getTangent(walkOut, tmpTan);
      hero.root.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
      gait(hero, T * 7.5, walkOut < 1 ? 1 : 0);
    } else {
      inPath.getPoint(walkIn, hero.root.position); inPath.getTangent(Math.min(walkIn, .999), tmpTan);
      const walking = walkIn > 0 && walkIn < 1;
      const pathYaw = Math.atan2(tmpTan.x, tmpTan.z);
      // turn to face the kiosk once arrived
      const turn = ss(.29, .35, p);
      hero.root.rotation.y = pathYaw + (FACE_KIOSK - pathYaw) * turn;
      gait(hero, T * 7.5, walking ? 1 : 0);
    }
    hero.root.visible = walkOut < .999;

    // doors part as someone approaches
    const near = Math.max(0, 1 - Math.abs(hero.root.position.z - WALL_Z) / 2.6);
    let ambNear = 0;

    // --- kiosk screen states
    const state = p < .3 ? 'ready' : p < .48 ? 'scan' : p < .62 ? 'match' : 'done';
    drawScreen(state, s2);
    kioskLight.intensity = 9 + (state === 'match' || state === 'done' ? 6 : 0) + Math.sin(T * 3) * .8;

    // --- the hero punch flies to the board
    screen.getWorldPosition(SCREEN_W);
    flyToken(heroTok, SCREEN_W, ss(.52, .68, p));

    // --- geofence
    ringMat.opacity = ss(.62, .78, p) * (1 - s5 * .4) * .9;
    const pt = (T * .55) % 1; const pr = .5 + pt * 3.1;
    pulse.scale.setScalar(pr); pulseMat.opacity = ss(.62, .78, p) * (1 - pt) * .7;

    // --- ambient staff and their card taps
    let ambPunches = 0;
    amb.forEach((a, i) => {
      if (!ambient) { a.P.root.visible = false; return; }
      const ph = ((T + a.off) % AMB_PERIOD) / AMB_PERIOD;
      // walk, pause at the reader, walk on
      const tapAt = .28, pauseLen = .08;
      let u;
      if (ph < tapAt) u = (ph / tapAt) * .26;
      else if (ph < tapAt + pauseLen) u = .26;
      else u = .26 + ((ph - tapAt - pauseLen) / (1 - tapAt - pauseLen)) * .74;
      ambPath.getPoint(u, a.P.root.position); ambPath.getTangent(Math.min(u, .999), tmpTan);
      a.P.root.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
      const paused = ph >= tapAt && ph < tapAt + pauseLen;
      gait(a.P, T * 7 + i, paused ? 0 : 1);
      a.P.root.visible = ph < .97;
      ambNear = Math.max(ambNear, Math.max(0, 1 - Math.abs(a.P.root.position.z - WALL_Z) / 2.2));
      // the card raises during the pause; the token leaves the reader after it
      a.P.armR.rotation.x = paused ? -1.2 : a.P.armR.rotation.x;
      const tt = (ph - tapAt - pauseLen * .5) / .16;
      const from = V(READER.x, 1.36, READER.z);
      flyToken(ambToks[i], from, tt);
      if (ph > tapAt + pauseLen * .5 + .16) ambPunches++;
      rLed.material.color.setHex(paused ? C.ok : C.plum4);
    });
    const part = Math.min(1, Math.max(near, ambNear));
    leaves.forEach(({ mesh: l, s }) => { l.position.x = s * (DOOR_W / 4 + part * 1.05); });

    // --- board fills: two already in, then the hero, then the floor catches up
    const n = Math.min(6, 2 + (p > .68 ? 1 : 0) + Math.floor(ss(.72, .97, p) * 3));
    drawBoard(n);

    // --- dust drift
    if (ambient) {
      const a = dGeo.attributes.position.array;
      for (let i = 0; i < DUST; i++) { a[i * 3 + 1] += .0025; if (a[i * 3 + 1] > 7) a[i * 3 + 1] = 0; }
      dGeo.attributes.position.needsUpdate = true;
    }

    // --- camera
    cur.t.copy(K[0].t); cur.d = K[0].d; cur.a = K[0].a; cur.e = K[0].e;
    lerpK(K[1], s1); lerpK(K[2], s2); lerpK(K[3], s3); lerpK(K[4], s4); lerpK(K[5], s5);
    const amb0 = ambient ? Math.sin(T * .12) * .06 * (1 - s1) : 0;
    const par = 1 - s2 * .7;
    const a = cur.a + amb0 + mx * .1 * par, e = Math.max(.07, cur.e - my * .045 * par);
    // The keyframes are framed for a ~1.9:1 landscape. On a portrait phone a
    // 30 degree vertical lens sees a sliver horizontally, so pull back as the
    // aspect narrows or the figures fill the screen and the kiosk is lost.
    const dk = Math.min(2.2, Math.max(1, Math.pow(1.6 / (W / H), .6)));
    const dist = cur.d * dk;
    // On portrait the caption cards sit across the lower middle, so pitch the
    // camera down slightly: lowering only the look-at point lifts the scene on
    // screen. Zero on landscape, where dk is 1.
    const lift = (dk - 1) * dist * .1;
    wantLook.set(cur.t.x, cur.t.y - lift, cur.t.z);
    wantPos.set(cur.t.x + dist * Math.sin(a) * Math.cos(e), cur.t.y + dist * Math.sin(e), cur.t.z + dist * Math.cos(a) * Math.cos(e));
    if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
    camPos.lerp(wantPos, .085); camLook.lerp(wantLook, .085);
    camera.position.copy(camPos); camera.lookAt(camLook);
    // The offset only exists to clear the intro copy, which has faded by the
    // punch beat; holding it there pushed the wall display off the right edge.
    camera.filmOffset = (hOff + (sOff - hOff) * s1) * (1 - s3 * .85);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    if (opts.onFrame) {
      opts.onFrame({
        door: proj(0, DOOR_H + .5, WALL_Z),
        kiosk: proj(SCREEN_W.x, SCREEN_W.y + .5, SCREEN_W.z),
        reader: proj(READER.x, 1.8, READER.z),
        board: proj(BOARD.x - 1.0, BOARD.y + 1.2, BOARD.z + .1),
        ring: proj(KIOSK.x + 2.2, .05, KIOSK.z + 2.2),
      });
    }
  })();
  opts.onReady && opts.onReady();

  return {
    scene,
    setProgress(v) { tp = Math.min(1, Math.max(0, v)); },
    setOffsets(h, s) { hOff = h; sOff = s; },
    setActive(b) { active = !!b; },
    dispose() {
      alive = false; ro.disconnect(); window.removeEventListener('pointermove', onMove);
      disposables.forEach((d) => d.dispose && d.dispose());
      renderer.dispose(); el.innerHTML = '';
    },
  };
}
