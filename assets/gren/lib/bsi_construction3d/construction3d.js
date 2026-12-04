// Construction hero: one project, from the estimate to the handover, as a cutaway site on a floating base.
//
// mountSite(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// PRJ-00001 Cyberjaya Commercial Tower, on the suite's demo structure:
//   p 0    estimate EST/00001: BOQ sections Civil Works and Finishing Works, total against the budget, approved
//   p .25  tender TND-00001: approved estimate, SST registration no., company details, experience, documents; admin review; won
//   p .5   execution: SITE-00001 Block 1, Foundation, Superstructure, Finishing roll up into the project %
//   p .75  progress bill RA/00001: BOQ claim, 5% retention, advance recovery, certified and invoiced
//   p 1    handover HND-00001 at 100%: the contract closes and the project is Completed
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountSite(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const inr = (n) => Math.round(n).toLocaleString('en-MY');

  let W = el.clientWidth || 900, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  // a software rasteriser (no GPU) gets a lighter path: 1x pixels, no MSAA or shadows, fewer frames
  let soft = false;
  try {
    const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
    soft = /swiftshader|llvmpipe|software|softpipe/i.test(String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)));
  } catch (e) { soft = false; }
  const PR = soft ? 1 : Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = !narrow && !soft; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);
  const isGL2 = renderer.capabilities.isWebGL2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 400);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o }));
  const glow = (color, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false, ...o }));
  const mesh = (geo, mat, parent = scene, shadow = true) => { const m = new THREE.Mesh(keep(geo), mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 12, shadow = true) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const P = { ink: 0x141e2d, ink2: 0x22303f, ink3: 0x22303f, text: 0x575757, muted: 0x99a8b3, line: 0xe8e4da, bg: 0xf6f3eb, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d };
  const FONT = '"Work Sans", Work Sans, system-ui, sans-serif';
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // ---- sky: a bright working day that warms towards the handover ----------------------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 top = mix(vec3(.72,.80,.89), vec3(.78,.72,.84), uT);
        vec3 hor = mix(vec3(.894,.929,.961), vec3(.95,.91,.94), uT);
        vec3 c = mix(hor, top, smoothstep(-.02, .7, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(.55,.32,-.75)))), 10.);
        c += vec3(1.,.93,.97) * sun * (.35 + uT * .35);
        c = mix(c, vec3(.84,.878,.925), smoothstep(-.02,-.4,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(170, 40, 20)), skyMat));
  scene.fog = new THREE.FogExp2(0xd6e0ec, 0.0045);
  {
    const env = new THREE.Scene(); env.background = new THREE.Color(0xd6e0ec);
    const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(30, 6, 0xffffff, 2.2, 0, 14, 0); panel(14, 6, 0xc9d5de, 1.6, -14, 5, -8); panel(10, 4, 0x7f9aae, 1.4, 14, 3, 8); panel(40, 4, 0x99a8b3, 1.0, 0, -2, 20);
    const pm = new THREE.PMREMGenerator(renderer); const rt = keep(pm.fromScene(env, 0.04)); scene.environment = rt.texture; pm.dispose();
    env.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---- light ---------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x64748b, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.castShadow = !narrow && !soft; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 100 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0xc9d5de, 0.5); rim.position.set(-16, 8, -18); scene.add(rim);

  // ---- the base: a slab of ground floating over the page -----------------------------
  const SW = 38, SD = 26, DEPTH = 2.4;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#5A646B', 0.12], ['#8a768a', 0.2], ['#94A0A8', 0.28], ['#68737B', 0.18], ['#B5C3CE', 0.22]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.1)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping; strata.repeat.set(3, 1);
  box(SW, DEPTH, SD, std(0xffffff, { map: strata, roughness: 0.95 }), 0, -DEPTH / 2, 0);
  {
    const pts = [V(-SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, -SD / 2)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 200, 0.05, 6, false), glow(P.plum4, 1.6), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(58, 42), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -DEPTH - 0.6;

  // ---- surfaces: verge, road, the plot -------------------------------------------------
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  const speckle = (base, dots, n, rep) => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }).t; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t; };
  plane(SW, SD, std(0xffffff, { map: speckle('#c3cddb', ['rgba(127, 154, 174,.25)', 'rgba(255,255,255,.5)', 'rgba(153, 168, 179,.2)'], 2400, [8, 6]), roughness: 0.95 }), 0, 0, 0.001);
  const soil = std(0xffffff, { map: speckle('#94A0A8', ['rgba(62, 90, 110,.25)', 'rgba(255,255,255,.35)', 'rgba(30, 41, 59,.12)'], 3000, [7, 5]), roughness: 1 });
  plane(33, 18.6, soil, 0, -1.6, 0.008);
  const asphalt = std(0x3a3d46, { roughness: 0.9 });
  plane(SW, 2.8, asphalt, 0, 10.9, 0.012);
  const lineMat = glow(P.soft, 0.95);
  for (let i = 0; i < 10; i++) { box(1.2, 0.01, 0.08, lineMat, -16.8 + i * 3.7, 0.026, 10.9, scene, false); }
  // a gravel access way from the gate to the yard
  plane(4.2, 6.4, std(0xb6c0ce, { roughness: 1 }), 9.4, 5.2, 0.012);

  // ---- hoarding: plum panels with a white band, a gate on the road side ----------------
  const hoardTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#54768E'; g.fillRect(0, 0, w, h); g.fillStyle = '#F6F3EB'; g.fillRect(0, 10, w, 16); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(20, 30, 45,.18)'; g.fillRect(x, 0, 3, h); } }).t;
  hoardTex.wrapS = THREE.RepeatWrapping;
  const hoard = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0); const t = hoardTex.clone(); keep(t); t.needsUpdate = true; t.repeat.set(len / 4, 1);
    const m = box(len, 1.15, 0.08, std(0xffffff, { map: t, roughness: 0.6 }), (x0 + x1) / 2, 0.575, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); return m;
  };
  const FX0 = -16.6, FX1 = 16.6, FZ0 = -10.6, FZ1 = 8.4, GATE0 = 7.2, GATE1 = 11.6;
  hoard(FX0, FZ0, FX1, FZ0); hoard(FX0, FZ0, FX0, FZ1); hoard(FX1, FZ0, FX1, FZ1);
  hoard(FX0, FZ1, GATE0, FZ1); hoard(GATE1, FZ1, FX1, FZ1);
  const steel = std(0x9aa3b1, { metalness: 0.6, roughness: 0.35 });
  [GATE0, GATE1].forEach((x) => box(0.18, 1.7, 0.18, steel, x, 0.85, FZ1));
  const gateL = new THREE.Group(); gateL.position.set(GATE0, 0, FZ1); scene.add(gateL);
  const gateR = new THREE.Group(); gateR.position.set(GATE1, 0, FZ1); scene.add(gateR);
  const gateMat = std(P.plum6, { roughness: 0.5, metalness: 0.2 });
  box(2.15, 1.1, 0.06, gateMat, 1.1, 0.6, 0, gateL); box(2.15, 1.1, 0.06, gateMat, -1.1, 0.6, 0, gateR);

  // ---- trees outside the hoarding ---------------------------------------------------------
  const leafMat = std(0x7a868f, { roughness: 0.9, flatShading: true }), trunkMat = std(0x3d454a, { roughness: 1 });
  const tree = (x, z, s = 1) => { cyl(0.09 * s, 0.12 * s, 1.1 * s, trunkMat, x, 0.55 * s, z, scene, 6); const c = mesh(new THREE.IcosahedronGeometry(0.85 * s, 0), leafMat); c.position.set(x, 1.55 * s, z); c.rotation.y = x; };
  [[-18, -12], [-15.4, -12.2], [17.8, -12], [-18.1, 4], [18.1, -3], [18.1, 6.2], [-12, 9.6], [-7.6, 9.6], [-3.2, 9.6], [1.4, 9.6], [15.2, 9.6]].forEach(([x, z], i) => tree(x, z, 0.75 + (i % 3) * 0.12));

  // ---- people: the crew in plum vests, hard hats ---------------------------------------------
  const vestM = std(P.plum, { roughness: 0.7 }), skinM = std(0xd8b9a8, { roughness: 0.8 }), legM = std(0x22303f, { roughness: 0.9 });
  const hatWhite = std(0xf6f3eb, { roughness: 0.35 }), hatPlum = std(P.plum4, { roughness: 0.35 });
  const person = (x, z, ry = 0, hat = hatWhite) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    [-0.09, 0.09].forEach((o) => box(0.11, 0.62, 0.13, legM, 0, 0.31, o, g));
    const body = mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 8), vestM, g); body.position.y = 0.95;
    const head = mesh(new THREE.SphereGeometry(0.15, 12, 8), skinM, g); head.position.y = 1.5;
    const h = mesh(new THREE.SphereGeometry(0.18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hat, g); h.position.y = 1.56;
    box(0.42, 0.02, 0.42, hat, 0, 1.56, 0, g);
    const arm = (o) => { const a = new THREE.Group(); a.position.set(0, 1.2, o); g.add(a); const m = mesh(new THREE.CapsuleGeometry(0.06, 0.42, 3, 6), vestM, a); m.position.y = -0.24; return a; };
    return { g, armL: arm(0.27), armR: arm(-0.27) };
  };

  // ---- the site office (portacabins) with the project board -----------------------------------
  const cabinMat = std(0xf6f3eb, { roughness: 0.6 }), cabinTrim = std(P.plum, { roughness: 0.4, metalness: 0.2 });
  const winMat = std(0x2b2f38, { roughness: 0.15, metalness: 0.6 });
  const OX = -12.2, OZ = -6.6;
  const cabin = (x, y, z) => {
    box(4.4, 2.2, 2.3, cabinMat, x, y + 1.1, z); box(4.5, 0.14, 2.4, cabinTrim, x, y + 2.25, z); box(4.5, 0.14, 2.4, cabinTrim, x, y + 0.07, z);
    [-1.3, 0, 1.3].forEach((dx) => box(0.9, 0.7, 0.04, winMat, x + dx, y + 1.3, z + 1.17, scene, false));
  };
  cabin(OX, 0, OZ); cabin(OX, 2.3, OZ - 0.2);
  box(0.9, 1.6, 0.04, std(P.plum6, { roughness: 0.5 }), OX + 1.9, 0.8, OZ + 1.17, scene, false);
  // stair to the upper cabin
  for (let i = 0; i < 8; i++) { box(0.9, 0.08, 0.32, steel, OX - 2.7, 0.3 + i * 0.29, OZ + 0.9 - i * 0.26); }
  const signPlane = (w, h, draw, x, y, z, ry = 0, k = 140) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k), draw);
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, toneMapped: false, depthWrite: false })), scene, false);
    m.position.set(x, y, z); m.rotation.y = ry; return { m, t };
  };
  signPlane(4.2, 0.34, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `800 ${Math.round(h * 0.58)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SITE OFFICE · PRJ-00001', w / 2, h / 2 + 2); }, OX, 4.85, OZ + 0.97, 0, 160);
  // the project board by the gate
  [12.6, 15.4].forEach((x) => box(0.12, 3.2, 0.12, steel, x, 1.6, 7.6));
  signPlane(3.0, 1.7, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#54768E'; g.fillRect(0, 0, w, 58);
    g.fillStyle = '#fff'; g.font = `800 30px ${FONT}`; g.textAlign = 'left'; g.fillText('PRJ-00001 · COMMERCIAL', 22, 40);
    g.fillStyle = '#141E2D'; g.font = `800 44px ${FONT}`; g.fillText('Cyberjaya', 22, 116); g.fillText('Commercial Tower', 22, 164);
    g.fillStyle = '#99A8B3'; g.font = `600 22px Work Sans, sans-serif`; g.fillText('Block 1 · Foundation, Superstructure, Finishing', 22, 206);
    g.fillStyle = '#7F9AAE'; g.fillRect(22, 222, w - 44, 4);
  }, 14.0, 2.4, 7.68, 0, 140);

  // ---- the tower: a frame that rises floor by floor, then its facade ---------------------------
  const BX = -2.2, BZ = -3.6, BW = 8.4, BD = 6.2, FH = 1.18, NF = 6;
  const concrete = std(0xd6d9de, { roughness: 0.85 });
  const concreteDark = std(0xa9aeb8, { roughness: 0.9 });
  const raft = box(BW + 0.8, 0.3, BD + 0.8, concreteDark, BX, 0.15, BZ);
  const colXs = [-BW / 2 + 0.2, -BW / 6, BW / 6, BW / 2 - 0.2], colZs = [-BD / 2 + 0.2, 0, BD / 2 - 0.2];
  const floors = [];
  const facadeTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#3c3f4a'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(201, 213, 222,.35)'; g.fillRect(x + 6, 14, 52, h - 40); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 6, 14, 20, h - 40); }
    g.fillStyle = '#E8E4DA'; g.fillRect(0, h - 22, w, 22);
  }).t;
  facadeTex.wrapS = THREE.RepeatWrapping;
  const litTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { if ((x / 64) % 3 !== 1) { g.fillStyle = '#F8FAFB'; g.fillRect(x + 6, 14, 52, h - 40); } } }).t;
  litTex.wrapS = THREE.RepeatWrapping;
  for (let i = 0; i < NF; i++) {
    const y0 = 0.3 + i * FH;
    const g = new THREE.Group(); g.position.y = y0; scene.add(g);
    const cols = new THREE.Group(); g.add(cols);
    colXs.forEach((x) => colZs.forEach((z) => box(0.32, FH, 0.32, concrete, BX + x, FH / 2, BZ + z, cols)));
    const slab = box(BW + 0.2, 0.18, BD + 0.2, concrete, BX, FH - 0.09, BZ, g);
    // facade panels on the four sides
    const fac = new THREE.Group(); g.add(fac);
    const side = (w, x, z, ry) => {
      const t = facadeTex.clone(); keep(t); t.needsUpdate = true; t.repeat.set(w / 2.1, 1);
      const lt = litTex.clone(); keep(lt); lt.needsUpdate = true; lt.repeat.set(w / 2.1, 1);
      const m = mesh(new THREE.PlaneGeometry(w, FH - 0.12), keep(new THREE.MeshStandardMaterial({ map: t, emissiveMap: lt, emissive: C(0xf6f8fa), emissiveIntensity: 0, roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide })), fac, false);
      m.position.set(x, (FH - 0.12) / 2, z); m.rotation.y = ry; m.castShadow = true; return m;
    };
    const panels = [side(BW + 0.2, BX, BZ + BD / 2 + 0.11, 0), side(BW + 0.2, BX, BZ - BD / 2 - 0.11, Math.PI), side(BD + 0.2, BX + BW / 2 + 0.11, BZ, Math.PI / 2), side(BD + 0.2, BX - BW / 2 - 0.11, BZ, -Math.PI / 2)];
    floors.push({ g, cols, slab, fac, panels });
  }
  // roof parapet and the plant room
  const roof = new THREE.Group(); roof.position.y = 0.3 + NF * FH; scene.add(roof);
  box(BW + 0.3, 0.32, 0.16, concrete, BX, 0.16, BZ + BD / 2 + 0.05, roof); box(BW + 0.3, 0.32, 0.16, concrete, BX, 0.16, BZ - BD / 2 - 0.05, roof);
  box(0.16, 0.32, BD + 0.3, concrete, BX + BW / 2 + 0.05, 0.16, BZ, roof); box(0.16, 0.32, BD + 0.3, concrete, BX - BW / 2 - 0.05, 0.16, BZ, roof);
  box(2.4, 0.9, 1.8, std(P.plum6, { roughness: 0.5 }), BX - 1.6, 0.45, BZ - 0.8, roof);
  const roofSign = signPlane(7.0, 0.55, (g, w, h) => { g.clearRect(0, 0, w, h); rr(g, 2, 2, w - 4, h - 4, 10); g.fillStyle = '#3E5A6E'; g.fill(); g.fillStyle = '#F8FAFB'; g.font = `800 ${Math.round(h * 0.62)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CYBERJAYA COMMERCIAL TOWER', w / 2, h / 2 + 2); }, BX, 0.3 + NF * FH + 0.62, BZ + BD / 2 + 0.2, 0, 150);
  roofSign.m.material.opacity = 0;

  // the planned building as a glowing wireframe: what the estimate measures
  const ghost = new THREE.Group(); scene.add(ghost);
  const ghostMat = keep(new THREE.LineBasicMaterial({ color: C(P.plum4).multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  for (let i = 0; i < NF; i++) {
    const e = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.BoxGeometry(BW, FH, BD)))), ghostMat);
    e.position.set(BX, 0.3 + i * FH + FH / 2, BZ); ghost.add(e);
  }
  // survey stakes and string lines around the footprint
  const stakes = new THREE.Group(); scene.add(stakes);
  const stakeM = std(0xf6f3eb, { roughness: 0.6 }), flagM = std(P.plum4, { roughness: 0.6, side: THREE.DoubleSide });
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
    const x = BX + sx * (BW / 2 + 0.7), z = BZ + sz * (BD / 2 + 0.7);
    box(0.08, 0.9, 0.08, stakeM, x, 0.45, z, stakes); const f = mesh(new THREE.PlaneGeometry(0.34, 0.22), flagM, stakes); f.position.set(x + 0.17, 0.78, z);
  });
  const stringMat = keep(new THREE.LineBasicMaterial({ color: C(P.plum4).multiplyScalar(1.6), transparent: true, opacity: 0, toneMapped: false }));
  {
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([sx, sz]) => V(BX + sx * (BW / 2 + 0.7), 0.6, BZ + sz * (BD / 2 + 0.7)));
    const geo = keep(new THREE.BufferGeometry().setFromPoints(pts)); scene.add(new THREE.Line(geo, stringMat));
  }
  // the scaffold on the road-facing side, while the frame and facade go up
  const scaffold = new THREE.Group(); scene.add(scaffold);
  const scafM = std(0xb0b6c0, { metalness: 0.6, roughness: 0.4 });
  const SZ = BZ + BD / 2 + 0.75;
  for (let i = 0; i <= 8; i++) { cyl(0.04, 0.04, NF * FH + 0.6, scafM, BX - BW / 2 + i * (BW / 8), (NF * FH + 0.6) / 2, SZ, scaffold, 6); }
  for (let j = 1; j <= NF; j++) { const m = box(BW, 0.05, 0.05, scafM, BX, 0.3 + j * FH, SZ, scaffold); m.castShadow = false; box(BW, 0.04, 0.5, std(0x8a768a, { roughness: 0.9 }), BX, 0.3 + j * FH - 0.04, SZ - 0.26, scaffold); }

  // ---- the tower crane: a plum lattice, a slewing jib, a hook that carries loads -----------------
  const latTex = canvasTex(64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#54768E'; g.lineWidth = 7;
    g.strokeRect(4, -4, w - 8, h + 8);
    for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(4, y); g.lineTo(w - 4, y + 64); g.moveTo(w - 4, y); g.lineTo(4, y + 64); g.stroke(); g.beginPath(); g.moveTo(4, y); g.lineTo(w - 4, y); g.stroke(); }
  }).t;
  const latTexH = canvasTex(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#54768E'; g.lineWidth = 7;
    g.strokeRect(-4, 4, w + 8, h - 8);
    for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 64, h - 4); g.moveTo(x, h - 4); g.lineTo(x + 64, 4); g.moveTo(x, 4); g.lineTo(x, h - 4); g.stroke(); }
  }).t;
  const latMatH = (rep) => { const t = latTexH.clone(); keep(t); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(rep, 1); return keep(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 })); };
  const latMat = (rep) => { const t = latTex.clone(); keep(t); t.needsUpdate = true; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, rep); return keep(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 })); };
  const CX = 6.6, CZ = -6.2, MH = 10.8;
  box(1.6, 0.4, 1.6, concreteDark, CX, 0.2, CZ);
  box(0.9, MH, 0.9, latMat(MH / 0.9), CX, MH / 2 + 0.4, CZ);
  const slew = new THREE.Group(); slew.position.set(CX, MH + 0.4, CZ); scene.add(slew);
  const craneM = std(P.plum, { roughness: 0.45, metalness: 0.3 });
  box(1.1, 0.7, 1.1, craneM, 0, 0.35, 0, slew); // slewing unit + cab
  box(0.8, 0.6, 0.7, std(0xf6f3eb, { roughness: 0.4 }), 0.55, 0.3, 0.72, slew);
  box(0.6, 1.6, 0.6, latMat(2), 0, 1.5, 0, slew); // apex
  const JL = 13.5, CJ = 4.4;
  box(JL, 0.6, 0.6, latMatH(JL / 0.6), JL / 2, 0.9, 0, slew);
  box(CJ, 0.5, 0.7, craneM, -CJ / 2, 0.9, 0, slew);
  box(1.2, 1.0, 0.9, concreteDark, -CJ + 0.7, 0.4, 0, slew); // counterweight
  const tieM = keep(new THREE.LineBasicMaterial({ color: 0x3e5a6e }));
  slew.add(new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints([V(0, 2.3, 0), V(JL * 0.7, 1.15, 0), V(0, 2.3, 0), V(-CJ + 0.4, 1.15, 0)])), tieM));
  const trolley = box(0.6, 0.25, 0.6, std(0x22303f, { roughness: 0.5 }), 6, 0.5, 0, slew);
  const cableGeo = keep(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, -1, 0)]));
  const cable = new THREE.Line(cableGeo, keep(new THREE.LineBasicMaterial({ color: 0x22303f }))); slew.add(cable);
  const hook = new THREE.Group(); slew.add(hook);
  box(0.3, 0.3, 0.3, std(P.plum4, { roughness: 0.4, metalness: 0.4 }), 0, 0, 0, hook);
  const load = new THREE.Group(); load.position.y = -0.55; hook.add(load);
  box(1.4, 0.16, 1.0, std(0x8a768a, { roughness: 0.9 }), 0, -0.2, 0, load); // pallet
  for (let i = 0; i < 6; i++) { cyl(0.05, 0.05, 1.3, std(0x99a8b3, { metalness: 0.7, roughness: 0.4 }), 0, 0, -0.4 + i * 0.16, load, 6).rotation.z = Math.PI / 2; } // rebar bundle
  const tipLight = box(0.14, 0.14, 0.14, glow(P.plum2, 3), JL - 0.2, 1.3, 0, slew, false);

  // ---- the yard: pallets, cement, rebar; a delivery truck and the concrete mixer ----------------
  const palletM = std(0x8a768a, { roughness: 0.9 }), brickM = std(0xa8726a, { roughness: 0.85 }), bagM = std(0xe8e4da, { roughness: 0.9 });
  const stackBricks = (x, z) => { box(1.2, 0.14, 1.0, palletM, x, 0.07, z); box(1.1, 0.6, 0.9, brickM, x, 0.44, z); };
  const stackBags = (x, z) => { box(1.2, 0.14, 1.0, palletM, x, 0.07, z); for (let k = 0; k < 3; k++) { box(1.1, 0.18, 0.9, bagM, x, 0.24 + k * 0.19, z); } };
  stackBricks(11.6, 0.6); stackBricks(13.2, 0.6); stackBags(14.8, 0.6); stackBags(11.6, -1.3);
  for (let i = 0; i < 6; i++) { cyl(0.05, 0.05, 3.2, std(0x99a8b3, { metalness: 0.7, roughness: 0.4 }), 13.9, 0.1 + (i % 2) * 0.1, -1.6 + i * 0.12, scene, 6).rotation.z = Math.PI / 2; }
  // the truck: cab + flatbed with two pallets that land in the yard
  const makeTruck = () => {
    const g = new THREE.Group(); scene.add(g);
    const body = std(P.plum6, { roughness: 0.45, metalness: 0.3 }), dark = std(0x22303f, { roughness: 0.6 });
    box(1.4, 1.3, 1.6, body, 2.0, 1.0, 0, g); box(0.06, 0.6, 1.3, winMat, 2.71, 1.25, 0, g, false);
    box(3.4, 0.18, 1.7, dark, -0.4, 0.5, 0, g);
    const cargo = new THREE.Group(); g.add(cargo); box(1.1, 0.6, 0.9, brickM, -0.9, 0.9, 0, cargo); box(1.1, 0.5, 0.9, bagM, 0.3, 0.85, 0, cargo);
    [[1.9, 0.75], [1.9, -0.75], [-1.2, 0.75], [-1.2, -0.75]].forEach(([x, z]) => { const w = cyl(0.36, 0.36, 0.26, std(0x141e2d, { roughness: 0.9 }), x, 0.36, z, g, 14); w.rotation.x = Math.PI / 2; });
    return { g, cargo };
  };
  const truck = makeTruck();
  const truckPath = new THREE.CatmullRomCurve3([[-22, 10.9], [-6, 10.9], [5, 10.9], [8.6, 10.2], [9.4, 8.4], [9.4, 5.6], [9.6, 3.6]].map(([x, z]) => V(x, 0, z)));
  // the concrete mixer (EQ-DEMO-01) with a turning drum
  const mixer = new THREE.Group(); mixer.position.set(4.6, 0, 1.9); mixer.rotation.y = -0.35; scene.add(mixer);
  {
    const body = std(0xf6f3eb, { roughness: 0.4 }), dark = std(0x22303f, { roughness: 0.6 });
    box(1.3, 1.25, 1.6, std(P.plum, { roughness: 0.45, metalness: 0.3 }), 1.9, 0.95, 0, mixer); box(0.06, 0.55, 1.3, winMat, 2.56, 1.2, 0, mixer, false);
    box(3.6, 0.2, 1.4, dark, -0.4, 0.48, 0, mixer);
    [[1.9, 0.7], [1.9, -0.7], [-0.6, 0.7], [-0.6, -0.7], [-1.6, 0.7], [-1.6, -0.7]].forEach(([x, z]) => { const w = cyl(0.34, 0.34, 0.24, std(0x141e2d, { roughness: 0.9 }), x, 0.34, z, mixer, 14); w.rotation.x = Math.PI / 2; });
  }
  const drumTilt = new THREE.Group(); drumTilt.position.set(-0.55, 1.42, 0); drumTilt.rotation.z = 0.32; mixer.add(drumTilt);
  const drum = new THREE.Group(); drumTilt.add(drum);
  const drumTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#E9EEF2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#54768E'; g.lineWidth = 10; for (let x = -64; x < w + 64; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, h); g.stroke(); } }).t;
  const dr = mesh(new THREE.CylinderGeometry(0.5, 0.78, 2.4, 20, 1), std(0xffffff, { map: drumTex, roughness: 0.4, metalness: 0.2 }), drum); dr.rotation.z = Math.PI / 2;
  const chute = box(1.0, 0.08, 0.3, std(0x99a8b3, { metalness: 0.6 }), -2.3, 0.95, 0, mixer); chute.rotation.z = 0.45;

  // ---- the crew ------------------------------------------------------------------------------
  const crew = [
    person(BX + 4.6, BZ + 4.4, -2.2, hatPlum), person(BX - 3.4, BZ + 4.6, 0.4), person(BX + 1.0, BZ + 4.3, 0.2),
    person(10.6, 2.6, -1.2, hatPlum), person(12.6, -0.2, 2.6), person(OX + 2.6, OZ + 2.2, 0.6, hatPlum), person(3.2, 3.0, -0.8),
  ];
  const engineer = person(OX + 3.4, OZ + 2.8, -0.4);
  const client = person(BX + 0.2, BZ + 5.6, Math.PI, hatPlum); client.g.visible = false;
  const clientB = person(BX - 0.8, BZ + 5.7, Math.PI); clientB.g.visible = false;

  // ---- holograms: estimate, tender, progress, the progress claim, the handover --------------------------
  const holo = (w, h, k = 200) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k));
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })), scene, false);
    m.userData.t = t; m.userData.state = -1; m.renderOrder = 5; return m;
  };
  const redraw = (m, state, draw) => { if (m.userData.state === state) { return; } m.userData.state = state; const { g, c, t } = m.userData.t; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, state); t.needsUpdate = true; };
  const card = (g, w, h, r = 30) => { rr(g, 6, 6, w - 12, h - 12, r); g.fillStyle = 'rgba(20, 30, 45,.92)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#C9D5DE'; g.stroke(); };
  const txt = (g, s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  const tick = (g, x, y, on) => { g.lineWidth = 4; g.strokeStyle = on ? '#8fd8a6' : 'rgba(201, 213, 222,.45)'; rr(g, x, y - 26, 32, 32, 8); g.stroke(); if (on) { g.beginPath(); g.moveTo(x + 7, y - 10); g.lineTo(x + 14, y - 3); g.lineTo(x + 26, y - 19); g.stroke(); } };
  const pill = (g, s, x, y, on, fill) => { g.font = `800 20px Work Sans, system-ui, sans-serif`; const w = g.measureText(s).width + 32; rr(g, x, y - 26, w, 36, 18); g.fillStyle = fill || (on ? '#7F9AAE' : 'rgba(255,255,255,.08)'); g.fill(); g.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,.5)'; g.textAlign = 'left'; g.fillText(s, x + 16, y - 1); return w; };
  const bar = (g, x, y, w, k) => { rr(g, x, y, w, 14, 7); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); if (k > 0.005) { rr(g, x, y, Math.max(14, w * k), 14, 7); g.fillStyle = k >= 0.999 ? '#15803d' : '#7F9AAE'; g.fill(); } };
  const F = (wt, px) => `${wt} ${px}px Work Sans, system-ui, sans-serif`, G = (wt, px) => `${wt} ${px}px ${FONT}`;

  // 1. the estimate: two BOQ sections, four lines, a total against the budget
  const BOQ = [['Civil Works', [['CIVIL-01', 'Earthwork', 180, 'cu m', 45], ['CIVIL-02', 'Concrete Works', 240, 'cu m', 75]]], ['Finishing Works', [['FINISH-01', 'Tiling', 310, 'sq m', 50], ['FINISH-02', 'Painting', 220, 'sq m', 40]]]];
  const BUDGET = 55000, EST_TOTAL = 50400;
  const estHolo = holo(3.7, 4.1, 190);
  estHolo.position.set(-11.5, 6.2, 4.0); estHolo.scale.setScalar(1.75);
  const drawEst = (g, w, h, n) => {
    card(g, w, h); txt(g, 'ESTIMATE · EST/00001', 36, 60, F(800, 27), '#C9D5DE'); txt(g, 'REV 0', w - 36, 60, F(800, 22), 'rgba(201, 213, 222,.7)', 'right');
    txt(g, 'PRJ-00001 · Cyberjaya Commercial Tower', 36, 98, F(600, 21), 'rgba(255,255,255,.7)');
    let y = 146, k = 0, sum = 0;
    BOQ.forEach(([sec, lines]) => {
      txt(g, sec.toUpperCase(), 36, y, F(800, 20), '#7F9AAE'); y += 40;
      lines.forEach(([code, d, q, u, r]) => {
        const on = n > k; const amt = q * r; if (on) { sum += amt; }
        txt(g, code, 36, y, G(700, 21), on ? '#ffffff' : 'rgba(255,255,255,.35)');
        txt(g, d, 170, y, F(600, 21), on ? '#ffffff' : 'rgba(255,255,255,.35)');
        txt(g, `${q} ${u} × RM${inr(r)}`, 170, y + 26, F(500, 18), on ? 'rgba(201, 213, 222,.85)' : 'rgba(255,255,255,.25)');
        txt(g, on ? `RM${inr(amt)}` : '·', w - 36, y + 12, G(700, 23), on ? '#ffffff' : 'rgba(255,255,255,.3)', 'right');
        y += 66; k += 1;
      });
    });
    g.fillStyle = 'rgba(201, 213, 222,.3)'; g.fillRect(36, y - 18, w - 72, 2);
    txt(g, 'Total', 36, y + 22, F(700, 22), '#C9D5DE'); txt(g, `RM${inr(sum)}`, w - 36, y + 24, G(800, 32), '#ffffff', 'right');
    txt(g, `Project budget RM${inr(BUDGET)}`, 36, y + 62, F(600, 19), 'rgba(255,255,255,.62)');
    txt(g, n >= 4 ? 'Within budget' : 'Measuring', w - 36, y + 62, F(700, 19), n >= 4 ? '#8fd8a6' : 'rgba(201, 213, 222,.7)', 'right');
    pill(g, 'Draft', 36, y + 116, n < 5); pill(g, n >= 5 ? '✓ Approved · locked' : 'Approved', 150, y + 116, n >= 5, n >= 5 ? '#15803d' : null);
  };
  // 2. the tender pack: the review checklist, then the states
  const TCK = [['Approved estimate', 'EST/00001 · RM50,400'], ['SST registration no.', 'From the company profile'], ['Company details', 'Submitting company profile'], ['Previous project experience', 'Completed works'], ['Supporting documentation', '3 tender documents']];
  const T_STATES = ['Draft', 'Pending Admin Review', 'Submitted', 'Tender Won'];
  const tndHolo = holo(3.4, 3.9, 190);
  tndHolo.position.set(-16.2, 5.0, -2.6); tndHolo.scale.setScalar(1.05);
  const drawTnd = (g, w, h, n) => {
    card(g, w, h); txt(g, 'TENDER · TND-00001', 36, 60, F(800, 27), '#C9D5DE');
    txt(g, 'Cyberjaya Commercial Tower Tender Package', 36, 98, F(600, 19), 'rgba(255,255,255,.7)');
    TCK.forEach(([a, b], i) => { const on = n > i; tick(g, 36, 160 + i * 64, on); txt(g, a, 84, 152 + i * 64, F(700, 21), on ? '#ffffff' : 'rgba(255,255,255,.5)'); txt(g, b, 84, 177 + i * 64, F(500, 17), on ? 'rgba(201, 213, 222,.85)' : 'rgba(255,255,255,.3)'); });
    const st = n < 5 ? 0 : n - 5 + 1; // 0 draft, 1 pending, 2 submitted, 3 won
    let x = 36, y = 500;
    T_STATES.forEach((s, i) => { if (x + g.measureText(s).width + 60 > w - 30) { x = 36; y += 50; } x += pill(g, i === 3 && st >= 3 ? '✓ ' + s : s, x, y, st === i, st === i && i === 3 ? '#15803d' : null) + 10; });
    txt(g, st >= 3 ? 'Contract CTR/00001 ready to create' : st >= 2 ? 'Approved by a Construction Manager' : st >= 1 ? 'Locked while under review' : 'Checked before it can go for review', 36, h - 40, F(600, 19), st >= 3 ? '#8fd8a6' : 'rgba(201, 213, 222,.75)');
  };
  // 3. progress: activities roll up into phases, the site and the project
  const progHolo = holo(3.3, 3.1, 190);
  progHolo.position.set(-10.6, 7.4, 2.0); progHolo.scale.setScalar(1.3);
  const drawProg = (g, w, h, st) => {
    const [fd, su, fi] = st; const site = (fd + su + fi) / 3;
    card(g, w, h); txt(g, 'PROGRESS · SITE-00001', 36, 60, F(800, 27), '#C9D5DE'); txt(g, 'Block 1', w - 36, 60, F(700, 21), 'rgba(201, 213, 222,.7)', 'right');
    [['Foundation', fd], ['Superstructure', su], ['Finishing', fi]].forEach(([n, v], i) => {
      const y = 126 + i * 82; txt(g, n, 36, y, F(700, 22), '#ffffff'); txt(g, `${Math.round(v)}%`, w - 36, y, G(800, 24), v >= 99.5 ? '#8fd8a6' : '#C9D5DE', 'right');
      txt(g, 'Excavation · Concreting · Brickwork', 36, y + 26, F(500, 16), 'rgba(255,255,255,.45)'); bar(g, 36, y + 38, w - 72, v / 100);
    });
    g.fillStyle = 'rgba(201, 213, 222,.3)'; g.fillRect(36, 384, w - 72, 2);
    txt(g, 'Site = average of its phases', 36, 424, F(600, 19), 'rgba(255,255,255,.6)');
    txt(g, `${Math.round(site)}%`, w - 36, 440, G(800, 44), '#ffffff', 'right');
    txt(g, 'Project PRJ-00001', 36, 452, F(700, 19), '#C9D5DE');
    txt(g, site >= 99.5 ? 'Ready for handover' : 'Lifecycle: Execution', 36, h - 40, F(600, 19), site >= 99.5 ? '#8fd8a6' : 'rgba(201, 213, 222,.75)');
  };
  // 4. the progress bill: claim lines, retention, recovery, net
  const RA = [['CIVIL-01 Earthwork', 120, 45], ['CIVIL-02 Concrete Works', 60, 75]];
  const raHolo = holo(3.5, 3.9, 190);
  raHolo.position.set(-10.4, 6.6, 3.2); raHolo.scale.setScalar(1.3);
  const drawRa = (g, w, h, st) => {
    card(g, w, h); txt(g, 'PROGRESS BILL · RA/00001', 36, 60, F(800, 27), '#C9D5DE');
    txt(g, 'CTR/00001 · BOQ / Measurement', 36, 98, F(600, 19), 'rgba(255,255,255,.7)');
    let y = 150, gross = 0;
    RA.forEach(([d, q, r]) => { gross += q * r; txt(g, d, 36, y, F(700, 21), '#ffffff'); txt(g, `${q} this period × RM${inr(r)}`, 36, y + 26, F(500, 17), 'rgba(201, 213, 222,.8)'); txt(g, `RM${inr(q * r)}`, w - 36, y + 12, G(700, 22), '#ffffff', 'right'); y += 70; });
    const ret = gross * 0.05, adv = 990, net = gross - ret - adv;
    const row = (a, b, col) => { txt(g, a, 36, y, F(600, 20), 'rgba(255,255,255,.75)'); txt(g, b, w - 36, y, G(700, 22), col || '#ffffff', 'right'); y += 40; };
    g.fillStyle = 'rgba(201, 213, 222,.3)'; g.fillRect(36, y - 22, w - 72, 2); y += 14;
    row('Gross amount', `RM${inr(gross)}`); row('Retention 5%', `−RM${inr(ret)}`, '#C9D5DE'); row('Advance recovery', `−RM${inr(adv)}`, '#C9D5DE');
    txt(g, 'Net payable', 36, y + 14, F(800, 22), '#ffffff'); txt(g, `RM${inr(net)}`, w - 36, y + 16, G(800, 34), '#ffffff', 'right');
    y += 66;
    let x = 36; ['Draft', 'Certified', 'Invoiced'].forEach((s, i) => { x += pill(g, s, x, y, i === st, i === st && i === 2 ? '#15803d' : null) + 10; });
    txt(g, st >= 2 ? 'Customer invoice posted, linked to the project' : st >= 1 ? 'Lifecycle: Financial Tracking' : 'Previously invoiced qty filled in', 36, h - 40, F(600, 18), st >= 2 ? '#8fd8a6' : 'rgba(201, 213, 222,.75)');
  };
  // 5. the handover
  const hoHolo = holo(3.3, 3.3, 190);
  hoHolo.position.set(-10.8, 6.6, 2.4); hoHolo.scale.setScalar(1.3);
  const HO = [['Project progress 100%', 'Sites, phases and activities complete'], ['Handover HND-00001 completed', 'Customer representative signed'], ['Contract CTR/00001 closed', 'Closing completes the project'], ['Defects liability 12 months', 'From the handover date']];
  const drawHo = (g, w, h, n) => {
    card(g, w, h); txt(g, 'HANDOVER · HND-00001', 36, 60, F(800, 27), '#C9D5DE');
    HO.forEach(([a, b], i) => { const on = n > i; tick(g, 36, 136 + i * 76, on); txt(g, a, 84, 128 + i * 76, F(700, 22), on ? '#ffffff' : 'rgba(255,255,255,.5)'); txt(g, b, 84, 154 + i * 76, F(500, 17), on ? 'rgba(201, 213, 222,.85)' : 'rgba(255,255,255,.3)'); });
    if (n >= 4) { rr(g, 36, h - 120, w - 72, 62, 31); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ LIFECYCLE: COMPLETED', w / 2, h - 78, G(800, 25), '#ffffff', 'center'); }
  };

  // a burst of confetti-like plum chips on the handover (capped)
  const CONF = narrow ? 40 : 90;
  const confPos = new Float32Array(CONF * 3), confSeed = new Float32Array(CONF * 3);
  for (let i = 0; i < CONF; i++) { confSeed[i * 3] = (Math.random() - 0.5) * 9; confSeed[i * 3 + 1] = Math.random(); confSeed[i * 3 + 2] = (Math.random() - 0.5) * 4; }
  const confGeo = keep(new THREE.BufferGeometry()); confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
  const confMat = keep(new THREE.PointsMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(2.4), size: 0.22, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  const conf = new THREE.Points(confGeo, confMat); conf.frustumCulled = false; scene.add(conf);

  // ---- bloom (sanitised), as on the other pages ----------------------------------------
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))); const quadScene = new THREE.Scene(); quadScene.add(quad);
  const rtType = isGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
  let rtMain, rtA, rtB, rtC, rtD;
  const sizeRTs = () => {
    const w = Math.max(2, Math.floor(W * PR)), h = Math.max(2, Math.floor(H * PR));
    [rtMain, rtA, rtB, rtC, rtD].forEach((r) => r && r.dispose());
    rtMain = new THREE.WebGLRenderTarget(w, h, { type: rtType, samples: isGL2 && !soft ? 4 : 0 });
    const small = (d) => new THREE.WebGLRenderTarget(Math.max(1, w >> d), Math.max(1, h >> d), { type: rtType, depthBuffer: false });
    rtA = small(1); rtB = small(1); rtC = small(2); rtD = small(2);
  };
  sizeRTs();
  const SAN = 'vec3 safe(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 24.); }';
  const vsQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const brightM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.7, 3.0, l), 1.); }` }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }` }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .45 + safe(texture2D(tB2, vUv).rgb) * .65;
        float v = smoothstep(1.35, .4, length(vUv - .5) * 1.5); c *= mix(.86, 1., v); gl_FragColor = vec4(c, 1.);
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
    } catch (e) { bloomOK = false; console.warn('[construction3d] bloom disabled', e); }
  };

  // ---- camera: five shots -----------------------------------------------------------------
  const SHOTS = [
    { t: V(1.5, 1.0, -0.5), d: 54, az: -14, el: 34 },
    { t: V(-9.5, 2.4, -3.6), d: 23, az: -24, el: 18 },
    { t: V(1.0, 4.4, -2.2), d: 33, az: 20, el: 18 },
    { t: V(3.0, 3.8, -0.8), d: 32, az: 36, el: 22 },
    { t: V(-1.0, 4.2, -2.6), d: 35, az: -10, el: 13 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // crane targets in the slewing frame: the yard and the top of the frame
  const YARD = V(11.6, 0.9, 0.6);
  const slewTo = (pt) => { const dx = pt.x - CX, dz = pt.z - CZ; return { ang: Math.atan2(-dz, dx), r: clamp(Math.hypot(dx, dz), 2.2, JL - 0.6) }; };
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) { d -= Math.PI * 2; } while (d < -Math.PI) { d += Math.PI * 2; } return d; };

  let first = true, alive = true, active = true, lastP = -1, simT = 0, lastDraw = 0;
  const clock = new THREE.Clock();
  const tmpV = V(0, 0, 0);
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    if (soft && !first) { const now = performance.now(); if (now - lastDraw < 110) { return; } lastDraw = now; }
    const dt = Math.min(0.05, clock.getDelta());
    const p = Math.min(1, Math.max(0, opts.getProgress ? opts.getProgress() : 0));
    if (opts.reduced && !first && Math.abs(p - lastP) < 1e-4) { return; }
    lastP = p; if (!opts.reduced) { simT += dt; }
    const t = opts.reduced ? 4 : simT;
    const still = opts.reduced ? 0 : 1;
    const wide = W / H > 0.9 ? 1 : 0;

    // a bright working day that warms at the end
    const tod = ss(0.55, 1.0, p);
    skyMat.uniforms.uT.value = tod;
    const sunA = lerp(1.0, 2.2, tod);
    sun.position.set(Math.cos(sunA) * 26, Math.max(8, Math.sin(sunA) * 26), 14);
    sun.color.set(p > 0.8 ? 0xf5f8fa : 0xffffff);
    sun.intensity = lerp(2.3, 1.9, tod);

    // phases: Foundation, Superstructure, Finishing (each the average of its activities)
    const fd = ss(0.42, 0.49, p) * 100, su = ss(0.47, 0.66, p) * 100, fi = ss(0.64, 0.88, p) * 100;
    const siteProg = (fd + su + fi) / 3;

    // 1. the estimate: the planned building as a wireframe, staked out
    const ghostK = ss(0.02, 0.1, p) * (1 - ss(0.56, 0.68, p));
    ghostMat.opacity = ghostK * (0.65 + 0.25 * Math.sin(t * 2) * still);
    stringMat.opacity = ss(0.03, 0.09, p) * (1 - ss(0.44, 0.48, p));
    stakes.visible = p < 0.48;
    const estK = ss(0.035, 0.075, p) * (1 - ss(0.18, 0.22, p));
    const estN = p < 0.07 ? 0 : Math.min(5, 1 + Math.floor(ss(0.08, 0.17, p) * 4.99));
    redraw(estHolo, estN, drawEst);
    estHolo.material.opacity = estK * wide; estHolo.lookAt(camera.position);
    estHolo.position.y = 6.2 + (1 - ss(0.035, 0.08, p)) * -1.0 + Math.sin(t * 1.1) * 0.05 * still;

    // 2. the tender: the checklist, review, submitted, won; the gate opens
    const tndK = ss(0.21, 0.25, p) * (1 - ss(0.39, 0.43, p));
    const tndN = p < 0.24 ? 0 : Math.min(8, Math.floor(ss(0.245, 0.37, p) * 8.99));
    redraw(tndHolo, tndN, drawTnd);
    tndHolo.material.opacity = tndK * wide; tndHolo.lookAt(camera.position);
    const won = ss(0.36, 0.4, p);
    gateL.rotation.y = -won * 1.45; gateR.rotation.y = won * 1.45;
    engineer.armR.rotation.z = p > 0.22 && p < 0.4 ? -1.2 + Math.sin(t * 3) * 0.15 * still : -0.1;

    // 3. execution: foundation, the frame rising, materials delivered
    raft.visible = p > 0.415; raft.scale.y = Math.max(0.01, ss(0.415, 0.45, p));
    const built = ss(0.44, 0.66, p) * NF;
    const fac = ss(0.62, 0.87, p) * NF;
    floors.forEach((f, i) => {
      const k = clamp(built - i);
      f.g.visible = k > 0.01;
      f.cols.scale.y = Math.max(0.01, k); f.cols.position.y = 0;
      f.slab.visible = k > 0.85;
      const fk = clamp(fac - i);
      f.fac.visible = fk > 0.02; f.fac.scale.y = Math.max(0.01, fk);
      f.panels.forEach((m) => { m.material.emissiveIntensity = ss(0.9, 0.97, p) * 1.3; });
    });
    roof.visible = built > NF - 0.05;
    roofSign.m.material.opacity = ss(0.9, 0.95, p);
    scaffold.visible = p > 0.45 && p < 0.92;
    scaffold.scale.y = Math.max(0.05, Math.min(1, (built + 0.6) / NF));
    // the delivery
    const tk = ss(0.4, 0.5, p) * 0.999;
    truck.g.visible = p > 0.395;
    const tp = truckPath.getPointAt(tk), tg = truckPath.getTangentAt(tk);
    truck.g.position.copy(tp); truck.g.rotation.y = Math.atan2(-tg.z, tg.x);
    truck.cargo.visible = p < 0.53;
    // the mixer pours while the frame rises
    const pour = p > 0.44 && p < 0.7 ? 1 : 0.15;
    drum.rotation.x += dt * (0.6 + 3.2 * pour) * still;
    // the crane: parked until the contract, then shuttles loads from the yard to the frame top
    const topY = 0.3 + Math.max(1, built) * FH + 0.6;
    const BTOP = V(BX + 1.4, topY, BZ + 0.4);
    const ya = slewTo(YARD), ba = slewTo(BTOP);
    let ang, rad, hookY, carry;
    if (p > 0.42 && p < 0.9) {
      const cyc = still ? (t * 0.09) % 1 : 0.62;
      // 0-.2 swing to yard, .2-.35 lower/lift, .35-.6 swing to building, .6-.75 lower/lift, .75-1 back
      if (cyc < 0.2) { const k = ss(0, 0.2, cyc); ang = ba.ang + angDiff(ba.ang, ya.ang) * k; rad = lerp(ba.r, ya.r, k); hookY = MH - 2.2; carry = 0; }
      else if (cyc < 0.35) { const k = Math.sin(ss(0.2, 0.35, cyc) * Math.PI); ang = ya.ang; rad = ya.r; hookY = lerp(MH - 2.2, YARD.y + 0.7, k); carry = cyc > 0.275 ? 1 : 0; }
      else if (cyc < 0.6) { const k = ss(0.35, 0.6, cyc); ang = ya.ang + angDiff(ya.ang, ba.ang) * k; rad = lerp(ya.r, ba.r, k); hookY = MH - 2.2; carry = 1; }
      else if (cyc < 0.75) { const k = Math.sin(ss(0.6, 0.75, cyc) * Math.PI); ang = ba.ang; rad = ba.r; hookY = lerp(MH - 2.2, topY + 0.6, k); carry = cyc < 0.675 ? 1 : 0; }
      else { ang = ba.ang; rad = ba.r; hookY = MH - 2.2; carry = 0; }
    } else {
      ang = p >= 0.9 ? slewTo(V(CX - 8, 0, CZ - 6)).ang : ba.ang; rad = 4.0; hookY = MH - 1.6; carry = 0;
    }
    slew.rotation.y = ang;
    trolley.position.x = rad;
    const localHook = hookY - (MH + 0.4);
    hook.position.set(rad, localHook, 0);
    cableGeo.attributes.position.setXYZ(0, rad, 0.45, 0); cableGeo.attributes.position.setXYZ(1, rad, localHook + 0.15, 0); cableGeo.attributes.position.needsUpdate = true;
    load.visible = !!carry;
    tipLight.material.color.set(P.plum2).multiplyScalar(2 + Math.sin(t * 4) * still);
    crew.forEach((c, i) => { c.armR.rotation.z = -0.4 - Math.max(0, Math.sin(t * (2.2 + i * 0.3) + i)) * 0.9 * still * (p > 0.42 ? 1 : 0.3); });
    crew[3].g.position.x = 10.6 + Math.sin(t * 0.5) * 0.8 * still;

    // 4. the progress claim
    const raK = ss(0.66, 0.7, p) * (1 - ss(0.85, 0.89, p));
    const raSt = p < 0.73 ? 0 : p < 0.79 ? 1 : 2;
    redraw(raHolo, raSt, drawRa);
    raHolo.material.opacity = raK * wide; raHolo.lookAt(camera.position);

    // the progress hologram during execution
    const prK = ss(0.43, 0.47, p) * (1 - ss(0.63, 0.67, p));
    const pq = [Math.round(fd), Math.round(su), Math.round(fi)];
    redraw(progHolo, pq.join('|'), (g, w, h) => drawProg(g, w, h, pq));
    progHolo.material.opacity = prK * wide; progHolo.lookAt(camera.position);

    // 5. the handover: the client on site, the certificate, the lights
    const hoK = ss(0.89, 0.93, p);
    const hoN = p < 0.91 ? 0 : Math.min(4, 1 + Math.floor(ss(0.915, 0.98, p) * 3.99));
    redraw(hoHolo, hoN, drawHo);
    hoHolo.material.opacity = hoK * wide; hoHolo.lookAt(camera.position);
    client.g.visible = clientB.g.visible = p > 0.88;
    client.armR.rotation.z = p > 0.93 ? -1.3 : -0.1;
    confMat.opacity = ss(0.95, 0.98, p) * 0.9 * (still ? 1 : 0.6);
    if (confMat.opacity > 0.01) {
      for (let i = 0; i < CONF; i++) { const ph = (confSeed[i * 3 + 1] + t * 0.12) % 1; confPos[i * 3] = BX + confSeed[i * 3] + Math.sin(t + i) * 0.2 * still; confPos[i * 3 + 1] = 0.3 + NF * FH + 1.6 - ph * 3.5; confPos[i * 3 + 2] = BZ + BD / 2 + 1.0 + confSeed[i * 3 + 2]; }
      confGeo.attributes.position.needsUpdate = true;
    }

    // camera
    // hold on each shot while its caption reads, travel between them
    const KP = [0.07, 0.3, 0.54, 0.77, 0.96];
    let seg = 0; while (seg < 3 && p > KP[seg + 1]) { seg += 1; }
    const local = ss(0.2, 0.8, (p - KP[seg]) / (KP[seg + 1] - KP[seg]));
    const A = SHOTS[seg], B = SHOTS[seg + 1];
    const aspect = W / H, dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.75)));
    const closeCap = aspect < 0.7 ? 1.7 : 1.3;
    const dA = A.d * (A.d < 30 ? Math.min(dk, closeCap) : dk), dB = B.d * (B.d < 30 ? Math.min(dk, closeCap) : dk);
    const d = lerp(dA, dB, local);
    const az = (lerp(A.az, B.az, local) + mouseX * 3 + (opts.reduced ? 0 : Math.sin(t * 0.07) * 2)) * Math.PI / 180;
    const elv = (lerp(A.el, B.el, local) - mouseY * 1.5) * Math.PI / 180;
    const look = A.t.clone().lerp(B.t, local);
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * 0.16 * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (aspect < 0.9) { const lift = d * 0.08; want.y -= lift; look.y -= lift; }
    if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();

    renderFrame();
    if (opts.onFrame) {
      const topNow = 0.3 + Math.max(0.4, built) * FH;
      opts.onFrame({
        estimate: proj(V(BX + BW / 2, 0.3 + NF * FH + 0.2, BZ + BD / 2)),
        tender: proj(V(OX, 4.9, OZ + 1.0)),
        progress: proj(V(BX + BW / 2 - 0.4, topNow + 0.2, BZ + BD / 2)),
        bill: proj(tmpV.set(BX - BW / 2 + 0.6, 0.3 + NF * FH, BZ + BD / 2)),
        handover: proj(V(BX + 0.2, 0.3 + NF * FH + 1.0, BZ + BD / 2)),
        estN, tndN, raSt, site: siteProg, phases: [fd, su, fi],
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
