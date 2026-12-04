// Car wash hero: one car through the Bangsar branch, as a cutaway model on a floating base.
//
// mountWash(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// Token TCK00421, from booking to pickup, on the product's demo data:
//   p 0    booked online: Sedan, Premium Wash + Tire and Rim Detailing, 13:00 on Bay 2
//   p .25  check-in and the pre-wash inspection: keys tagged, damage photographed
//   p .5   Bay 2, the tunnel: the job card ticks, the recipe draws shampoo and wax from stock
//   p .75  QC against the pre-wash photos; a pass unlocks Ready and the crew payouts
//   p 1    ready for pickup: the email with the amount due, a rating, the Gold plan
// Bays 1 and 4 (hand wash) and 3 (detailing) keep working behind it.
// Core three.js only; the glow is our own NaN-safe bloom, as on the other pages.
export async function mountWash(el, opts = {}) {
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
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 16, shadow = true) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const P = { ink: 0x0f1115, ink3: 0x23262e, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d };
  const FONT = '"Work Sans", system-ui, sans-serif';
  const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 28, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.85)'); gr.addColorStop(0.8, 'rgba(245,248,250,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill(); }).t;
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // ---- sky: afternoon, golden hour, dusk ---------------------------------------------
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      vec3 pick(vec3 a, vec3 b, vec3 c, float t){ return t < .5 ? mix(a, b, t / .5) : mix(b, c, (t - .5) / .5); }
      void main(){
        float y = vP.y;
        vec3 top = pick(vec3(.30,.25,.33), vec3(.22,.14,.21), vec3(.05,.04,.07), uT);
        vec3 hor = pick(vec3(.86,.80,.86), vec3(.88,.64,.76), vec3(.36,.20,.30), uT);
        vec3 c = mix(hor, top, smoothstep(-.05, .6, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(-.6,.18,-.7)))), 12.);
        c += vec3(.95,.72,.84) * sun * (.35 + uT * .4);
        c = mix(c, vec3(.05,.04,.06), smoothstep(-.05,-.45,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(170, 40, 20)), skyMat));
  scene.fog = new THREE.FogExp2(0x4a535a, 0.006);
  {
    // reflections for the paint and the glass
    const env = new THREE.Scene(); env.background = new THREE.Color(0x303940);
    const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(30, 6, 0xf9fbfc, 2.6, 0, 14, 0); panel(14, 6, 0xc9d5de, 2.0, -14, 5, -8); panel(10, 4, 0x7f9aae, 2.2, 14, 3, 8); panel(40, 4, 0x3e5a6e, 1.2, 0, -2, 20);
    const pm = new THREE.PMREMGenerator(renderer); const rt = keep(pm.fromScene(env, 0.04)); scene.environment = rt.texture; pm.dispose();
    env.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---- light ---------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xe9eef2, 0x181d20, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf6f8fa, 1.9);
  sun.castShadow = !narrow; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 90 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x7f9aae, 0.6); rim.position.set(16, 7, -18); scene.add(rim);
  const tunnelLights = [-3.6, 0, 3.6].map((x) => { const l = new THREE.PointLight(0xf6f8fa, 0, 9, 1.6); l.position.set(x, 2.8, -1.4); scene.add(l); return l; });

  // ---- the base: a slab of ground floating over the page -----------------------------
  const SW = 36, SD = 24, DEPTH = 2.4;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#242B30', 0.1], ['#3D454A', 0.18], ['#4A555D', 0.3], ['#313A40', 0.2], ['#54616B', 0.22]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping; strata.repeat.set(3, 1);
  box(SW, DEPTH, SD, std(0xffffff, { map: strata, roughness: 0.95 }), 0, -DEPTH / 2, 0);
  {
    const pts = [V(-SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, -SD / 2), V(SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, SD / 2), V(-SW / 2, 0.03, -SD / 2)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 200, 0.05, 6, false), glow(P.plum2, 2), scene, false);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p.x, -DEPTH, p.z)), false, 'catmullrom', 0), 200, 0.035, 6, false), glow(P.plum4, 1.4), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(56, 40), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -DEPTH - 0.6;

  // ---- surfaces: the yard, the verge, the road, painted pads ------------------------
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#525B62'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = ['rgba(100,112,120,.35)', 'rgba(48,55,60,.35)', 'rgba(128,141,150,.25)'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }).t;
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(8, 6);
  plane(SW, SD, std(0xffffff, { map: grassTex, roughness: 0.95 }), 0, 0, 0.001);
  const seamTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#BCC2C6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.strokeStyle = 'rgba(58,65,70,.4)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }).t;
  seamTex.wrapS = seamTex.wrapT = THREE.RepeatWrapping; seamTex.repeat.set(9, 5);
  const yard = std(0xffffff, { map: seamTex, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.5 });
  plane(34.8, 20, yard, 0, -1.4, 0.01);
  const asphalt = std(0x3a3540, { roughness: 0.9 });
  plane(SW, 2.6, asphalt, 0, 10.7, 0.012);
  [-12.6, 12.6].forEach((x) => plane(3.4, 1.3, asphalt, x, 9.0, 0.013));
  const lineMat = glow(P.soft, 0.9);
  for (let i = 0; i < 10; i++) { box(1.1, 0.01, 0.07, lineMat, -16.2 + i * 3.6, 0.025, 10.7, scene, false); }
  // painted pads: check-in, QC and pickup, with lane arrows between them
  const decal = (w, d, x, z, label, rot = 0) => {
    const k = 64; const t = canvasTex(Math.round(w * k), Math.round(d * k), (g, cw, ch) => {
      g.strokeStyle = 'rgba(84,118,142,.9)'; g.lineWidth = 6; g.setLineDash([22, 14]); g.strokeRect(5, 5, cw - 10, ch - 10); g.setLineDash([]);
      g.save(); g.translate(cw / 2, ch - 46); if (rot) { g.rotate(rot); }
      g.fillStyle = 'rgba(62,90,110,.85)'; g.font = `800 ${Math.round(Math.min(cw, ch) * 0.2)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 0); g.restore();
    });
    const m = plane(w, d, keep(new THREE.MeshStandardMaterial({ map: t.t, transparent: true, roughness: 0.6, depthWrite: false })), x, z, 0.02); return m;
  };
  decal(3.2, 6.0, -11.6, 4.1, 'CHECK-IN');
  decal(5.4, 3.2, 9.4, -1.4, 'QC');
  decal(3.2, 6.0, 12.6, 4.6, 'PICKUP');
  const arrowTex = canvasTex(128, 128, (g) => { g.fillStyle = 'rgba(84,118,142,.75)'; g.beginPath(); g.moveTo(20, 40); g.lineTo(64, 84); g.lineTo(108, 40); g.lineTo(108, 62); g.lineTo(64, 106); g.lineTo(20, 62); g.closePath(); g.fill(); }).t;
  const arrowM = keep(new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false, color: 0xffffff }));
  const arrow = (x, z, ang) => { const m = plane(0.9, 0.9, arrowM, x, z, 0.022); m.rotation.z = ang; };
  arrow(-12.4, 8.2, Math.PI * 0.85); arrow(-10.6, 0.0, Math.PI * 0.62); arrow(-8.4, -1.4, Math.PI / 2); arrow(11.2, -0.4, -Math.PI * 0.2); arrow(12.6, 1.2, 0);

  // ---- landscaping ----------------------------------------------------------------------
  const leafMat = std(0x5a656d, { roughness: 0.9, flatShading: true }), trunkMat = std(0x2f353a, { roughness: 1 });
  const tree = (x, z, s = 1) => { cyl(0.09 * s, 0.12 * s, 1.1 * s, trunkMat, x, 0.55 * s, z, scene, 8); const c = mesh(new THREE.IcosahedronGeometry(0.85 * s, 0), leafMat); c.position.set(x, 1.55 * s, z); c.rotation.y = x; };
  [[-16.6, -11], [-14.2, -11.2], [16.4, -11], [-16.8, 6.8], [16.8, 0.4], [16.6, 7.8], [-7.2, 9.0], [-3.2, 9.0], [0.8, 9.0], [4.8, 9.0], [8.6, 9.0], [-16.8, -6.6]].forEach(([x, z], i) => tree(x, z, 0.8 + (i % 3) * 0.12));
  const bushMat = std(0x64717a, { roughness: 0.9, flatShading: true });
  for (let i = 0; i < 18; i++) { const b = mesh(new THREE.IcosahedronGeometry(0.32, 0), bushMat); b.position.set(-9.5 + i * 1.1, 0.24, 9.0 + (i % 2) * 0.25); }

  // ---- people: crew in plum, customers in grey ------------------------------------------
  const person = (color, x, z, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const cloth = std(color, { roughness: 0.8 }), skin = std(0xd8b9a8, { roughness: 0.8 }), dark = std(0x23262e, { roughness: 0.9 });
    [-0.09, 0.09].forEach((o) => box(0.11, 0.62, 0.13, dark, 0, 0.31, o, g));
    const body = mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), cloth, g); body.position.y = 0.95;
    const head = mesh(new THREE.SphereGeometry(0.15, 14, 10), skin, g); head.position.y = 1.5;
    const arm = (o) => { const a = new THREE.Group(); a.position.set(0, 1.2, o); g.add(a); const m = mesh(new THREE.CapsuleGeometry(0.06, 0.42, 3, 8), cloth, a); m.position.y = -0.24; return a; };
    return { g, armL: arm(0.27), armR: arm(-0.27) };
  };

  // ---- cars: the 911 (ours), a Phantom and a second 911 ----------------------------------
  // modelled after the two classics, without badges, mascot or plates, in the page's palette
  const tyreM = std(0x0d0e12, { roughness: 0.85 }), chromeM = std(0xe1e6e9, { metalness: 1, roughness: 0.22 });
  const darkM = std(0x15161b, { roughness: 0.5, metalness: 0.3 }), glassM = std(0x0b0c10, { roughness: 0.12, metalness: 0.6 });
  const headM = glow(0xf9fbfc, 3), tailM = glow(0xc9d5de, 2.6);
  const carPaint = (color) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  const shapeOf = (pts) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) { sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); } else { sh.lineTo(p[0], p[1]); } } sh.closePath(); return sh; };
  const slab = (g, pts, depth, m, bevel = 0.08, z = 0) => { const me = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 })), m); me.position.z = z - depth / 2; me.castShadow = true; g.add(me); return me; };
  const part = (g, geo, m, x, y, z) => { const me = new THREE.Mesh(keep(geo), m); me.position.set(x, y, z); g.add(me); return me; };
  const makePhantom = (color) => {
    const g = new THREE.Group(); const body = carPaint(color); const w = 1.92;
    slab(g, [[-2.72, 0.36], [2.66, 0.36], [2.78, 0.42], [2.8, 1.02], [2.74, 1.1], [1.0, 1.18], [0.72, 1.2], [0.16, 1.66, -0.1, 1.7], [-1.55, 1.7], [-1.95, 1.66, -2.3, 1.2], [-2.7, 1.16], [-2.8, 1.08], [-2.82, 0.5]], w - 0.16, body, 0.08);
    slab(g, [[0.62, 1.24], [0.1, 1.62, -0.12, 1.64], [-1.5, 1.64], [-1.88, 1.6, -2.18, 1.24]], w - 0.02, glassM, 0.02);
    part(g, new THREE.BoxGeometry(2.9, 0.035, w + 0.02), chromeM, -0.78, 1.235, 0); part(g, new THREE.BoxGeometry(5.3, 0.03, w + 0.03), chromeM, 0, 1.02, 0);
    part(g, new THREE.BoxGeometry(0.12, 0.66, 0.8), chromeM, 2.86, 0.77, 0); part(g, new THREE.BoxGeometry(0.08, 0.5, 0.62), darkM, 2.9, 0.78, 0);
    for (let i = 0; i < 9; i++) { part(g, new THREE.BoxGeometry(0.04, 0.48, 0.025), chromeM, 2.94, 0.78, -0.28 + i * 0.07); }
    [0.62, -0.62].forEach((z) => { part(g, new THREE.BoxGeometry(0.05, 0.1, 0.36), headM, 2.84, 0.94, z); part(g, new THREE.BoxGeometry(0.05, 0.12, 0.3), tailM, -2.86, 1.0, z); });
    [[1.78, 1], [1.78, -1], [-1.72, 1], [-1.72, -1]].forEach(([x, sd]) => {
      const t = part(g, new THREE.CylinderGeometry(0.46, 0.46, 0.3, 28), tyreM, x, 0.46, sd * 0.83); t.rotation.x = Math.PI / 2;
      const d = part(g, new THREE.CylinderGeometry(0.33, 0.33, 0.31, 28), chromeM, x, 0.46, sd * 0.84); d.rotation.x = Math.PI / 2;
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); scene.add(g); return g;
  };
  const make911 = (color, stripe) => {
    const g = new THREE.Group(); const body = carPaint(color); const w = 1.8;
    const pod = (pts, depth, z, bevel) => slab(g, pts, depth, body, bevel, z);
    slab(g, [[-2.2, 0.32], [2.12, 0.32], [2.26, 0.4], [2.28, 0.56, 2.18, 0.62], [1.0, 0.8], [-1.0, 0.84], [-2.0, 0.8], [-2.26, 0.72], [-2.3, 0.44]], w - 0.3, body, 0.09);
    slab(g, [[1.0, 0.8], [0.3, 1.22, -0.1, 1.25], [-0.7, 1.23, -1.5, 0.95], [-2.0, 0.8]], w - 0.5, body, 0.08);
    slab(g, [[0.86, 0.86], [0.28, 1.19, -0.1, 1.21], [-0.55, 1.19, -1.1, 0.99], [-0.95, 0.88]], w - 0.32, glassM, 0.03);
    [1, -1].forEach((sd) => pod([[0.74, 0.62], [0.95, 0.66], [1.38, 0.86, 1.82, 0.66], [2.24, 0.6], [2.3, 0.74, 2.12, 0.86], [1.5, 0.93, 0.8, 0.82]], 0.4, sd * 0.6, 0.1));
    [1, -1].forEach((sd) => pod([[-2.24, 0.5], [-1.82, 0.62], [-1.36, 0.88, -0.9, 0.62], [-0.62, 0.6], [-0.62, 0.82, -1.3, 0.95], [-2.05, 0.9, -2.26, 0.76]], 0.46, sd * 0.7, 0.12));
    [1, -1].forEach((sd) => {
      const hl = part(g, new THREE.CylinderGeometry(0.15, 0.15, 0.08, 28), darkM, 2.24, 0.76, sd * 0.6); hl.rotation.z = Math.PI / 2 - 0.4;
      const lens = part(g, new THREE.CylinderGeometry(0.115, 0.115, 0.09, 28), headM, 2.26, 0.765, sd * 0.6); lens.rotation.z = Math.PI / 2 - 0.4;
    });
    part(g, new THREE.BoxGeometry(0.05, 0.06, w - 0.08), tailM, -2.36, 0.78, 0);
    part(g, new THREE.BoxGeometry(0.06, 0.13, w - 0.6), darkM, 2.32, 0.44, 0);
    if (stripe) { const st = part(g, new THREE.BoxGeometry(1.3, 0.012, 0.11), glow(stripe, 0.9), 1.6, 0.81, -0.16); st.rotation.z = -0.15; }
    [[1.38, 1], [1.38, -1], [-1.36, 1], [-1.36, -1]].forEach(([x, sd]) => {
      const t = part(g, new THREE.CylinderGeometry(0.37, 0.37, 0.28, 28), tyreM, x, 0.37, sd * 0.78); t.rotation.x = Math.PI / 2;
      const r = part(g, new THREE.CylinderGeometry(0.26, 0.26, 0.29, 28), darkM, x, 0.37, sd * 0.79); r.rotation.x = Math.PI / 2;
      for (let k = 0; k < 10; k++) { const sp = part(g, new THREE.BoxGeometry(0.035, 0.48, 0.03), chromeM, x, 0.37, sd * 0.94); sp.rotation.z = (k / 10) * Math.PI; }
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); scene.add(g); return { g, body };
  };
  const makeBike = () => {
    const g = new THREE.Group(); const paint = carPaint(P.plum);
    [-0.62, 0.62].forEach((x) => { const w = mesh(new THREE.TorusGeometry(0.3, 0.08, 10, 24), tyreM, g); w.position.set(x, 0.38, 0); });
    const tank = mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 10), paint, g); tank.rotation.z = Math.PI / 2 - 0.15; tank.position.set(0.12, 0.82, 0);
    box(0.62, 0.1, 0.28, darkM, -0.32, 0.8, 0, g); box(0.9, 0.14, 0.16, chromeM, 0, 0.52, 0, g);
    box(0.08, 0.5, 0.06, chromeM, 0.5, 0.82, 0, g).rotation.z = -0.4; box(0.06, 0.05, 0.62, darkM, 0.6, 1.08, 0, g);
    scene.add(g); return g;
  };

  // ---- front desk, with the live queue board beside it ----------------------------------
  const glassPane = keep(new THREE.MeshStandardMaterial({ color: 0xccd4d9, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false }));
  const steel = std(0xccd4d9, { metalness: 0.5, roughness: 0.35 });
  const wallMat = std(0xe1e6e9, { roughness: 0.8 });
  const trimMat = std(P.plum, { roughness: 0.4, metalness: 0.2, emissive: C(P.plum), emissiveIntensity: 0.3 });
  const signPlane = (w, h, draw, x, y, z, ry = 0, k = 140) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k), draw);
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, toneMapped: false, depthWrite: false })), scene, false);
    m.position.set(x, y, z); m.rotation.y = ry; return { m, t };
  };
  {
    const fx = -15.3, fz = -2.4;
    box(3.6, 0.12, 3.2, wallMat, fx, 0.06, fz); box(3.6, 2.6, 0.14, wallMat, fx, 1.3, fz - 1.53);
    [[fx - 1.75, fz], [fx + 1.75, fz]].forEach(([x, z]) => box(0.08, 2.6, 3.2, glassPane, x, 1.3, z, scene, false));
    box(3.6, 2.4, 0.06, glassPane, fx, 1.3, fz + 1.57, scene, false);
    box(3.9, 0.22, 3.5, std(0xedf0f3, { roughness: 0.6 }), fx, 2.72, fz); box(3.92, 0.32, 0.1, trimMat, fx, 2.72, fz + 1.75);
    signPlane(3.2, 0.3, (g, w, h) => { g.fillStyle = '#F9FBFC'; g.font = `800 ${Math.round(h * 0.62)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FRONT DESK · BANGSAR', w / 2, h / 2 + 2); }, fx, 2.72, fz + 1.81, 0, 180);
    box(2.2, 0.9, 0.6, std(P.plum6, { roughness: 0.5 }), fx, 0.45, fz - 0.2); box(0.5, 0.34, 0.04, glow(P.plum2, 1.2), fx + 0.5, 1.12, fz - 0.3, scene, false);
    person(P.plum, fx - 0.4, fz - 0.9, Math.PI * 0.5);
  }
  // the board
  box(0.18, 4.3, 0.18, std(0x3a3c44, { metalness: 0.4 }), -15.6 - 1.6, 2.15, 2.2); box(0.18, 4.3, 0.18, std(0x3a3c44, { metalness: 0.4 }), -15.6 + 1.6, 2.15, 2.2);
  box(4.4, 2.7, 0.22, std(0x16171c, { roughness: 0.35, metalness: 0.3 }), -15.6, 3.25, 2.2);
  const board = canvasTex(640, 390);
  const boardMesh = mesh(new THREE.PlaneGeometry(4.2, 2.56), keep(new THREE.MeshBasicMaterial({ map: board.t, toneMapped: false })), scene, false);
  boardMesh.position.set(-15.6, 3.25, 2.32);
  const QUEUE = [['TCK00418', 'Bay 1', 'In service'], ['TCK00419', 'Bay 3', 'In service'], ['TCK00420', 'Bay 4', 'In service'], ['TCK00421', 'Bay 2', ''], ['TCK00422', '13:30', 'Confirmed']];
  const drawBoard = (state) => {
    const g = board.g, w = 640, h = 390;
    g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#C9D5DE'; g.font = `700 30px ${FONT}`; g.textAlign = 'left'; g.fillText('LIVE QUEUE', 26, 46);
    g.fillStyle = '#7F9AAE'; g.textAlign = 'right'; g.font = `600 22px ${FONT}`; g.fillText('BANGSAR · 4 BAYS', w - 26, 46);
    QUEUE.forEach(([tk, bay, s], i) => {
      const y = 70 + i * 62; const me = i === 3;
      g.fillStyle = me ? 'rgba(127,154,174,.6)' : 'rgba(255,255,255,.06)'; rr(g, 18, y, w - 36, 52, 12); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `700 26px ${FONT}`; g.fillText(tk, 34, y + 35);
      g.fillStyle = '#B5C3CE'; g.font = `600 22px ${FONT}`; g.fillText(bay, 230, y + 35);
      g.textAlign = 'right'; g.fillStyle = me ? '#ffffff' : '#C9D5DE'; g.font = `${me ? 800 : 600} 22px ${FONT}`; g.fillText(me ? state : s, w - 34, y + 35);
    });
    board.t.needsUpdate = true;
  };

  // ---- Bay 2, the tunnel: a glass box with six stations --------------------------------
  const TU = { x0: -6.2, x1: 6.2, z0: -3.7, z1: 0.9, h: 3.3 }, TZ = -1.4;
  const TL = TU.x1 - TU.x0;
  box(TL, 0.06, TU.z1 - TU.z0, std(0x424a50, { roughness: 0.35, metalness: 0.2, envMapIntensity: 0.8 }), 0, 0.03, TZ);
  const chev = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#1c1a20'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7F9AAE'; g.lineWidth = 6; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(8, y + 44); g.lineTo(w / 2, y + 16); g.lineTo(w - 8, y + 44); g.stroke(); } });
  chev.t.wrapS = chev.t.wrapT = THREE.RepeatWrapping; chev.t.repeat.set(1, 14);
  const belt = plane(0.5, TL, keep(new THREE.MeshBasicMaterial({ map: chev.t, toneMapped: false, color: 0xffffff })), 0, TZ - 0.78, 0.07); belt.rotation.z = Math.PI / 2;
  box(TL, 0.9, 0.14, wallMat, 0, 0.45, TU.z0); box(TL, TU.h - 0.9, 0.05, glassPane, 0, 0.9 + (TU.h - 0.9) / 2, TU.z0, scene, false);
  box(TL, 0.4, 0.14, wallMat, 0, 0.2, TU.z1); box(TL, TU.h - 0.4, 0.05, glassPane, 0, 0.4 + (TU.h - 0.4) / 2, TU.z1, scene, false);
  for (let i = 0; i <= 4; i++) {
    const x = TU.x0 + i * (TL / 4);
    [TU.z0, TU.z1].forEach((z) => box(0.2, TU.h, 0.2, steel, x, TU.h / 2, z));
    box(0.2, 0.2, TU.z1 - TU.z0 + 0.2, steel, x, TU.h, TZ);
  }
  box(TL, 0.04, TU.z1 - TU.z0, keep(new THREE.MeshStandardMaterial({ color: 0xedf0f3, transparent: true, opacity: 0.2, roughness: 0.2, depthWrite: false })), 0, TU.h + 0.08, TZ, scene, false);
  const ledMat = glow(P.plum2, 1.2);
  [TZ - 1.3, TZ + 1.3].forEach((z) => box(TL, 0.05, 0.05, ledMat, 0, TU.h - 0.15, z, scene, false));
  box(TL + 0.4, 0.62, 0.14, trimMat, 0, TU.h + 0.32, TU.z1 + 0.08);
  signPlane(TL, 0.5, (g, w, h) => {
    g.font = `800 ${Math.round(h * 0.6)}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = '#F9FBFC'; g.textAlign = 'left'; g.fillText('BAY 2 · TUNNEL', 30, h / 2 + 2);
    g.textAlign = 'right'; g.fillStyle = '#C9D5DE'; g.font = `700 ${Math.round(h * 0.42)}px ${FONT}`; g.fillText('BANGSAR BRANCH · CAR WASH', w - 30, h / 2 + 2);
  }, 0, TU.h + 0.32, TU.z1 + 0.16, 0, 120);
  // stations along the tunnel
  const XS = { pre: -4.6, foam: -3.0, side: -1.1, top: 0.9, rinse: 2.7, dry: 4.5 };
  const archMats = {};
  const arch = (key, x, color = P.plum2) => {
    const m = glow(color, 0.4); archMats[key] = m;
    [TZ - 1.8, TZ + 1.8].forEach((z) => box(0.16, 2.7, 0.16, std(P.plum6, { roughness: 0.4, metalness: 0.4 }), x, 1.35, z));
    box(0.18, 0.18, 3.76, std(P.plum6, { roughness: 0.4, metalness: 0.4 }), x, 2.7, TZ);
    const path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(V(x, 0.1, TZ - 1.68), V(x, 2.58, TZ - 1.68))); path.add(new THREE.LineCurve3(V(x, 2.58, TZ - 1.68), V(x, 2.58, TZ + 1.68))); path.add(new THREE.LineCurve3(V(x, 2.58, TZ + 1.68), V(x, 0.1, TZ + 1.68)));
    mesh(new THREE.TubeGeometry(path, 60, 0.03, 6, false), m, scene, false);
    for (let i = 0; i < 6; i++) { cyl(0.03, 0.05, 0.12, std(P.rose, { metalness: 0.7, roughness: 0.3 }), x, 2.55, TZ - 1.25 + i * 0.5, scene, 8, false); }
  };
  arch('pre', XS.pre); arch('foam', XS.foam); arch('rinse', XS.rinse); arch('dry', XS.dry);
  // dryer: three blower nozzles over the car
  [-0.9, 0, 0.9].forEach((o) => { const n = cyl(0.12, 0.26, 0.5, std(0xe1e6e9, { metalness: 0.6, roughness: 0.3 }), XS.dry, 2.3, TZ + o, scene, 16); n.rotation.z = 0.4; });
  // brushes: two side brushes and a top brush, in bristle stripes
  const bristle = canvasTex(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? '#7F9AAE' : '#C9D5DE'; g.fillRect(0, y, w, 4); } for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(15,17,21,.35)'; g.fillRect(x, 0, 2, h); } });
  bristle.t.wrapS = bristle.t.wrapT = THREE.RepeatWrapping; bristle.t.repeat.set(6, 3);
  const brushM = std(0xffffff, { map: bristle.t, roughness: 0.9 });
  const sideBrush = [1, -1].map((sd) => { const b = cyl(0.42, 0.42, 1.6, brushM, XS.side, 0.95, TZ + sd * 1.6, scene, 24); b.userData.sd = sd; return b; });
  [1, -1].forEach((sd) => box(0.1, 0.1, 0.6, steel, XS.side, 1.85, TZ + sd * 1.65));
  const topBrush = cyl(0.38, 0.38, 2.5, brushM, XS.top, 2.2, TZ, scene, 24); topBrush.rotation.x = Math.PI / 2;
  [TZ - 1.75, TZ + 1.75].forEach((z) => box(0.12, 2.7, 0.12, std(P.plum6, { roughness: 0.4, metalness: 0.4 }), XS.top, 1.35, z));

  // ---- Bays 1, 3 and 4 behind: open canopies, each with a car being worked on ------------
  const BAYS = [['BAY 1 · HAND WASH', 'TCK00418 · In service', -9], ['BAY 3 · DETAILING', 'TCK00419 · In service', 0], ['BAY 4 · HAND WASH', 'TCK00420 · In service', 9]];
  const BZ = -8.8;
  BAYS.forEach(([name, st, x]) => {
    box(6.0, 0.06, 4.6, std(0x8c8290, { roughness: 0.4, metalness: 0.15, envMapIntensity: 0.7 }), x, 0.03, BZ);
    [[-2.9, -2.2], [2.9, -2.2], [-2.9, 2.2], [2.9, 2.2]].forEach(([dx, dz]) => box(0.16, 3.0, 0.16, steel, x + dx, 1.5, BZ + dz));
    box(6.2, 0.2, 4.8, std(0xedf0f3, { roughness: 0.5 }), x, 3.06, BZ); box(6.22, 0.06, 0.06, ledMat, x, 2.94, BZ + 2.42, scene, false);
    signPlane(3.4, 0.62, (g, w, h) => {
      rr(g, 4, 4, w - 8, h - 8, 16); g.fillStyle = 'rgba(15,17,21,.86)'; g.fill(); g.strokeStyle = '#7F9AAE'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#F9FBFC'; g.font = `800 ${Math.round(h * 0.3)}px ${FONT}`; g.textAlign = 'center'; g.fillText(name, w / 2, h * 0.44);
      g.fillStyle = '#C9D5DE'; g.font = `600 ${Math.round(h * 0.22)}px ${FONT}`; g.fillText(st, w / 2, h * 0.78);
    }, x, 2.55, BZ + 2.46, 0, 150);
  });
  const bay1Car = makePhantom(0x4b4f5c); bay1Car.position.set(-9, 0, BZ); bay1Car.scale.setScalar(0.9);
  const bay3Car = make911(P.plum4, null); bay3Car.g.position.set(0, 0, BZ);
  const bike = makeBike(); bike.position.set(9, 0, BZ); bike.scale.setScalar(1.2);
  const washer1 = person(P.plum, -9.2, BZ + 1.75, Math.PI / 2);
  const lance = box(0.04, 0.04, 0.9, chromeM, 0, 0, 0.45, washer1.armR, false); lance.position.set(0, -0.5, 0.4); lance.rotation.x = 0.3;
  const detailer = person(P.plum6, 1.6, BZ + 1.3, Math.PI);
  const washer4 = person(P.plum, 9.9, BZ + 1.2, Math.PI * 0.8);
  // static foam on the Bay 1 car, polish sparkles on Bay 3
  const staticFoam = (x, z, n, sx, sy, sz, y0) => {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = x + (Math.random() - 0.5) * sx; pos[i * 3 + 1] = y0 + Math.random() * sy; pos[i * 3 + 2] = z + (Math.random() - 0.5) * sz; }
    const gg = keep(new THREE.BufferGeometry()); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(gg, keep(new THREE.PointsMaterial({ map: dotTex, color: C(0xf6f8fa).multiplyScalar(1.05), size: 0.15, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })));
    scene.add(pts); return pts;
  };
  staticFoam(-9, BZ, narrow ? 260 : 520, 4.6, 0.9, 1.8, 0.6);
  const polish = staticFoam(1.3, BZ + 0.85, 60, 0.6, 0.4, 0.3, 0.7);
  polish.material.blending = THREE.AdditiveBlending; polish.material.color.set(0xffffff).multiplyScalar(2.2); polish.material.size = 0.1;

  // ---- QC station, crew and the pickup bench -----------------------------------------
  const qcArch = new THREE.Group(); scene.add(qcArch); qcArch.position.set(9.4, 0, TZ);
  [-1.9, 1.9].forEach((z) => box(0.18, 2.6, 0.18, steel, 0, 1.3, z, qcArch));
  box(0.2, 0.2, 4.0, steel, 0, 2.6, 0, qcArch);
  const qcLedMat = glow(P.plum2, 0.5);
  [-1.78, 1.78].forEach((z) => box(0.06, 2.3, 0.06, qcLedMat, 0, 1.25, z, qcArch, false));
  const inspector = person(P.plum6, 9.6, 1.4, -Math.PI * 0.35);
  box(0.26, 0.34, 0.03, glow(P.plum2, 1.1), 0.18, -0.38, 0.12, inspector.armR, false);
  const crewA = person(P.plum, 7.1, 1.3, -Math.PI / 2), crewB = person(P.plum, 6.5, 1.75, -Math.PI / 2);
  const customer = person(0x8a8590, 15.4, 6.2, -Math.PI / 2);
  box(1.8, 0.1, 0.5, std(0x8c8290, { roughness: 0.6 }), 15.6, 0.45, 7.4); [-0.7, 0.7].forEach((o) => box(0.08, 0.45, 0.4, steel, 15.6 + o, 0.22, 7.4));

  // ---- consumables store: three drums whose levels drop as the recipe draws ---------------
  {
    const sx = 15.0, sz = -3.2;
    box(3.4, 0.1, 3.0, wallMat, sx, 0.05, sz); box(3.4, 2.5, 0.12, wallMat, sx, 1.25, sz - 1.45); box(0.12, 2.5, 3.0, wallMat, sx + 1.65, 1.25, sz);
    box(3.6, 0.18, 3.2, std(0xedf0f3, { roughness: 0.6 }), sx, 2.58, sz); box(3.62, 0.26, 0.08, trimMat, sx, 2.58, sz + 1.6);
    signPlane(3.0, 0.24, (g, w, h) => { g.fillStyle = '#F9FBFC'; g.font = `800 ${Math.round(h * 0.64)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CONSUMABLES', w / 2, h / 2 + 2); }, sx, 2.58, sz + 1.65, 0, 180);
    box(3.0, 0.06, 0.8, std(0x8c8290), sx, 1.6, sz - 1.0); for (let i = 0; i < 6; i++) { box(0.32, 0.4, 0.32, std([P.plum, P.rose, P.plum4][i % 3], { roughness: 0.6 }), sx - 1.2 + i * 0.48, 1.83, sz - 1.0); }
  }
  const drums = [['Car Shampoo', 0.72], ['Wax Polish', 0.6], ['Tire Shine Gel', 0.66]].map(([name, lvl], i) => {
    const x = 14.0 + i * 0.95, z = -2.5;
    const shell = cyl(0.34, 0.34, 1.0, keep(new THREE.MeshStandardMaterial({ color: 0xe9eef2, transparent: true, opacity: 0.35, roughness: 0.2, depthWrite: false })), x, 0.6, z, scene, 20, false);
    const liquid = cyl(0.3, 0.3, 1, glow([P.plum2, P.rose, P.plum4][i], 1.1), x, 0.1, z, scene, 20, false);
    return { name, base: lvl, liquid, shell };
  });
  const setDrum = (d, lvl) => { d.liquid.scale.y = Math.max(0.02, lvl * 0.92); d.liquid.position.y = 0.12 + d.liquid.scale.y / 2; };

  // ---- the car: our 911 in soft white, with its foam and its shine ----------------------
  const car = make911(0xccd4d9, P.plum);
  const FOAM = narrow ? 1400 : 2800;
  {
    const pos = new Float32Array(FOAM * 3), col = new Float32Array(FOAM), sz = new Float32Array(FOAM);
    const topY = (x) => (x > 1.0 ? lerp(0.86, 0.66, (x - 1.0) / 1.3) : x > -1.7 ? 1.24 - 0.32 * Math.pow((x + 0.35) / 1.35, 2) : 0.86);
    for (let i = 0; i < FOAM; i++) {
      const x = (Math.random() - 0.5) * 4.5; let y, z;
      if (Math.random() < 0.52) { z = (Math.random() < 0.5 ? -1 : 1) * (0.92 + Math.random() * 0.06); y = 0.42 + Math.random() * (topY(x) - 0.5); }
      else { y = topY(x) + 0.03 + Math.random() * 0.08; z = (Math.random() - 0.5) * (Math.abs(x) < 1.1 ? 1.3 : 1.7); }
      pos.set([x, y, z], i * 3); col[i] = Math.random(); sz[i] = 0.7 + Math.random() * 0.8;
    }
    const gg = keep(new THREE.BufferGeometry());
    gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('aC', new THREE.BufferAttribute(col, 1)); gg.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
    car.foamMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: dotTex }, uFoamX: { value: XS.foam }, uRinseX: { value: XS.rinse }, uScale: { value: H * PR / 2 }, uOn: { value: 1 } },
      vertexShader: `attribute float aC; attribute float aS; uniform float uFoamX, uRinseX, uScale, uOn; varying float vA; varying float vC;
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.);
          float on = step(uFoamX, wp.x) * (1. - smoothstep(uRinseX - .2, uRinseX + .2, wp.x)) * uOn;
          vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
          gl_PointSize = .15 * aS * on * uScale / max(.1, -mv.z); vA = on; vC = aC; }`,
      fragmentShader: `uniform sampler2D map; varying float vA; varying float vC;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); vec3 c = vC < .34 ? vec3(.92,.78,.88) : vC < .68 ? vec3(.80,.70,.78) : vec3(1.,.97,.99);
          float a = t.a * vA; if (a < .02) discard; gl_FragColor = vec4(c * 1.05, a); }`,
    }));
    const foam = new THREE.Points(gg, car.foamMat); foam.frustumCulled = false; car.g.add(foam);
    // sparkles that switch on once the dryer has passed
    const SP = 160, sp = new Float32Array(SP * 3), ph = new Float32Array(SP);
    for (let i = 0; i < SP; i++) { const x = (Math.random() - 0.5) * 4.4; sp.set([x, 0.5 + Math.random() * 0.8 * (Math.abs(x) < 1.2 ? 1 : 0.5), (Math.random() - 0.5) * 2.0], i * 3); ph[i] = Math.random() * 6.28; }
    const sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
    car.sparkMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: dotTex }, uDryX: { value: XS.dry }, uT: { value: 0 }, uScale: { value: H * PR / 2 }, uOn: { value: 0 } },
      vertexShader: `attribute float aP; uniform float uDryX, uT, uScale, uOn; varying float vA;
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.); float tw = max(0., sin(uT * 3.2 + aP * 7.)); float on = max(step(uDryX, wp.x), uOn);
          vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv; gl_PointSize = .2 * tw * on * uScale / max(.1, -mv.z); vA = tw * on; }`,
      fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < .02) discard; gl_FragColor = vec4(vec3(2.4, 2.2, 2.35) * a, a); }',
    }));
    const sparks = new THREE.Points(sg, car.sparkMat); sparks.frustumCulled = false; car.g.add(sparks);
  }
  // inspection: the scanning ring at check-in and the damage markers on the car
  const ringPath = new THREE.CurvePath();
  { const hw = 1.45, hh = 2.0, r = 0.35; const pts = [V(-hw, 0, 0), V(-hw, hh - r, 0), V(-hw + r, hh, 0), V(hw - r, hh, 0), V(hw, hh - r, 0), V(hw, 0, 0)]; for (let i = 0; i < pts.length - 1; i++) { ringPath.add(new THREE.LineCurve3(pts[i], pts[i + 1])); } }
  const scanMat = glow(P.plum2, 2.4, { transparent: true, opacity: 0 });
  const scanRing = mesh(new THREE.TubeGeometry(ringPath, 80, 0.05, 8, false), scanMat, scene, false);
  const scanSheet = mesh(new THREE.PlaneGeometry(2.9, 2.0), keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(0.9), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })), scene, false);
  scanSheet.geometry.translate(0, 1.0, 0);
  const MARKS = [V(-0.75, 0.66, -0.94), V(2.2, 0.5, -0.42)];   // a scratch on the rear door, a chip on the front bumper
  const marks = MARKS.map(() => {
    const g = new THREE.Group(); scene.add(g); g.visible = false;
    mesh(new THREE.SphereGeometry(0.05, 12, 8), glow(0xf6f8fa, 3), g, false);
    const ring = mesh(new THREE.RingGeometry(0.12, 0.16, 32), keep(new THREE.MeshBasicMaterial({ color: C(P.plum2).multiplyScalar(2.4), transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })), g, false);
    const flash = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: softDot, color: C(0xffffff).multiplyScalar(3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); flash.scale.setScalar(1.4); g.add(flash);
    return { g, ring, flash };
  });

  // ---- water: presoak mist, the foam curtain, rinse jets and the dryer's air ------------
  const MIST = narrow ? 160 : 320, FC = narrow ? 300 : 600, DROPS = narrow ? 300 : 600, AIR = 140;
  const mistPos = new Float32Array(MIST * 3), mistSeed = new Float32Array(MIST * 3);
  for (let i = 0; i < MIST; i++) { mistSeed.set([(Math.random() - 0.5) * 0.9, Math.random(), (Math.random() - 0.5) * 3.2], i * 3); }
  const mistGeo = keep(new THREE.BufferGeometry()); mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = keep(new THREE.PointsMaterial({ map: softDot, color: C(0xf9fbfc).multiplyScalar(1.1), size: 0.55, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const mist = new THREE.Points(mistGeo, mistMat); mist.frustumCulled = false; scene.add(mist);
  const fcPos = new Float32Array(FC * 3), fcSeed = new Float32Array(FC * 2);
  for (let i = 0; i < FC; i++) { fcSeed[i * 2] = (Math.random() - 0.5) * 3.2; fcSeed[i * 2 + 1] = Math.random(); }
  const fcGeo = keep(new THREE.BufferGeometry()); fcGeo.setAttribute('position', new THREE.BufferAttribute(fcPos, 3));
  const fcMat = keep(new THREE.PointsMaterial({ map: dotTex, color: C(P.plum2).multiplyScalar(1.1), size: 0.14, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const curtain = new THREE.Points(fcGeo, fcMat); curtain.frustumCulled = false; scene.add(curtain);
  const dropPos = new Float32Array(DROPS * 6), dropSeed = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) { dropSeed[i * 2] = (Math.random() - 0.5) * 3.3; dropSeed[i * 2 + 1] = Math.random(); }
  const dropGeo = keep(new THREE.BufferGeometry()); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropMat = keep(new THREE.LineBasicMaterial({ color: C(0xc9d5de).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const drops = new THREE.LineSegments(dropGeo, dropMat); drops.frustumCulled = false; scene.add(drops);
  const airPos = new Float32Array(AIR * 6), airSeed = new Float32Array(AIR * 2);
  for (let i = 0; i < AIR; i++) { airSeed[i * 2] = (Math.random() - 0.5) * 2.6; airSeed[i * 2 + 1] = Math.random(); }
  const airGeo = keep(new THREE.BufferGeometry()); airGeo.setAttribute('position', new THREE.BufferAttribute(airPos, 3));
  const airMat = keep(new THREE.LineBasicMaterial({ color: C(0xf9fbfc).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const air = new THREE.LineSegments(airGeo, airMat); air.frustumCulled = false; scene.add(air);
  // payouts: a coin flies to each of the crew once QC passes
  const coinTex = canvasTex(64, 64, (g) => { g.fillStyle = '#C9D5DE'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#54768E'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#3E5A6E'; g.font = `800 24px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RM', 32, 34); }).t;
  const coins = [crewA, crewB, inspector].map(() => { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: coinTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); s.scale.setScalar(0.42); scene.add(s); return s; });

  // ---- holograms: booking, check-in, job card, QC, the ready email ----------------------
  const holo = (w, h, k = 200) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k));
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })), scene, false);
    m.userData.t = t; m.userData.state = -1; return m;
  };
  const redraw = (m, state, draw) => { if (m.userData.state === state) { return; } m.userData.state = state; const { g, c, t } = m.userData.t; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, state); t.needsUpdate = true; };
  const card = (g, w, h, r = 30) => { rr(g, 6, 6, w - 12, h - 12, r); g.fillStyle = 'rgba(15,17,21,.9)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#C9D5DE'; g.stroke(); };
  const txt = (g, s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  const tick = (g, x, y, on) => { g.lineWidth = 4; g.strokeStyle = on ? '#8fd8a6' : 'rgba(201,213,222,.45)'; rr(g, x, y - 26, 32, 32, 8); g.stroke(); if (on) { g.beginPath(); g.moveTo(x + 7, y - 10); g.lineTo(x + 14, y - 3); g.lineTo(x + 26, y - 19); g.stroke(); } };
  const F = (wt, px) => `${wt} ${px}px Work Sans, system-ui, sans-serif`, G = (wt, px) => `${wt} ${px}px ${FONT}`;

  // the booking, on a phone that rises over the entrance
  const bookHolo = holo(2.9, 5.4, 170);
  bookHolo.position.set(-5.2, 3.9, 5.6);
  const SLOTS = [['11:00', 0], ['11:30', 1], ['12:00', 1], ['12:30', 0], ['13:00', 0], ['13:30', 0], ['14:00', 0], ['14:30', 1], ['15:00', 0]];
  const drawBook = (g, w, h, st) => {
    rr(g, 6, 6, w - 12, h - 12, 54); g.fillStyle = 'rgba(15,17,21,.94)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = 'rgba(201,213,222,.35)'; rr(g, w / 2 - 60, 22, 120, 14, 7); g.fill();
    txt(g, 'Book a wash', 40, 100, G(700, 46), '#ffffff'); txt(g, 'Bangsar Branch · today', 40, 140, F(600, 25), '#C9D5DE');
    ['Hatchback', 'Sedan', 'SUV', 'Bike'].forEach((v, i) => { const x = 40 + i * 108; const on = i === 1; rr(g, x, 166, 98, 44, 22); g.fillStyle = on ? '#7F9AAE' : 'rgba(255,255,255,.07)'; g.fill(); txt(g, v, x + 49, 196, F(on ? 700 : 500, 19), on ? '#ffffff' : 'rgba(255,255,255,.7)', 'center'); });
    const SV = [['Premium Wash', '45 min', 'RM599', 1], ['Tire and Rim Detailing', '18 min', 'RM249', 1], ['Waxing', '24 min', 'RM499', 0]];
    SV.forEach(([n, d, pr, on], i) => {
      const y = 236 + i * 74; rr(g, 40, y, w - 80, 62, 16); g.fillStyle = on ? 'rgba(127,154,174,.35)' : 'rgba(255,255,255,.05)'; g.fill();
      tick(g, 56, y + 46, on); txt(g, n, 104, y + 30, F(700, 23), '#ffffff'); txt(g, d, 104, y + 54, F(500, 18), 'rgba(201,213,222,.85)'); txt(g, pr, w - 58, y + 40, G(700, 26), '#ffffff', 'right');
    });
    txt(g, 'Pick a slot · 63 min, 3 slots', 40, 486, F(700, 22), '#C9D5DE');
    SLOTS.forEach(([s, taken], i) => {
      const x = 40 + (i % 3) * 142, y = 504 + Math.floor(i / 3) * 62; const pick = st >= 1 && i >= 4 && i <= 6; const lead = st >= 1 && i === 4;
      rr(g, x, y, 130, 50, 14); g.fillStyle = pick ? (lead ? '#7F9AAE' : 'rgba(127,154,174,.55)') : taken ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.08)'; g.fill();
      txt(g, s, x + 65, y + 33, G(700, 24), taken ? 'rgba(255,255,255,.28)' : '#ffffff', 'center');
      if (taken) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 22, y + 26); g.lineTo(x + 108, y + 26); g.stroke(); }
    });
    txt(g, st >= 1 ? '13:00 to 14:03 · Bay 2 is free throughout' : 'Full slots are struck out, live', 40, 718, F(600, 20), st >= 1 ? '#ffffff' : 'rgba(201,213,222,.75)');
    rr(g, 40, 746, w - 80, 70, 35); g.fillStyle = st >= 2 ? '#15803d' : '#54768E'; g.fill();
    txt(g, st >= 2 ? '✓ Confirmed · TCK00421' : 'Book · RM848', w / 2, 792, G(800, 28), '#ffffff', 'center');
    txt(g, st >= 2 ? 'Booking confirmed email sent' : 'Pay at the branch or online', w / 2, 856, F(600, 21), st >= 2 ? '#8fd8a6' : 'rgba(201,213,222,.8)', 'center');
  };
  // the check-in checklist
  const ckHolo = holo(2.5, 2.7, 200);
  ckHolo.position.set(-8.5, 2.2, 2.6);
  const CK = ['Keys tagged with the token', 'Valuables removed', 'Windows and sunroof closed', 'Fuel and odometer noted'];
  const PRE = ['Scratch, rear door · photo 1', 'Chip, front bumper · photo 2'];
  const drawCk = (g, w, h, n) => {
    card(g, w, h); txt(g, 'CHECK-IN · TCK00421', 36, 62, F(800, 28), '#C9D5DE');
    CK.forEach((s, i) => { tick(g, 36, 118 + i * 52, n > i); txt(g, s, 84, 112 + i * 52, F(600, 25), n > i ? '#ffffff' : 'rgba(255,255,255,.55)'); });
    txt(g, 'PRE-WASH INSPECTION', 36, 344, F(800, 24), '#C9D5DE');
    PRE.forEach((s, i) => { tick(g, 36, 398 + i * 52, n > 4 + i); txt(g, s, 84, 392 + i * 52, F(600, 25), n > 4 + i ? '#ffffff' : 'rgba(255,255,255,.55)'); });
    txt(g, n >= 6 ? 'Photos saved to the booking' : 'Required before the wash starts', 36, 510, F(600, 22), n >= 6 ? '#8fd8a6' : 'rgba(201,213,222,.7)');
  };
  // photo cards that pop off the damage markers
  const photo = (label) => {
    const m = holo(1.1, 0.95, 200);
    redraw(m, 0, (g, w, h) => {
      g.fillStyle = 'rgba(255,255,255,.96)'; rr(g, 4, 4, w - 8, h - 8, 14); g.fill();
      const gr = g.createLinearGradient(0, 16, 0, 140); gr.addColorStop(0, '#CCD4D9'); gr.addColorStop(1, '#7F9AAE'); g.fillStyle = gr; g.fillRect(16, 16, w - 32, 128);
      g.strokeStyle = '#3E5A6E'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 100); g.quadraticCurveTo(110, 60, 170, 92); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.arc(110, 82, 38, 0, Math.PI * 2); g.stroke();
      txt(g, label, w / 2, 176, F(800, 20), '#3E5A6E', 'center');
    });
    return m;
  };
  const photos = [photo('PHOTO 1 · REAR DOOR'), photo('PHOTO 2 · BUMPER')];
  // the job card over the tunnel
  const jcHolo = holo(2.5, 2.95, 200);
  jcHolo.position.set(3.4, 5.2, TZ + 0.8);
  const JC = ['Exterior rinse', 'Soap and foam application', 'Scrub and rinse', 'Dry and wipe exterior', 'Interior vacuum', 'Dashboard and console wipe', 'Tire shine'];
  const RECIPE = [['Car Shampoo', '0.2 L', 1], ['Wax Polish', '0.1 L', 3], ['Tire Shine Gel', '0.2 L', 6]];
  const drawJc = (g, w, h, n) => {
    card(g, w, h); txt(g, 'JOB CARD · BAY 2 · TCK00421', 34, 58, F(800, 25), '#C9D5DE');
    JC.forEach((s, i) => { tick(g, 34, 106 + i * 44, n > i); txt(g, s, 80, 101 + i * 44, F(600, 23), n > i ? '#ffffff' : 'rgba(255,255,255,.5)'); });
    txt(g, 'RECIPE, DRAWN FROM STOCK', 34, 432, F(800, 21), '#C9D5DE');
    RECIPE.forEach(([nm, q, at], i) => { const on = n > at; txt(g, nm, 34, 470 + i * 34, F(600, 21), on ? '#ffffff' : 'rgba(255,255,255,.5)'); txt(g, on ? '-' + q : q, w - 34, 470 + i * 34, G(700, 22), on ? '#C9D5DE' : 'rgba(255,255,255,.4)', 'right'); });
  };
  // QC: the post-wash checklist and the verdict
  const qcHolo = holo(2.7, 2.6, 190);
  qcHolo.position.set(12.2, 3.0, -2.8);
  const QCL = ['Exterior clean and dry', 'Glass and lights streak-free', 'Wheels and tyres dressed', 'Interior vacuumed', 'No new damage vs pre-wash photos'];
  const drawQc = (g, w, h, n) => {
    card(g, w, h); txt(g, 'QC · POST-WASH INSPECTION', 34, 58, F(800, 25), '#C9D5DE');
    txt(g, 'Inspector: Nur, not on the crew', 34, 96, F(600, 20), 'rgba(201,213,222,.8)');
    QCL.forEach((s, i) => { tick(g, 34, 150 + i * 46, n > i); txt(g, s, 80, 145 + i * 46, F(600, 23), n > i ? '#ffffff' : 'rgba(255,255,255,.5)'); });
    if (n >= 6) {
      rr(g, 34, 392, w - 68, 58, 29); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ QC PASSED · READY UNLOCKED', w / 2, 430, G(800, 23), '#ffffff', 'center');
      txt(g, 'Crew payouts posted to Staff Payable', w / 2, 478, F(600, 20), '#8fd8a6', 'center');
    }
  };
  // the ready email, then a rating, then the Gold plan
  const readyHolo = holo(2.2, 3.8, 180);
  readyHolo.position.set(15.0, 3.0, 3.2);
  const drawReady = (g, w, h, st) => {
    rr(g, 6, 6, w - 12, h - 12, 44); g.fillStyle = 'rgba(15,17,21,.94)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#C9D5DE'; g.stroke();
    g.fillStyle = 'rgba(201,213,222,.35)'; rr(g, w / 2 - 50, 20, 100, 12, 6); g.fill();
    txt(g, 'Car Wash: Vehicle', 30, 84, G(700, 27), '#ffffff'); txt(g, 'Ready for Pickup', 30, 118, G(700, 27), '#ffffff');
    txt(g, 'Hi Siti, your Sedan', 30, 166, F(500, 21), 'rgba(255,255,255,.8)'); txt(g, '(TCK00421) is ready at', 30, 194, F(500, 21), 'rgba(255,255,255,.8)'); txt(g, 'Bangsar Branch.', 30, 222, F(500, 21), 'rgba(255,255,255,.8)');
    rr(g, 30, 244, w - 60, 78, 16); g.fillStyle = 'rgba(127,154,174,.35)'; g.fill(); txt(g, 'Amount due', 50, 276, F(600, 19), '#C9D5DE'); txt(g, 'RM848', 50, 310, G(800, 30), '#ffffff');
    if (st >= 1) { txt(g, 'How was your wash?', 30, 370, F(700, 21), '#C9D5DE'); for (let i = 0; i < 5; i++) { txt(g, '★', 40 + i * 44, 414, G(700, 38), '#C9D5DE'); } }
    if (st >= 2) {
      rr(g, 30, 440, w - 60, 200, 18); const gr = g.createLinearGradient(30, 440, w - 30, 640); gr.addColorStop(0, '#7F9AAE'); gr.addColorStop(1, '#3E5A6E'); g.fillStyle = gr; g.fill();
      txt(g, 'GOLD PLAN', 50, 480, F(800, 21), '#F9FBFC'); txt(g, '4 washes a month', 50, 520, G(700, 25), '#ffffff'); txt(g, '10% off everything else', 50, 554, F(600, 20), '#E9EEF2'); txt(g, 'RM999 a month', 50, 610, G(800, 26), '#ffffff');
    }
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
    fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.6, 2.9, l), 1.); }` }));
  const blurM = keep(new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }` }));
  const compM = keep(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null } }, vertexShader: vsQ, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tScene, vUv).rgb) + safe(texture2D(tB1, vUv).rgb) * .5 + safe(texture2D(tB2, vUv).rgb) * .75;
        float v = smoothstep(1.3, .35, length(vUv - .5) * 1.55); c *= mix(.76, 1., v); gl_FragColor = vec4(c, 1.);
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
    } catch (e) { bloomOK = false; console.warn('[carwash3d] bloom disabled', e); }
  };

  // ---- the car's route: road, check-in, the tunnel, QC, pickup ---------------------------
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)));
  const toPad = curve([[-20.5, 10.8], [-15.5, 10.8], [-12.4, 9.2], [-11.6, 6.8], [-11.6, 4.1]]);
  const toTunnel = curve([[-11.6, 4.1], [-11.5, 1.4], [-9.8, -1.2], [-7.6, -1.4], [-6.8, -1.4]]);
  const toPickup = curve([[9.4, -1.4], [11.3, -1.0], [12.6, 1.4], [12.6, 4.6]]);
  const IN_X = -6.8, QC_X = 9.4;
  const carAt = (p) => {
    if (p < 0.2) { const u = ss(0.07, 0.2, p) * 0.999; return [toPad.getPointAt(u), toPad.getTangentAt(u)]; }
    if (p < 0.44) { const u = ss(0.38, 0.44, p) * 0.999; return [toTunnel.getPointAt(u), toTunnel.getTangentAt(u)]; }
    if (p < 0.86) { const x = p < 0.64 ? lerp(IN_X, 6.6, clamp((p - 0.44) / 0.2)) : lerp(6.6, QC_X, ss(0.64, 0.69, p)); return [V(x, 0, TZ), V(1, 0, 0)]; }
    const u = ss(0.86, 0.93, p) * 0.999; return [toPickup.getPointAt(u), toPickup.getTangentAt(u)];
  };

  // ---- camera: five shots -----------------------------------------------------------------
  const SHOTS = [
    { t: V(-1.5, 0.2, 0.4), d: 37, az: -14, el: 33 },
    { t: V(-12.6, 1.2, 3.6), d: 13, az: -30, el: 24 },
    { t: V(1.4, 2.8, -1.4), d: 17.5, az: 4, el: 12 },
    { t: V(10.4, 1.5, -1.2), d: 13.5, az: 22, el: 18 },
    { t: V(11.6, 1.3, 3.0), d: 18, az: 6, el: 24 },
  ];
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => {
    W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs();
    car.foamMat.uniforms.uScale.value = car.sparkMat.uniforms.uScale.value = H * PR / 2;
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  const BOARD_STATES = [[0.18, 'Confirmed 13:00'], [0.42, 'Arrived'], [0.66, 'In service'], [0.86, 'Quality check'], [2, 'Ready for pickup']];
  let first = true, alive = true, active = true, lastP = -1, simT = 0, lastBoard = '';
  const clock = new THREE.Clock();
  const carLocal = V(0, 0, 0);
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
    // on a tall phone screen the side panels would fall off the edge; the labels carry them
    const wide = W / H > 0.9 ? 1 : 0;

    // afternoon to dusk; the tunnel and the canopies light up as it gets late
    const tod = ss(0.05, 1.0, p);
    skyMat.uniforms.uT.value = tod;
    const dusk = ss(0.78, 1.0, p);
    const sunA = lerp(0.7, 2.5, tod);
    sun.position.set(Math.cos(sunA) * 26, Math.max(5, Math.sin(sunA) * 24), -12);
    sun.intensity = lerp(1.9, 0.8, ss(0.6, 1, p));
    sun.color.set(p > 0.55 ? 0xe3ecf2 : 0xf9fbfc);
    hemi.intensity = lerp(0.95, 0.5, dusk);
    scene.fog.color.set(dusk > 0.5 ? 0x1f252a : 0x4a535a);
    const lights = lerp(0.6, 1.6, dusk);
    ledMat.color.set(P.plum2).multiplyScalar(lights * 1.3);
    trimMat.emissiveIntensity = lerp(0.3, 0.9, dusk);
    under.material.opacity = 1;

    // the car
    const [cp, tg] = carAt(p);
    car.g.position.copy(cp); car.g.rotation.y = Math.atan2(tg.x, tg.z) - Math.PI / 2;
    const carX = cp.x;
    const inTunnel = p >= 0.42 && p < 0.7;

    // the live queue
    const bs = BOARD_STATES.find(([lim]) => p < lim)[1];
    if (bs !== lastBoard) { lastBoard = bs; drawBoard(bs); }

    // 1. the booking: services, a slot, confirmed
    const bookK = ss(0.035, 0.07, p) * (1 - ss(0.17, 0.21, p));
    redraw(bookHolo, p < 0.09 ? 0 : p < 0.13 ? 1 : 2, drawBook);
    bookHolo.material.opacity = bookK; bookHolo.position.y = 4.1 + (1 - ss(0.035, 0.08, p)) * -1.2 + Math.sin(t * 1.1) * 0.05 * still; bookHolo.lookAt(camera.position);

    // 2. check-in: the checklist ticks, the scanner sweeps, damage is photographed
    const ckK = ss(0.19, 0.23, p) * (1 - ss(0.37, 0.41, p));
    const ckN = Math.min(6, Math.floor(ss(0.215, 0.33, p) * 6.99));
    redraw(ckHolo, ckN, drawCk);
    ckHolo.material.opacity = ckK * wide; ckHolo.lookAt(camera.position);
    const scanK = ss(0.24, 0.255, p) * (1 - ss(0.32, 0.335, p));
    const sweep = ss(0.245, 0.32, p);
    scanRing.position.set(-11.6, 0, lerp(6.6, 1.6, sweep)); scanSheet.position.copy(scanRing.position);
    scanMat.opacity = scanK; scanSheet.material.opacity = scanK * 0.1;
    marks.forEach((m, i) => {
      const k = ss(0.265 + i * 0.025, 0.28 + i * 0.025, p) * (1 - ss(0.37, 0.4, p));
      m.g.visible = k > 0.01;
      carLocal.copy(MARKS[i]); car.g.localToWorld(carLocal); m.g.position.copy(carLocal); m.g.lookAt(camera.position);
      m.ring.scale.setScalar(k * (1 + 0.2 * Math.sin(t * 5 + i) * still));
      const f = ss(0.27 + i * 0.025, 0.275 + i * 0.025, p) * (1 - ss(0.28 + i * 0.025, 0.295 + i * 0.025, p));
      m.flash.material.opacity = f;
      photos[i].material.opacity = k * wide; photos[i].position.copy(carLocal).add(V(-0.9 - i * 0.2, 0.95 + i * 0.55, 0.35)); photos[i].lookAt(camera.position);
    });

    // 3. the tunnel: each station works while the car passes it
    const act = (x) => (inTunnel ? 1 - ss(2.2, 2.9, Math.abs(carX - x)) : 0);
    const aPre = act(XS.pre), aFoam = act(XS.foam), aSide = act(XS.side), aTop = act(XS.top), aRinse = act(XS.rinse), aDry = act(XS.dry);
    [['pre', aPre], ['foam', aFoam], ['rinse', aRinse], ['dry', aDry]].forEach(([k, a]) => archMats[k].color.set(P.plum2).multiplyScalar(0.4 + a * 2.4));
    tunnelLights.forEach((l) => { l.intensity = lerp(4, 14, Math.max(dusk, inTunnel ? 0.6 : 0)); });
    chev.t.offset.y -= dt * (inTunnel && p < 0.64 ? 1.6 : 0.15) * still;
    const spin = still * (0.6 + 12 * Math.max(aSide, aTop));
    sideBrush.forEach((b) => { b.rotation.y += dt * spin * b.userData.sd; b.position.z = TZ + b.userData.sd * lerp(1.62, 1.34, aSide); });
    const lx = XS.top - carX;
    const roofAt = Math.abs(lx) < 2.4 ? (lx > 1.0 ? 0.9 : lx > -1.7 ? 1.28 : 0.9) : 1.85;
    topBrush.position.y += ((roofAt + 0.4) - topBrush.position.y) * Math.min(1, dt * 8);
    topBrush.rotation.y += dt * spin;
    // presoak mist
    mistMat.opacity = aPre * 0.35;
    if (aPre > 0.01) { for (let i = 0; i < MIST; i++) { const ph = (mistSeed[i * 3 + 1] + t * 0.35) % 1; mistPos[i * 3] = XS.pre + mistSeed[i * 3] + ph * 0.4; mistPos[i * 3 + 1] = 2.5 - ph * 2.3; mistPos[i * 3 + 2] = TZ + mistSeed[i * 3 + 2]; } mistGeo.attributes.position.needsUpdate = true; }
    // the foam curtain
    fcMat.opacity = aFoam * 0.95;
    if (aFoam > 0.01) { for (let i = 0; i < FC; i++) { const ph = (fcSeed[i * 2 + 1] + t * 0.9) % 1; fcPos[i * 3] = XS.foam + Math.sin(i * 1.7) * 0.08; fcPos[i * 3 + 1] = 2.5 - ph * 2.4; fcPos[i * 3 + 2] = TZ + fcSeed[i * 2]; } fcGeo.attributes.position.needsUpdate = true; }
    // rinse jets
    dropMat.opacity = aRinse * 0.85;
    if (aRinse > 0.01) { for (let i = 0; i < DROPS; i++) { const ph = (dropSeed[i * 2 + 1] + t * 1.8) % 1; const y = 2.5 - ph * 2.4, x = XS.rinse + Math.sin(i) * 0.1, z = TZ + dropSeed[i * 2]; dropPos.set([x, y, z, x - 0.02, y - 0.26, z], i * 6); } dropGeo.attributes.position.needsUpdate = true; }
    // dryer air
    airMat.opacity = aDry * 0.6;
    if (aDry > 0.01) { for (let i = 0; i < AIR; i++) { const ph = (airSeed[i * 2 + 1] + t * 2.2) % 1; const x = XS.dry - ph * 1.2, y = 2.2 - ph * 1.6, z = TZ + airSeed[i * 2]; airPos.set([x, y, z, x - 0.18, y - 0.22, z], i * 6); } airGeo.attributes.position.needsUpdate = true; }
    car.sparkMat.uniforms.uT.value = t; car.sparkMat.uniforms.uOn.value = ss(0.86, 0.9, p);
    car.body.clearcoatRoughness = lerp(0.35, 0.05, ss(0.6, 0.68, p)); car.body.envMapIntensity = lerp(0.8, 1.5, ss(0.6, 0.68, p));
    // the job card and the recipe
    const passed = (x) => (carX - x > 2.3 ? 1 : 0);
    const jcN = p < 0.42 ? 0 : passed(XS.pre) + passed(XS.foam) + passed(XS.rinse) + passed(XS.dry) + (p > 0.67 ? 1 : 0) + (p > 0.68 ? 1 : 0) + (p > 0.69 ? 1 : 0);
    redraw(jcHolo, jcN, drawJc);
    jcHolo.material.opacity = ss(0.42, 0.46, p) * (1 - ss(0.66, 0.7, p)); jcHolo.lookAt(camera.position);
    const drawn = [ss(0.5, 0.56, p), ss(0.6, 0.64, p), ss(0.68, 0.7, p)];
    drums.forEach((d, i) => setDrum(d, d.base - drawn[i] * 0.16));
    const secs = Math.round(clamp((p - 0.44) / 0.25) * 1300);

    // 4. QC: the scan, the checklist, the verdict; coins to the crew
    const qcK = ss(0.68, 0.72, p) * (1 - ss(0.86, 0.9, p));
    const qcN = Math.min(6, Math.floor(ss(0.71, 0.8, p) * 6.99));
    redraw(qcHolo, qcN, drawQc);
    qcHolo.material.opacity = qcK * wide; qcHolo.lookAt(camera.position);
    const qcScan = ss(0.7, 0.72, p) * (1 - ss(0.78, 0.8, p));
    qcLedMat.color.set(qcN >= 6 ? 0x8fd8a6 : P.plum2).multiplyScalar(0.5 + Math.max(qcScan, qcN >= 6 ? 1 : 0) * 2.2);
    if (p > 0.66 && p < 0.86) { scanRing.rotation.y = Math.PI / 2; scanRing.position.set(lerp(QC_X + 2.6, QC_X - 2.6, ss(0.705, 0.78, p)), 0, TZ); scanSheet.rotation.y = Math.PI / 2; scanSheet.position.copy(scanRing.position); scanMat.opacity = qcScan; scanSheet.material.opacity = qcScan * 0.1; }
    else { scanRing.rotation.y = 0; scanSheet.rotation.y = 0; }
    [crewA, crewB, inspector].forEach((c, i) => {
      const k = ss(0.81 + i * 0.012, 0.85 + i * 0.012, p);
      const from = V(QC_X, 2.2, TZ), to = c.g.position.clone().add(V(0, 1.9, 0));
      coins[i].position.lerpVectors(from, to, k); coins[i].position.y += Math.sin(k * Math.PI) * 1.2;
      coins[i].material.opacity = k > 0.01 && p < 0.9 ? 1 - ss(0.86, 0.9, p) : 0; coins[i].material.rotation = t * 3 * still;
    });

    // 5. pickup: the email, a rating, the Gold plan
    const rdK = ss(0.9, 0.93, p);
    redraw(readyHolo, p < 0.935 ? 0 : p < 0.955 ? 1 : 2, drawReady);
    readyHolo.material.opacity = rdK * wide; readyHolo.lookAt(camera.position);
    customer.g.position.x = lerp(15.4, 14.2, ss(0.93, 0.98, p)); customer.g.rotation.y = -Math.PI / 2;

    // the rest of the branch keeps working
    washer1.armR.rotation.z = -0.9 + Math.sin(t * 2.4) * 0.35 * still; washer1.g.position.x = -9.2 + Math.sin(t * 0.4) * 1.4 * still;
    detailer.armR.rotation.z = -1.1 + Math.sin(t * 6) * 0.25 * still; detailer.armL.rotation.z = -0.8 + Math.cos(t * 6) * 0.2 * still;
    washer4.armR.rotation.z = -1.0 + Math.sin(t * 3) * 0.3 * still;
    inspector.armR.rotation.z = -0.9; crewA.armR.rotation.z = -0.2 + Math.sin(t * 1.5) * 0.1 * still;
    customer.armR.rotation.z = p > 0.93 ? -1.2 : -0.1;
    polish.material.opacity = 0.5 + 0.5 * Math.sin(t * 5) * still;

    // camera
    const seg = Math.min(3, Math.floor(p * 4)), local = ss(0.12, 0.88, p * 4 - seg);
    const A = SHOTS[seg], B = SHOTS[seg + 1];
    const aspect = W / H, dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.75)));
    const closeCap = aspect < 0.7 ? 1.75 : 1.3;
    const dA = A.d * (A.d < 16 ? Math.min(dk, closeCap) : dk), dB = B.d * (B.d < 16 ? Math.min(dk, closeCap) : dk);
    const d = lerp(dA, dB, local);
    const az = (lerp(A.az, B.az, local) + mouseX * 3 + (opts.reduced ? 0 : Math.sin(t * 0.07) * 2)) * Math.PI / 180;
    const elv = (lerp(A.el, B.el, local) - mouseY * 1.5) * Math.PI / 180;
    const look = A.t.clone().lerp(B.t, local);
    if (p > 0.42 && p < 0.62) { look.x += (carX - 0.6) * 0.1; }
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * 0.16 * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (aspect < 0.9) { const lift = d * 0.08; want.y -= lift; look.y -= lift; }
    if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();

    renderFrame();
    if (opts.onFrame) {
      carLocal.copy(MARKS[0]); car.g.localToWorld(carLocal);
      opts.onFrame({
        board: proj(cp.clone().add(V(0, 1.7, 0))),
        inspect: proj(carLocal.clone()),
        wash: proj(V(carX - 0.4, 1.45, TZ)),
        qc: proj(cp.clone().add(V(0, 1.7, 0))),
        ready: proj(cp.clone().add(V(0, 1.7, 0))),
        state: bs, tasks: jcN, secs,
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
