// Car loan hero: one loan through the platform, as a daylight miniature on a floating base.
//
// mountLoan(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// The loan follows the product's demo data: the new 2025 Honda City 1.5 V listing at City Auto Hub.
//   p 0    the apply form on the car's page: on-road RM88,650 is the ceiling, credit check consent, Lead Captured
//   p .25  the five required documents reach the loan desk; the MyKad (IC) checked by the KYC API: Documents Verified
//   p .5   the bureau soft pull: 720 against the 650 threshold, then Eligibility Confirmed
//   p .75  the bank submission is approved: RM70,920 at 5.5% for 60 months; the dealer's 1.5% commission;
//          Disburse sends the funds to the dealer and the car drives out
//   p 1    the car is home; 60 instalments of RM1,354.65 are paid one by one and the loan closes at zero outstanding
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountLoan(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  let W = el.clientWidth || 900, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  // software rasterisers (SwiftShader, llvmpipe) get a lighter scene: 1x pixels, no
  // shadows, no MSAA, and frames only while something changes
  let soft = false;
  try { const gl = renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info'); soft = /swiftshader|llvmpipe|software/i.test(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''); } catch (e) { soft = false; }
  const PR = soft ? 1 : Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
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
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 16, shadow = true) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const P = { ink: 0x141e2d, ink3: 0x22303f, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d, line: 0xe8e4da, bg: 0xf6f3eb };
  const FONT = '"Work Sans", Work Sans, system-ui, sans-serif';
  const F = (wt, px) => wt + ' ' + px + 'px Work Sans, system-ui, sans-serif';
  const G = (wt, px) => wt + ' ' + px + 'px ' + FONT;
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // ---- sky: a bright morning that warms towards late afternoon ---------------------------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 top = mix(vec3(.80,.85,.91), vec3(.78,.80,.88), uT);
        vec3 hor = mix(vec3(.96,.97,.99), vec3(.97,.95,.96), uT);
        vec3 c = mix(hor, top, smoothstep(-.02, .7, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(-.5,.35,-.8)))), 18.);
        c += vec3(1.,.93,.97) * sun * .5;
        c = mix(c, vec3(.84,.88,.93), smoothstep(-.05,-.4,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(170, 40, 20)), skyMat));
  scene.fog = new THREE.FogExp2(0xd6e0ec, 0.002);
  {
    // soft studio reflections for paint and glass
    const env = new THREE.Scene(); env.background = new THREE.Color(0xd6e0ec);
    const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(30, 8, 0xffffff, 1.6, 0, 14, 0); panel(14, 6, 0xc9d5de, 1.2, -14, 5, -8); panel(10, 4, 0x7f9aae, 1.2, 14, 3, 8); panel(40, 4, 0x3e5a6e, 0.8, 0, -2, 20);
    const pm = new THREE.PMREMGenerator(renderer); const rt = keep(pm.fromScene(env, 0.04)); scene.environment = rt.texture; pm.dispose();
    env.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---- light ------------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a8a, 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff8fc, 1.9);
  sun.castShadow = !narrow && !soft; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 16, bottom: -16, near: 1, far: 90 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0xc9d5de, 0.5); rim.position.set(16, 8, -18); scene.add(rim);

  // ---- the base: a slab of town floating over the page -----------------------------------
  const SW = 40, SD = 22, DEPTH = 2.2, BZ0 = 1;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#D0D5D9', 0.12], ['#B5C3CE', 0.2], ['#9AA9B4', 0.28], ['#7F9AAE', 0.18], ['#5A707F', 0.22]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping; strata.repeat.set(3, 1);
  box(SW, DEPTH, SD, std(0xffffff, { map: strata, roughness: 0.95 }), 0, -DEPTH / 2, BZ0);
  {
    const z0 = BZ0 - SD / 2, z1 = BZ0 + SD / 2;
    const pts = [V(-SW / 2, 0.03, z0), V(SW / 2, 0.03, z0), V(SW / 2, 0.03, z1), V(-SW / 2, 0.03, z1), V(-SW / 2, 0.03, z0)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 200, 0.05, 6, false), glow(P.plum4, 1.6), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(60, 40), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.35), transparent: true, depthWrite: false, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.set(0, -DEPTH - 0.6, BZ0);

  // ---- ground: lawn, paving, the road ---------------------------------------------------
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  const lawnTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#cdd8e6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { g.fillStyle = ['rgba(153, 168, 179,.3)', 'rgba(228, 237, 245,.5)', 'rgba(100, 116, 139,.18)'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }).t;
  lawnTex.wrapS = lawnTex.wrapT = THREE.RepeatWrapping; lawnTex.repeat.set(8, 5);
  plane(SW, SD, std(0xffffff, { map: lawnTex, roughness: 0.95 }), 0, BZ0, 0.001);
  const paveTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e4edf5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.04)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.strokeStyle = 'rgba(153, 168, 179,.22)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }).t;
  paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping; paveTex.repeat.set(12, 4);
  const pave = std(0xffffff, { map: paveTex, roughness: 0.6 });
  plane(38, 9.6, pave, 0, -2.4, 0.01);
  plane(38, 1.4, pave, 0, 7.2, 0.011);
  const asphalt = std(0x504550, { roughness: 0.85 });
  plane(SW, 2.6, asphalt, 0, 9.3, 0.012);
  const lineMat = glow(P.soft, 1.1);
  for (let i = 0; i < 11; i++) { box(1.2, 0.01, 0.08, lineMat, -18 + i * 3.6, 0.025, 9.3, scene, false); }
  // driveways: showroom to road, house to road
  plane(3.2, 5.4, pave, -12, 4.6, 0.013);
  plane(3.0, 3.2, pave, 15.2, 6.6, 0.013);

  // ---- materials for buildings --------------------------------------------------------------
  const glassPane = keep(new THREE.MeshStandardMaterial({ color: 0xccd4d9, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  const wallMat = std(0xe3e6e9, { roughness: 0.8 });
  const wall2 = std(0xccd4d9, { roughness: 0.8 });
  const steel = std(0xccd4d9, { metalness: 0.5, roughness: 0.35 });
  const roofMat = std(0xb5c3ce, { roughness: 0.6 });
  const trimMat = std(P.plum, { roughness: 0.4, metalness: 0.2, emissive: C(P.plum), emissiveIntensity: 0.25 });
  const darkWin = std(0x353b40, { roughness: 0.2, metalness: 0.5 });
  const signPlane = (w, h, draw, x, y, z, ry = 0, k = 140) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k), draw);
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, toneMapped: false, depthWrite: false })), scene, false);
    m.position.set(x, y, z); m.rotation.y = ry; return { m, t };
  };
  const signText = (title, sub) => (g, w, h) => {
    rr(g, 3, 3, w - 6, h - 6, Math.round(h * 0.3)); g.fillStyle = '#3E5A6E'; g.fill();
    g.textBaseline = 'middle'; g.fillStyle = '#fff6fb'; g.font = G(800, Math.round(h * (sub ? 0.4 : 0.56))); g.textAlign = 'center';
    g.fillText(title, w / 2, sub ? h * 0.38 : h / 2 + 2);
    if (sub) { g.fillStyle = '#C9D5DE'; g.font = F(600, Math.round(h * 0.26)); g.fillText(sub, w / 2, h * 0.74); }
  };

  // ---- 1. the dealer's showroom, with the car on a turntable --------------------------------
  const S = { x: -12, z: -1 };
  box(8.4, 0.14, 6.6, std(0xedf0f3, { roughness: 0.35, metalness: 0.1, envMapIntensity: 0.8 }), S.x, 0.07, S.z);
  box(8.4, 3.6, 0.16, wall2, S.x, 1.8, S.z - 3.22);
  [-4.12, 4.12].forEach((dx) => box(0.12, 3.6, 6.6, glassPane, S.x + dx, 1.8, S.z, scene, false));
  box(8.4, 3.4, 0.08, glassPane, S.x, 1.8, S.z + 3.28, scene, false);
  [[-4.12, 3.28], [4.12, 3.28], [-4.12, -3.22], [4.12, -3.22]].forEach(([dx, dz]) => box(0.18, 3.6, 0.18, steel, S.x + dx, 1.8, S.z + dz));
  box(8.8, 0.28, 7.0, roofMat, S.x, 3.74, S.z);
  box(8.82, 0.5, 0.12, trimMat, S.x, 3.74, S.z + 3.5);
  signPlane(6.6, 0.42, signText('CITY AUTO HUB · DEALER'), S.x, 3.74, S.z + 3.57, 0, 150);
  const turntable = cyl(2.5, 2.5, 0.12, std(0xe1e6e9, { metalness: 0.6, roughness: 0.25 }), S.x, 0.2, S.z, scene, 48);
  const ringGlow = mesh(new THREE.TorusGeometry(2.5, 0.04, 8, 64), glow(P.plum2, 1.8), scene, false); ringGlow.rotation.x = Math.PI / 2; ringGlow.position.set(S.x, 0.27, S.z);
  // a second car for sale, parked by the glass
  // (built below once the car factory exists)

  // ---- 2. the loan desk: operations ---------------------------------------------------------
  const O = { x: -3, z: -3.2 };
  box(6.4, 4.8, 5.0, wallMat, O.x, 2.4, O.z);
  box(6.6, 0.24, 5.2, roofMat, O.x, 4.92, O.z);
  for (let fl = 0; fl < 2; fl++) {
    for (let i = 0; i < 4; i++) { box(1.1, 1.3, 0.06, darkWin, O.x - 2.25 + i * 1.5, 1.2 + fl * 2.2, O.z + 2.52, scene, false); }
  }
  box(1.6, 2.2, 0.08, glassPane, O.x, 1.1, O.z + 2.56, scene, false);
  box(6.42, 0.36, 0.1, trimMat, O.x, 4.55, O.z + 2.56);
  signPlane(5.4, 0.32, signText('LOAN DESK · OPERATIONS'), O.x, 4.55, O.z + 2.62, 0, 160);
  // an in-tray by the door that the documents drop into
  const tray = box(1.0, 0.5, 0.7, std(P.plum6, { roughness: 0.5 }), O.x + 1.6, 0.25, O.z + 3.1);
  const trayGlow = box(0.9, 0.04, 0.6, glow(P.plum2, 1.2), O.x + 1.6, 0.52, O.z + 3.1, scene, false);

  // ---- 3. the credit bureau mast --------------------------------------------------------------
  const T = { x: 4.4, z: -6.0 };
  box(2.4, 0.2, 2.4, std(0xe1e6e9), T.x, 0.1, T.z);
  {
    const legs = [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]];
    legs.forEach(([dx, dz]) => { const m = cyl(0.06, 0.09, 8, steel, T.x + dx * 0.55, 4.0, T.z + dz * 0.55, scene, 8); m.rotation.z = -dx * 0.06; m.rotation.x = dz * 0.06; });
    for (let i = 1; i < 8; i++) { const s = 1.0 - i * 0.08; box(s * 0.9, 0.05, 0.05, steel, T.x, i, T.z + s * 0.4, scene, false); box(s * 0.9, 0.05, 0.05, steel, T.x, i, T.z - s * 0.4, scene, false); }
  }
  const dish = mesh(new THREE.SphereGeometry(0.9, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), std(0xf4f5f6, { side: THREE.DoubleSide, metalness: 0.3, roughness: 0.4 }), scene);
  dish.position.set(T.x, 8.2, T.z); dish.rotation.x = Math.PI * 0.62;
  const beacon = mesh(new THREE.SphereGeometry(0.14, 12, 8), glow(P.plum2, 3), scene, false); beacon.position.set(T.x, 8.3, T.z + 0.4);
  signPlane(2.4, 0.3, signText('CREDIT BUREAU'), T.x, 0.75, T.z + 1.25, 0, 170);
  // the beam from the dish to the gauge
  const beamMat = keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  const beam = mesh(new THREE.CylinderGeometry(0.05, 0.22, 1, 12, 1, true), beamMat, scene, false);

  // ---- 4. the lender: a bank with columns ----------------------------------------------------
  const B = { x: 11, z: -3.0 };
  box(7.6, 0.4, 5.6, std(0xedf0f3), B.x, 0.2, B.z);
  for (let i = 0; i < 3; i++) { box(7.6 - i * 0.3, 0.16, 0.5, std(0xf4f5f6), B.x, 0.08 + i * 0.16, B.z + 3.0 + (2 - i) * 0.4 - 0.2); }
  box(7.2, 4.0, 4.4, wallMat, B.x, 2.4, B.z - 0.4);
  for (let i = 0; i < 6; i++) { cyl(0.22, 0.26, 3.6, std(0xffffff, { roughness: 0.5 }), B.x - 3.0 + i * 1.2, 2.2, B.z + 2.2, scene, 16); }
  box(7.8, 0.4, 5.6, roofMat, B.x, 4.2, B.z);
  {
    const sh = new THREE.Shape(); sh.moveTo(-4.0, 0); sh.lineTo(4.0, 0); sh.lineTo(0, 1.3); sh.closePath();
    const ped = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false }), std(0xffffff, { roughness: 0.55 }), scene);
    ped.position.set(B.x, 4.4, B.z + 2.2);
  }
  box(1.6, 2.6, 0.1, darkWin, B.x, 1.7, B.z + 1.85, scene, false);
  box(7.82, 0.4, 0.1, trimMat, B.x, 4.2, B.z + 2.82);
  signPlane(5.2, 0.3, signText('LENDER · BANK / FINANCE'), B.x, 4.2, B.z + 2.88, 0, 170);
  const vaultGlow = box(1.4, 2.4, 0.04, glow(P.plum2, 0.6), B.x, 1.6, B.z + 1.92, scene, false);

  // ---- 5. the customer's home -----------------------------------------------------------------
  const Hs = { x: 15.2, z: 2.6 };
  box(5.0, 3.0, 4.4, wallMat, Hs.x, 1.5, Hs.z);
  {
    const sh = new THREE.Shape(); sh.moveTo(-2.8, 0); sh.lineTo(2.8, 0); sh.lineTo(0, 1.6); sh.closePath();
    const roof = mesh(new THREE.ExtrudeGeometry(sh, { depth: 4.8, bevelEnabled: false }), std(P.plum6, { roughness: 0.6 }), scene);
    roof.position.set(Hs.x, 3.0, Hs.z - 2.4);
  }
  const garage = box(2.6, 2.2, 0.08, std(0xe1e6e9, { roughness: 0.4, metalness: 0.2 }), Hs.x, 1.1, Hs.z + 2.22);
  for (let i = 0; i < 5; i++) { box(2.6, 0.03, 0.1, std(0xb5c3ce), Hs.x, 0.3 + i * 0.42, Hs.z + 2.27, scene, false); }
  box(0.9, 0.9, 0.06, darkWin, Hs.x - 1.9, 1.9, Hs.z + 2.22, scene, false);
  box(0.9, 0.9, 0.06, darkWin, Hs.x + 1.9, 1.9, Hs.z + 2.22, scene, false);
  const homeLight = box(2.4, 0.06, 0.12, glow(P.plum2, 0.4), Hs.x, 2.36, Hs.z + 2.3, scene, false);

  // ---- trees and street lamps ------------------------------------------------------------------
  const leafMat = std(0x9aa9b4, { roughness: 0.9, flatShading: true }), leaf2 = std(0x7f9aae, { roughness: 0.9, flatShading: true }), trunkMat = std(0x54616b, { roughness: 1 });
  const tree = (x, z, s = 1, k = 0) => { cyl(0.09 * s, 0.12 * s, 1.1 * s, trunkMat, x, 0.55 * s, z, scene, 8); const c = mesh(new THREE.IcosahedronGeometry(0.85 * s, 0), k ? leaf2 : leafMat); c.position.set(x, 1.55 * s, z); c.rotation.y = x; };
  [[-18.4, -8.6], [-16.4, -9.0], [-7.4, -8.4], [0.6, -8.8], [8.0, -8.0], [18.4, -7.8], [-18.6, 6.6], [-7.0, 7.0], [-2.2, 7.0], [2.6, 7.0], [7.4, 7.0], [18.6, 5.4], [18.4, -1.6]].forEach(([x, z], i) => tree(x, z, 0.8 + (i % 3) * 0.14, i % 2));
  const lampMat = glow(0xfff6fb, 1.2);
  [-15, -5, 5, 11.4].forEach((x) => { cyl(0.05, 0.07, 3.2, steel, x, 1.6, 7.9, scene, 8); box(0.5, 0.08, 0.2, steel, x + 0.2, 3.2, 7.9); box(0.36, 0.04, 0.16, lampMat, x + 0.3, 3.15, 7.9, scene, false); });

  // ---- people ------------------------------------------------------------------------------------
  const person = (color, x, z, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const cloth = std(color, { roughness: 0.8 }), skin = std(0xd8b9a8, { roughness: 0.8 }), dark = std(0x22303f, { roughness: 0.9 });
    [-0.09, 0.09].forEach((o) => box(0.11, 0.62, 0.13, dark, 0, 0.31, o, g));
    const body = mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), cloth, g); body.position.y = 0.95;
    const head = mesh(new THREE.SphereGeometry(0.15, 14, 10), skin, g); head.position.y = 1.5;
    const arm = (o) => { const a = new THREE.Group(); a.position.set(0, 1.2, o); g.add(a); const m = mesh(new THREE.CapsuleGeometry(0.06, 0.42, 3, 8), cloth, a); m.position.y = -0.24; return a; };
    return { g, armL: arm(0.27), armR: arm(-0.27) };
  };
  const applicant = person(0x99a8b3, S.x + 3.2, S.z + 4.4, Math.PI * 0.85);
  const salesman = person(P.plum, S.x + 1.8, S.z + 2.0, -Math.PI * 0.3);
  const opsUser = person(P.plum6, O.x - 1.4, O.z + 3.4, Math.PI * 0.1);
  const banker = person(P.plum, B.x - 1.4, B.z + 3.6, -Math.PI * 0.15);

  // ---- cars: the financed SUV and town traffic -----------------------------------------------------
  const tyreM = std(0x15161b, { roughness: 0.85 }), chromeM = std(0xe1e6e9, { metalness: 1, roughness: 0.22 });
  const darkM = std(0x22303f, { roughness: 0.5, metalness: 0.3 }), glassM = std(0x1a1c22, { roughness: 0.1, metalness: 0.6 });
  const headM = glow(0xfff6fb, 2.6), tailM = glow(0xc9d5de, 2.2);
  const carPaint = (color) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.45, clearcoat: 0.9, clearcoatRoughness: 0.15 }));
  const shapeOf = (pts) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) { sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); } else { sh.lineTo(p[0], p[1]); } } sh.closePath(); return sh; };
  const slab = (g, pts, depth, m, bevel = 0.08, z = 0) => { const me = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 })), m); me.position.z = z - depth / 2; me.castShadow = true; g.add(me); return me; };
  const part = (g, geo, m, x, y, z) => { const me = new THREE.Mesh(keep(geo), m); me.position.set(x, y, z); g.add(me); return me; };
  // a compact SUV, nose to +x
  const makeSUV = (color) => {
    const g = new THREE.Group(); const body = carPaint(color); const w = 1.82;
    slab(g, [[-2.15, 0.42], [2.1, 0.42], [2.22, 0.52], [2.24, 0.92], [2.12, 1.06], [1.1, 1.2], [0.55, 1.26], [0.12, 1.74, -0.25, 1.76], [-1.75, 1.76], [-2.05, 1.72, -2.16, 1.4], [-2.22, 1.0], [-2.24, 0.56]], w - 0.18, body, 0.08);
    slab(g, [[0.5, 1.3], [0.1, 1.68, -0.24, 1.7], [-1.7, 1.7], [-1.98, 1.66, -2.08, 1.36], [-2.0, 1.3]], w - 0.08, glassM, 0.02);
    part(g, new THREE.BoxGeometry(4.3, 0.18, w + 0.02), darkM, 0, 0.5, 0);
    [0.62, -0.62].forEach((z) => { part(g, new THREE.BoxGeometry(0.06, 0.1, 0.42), headM, 2.25, 0.98, z); part(g, new THREE.BoxGeometry(0.06, 0.12, 0.34), tailM, -2.27, 1.14, z); });
    part(g, new THREE.BoxGeometry(0.06, 0.26, w - 0.6), darkM, 2.26, 0.72, 0);
    [[-0.9, 1], [-0.9, -1], [0.7, 1], [0.7, -1]].forEach(([x, sd]) => part(g, new THREE.BoxGeometry(1.2, 0.03, 0.02), chromeM, x * 0.6, 1.24, sd * (w / 2 + 0.01)));
    part(g, new THREE.BoxGeometry(2.6, 0.04, 0.06), chromeM, -0.6, 1.8, 0.62); part(g, new THREE.BoxGeometry(2.6, 0.04, 0.06), chromeM, -0.6, 1.8, -0.62);
    const wheels = [];
    [[1.38, 1], [1.38, -1], [-1.36, 1], [-1.36, -1]].forEach(([x, sd]) => {
      const t = part(g, new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24), tyreM, x, 0.42, sd * 0.8); t.rotation.x = Math.PI / 2;
      const r = part(g, new THREE.CylinderGeometry(0.28, 0.28, 0.31, 20), chromeM, x, 0.42, sd * 0.81); r.rotation.x = Math.PI / 2;
      wheels.push(t, r);
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); scene.add(g); return { g, body, wheels };
  };
  // a small hatchback for the road
  const makeHatch = (color) => {
    const g = new THREE.Group(); const body = carPaint(color); const w = 1.6;
    slab(g, [[-1.75, 0.38], [1.7, 0.38], [1.82, 0.5], [1.82, 0.82], [1.2, 0.98], [0.6, 1.02], [0.2, 1.42, -0.2, 1.44], [-1.4, 1.42], [-1.72, 1.2], [-1.8, 0.6]], w - 0.16, body, 0.07);
    slab(g, [[0.55, 1.06], [0.18, 1.38, -0.18, 1.4], [-1.36, 1.38], [-1.6, 1.08]], w - 0.06, glassM, 0.02);
    [[1.15, 1], [1.15, -1], [-1.15, 1], [-1.15, -1]].forEach(([x, sd]) => { const t = part(g, new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18), tyreM, x, 0.34, sd * 0.7); t.rotation.x = Math.PI / 2; });
    [0.5, -0.5].forEach((z) => { part(g, new THREE.BoxGeometry(0.05, 0.08, 0.3), headM, 1.84, 0.78, z); part(g, new THREE.BoxGeometry(0.05, 0.1, 0.26), tailM, -1.82, 0.9, z); });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); scene.add(g); return g;
  };
  const car = makeSUV(P.plum4);
  const forSale = makeHatch(0xe1e6e9); forSale.position.set(S.x - 2.4, 0.14, S.z - 1.9); forSale.rotation.y = 0.6; forSale.scale.setScalar(0.85);
  const traffic = [makeHatch(0x99a8b3), makeHatch(P.rose)];

  // ---- documents that fly to the loan desk, and the ringgit from the bank ------------------------
  const DOCS = ['LICENCE', 'MYKAD', 'ADDRESS', 'SALARY', 'BANK STMT'];
  const docCards = DOCS.map((label) => {
    const t = canvasTex(160, 200, (g, w, h) => {
      rr(g, 4, 4, w - 8, h - 8, 14); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#7F9AAE'; g.stroke();
      g.fillStyle = '#C9D5DE'; g.fillRect(16, 18, w - 32, 34);
      g.fillStyle = 'rgba(153, 168, 179,.5)'; for (let i = 0; i < 5; i++) { g.fillRect(16, 72 + i * 18, (w - 32) * (i % 2 ? 0.7 : 0.9), 7); }
      g.fillStyle = '#3E5A6E'; g.font = G(800, 18); g.textAlign = 'center'; g.fillText(label, w / 2, 176);
    });
    const m = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false })));
    m.scale.set(0.62, 0.78, 1); scene.add(m); return m;
  });
  const coinTex = canvasTex(64, 64, (g) => { g.fillStyle = '#C9D5DE'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#54768E'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#3E5A6E'; g.font = G(800, 22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RM', 32, 33); }).t;
  const COINS = narrow ? 14 : 24;
  const coins = [];
  for (let i = 0; i < COINS; i++) { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: coinTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); s.scale.setScalar(0.5); scene.add(s); coins.push(s); }
  const commCoin = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: coinTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); commCoin.scale.setScalar(0.7); scene.add(commCoin);
  const coinFrom = V(B.x - 1.0, 2.6, B.z + 3.0), coinTo = V(S.x + 2.6, 2.2, S.z + 3.4);
  const commTo = V(S.x + 1.8, 2.4, S.z + 2.0);

  // ---- holograms --------------------------------------------------------------------------------
  const holo = (w, h, k = 200) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k));
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })), scene, false);
    m.userData.t = t; m.userData.state = -1; return m;
  };
  const redraw = (m, state, draw) => { if (m.userData.state === state) { return; } m.userData.state = state; const { g, c, t } = m.userData.t; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, state); t.needsUpdate = true; };
  const card = (g, w, h, r = 30) => { rr(g, 6, 6, w - 12, h - 12, r); g.fillStyle = '#141E2D'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#C9D5DE'; g.stroke(); };
  const txt = (g, s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  const tick = (g, x, y, on) => { g.lineWidth = 4; rr(g, x, y - 26, 32, 32, 8); if (on) { g.fillStyle = '#15803d'; g.fill(); g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(x + 7, y - 10); g.lineTo(x + 14, y - 3); g.lineTo(x + 26, y - 19); g.stroke(); } else { g.strokeStyle = 'rgba(201, 213, 222,.45)'; g.stroke(); } };
  const pill = (g, x, y, w, h, fill, label, color, font) => { rr(g, x, y, w, h, h / 2); g.fillStyle = fill; g.fill(); txt(g, label, x + w / 2, y + h * 0.66, font, color, 'center'); };

  // (1) the apply form on the car's page, as a phone over the showroom forecourt
  const applyHolo = holo(2.5, 4.4, 180);
  applyHolo.position.set(S.x + 5.4, 3.6, S.z + 3.6);
  const drawApply = (g, w, h, st) => {
    rr(g, 6, 6, w - 12, h - 12, 48); g.fillStyle = '#141E2D'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = 'rgba(201, 213, 222,.35)'; rr(g, w / 2 - 55, 20, 110, 12, 6); g.fill();
    txt(g, 'Apply for a loan', 34, 92, G(700, 38), '#ffffff');
    txt(g, '2025 Honda City 1.5 V · New car', 34, 130, F(600, 22), '#C9D5DE');
    rr(g, 34, 150, w - 68, 128, 18); g.fillStyle = 'rgba(127, 154, 174,.28)'; g.fill();
    txt(g, 'Loan amount requested', 54, 186, F(600, 19), 'rgba(201, 213, 222,.9)');
    txt(g, 'RM88,650', 54, 230, G(800, 38), '#ffffff');
    txt(g, 'max = on-road price', 54, 262, F(500, 17), 'rgba(255,255,255,.6)');
    txt(g, 'Tenure', 34, 318, F(600, 19), 'rgba(201, 213, 222,.9)'); txt(g, '60 months', w - 34, 318, G(700, 24), '#ffffff', 'right');
    g.strokeStyle = 'rgba(201, 213, 222,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(34, 338); g.lineTo(w - 34, 338); g.stroke();
    tick(g, 34, 392, st >= 1); txt(g, 'I agree to a soft credit check', 80, 386, F(600, 21), st >= 1 ? '#ffffff' : 'rgba(255,255,255,.6)');
    txt(g, 'consent, date and IP are recorded', 80, 412, F(500, 16), 'rgba(201, 213, 222,.7)');
    rr(g, 34, 448, w - 68, 66, 33); g.fillStyle = st >= 2 ? '#15803d' : '#54768E'; g.fill();
    txt(g, st >= 2 ? '✓ Submitted' : 'Submit application', w / 2, 491, G(800, 26), '#ffffff', 'center');
    txt(g, st >= 2 ? 'LOAN/2026/00042' : 'Lead Captured', w / 2, 560, G(700, 26), st >= 2 ? '#ffffff' : 'rgba(201, 213, 222,.85)', 'center');
    txt(g, st >= 2 ? 'Stage: KYC Submitted' : 'from the website enquiry', w / 2, 596, F(600, 19), st >= 2 ? '#C9D5DE' : 'rgba(255,255,255,.55)', 'center');
    txt(g, 'Dealer: City Auto Hub', w / 2, 690, F(500, 18), 'rgba(255,255,255,.55)', 'center');
    txt(g, 'Next: upload KYC documents', w / 2, 722, F(600, 18), 'rgba(201, 213, 222,.8)', 'center');
  };
  // (1b) the listing's price stack over the showroom
  const listHolo = holo(3.0, 2.1, 190);
  listHolo.position.set(S.x - 1.2, 6.4, S.z);
  const drawList = (g, w, h) => {
    card(g, w, h); txt(g, 'LISTING · NEW · APPROVED', 32, 54, F(800, 22), '#C9D5DE');
    txt(g, '2025 Honda City 1.5 V', 32, 96, G(700, 32), '#ffffff');
    const rows = [['Ex-showroom', '79,200'], ['Road tax / registration', '6,300'], ['Insurance premium', '3,150']];
    rows.forEach(([k, v], i) => { txt(g, k, 32, 146 + i * 40, F(600, 21), 'rgba(255,255,255,.72)'); txt(g, 'RM' + v, w - 32, 146 + i * 40, G(700, 22), '#ffffff', 'right'); });
    g.strokeStyle = 'rgba(201, 213, 222,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 258); g.lineTo(w - 32, 258); g.stroke();
    txt(g, 'On-road price', 32, 296, F(700, 22), '#C9D5DE'); txt(g, 'RM88,650', w - 32, 298, G(800, 28), '#ffffff', 'right');
    txt(g, 'The loan ceiling for this car', 32, 340, F(500, 18), 'rgba(255,255,255,.55)');
  };
  redraw(listHolo, 0, drawList);

  // (2) the document checklist over the loan desk
  const docHolo = holo(2.7, 3.2, 200);
  docHolo.position.set(O.x + 3.4, 5.2, O.z + 4.4);
  const REQ = [['Driving Licence', 'KYC'], ['MyKad (IC)', 'KYC'], ['Address Proof', 'KYC'], ['Salary Slip', 'Financial'], ['Bank Statement', 'Financial']];
  const drawDocs = (g, w, h, n) => {
    card(g, w, h); txt(g, 'DOCUMENTS · LOAN/2026/00042', 32, 58, F(800, 23), '#C9D5DE');
    txt(g, 'Required by default · PDF, JPG or PNG up to 5 MB', 32, 92, F(500, 18), 'rgba(201, 213, 222,.7)');
    REQ.forEach(([nm, cat], i) => {
      const y = 148 + i * 54; const on = n > i;
      tick(g, 32, y, on); txt(g, nm, 78, y - 4, F(600, 24), on ? '#ffffff' : 'rgba(255,255,255,.55)');
      txt(g, on ? (i === 1 ? 'API verified' : 'Verified') : cat, w - 32, y - 4, F(700, 18), on ? '#C9D5DE' : 'rgba(201, 213, 222,.6)', 'right');
    });
    rr(g, 32, 430, w - 64, 70, 14); g.fillStyle = 'rgba(127, 154, 174,.3)'; g.fill();
    txt(g, 'IC number check · practice mode', 50, 460, F(700, 18), '#C9D5DE'); txt(g, '900101-**-***8 · format 900101-14-5678 ✓', 50, 488, F(600, 18), '#ffffff');
    if (n >= 6) { rr(g, 32, 524, w - 64, 58, 29); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ DOCUMENTS VERIFIED', w / 2, 562, G(800, 24), '#ffffff', 'center'); }
    else { txt(g, 'Ops verify each file, then Verify Documents', w / 2, 562, F(600, 19), 'rgba(201, 213, 222,.7)', 'center'); }
  };
  // (3) the bureau gauge
  const gaugeHolo = holo(3.0, 2.7, 200);
  gaugeHolo.position.set(T.x - 0.6, 5.8, T.z + 4.2);
  const drawGauge = (g, w, h, st) => {
    const score = st & 1023, elig = st >> 10;
    card(g, w, h); txt(g, 'BUREAU SOFT PULL · PRACTICE', 32, 56, F(800, 22), '#C9D5DE');
    const cx = w / 2, cy = 300, R = 190;
    const ang = (s) => Math.PI + ((s - 300) / 600) * Math.PI;
    g.lineWidth = 26; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.arc(cx, cy, R, Math.PI, 0); g.stroke();
    g.strokeStyle = 'rgba(220,38,38,.75)'; g.beginPath(); g.arc(cx, cy, R, Math.PI, ang(650)); g.stroke();
    g.strokeStyle = '#15803d'; g.beginPath(); g.arc(cx, cy, R, ang(650), 0); g.stroke();
    g.lineCap = 'butt';
    const ta = ang(650); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + Math.cos(ta) * (R - 30), cy + Math.sin(ta) * (R - 30)); g.lineTo(cx + Math.cos(ta) * (R + 30), cy + Math.sin(ta) * (R + 30)); g.stroke();
    txt(g, '650', cx + Math.cos(ta) * (R + 52), cy + Math.sin(ta) * (R + 52) + 6, F(700, 18), '#ffffff', 'center');
    txt(g, '300', cx - R, cy + 42, F(600, 17), 'rgba(255,255,255,.5)', 'center'); txt(g, '900', cx + R, cy + 42, F(600, 17), 'rgba(255,255,255,.5)', 'center');
    if (score > 0) {
      const a = ang(score); g.strokeStyle = '#C9D5DE'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (R - 40), cy + Math.sin(a) * (R - 40)); g.stroke(); g.lineCap = 'butt';
    }
    g.fillStyle = '#C9D5DE'; g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();
    txt(g, score > 0 ? String(score) : '...', cx, cy - 56, G(800, 62), '#ffffff', 'center');
    txt(g, score >= 650 ? 'above threshold · no escalation' : 'consent ✓ · IC ✓ · pulling', cx, cy + 82, F(600, 19), score >= 650 ? '#C9D5DE' : 'rgba(201, 213, 222,.8)', 'center');
    if (elig) { rr(g, 32, h - 96, w - 64, 58, 29); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ ELIGIBILITY CONFIRMED · RM70,920', w / 2, h - 58, G(800, 21), '#ffffff', 'center'); }
  };
  // (4) the bank submission and approval
  const bankHolo = holo(2.8, 3.4, 200);
  bankHolo.position.set(B.x - 4.2, 5.4, B.z + 4.8);
  const BS = ['Submitted', 'Under Review', 'Approved'];
  const drawBank = (g, w, h, st) => {
    card(g, w, h); txt(g, 'BANK SUBMISSION · LENDER', 32, 56, F(800, 22), '#C9D5DE');
    BS.forEach((s, i) => { const on = st > i; pill(g, 32 + i * ((w - 64) / 3), 80, (w - 64) / 3 - 10, 44, on ? (i === 2 ? '#15803d' : '#7F9AAE') : 'rgba(255,255,255,.08)', s, on ? '#ffffff' : 'rgba(255,255,255,.5)', F(700, 17)); });
    const rows = [['Approved amount', 'RM70,920'], ['Approved rate', '5.5% a year'], ['Approved tenure', '60 months']];
    rows.forEach(([k, v], i) => { const on = st >= 3; txt(g, k, 32, 184 + i * 46, F(600, 22), on ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.35)'); txt(g, on ? v : '-', w - 32, 184 + i * 46, G(700, 24), '#ffffff', 'right'); });
    if (st >= 4) {
      rr(g, 32, 318, w - 64, 92, 16); g.fillStyle = 'rgba(127, 154, 174,.35)'; g.fill();
      txt(g, 'LENDER APPROVED · copied to the loan', 50, 352, F(800, 18), '#C9D5DE');
      txt(g, 'Dealer commission 1.5% · RM1,063.80 · Draft', 50, 388, F(600, 19), '#ffffff');
    }
    if (st >= 5) { rr(g, 32, 430, w - 64, 58, 29); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ DISBURSED · 60 instalments scheduled', w / 2, 468, G(800, 22), '#ffffff', 'center'); }
    if (st >= 5) { txt(g, 'Funds to City Auto Hub', w / 2, 530, F(600, 19), 'rgba(201, 213, 222,.8)', 'center'); txt(g, 'Stage: Active Repayment', w / 2, 562, F(600, 19), '#C9D5DE', 'center'); }
  };
  // (5) the instalment calendar over the house
  const emiHolo = holo(3.2, 3.0, 200);
  emiHolo.position.set(Hs.x - 4.8, 4.9, Hs.z + 4.6);
  const drawEmi = (g, w, h, n) => {
    card(g, w, h); txt(g, 'INSTALMENTS · 60 × RM1,354.65', 32, 56, F(800, 22), '#C9D5DE');
    txt(g, 'Reducing balance at 5.5% · invoiced 2 days before due', 32, 90, F(500, 17), 'rgba(201, 213, 222,.75)');
    const cols = 12, cw = (w - 64) / cols, chh = 46;
    for (let i = 0; i < 60; i++) {
      const x = 32 + (i % cols) * cw, y = 112 + Math.floor(i / cols) * (chh + 8);
      rr(g, x + 3, y, cw - 6, chh, 8); g.fillStyle = i < n ? '#15803d' : 'rgba(255,255,255,.08)'; g.fill();
      if (i % 12 === 0) { txt(g, String(i + 1), x + cw / 2, y + 30, F(700, 15), i < n ? '#ffffff' : 'rgba(255,255,255,.5)', 'center'); }
    }
    const left = Math.max(0, 60 - n);
    txt(g, n + ' paid', 32, 412, G(800, 28), '#ffffff'); txt(g, left + ' to go', w - 32, 412, G(700, 24), 'rgba(201, 213, 222,.85)', 'right');
    if (n >= 60) { rr(g, 32, 440, w - 64, 70, 35); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ CLOSED · outstanding RM0', w / 2, 486, G(800, 26), '#ffffff', 'center'); }
    else { txt(g, 'Close Loan unlocks at zero outstanding', w / 2, 486, F(600, 19), 'rgba(201, 213, 222,.75)', 'center'); }
  };

  // ---- bloom (sanitised), as on the other pages -----------------------------------------------------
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
    fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; ' + SAN + ' void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(2.2, 3.6, l), 1.); }' }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ' + SAN + `
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }` }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ' + SAN + `
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .4 + safe(texture2D(tB2, vUv).rgb) * .6;
        float v = smoothstep(1.35, .4, length(vUv - .5) * 1.5); c *= mix(.9, 1., v); gl_FragColor = vec4(c, 1.);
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
    } catch (e) { bloomOK = false; console.warn('[carloan3d] bloom disabled', e); }
  };

  // ---- the car's drive: out of the showroom, along the road, into the garage ----------------------
  const route = new THREE.CatmullRomCurve3([[S.x, S.z], [S.x, S.z + 2.6], [S.x + 0.2, S.z + 6.0], [S.x + 1.6, 8.9], [S.x + 4.2, 9.3], [0, 9.3], [9, 9.3], [12.6, 9.1], [Hs.x - 0.3, 7.9], [Hs.x, Hs.z + 4.4], [Hs.x, Hs.z + 3.2]].map(([x, z]) => V(x, 0, z)));
  const ROAD = { x0: -21, x1: 21, z: [9.9, 8.7] };

  // ---- camera: five shots ----------------------------------------------------------------------------
  const SHOTS = [
    { t: V(-6.5, 2.4, 0.8), d: 44, az: -12, el: 24 },
    { t: V(-1.4, 3.2, -0.6), d: 27, az: -12, el: 17 },
    { t: V(3.2, 4.6, -3.4), d: 27, az: 4, el: 14 },
    { t: V(4.8, 3.2, -0.8), d: 35, az: 10, el: 18 },
    { t: V(12.0, 2.6, 4.6), d: 26, az: 6, el: 18 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  const ANCH = { enquiry: V(S.x + 0.6, 1.9, S.z + 1.2), docs: V(O.x, 5.3, O.z + 1.5), credit: V(T.x, 8.6, T.z), bank: V(B.x + 1.2, 2.4, B.z + 2.3), emi: V(Hs.x + 0.6, 1.6, Hs.z + 2.3) };
  const drive = V(0, 0, 0), dtan = V(0, 0, 0);
  let first = true, alive = true, active = true, lastP = -1, simT = 0, idle = 0;
  const clock = new THREE.Clock();
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    const dt = Math.min(0.05, clock.getDelta());
    const p = Math.min(1, Math.max(0, opts.getProgress ? opts.getProgress() : 0));
    if (opts.reduced && !first && Math.abs(p - lastP) < 1e-4) { return; }
    if (soft && !first) { idle = Math.abs(p - lastP) < 1e-4 ? idle + 1 : 0; if (idle > 2 && idle % 6) { return; } }
    lastP = p; if (!opts.reduced) { simT += dt; }
    const t = opts.reduced ? 4 : simT;
    const still = opts.reduced ? 0 : 1;
    const aspect = W / H;
    const tall = aspect < 0.9;
    const hs = tall ? 1.3 : 1.75;

    // light: morning to late afternoon
    const tod = ss(0.0, 1.0, p);
    skyMat.uniforms.uT.value = tod;
    const sunA = lerp(0.75, 2.2, tod);
    sun.position.set(Math.cos(sunA) * 26, Math.max(8, Math.sin(sunA) * 26), 10);
    sun.color.set(p > 0.7 ? 0xf5f8fa : 0xfff8fc);

    // ---- 1. the application
    const apK = ss(0.012, 0.045, p) * (1 - ss(0.13, 0.17, p));
    redraw(applyHolo, p < 0.05 ? 0 : p < 0.085 ? 1 : 2, drawApply);
    applyHolo.material.opacity = apK; applyHolo.scale.setScalar(hs);
    applyHolo.position.y = 4.9 + (1 - ss(0.012, 0.06, p)) * -1.0 + Math.sin(t * 1.1) * 0.05 * still; applyHolo.lookAt(camera.position);
    listHolo.material.opacity = ss(0.0, 0.03, p) * (1 - ss(0.1, 0.15, p)) * (tall ? 0 : 1); listHolo.scale.setScalar(hs * 0.8); listHolo.lookAt(camera.position);
    turntable.rotation.y += dt * 0.35 * still * (p < 0.82 ? 1 : 0);
    ringGlow.material.color.set(P.plum2).multiplyScalar(1.2 + 0.8 * Math.sin(t * 2) * still);
    salesman.armR.rotation.z = -0.4 + Math.sin(t * 1.6) * 0.2 * still;

    // ---- 2. documents fly to the desk; the checklist ticks
    docCards.forEach((d, i) => {
      const k = ss(0.15 + i * 0.022, 0.2 + i * 0.022, p);
      const from = V(S.x + 3.2, 1.6, S.z + 4.4), to = V(O.x + 1.6, 0.7, O.z + 3.1);
      d.position.lerpVectors(from, to, k); d.position.y += Math.sin(k * Math.PI) * (2.4 + i * 0.25);
      d.material.opacity = k > 0.001 && k < 0.999 ? 1 : 0; d.material.rotation = Math.sin(k * Math.PI * 2 + i) * 0.4;
    });
    trayGlow.material.color.set(P.plum2).multiplyScalar(0.6 + 1.6 * ss(0.17, 0.3, p) * (1 - ss(0.38, 0.42, p)));
    const dN = Math.min(6, Math.floor(ss(0.205, 0.33, p) * 6.99));
    redraw(docHolo, dN, drawDocs);
    docHolo.material.opacity = ss(0.17, 0.21, p) * (1 - ss(0.37, 0.41, p)); docHolo.scale.setScalar(hs); docHolo.lookAt(camera.position);
    opsUser.armR.rotation.z = -0.9 + Math.sin(t * 3) * 0.3 * still * (p > 0.18 && p < 0.38 ? 1 : 0.2);

    // ---- 3. the bureau: beam, gauge, eligibility
    const bmK = ss(0.4, 0.43, p) * (1 - ss(0.5, 0.53, p));
    const dishP = V(T.x, 8.3, T.z + 0.3), gP = gaugeHolo.position;
    beam.position.copy(dishP).lerp(gP, 0.5); beam.scale.set(1, dishP.distanceTo(gP), 1);
    beam.quaternion.setFromUnitVectors(up, tmp.copy(gP).sub(dishP).normalize());
    beamMat.opacity = bmK * (0.55 + 0.25 * Math.sin(t * 9) * still);
    beacon.material.color.set(P.plum2).multiplyScalar(1.5 + 2.5 * bmK);
    const score = p < 0.42 ? 0 : Math.round(lerp(300, 720, ss(0.42, 0.5, p)));
    const elig = p > 0.555 ? 1 : 0;
    redraw(gaugeHolo, score + elig * 1024, drawGauge);
    gaugeHolo.material.opacity = ss(0.395, 0.43, p) * (1 - ss(0.615, 0.65, p)); gaugeHolo.scale.setScalar(hs); gaugeHolo.lookAt(camera.position);

    // ---- 4. the bank: submission, approval, commission, disbursement
    const bSt = p < 0.665 ? 0 : p < 0.69 ? 1 : p < 0.715 ? 2 : p < 0.745 ? 3 : p < 0.8 ? 4 : 5;
    redraw(bankHolo, bSt, drawBank);
    bankHolo.material.opacity = ss(0.645, 0.68, p) * (1 - ss(0.875, 0.905, p)); bankHolo.scale.setScalar(hs); bankHolo.lookAt(camera.position);
    vaultGlow.material.color.set(P.plum2).multiplyScalar(0.5 + 2.0 * ss(0.79, 0.82, p) * (1 - ss(0.87, 0.9, p)));
    banker.armR.rotation.z = p > 0.72 && p < 0.8 ? -1.6 : -0.2;
    const cK = ss(0.765, 0.8, p);
    commCoin.position.lerpVectors(coinFrom, commTo, cK); commCoin.position.y += Math.sin(cK * Math.PI) * 4.5;
    commCoin.material.opacity = cK > 0.01 && cK < 0.99 ? 1 : 0; commCoin.material.rotation = t * 2 * still;
    coins.forEach((c, i) => {
      const k = clamp((ss(0.8, 0.87, p) * 1.6 - (i / COINS) * 0.6));
      c.position.lerpVectors(coinFrom, coinTo, k); c.position.y += Math.sin(k * Math.PI) * (5.0 + (i % 4) * 0.4); c.position.z += Math.sin(i * 1.7) * 0.5 * Math.sin(k * Math.PI);
      c.material.opacity = k > 0.01 && k < 0.98 ? 1 : 0; c.material.rotation = t * 3 * still + i;
    });

    // the car: on the turntable until it drives out, then the route home
    if (p < 0.83) {
      car.g.position.set(S.x, 0.26, S.z); car.g.rotation.y = turntable.rotation.y;
    } else {
      const u = ss(0.83, 0.965, p) * 0.999;
      route.getPointAt(u, drive); route.getTangentAt(u, dtan);
      car.g.position.copy(drive); car.g.position.y = u < 0.04 ? 0.26 * (1 - u / 0.04) : 0;
      const want = Math.atan2(-dtan.z, dtan.x);
      if (u < 0.05) { car.g.rotation.y = lerp(car.g.rotation.y, want, 0.25); } else { car.g.rotation.y = want; }
    }
    const rolling = p > 0.83 && p < 0.965 ? 1 : 0;
    car.wheels.forEach((w) => { w.rotation.y += dt * 8 * rolling * still; });
    // town traffic keeps moving
    traffic.forEach((c, i) => {
      const sp = i ? -0.06 : 0.045, ph = (((t * sp) + i * 0.5) % 1 + 1) % 1;
      c.position.set(lerp(ROAD.x0, ROAD.x1, i ? 1 - ph : ph), 0, ROAD.z[i]); c.rotation.y = i ? Math.PI : 0;
    });

    // ---- 5. home: the instalments fill in, the loan closes
    const paid = p < 0.9 ? 0 : Math.min(60, Math.floor(ss(0.91, 0.99, p) * 60.99));
    redraw(emiHolo, paid, drawEmi);
    emiHolo.material.opacity = ss(0.885, 0.92, p); emiHolo.scale.setScalar(hs); emiHolo.lookAt(camera.position);
    homeLight.material.color.set(P.plum2).multiplyScalar(0.4 + 1.8 * ss(0.95, 0.97, p));
    garage.position.y = 1.1 + ss(0.92, 0.95, p) * 1.0 * (1 - ss(0.975, 0.99, p));
    applicant.g.position.set(lerp(S.x + 3.2, Hs.x - 1.8, ss(0.96, 0.99, p)), 0, lerp(S.z + 4.4, Hs.z + 4.6, ss(0.96, 0.99, p)));
    applicant.armR.rotation.z = p > 0.97 ? -1.3 : -0.1;

    // camera
    const seg = Math.min(3, Math.floor(p * 4)), local = ss(0.12, 0.88, p * 4 - seg);
    const A = SHOTS[seg], Bb = SHOTS[seg + 1];
    const dk = Math.min(2.0, Math.max(1, Math.pow(1.35 / aspect, 0.8)));
    const d = lerp(A.d, Bb.d, local) * dk;
    const az = (lerp(A.az, Bb.az, local) + mouseX * 3 + (opts.reduced ? 0 : Math.sin(t * 0.07) * 2)) * Math.PI / 180;
    const elv = (lerp(A.el, Bb.el, local) - mouseY * 1.5) * Math.PI / 180;
    const look = A.t.clone().lerp(Bb.t, local);
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    // wide screens: push the subject right of the copy and the captions
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * 0.17 * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (tall) { const lift = d * 0.05; want.y += lift * 0.4; look.y -= lift; }
    if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();

    renderFrame();
    if (opts.onFrame) {
      const carTop = car.g.position.clone().add(V(0, 2.2, 0));
      opts.onFrame({
        enquiry: proj(ANCH.enquiry), docs: proj(ANCH.docs), credit: proj(ANCH.credit), bank: proj(ANCH.bank),
        emi: proj(p > 0.9 ? ANCH.emi : carTop),
        docsN: Math.min(5, dN), score, paid,
      });
    }
  };
  frame();

  return {
    scene, camera, renderer,
    setActive(b) { active = !!b; if (active) { clock.getDelta(); } },
    dispose() {
      alive = false; ro.disconnect(); window.removeEventListener('pointermove', onMove);
      disposables.forEach((x) => x.dispose && x.dispose());
      [rtMain, rtA, rtB, rtC, rtD].forEach((r) => r && r.dispose());
      renderer.dispose(); el.innerHTML = '';
    },
  };
}
