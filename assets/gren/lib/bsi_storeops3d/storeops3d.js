// StoreOps hero: a day at Juara Mart, the suite's demo store 101 in Kuala Lumpur,
// as a cutaway model on a floating base.
//
// mountStore(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// The store, the forecourt and the fuel tanks under it, from opening to close:
//   p 0    dawn: the store opens; one store or the four-store Malaysian chain
//   p .25  the register: an IC scan clears an age-restricted sale, an e-wallet splits the basket
//   p .5   the forecourt: eight pumps, pump and member prices on the sign
//   p .75  deliveries: the snack truck matched to its invoice, the tanker
//          filling the tanks with the bill of lading checked
//   p 1    night: a safe drop, the shift closed, every store on the owner view
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountStore(el, opts = {}) {
  let glassM0;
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
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o }));
  const glow = (color, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false, ...o }));
  const mesh = (geo, mat, parent = scene, shadow = true) => { const m = new THREE.Mesh(keep(geo), mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  glassM0 = () => std(0x1a1820, { roughness: 0.2, metalness: 0.5 });
  const P = { ink: 0x0f1115, ink2: 0x181d23, ink3: 0x23262e, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d };
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // ---- sky: dawn, day, golden hour, night ---------------------------------------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      vec3 pick(vec3 a, vec3 b, vec3 c, vec3 d, float t){ return t < .33 ? mix(a, b, t / .33) : t < .66 ? mix(b, c, (t - .33) / .33) : mix(c, d, (t - .66) / .34); }
      void main(){
        float y = vP.y;
        vec3 top = pick(vec3(.16,.11,.17), vec3(.30,.24,.32), vec3(.20,.12,.18), vec3(.018,.02,.03), uT);
        vec3 hor = pick(vec3(.78,.56,.70), vec3(.84,.78,.84), vec3(.86,.62,.74), vec3(.13,.07,.12), uT);
        vec3 c = mix(hor, top, smoothstep(-.05, .6, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(-.7,.15,-.6)))), 14.);
        c += vec3(.9,.7,.82) * sun * (1. - smoothstep(.7, .85, uT)) * .5;
        c = mix(c, vec3(.05,.04,.06), smoothstep(-.05,-.45,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(170, 40, 20)), skyMat));
  const starGeo = keep(new THREE.BufferGeometry());
  { const n = 800, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = V(Math.random() - 0.5, Math.random() * 0.8 + 0.06, Math.random() - 0.5).normalize().multiplyScalar(130); a.set([v.x, v.y, v.z], i * 3); } starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
  const starMat = keep(new THREE.PointsMaterial({ color: C(P.soft).multiplyScalar(1.4), size: 0.35, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  scene.add(new THREE.Points(starGeo, starMat));
  scene.fog = new THREE.FogExp2(0x222a30, 0.008);

  // ---- light ------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xe9eef2, 0x181d20, 0.8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf6f8fa, 2.0);
  sun.castShadow = !narrow; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 80 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x7f9aae, 0.6); rim.position.set(14, 6, -16); scene.add(rim);

  // ---- the base: a cutaway of the ground, with the tank vault open at the front --------
  const SW = 32, SD = 22, DEPTH = 3.2;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#242B30', 0.08], ['#3D454A', 0.16], ['#4A555D', 0.3], ['#313A40', 0.22], ['#54616B', 0.24]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping;
  const soil = std(0xffffff, { map: strata, roughness: 0.95 });
  const VA = { x0: 2.2, x1: 13.2, z0: 4.6, z1: SD / 2 };       // the tank vault, open at the front
  const block = (x0, x1, z0, z1) => { const m = box(x1 - x0, DEPTH, z1 - z0, soil, (x0 + x1) / 2, -DEPTH / 2, (z0 + z1) / 2); m.receiveShadow = true; return m; };
  block(-SW / 2, VA.x0, -SD / 2, SD / 2); block(VA.x0, SW / 2, -SD / 2, VA.z0); block(VA.x1, SW / 2, VA.z0, SD / 2);
  box(VA.x1 - VA.x0, 0.25, VA.z1 - VA.z0, std(0x6b6370, { roughness: 0.9 }), (VA.x0 + VA.x1) / 2, -DEPTH + 0.125, (VA.z0 + VA.z1) / 2);
  // concrete vault walls, lit from inside
  const vaultMat = std(0x8c8290, { roughness: 0.85, emissive: C(P.plum4), emissiveIntensity: 0.06 });
  box(0.12, DEPTH, VA.z1 - VA.z0, vaultMat, VA.x0 + 0.06, -DEPTH / 2, (VA.z0 + VA.z1) / 2); box(0.12, DEPTH, VA.z1 - VA.z0, vaultMat, VA.x1 - 0.06, -DEPTH / 2, (VA.z0 + VA.z1) / 2);
  box(VA.x1 - VA.x0, DEPTH, 0.12, vaultMat, (VA.x0 + VA.x1) / 2, -DEPTH / 2, VA.z0 + 0.06);
  const vaultLight = new THREE.PointLight(0xc9d5de, 0, 12, 2); vaultLight.position.set((VA.x0 + VA.x1) / 2, -0.8, VA.z1 - 1.5); scene.add(vaultLight);
  // a glass slab over the vault, so the tanks show from above too
  const glassTop = mesh(new THREE.BoxGeometry(VA.x1 - VA.x0, 0.06, VA.z1 - VA.z0), keep(new THREE.MeshStandardMaterial({ color: 0x262d32, transparent: true, opacity: 0.35, roughness: 0.15, metalness: 0.3 })), scene, false);
  glassTop.position.set((VA.x0 + VA.x1) / 2, -0.03, (VA.z0 + VA.z1) / 2);
  // glowing rim around the top edge
  {
    const pts = [V(-SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, -SD / 2)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
    mesh(new THREE.TubeGeometry(curve, 200, 0.05, 6, false), glow(P.plum2, 2), scene, false);
    const low = new THREE.CatmullRomCurve3(pts.map((p) => V(p.x, -DEPTH, p.z)), false, 'catmullrom', 0);
    mesh(new THREE.TubeGeometry(low, 200, 0.035, 6, false), glow(P.plum4, 1.4), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(52, 38), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -DEPTH - 0.6;

  // ---- surfaces: forecourt, parking, sidewalk, verges, the road ----------------------
  const asphalt = std(0x3a3540, { roughness: 0.92 });
  const seamTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b5aab5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.strokeStyle = 'rgba(58,65,70,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }).t;
  seamTex.wrapS = seamTex.wrapT = THREE.RepeatWrapping; seamTex.repeat.set(7, 5);
  const concrete = std(0xffffff, { map: seamTex, roughness: 0.85 });
  const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#525B62'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = ['rgba(100,112,120,.35)', 'rgba(48,55,60,.35)', 'rgba(128,141,150,.25)'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }).t;
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(8, 6);
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  plane(SW, SD, std(0xffffff, { map: grassTex, roughness: 0.95 }), 0, 0, 0.001);
  plane(12.6, 6.0, asphalt, -7.6, -0.6, 0.01);                   // parking in front of the store
  plane(13.8, 9.2, concrete, 8.2, -0.6, 0.012);                   // forecourt, light concrete
  plane(2.6, SD, asphalt, 14.4, 0, 0.014);                        // the road along the right
  plane(13.2, 0.8, std(0xb5aab5, { roughness: 0.8 }), -7.6, -2.75, 0.02);  // sidewalk
  plane(1.6, 14.8, asphalt, 1.1, 2.6, 0.013);                    // the drive between parking and forecourt
  plane(7.0, 2.8, asphalt, -9.4, 7.4, 0.012);                    // the car wash lane
  // curbs
  const curbMat = std(0xcfd5d9, { roughness: 0.7 });
  [[-7.6, 2.42, 12.6, 0.12], [8.2, 4.0, 13.8, 0.12]].forEach(([x, z, w, d]) => box(w, 0.1, d, curbMat, x, 0.05, z));
  box(0.12, 0.1, SD, curbMat, 13.05, 0.05, 0);
  // lane and bay markings
  const lineMat = glow(P.soft, 0.9);
  for (let i = 0; i < 9; i++) { box(0.06, 0.01, 0.9, lineMat, 14.4, 0.03, -10 + i * 2.5, scene, false); }
  for (let i = 0; i < 8; i++) { box(0.05, 0.01, 2.4, lineMat, -13.2 + i * 1.5, 0.03, 0.4, scene, false); }

  // ---- the store, with the roof lifted off -----------------------------------------
  const S = { x0: -13.6, x1: -1.6, z0: -9.8, z1: -3.2, h: 2.4 };
  const trimMat0 = () => std(P.plum, { roughness: 0.5 });
  const wallMat = std(0xe1e6e9, { roughness: 0.8 });
  const trimMat = std(P.plum, { roughness: 0.5 });
  box(S.x1 - S.x0, 0.08, S.z1 - S.z0, std(0x9a8f98, { roughness: 0.6 }), (S.x0 + S.x1) / 2, 0.04, (S.z0 + S.z1) / 2);
  box(S.x1 - S.x0, S.h, 0.18, wallMat, (S.x0 + S.x1) / 2, S.h / 2, S.z0);
  box(0.18, S.h, S.z1 - S.z0, wallMat, S.x0, S.h / 2, (S.z0 + S.z1) / 2);
  box(0.18, S.h, S.z1 - S.z0, wallMat, S.x1, S.h / 2, (S.z0 + S.z1) / 2);
  box(S.x1 - S.x0 + 0.04, 0.35, 0.2, trimMat0(), (S.x0 + S.x1) / 2, 0.18, S.z0 - 0.01);
  box(0.2, 0.35, S.z1 - S.z0, trimMat0(), S.x0 - 0.01, 0.18, (S.z0 + S.z1) / 2);
  box(0.2, 0.35, S.z1 - S.z0, trimMat0(), S.x1 + 0.01, 0.18, (S.z0 + S.z1) / 2);
  // the storefront: glass with mullions, a plum fascia and the store's name
  const glassMat = keep(new THREE.MeshStandardMaterial({ color: 0x303940, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.4 }));
  mesh(new THREE.BoxGeometry(S.x1 - S.x0, S.h - 0.5, 0.05), glassMat, scene, false).position.set((S.x0 + S.x1) / 2, (S.h - 0.5) / 2 + 0.05, S.z1);
  for (let i = 0; i <= 8; i++) { box(0.06, S.h - 0.4, 0.08, trimMat, S.x0 + i * ((S.x1 - S.x0) / 8), (S.h - 0.4) / 2, S.z1); }
  const nameTex = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#3E5A6E'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.font = '800 66px "Work Sans", system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('JUARA MART', 40, 88);
    g.fillStyle = '#C9D5DE'; g.font = '700 28px Work Sans, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('STORE 101 · KUALA LUMPUR', w - 36, 82);
  }).t;
  const fascia = box(S.x1 - S.x0 + 0.3, 0.5, 0.3, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, map: nameTex, emissive: 0xffffff, emissiveMap: nameTex, emissiveIntensity: 0.4, roughness: 0.5 })), (S.x0 + S.x1) / 2, S.h - 0.2, S.z1 + 0.04);
  const openTex = canvasTex(256, 96, (g, w, h) => { rr(g, 6, 6, w - 12, h - 12, 20); g.fillStyle = '#15803d'; g.fill(); g.fillStyle = '#fff'; g.font = '800 54px Work Sans, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('OPEN', w / 2, 68); }).t;
  const openSign = mesh(new THREE.PlaneGeometry(0.8, 0.3), keep(new THREE.MeshBasicMaterial({ map: openTex, toneMapped: false, transparent: true })), scene, false); openSign.position.set(S.x1 - 2.4, 1.3, S.z1 + 0.05);
  // a roof over the back office only; the shop floor stays open to view
  box(3.6, 0.14, 2.6, std(0x8a7f88), S.x1 - 1.8, S.h + 0.07, S.z0 + 1.3);
  const interior = new THREE.PointLight(0xf6f8fa, 0, 16, 1.6); interior.position.set(-7.6, 2.2, -6.5); scene.add(interior);
  const ceilPanels = [];
  for (let i = 0; i < 4; i++) { const pnl = box(1.6, 0.04, 0.4, glow(0xf9fbfc, 1.6), -12 + i * 2.6, S.h - 0.1, -6.4, scene, false); ceilPanels.push(pnl); }
  // the counter, the register screen and the backbar of tobacco, reload cards behind glass
  box(3.2, 0.6, 0.7, std(P.plum6, { roughness: 0.5 }), -3.6, 0.3, -4.6);
  box(3.3, 0.05, 0.8, std(0xe9eef2, { roughness: 0.3, metalness: 0.2 }), -3.6, 0.62, -4.6);
  const regTex = canvasTex(256, 160);
  const regScreen = mesh(new THREE.PlaneGeometry(0.46, 0.29), keep(new THREE.MeshBasicMaterial({ map: regTex.t, toneMapped: false })), scene, false);
  regScreen.position.set(-3.0, 0.9, -4.7); regScreen.rotation.x = -0.35;
  box(0.48, 0.32, 0.04, std(0x1a1a20), -3.0, 0.9, -4.73).rotation.x = -0.35;
  box(3.4, 1.7, 0.4, std(0x303940), -3.6, 0.95, -6.0);
  const packs = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.1, 0.14, 0.06)), std(0xffffff, { roughness: 0.6 }), 160);
  {
    const o = new THREE.Object3D(), cs = [P.plum2, P.soft, P.rose, P.plum4, 0xffffff, P.plum]; let k = 0;
    for (let r = 0; r < 8; r++) { for (let c = 0; c < 20; c++) { o.position.set(-5.15 + c * 0.16, 0.3 + r * 0.19, -5.78); o.updateMatrix(); packs.setMatrixAt(k, o.matrix); packs.setColorAt(k, C(cs[(r * 7 + c * 3) % cs.length])); k++; } }
    scene.add(packs);
  }
  const lotto = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.16, 0.22, 0.04)), glow(0xffffff, 1.2), 12);
  { const o = new THREE.Object3D(); for (let i = 0; i < 12; i++) { o.position.set(-4.9 + (i % 6) * 0.2, 0.8 + Math.floor(i / 6) * 0.26, -4.24); o.updateMatrix(); lotto.setMatrixAt(i, o.matrix); lotto.setColorAt(i, C([P.plum2, P.rose, P.soft][i % 3]).multiplyScalar(1.2)); } scene.add(lotto); }
  // aisles of shelves, the beer coolers along the back wall, a coffee bar
  const prod = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.14, 0.2, 0.14)), std(0xffffff, { roughness: 0.6 }), 600);
  {
    const o = new THREE.Object3D(), cs = [P.plum2, P.soft, P.rose, P.plum4, 0xe1e6e9, P.plum, 0x8aa5b9]; let k = 0;
    [-7.9, -6.7, -5.5].forEach((z) => {
      box(5.2, 1.1, 0.6, std(0xc5cbcf, { roughness: 0.7 }), -10.0, 0.55, z);
      for (let lvl = 0; lvl < 3; lvl++) { for (let i = 0; i < 30; i++) { [-1, 1].forEach((sd) => { if (k >= 600) { return; } o.position.set(-12.4 + i * 0.165, 0.27 + lvl * 0.34, z + sd * 0.32); o.updateMatrix(); prod.setMatrixAt(k, o.matrix); prod.setColorAt(k, C(cs[(i * 5 + lvl * 3 + (sd > 0 ? 1 : 0)) % cs.length])); k++; }); } }
    });
    prod.count = k; scene.add(prod);
  }
  const coolerMat = keep(new THREE.MeshStandardMaterial({ color: 0x2a2632, emissive: C(0xf6f8fa), emissiveIntensity: 0.9, roughness: 0.2 }));
  for (let i = 0; i < 7; i++) { box(1.05, 1.9, 0.12, coolerMat, -13.0 + i * 1.12 + 0.55, 1.0, S.z0 + 0.2); box(0.04, 1.9, 0.16, trimMat, -13.0 + i * 1.12, 1.0, S.z0 + 0.22); }
  box(1.6, 0.9, 0.7, std(P.plum6), -12.4, 0.45, -4.2);
  box(0.4, 0.5, 0.3, std(0x1c1a20, { metalness: 0.6 }), -12.7, 1.15, -4.2);
  // the back office and its drop safe
  box(0.12, S.h, 2.6, wallMat, S.x1 - 3.6, S.h / 2, S.z0 + 1.3);
  const safe = box(0.7, 0.8, 0.6, std(0x2a2832, { metalness: 0.7, roughness: 0.35 }), S.x1 - 1.0, 0.4, S.z0 + 0.7);
  const safeGlow = box(0.4, 0.04, 0.02, glow(P.plum2, 0), S.x1 - 1.0, 0.72, S.z0 + 1.01, scene, false);
  const envelope = box(0.24, 0.14, 0.01, std(0xe9eef2, { emissive: C(0xe9eef2), emissiveIntensity: 0.4 }), S.x1 - 1.0, 1.4, S.z0 + 1.06, scene, false);
  envelope.visible = false;
  // LPG cylinder exchange cage and an ice chest by the door
  const cage = new THREE.Group(); cage.position.set(-2.3, 0, -2.6); scene.add(cage);
  mesh(new THREE.BoxGeometry(1.0, 1.1, 0.5), keep(new THREE.MeshStandardMaterial({ color: 0xb5c3ce, wireframe: true })), cage, false).position.y = 0.55;
  for (let i = 0; i < 6; i++) { const cy = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 12), std(i % 2 ? 0xe9eef2 : P.plum2, { metalness: 0.3, roughness: 0.4 }), cage); cy.position.set(-0.36 + (i % 3) * 0.36, 0.25 + Math.floor(i / 3) * 0.5, 0); }
  box(1.0, 0.8, 0.5, std(0xe9eef2), -12.6, 0.4, -2.6);
  // people: a cashier, a customer at the counter, shoppers
  const person = (x, z, color, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0.05, z); g.rotation.y = ry; scene.add(g);
    mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10), std(color, { roughness: 0.6 }), g).position.y = 0.45;
    mesh(new THREE.SphereGeometry(0.13, 12, 10), std(0xc4d0d8, { roughness: 0.6 }), g).position.y = 0.95;
    return g;
  };
  person(-3.4, -5.3, P.plum);                      // the cashier
  const customer = person(-3.1, -3.85, 0x54616b, Math.PI);
  person(-9.2, -7.3, P.rose, 0.6); person(-11.6, -6.1, P.plum4, -1.2);

  // ---- landscaping, parked cars and the car wash bay -----------------------------------
  {
    const crown = std(0x56636d, { roughness: 0.9, flatShading: true }), trunk = std(0x38424a);
    const tree = (x, z, s2 = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s2); scene.add(g); mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.6, 6), trunk, g).position.y = 0.3; const c = mesh(new THREE.IcosahedronGeometry(0.55, 0), crown, g); c.position.y = 0.95; c.scale.y = 1.15; return g; };
    [[-15, -9.8], [-15, -7], [-15, 9.2], [-12.5, 9.6], [-9.6, 9.6], [-6.6, 9.6], [-3.6, 9.6], [-0.6, 9.8], [0.4, -9.8], [3, -9.6], [6, -9.6], [9, -9.6], [12, -9.6], [15.4, -9.6], [15.4, 9.6], [-15.2, 2.8], [-15.2, 0]].forEach(([x, z], i) => tree(x, z, 0.8 + (i % 3) * 0.18));
    const bush = std(0x62707a, { roughness: 0.9, flatShading: true });
    for (let i = 0; i < 18; i++) { const b = mesh(new THREE.IcosahedronGeometry(0.28, 0), bush); b.position.set(-13.4 + i * 0.7, 0.18, -2.25); b.scale.set(1, 0.7, 1); }
    // parked cars in the stalls
    const carM = [std(0xcfd5d9, { metalness: 0.5, roughness: 0.35 }), std(0x3a3540, { metalness: 0.5, roughness: 0.35 }), std(P.rose, { metalness: 0.5, roughness: 0.35 })];
    [[-12.45, 0], [-10.95, 2], [-6.45, 1], [-3.45, 0]].forEach(([x, c]) => {
      const g = new THREE.Group(); g.position.set(x, 0, 0.5); scene.add(g);
      mesh(new THREE.BoxGeometry(0.9, 0.42, 2.0), carM[c], g).position.y = 0.32;
      mesh(new THREE.BoxGeometry(0.82, 0.34, 1.1), glassM0(), g).position.set(0, 0.68, -0.1);
    });
    // the car wash bay: an arch with brushes, a glowing entry and its sign
    const cw = new THREE.Group(); cw.position.set(-12.2, 0, 7.4); cw.scale.setScalar(0.72); scene.add(cw);
    box(4.6, 2.0, 0.2, std(0xe1e6e9), 0, 1.0, -1.7, cw); box(4.6, 2.0, 0.2, std(0xe1e6e9), 0, 1.0, 1.7, cw);
    box(4.8, 0.2, 3.6, std(P.plum, { roughness: 0.5 }), 0, 2.1, 0, cw);
    box(0.08, 0.06, 3.3, glow(P.plum2, 2.2), -2.35, 1.95, 0, cw, false); box(0.08, 0.06, 3.3, glow(P.plum2, 2.2), 2.35, 1.95, 0, cw, false);
    [-0.9, 0.9].forEach((zz) => { const br = mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 12), std(P.plum2, { roughness: 0.9 }), cw); br.position.set(0.6, 0.85, zz); });
    const cwTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 64px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('CAR WASH', w / 2, 70); g.fillStyle = '#C9D5DE'; g.font = '700 26px Work Sans, sans-serif'; g.fillText('ENTER YOUR 5-DIGIT CODE', w / 2, 108); }).t;
    const cs2 = mesh(new THREE.PlaneGeometry(2.2, 0.55), keep(new THREE.MeshBasicMaterial({ map: cwTex, toneMapped: false })), cw, false); cs2.position.set(2.42, 1.6, 0); cs2.rotation.y = Math.PI / 2;
  }

  // ---- the forecourt: canopy with LED edges, eight pumps on four islands --------------
  const CAN = { x0: 2.0, x1: 14.0, z0: -5.0, z1: 3.4, y: 2.9 };
  const canopy = box(CAN.x1 - CAN.x0, 0.36, CAN.z1 - CAN.z0, std(0xe9eef2, { roughness: 0.6 }), (CAN.x0 + CAN.x1) / 2, CAN.y, (CAN.z0 + CAN.z1) / 2);
  canopy.castShadow = true;
  const ledMat = glow(P.plum2, 1.6);
  const canTex = canvasTex(1024, 64, (g, w, h) => { g.fillStyle = '#3E5A6E'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '800 40px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('JUARA MART  ·  FUEL', w / 2, 46); }).t;
  const canFascia = box(CAN.x1 - CAN.x0 + 0.06, 0.38, 0.06, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, map: canTex, emissive: 0xffffff, emissiveMap: canTex, emissiveIntensity: 0.5 })), (CAN.x0 + CAN.x1) / 2, CAN.y, CAN.z1 + 0.04, scene, false);
  box(CAN.x1 - CAN.x0 + 0.04, 0.08, 0.04, ledMat, (CAN.x0 + CAN.x1) / 2, CAN.y - 0.1, CAN.z1 + 0.01, scene, false);
  box(CAN.x1 - CAN.x0 + 0.04, 0.08, 0.04, ledMat, (CAN.x0 + CAN.x1) / 2, CAN.y - 0.1, CAN.z0 - 0.01, scene, false);
  const underPanels = glow(0xf9fbfc, 1.4);
  for (let i = 0; i < 4; i++) { for (let j = 0; j < 2; j++) { box(1.6, 0.03, 0.9, underPanels, 3.7 + i * 3.1, CAN.y - 0.2, -2.6 + j * 3.2, scene, false); } }
  [[2.6, -4.4], [13.4, -4.4], [2.6, 2.8], [13.4, 2.8]].forEach(([x, z]) => box(0.3, CAN.y, 0.3, std(0x5a4d5a), x, CAN.y / 2, z));
  const canLight = new THREE.PointLight(0xf6f8fa, 0, 18, 1.6); canLight.position.set(8, 2.4, -0.8); scene.add(canLight);
  const pumps = [];
  for (let i = 0; i < 4; i++) {
    const x = 3.7 + i * 3.1;
    box(0.7, 0.18, 3.6, std(0x9a8f98), x, 0.09, -0.8);
    [-1.6, 0.0].forEach((dz, j) => {
      const z = -0.8 + (j ? 0.9 : -0.9);
      const g = new THREE.Group(); g.position.set(x, 0.18, z); scene.add(g);
      mesh(new THREE.BoxGeometry(0.5, 1.15, 0.42), std(0xe9eef2, { roughness: 0.45 }), g).position.y = 0.58;
      mesh(new THREE.BoxGeometry(0.52, 0.2, 0.44), std(P.plum, { roughness: 0.4 }), g).position.y = 1.2;
      const tex = canvasTex(128, 96);
      const scr = mesh(new THREE.PlaneGeometry(0.34, 0.25), keep(new THREE.MeshBasicMaterial({ map: tex.t, toneMapped: false })), g, false);
      scr.position.set(0.252, 0.82, 0); scr.rotation.y = Math.PI / 2;
      const scr2 = mesh(new THREE.PlaneGeometry(0.34, 0.25), keep(new THREE.MeshBasicMaterial({ map: tex.t, toneMapped: false })), g, false);
      scr2.position.set(-0.252, 0.82, 0); scr2.rotation.y = -Math.PI / 2;
      pumps.push({ g, tex, n: i * 2 + j + 1, sale: 0 });
    });
  }
  const drawPump = (pm, sale, gal, active) => {
    const g = pm.tex.g, w = 128, h = 96;
    g.fillStyle = '#0b0a0e'; g.fillRect(0, 0, w, h);
    g.fillStyle = active ? '#C9D5DE' : 'rgba(201,213,222,.5)'; g.font = '700 14px Work Sans, sans-serif'; g.fillText(`PUMP ${pm.n}`, 8, 18);
    g.font = '700 26px ui-monospace, Menlo, monospace'; g.fillStyle = '#ffffff'; g.fillText(`RM${sale.toFixed(2)}`, 8, 52);
    g.font = '600 18px ui-monospace, Menlo, monospace'; g.fillStyle = '#C9D5DE'; g.fillText(`${gal.toFixed(3)} L`, 8, 80);
    pm.tex.t.needsUpdate = true;
  };
  pumps.forEach((pm) => drawPump(pm, 0, 0, false));

  // ---- the price sign by the road: cash and credit per grade -----------------------
  const signTex = canvasTex(512, 640);
  const GR = [['RON95', 2.05, 2.05], ['RON97', 3.18, 3.18], ['RON100', 4.00, 4.00], ['DIESEL', 3.35, 3.35]];
  const drawSign = (k) => {
    const g = signTex.g, w = 512, h = 640;
    g.fillStyle = '#3E5A6E'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.font = '800 54px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('JUARA MART', w / 2, 74);
    g.fillStyle = '#C9D5DE'; g.font = '700 26px Work Sans, sans-serif'; g.fillText('PUMP        MEMBER', w / 2 + 90, 122); g.textAlign = 'left';
    GR.forEach(([n, cr, ca], i) => {
      const y = 150 + i * 116; g.fillStyle = '#0c0b10'; rr(g, 20, y, w - 40, 96, 12); g.fill();
      g.fillStyle = '#E9EEF2'; g.font = '700 26px Work Sans, sans-serif'; g.fillText(n, 40, y + 58);
      g.fillStyle = '#C9D5DE'; g.font = '700 46px ui-monospace, Menlo, monospace'; g.fillText((k > 0.5 ? ca : ca).toFixed(2), 210, y + 64);
      g.fillStyle = '#ffffff'; g.fillText(cr.toFixed(2), 360, y + 64);
    });
    signTex.t.needsUpdate = true;
  };
  drawSign(0);
  const sign = new THREE.Group(); sign.position.set(14.3, 0, 8.6); sign.rotation.y = -0.5; scene.add(sign);
  box(0.25, 2.2, 0.25, std(0x5a4d5a), 0, 1.1, 0, sign);
  const signFace = mesh(new THREE.PlaneGeometry(1.7, 2.12), keep(new THREE.MeshBasicMaterial({ map: signTex.t, toneMapped: false })), sign, false); signFace.position.set(0, 3.3, 0.08);
  box(1.84, 2.26, 0.14, std(0x2a2630, { metalness: 0.5 }), 0, 3.3, 0, sign);

  // ---- the four fuel tanks in the vault, with their fuel levels ----------------------
  const TANKS = [['T1 RON95', 12000, 0.2, 5.0, 6.3], ['T2 RON95', 10000, 0.48, 10.4, 6.3], ['T3 RON97', 8000, 0.55, 5.0, 9.0], ['T4 DIESEL', 10000, 0.4, 10.4, 9.0]];
  const TY = -1.75, TR = 0.85, TL = 4.4;
  const tanks = TANKS.map(([name, cap, level, x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, TY, z); scene.add(g);
    const shell = mesh(new THREE.CylinderGeometry(TR, TR, TL, 36, 1, true), keep(new THREE.MeshStandardMaterial({ color: 0xc9d5de, transparent: true, opacity: 0.18, roughness: 0.2, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false })), g, false);
    shell.rotation.z = Math.PI / 2;
    [-1, 1].forEach((sd) => { const cap2 = mesh(new THREE.CircleGeometry(TR, 36), keep(new THREE.MeshStandardMaterial({ color: 0xc9d5de, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })), g, false); cap2.position.x = sd * TL / 2; cap2.rotation.y = Math.PI / 2; });
    [-1.4, 0, 1.4].forEach((xx) => { const ring = mesh(new THREE.TorusGeometry(TR + 0.01, 0.025, 6, 36), std(0x9a8f98, { metalness: 0.6 }), g, false); ring.position.x = xx; ring.rotation.y = Math.PI / 2; });
    // the fuel: an inner cylinder cut at the level in a shader
    const fuelMat = keep(new THREE.ShaderMaterial({
      transparent: true, uniforms: { uLevel: { value: TY - TR + level * 2 * TR }, uC: { value: C(i === 3 ? P.rose : i === 2 ? P.plum2 : P.plum4) } },
      vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float uLevel; uniform vec3 uC; varying vec3 vW; varying vec3 vN; void main(){ if (vW.y > uLevel) discard; float f = .55 + .45 * abs(vN.z); gl_FragColor = vec4(uC * (1.1 + f * .9), .82); }',
      side: THREE.DoubleSide, depthWrite: false,
    }));
    const fuel = mesh(new THREE.CylinderGeometry(TR - 0.04, TR - 0.04, TL - 0.08, 36), fuelMat, g, false); fuel.rotation.z = Math.PI / 2;
    const surf = mesh(new THREE.PlaneGeometry(TL - 0.1, 1), glow(i === 3 ? P.rose : P.plum2, 1.4, { transparent: true, opacity: 0.8, side: THREE.DoubleSide }), g, false); surf.rotation.x = -Math.PI / 2;
    const lab = canvasTex(512, 128);
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lab.t, transparent: true, depthWrite: false, toneMapped: false }))); sp.scale.set(2.2, 0.55, 1); sp.position.set(0, TR + 0.5, 0.4); g.add(sp);
    // the fill port on the surface above
    box(0.22, 0.12, 0.22, std(0x9a8f98, { metalness: 0.6 }), x - 1.6, 0.06, z - 0.6, scene, true);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, Math.abs(TY) + 0.2, 8), std(0x9a8f98, { metalness: 0.6 }), scene, false).position.set(x - 1.6, TY / 2, z - 0.6);
    return { g, name, cap, level, base: level, fuelMat, surf, lab, x, z };
  });
  const drawTankLabel = (tk) => {
    const g = tk.lab.g, w = 512, h = 128; g.clearRect(0, 0, w, h);
    rr(g, 4, 4, w - 8, h - 8, 26); g.fillStyle = 'rgba(15,17,21,.86)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = '#fff'; g.font = '700 40px "Work Sans", system-ui, sans-serif'; g.fillText(tk.name, 26, 56);
    g.fillStyle = '#C9D5DE'; g.font = '700 30px Work Sans, sans-serif'; g.fillText(`${Math.round(tk.level * tk.cap).toLocaleString('en-MY')} L · ${Math.round(tk.level * 100)}%`, 26, 100);
    tk.lab.t.needsUpdate = true;
  };
  const setTank = (tk, level) => {
    tk.level = level; const y = TY - TR + level * 2 * TR; tk.fuelMat.uniforms.uLevel.value = y;
    const d = y - TY; const chord = 2 * Math.sqrt(Math.max(0.001, (TR - 0.05) ** 2 - d * d));
    tk.surf.position.y = d; tk.surf.scale.y = chord; drawTankLabel(tk);
  };
  tanks.forEach((tk) => setTank(tk, tk.base));

  // ---- cars: the Phantom and the 911 (badge-free, in the page's palette) ---------------
  const tyreM = std(0x0d0e12, { roughness: 0.85 }), chromeM = std(0xe1e6e9, { metalness: 1, roughness: 0.22 }), darkM = std(0x15161b, { roughness: 0.5, metalness: 0.3 }), glassM2 = std(0x0b0c10, { roughness: 0.18, metalness: 0.5 });
  const headM = glow(0xf9fbfc, 3), tailM = glow(0xc9d5de, 2.6);
  const carPaint = (color) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.25 }));
  const shapeOf = (pts) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) { sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); } else { sh.lineTo(p[0], p[1]); } } sh.closePath(); return sh; };
  const slab = (g, pts, depth, m, bevel = 0.08, z = 0) => { const me = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12 })), m); me.position.z = z - depth / 2; me.castShadow = true; g.add(me); return me; };
  const part = (g, geo, m, x, y, z) => { const me = new THREE.Mesh(keep(geo), m); me.position.set(x, y, z); g.add(me); return me; };
  const makePhantom = (color) => {
    const g = new THREE.Group(); const body = carPaint(color); const Wd = 1.92;
    slab(g, [[-2.72, 0.36], [2.66, 0.36], [2.78, 0.42], [2.8, 1.02], [2.74, 1.1], [1.0, 1.18], [0.72, 1.2], [0.16, 1.66, -0.1, 1.7], [-1.55, 1.7], [-1.95, 1.66, -2.3, 1.2], [-2.7, 1.16], [-2.8, 1.08], [-2.82, 0.5]], Wd - 0.16, body, 0.08);
    slab(g, [[0.62, 1.24], [0.1, 1.62, -0.12, 1.64], [-1.5, 1.64], [-1.88, 1.6, -2.18, 1.24]], Wd - 0.02, glassM2, 0.02);
    part(g, new THREE.BoxGeometry(5.3, 0.03, Wd + 0.03), chromeM, 0, 1.02, 0);
    part(g, new THREE.BoxGeometry(0.12, 0.66, 0.8), chromeM, 2.86, 0.77, 0);
    for (let i = 0; i < 9; i++) { part(g, new THREE.BoxGeometry(0.04, 0.48, 0.025), chromeM, 2.94, 0.78, -0.28 + i * 0.07); }
    [0.62, -0.62].forEach((z) => { part(g, new THREE.BoxGeometry(0.05, 0.1, 0.36), headM, 2.84, 0.94, z); part(g, new THREE.BoxGeometry(0.05, 0.12, 0.3), tailM, -2.86, 1.0, z); });
    [[1.78, 1], [1.78, -1], [-1.72, 1], [-1.72, -1]].forEach(([x, sd]) => {
      const t = part(g, new THREE.CylinderGeometry(0.46, 0.46, 0.3, 24), tyreM, x, 0.46, sd * 0.83); t.rotation.x = Math.PI / 2;
      const d = part(g, new THREE.CylinderGeometry(0.33, 0.33, 0.31, 24), chromeM, x, 0.46, sd * 0.84); d.rotation.x = Math.PI / 2;
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    scene.add(g); return g;
  };
  const make911 = (color, stripe) => {
    const g = new THREE.Group(); const body = carPaint(color); const Wd = 1.8;
    slab(g, [[-2.2, 0.32], [2.12, 0.32], [2.26, 0.4], [2.28, 0.56, 2.18, 0.62], [1.0, 0.8], [-1.0, 0.84], [-2.0, 0.8], [-2.26, 0.72], [-2.3, 0.44]], Wd - 0.3, body, 0.09);
    slab(g, [[1.0, 0.8], [0.3, 1.22, -0.1, 1.25], [-0.7, 1.23, -1.5, 0.95], [-2.0, 0.8]], Wd - 0.5, body, 0.08);
    slab(g, [[0.86, 0.86], [0.28, 1.19, -0.1, 1.21], [-0.55, 1.19, -1.1, 0.99], [-0.95, 0.88]], Wd - 0.32, glassM2, 0.03);
    [1, -1].forEach((sd) => slab(g, [[0.74, 0.62], [0.95, 0.66], [1.38, 0.86, 1.82, 0.66], [2.24, 0.6], [2.3, 0.74, 2.12, 0.86], [1.5, 0.93, 0.8, 0.82]], 0.4, body, 0.1, sd * 0.6));
    [1, -1].forEach((sd) => slab(g, [[-2.24, 0.5], [-1.82, 0.62], [-1.36, 0.88, -0.9, 0.62], [-0.62, 0.6], [-0.62, 0.82, -1.3, 0.95], [-2.05, 0.9, -2.26, 0.76]], 0.46, body, 0.12, sd * 0.7));
    [1, -1].forEach((sd) => { const lens = part(g, new THREE.CylinderGeometry(0.115, 0.115, 0.09, 24), headM, 2.26, 0.765, sd * 0.6); lens.rotation.z = Math.PI / 2 - 0.4; });
    part(g, new THREE.BoxGeometry(0.05, 0.06, Wd - 0.08), tailM, -2.36, 0.78, 0);
    if (stripe) { const st = part(g, new THREE.BoxGeometry(1.3, 0.012, 0.11), glow(stripe, 0.9), 1.6, 0.81, -0.16); st.rotation.z = -0.15; }
    [[1.38, 1], [1.38, -1], [-1.36, 1], [-1.36, -1]].forEach(([x, sd]) => {
      const t = part(g, new THREE.CylinderGeometry(0.37, 0.37, 0.28, 24), tyreM, x, 0.37, sd * 0.78); t.rotation.x = Math.PI / 2;
      const r = part(g, new THREE.CylinderGeometry(0.26, 0.26, 0.29, 24), darkM, x, 0.37, sd * 0.79); r.rotation.x = Math.PI / 2;
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    scene.add(g); return g;
  };
  const CAR_S = 0.42;
  const phantom = makePhantom(0x4b4f5c); phantom.scale.setScalar(CAR_S); phantom.position.set(5.25, 0.02, -1.7); phantom.rotation.y = -Math.PI / 2;
  const p911 = make911(0xe9eef2, 0x54768e); p911.scale.setScalar(CAR_S);
  const p911b = make911(P.plum4, null); p911b.scale.setScalar(CAR_S); p911b.position.set(-9.6, 0.02, 0.6); p911b.rotation.y = Math.PI;
  const path911 = new THREE.CatmullRomCurve3([V(14.4, 0.02, 11), V(14.4, 0.02, 5), V(12.0, 0.02, 3.6), V(8.4, 0.02, 2.2), V(8.35, 0.02, -0.6)]);

  // ---- delivery trucks: the snack truck at the store, the fuel tanker over the tanks ------
  const truck = new THREE.Group(); truck.position.set(0.9, 0, -5.6); scene.add(truck);
  {
    box(1.2, 1.5, 2.8, std(0xe9eef2, { roughness: 0.5 }), 0, 1.0, 0.3, truck);
    box(1.2, 1.05, 1.0, std(P.plum, { roughness: 0.4 }), 0, 0.78, 2.2, truck);
    box(1.22, 0.36, 0.5, glassM2, 0, 1.05, 2.45, truck);
    const tt = canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#E9EEF2'; g.fillRect(0, 0, w, h); g.fillStyle = '#54768E'; g.font = '800 52px "Work Sans", system-ui, sans-serif'; g.fillText('DIRECT STORE', 24, 66); g.fillText('DELIVERY', 24, 128); });
    [-1, 1].forEach((sd) => { const pl = mesh(new THREE.PlaneGeometry(2.6, 0.8), keep(new THREE.MeshBasicMaterial({ map: tt.t })), truck, false); pl.position.set(sd * 0.61, 1.1, 0.3); pl.rotation.y = sd * Math.PI / 2; });
    [[-0.9, 1], [-0.9, -1], [1.9, 1], [1.9, -1]].forEach(([z, sd]) => { const w = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 16), tyreM, truck); w.rotation.z = Math.PI / 2; w.position.set(sd * 0.55, 0.26, z); });
    truck.rotation.y = Math.PI;
  }
  const tanker = new THREE.Group(); scene.add(tanker);
  {
    box(1.2, 1.1, 1.3, std(P.plum, { roughness: 0.4 }), 3.6, 0.85, 0, tanker);
    box(1.22, 0.36, 0.6, glassM2, 3.9, 1.1, 0, tanker).rotation.y = Math.PI / 2;
    const tk = mesh(new THREE.CylinderGeometry(0.62, 0.62, 5.2, 28), std(0xe1e6e9, { metalness: 0.85, roughness: 0.22 }), tanker); tk.rotation.z = Math.PI / 2; tk.position.set(0.1, 1.05, 0);
    [-2.2, -0.4, 1.4, 3.6].forEach((x) => [-1, 1].forEach((sd) => { const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), tyreM, tanker); w.rotation.x = Math.PI / 2; w.position.set(x, 0.28, sd * 0.56); }));
    const band = mesh(new THREE.CylinderGeometry(0.63, 0.63, 0.12, 28), glow(P.plum2, 1.2), tanker, false); band.rotation.z = Math.PI / 2; band.position.set(0.1, 1.05, 0);
  }
  const hoseMat = std(0x1c1a20, { roughness: 0.6 });
  let hose = null;

  // ---- holograms: the ID scan and receipt, the BOL and invoice, the shift close, the chain ----
  const holo = (w, h, draw) => {
    const t = canvasTex(Math.round(w * 220), Math.round(h * 220), draw);
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })), scene, false);
    return m;
  };
  const card = (g, w, h, stroke = '#C9D5DE') => { rr(g, 6, 6, w - 12, h - 12, 28); g.fillStyle = 'rgba(15,17,21,.9)'; g.fill(); g.lineWidth = 5; g.strokeStyle = stroke; g.stroke(); };
  const txt = (g, s, x, y, font, color) => { g.font = font; g.fillStyle = color; g.fillText(s, x, y); };
  const idHolo = holo(2.0, 1.2, (g, w, h) => {
    card(g, w, h); txt(g, 'IC SCAN · AGE CHECK', 34, 64, '800 30px Work Sans, sans-serif', '#C9D5DE');
    g.fillStyle = 'rgba(201,213,222,.2)'; rr(g, 34, 90, 110, 140, 14); g.fill(); g.fillStyle = 'rgba(201,213,222,.55)'; g.beginPath(); g.arc(89, 140, 26, 0, Math.PI * 2); g.fill(); g.fillRect(57, 175, 64, 40);
    txt(g, 'Age 35', 170, 132, '700 42px "Work Sans", system-ui, sans-serif', '#ffffff');
    txt(g, 'Tobacco and vape need 18+', 170, 176, '500 26px Work Sans, sans-serif', '#C9D5DE');
    txt(g, '✓ 18+ VERIFIED · LOGGED', 34, 232, '800 30px Work Sans, sans-serif', '#8fd8a6');
  });
  idHolo.position.set(-3.6, 2.5, -4.0); idHolo.scale.setScalar(0.9);
  const rcHolo = holo(1.45, 1.9, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 6, 6, w - 12, h - 12, 16); g.fill();
    const L = [['Vape pod, mint', '9.99', 'IC ✓'], ['Mister Potato', '2.49', ''], ['Dutch Lady 1L', '4.49', '']];
    txt(g, 'JUARA MART #101', 30, 54, '800 24px ui-monospace, monospace', '#3E5A6E');
    L.forEach(([a, b, c], i) => { txt(g, a, 30, 110 + i * 40, '600 21px ui-monospace, monospace', '#323a47'); txt(g, b, 236, 110 + i * 40, '700 21px ui-monospace, monospace', '#323a47'); txt(g, c, 30, 128 + i * 40, '700 13px ui-monospace, monospace', '#7F9AAE'); });
    g.fillStyle = '#B5C3CE'; g.fillRect(30, 236, w - 60, 2);
    txt(g, 'TnG eWALLET', 30, 270, '700 22px ui-monospace, monospace', '#54768E'); txt(g, '-6.98', 222, 270, '700 22px ui-monospace, monospace', '#54768E');
    txt(g, 'CARD', 30, 304, '600 20px ui-monospace, monospace', '#323a47'); txt(g, '-9.99', 236, 304, '600 20px ui-monospace, monospace', '#323a47');
    txt(g, 'TOTAL', 30, 340, '800 24px ui-monospace, monospace', '#0f1115'); txt(g, '16.97', 222, 340, '800 24px ui-monospace, monospace', '#0f1115');
    txt(g, 'incl. SST · e-wallet + card split', 30, 390, '600 15px Work Sans, sans-serif', '#63738b');
  });
  rcHolo.position.set(-1.2, 2.2, -3.6); rcHolo.scale.setScalar(0.85);
  const bolHolo = holo(2.6, 1.2, (g, w, h) => {
    card(g, w, h); txt(g, 'FUEL DELIVERY · BOL-2026-1007', 34, 62, '800 28px Work Sans, sans-serif', '#C9D5DE');
    txt(g, 'Net on the bill', 34, 116, '500 26px Work Sans, sans-serif', 'rgba(255,255,255,.7)'); txt(g, '5,000 L', 360, 116, '700 30px ui-monospace, monospace', '#ffffff');
    txt(g, 'Measured in tank', 34, 160, '500 26px Work Sans, sans-serif', 'rgba(255,255,255,.7)'); txt(g, '4,985 L', 360, 160, '700 30px ui-monospace, monospace', '#ffffff');
    txt(g, '✓ WITHIN 0.5% · NOT SHORT', 34, 222, '800 30px Work Sans, sans-serif', '#8fd8a6');
  });
  bolHolo.position.set(7.8, 1.9, 9.6);
  const dsdHolo = holo(2.3, 1.1, (g, w, h) => {
    card(g, w, h); txt(g, 'INVOICE MM-448812', 34, 62, '800 28px Work Sans, sans-serif', '#C9D5DE');
    txt(g, 'Received RM92.40 · credits RM5.52', 34, 116, '500 26px Work Sans, sans-serif', 'rgba(255,255,255,.75)');
    txt(g, 'Net RM86.88', 34, 160, '700 34px "Work Sans", system-ui, sans-serif', '#ffffff');
    txt(g, '✓ MATCHED TO THE SEN', 34, 212, '800 28px Work Sans, sans-serif', '#8fd8a6');
  });
  dsdHolo.position.set(0.9, 3.4, -5.2);
  const closeHolo = holo(2.4, 1.3, (g, w, h) => {
    card(g, w, h); txt(g, 'SHIFT CLOSE · REGISTER 1', 34, 62, '800 28px Work Sans, sans-serif', '#C9D5DE');
    [['Safe drops', '3 · RM900.00'], ['Expected in drawer', 'RM412.50'], ['Counted', 'RM410.50']].forEach(([a, b], i) => { txt(g, a, 34, 112 + i * 40, '500 24px Work Sans, sans-serif', 'rgba(255,255,255,.72)'); txt(g, b, 330, 112 + i * 40, '700 26px ui-monospace, monospace', '#ffffff'); });
    txt(g, 'Short RM2.00 · under the RM5 alert', 34, 250, '800 26px Work Sans, sans-serif', '#C9D5DE');
  });
  closeHolo.position.set(-2.6, 3.3, -7.0);
  // the chain: four holographic pillars rising over the store, one per store
  const STORES = [['101', 'Kuala Lumpur', 1.0], ['102', 'Petaling Jaya', 0.72], ['103', 'Johor Bahru', 0.86], ['104', 'Ipoh', 0.55]];
  const chain = new THREE.Group(); scene.add(chain); chain.position.set(-7.6, 3.2, -6.4);
  const pillarMat = keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(1.3), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const pillars = STORES.map(([code, city, v], i) => {
    const g = new THREE.Group(); g.position.set(-3.3 + i * 2.2, 0, 0); chain.add(g);
    const col = mesh(new THREE.BoxGeometry(0.9, 1, 0.9), pillarMat, g, false);
    const e = new THREE.LineSegments(keep(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 1, 0.9))), keep(new THREE.LineBasicMaterial({ color: C(P.plum2).multiplyScalar(2.4), transparent: true, opacity: 0.9, toneMapped: false }))); g.add(e);
    const lt = canvasTex(320, 120, (cg, w) => { cg.fillStyle = '#fff'; cg.font = '700 44px "Work Sans", system-ui, sans-serif'; cg.textAlign = 'center'; cg.fillText(`#${code}`, w / 2, 50); cg.fillStyle = '#C9D5DE'; cg.font = '600 30px Work Sans, sans-serif'; cg.fillText(city, w / 2, 96); });
    const lab = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lt.t, transparent: true, depthWrite: false, toneMapped: false }))); lab.scale.set(1.5, 0.56, 1); g.add(lab);
    return { g, col, e, lab, v };
  });
  chain.visible = false;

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
    fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.05, 2.3, l), 1.); }` }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }` }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .5 + safe(texture2D(tB2, vUv).rgb) * .75;
        float v = smoothstep(1.3, .35, length(vUv - .5) * 1.55); c *= mix(.74, 1., v); gl_FragColor = vec4(c, 1.);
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
    } catch (e) { bloomOK = false; console.warn('[storeops3d] bloom disabled', e); }
  };

  // ---- camera: five shots ------------------------------------------------------------------
  const SHOTS = [
    { t: V(-0.6, 0.0, 0.6), d: 38, az: -20, el: 36 },
    { t: V(-3.4, 1.3, -4.4), d: 11, az: -4, el: 40 },
    { t: V(8.4, 1.1, -0.8), d: 12.5, az: 14, el: 6 },
    { t: V(7.0, -0.9, 7.2), d: 17, az: 10, el: 10 },
    { t: V(-5.4, 2.4, -4.0), d: 28, az: -12, el: 30 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  const drawRegister = (n, total) => {
    const g = regTex.g, w = 256, h = 160;
    g.fillStyle = '#0c0b10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#C9D5DE'; g.font = '700 16px Work Sans, sans-serif'; g.fillText('REGISTER 1 · AMIR', 12, 24);
    g.fillStyle = '#ffffff'; g.font = '700 30px ui-monospace, monospace'; g.fillText(`RM${total.toFixed(2)}`, 12, 80);
    g.fillStyle = 'rgba(201,213,222,.8)'; g.font = '600 16px Work Sans, sans-serif'; g.fillText(`${n} items`, 12, 110);
    g.fillStyle = n >= 1 ? '#8fd8a6' : 'rgba(201,213,222,.4)'; g.fillText(n >= 1 ? 'IC 18+ verified' : 'scan an item', 12, 140);
    regTex.t.needsUpdate = true;
  };
  drawRegister(0, 0);

  let first = true, alive = true, active = true, lastP = -1, simT = 0, lastReg = -1, lastPump = -1, lastTank = -1;
  const clock = new THREE.Clock();
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    const dt = Math.min(0.05, clock.getDelta());
    const p = Math.min(1, Math.max(0, opts.getProgress ? opts.getProgress() : 0));
    if (opts.reduced && !first && Math.abs(p - lastP) < 1e-4) { return; }
    lastP = p; if (!opts.reduced) { simT += dt; }
    const t = opts.reduced ? 4 : simT;

    // time of day: dawn opening, bright day, golden afternoon, night close
    const tod = Math.min(1, p * 1.12);
    skyMat.uniforms.uT.value = tod;
    const night = ss(0.8, 0.95, p), dawn = 1 - ss(0.04, 0.2, p);
    starMat.opacity = night;
    const sunA = lerp(-0.9, 2.2, Math.min(1, p / 0.85));
    sun.position.set(Math.cos(sunA) * 26, Math.max(4, Math.sin(Math.min(Math.PI, sunA + 0.9)) * 22) * (1 - night * 0.7), -14);
    sun.intensity = lerp(1.0, 2.4, ss(0.05, 0.3, p)) * (1 - ss(0.68, 0.86, p) * 0.7) * (1 - night * 0.85);
    sun.color.set(p < 0.15 || (p > 0.6 && p < 0.86) ? 0xeef3f6 : 0xf9fbfc);
    hemi.intensity = lerp(0.55, 1.0, ss(0.05, 0.3, p)) * (1 - night * 0.78);
    renderer.toneMappingExposure = lerp(1.0, 0.92, night);
    scene.fog.color.set(night > 0.5 ? 0x0d1114 : 0x4a535a); scene.fog.density = lerp(0.006, 0.01, night);
    const lights = Math.max(dawn, ss(0.7, 0.9, p));
    interior.intensity = lerp(6, 14, lights); canLight.intensity = lerp(2, 16, lights); vaultLight.intensity = lerp(4, 10, lights) * (0.6 + 0.4 * ss(0.6, 0.72, p));
    ledMat.color.set(P.plum2).multiplyScalar(lerp(0.9, 2.2, lights));
    coolerMat.emissiveIntensity = lerp(0.6, 1.2, lights);
    fascia.material.emissiveIntensity = lerp(0.15, 0.9, lights);
    openSign.material.color.setScalar(lerp(1.0, 1.6, lights));

    // 1. the register: items ring up, the IC scan clears the age-restricted sale, the e-wallet splits the basket
    const regK = ss(0.18, 0.24, p) * (1 - ss(0.36, 0.42, p));
    const items = Math.min(3, Math.floor(ss(0.2, 0.32, p) * 4));
    if (items !== lastReg) { lastReg = items; drawRegister(items, [0, 9.99, 12.48, 16.97][items]); }
    idHolo.material.opacity = regK; idHolo.position.y = 2.5 + Math.sin(t * 1.2) * 0.05; idHolo.lookAt(camera.position);
    rcHolo.material.opacity = ss(0.26, 0.32, p) * (1 - ss(0.36, 0.42, p)); rcHolo.lookAt(camera.position);
    customer.rotation.y = Math.PI + Math.sin(t * 0.6) * 0.15;

    // 2. the forecourt: the 911 pulls in to pump 7, pumps run, the sign shows cash and credit
    const arrive = ss(0.42, 0.52, p);
    { const pt = path911.getPointAt(Math.min(0.999, arrive)), tg = path911.getTangentAt(Math.min(0.999, arrive)); p911.position.copy(pt); p911.rotation.y = Math.atan2(tg.x, tg.z) - Math.PI / 2; }
    const pumpK = ss(0.46, 0.6, p);
    const sale = pumpK * 28.99, gal = sale / 2.05;
    const pumpBucket = Math.round(sale * 10);
    if (pumpBucket !== lastPump) {
      lastPump = pumpBucket;
      drawPump(pumps[2], 18.2 + ss(0.4, 0.62, p) * 6.4, (18.2 + ss(0.4, 0.62, p) * 6.4) / 2.05, true);
      drawPump(pumps[4], sale, gal, pumpK > 0.01);
    }

    // 3. deliveries: the tanker parks and fills tank 1; the snack truck is matched to its invoice
    const tankIn = ss(0.62, 0.68, p), fill = ss(0.68, 0.8, p), tankOut = ss(0.9, 0.97, p);
    tanker.position.set(lerp(22, 7.2, tankIn) - tankOut * 16, 0.02, 3.95);
    tanker.visible = p > 0.58 && p < 0.97;
    const tankBucket = Math.round(fill * 200);
    if (tankBucket !== lastTank) { lastTank = tankBucket; setTank(tanks[0], tanks[0].base + fill * (4985 / 12000)); }
    if (fill > 0.01 && fill < 0.999 && !hose) {
      const port = V(tanks[0].x - 1.6, 0.12, tanks[0].z - 0.6);
      const c = new THREE.CatmullRomCurve3([V(6.3, 0.9, 3.95), V(5.4, 0.3, 4.6), port]);
      hose = mesh(new THREE.TubeGeometry(c, 20, 0.05, 6), hoseMat, scene, false);
    }
    if (hose) { hose.visible = fill > 0.01 && fill < 0.999 && tanker.visible; }
    bolHolo.material.opacity = ss(0.72, 0.78, p) * (1 - ss(0.86, 0.9, p)); bolHolo.lookAt(camera.position);
    dsdHolo.material.opacity = ss(0.64, 0.7, p) * (1 - ss(0.86, 0.9, p)); dsdHolo.lookAt(camera.position);
    truck.position.z = lerp(14, -5.6, ss(0.56, 0.64, p)) + ss(0.88, 0.94, p) * 20;
    truck.visible = p > 0.52 && p < 0.94;

    // 4. night: a safe drop goes in, the shift closes, every store rises on the owner view
    const drop = ss(0.86, 0.9, p);
    envelope.visible = drop > 0.01 && drop < 0.99; envelope.position.y = lerp(1.4, 0.75, drop);
    safeGlow.material.color.set(P.ok).multiplyScalar(2.5 * ss(0.88, 0.9, p));
    closeHolo.material.opacity = ss(0.88, 0.93, p); closeHolo.lookAt(camera.position);
    const chainK = ss(0.92, 0.99, p);
    chain.visible = chainK > 0.01;
    pillars.forEach((pl, i) => { const hgt = 0.2 + pl.v * 3.2 * ss(0.92 + i * 0.012, 0.98 + i * 0.012, p); pl.col.scale.y = hgt; pl.e.scale.y = hgt; pl.col.position.y = pl.e.position.y = hgt / 2; pl.lab.position.y = hgt + 0.45; });

    // camera
    const seg = Math.min(3, Math.floor(p * 4)), local = ss(0.12, 0.88, p * 4 - seg);
    const A = SHOTS[seg], B = SHOTS[seg + 1];
    const aspect = W / H, dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.75)));
    const closeCap = aspect < 0.7 ? 1.7 : 1.3;
    const dA = A.d * (A.d < 16 ? Math.min(dk, closeCap) : dk), dB = B.d * (B.d < 16 ? Math.min(dk, closeCap) : dk);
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
    sun.target.position.set(0, 0, 0);

    renderFrame();
    if (opts.onFrame) {
      opts.onFrame({
        open: proj(V((S.x0 + S.x1) / 2, S.h + 0.4, S.z1)),
        register: proj(idHolo.position.clone().add(V(0, 0.7, 0))),
        pump: proj(pumps[4].g.position.clone().add(V(0, 1.6, 0))),
        delivery: proj(V(tanks[0].x - 1.6, 0.4, tanks[0].z - 0.6)),
        close: proj(closeHolo.position.clone().add(V(0, 0.75, 0))),
        sale, gal, items, total: [0, 9.99, 12.48, 16.97][items], tank: Math.round(tanks[0].level * 12000),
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
