// Law firm hero: one matter, from a website inquiry to Closed, as a cutaway diorama on a floating base.
//
// mountLaw(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// MAT/2026/0001, Faizal vs. Tan - Boundary Wall Dispute, on the suite's own workflow test:
//   p 0    the /law-firm contact form becomes a CRM lead; Ilana Intake opens the matter at Inquiry
//   p .25  the conflict check runs four exact-match searches over the matter records: Cleared
//   p .5   handoff: Leo Lawyer is the Responsible Lawyer, Priya Paralegal on the team, stage Active
//   p .75  Sessions Court: First Hearing marked Held logs 1.00 h; a deadline 3 days out gets its To-Do
//   p 1    3.00 h x 400.00 into a draft invoice, the retainer ledger, the client portal, then Closed
// The office on the left is a cutaway (no roof); the courthouse on the right is open at the front.
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountLaw(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  let W = el.clientWidth || 900, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const PR = Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = !narrow; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);
  const isGL2 = renderer.capabilities.isWebGL2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 420);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o }));
  const glow = (color, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false, ...o }));
  const mesh = (geo, mat, parent = scene, shadow = true) => { const m = new THREE.Mesh(keep(geo), mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 16, shadow = true) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const P = { ink: 0x141e2d, ink3: 0x22303f, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d };
  const FONT = '"Work Sans", Work Sans, system-ui, sans-serif';
  const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill(); }).t;
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // ---- sky: a bright, soft day that warms a little towards the end --------------------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 top = mix(vec3(.80,.85,.91), vec3(.82,.83,.89), uT);
        vec3 hor = mix(vec3(.97,.98,.99), vec3(.98,.96,.96), uT);
        vec3 c = mix(hor, top, smoothstep(-.02, .7, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(-.5,.35,-.8)))), 10.);
        c += vec3(1.,.9,.95) * sun * .35;
        c = mix(c, vec3(.89,.93,.96), smoothstep(-.02,-.4,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(190, 40, 20)), skyMat));
  scene.fog = new THREE.FogExp2(0xe4edf5, 0.0055);
  {
    // soft studio reflections for glass, brass and marble
    const env = new THREE.Scene(); env.background = new THREE.Color(0xcdd8e6);
    const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(30, 8, 0xffffff, 2.4, 0, 14, 0); panel(14, 6, 0xe9eef2, 1.8, -14, 5, -8); panel(10, 5, 0xc9d5de, 1.6, 14, 4, 8); panel(40, 4, 0x7f9aae, 0.8, 0, -3, 20);
    const pm = new THREE.PMREMGenerator(renderer); const rt = keep(pm.fromScene(env, 0.04)); scene.environment = rt.texture; pm.dispose();
    env.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---- light ---------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x54616b, 0.95); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6fb, 2.3);
  sun.position.set(-14, 26, 16);
  sun.castShadow = !narrow; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 90 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0xc9d5de, 0.55); rim.position.set(18, 8, -20); scene.add(rim);
  const courtLight = new THREE.PointLight(0xf6f8fa, 10, 16, 1.6); courtLight.position.set(11, 4.2, -3.5); scene.add(courtLight);

  // ---- the base: a slab of ground floating over the page -----------------------------
  const SW = 40, SD = 26, DEPTH = 2.4;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#CCD4D9', 0.14], ['#B5C3CE', 0.2], ['#94A3AD', 0.26], ['#82919B', 0.18], ['#A2AFB8', 0.22]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.06)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping; strata.repeat.set(3, 1);
  box(SW, DEPTH, SD, std(0xffffff, { map: strata, roughness: 0.95 }), 0, -DEPTH / 2, 0);
  {
    const pts = [V(-SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, -SD / 2)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 200, 0.05, 6, false), glow(P.plum4, 1.6), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(60, 42), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(0.55), transparent: true, depthWrite: false, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -DEPTH - 0.8;

  // ---- surfaces: lawn, stone plaza, the road -------------------------------------------
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  const lawnTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#909BA3'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = ['rgba(255,255,255,.18)', 'rgba(88, 101, 110,.18)', 'rgba(180, 192, 200,.3)'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }).t;
  lawnTex.wrapS = lawnTex.wrapT = THREE.RepeatWrapping; lawnTex.repeat.set(8, 6);
  plane(SW, SD, std(0xffffff, { map: lawnTex, roughness: 0.95 }), 0, 0, 0.001);
  const stoneTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#EBEEF1'; g.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(84, 118, 142,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.strokeStyle = 'rgba(84, 118, 142,.16)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }).t;
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(10, 4);
  const stone = std(0xffffff, { map: stoneTex, roughness: 0.6, envMapIntensity: 0.6 });
  plane(26, 6.2, stone, 2, 7.3, 0.01);
  const asphalt = std(0x5a656d, { roughness: 0.9 });
  plane(SW, 2.6, asphalt, 0, 11.6, 0.012);
  const lineMat = glow(P.soft, 1.0);
  for (let i = 0; i < 11; i++) { box(1.1, 0.01, 0.07, lineMat, -18.2 + i * 3.6, 0.025, 11.6, scene, false); }

  // ---- landscaping -----------------------------------------------------------------------
  const leafMat = std(0x8c98a0, { roughness: 0.9, flatShading: true }), leafMat2 = std(0x8a768a, { roughness: 0.9, flatShading: true }), trunkMat = std(0x4a555d, { roughness: 1 });
  const tree = (x, z, s = 1, i = 0) => { cyl(0.09 * s, 0.13 * s, 1.2 * s, trunkMat, x, 0.6 * s, z, scene, 8); const c = mesh(new THREE.IcosahedronGeometry(0.9 * s, 0), i % 2 ? leafMat : leafMat2); c.position.set(x, 1.7 * s, z); c.rotation.y = x; };
  [[-19, -11.5], [-19, 9], [19, -11.5], [19, 8.8], [-1.2, -10.5], [2.4, -10.8], [-2.2, 9.6], [6.5, 9.6], [12, 9.6], [-8, 9.6], [-14, 9.6], [17.5, 9.6]].forEach(([x, z], i) => tree(x, z, 0.85 + (i % 3) * 0.12, i));
  const hedge = std(0x8a768a, { roughness: 0.9, flatShading: true });
  for (let i = 0; i < 10; i++) { const b = mesh(new THREE.IcosahedronGeometry(0.34, 0), hedge); b.position.set(-1.2 + (i % 2) * 3.4, 0.26, -8.8 + Math.floor(i / 2) * 1.5); }

  // ---- people ------------------------------------------------------------------------------
  const skin = std(0xd8b9a8, { roughness: 0.8 }), dark = std(0x22303f, { roughness: 0.9 });
  const person = (color, x, z, ry = 0, robe = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const cloth = std(color, { roughness: 0.75 });
    if (robe) { const r = mesh(new THREE.CylinderGeometry(0.2, 0.36, 1.25, 14), cloth, g); r.position.y = 0.62; }
    else { [-0.09, 0.09].forEach((o) => box(0.11, 0.62, 0.13, dark, 0, 0.31, o, g)); }
    const body = mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), cloth, g); body.position.y = 0.95;
    const head = mesh(new THREE.SphereGeometry(0.15, 14, 10), skin, g); head.position.y = 1.5;
    const arm = (o) => { const a = new THREE.Group(); a.position.set(0, 1.2, o); g.add(a); const m = mesh(new THREE.CapsuleGeometry(0.06, 0.42, 3, 8), cloth, a); m.position.y = -0.24; return a; };
    return { g, armL: arm(0.27), armR: arm(-0.27) };
  };

  // ---- furniture helpers ---------------------------------------------------------------
  const wood = std(0x54616b, { roughness: 0.55 }), woodLight = std(0x8a768a, { roughness: 0.6 });
  const white = std(0xf2f4f6, { roughness: 0.75 }), marble = std(0xeef1f3, { roughness: 0.35, envMapIntensity: 0.8 });
  const brass = std(0xccd4d9, { metalness: 0.85, roughness: 0.28 });
  const plumM = std(P.plum, { roughness: 0.5 }), plum6M = std(P.plum6, { roughness: 0.55 });
  const glassPane = keep(new THREE.MeshStandardMaterial({ color: 0xdce2e6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.25, depthWrite: false }));
  const screenM = glow(P.plum2, 1.05);
  const desk = (x, z, ry = 0, w = 2.0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(w, 0.08, 0.95, wood, 0, 0.78, 0, g); box(0.08, 0.74, 0.85, wood, -w / 2 + 0.1, 0.37, 0, g); box(0.08, 0.74, 0.85, wood, w / 2 - 0.1, 0.37, 0, g);
    box(0.62, 0.4, 0.04, dark, 0.2, 1.08, 0.3, g); box(0.56, 0.34, 0.01, screenM, 0.2, 1.08, 0.275, g, false); box(0.06, 0.18, 0.06, dark, 0.2, 0.88, 0.32, g);
    box(0.36, 0.03, 0.26, white, -0.45, 0.83, 0.1, g);
    return g;
  };
  const chair = (x, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); box(0.52, 0.08, 0.5, plum6M, 0, 0.5, 0, g); box(0.52, 0.6, 0.08, plum6M, 0, 0.82, -0.24, g); cyl(0.04, 0.04, 0.46, dark, 0, 0.25, 0, g, 8); return g; };
  const signPlane = (w, h, draw, x, y, z, ry = 0, k = 140) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k), draw);
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, toneMapped: false, depthWrite: false, fog: false })), scene, false);
    m.position.set(x, y, z); m.rotation.y = ry; return { m, t };
  };
  const labelDraw = (title, sub) => (g, w, h) => {
    rr(g, 4, 4, w - 8, h - 8, Math.min(18, h / 3)); g.fillStyle = 'rgba(20, 30, 45,.86)'; g.fill(); g.strokeStyle = '#7F9AAE'; g.lineWidth = 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6fb'; g.font = `800 ${Math.round(h * (sub ? 0.32 : 0.48))}px ${FONT}`; g.fillText(title, w / 2, sub ? h * 0.4 : h / 2 + 2);
    if (sub) { g.fillStyle = '#C9D5DE'; g.font = `600 ${Math.round(h * 0.22)}px ${FONT}`; g.fillText(sub, w / 2, h * 0.74); }
  };

  // =====================================================================
  // THE OFFICE (left): a cutaway with no roof
  // =====================================================================
  const OF = { x0: -18.2, x1: -3, z0: -9.2, z1: 5 };
  const ofW = OF.x1 - OF.x0, ofD = OF.z1 - OF.z0, ofX = (OF.x0 + OF.x1) / 2, ofZ = (OF.z0 + OF.z1) / 2;
  const floorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#D1D8DD'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(84, 118, 142,.2)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }).t;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(ofW / 2.4, ofD / 2.4);
  box(ofW, 0.16, ofD, std(0xffffff, { map: floorTex, roughness: 0.45, envMapIntensity: 0.6 }), ofX, 0.08, ofZ);
  const WALL_H = 3.0;
  box(ofW, WALL_H, 0.22, white, ofX, WALL_H / 2 + 0.16, OF.z0);                 // back wall
  box(0.22, WALL_H, ofD, white, OF.x0, WALL_H / 2 + 0.16, ofZ);                 // left wall
  box(ofW + 0.22, 0.14, 0.3, plumM, ofX, WALL_H + 0.2, OF.z0);                  // cornice
  box(0.3, 0.14, ofD, plumM, OF.x0, WALL_H + 0.2, ofZ);
  // the front: low glass with a door gap opposite reception; the right side: glass with a door
  [[OF.x0, -13.2], [-10.8, OF.x1]].forEach(([a, b]) => { box(b - a, 1.1, 0.06, glassPane, (a + b) / 2, 0.71, OF.z1, scene, false); box(b - a, 0.06, 0.1, brass, (a + b) / 2, 1.27, OF.z1, scene, false); });
  [[OF.z0, -1.6], [1.4, OF.z1]].forEach(([a, b]) => { box(0.06, 1.1, b - a, glassPane, OF.x1, 0.71, (a + b) / 2, scene, false); box(0.1, 0.06, b - a, brass, OF.x1, 1.27, (a + b) / 2, scene, false); });
  // the firm's name on the back wall
  signPlane(5.2, 0.55, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.font = `700 ${Math.round(h * 0.56)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CHAMBERS · ADVOCATES', w / 2, h / 2 + 2); }, -13.2, 2.6, OF.z0 + 0.12, 0, 160);

  // reception: the Intake Officer's desk facing the door
  const RC = V(-12, 0, 2.4);
  box(3.0, 1.05, 0.7, plum6M, RC.x, 0.6, RC.z + 0.3); box(3.2, 0.08, 0.86, marble, RC.x, 1.16, RC.z + 0.3);
  box(0.6, 0.38, 0.04, dark, RC.x + 0.7, 1.42, RC.z - 0.05); box(0.54, 0.32, 0.01, screenM, RC.x + 0.7, 1.42, RC.z - 0.025, scene, false);
  const ilana = person(P.plum, RC.x - 0.2, RC.z - 0.6, -Math.PI / 2);
  signPlane(2.6, 0.42, labelDraw('RECEPTION · INTAKE'), RC.x, 2.25, RC.z + 0.7, 0, 150);
  chair(RC.x - 1.4, RC.z + 1.6, Math.PI); chair(RC.x + 1.4, RC.z + 1.6, Math.PI);

  // records: three shelf units of matter files along the back wall
  const REC = { x0: -17.6, x1: -9.4, z: OF.z0 + 0.55 };
  const fileGeo = keep(new THREE.BoxGeometry(0.2, 0.42, 0.5));
  const FILES = [];
  const fileTones = [0x54768e, 0x7f9aae, 0xb5c3ce, 0x3e5a6e, 0xccd4d9, 0x8a768a];
  const fileMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: false }));
  const shelfUnits = 3, rows = 4, per = 10;
  const files = new THREE.InstancedMesh(fileGeo, fileMat, shelfUnits * rows * per);
  files.castShadow = !narrow; scene.add(files);
  {
    const m = new THREE.Matrix4(); let n = 0;
    for (let u = 0; u < shelfUnits; u++) {
      const ux = REC.x0 + 1.35 + u * 2.75;
      box(2.6, 2.6, 0.06, wood, ux, 1.46, REC.z - 0.3); [-1.3, 1.3].forEach((o) => box(0.08, 2.6, 0.66, wood, ux + o, 1.46, REC.z));
      for (let r = 0; r < rows; r++) {
        const y = 0.36 + r * 0.62; box(2.6, 0.05, 0.66, woodLight, ux, y, REC.z);
        for (let i = 0; i < per; i++) {
          const x = ux - 1.08 + i * 0.24; m.makeTranslation(x, y + 0.24, REC.z + 0.02);
          files.setMatrixAt(n, m); files.setColorAt(n, C(fileTones[(i * 7 + r * 3 + u * 5) % fileTones.length])); FILES.push(V(x, y + 0.24, REC.z + 0.3)); n++;
        }
      }
    }
    files.instanceMatrix.needsUpdate = true; if (files.instanceColor) { files.instanceColor.needsUpdate = true; }
  }
  signPlane(2.2, 0.36, labelDraw('MATTER RECORDS'), -13.5, 3.0, REC.z + 0.4, 0, 150);
  // the conflict scan: a light bar that runs along the shelves
  const scanMat = glow(P.plum2, 2.2, { transparent: true, opacity: 0 });
  const scanBar = box(0.06, 2.6, 0.06, scanMat, REC.x0, 1.46, REC.z + 0.42, scene, false);
  const scanSheet = mesh(new THREE.PlaneGeometry(0.9, 2.6), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(1.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), scene, false);
  scanSheet.position.set(REC.x0, 1.46, REC.z + 0.45);

  // the paralegal's desk and the meeting table
  desk(-14.6, -3.4, Math.PI); chair(-14.6, -2.6, Math.PI);
  const priya = person(P.plum6, -14.6, -2.5, Math.PI / 2);
  box(3.2, 0.08, 1.5, marble, -9.4, 0.78, 1.2); [[-10.8, 0.6], [-8, 0.6], [-10.8, 1.8], [-8, 1.8]].forEach(([x, z]) => box(0.07, 0.74, 0.07, brass, x, 0.39, z));
  [-10.4, -9.4, -8.4].forEach((x) => { chair(x, 0.15, 0); chair(x, 2.25, Math.PI); });

  // the lawyer's room: glass partition, desk, bookcase
  const LR = { x0: -8.2, x1: -3.1, z0: OF.z0 + 0.1, z1: -2.2 };
  [[LR.x0, -7.4], [-6.3, LR.x1]].forEach(([a, b]) => box(b - a, 2.4, 0.05, glassPane, (a + b) / 2, 1.36, LR.z1, scene, false));
  box(0.05, 2.4, LR.z1 - LR.z0, glassPane, LR.x0, 1.36, (LR.z0 + LR.z1) / 2, scene, false);
  box(LR.x1 - LR.x0, 0.06, 0.08, brass, (LR.x0 + LR.x1) / 2, 2.56, LR.z1, scene, false);
  const LD = V(-5.6, 0, -6.2);
  desk(LD.x, LD.z, 0, 2.4); chair(LD.x, LD.z - 0.9, 0); chair(LD.x - 0.6, LD.z + 1.3, Math.PI); chair(LD.x + 0.6, LD.z + 1.3, Math.PI);
  box(1.8, 2.4, 0.4, wood, -3.6, 1.36, -8.6); for (let r = 0; r < 4; r++) { for (let i = 0; i < 7; i++) { box(0.16, 0.42, 0.3, std(fileTones[(i + r) % 6], { roughness: 0.7 }), -4.3 + i * 0.22, 0.48 + r * 0.56, -8.45); } }
  signPlane(2.2, 0.32, labelDraw('RESPONSIBLE LAWYER'), (LR.x0 + LR.x1) / 2, 2.95, LR.z1 + 0.05, 0, 170);
  const leo = person(P.ink3, LD.x, LD.z - 0.95, -Math.PI / 2);

  // =====================================================================
  // THE COURTHOUSE (right): steps, six columns, a pediment, open at the front
  // =====================================================================
  const CT = { x: 11.2, z: -2.6, w: 13, d: 11, h: 0.9 };
  for (let i = 0; i < 4; i++) { const s = 4 - i; box(CT.w + s * 0.5, 0.25, CT.d + s * 0.55, marble, CT.x, 0.125 + i * 0.25, CT.z + s * 0.2); }
  const CF = CT.h + 0.12; // court floor height
  box(CT.w, 0.1, CT.d - 1, std(0xe1e6e9, { roughness: 0.35, envMapIntensity: 0.7 }), CT.x, CF - 0.05, CT.z - 0.4);
  const backZ = CT.z - CT.d / 2 + 0.4, frontZ = CT.z + CT.d / 2 - 1.2;
  const colH = 4.6;
  box(CT.w - 0.4, colH, 0.3, white, CT.x, CF + colH / 2, backZ);
  [-1, 1].forEach((sd) => box(0.3, colH, CT.d - 1.6, white, CT.x + sd * (CT.w / 2 - 0.35), CF + colH / 2, CT.z - 0.8));
  const colXs = [];
  for (let i = 0; i < 6; i++) { colXs.push(CT.x - 5.2 + i * 2.08); }
  colXs.forEach((x) => {
    box(0.86, 0.22, 0.86, marble, x, CF + 0.11, frontZ); cyl(0.32, 0.37, colH - 0.5, marble, x, CF + 0.22 + (colH - 0.5) / 2, frontZ, scene, 20);
    box(0.84, 0.28, 0.84, marble, x, CF + colH - 0.14, frontZ);
  });
  box(CT.w + 0.4, 0.62, CT.d - 0.4, marble, CT.x, CF + colH + 0.31, CT.z - 0.4);       // entablature
  box(CT.w + 0.5, 0.12, 0.2, plumM, CT.x, CF + colH + 0.08, frontZ + 0.42, scene, false);
  {
    const sh = new THREE.Shape(); sh.moveTo(-CT.w / 2 - 0.2, 0); sh.lineTo(CT.w / 2 + 0.2, 0); sh.lineTo(0, 1.9); sh.closePath();
    const ped = mesh(new THREE.ExtrudeGeometry(sh, { depth: CT.d - 0.4, bevelEnabled: false }), marble); ped.position.set(CT.x, CF + colH + 0.62, CT.z - 0.4 - (CT.d - 0.4) / 2);
    const tri = new THREE.Shape(); tri.moveTo(-CT.w / 2 + 0.6, 0.18); tri.lineTo(CT.w / 2 - 0.6, 0.18); tri.lineTo(0, 1.55); tri.closePath();
    const tym = mesh(new THREE.ShapeGeometry(tri), std(0xe1e6e9, { roughness: 0.5 }), scene, false); tym.position.set(CT.x, CF + colH + 0.62, CT.z - 0.4 + (CT.d - 0.4) / 2 + 0.02);
  }
  // the court's name on the frieze
  signPlane(7.4, 0.5, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.font = `700 ${Math.round(h * 0.62)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SESSIONS COURT', w / 2, h / 2 + 2); }, CT.x, CF + colH + 0.32, CT.z - 0.4 + (CT.d - 0.4) / 2 + 0.03, 0, 170);
  // a medallion in the pediment: scales
  signPlane(1.1, 1.1, (g, w, h) => {
    g.strokeStyle = '#54768E'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 8, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h * 0.24); g.lineTo(w / 2, h * 0.76); g.moveTo(w * 0.24, h * 0.36); g.lineTo(w * 0.76, h * 0.36); g.moveTo(w * 0.36, h * 0.76); g.lineTo(w * 0.64, h * 0.76); g.stroke();
    [0.27, 0.73].forEach((fx) => { g.beginPath(); g.moveTo(w * fx - 22, h * 0.56); g.quadraticCurveTo(w * fx, h * 0.68, w * fx + 22, h * 0.56); g.closePath(); g.fillStyle = '#7F9AAE'; g.fill(); g.beginPath(); g.moveTo(w * fx, h * 0.36); g.lineTo(w * fx - 20, h * 0.56); g.moveTo(w * fx, h * 0.36); g.lineTo(w * fx + 20, h * 0.56); g.lineWidth = 3; g.stroke(); });
  }, CT.x, CF + colH + 1.25, CT.z - 0.4 + (CT.d - 0.4) / 2 + 0.04, 0, 200);
  // inside: the bench, the witness box, counsel tables and the gallery
  const BZ = backZ + 1.4;
  box(5.2, 0.4, 2.0, wood, CT.x, CF + 0.2, BZ);
  box(4.6, 1.3, 0.9, wood, CT.x, CF + 0.4 + 0.65, BZ + 0.4); box(4.7, 0.08, 1.0, marble, CT.x, CF + 1.4, BZ + 0.4);
  box(4.0, 0.7, 0.04, plumM, CT.x, CF + 1.0, BZ + 0.86, scene, false);
  const judge = person(P.ink, CT.x, BZ - 0.3, -Math.PI / 2, true); judge.g.position.y = CF + 0.4;
  box(1.2, 1.5, 0.1, plum6M, CT.x, CF + 3.0, backZ + 0.2);   // the seal behind the bench
  signPlane(1.0, 1.0, (g, w, h) => { g.fillStyle = '#E9EEF2'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#54768E'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#3E5A6E'; g.font = `800 ${Math.round(h * 0.18)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('COURT', w / 2, h / 2); }, CT.x, CF + 3.05, backZ + 0.28, 0, 160);
  // the gavel on the bench
  const gavel = new THREE.Group(); gavel.position.set(CT.x + 1.2, CF + 1.5, BZ + 0.3); scene.add(gavel);
  { const head = cyl(0.08, 0.08, 0.34, wood, 0, 0.0, 0, gavel, 12); head.rotation.z = Math.PI / 2; const hd = cyl(0.025, 0.025, 0.42, woodLight, 0, 0, 0.2, gavel, 8); hd.rotation.x = Math.PI / 2; [-0.17, 0.17].forEach((o) => { const r = cyl(0.085, 0.085, 0.03, brass, o, 0, 0, gavel, 12); r.rotation.z = Math.PI / 2; }); }
  box(1.4, 1.1, 1.2, wood, CT.x + 3.6, CF + 0.55, BZ + 0.6); box(1.5, 0.06, 1.3, marble, CT.x + 3.6, CF + 1.12, BZ + 0.6);
  const CTab = [V(CT.x - 2.4, 0, CT.z + 0.3), V(CT.x + 2.4, 0, CT.z + 0.3)];
  CTab.forEach((p) => { box(2.4, 0.08, 0.9, wood, p.x, CF + 0.74, p.z); [-1, 1].forEach((sd) => box(0.08, 0.72, 0.8, wood, p.x + sd * 1.1, CF + 0.37, p.z)); chair(p.x - 0.5, p.z + 0.85, Math.PI).position.y = CF; chair(p.x + 0.5, p.z + 0.85, Math.PI).position.y = CF; });
  box(CT.w - 1.4, 0.6, 0.12, wood, CT.x, CF + 0.3, CT.z + 2.25);   // the bar
  const counsel = person(P.plum6, CTab[1].x + 0.5, CTab[1].z + 1.3, Math.PI / 2);  // opposing counsel
  counsel.g.position.y = CF;

  // ---- the plaza: scales of justice on a plinth ------------------------------------------
  const SC = V(1.0, 0, 5.4);
  box(1.6, 0.9, 1.6, marble, SC.x, 0.45, SC.z); box(1.9, 0.12, 1.9, marble, SC.x, 0.06, SC.z);
  cyl(0.06, 0.08, 2.6, brass, SC.x, 2.2, SC.z, scene, 12);
  const beam = new THREE.Group(); beam.position.set(SC.x, 3.45, SC.z); scene.add(beam);
  box(2.4, 0.07, 0.07, brass, 0, 0, 0, beam);
  const pans = [-1.15, 1.15].map((o) => {
    const pg = new THREE.Group(); pg.position.set(o, 0, 0); beam.add(pg);
    [[0.2, 0], [-0.2, 0], [0, 0.2]].forEach(([dx, dz]) => { const s = cyl(0.008, 0.008, 1.0, brass, dx / 2, -0.5, dz / 2, pg, 4, false); s.rotation.z = -dx * 0.4; s.rotation.x = dz * 0.4; });
    const pan = cyl(0.36, 0.22, 0.08, brass, 0, -1.0, 0, pg, 20); pan.castShadow = true;
    return pg;
  });
  const scaleGlow = mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 48), glow(P.plum2, 1.4, { transparent: true, opacity: 0.0 }), scene, false);
  scaleGlow.rotation.x = Math.PI / 2; scaleGlow.position.set(SC.x, 0.95, SC.z);
  // benches
  [[-1.2, 8.6], [4.2, 8.6]].forEach(([x, z]) => { box(1.8, 0.08, 0.5, woodLight, x, 0.48, z); [-0.7, 0.7].forEach((o) => box(0.08, 0.46, 0.44, dark, x + o, 0.23, z)); });

  // the client, who arrives at reception and later goes to court
  const ramesh = person(0x908590, -14, 10.4, 0);

  // ---- the matter: a plum case folder that travels the whole story --------------------------
  const folder = new THREE.Group(); scene.add(folder);
  const folderMat = std(P.plum, { roughness: 0.45, emissive: C(P.plum), emissiveIntensity: 0.25 });
  box(0.86, 0.06, 0.62, folderMat, 0, 0, 0, folder);
  box(0.84, 0.05, 0.6, std(P.soft, { roughness: 0.6 }), 0.02, 0.045, 0, folder);
  box(0.3, 0.06, 0.12, folderMat, -0.22, 0, -0.36, folder);
  const folderLabel = signPlane(0.66, 0.2, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.font = `800 ${Math.round(h * 0.5)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAT/2026/0001', w / 2, h / 2 + 1); }, 0, 0, 0, 0, 240);
  folderLabel.m.rotation.x = -Math.PI / 2; folderLabel.m.position.set(0.02, 0.075, 0.05); folder.add(folderLabel.m);
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(1.6), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  halo.scale.setScalar(2.2); scene.add(halo);
  // the inquiry: a stream of light from the web into reception
  const STREAM = narrow ? 24 : 40;
  const streamCurve = new THREE.CatmullRomCurve3([V(-26, 9, 13), V(-20, 6.5, 9), V(-15, 3.6, 5.6), V(RC.x + 0.7, 1.5, RC.z)]);
  const streamM = keep(new THREE.SpriteMaterial({ map: dotTex, color: C(P.plum2).multiplyScalar(2.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const stream = []; for (let i = 0; i < STREAM; i++) { const s = new THREE.Sprite(streamM); s.scale.setScalar(0.16 + (i % 3) * 0.05); s.userData.ph = i / STREAM; scene.add(s); stream.push(s); }

  // ---- holograms ------------------------------------------------------------------------------
  const holo = (w, h, k = 200) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k));
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })), scene, false);
    m.userData.t = t; m.userData.state = -1; m.renderOrder = 5; return m;
  };
  const holos = [];
  const redraw = (m, state, draw) => { if (m.userData.state === state) { return; } m.userData.state = state; const { g, c, t } = m.userData.t; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, state); t.needsUpdate = true; };
  const card = (g, w, h, r = 30) => { rr(g, 6, 6, w - 12, h - 12, r); g.fillStyle = 'rgba(20, 30, 45,.92)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#C9D5DE'; g.stroke(); };
  const txt = (g, s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
  const tick = (g, x, y, on) => { g.lineWidth = 4; g.strokeStyle = on ? '#C9D5DE' : 'rgba(201, 213, 222,.45)'; rr(g, x, y - 26, 32, 32, 8); g.stroke(); if (on) { g.beginPath(); g.moveTo(x + 7, y - 10); g.lineTo(x + 14, y - 3); g.lineTo(x + 26, y - 19); g.stroke(); } };
  const pill = (g, s, x, y, bg, fg, font) => { g.font = font; const w = g.measureText(s).width + 28; rr(g, x, y - 26, w, 36, 18); g.fillStyle = bg; g.fill(); g.fillStyle = fg; g.textAlign = 'left'; g.fillText(s, x + 14, y); return w; };
  const F = (wt, px) => `${wt} ${px}px Work Sans, system-ui, sans-serif`, G = (wt, px) => `${wt} ${px}px ${FONT}`;
  const MATTER = 'Faizal vs. Tan - Boundary Wall Dispute';
  const today = new Date();
  const dstr = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();

  // 1. the website form, then the lead, then the matter
  const inqHolo = holo(3.8, 3.3, 180); holos.push(inqHolo);
  inqHolo.position.set(-8.4, 4.6, 5.4);
  const drawInq = (g, w, h, st) => {
    card(g, w, h, 28);
    g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, 24, 24, w - 48, 46, 23); g.fill();
    ['#B5C3CE', '#7F9AAE', '#54768E'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(52 + i * 26, 47, 8, 0, Math.PI * 2); g.fill(); });
    txt(g, '/law-firm  ·  Contact', 140, 56, F(600, 22), 'rgba(255,255,255,.75)');
    txt(g, 'Tell us about your case', 34, 120, G(700, 34), '#ffffff');
    const field = (lab, val, y) => { txt(g, lab, 34, y, F(700, 18), '#C9D5DE'); rr(g, 34, y + 10, w - 68, 46, 12); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill(); txt(g, val, 50, y + 42, F(600, 22), '#ffffff'); };
    field('NAME', 'Ahmad Faizal', 164); field('PHONE', '+60 12-xxx xx12', 240);
    field('MESSAGE', 'New wall built two feet into my plot', 316);
    if (st === 0) { rr(g, 34, 404, w - 68, 58, 29); g.fillStyle = '#54768E'; g.fill(); txt(g, 'Send', w / 2, 442, G(800, 26), '#ffffff', 'center'); }
    if (st >= 1) {
      rr(g, 34, 400, w - 68, 70, 14); g.fillStyle = 'rgba(21,128,61,.28)'; g.fill();
      txt(g, 'CRM lead created', 54, 428, F(800, 19), '#C9D5DE'); txt(g, 'Website inquiry - Ahmad Faizal', 54, 456, F(600, 21), '#ffffff');
    }
    if (st >= 2) {
      rr(g, 34, 482, w - 68, 92, 14); g.fillStyle = 'rgba(127, 154, 174,.4)'; g.fill();
      txt(g, 'MAT/2026/0001  ·  opened by Ilana Intake', 54, 512, F(700, 19), '#C9D5DE');
      txt(g, 'Faizal vs. Tan - Boundary Wall', 54, 542, F(700, 22), '#ffffff');
      pill(g, 'Inquiry', 54, 572 - 2, '#E9EEF2', '#3E5A6E', F(800, 17));
    }
  };

  // 2. the conflict check wizard
  const ccHolo = holo(3.6, 3.5, 190); holos.push(ccHolo);
  ccHolo.position.set(-8.4, 4.0, -5.0);
  const CCL = [['Client on another matter', 'Ahmad Faizal'], ['Client is an opposing party', 'linked contact'], ['Same opposing party', 'Tan Chee Keong'], ['Opposing party is a client', 'linked contact']];
  const drawCc = (g, w, h, n) => {
    card(g, w, h);
    txt(g, 'RUN CONFLICT CHECK', 34, 64, F(800, 24), '#C9D5DE');
    txt(g, 'New Client', 34, 110, F(600, 19), 'rgba(201, 213, 222,.8)'); txt(g, 'Ahmad Faizal', 220, 110, F(700, 22), '#ffffff');
    txt(g, 'Opposing Party', 34, 146, F(600, 19), 'rgba(201, 213, 222,.8)'); txt(g, 'Tan Chee Keong', 220, 146, F(700, 22), '#ffffff');
    g.strokeStyle = 'rgba(201, 213, 222,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(34, 168); g.lineTo(w - 34, 168); g.stroke();
    txt(g, 'EXACT RECORD MATCHES', 34, 204, F(800, 17), '#B5C3CE');
    CCL.forEach(([a, b], i) => { const y = 252 + i * 58; const on = n > i; tick(g, 34, y, on); txt(g, a, 82, y - 8, F(700, 21), on ? '#ffffff' : 'rgba(255,255,255,.5)'); txt(g, b, 82, y + 16, F(500, 17), 'rgba(201, 213, 222,.7)'); txt(g, on ? '0' : '·', w - 40, y, G(800, 28), on ? '#C9D5DE' : 'rgba(255,255,255,.35)', 'right'); });
    if (n >= 5) {
      rr(g, 34, 500, w - 68, 58, 29); g.fillStyle = '#54768E'; g.fill(); txt(g, 'Confirm & Close', w / 2, 538, G(800, 24), '#ffffff', 'center');
      txt(g, 'Logged: no conflict found', w / 2, 594, F(600, 19), '#C9D5DE', 'center');
    } else { txt(g, 'Potential Conflicts: searching', 34, 540, F(600, 20), 'rgba(201, 213, 222,.75)'); }
    if (n >= 6) {
      g.save(); g.translate(w - 120, 92); g.rotate(Math.PI / 4); g.fillStyle = '#15803d'; g.fillRect(-150, -24, 300, 48); g.fillStyle = '#ffffff'; g.font = F(800, 17); g.textAlign = 'center'; g.fillText('CONFLICT CLEARED', 0, 7); g.restore();
    }
  };

  // 3. handoff: the matter form, blocked, then assigned, then Active
  const hoHolo = holo(3.8, 3.3, 185); holos.push(hoHolo);
  hoHolo.position.set(-10.8, 4.3, -4.0);
  const STG = ['Inquiry', 'Conflict Check', 'Intake', 'Active'];
  const drawHo = (g, w, h, st) => {
    card(g, w, h);
    const cur = st >= 2 ? 3 : 2;
    let x = 30; STG.forEach((s, i) => { g.font = F(700, 17); const tw = g.measureText(s).width + 26; rr(g, x, 26, tw, 38, 19); g.fillStyle = i === cur ? '#7F9AAE' : i < cur ? 'rgba(201, 213, 222,.18)' : 'rgba(255,255,255,.05)'; g.fill(); txt(g, s, x + 13, 51, F(700, 17), i <= cur ? '#ffffff' : 'rgba(255,255,255,.5)'); x += tw + 6; });
    txt(g, 'MAT/2026/0001', 34, 112, F(700, 19), '#C9D5DE'); txt(g, MATTER.slice(0, 30), 34, 146, G(700, 26), '#ffffff');
    const row = (lab, val, y, col) => { txt(g, lab, 34, y, F(600, 19), 'rgba(201, 213, 222,.8)'); txt(g, val, 270, y, F(700, 21), col || '#ffffff'); };
    row('Practice Area', 'Real Estate', 194); row('Court', 'Sessions Court', 232);
    row('Responsible Lawyer', st >= 1 ? 'Leo Lawyer' : 'not set', 270, st >= 1 ? '#ffffff' : '#C9D5DE');
    row('Matter Team', st >= 1 ? 'Priya Paralegal' : 'none', 308, st >= 1 ? '#ffffff' : 'rgba(255,255,255,.45)');
    if (st === 0) {
      rr(g, 30, 340, w - 60, 186, 14); g.fillStyle = 'rgba(220,38,38,.22)'; g.fill(); g.strokeStyle = 'rgba(220,38,38,.8)'; g.lineWidth = 2; g.stroke();
      txt(g, 'MOVE TO ACTIVE: BLOCKED', 48, 374, F(800, 17), '#C9D5DE');
      ['Assign a Responsible Lawyer to', '"Faizal vs. Tan - Boundary Wall', 'Dispute" before moving it to Active', 'or a later stage.'].forEach((l, i) => txt(g, l, 48, 410 + i * 30, F(500, 20), '#ffffff'));
    } else {
      rr(g, 30, 340, w - 60, 70, 14); g.fillStyle = st >= 2 ? 'rgba(21,128,61,.3)' : 'rgba(127, 154, 174,.3)'; g.fill();
      txt(g, st >= 2 ? 'Moved to Active' : 'Handoff done', 48, 384, G(800, 24), st >= 2 ? '#C9D5DE' : '#ffffff');
      txt(g, 'Visible to Leo and Priya now', 48, 456, F(600, 19), 'rgba(201, 213, 222,.85)');
      txt(g, 'Conflict check: Cleared', 48, 490, F(600, 19), '#C9D5DE');
    }
  };

  // 4. the hearing, and the deadline reminder
  const hrHolo = holo(3.6, 2.9, 190); holos.push(hrHolo);
  hrHolo.position.set(2.2, 4.6, 3.6);
  const drawHr = (g, w, h, st) => {
    card(g, w, h);
    txt(g, 'HEARING  ·  SESSIONS COURT', 34, 62, F(800, 21), '#C9D5DE');
    txt(g, 'First Hearing', 34, 112, G(700, 34), '#ffffff'); txt(g, 'MAT/2026/0001  ·  Faizal vs. Tan', 34, 148, F(600, 19), 'rgba(201, 213, 222,.85)');
    let x = 34; ['Scheduled', 'Held'].forEach((s, i) => { const on = (st >= 1) === (i === 1); x += pill(g, s, x, 206, on ? (i ? '#15803d' : '#7F9AAE') : 'rgba(255,255,255,.07)', on ? '#ffffff' : 'rgba(255,255,255,.5)', F(800, 18)) + 10; });
    if (st === 0) { rr(g, w - 214, 176, 180, 44, 22); g.fillStyle = '#54768E'; g.fill(); txt(g, 'Mark Held', w - 124, 206, G(800, 20), '#ffffff', 'center'); }
    if (st >= 1) {
      rr(g, 30, 244, w - 60, 268 - 30 - 10, 14); g.fillStyle = 'rgba(21,128,61,.22)'; g.fill();
      txt(g, 'TIMESHEET, LOGGED ON ITS OWN', 50, 280, F(800, 16), '#C9D5DE');
      txt(g, 'Hearing attendance: First Hearing', 50, 316, F(700, 21), '#ffffff');
      txt(g, '1.00 h  ·  Billable  ·  dated the hearing day', 50, 350, F(600, 19), 'rgba(255,255,255,.8)');
      txt(g, 'Editable. Marking Held again adds nothing.', 50, 384, F(500, 18), 'rgba(201, 213, 222,.75)');
    }
  };
  const dlHolo = holo(3.2, 1.9, 190); holos.push(dlHolo);
  dlHolo.position.set(6.4, 2.5, 6.6);
  const drawDl = (g, w, h, st) => {
    card(g, w, h);
    txt(g, 'DEADLINE  ·  COURT-ORDERED', 30, 54, F(800, 18), '#C9D5DE');
    txt(g, 'File Statement of Defence', 30, 98, G(700, 26), '#ffffff');
    txt(g, 'Due in 3 days  ·  Open', 30, 134, F(600, 20), '#C9D5DE');
    if (st >= 1) { rr(g, 26, 158, w - 52, 166, 14); g.fillStyle = 'rgba(127, 154, 174,.38)'; g.fill(); txt(g, 'TO-DO  ·  Leo Lawyer', 44, 192, F(800, 16), '#C9D5DE'); txt(g, 'Deadline reminder:', 44, 226, F(700, 20), '#ffffff'); txt(g, 'File Statement of Defence', 44, 256, F(700, 20), '#ffffff'); txt(g, 'from the daily reminder run', 44, 296, F(500, 17), 'rgba(255,255,255,.7)'); }
    else { txt(g, 'Within 3 days: the daily run adds a To-Do', 30, 190, F(500, 18), 'rgba(201, 213, 222,.75)'); }
  };

  // 5. the draft invoice, the retainer, the portal, Closed
  const ivHolo = holo(3.9, 3.6, 180); holos.push(ivHolo);
  ivHolo.position.set(-9.6, 4.9, 1.6);
  const drawIv = (g, w, h, st) => {
    rr(g, 6, 6, w - 12, h - 12, 22); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#54768E'; g.stroke(); g.fillStyle = '#54768E'; g.fillRect(6, 6, w - 12, 14);
    txt(g, 'Customer Invoice', 34, 62, G(700, 30), '#141E2D');
    pill(g, st >= 2 ? 'Posted' : 'Draft', w - 150, 60, st >= 2 ? '#15803d' : '#E9EEF2', st >= 2 ? '#ffffff' : '#3E5A6E', F(800, 18));
    txt(g, 'Ahmad Faizal', 34, 104, F(700, 21), '#575757'); txt(g, 'Matter: MAT/2026/0001', 34, 134, F(600, 18), '#99A8B3');
    txt(g, 'Invoice Date: latest time entry', 34, 162, F(600, 18), '#99A8B3');
    g.fillStyle = '#E9EEF2'; g.fillRect(28, 182, w - 56, 40); txt(g, 'Description', 40, 209, F(800, 16), '#3E5A6E'); txt(g, 'Amount', w - 40, 209, F(800, 16), '#3E5A6E', 'right');
    txt(g, 'Legal services - Faizal vs. Tan -', 40, 254, F(600, 18), '#141E2D'); txt(g, 'Boundary Wall Dispute (3.00 h @ 400.00)', 40, 280, F(600, 18), '#141E2D');
    txt(g, '3.00 x 400.00', 40, 308, F(500, 16), '#99A8B3'); txt(g, '1,200.00', w - 40, 266, G(700, 22), '#141E2D', 'right');
    g.strokeStyle = '#E8E4DA'; g.lineWidth = 2; g.beginPath(); g.moveTo(28, 328); g.lineTo(w - 28, 328); g.stroke();
    txt(g, 'Untaxed', 40, 364, F(600, 18), '#99A8B3'); txt(g, 'RM1,200.00', w - 40, 366, G(800, 26), '#141E2D', 'right');
    rr(g, 28, 392, w - 56, 98, 14); g.fillStyle = '#E9EEF2'; g.fill();
    txt(g, 'RETAINER LEDGER', 46, 424, F(800, 16), '#54768E'); txt(g, 'Funds received', 46, 462, F(600, 19), '#575757'); txt(g, 'RM5,000.00', w - 46, 462, G(800, 24), '#3E5A6E', 'right');
    txt(g, 'Hours stamped with this invoice: WIP now 0.00', 34, 530, F(600, 17), st >= 1 ? '#15803d' : '#99A8B3');
    txt(g, 'Created as a draft; posting stays with you.', 34, 566, F(600, 17), '#99A8B3');
  };
  const ptHolo = holo(2.3, 4.1, 180); holos.push(ptHolo);
  ptHolo.position.set(-4.4, 4.6, 4.4);
  const drawPt = (g, w, h, st) => {
    rr(g, 6, 6, w - 12, h - 12, 50); g.fillStyle = 'rgba(20, 30, 45,.95)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = 'rgba(201, 213, 222,.35)'; rr(g, w / 2 - 50, 22, 100, 12, 6); g.fill();
    txt(g, '/my  ·  Client Portal', 30, 80, F(600, 18), 'rgba(201, 213, 222,.8)');
    txt(g, 'Welcome back,', 30, 124, G(700, 28), '#ffffff'); txt(g, 'Ahmad', 30, 160, G(700, 28), '#ffffff');
    rr(g, 26, 184, w - 52, 70, 14); g.fillStyle = 'rgba(127, 154, 174,.32)'; g.fill(); txt(g, 'Your Matters', 44, 226, F(700, 20), '#ffffff'); txt(g, '1', w - 46, 228, G(800, 30), '#C9D5DE', 'right');
    rr(g, 26, 270, w - 52, 300, 16); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
    txt(g, 'MAT/2026/0001', 44, 304, F(700, 16), '#C9D5DE'); txt(g, 'Faizal vs. Tan -', 44, 334, F(700, 19), '#ffffff'); txt(g, 'Boundary Wall Dispute', 44, 360, F(700, 19), '#ffffff');
    pill(g, st >= 1 ? 'Closed' : 'Billing', 44, 404, st >= 1 ? '#E9EEF2' : '#7F9AAE', st >= 1 ? '#3E5A6E' : '#ffffff', F(800, 16));
    txt(g, 'First Hearing  ·  held', 44, 450, F(600, 17), 'rgba(255,255,255,.8)');
    txt(g, 'File Statement of Defence  ·  done', 44, 480, F(600, 17), 'rgba(255,255,255,.8)');
    txt(g, 'Engagement Letter  ·  contract', 44, 510, F(600, 17), 'rgba(255,255,255,.8)');
    txt(g, 'INV/2026/00001  ·  1,200.00', 44, 540, F(600, 17), 'rgba(255,255,255,.8)');
    if (st >= 1) { rr(g, 26, 590, w - 52, 100, 16); g.fillStyle = 'rgba(21,128,61,.3)'; g.fill(); txt(g, 'Date Closed', 44, 628, F(700, 17), '#C9D5DE'); txt(g, dstr(today), 44, 664, G(800, 26), '#ffffff'); }
    txt(g, 'Read-only. Their own matters only.', w / 2, h - 34, F(600, 15), 'rgba(201, 213, 222,.7)', 'center');
  };

  // ---- bloom (sanitised), as on the other pages ----------------------------------------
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
    fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; ' + SAN + ' void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.7, 3.0, l), 1.); }' }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ' + SAN
      + ' void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;'
      + ' c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }' }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .45 + safe(texture2D(tB2, vUv).rgb) * .6;
        float v = smoothstep(1.35, .4, length(vUv - .5) * 1.5); c *= mix(.88, 1., v); gl_FragColor = vec4(c, 1.);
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
    } catch (e) { bloomOK = false; console.warn('[law3d] bloom disabled', e); }
  };

  // ---- routes: the folder, the client and the lawyer ---------------------------------------
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z)));
  const fIn = curve([[-24, 7, 12], [-18, 4.5, 8], [-13.5, 2.4, 4.4], [RC.x + 0.4, 1.55, RC.z + 0.2]]);
  const fToRec = curve([[RC.x + 0.4, 1.55, RC.z + 0.2], [-12.4, 2.2, -1.2], [-13.4, 2.0, -5.6], [-13.4, 1.9, REC.z + 1.3]]);
  const fToLaw = curve([[-13.4, 1.9, REC.z + 1.3], [-11, 2.4, -4.4], [-7.6, 1.9, -4.8], [LD.x - 0.2, 1.0, LD.z + 0.05]]);
  const fToCourt = curve([[LD.x - 0.2, 1.0, LD.z + 0.05], [-3.2, 2.0, -0.4], [2.0, 2.4, 3.8], [6.6, 2.4, 3.4], [CTab[0].x, CF + 0.95, CTab[0].z]]);
  const fToBill = curve([[CTab[0].x, CF + 0.95, CTab[0].z], [4, 3.2, 4.6], [-4, 3.0, 4.2], [-9.4, 1.0, 1.2]]);
  const fToArchive = curve([[-9.4, 1.0, 1.2], [-11.4, 2.4, -2.2], [-15.0, 2.0, REC.z + 1.0], [-15.85, 1.6, REC.z + 0.25]]);
  const folderAt = (p) => {
    if (p < 0.16) { return fIn.getPointAt(ss(0.04, 0.13, p) * 0.999); }
    if (p < 0.4) { return fToRec.getPointAt(ss(0.17, 0.23, p) * 0.999); }
    if (p < 0.6) { return fToLaw.getPointAt(ss(0.4, 0.47, p) * 0.999); }
    if (p < 0.86) { return fToCourt.getPointAt(ss(0.6, 0.69, p) * 0.999); }
    if (p < 0.955) { return fToBill.getPointAt(ss(0.86, 0.9, p) * 0.999); }
    return fToArchive.getPointAt(ss(0.955, 0.995, p) * 0.999);
  };
  const walk = (pts) => curve(pts.map(([x, z]) => [x, 0, z]));
  const rIn = walk([[-14, 10.4], [-13.4, 7.4], [-12.6, 5.6], [-12.4, 4.5]]);
  const rToCourt = walk([[-12.4, 4.5], [-6, 6.4], [3, 6.6], [7.4, 4.6], [CTab[0].x - 0.5, CTab[0].z + 1.3]]);
  const lToCourt = walk([[LD.x, LD.z - 0.95], [-6.9, -4.0], [-6.85, -1.4], [-3.2, -0.1], [0, 3.2], [7.0, 4.4], [CTab[0].x + 0.5, CTab[0].z + 1.3]]);
  const lBack = walk([[CTab[0].x + 0.5, CTab[0].z + 1.3], [6, 6.0], [-1, 3.0], [-3.2, 0], [-7.0, 0.6]]);
  const pToLaw = walk([[-14.6, -2.5], [-10.4, -1.6], [-6.9, -1.5], [-6.7, -4.3]]);
  const walkPose = (who, cv, u, k) => {
    const p = cv.getPointAt(clamp(u) * 0.999), t = cv.getTangentAt(clamp(u) * 0.999);
    who.g.position.x = p.x; who.g.position.z = p.z; who.g.rotation.y = Math.atan2(-t.z, t.x);
    const sw = Math.sin(k * 9) * 0.5 * (u > 0.001 && u < 0.999 ? 1 : 0);
    who.armL.rotation.z = sw; who.armR.rotation.z = -sw;
  };

  // ---- camera: five shots -----------------------------------------------------------------
  const SHOTS = [
    { t: V(0, 0.4, 0), d: 52, az: -10, el: 34 },
    { t: V(-11.6, 2.2, -4.4), d: 20, az: 4, el: 26 },
    { t: V(-6.8, 1.8, -3.8), d: 20, az: 22, el: 30 },
    { t: V(9.4, 2.6, 0.4), d: 26, az: 6, el: 15 },
    { t: V(-6.4, 2.2, 1.6), d: 24, az: -14, el: 26 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);
  // canvas text needs the web fonts: redraw every hologram once they have loaded
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(() => { holos.forEach((m) => { m.userData.state = -1; }); }); }

  let first = true, alive = true, active = true, lastP = -1, simT = 0;
  const clock = new THREE.Clock();
  // where each hologram floats: beside its subject on wide screens, right above it on a tall phone
  // (on a phone the conflict, handoff and hearing cards give way to the page's labels, which carry the same data)
  const HP = {
    inq: [[-8.4, 4.6, 5.4], [-12.0, 5.4, 2.6]],
    cc: [[-8.4, 4.0, -5.0], [-13.4, 5.3, -6.2]],
    ho: [[-10.8, 4.3, -4.0], [-5.8, 4.4, -6.4]],
    hr: [[2.2, 4.6, 3.6], [CT.x - 0.6, 3.6, 4.4]],
    iv: [[-9.6, 4.9, 1.6], [-8.6, 4.6, 1.4]],
  };
  const place = (m, key, wide) => { const q = HP[key][wide ? 0 : 1]; m.position.x = q[0]; m.position.z = q[2]; return q[1]; };
  const show = (m, k, pos, bob, t, still) => { m.material.opacity = k; m.visible = k > 0.005; if (bob) { m.position.y = pos + Math.sin(t * 1.1 + pos) * 0.05 * still; } m.lookAt(camera.position); };
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    const dt = Math.min(0.05, clock.getDelta());
    const p = Math.min(1, Math.max(0, opts.getProgress ? opts.getProgress() : 0));
    if (opts.reduced && !first && Math.abs(p - lastP) < 1e-4) { return; }
    lastP = p; if (!opts.reduced) { simT += dt; }
    const t = opts.reduced ? 4 : simT;
    const still = opts.reduced ? 0 : 1;
    const aspect = W / H;
    const wide = aspect > 0.9 ? 1 : 0;

    skyMat.uniforms.uT.value = ss(0.6, 1, p);
    sun.intensity = lerp(2.3, 1.9, ss(0.7, 1, p));

    // the matter folder
    const fp = folderAt(p);
    folder.position.copy(fp); folder.position.y += Math.sin(t * 1.6) * 0.04 * still;
    folder.rotation.y = t * 0.4 * still + (p > 0.955 ? Math.PI / 2 * ss(0.96, 0.99, p) : 0);
    folder.visible = p > 0.045;
    folderMat.color.set(p > 0.97 ? 0x9b8a9b : P.plum);
    halo.position.copy(folder.position); halo.material.opacity = folder.visible ? 0.55 : 0;

    // 1. the inquiry: a stream of light into reception, then the form, the lead, the matter
    const inqK = ss(0.025, 0.06, p) * (1 - ss(0.17, 0.2, p));
    redraw(inqHolo, p < 0.085 ? 0 : p < 0.115 ? 1 : 2, drawInq);
    show(inqHolo, inqK, place(inqHolo, 'inq', wide), true, t, still);
    streamM.opacity = ss(0.02, 0.05, p) * (1 - ss(0.1, 0.13, p));
    stream.forEach((s) => { const u = (s.userData.ph + t * 0.25 + p * 3) % 1; s.position.copy(streamCurve.getPointAt(u)); s.visible = streamM.opacity > 0.01; });
    walkPose(ramesh, rIn, ss(0.02, 0.12, p), t);
    ilana.armR.rotation.z = p > 0.09 && p < 0.16 ? -0.9 + Math.sin(t * 5) * 0.2 * still : -0.1;

    // 2. the conflict check: the scan runs the shelves, the wizard ticks, the scales level
    const ccK = ss(0.18, 0.22, p) * (1 - ss(0.37, 0.41, p));
    const ccN = Math.min(6, Math.floor(ss(0.225, 0.34, p) * 6.99));
    redraw(ccHolo, ccN, drawCc);
    show(ccHolo, ccK * wide, place(ccHolo, 'cc', wide), true, t, still);
    const scanK = ss(0.22, 0.235, p) * (1 - ss(0.32, 0.335, p));
    const sx = lerp(REC.x0 + 0.2, REC.x1 - 0.1, ss(0.23, 0.32, p));
    scanBar.position.x = sx; scanSheet.position.x = sx; scanMat.opacity = scanK; scanSheet.material.opacity = scanK * 0.6;
    const level = ss(0.3, 0.34, p);
    beam.rotation.z = lerp(0.16, 0, level) + (1 - level) * Math.sin(t * 0.8) * 0.03 * still;
    pans.forEach((pg) => { pg.rotation.z = -beam.rotation.z; });
    scaleGlow.material.opacity = ss(0.3, 0.34, p) * (1 - ss(0.4, 0.46, p)) * 0.9;
    scaleGlow.scale.setScalar(1 + ss(0.3, 0.4, p) * 0.5);

    // 3. handoff: blocked without a lawyer, then assigned, then Active
    const hoK = ss(0.4, 0.44, p) * (1 - ss(0.6, 0.63, p));
    redraw(hoHolo, p < 0.47 ? 0 : p < 0.53 ? 1 : 2, drawHo);
    show(hoHolo, hoK * wide, place(hoHolo, 'ho', wide), true, t, still);
    const pu = ss(0.47, 0.53, p);
    walkPose(priya, pToLaw, pu, t);
    if (pu <= 0) { priya.g.rotation.y = Math.PI / 2; } else if (pu >= 1) { priya.g.rotation.y = Math.atan2(2.6, 1.1); }

    // 4. court: client and lawyer walk over, the hearing is held, the deadline reminder lands
    if (p >= 0.12) { walkPose(ramesh, rToCourt, ss(0.6, 0.7, p), t); }
    if (p < 0.86) { walkPose(leo, lToCourt, ss(0.6, 0.7, p), t); } else { walkPose(leo, lBack, ss(0.86, 0.93, p), t); }
    if (p < 0.6) { leo.g.rotation.y = p > 0.5 ? -Math.PI * 0.75 : -Math.PI / 2; leo.armR.rotation.z = p > 0.5 && p < 0.58 ? -1.0 + Math.sin(t * 4) * 0.2 * still : -0.1; }
    [ramesh, leo].forEach((w) => { w.g.position.y = (w.g.position.x > 4.5 && w.g.position.z < 4.0) ? CF : 0; });
    if (p >= 0.7) { ramesh.g.rotation.y = Math.PI / 2; ramesh.armL.rotation.z = 0; ramesh.armR.rotation.z = 0; }
    if (p >= 0.7 && p < 0.86) { leo.g.rotation.y = Math.PI / 2; leo.armR.rotation.z = p > 0.72 && p < 0.8 ? -1.1 + Math.sin(t * 3) * 0.15 * still : 0; }
    if (p >= 0.93) { leo.g.rotation.y = Math.PI; }
    const hrK = ss(0.64, 0.68, p) * (1 - ss(0.86, 0.89, p));
    redraw(hrHolo, p < 0.74 ? 0 : 1, drawHr);
    show(hrHolo, hrK * wide, place(hrHolo, 'hr', wide), true, t, still);
    const dlK = ss(0.69, 0.73, p) * (1 - ss(0.86, 0.89, p));
    redraw(dlHolo, p < 0.8 ? 0 : 1, drawDl);
    show(dlHolo, dlK * wide, 2.5, true, t, still);
    const strike = p > 0.735 && p < 0.755 ? Math.sin((p - 0.735) / 0.02 * Math.PI) : 0;
    gavel.rotation.x = -0.6 * strike + (opts.reduced ? 0 : Math.sin(t * 0.5) * 0.02);
    judge.armR.rotation.z = -0.4 - strike * 0.8;
    courtLight.intensity = lerp(6, 14, ss(0.62, 0.7, p));

    // 5. billing, portal, Closed
    const ivK = ss(0.885, 0.91, p);
    redraw(ivHolo, p < 0.92 ? 0 : 1, drawIv);
    show(ivHolo, ivK, place(ivHolo, 'iv', wide), true, t, still);
    const ptK = ss(0.91, 0.935, p);
    redraw(ptHolo, p < 0.965 ? 0 : 1, drawPt);
    show(ptHolo, ptK * wide, 4.6, true, t, still);

    // camera
    const seg = Math.min(3, Math.floor(p * 4)), local = ss(0.12, 0.88, p * 4 - seg);
    const A = SHOTS[seg], B = SHOTS[seg + 1];
    const dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.75)));
    const closeCap = aspect < 0.7 ? 1.7 : 1.3;
    const dA = A.d * (A.d < 30 ? Math.min(dk, closeCap) : dk), dB = B.d * (B.d < 30 ? Math.min(dk, closeCap) : dk);
    const d = lerp(dA, dB, local);
    const az = (lerp(A.az, B.az, local) + mouseX * 3 + (opts.reduced ? 0 : Math.sin(t * 0.07) * 2)) * Math.PI / 180;
    const elv = (lerp(A.el, B.el, local) - mouseY * 1.5) * Math.PI / 180;
    const look = A.t.clone().lerp(B.t, local);
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * 0.15 * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (aspect < 0.9) { const lift = d * 0.06; want.y -= lift; look.y -= lift; }
    if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();
    holos.forEach((m) => { if (m.visible) { m.lookAt(camera.position); } });

    renderFrame();
    if (opts.onFrame) {
      const hours = p < 0.47 ? 0 : p < 0.75 ? 2 : 3;
      opts.onFrame({
        inquiry: proj(V(RC.x, 2.3, RC.z + 0.4)),
        conflict: proj(V(-16.2, 2.9, REC.z + 0.4)),
        handoff: proj(V(LD.x, 1.9, LD.z)),
        hearing: proj(V(CT.x, CF + 2.0, BZ + 0.4)),
        billing: proj(V(-9.4, 1.3, 1.2)),
        hours, cc: ccN, stage: p < 0.13 ? 'Inquiry' : p < 0.4 ? 'Conflict Check' : p < 0.53 ? 'Intake' : p < 0.6 ? 'Active' : p < 0.88 ? 'Hearing / Discovery' : p < 0.965 ? 'Billing' : 'Closed',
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
