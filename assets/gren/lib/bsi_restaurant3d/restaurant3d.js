// Restaurant hero: dinner service from golden hour to night, as a cutaway restaurant on a floating base.
//
// mountRestaurant(el, opts) -> { scene, camera, renderer, setActive(b), dispose() }
//   opts.getProgress() -> 0..1 (scroll)   opts.reduced -> no ambient motion
//   opts.onFrame(info) -> screen anchors and live values for the page's labels
//
// Morgan Blake's party of four, on the product's demo data:
//   p 0     the booking: party of 4, Patio, 19:30; the smallest free table that fits is P1 (4 seats)
//   p .13   the host seats them at P1; Sam Rivera takes the order and fires it to the kitchen (one ticket)
//   p .40   the kitchen display: New, In Progress, the nut-allergy line acknowledged, Ready, Served
//   p .65   bill requested (P1 awaiting payment), paid in cash, invoice, loyalty, recipe stock drawn
//   p .88   P1 goes to Cleaning, Taylor Brooks works the "Clean Table P1" task, the table is Free
// The bar, the Main Hall and the other patio tables keep working around it; the lamps come on as it gets dark.
// Core three.js only; bloom and the miniature (tilt-shift) focus are our own, with every pixel sanitised.
export async function mountRestaurant(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  let W = el.clientWidth || 900, H = el.clientHeight || 600;
  const narrow = W < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  // a software renderer (no GPU) gets a lighter path: 1x pixels, no shadows, no MSAA, no miniature focus
  let soft = false;
  try {
    const gl = renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    soft = /swiftshader|llvmpipe|software/i.test(dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '');
  } catch (e) { soft = false; }
  if (/[?&]hq=1/.test(window.location.search)) { soft = false; }
  const PR = soft ? 1 : Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const shadows = !narrow && !soft;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);
  const isGL2 = renderer.capabilities.isWebGL2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 400);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const matCache = {};
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.04, ...o }));
  const flat = (color) => matCache[color] || (matCache[color] = std(color, { roughness: 0.85 }));
  const glow = (color, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false, ...o }));
  const mesh = (geo, mat, parent = scene, shadow = true) => { const m = new THREE.Mesh(keep(geo), mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 20, shadow = true) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, shadow); m.position.set(x, y, z); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) { draw(g, w, h); } const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, g }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const P = { ink: 0x141e2d, ink3: 0x22303f, plum: 0x54768e, plum6: 0x3e5a6e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, rose: 0xb5c3ce, ok: 0x15803d, muted: 0x99a8b3, white: 0xfff6fb };
  const FONT = '"Work Sans", Work Sans, system-ui, sans-serif';
  const softDot = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).t;

  // instanced batches: chairs, plates, bottles, lamps and the like are a handful of draw calls
  const batches = [];
  const batch = (geo, mat, shadow = true) => {
    const b = { geo, mat, list: [], cols: [], shadow };
    batches.push(b);
    return (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, col = null) => { b.list.push([x, y, z, ry, sx, sy, sz, rx]); b.cols.push(col); };
  };
  const flush = () => {
    const o = new THREE.Object3D(), cc = new THREE.Color();
    batches.forEach((b) => {
      if (!b.list.length) { return; }
      const im = new THREE.InstancedMesh(keep(b.geo), b.mat, b.list.length);
      b.list.forEach((a, i) => { o.position.set(a[0], a[1], a[2]); o.rotation.set(a[7], a[3], 0); o.scale.set(a[4], a[5], a[6]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (b.cols[i] != null) { im.setColorAt(i, cc.set(b.cols[i])); } });
      im.castShadow = b.shadow && shadows; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
    });
  };

  // ---- sky: golden hour, dusk, night (pale slate so the canvas blends with the light hero) ----
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      vec3 pick(vec3 a, vec3 b, vec3 c, float t){ return t < .5 ? mix(a, b, t / .5) : mix(b, c, (t - .5) / .5); }
      void main(){
        float y = vP.y;
        vec3 top = pick(vec3(.80,.85,.92), vec3(.62,.68,.82), vec3(.46,.54,.70), uT);
        vec3 hor = pick(vec3(.96,.91,.92), vec3(.88,.80,.85), vec3(.80,.85,.90), uT);
        vec3 c = mix(hor, top, smoothstep(-.04, .55, y));
        float sun = pow(max(0., dot(normalize(vP), normalize(vec3(-.55,.10,-.83)))), 9.);
        c += vec3(1.,.78,.88) * sun * (.35 - uT * .32);
        c = mix(c, vec3(.84,.88,.93), smoothstep(-.03,-.42,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(new THREE.Mesh(keep(new THREE.SphereGeometry(180, 40, 20)), skyMat));
  const starGeo = keep(new THREE.BufferGeometry());
  { const n = 700, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = V(Math.random() - 0.5, Math.random() * 0.8 + 0.08, Math.random() - 0.5).normalize().multiplyScalar(150); a.set([v.x, v.y, v.z], i * 3); } starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
  const starMat = keep(new THREE.PointsMaterial({ color: C(P.soft).multiplyScalar(1.5), size: 0.4, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  scene.add(new THREE.Points(starGeo, starMat));
  scene.fog = new THREE.FogExp2(0xe4edf5, 0.002);
  {
    const env = new THREE.Scene(); env.background = new THREE.Color(0x303940);
    const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(30, 6, 0xfff6fb, 2.2, 0, 14, 0); panel(14, 6, 0xc9d5de, 1.8, -14, 5, -8); panel(10, 4, 0x7f9aae, 2.0, 14, 3, 8);
    const pm = new THREE.PMREMGenerator(renderer); const rt = keep(pm.fromScene(env, 0.04)); scene.environment = rt.texture; pm.dispose();
    env.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  }
  scene.environmentIntensity = 0.55;

  // ---- light -----------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xe9eef2, 0x222a30, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf6f8fa, 2.2);
  sun.castShadow = shadows; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 100 });
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x7f9aae, 0.5); rim.position.set(18, 8, 14); scene.add(rim);
  const roomLights = [[-9.5, 3.5, -1.6, 0xf6f8fa, 1], [10, 3.6, 3.6, 0xf6f8fa, 1], [10.5, 3.3, -8.6, 0xffffff, 1.5], [-2, 3.5, -1.6, 0xf6f8fa, 1], [-12, 3.0, -10.4, 0xc9d5de, 0.8]]
    .slice(0, soft ? 3 : 5).map(([x, y, z, c, k]) => { const l = new THREE.PointLight(c, 0, 18, 2); l.position.set(x, y, z); l.userData.k = k; scene.add(l); return l; });

  // ---- the base: a slab of ground floating over the page ------------------------------
  const SW = 36, SD = 26, DEPTH = 2.2, HX = SW / 2, HZ = SD / 2;
  const strata = canvasTex(256, 256, (g, w, h) => {
    const bands = [['#64748b', 0.1], ['#7c8aa0', 0.2], ['#99A8B3', 0.28], ['#8593a8', 0.2], ['#b4c0d0', 0.22]];
    let y = 0; bands.forEach(([c, f]) => { g.fillStyle = c; g.fillRect(0, y, w, f * h); y += f * h; });
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }).t;
  strata.wrapS = strata.wrapT = THREE.RepeatWrapping; strata.repeat.set(3, 1);
  box(SW, DEPTH, SD, std(0xffffff, { map: strata, roughness: 0.95 }), 0, -DEPTH / 2 - 0.01, 0);
  const rimMat = glow(P.plum2, 1.6);
  {
    const pts = [V(-HX, 0.03, -HZ), V(HX, 0.03, -HZ), V(HX, 0.03, HZ), V(-HX, 0.03, HZ), V(-HX, 0.03, -HZ)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 200, 0.045, 6, false), rimMat, scene, false);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p.x, -DEPTH, p.z)), false, 'catmullrom', 0), 200, 0.03, 6, false), glow(P.plum4, 1.2), scene, false);
  }
  const under = mesh(new THREE.PlaneGeometry(58, 44), keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(P.plum4).multiplyScalar(0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), scene, false);
  under.rotation.x = -Math.PI / 2; under.position.y = -DEPTH - 0.6;

  // ---- floors: herringbone hall, tiled kitchen, stone patio ------------------------------
  const plane = (w, d, mat, x, z, y = 0.005) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, scene, false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };
  const parquet = canvasTex(256, 256, (g) => {
    g.fillStyle = '#5C676F'; g.fillRect(0, 0, 256, 256);
    const tones = ['#636F77', '#556068', '#5D6870', '#4D5860', '#69747C'];
    const L = 64, T = 16; let k = 0;
    for (let row = -4; row < 20; row++) for (let col = -4; col < 12; col++) {
      const x = col * T * 2 + row * T, y = row * T;
      g.fillStyle = tones[(k++) % tones.length]; g.strokeStyle = 'rgba(28, 35, 40,.35)';
      if ((col + row) % 2 === 0) { g.fillRect(x, y, L, T); g.strokeRect(x + 0.5, y + 0.5, L, T); } else { g.fillRect(x, y, T, L); g.strokeRect(x + 0.5, y + 0.5, T, L); }
    }
  }).t;
  parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping; parquet.repeat.set(9, 9);
  const tile = canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#BDC4C9' : '#A3ABB1'; g.fillRect(i * 32, j * 32, 32, 32); } g.strokeStyle = 'rgba(45, 54, 60,.25)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } }).t;
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(7, 4.5);
  const mkStone = (rx, ry) => {
    const s = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#908090'; g.fillRect(0, 0, w, h);
      const tones = ['#998a99', '#877887', '#918291', '#7e6f7e'];
      let k = 0; for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < w; x += 128) { g.fillStyle = tones[(k++) % 4]; g.fillRect(x + 2, y + 2, 124, 60); }
      for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    }).t;
    s.wrapS = s.wrapT = THREE.RepeatWrapping; s.repeat.set(rx, ry); return s;
  };
  const HALL_X = 3.6, PASS_Z = -6.2, PATIO_Z = -4.6, FRONT_Z = 9.2;
  plane(HX + HALL_X, HZ + FRONT_Z, std(0xffffff, { map: parquet, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.6 }), (-HX + HALL_X) / 2, (-HZ + FRONT_Z) / 2, 0.01);
  plane(HX - HALL_X, HZ + PATIO_Z, std(0xffffff, { map: tile, roughness: 0.4, envMapIntensity: 0.5 }), (HALL_X + HX) / 2, (-HZ + PATIO_Z) / 2, 0.012);
  plane(HX - HALL_X, FRONT_Z - PATIO_Z, std(0xffffff, { map: mkStone(5, 5), roughness: 0.85 }), (HALL_X + HX) / 2, (PATIO_Z + FRONT_Z) / 2, 0.011);
  plane(SW, HZ - FRONT_Z, std(0xb9bfc4, { map: mkStone(13, 1.6), roughness: 0.9 }), 0, (FRONT_Z + HZ) / 2, 0.009);
  const trim = std(P.plum6, { roughness: 0.5 });
  box(SW, 0.05, 0.14, trim, 0, 0.025, FRONT_Z); box(0.14, 0.05, FRONT_Z - PATIO_Z, trim, HALL_X, 0.025, (PATIO_Z + FRONT_Z) / 2); box(HX - HALL_X, 0.05, 0.14, trim, (HALL_X + HX) / 2, 0.025, PATIO_Z);

  // ---- walls: plaster with a plum cap, arched windows, the chalk menu ---------------------
  const WH = 4.3;
  const plaster = std(0xe9eef2, { roughness: 0.92 });
  const capM = std(P.plum, { roughness: 0.45, emissive: C(P.plum), emissiveIntensity: 0.25 });
  const wall = (x0, z0, x1, z1, h = WH) => {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    const w = box(len, h, 0.3, plaster, (x0 + x1) / 2, h / 2, (z0 + z1) / 2); w.rotation.y = ry;
    const c = box(len + 0.06, 0.12, 0.36, capM, (x0 + x1) / 2, h + 0.06, (z0 + z1) / 2, scene, false); c.rotation.y = ry;
  };
  wall(-HX, -HZ + 0.15, HX, -HZ + 0.15);                 // back
  wall(-HX + 0.15, -HZ, -HX + 0.15, 3.2);                // left, full height
  wall(-HX + 0.15, 3.2, -HX + 0.15, FRONT_Z, 1.15);      // left, cut away toward the front
  wall(HX - 0.15, -HZ, HX - 0.15, PATIO_Z);              // right, kitchen side
  wall(HALL_X + 0.4, -HZ, HALL_X + 0.4, PASS_Z, 1.2);    // half wall between the hall and the kitchen
  // arched windows on the left wall, with evening light falling through them
  const winMat = glow(0xedf2f5, 1.4);
  const shaftMat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uOn: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float uOn; varying vec2 vU; void main(){ float e = smoothstep(0., .2, vU.x) * smoothstep(1., .8, vU.x); float a = e * pow(vU.y, 1.3) * .2 * uOn; gl_FragColor = vec4(vec3(1., .86, .93) * a, a); }',
  }));
  [-9.6, -4.4, 0.8].forEach((z) => {
    const sh = new THREE.Shape(); sh.moveTo(-0.9, 0); sh.lineTo(0.9, 0); sh.lineTo(0.9, 1.7); sh.absarc(0, 1.7, 0.9, 0, Math.PI, false); sh.lineTo(-0.9, 0);
    const g = mesh(new THREE.ShapeGeometry(sh, 20), winMat, scene, false); g.rotation.y = Math.PI / 2; g.position.set(-HX + 0.32, 1.0, z);
    const fr = mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 24, Math.PI), trim, scene, false); fr.rotation.y = Math.PI / 2; fr.position.set(-HX + 0.34, 2.7, z);
    box(0.06, 1.7, 0.06, trim, -HX + 0.34, 1.85, z, scene, false); box(0.06, 0.06, 1.8, trim, -HX + 0.34, 1.9, z, scene, false);
    const s = mesh(new THREE.PlaneGeometry(1.8, 6.4), shaftMat, scene, false); s.rotation.order = 'YXZ'; s.rotation.set(-1.15, Math.PI / 2, 0); s.position.set(-HX + 3.25, 1.32, z);
  });
  // tonight's menu, chalked on the back wall: the demo dishes and their prices
  {
    const t = canvasTex(640, 400, (g, w, h) => {
      g.fillStyle = '#22303F'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3E5A6E'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
      g.fillStyle = '#C9D5DE'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.fillText('TONIGHT', w / 2, 70);
      g.strokeStyle = 'rgba(201, 213, 222,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(180, 90); g.lineTo(w - 180, 90); g.stroke();
      const rows = [['Margherita Pizza', '18.00'], ['Grilled Chicken', '22.00'], ['Veggie Burger', '18.00'], ['Garlic Bread', '6.00'], ['Iced Tea', '6.50'], ['House Wine', '9.00']];
      rows.forEach(([n, pr], i) => { const y = 142 + i * 42; g.font = `500 28px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#fff6fb'; g.fillText(n, 60, y); const nw = g.measureText(n).width; g.textAlign = 'right'; g.fillStyle = '#C9D5DE'; g.fillText(pr, w - 60, y); g.fillStyle = 'rgba(255,255,255,.2)'; for (let x = 76 + nw; x < w - 150; x += 12) { g.fillRect(x, y - 6, 3, 3); } });
    });
    const m = mesh(new THREE.PlaneGeometry(4.2, 2.62), keep(new THREE.MeshBasicMaterial({ map: t.t, toneMapped: false })), scene, false); m.position.set(-1.6, 2.55, -HZ + 0.32);
  }

  // ---- beams over the hall and the bar carry the pendant lamps ----------------------------
  const beamM = std(P.plum6, { roughness: 0.6 });
  const ROWZ = [-4.4, 0.9];
  ROWZ.forEach((z) => { box(HX + HALL_X - 0.2, 0.22, 0.22, beamM, (-HX + HALL_X) / 2, WH - 0.2, z); box(0.24, WH - 0.2, 0.24, beamM, HALL_X, (WH - 0.2) / 2, z); });
  box(9.2, 0.18, 0.18, beamM, -12.2, WH - 0.2, -10.2); [-16.6, -7.8].forEach((x) => box(0.18, 0.18, 2.8, beamM, x, WH - 0.2, -11.5));
  const lampGlow = glow(0xf6f8fa, 1.2);
  const lampShade = std(P.plum6, { roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide });
  const addShade = batch(new THREE.ConeGeometry(0.34, 0.3, 20, 1, true), lampShade, false);
  const addBulb = batch(new THREE.SphereGeometry(0.11, 12, 8), lampGlow, false);
  const addCord = batch(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), flat(P.ink3), false);
  const poolMat = keep(new THREE.MeshBasicMaterial({ map: softDot, color: C(0xf6f8fa), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const addPool = batch(new THREE.PlaneGeometry(1, 1), poolMat, false);
  const pendant = (x, z, y = 2.5, top = WH - 0.3, s = 1, poolY = 0.81) => { addShade(x, y + 0.1, z, 0, s, s, s); addBulb(x, y, z, 0, s, s, s); addCord(x, (y + 0.25 + top) / 2, z, 0, 1, top - y - 0.25, 1); addPool(x, poolY, z, 0, 3.4 * s, 3.4 * s, 1, -Math.PI / 2); };

  // ---- furniture: tables with a live status ring, chairs, place settings ------------------
  const woodTop = std(0xedf0f3, { roughness: 0.55, envMapIntensity: 0.6 });
  const pedM = std(P.plum6, { roughness: 0.5, metalness: 0.2 });
  const addSeat = batch(new THREE.BoxGeometry(0.46, 0.09, 0.46), std(P.rose, { roughness: 0.8 }));
  const addBack = batch(new THREE.BoxGeometry(0.46, 0.52, 0.06), std(P.plum, { roughness: 0.7 }));
  const addLeg = batch(new THREE.BoxGeometry(0.045, 0.45, 0.045), flat(P.ink3), false);
  const addPlate = batch(new THREE.CylinderGeometry(0.17, 0.13, 0.025, 20), std(0xffffff, { roughness: 0.35 }), false);
  const addGlass = batch(new THREE.CylinderGeometry(0.045, 0.035, 0.13, 10), keep(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.2, depthWrite: false })), false);
  const addCandle = batch(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), flat(P.soft), false);
  const flameMat = glow(0xf6f8fa, 2.4);
  const addFlame = batch(new THREE.SphereGeometry(0.03, 8, 6), flameMat, false);
  const chair = (cx, cz, tx, tz) => {
    const ry = Math.atan2(tx - cx, tz - cz), co = Math.cos(ry), si = Math.sin(ry);
    const at = (lx, lz) => [cx + lx * co + lz * si, cz - lx * si + lz * co];
    addSeat(cx, 0.47, cz, ry);
    const [bx, bz] = at(0, -0.21); addBack(bx, 0.78, bz, ry);
    [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([lx, lz]) => { const [x, z] = at(lx, lz); addLeg(x, 0.225, z, ry); });
    return { x: cx, z: cz, ry };
  };
  const STATUS = { free: [P.ok, 2.4], occupied: [P.plum4, 1.9], reserved: [P.plum2, 1.7], awaiting_payment: [P.white, 1.7], cleaning: [P.muted, 2.0] };
  const tables = {};
  const table = (name, kind, x, z, status, lamp = true) => {
    const seats = [];
    if (kind === 'round') {
      cyl(0.92, 0.92, 0.06, woodTop, x, 0.77, z); cyl(0.07, 0.07, 0.72, pedM, x, 0.38, z, scene, 10); cyl(0.34, 0.38, 0.04, pedM, x, 0.03, z, scene, 16);
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; seats.push(chair(x + Math.sin(a) * 1.32, z + Math.cos(a) * 1.32, x, z)); addPlate(x + Math.sin(a) * 0.56, 0.815, z + Math.cos(a) * 0.56); addGlass(x + Math.sin(a + 0.5) * 0.52, 0.865, z + Math.cos(a + 0.5) * 0.52); }
    } else if (kind === 'square') {
      box(0.86, 0.06, 0.86, woodTop, x, 0.77, z); cyl(0.06, 0.06, 0.72, pedM, x, 0.38, z, scene, 10); cyl(0.3, 0.34, 0.04, pedM, x, 0.03, z, scene, 16);
      [-1, 1].forEach((sd) => { seats.push(chair(x + sd * 0.86, z, x, z)); addPlate(x + sd * 0.24, 0.815, z); addGlass(x + sd * 0.2, 0.865, z + 0.26); });
    } else {
      box(2.5, 0.06, 1.0, woodTop, x, 0.77, z); [-0.9, 0.9].forEach((o) => { cyl(0.06, 0.06, 0.72, pedM, x + o, 0.38, z, scene, 10); cyl(0.28, 0.32, 0.04, pedM, x + o, 0.03, z, scene, 16); });
      [-0.82, 0, 0.82].forEach((o) => [-1, 1].forEach((sd) => { seats.push(chair(x + o, z + sd * 0.9, x + o, z)); addPlate(x + o, 0.815, z + sd * 0.27); addGlass(x + o + 0.24, 0.865, z + sd * 0.24); }));
    }
    addCandle(x, 0.85, z); addFlame(x, 0.94, z, 0, 1, 1.6, 1);
    const [col, k] = STATUS[status];
    const r0 = kind === 'long' ? 1.95 : kind === 'round' ? 1.72 : 1.42;
    const ringMat = keep(new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(k), transparent: true, opacity: 0.92, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
    const ring = mesh(new THREE.RingGeometry(r0, r0 + 0.11, 64), ringMat, scene, false); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.035, z);
    if (kind === 'long') { ring.scale.set(1, 0.72, 1); }
    const lt = canvasTex(128, 64, (g) => { g.fillStyle = 'rgba(20, 30, 45,.82)'; rr(g, 4, 6, 120, 52, 26); g.fill(); g.fillStyle = '#fff6fb'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 64, 34); });
    const lab = mesh(new THREE.PlaneGeometry(0.8, 0.4), keep(new THREE.MeshBasicMaterial({ map: lt.t, transparent: true, depthWrite: false, toneMapped: false })), scene, false);
    lab.rotation.x = -Math.PI / 2; lab.position.set(x, 0.04, z + (kind === 'long' ? 1.9 : r0 + 0.42));
    if (lamp) { pendant(x, z); }
    tables[name] = { x, z, seats, ringMat, status };
    return tables[name];
  };
  table('M1', 'round', -13.4, ROWZ[0], 'occupied'); table('M2', 'round', -9.0, ROWZ[0], 'free'); table('M3', 'round', -4.6, ROWZ[0], 'occupied'); table('M4', 'square', -0.4, ROWZ[0], 'cleaning');
  table('M5', 'round', -13.4, ROWZ[1], 'awaiting_payment'); table('M6', 'long', -8.6, ROWZ[1], 'free'); table('M7', 'round', -3.8, ROWZ[1], 'reserved'); table('M8', 'square', 0.4, ROWZ[1], 'occupied');
  const P1 = table('P1', 'round', 9.6, 3.4, 'free', false);
  table('P2', 'round', 14.6, -1.5, 'occupied', false); table('P4', 'round', 14.8, 2.7, 'occupied', false); table('P3', 'square', 14.6, 6.5, 'free', false);
  const setRing = (t, status) => { if (t.status === status) { return; } t.status = status; const [col, k] = STATUS[status]; t.ringMat.color.set(col).multiplyScalar(k); };

  // ---- the bar: counter, stools, back-lit bottles ---------------------------------------
  const barM = std(P.plum6, { roughness: 0.4, metalness: 0.15, envMapIntensity: 0.7 });
  box(8.6, 1.06, 0.8, barM, -12.2, 0.53, -10.2); box(8.8, 0.07, 0.96, woodTop, -12.2, 1.1, -10.2);
  const barLed = glow(P.plum2, 1.2); box(8.5, 0.05, 0.04, barLed, -12.2, 0.12, -9.78, scene, false);
  const addStoolTop = batch(new THREE.CylinderGeometry(0.21, 0.21, 0.07, 16), std(P.rose, { roughness: 0.7 }));
  const addStoolLeg = batch(new THREE.CylinderGeometry(0.03, 0.05, 0.74, 8), flat(P.ink3), false);
  const stools = [-15.6, -14.0, -12.4, -10.8, -9.2].map((x) => { addStoolTop(x, 0.78, -9.3); addStoolLeg(x, 0.37, -9.3); return { x, z: -9.3, ry: Math.PI }; });
  box(8.8, 3.0, 0.3, std(P.ink3, { roughness: 0.6 }), -12.2, 1.9, -HZ + 0.5);
  const backlit = glow(P.plum2, 1.0); box(8.4, 2.5, 0.04, backlit, -12.2, 2.0, -HZ + 0.67, scene, false);
  const addBottle = batch(new THREE.CylinderGeometry(0.05, 0.075, 0.36, 8), std(0xffffff, { roughness: 0.25, metalness: 0.1 }), false);
  [1.25, 2.05, 2.85].forEach((y, r) => {
    box(8.5, 0.05, 0.3, pedM, -12.2, y - 0.2, -HZ + 0.82, scene, false);
    for (let i = 0; i < 26; i++) { const tone = [P.plum, P.plum4, P.rose, P.ink3, P.plum6, P.soft][(i * 7 + r * 3) % 6]; addBottle(-16.2 + i * 0.32, y, -HZ + 0.84, 0, 1, 0.8 + ((i * 13 + r) % 5) * 0.09, 1, 0, tone); }
  });
  [-14.6, -12.2, -9.8].forEach((x) => pendant(x, -10.2, 2.5, WH - 0.3, 0.72, 1.15));

  // ---- the kitchen: range, hood, pizza oven, prep island, the pass and its display ---------
  const steel = std(0xccd4d9, { metalness: 0.6, roughness: 0.32, envMapIntensity: 0.9 });
  const steelDark = std(0x908290, { metalness: 0.5, roughness: 0.4 });
  box(9.6, 0.95, 0.9, steel, 9.4, 0.475, -HZ + 0.85); box(9.7, 0.05, 1.0, steelDark, 9.4, 0.975, -HZ + 0.85);
  box(4.4, 0.5, 1.2, steelDark, 8.4, 3.2, -HZ + 0.9); box(4.6, 0.08, 1.3, capM, 8.4, 2.93, -HZ + 0.9, scene, false);
  const fireMat = glow(0xf6f8fa, 2.6, { transparent: true, opacity: 0.95 });
  const flames = [];
  [6.9, 8.1, 9.3, 10.5].forEach((x, i) => {
    cyl(0.26, 0.26, 0.04, flat(P.ink3), x, 1.02, -HZ + 0.85, scene, 16, false);
    if (i !== 1) { cyl(0.3, 0.24, 0.12, flat(P.ink3), x, 1.12, -HZ + 0.85, scene, 18); box(0.5, 0.03, 0.05, flat(P.ink3), x + 0.5, 1.15, -HZ + 0.85, scene, false); }
    const f = mesh(new THREE.ConeGeometry(0.11, 0.3, 8), fireMat, scene, false); f.position.set(x, 1.33, -HZ + 0.85); f.visible = i !== 1; flames.push(f);
  });
  // pizza oven: a dome with a glowing mouth
  box(2.4, 1.0, 2.2, plaster, 15.6, 0.5, -HZ + 1.5);
  const dome = mesh(new THREE.SphereGeometry(1.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), std(0xd6dde2, { roughness: 0.9 })); dome.position.set(15.6, 1.0, -HZ + 1.5);
  const mouthMat = glow(0xedf2f5, 2.2);
  const mouth = mesh(new THREE.CircleGeometry(0.46, 20, 0, Math.PI), mouthMat, scene, false); mouth.position.set(15.6, 1.02, -HZ + 2.66);
  const ovenLight = new THREE.PointLight(0xedf2f5, 0, 7, 1.6); ovenLight.position.set(15.6, 1.4, -HZ + 3.2); if (!soft) { scene.add(ovenLight); }
  cyl(0.16, 0.16, 1.6, steelDark, 15.6, 2.9, -HZ + 1.3, scene, 12);
  // prep island with boards and bowls
  box(4.2, 0.92, 1.25, steel, 10.2, 0.46, -9.3); box(4.3, 0.05, 1.35, woodTop, 10.2, 0.945, -9.3);
  [[8.8, P.rose], [9.9, P.plum4], [11.4, P.soft]].forEach(([x, c]) => { cyl(0.2, 0.14, 0.12, flat(c), x, 1.03, -9.3, scene, 14); });
  box(0.7, 0.03, 0.46, flat(P.plum6), 10.7, 0.985, -9.1, scene, false);
  // the pass: counter, heat lamps, the ticket rail
  const PASS = { x0: 5.0, x1: 16.6, z: PASS_Z };
  const passLen = PASS.x1 - PASS.x0, passX = (PASS.x0 + PASS.x1) / 2;
  box(passLen, 1.02, 0.9, barM, passX, 0.51, PASS.z); box(passLen + 0.1, 0.06, 1.04, steel, passX, 1.05, PASS.z);
  box(passLen, 0.05, 0.05, steelDark, passX, 2.0, PASS.z - 0.2, scene, false);
  [PASS.x0 + 0.2, PASS.x1 - 0.2].forEach((x) => box(0.07, 3.2, 0.07, steelDark, x, 1.6, PASS.z - 0.2, scene, false));
  box(passLen, 0.07, 0.07, steelDark, passX, 3.2, PASS.z - 0.2, scene, false);
  const heatMat = glow(0xf6f8fa, 1.6);
  const addHeat = batch(new THREE.SphereGeometry(0.09, 10, 8), heatMat, false);
  [11.2, 12.8, 14.4, 16.0].forEach((x) => { addCord(x, 2.85, PASS.z - 0.05, 0, 1, 0.7, 1); addShade(x, 2.44, PASS.z - 0.05, 0, 0.76, 0.86, 0.76); addHeat(x, 2.36, PASS.z - 0.05); addPool(x, 1.09, PASS.z, 0, 1.5, 1.5, 1, -Math.PI / 2); });
  const addChit = batch(new THREE.PlaneGeometry(0.22, 0.34), keep(new THREE.MeshBasicMaterial({ color: 0xfff6fb, side: THREE.DoubleSide })), false);
  [11.6, 12.0, 13.3, 13.7, 15.0].forEach((x, i) => addChit(x, 1.8 - (i % 2) * 0.03, PASS.z - 0.2, 0, 1, 1, 1, 0.08));
  // the kitchen display: a real screen over the pass, drawn from the ticket's state
  const KDS = { x: 7.7, y: 2.78, z: PASS.z + 0.06, w: 4.8, h: 2.7 };
  box(KDS.w + 0.16, KDS.h + 0.16, 0.12, flat(P.ink), KDS.x, KDS.y, KDS.z - 0.07);
  const kds = canvasTex(1170, 660);
  const kdsMesh = mesh(new THREE.PlaneGeometry(KDS.w, KDS.h), keep(new THREE.MeshBasicMaterial({ map: kds.t, toneMapped: false })), scene, false); kdsMesh.position.set(KDS.x, KDS.y, KDS.z);
  const F = (wt, px) => `${wt} ${px}px Work Sans, system-ui, sans-serif`, G = (wt, px) => `${wt} ${px}px ${FONT}`;
  const txt = (g, s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
  const wrap = (g, s, x, y, maxW, lh, font, color) => { g.font = font; g.fillStyle = color; g.textAlign = 'left'; let line = ''; s.split(' ').forEach((w) => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else { line = t; } }); if (line) { g.fillText(line, x, y); } return y; };
  const STAGES = ['New', 'In Progress', 'Ready', 'Served'];
  const T_PARCEL = ['Parcel 1042', ['1× Veggie Burger']], T_M3 = ['Table M3', ['2× Grilled Chicken', '1× Soup of the Day']];
  const T_P1 = ['Table P1', ['2× Margherita Pizza', '1× Grilled Chicken', '1× Veggie Burger', '2× Iced Tea']];
  const drawKds = (kst) => {
    const g = kds.g, w = 1170, h = 660;
    g.fillStyle = '#0c0d11'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#15803d'; g.beginPath(); g.arc(34, 38, 8, 0, Math.PI * 2); g.fill();
    txt(g, 'KITCHEN DISPLAY', 54, 48, G(700, 28), '#ffffff'); txt(g, 'Grill · live, new tickets chime', 310, 47, F(500, 20), 'rgba(201, 213, 222,.8)'); txt(g, '19:' + String(41 + Math.max(0, kst) * 3), w - 30, 48, G(700, 28), '#C9D5DE', 'right');
    const cw = (w - 50) / 4;
    STAGES.forEach((s, i) => { const x = 25 + i * cw; g.fillStyle = 'rgba(255,255,255,.045)'; rr(g, x + 5, 72, cw - 10, h - 90, 14); g.fill(); txt(g, s.toUpperCase(), x + 22, 104, F(800, 18), 'rgba(201, 213, 222,.85)'); });
    const ticket = (col, y, [title, lines], o = {}) => {
      const x = 25 + col * cw + 16, tw = cw - 32, th = 62 + lines.length * 28 + (o.note ? 30 : 0) + (o.banner ? 96 : 0) + (o.ack ? 38 : 0);
      g.fillStyle = o.me ? '#fff6fb' : 'rgba(255,255,255,.9)'; rr(g, x, y, tw, th, 12); g.fill();
      g.fillStyle = o.me ? '#54768E' : '#7F9AAE'; rr(g, x, y, tw, 9, 5); g.fill();
      txt(g, title, x + 14, y + 40, G(700, 23), '#141E2D');
      let yy = y + 70;
      lines.forEach((l, i) => { txt(g, l, x + 14, yy, F(600, 20), '#575757'); yy += 28; if (o.note && i === 1) { g.fillStyle = o.ack ? '#15803d' : '#dc2626'; rr(g, x + 14, yy - 20, tw - 28, 26, 6); g.fill(); txt(g, '⚠ Nut allergy · critical', x + 24, yy - 1, F(700, 17), '#ffffff'); yy += 30; } });
      if (o.banner) { g.fillStyle = 'rgba(220,38,38,.12)'; rr(g, x + 10, yy - 14, tw - 20, 90, 8); g.fill(); g.strokeStyle = '#dc2626'; g.lineWidth = 2; g.stroke(); wrap(g, 'Acknowledge critical allergen instructions on all lines before marking the ticket ready/served.', x + 20, yy + 8, tw - 40, 20, F(600, 15), '#b91c1c'); yy += 96; }
      if (o.ack) { txt(g, '✓ Ack · Diego Fernandez', x + 14, yy + 4, F(700, 18), '#15803d'); }
      return th;
    };
    const me = { me: true, note: true, banner: kst === 2, ack: kst >= 3 };
    // what sits in each column at this point; the other tickets keep moving too
    const cols = kst < 0 ? [[[T_M3]], [[T_PARCEL]], [], []]
      : kst === 0 ? [[[T_M3], [T_P1, me]], [[T_PARCEL]], [], []]
      : kst === 1 ? [[], [[T_PARCEL], [T_M3], [T_P1, me]], [], []]
      : kst <= 3 ? [[], [[T_M3], [T_P1, me]], [[T_PARCEL]], []]
      : kst === 4 ? [[], [[T_M3]], [[T_P1, me]], [[T_PARCEL]]]
      : [[], [], [[T_M3]], [[T_PARCEL], [T_P1, me]]];
    cols.forEach((list, c) => { let y = 122; list.forEach(([tk, o]) => { y += ticket(c, y, tk, o || {}) + 12; }); });
    kds.t.needsUpdate = true;
  };
  drawKds(-1);

  // ---- the patio: a low planter, posts and string lights -------------------------------
  const leafM = std(0x64717a, { roughness: 0.95, flatShading: true });
  const addBush = batch(new THREE.IcosahedronGeometry(0.34, 0), leafM);
  const planter = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); const b = box(len, 0.5, 0.5, plaster, (x0 + x1) / 2, 0.25, (z0 + z1) / 2); b.rotation.y = ry; const n = Math.round(len / 0.5); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; addBush(lerp(x0, x1, t), 0.66 + (i % 3) * 0.05, lerp(z0, z1, t), i * 1.3, 1, 1.05 + (i % 2) * 0.2, 1); } };
  planter(HALL_X + 0.1, PATIO_Z + 0.3, HALL_X + 0.1, 2.2); planter(HALL_X + 0.1, 5.6, HALL_X + 0.1, FRONT_Z - 0.3);
  planter(HALL_X + 0.6, FRONT_Z - 0.3, 12.0, FRONT_Z - 0.3); planter(HX - 0.5, PATIO_Z + 0.4, HX - 0.5, FRONT_Z - 0.3);
  const postM = flat(P.ink3);
  const POSTS = [[HALL_X + 0.5, PATIO_Z + 0.5], [HX - 0.9, PATIO_Z + 0.5], [HX - 0.9, FRONT_Z - 0.8], [HALL_X + 0.5, FRONT_Z - 0.8]];
  POSTS.forEach(([x, z]) => cyl(0.06, 0.07, 5.0, postM, x, 2.5, z, scene, 8));
  const bulbMat = glow(0xf6f8fa, 1.4);
  const addString = batch(new THREE.SphereGeometry(0.045, 8, 6), bulbMat, false);
  const strand = (a, b, sag) => {
    const pts = []; const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.75);
    for (let i = 0; i <= n; i++) { const t = i / n; const p = V(lerp(a[0], b[0], t), 4.95 - sag * 4 * t * (1 - t), lerp(a[1], b[1], t)); pts.push(p); if (i > 0 && i < n) { addString(p.x, p.y - 0.07, p.z); } }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 3, 0.012, 4, false), postM, scene, false);
  };
  strand(POSTS[0], POSTS[2], 0.55); strand(POSTS[1], POSTS[3], 0.55); strand(POSTS[0], POSTS[1], 0.35); strand(POSTS[3], POSTS[2], 0.35); strand(POSTS[1], POSTS[2], 0.35); strand(POSTS[0], POSTS[3], 0.35);
  // the host stand at the entrance, and potted plants
  const STAND = { x: -1.6, z: 7.6 };
  box(0.8, 1.15, 0.5, barM, STAND.x, 0.575, STAND.z); box(0.9, 0.05, 0.6, woodTop, STAND.x, 1.17, STAND.z);
  const tablet = box(0.42, 0.03, 0.3, glow(P.plum2, 1.1), STAND.x, 1.22, STAND.z, scene, false); tablet.rotation.x = 0.3;
  [[-HX + 1.2, 6.4], [-HX + 1.2, 8.4], [2.6, 8.4], [5.0, -3.6], [6.0, 7.9]].forEach(([x, z]) => { cyl(0.34, 0.26, 0.6, plaster, x, 0.3, z, scene, 14); for (let i = 0; i < 5; i++) { addBush(x + Math.sin(i * 2.4) * 0.22, 0.86 + (i % 3) * 0.2, z + Math.cos(i * 2.4) * 0.22, i, 1.1, 1.3, 1.1); } });

  // ---- people --------------------------------------------------------------------------
  const skins = [0xd8b9a8, 0xc49a84, 0xe6cdbd, 0xa87c66].map((c) => flat(c));
  const whiteM = std(0xfff6fb, { roughness: 0.8 });
  const HIP = 0.82;
  const person = (o = {}) => {
    const g = new THREE.Group(); scene.add(g);
    const cloth = flat(o.color || P.plum), dark = flat(o.legs || P.ink3);
    const legs = [-0.1, 0.1].map((dx) => { const L = new THREE.Group(); L.position.set(dx, HIP, 0); g.add(L); const m = mesh(new THREE.BoxGeometry(0.13, HIP, 0.15), dark, L); m.position.y = -HIP / 2; return L; });
    const up = new THREE.Group(); g.add(up);
    const torso = mesh(new THREE.CapsuleGeometry(0.21, 0.42, 4, 12), cloth, up); torso.position.y = 1.15;
    const head = mesh(new THREE.SphereGeometry(0.165, 16, 12), skins[o.skin || 0], up); head.position.y = 1.66;
    const hair = mesh(new THREE.SphereGeometry(0.176, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), flat(o.hair || 0x222a30), up, false); hair.position.y = 1.675; hair.rotation.x = -0.28;
    if (o.apron) { const a = mesh(new THREE.BoxGeometry(0.36, 0.62, 0.04), whiteM, up, false); a.position.set(0, 0.98, 0.2); }
    if (o.toque) { const t1 = mesh(new THREE.CylinderGeometry(0.16, 0.135, 0.2, 14), whiteM, up, false); t1.position.y = 1.87; const t2 = mesh(new THREE.SphereGeometry(0.18, 14, 10), whiteM, up, false); t2.position.y = 2.0; t2.scale.y = 0.7; hair.visible = false; }
    const arm = (dx) => { const A = new THREE.Group(); A.position.set(dx, 1.4, 0); up.add(A); const m = mesh(new THREE.CapsuleGeometry(0.065, 0.44, 3, 8), cloth, A); m.position.y = -0.27; return A; };
    const p = { g, up, legs, head, armL: arm(0.28), armR: arm(-0.28) };
    // seat 0..1 folds the legs forward and lowers the body; ph is the walk cycle
    p.pose = (seat, ph = 0, swing = 0) => {
      const st = 1 - seat;
      legs.forEach((L, i) => { L.position.y = lerp(HIP, 0.55, seat); L.rotation.x = -seat * Math.PI / 2 + Math.sin(ph + i * Math.PI) * 0.6 * swing * st; });
      up.position.y = lerp(0, -0.27, seat) + Math.abs(Math.sin(ph)) * 0.035 * swing * st;
      p.armL.rotation.x = -Math.sin(ph) * 0.5 * swing * st - seat * 0.9; p.armR.rotation.x = Math.sin(ph) * 0.5 * swing * st - seat * 0.9;
    };
    p.at = (x, z, ry) => { g.position.x = x; g.position.z = z; g.rotation.y = ry; };
    p.pose(0);
    return p;
  };
  const GUEST = [P.plum4, P.rose, P.muted, P.plum, P.soft, 0x908290, P.plum6, 0xb4a7b4];
  let gi = 0;
  const seatGuest = (s, lean = 0, y = 0) => { const p = person({ color: GUEST[gi % GUEST.length], skin: gi % 4, hair: [0x222a30, 0x313a40, 0x4a555d, 0x22303f][(gi * 3) % 4] }); gi++; p.at(s.x, s.z, s.ry); p.g.position.y = y; p.pose(1); p.up.rotation.x = lean; return p; };
  const ambient = [];
  [['M1', [0, 1, 2, 3]], ['M3', [0, 1, 3]], ['M5', [0, 1, 2, 3]], ['M8', [0, 1]], ['P2', [0, 2, 3]], ['P4', [1, 2]]].forEach(([n, idx]) => idx.forEach((i) => ambient.push(seatGuest(tables[n].seats[i], 0.06))));
  [0, 3].forEach((i) => ambient.push(seatGuest({ x: stools[i].x, z: stools[i].z + 0.02, ry: Math.PI }, 0.1, 0.3)));
  const bartender = person({ color: P.ink3, skin: 1, apron: true }); bartender.at(-12.6, -11.3, 0);
  const chef = person({ color: 0xfff6fb, legs: P.ink3, skin: 0, toque: true }); chef.at(11.6, PASS.z - 1.15, 0);
  const cook = person({ color: 0xfff6fb, legs: P.ink3, skin: 3, toque: true }); cook.at(8.3, -HZ + 1.75, Math.PI);
  const pizzaiolo = person({ color: 0xfff6fb, legs: P.ink3, skin: 2, toque: true }); pizzaiolo.at(14.4, -HZ + 3.3, Math.PI * 0.75);
  const runner = person({ color: P.plum6, skin: 2, apron: true });
  const sam = person({ color: P.plum, skin: 1, apron: true });
  const host = person({ color: P.ink3, skin: 0, hair: 0x4a555d });
  const party = [0, 1, 2, 3].map((i) => person({ color: [P.plum4, P.soft, P.rose, P.muted][i], skin: [2, 0, 3, 1][i], hair: [0x222a30, 0x4a555d, 0x22303f, 0x313a40][i] }));
  // Sam's tray, the plates on the pass and on P1
  const foodCols = [P.rose, P.rose, P.plum4, P.plum2];
  const mkPlates = (parent, r) => { const g = new THREE.Group(); parent.add(g); foodCols.forEach((c, i) => { const a = Math.PI / 4 + i * Math.PI / 2; const pl = mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.03, 18), whiteM, g, false); pl.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); const fd = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 14), flat(c), g, false); fd.position.set(Math.sin(a) * r, 0.03, Math.cos(a) * r); }); return g; };
  const tray = new THREE.Group(); sam.up.add(tray); tray.position.set(0, 1.28, 0.42);
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 20), steelDark, tray, false); mkPlates(tray, 0.2).position.y = 0.03; tray.visible = false;
  const passPlates = mkPlates(scene, 0.34); passPlates.position.set(12.8, 1.1, PASS.z); passPlates.rotation.y = Math.PI / 4; passPlates.visible = false;
  const p1Plates = mkPlates(scene, 0.56); p1Plates.position.set(P1.x, 0.84, P1.z); p1Plates.visible = false;
  // the "Reserved" card that stands on P1 while it is held
  const tent = new THREE.Group(); scene.add(tent); tent.position.set(P1.x + 0.25, 0.8, P1.z + 0.2); tent.rotation.y = 0.5;
  {
    const tt = canvasTex(160, 96, (g) => { g.fillStyle = '#fff6fb'; g.fillRect(0, 0, 160, 96); g.strokeStyle = '#54768E'; g.lineWidth = 6; g.strokeRect(6, 6, 148, 84); g.fillStyle = '#3E5A6E'; g.font = `800 27px ${FONT}`; g.textAlign = 'center'; g.fillText('RESERVED', 80, 46); g.font = `600 20px ${FONT}`; g.fillText('19:30 · Blake', 80, 74); });
    const tm = keep(new THREE.MeshBasicMaterial({ map: tt.t, side: THREE.DoubleSide }));
    const a = mesh(new THREE.PlaneGeometry(0.46, 0.28), tm, tent, false); a.position.set(0, 0.13, 0.06); a.rotation.set(-0.42, 0, 0);
    const b = mesh(new THREE.PlaneGeometry(0.46, 0.28), tm, tent, false); b.position.set(0, 0.13, -0.06); b.rotation.set(0.42, Math.PI, 0);
  }
  tent.visible = false;
  // the cloth Taylor wipes P1 with
  const cloth = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.22), flat(P.plum2), scene, false); cloth.visible = false;

  flush();

  // ---- steam over the plates, the ticket that flies to the kitchen ------------------------
  const STEAM = narrow ? 40 : 90;
  const steamPos = new Float32Array(STEAM * 3), steamSeed = new Float32Array(STEAM * 3);
  for (let i = 0; i < STEAM; i++) { steamSeed.set([Math.random() - 0.5, Math.random(), Math.random() - 0.5], i * 3); }
  const steamGeo = keep(new THREE.BufferGeometry()); steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamMat = keep(new THREE.PointsMaterial({ map: softDot, color: C(0xfff6fb), size: 0.5, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const steam = new THREE.Points(steamGeo, steamMat); steam.frustumCulled = false; scene.add(steam);
  const chitTex = canvasTex(120, 180, (g) => { g.fillStyle = '#fff6fb'; g.fillRect(0, 0, 120, 180); g.fillStyle = '#54768E'; g.fillRect(0, 0, 120, 14); g.fillStyle = '#141E2D'; g.font = `800 22px ${FONT}`; g.fillText('P1', 12, 44); g.fillStyle = '#99A8B3'; [62, 82, 102, 122].forEach((y, i) => g.fillRect(12, y, 96 - i * 12, 7)); g.fillStyle = '#dc2626'; g.fillRect(12, 142, 70, 10); });
  const ticketFly = new THREE.Group(); scene.add(ticketFly);
  mesh(new THREE.PlaneGeometry(0.5, 0.75), keep(new THREE.MeshBasicMaterial({ map: chitTex.t, side: THREE.DoubleSide, toneMapped: false, color: C(0xffffff).multiplyScalar(1.25) })), ticketFly, false);
  const tGlow = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: softDot, color: C(P.plum2).multiplyScalar(1.6), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); tGlow.scale.setScalar(2.2); ticketFly.add(tGlow);
  ticketFly.visible = false;
  const flyCurve = new THREE.QuadraticBezierCurve3(V(P1.x + 0.6, 1.9, P1.z), V(8.4, 6.6, -1.2), V(KDS.x - 1.4, KDS.y + 0.3, KDS.z + 0.2));
  // sparkles when the bill is paid
  const SPK = 26; const spkPos = new Float32Array(SPK * 3), spkSeed = new Float32Array(SPK * 3);
  for (let i = 0; i < SPK; i++) { const a = Math.random() * 6.28; spkSeed.set([Math.cos(a), 0.5 + Math.random(), Math.sin(a)], i * 3); }
  const spkGeo = keep(new THREE.BufferGeometry()); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const spkMat = keep(new THREE.PointsMaterial({ map: softDot, color: C(0xffffff).multiplyScalar(2.4), size: 0.3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const sparks = new THREE.Points(spkGeo, spkMat); sparks.frustumCulled = false; scene.add(sparks);

  // ---- glass cards: the booking, the order, the bill, the cleaning task ---------------------
  const hudScene = new THREE.Scene();
  const holo = (w, h, k = 190) => {
    const t = canvasTex(Math.round(w * k), Math.round(h * k));
    const m = mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: t.t, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide })), hudScene, false);
    m.userData.t = t; m.userData.state = -1; m.renderOrder = 5; m.visible = false; return m;
  };
  const redraw = (m, state, draw) => { if (m.userData.state === state) { return; } m.userData.state = state; const { g, c, t } = m.userData.t; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, state); t.needsUpdate = true; };
  const glass = (g, w, h, r = 34) => { rr(g, 5, 5, w - 10, h - 10, r); g.fillStyle = 'rgba(20, 30, 45,.93)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(201, 213, 222,.9)'; g.stroke(); };
  const tick = (g, x, y, on) => { g.lineWidth = 4; g.strokeStyle = on ? '#8fd8a6' : 'rgba(201, 213, 222,.4)'; rr(g, x, y - 24, 30, 30, 8); g.stroke(); if (on) { g.beginPath(); g.moveTo(x + 7, y - 9); g.lineTo(x + 13, y - 3); g.lineTo(x + 24, y - 17); g.stroke(); } };
  const bookHolo = holo(2.6, 4.1);
  const drawBook = (g, w, h, st) => {
    glass(g, w, h, 48); g.fillStyle = 'rgba(201, 213, 222,.35)'; rr(g, w / 2 - 54, 20, 108, 12, 6); g.fill();
    txt(g, 'Reserve a table', 38, 96, G(700, 40), '#ffffff'); txt(g, 'Tonight · website booking', 38, 132, F(600, 22), '#C9D5DE');
    [['Name', 'Morgan Blake'], ['Party size', '4 guests'], ['Floor', 'Patio'], ['Time', '19:30 · 1.5 h']].forEach(([a, b], i) => { const y = 164 + i * 62; rr(g, 38, y, w - 76, 52, 14); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill(); txt(g, a, 56, y + 34, F(500, 20), 'rgba(201, 213, 222,.85)'); txt(g, b, w - 56, y + 35, G(700, 23), '#ffffff', 'right'); });
    tick(g, 40, 446, true); txt(g, 'PDPA consent recorded', 84, 441, F(600, 20), 'rgba(255,255,255,.8)');
    if (st === 0) { txt(g, 'Checking tables that fit 4 ...', 38, 524, F(600, 22), 'rgba(201, 213, 222,.9)'); }
    if (st >= 1) {
      rr(g, 38, 474, w - 76, 118, 16); g.fillStyle = 'rgba(127, 154, 174,.4)'; g.fill();
      txt(g, 'Suggested for 4 guest(s):', 56, 508, F(600, 20), '#C9D5DE'); txt(g, 'P1 (4 seats) · Patio', 56, 546, G(700, 30), '#ffffff'); txt(g, 'Smallest free table that fits', 56, 576, F(500, 18), 'rgba(255,255,255,.7)');
    }
    rr(g, 38, 612, w - 76, 60, 30); g.fillStyle = st >= 2 ? '#15803d' : '#54768E'; g.fill(); txt(g, st >= 2 ? '✓ Confirmed · P1' : 'Confirm', w / 2, 652, G(800, 27), '#ffffff', 'center');
    if (st >= 2) { txt(g, 'Deposit RM 20.00, as a sales order', 38, 708, F(600, 19), 'rgba(255,255,255,.85)'); txt(g, 'P1 held as Reserved from 19:00', 38, 738, F(600, 19), '#8fd8a6'); }
  };
  const orderHolo = holo(2.7, 3.5);
  const ORDER = [['2× Margherita Pizza', '36.00'], ['1× Grilled Chicken', '22.00'], ['1× Veggie Burger', '18.00'], ['2× Iced Tea', '13.00']];
  const drawOrder = (g, w, h, st) => {
    const n = Math.min(4, st), fired = st >= 5;
    glass(g, w, h); txt(g, 'ORDER · TABLE P1', 34, 62, F(800, 25), '#C9D5DE'); txt(g, 'Served by Sam Rivera · Waiter', 34, 94, F(500, 19), 'rgba(255,255,255,.7)');
    let y = 124;
    ORDER.forEach(([a], i) => {
      if (i >= n) { return; }
      const hh = i === 1 ? 92 : 58; rr(g, 34, y, w - 68, hh, 14); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
      txt(g, a, 52, y + 37, G(600, 23), '#ffffff'); txt(g, fired ? 'fired' : 'not fired', w - 52, y + 36, F(600, 17), fired ? '#8fd8a6' : 'rgba(201, 213, 222,.7)', 'right');
      if (i === 1) { rr(g, 52, y + 50, 250, 30, 8); g.fillStyle = '#dc2626'; g.fill(); txt(g, '⚠ Nut allergy · critical', 64, y + 71, F(700, 17), '#ffffff'); }
      y += hh + 10;
    });
    rr(g, 34, h - 150, w - 68, 60, 30); g.fillStyle = fired ? '#15803d' : n >= 4 ? '#54768E' : 'rgba(84, 118, 142,.45)'; g.fill();
    txt(g, fired ? '✓ Fired · 6 items, one ticket' : 'Fire to kitchen', w / 2, h - 110, G(800, 24), '#ffffff', 'center');
    txt(g, 'Only unfired quantity is sent', w / 2, h - 52, F(500, 18), 'rgba(201, 213, 222,.8)', 'center');
  };
  const billHolo = holo(2.5, 4.0);
  const BILLST = ['Bill requested · P1 awaiting payment', 'Cash RM 89.00 · order Paid', 'Invoice for Morgan Blake', '+8.9 points · Regulars Rewards', 'Kitchen stock drawn by the recipes'];
  const drawBill = (g, w, h, st) => {
    g.fillStyle = 'rgba(255,255,255,.97)'; rr(g, 5, 5, w - 10, h - 10, 18); g.fill();
    txt(g, 'BILL · TABLE P1', w / 2, 62, G(800, 27), '#3E5A6E', 'center'); txt(g, 'Morgan Blake · 4 guests', w / 2, 92, F(500, 19), '#99A8B3', 'center');
    g.strokeStyle = '#B5C3CE'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(30, 112); g.lineTo(w - 30, 112); g.stroke();
    ORDER.forEach(([a, b], i) => { txt(g, a, 32, 152 + i * 38, F(600, 21), '#575757'); txt(g, b, w - 32, 152 + i * 38, G(700, 22), '#575757', 'right'); });
    txt(g, 'Taxes as set on each dish', 32, 306, F(500, 17), '#99A8B3');
    g.beginPath(); g.moveTo(30, 324); g.lineTo(w - 30, 324); g.stroke(); g.setLineDash([]);
    txt(g, 'Total', 32, 368, G(700, 26), '#141E2D'); txt(g, 'RM 89.00', w - 32, 370, G(800, 32), '#141E2D', 'right');
    BILLST.forEach((s, i) => { const on = st > i, yy = 396 + i * 44; g.lineWidth = 3; g.strokeStyle = on ? '#15803d' : '#B5C3CE'; rr(g, 32, yy, 26, 26, 7); g.stroke(); if (on) { g.beginPath(); g.moveTo(38, yy + 13); g.lineTo(43, yy + 19); g.lineTo(53, yy + 6); g.stroke(); } txt(g, s, 70, yy + 20, F(600, 18), on ? '#575757' : 'rgba(153, 168, 179,.6)'); });
    if (st >= 2) { g.save(); g.translate(w - 122, 232); g.rotate(-0.22); g.strokeStyle = '#15803d'; g.lineWidth = 5; rr(g, -78, -32, 156, 64, 10); g.stroke(); txt(g, 'PAID', 0, 14, G(800, 40), '#15803d', 'center'); g.restore(); }
    if (st >= 5) { txt(g, 'Dough -2.15 · Mozzarella -0.45 · Tomato Sauce -0.30', 32, h - 112, F(600, 15), '#54768E'); }
  };
  const cleanHolo = holo(2.8, 2.7);
  const CLEAN = ['Clear dishes and glassware', 'Wipe table surface and chairs', 'Reset place settings', 'Check floor around table'];
  const drawClean = (g, w, h, n) => {
    glass(g, w, h); txt(g, 'TASK · CLEAN TABLE P1', 34, 62, F(800, 25), '#C9D5DE'); txt(g, 'Table Cleaning · 8 min · Taylor Brooks', 34, 94, F(500, 19), 'rgba(255,255,255,.7)');
    CLEAN.forEach((s, i) => { tick(g, 36, 152 + i * 52, n > i); txt(g, s, 82, 147 + i * 52, F(600, 23), n > i ? '#ffffff' : 'rgba(255,255,255,.55)'); });
    if (n >= 4) { rr(g, 34, h - 150, w - 68, 58, 29); g.fillStyle = '#15803d'; g.fill(); txt(g, '✓ Done · Table P1 is Free', w / 2, h - 112, G(800, 24), '#ffffff', 'center'); }
    else { txt(g, 'P1 cannot be reseated yet', 34, h - 118, G(700, 23), '#C9D5DE'); }
    txt(g, 'Only a manager can override, and it is logged', 34, h - 52, F(500, 17), 'rgba(201, 213, 222,.8)');
  };

  // ---- post: bloom, then a miniature focus band (both NaN-safe) ----------------------------
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))); const quadScene = new THREE.Scene(); quadScene.add(quad);
  const rtType = isGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
  let rtMain, rtA, rtB, rtC, rtD, rtE, rtF;
  const sizeRTs = () => {
    const w = Math.max(2, Math.floor(W * PR)), h = Math.max(2, Math.floor(H * PR));
    [rtMain, rtA, rtB, rtC, rtD, rtE, rtF].forEach((r) => r && r.dispose());
    rtMain = new THREE.WebGLRenderTarget(w, h, { type: rtType, samples: isGL2 && !soft ? 4 : 0 });
    const small = (d) => new THREE.WebGLRenderTarget(Math.max(1, w >> d), Math.max(1, h >> d), { type: rtType, depthBuffer: false });
    rtA = small(1); rtB = small(1); rtC = small(2); rtD = small(2); rtE = small(1); rtF = small(1);
  };
  sizeRTs();
  const SAN = 'vec3 safe(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 24.); }';
  const vsQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mkQ = (uniforms, frag) => keep(new THREE.ShaderMaterial({ uniforms, vertexShader: vsQ, depthTest: false, depthWrite: false, fragmentShader: frag }));
  const brightM = mkQ({ tSrc: { value: null } }, `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.3, 2.8, l), 1.); }`);
  const copyM = mkQ({ tSrc: { value: null } }, `uniform sampler2D tSrc; varying vec2 vUv; ${SAN} void main(){ gl_FragColor = vec4(safe(texture2D(tSrc, vUv).rgb), 1.); }`);
  const blurM = mkQ({ tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; ${SAN}
      void main(){ vec3 c = safe(texture2D(tSrc, vUv).rgb) * .227; c += safe(texture2D(tSrc, vUv + uDir * 1.385).rgb) * .316; c += safe(texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
        c += safe(texture2D(tSrc, vUv + uDir * 3.231).rgb) * .070; c += safe(texture2D(tSrc, vUv - uDir * 3.231).rgb) * .070; gl_FragColor = vec4(c, 1.); }`);
  const compM = mkQ({ tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, tSoft: { value: null }, uFocus: { value: 0.5 }, uTilt: { value: 0 } }, `uniform sampler2D tScene, tB1, tB2, tSoft; uniform float uFocus, uTilt; varying vec2 vUv; ${SAN}
      void main(){ vec3 s = safe(texture2D(tScene, vUv).rgb);
        float f = smoothstep(.16, .5, abs(vUv.y - uFocus)) * uTilt;
        if (uTilt > .001) { s = mix(s, safe(texture2D(tSoft, vUv).rgb), f); }
        vec3 c = s + safe(texture2D(tB1, vUv).rgb) * .55 + safe(texture2D(tB2, vUv).rgb) * .8;
        float v = smoothstep(1.3, .35, length(vUv - .5) * 1.55); c *= mix(.78, 1., v); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`);
  compM.toneMapped = true;
  const pass2 = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const blur = (src, tmpRT, dst, spread = 1) => { blurM.uniforms.tSrc.value = src.texture; blurM.uniforms.uDir.value.set(spread / tmpRT.width, 0); pass2(blurM, tmpRT); blurM.uniforms.tSrc.value = tmpRT.texture; blurM.uniforms.uDir.value.set(0, spread / tmpRT.height); pass2(blurM, dst); };
  let bloomOK = true;
  const renderFrame = (tilt) => {
    const hud = () => { renderer.setRenderTarget(null); renderer.autoClear = false; renderer.clearDepth(); renderer.render(hudScene, camera); renderer.autoClear = true; };
    if (!bloomOK) { renderer.setRenderTarget(null); renderer.render(scene, camera); hud(); return; }
    try {
      renderer.setRenderTarget(rtMain); renderer.render(scene, camera);
      brightM.uniforms.tSrc.value = rtMain.texture; pass2(brightM, rtA);
      blur(rtA, rtB, rtA); blur(rtA, rtC, rtD);
      if (tilt > 0.01) { copyM.uniforms.tSrc.value = rtMain.texture; pass2(copyM, rtE); blur(rtE, rtF, rtE, 1.6); blur(rtE, rtF, rtE, 2.6); }
      compM.uniforms.tScene.value = rtMain.texture; compM.uniforms.tB1.value = rtA.texture; compM.uniforms.tB2.value = rtD.texture; compM.uniforms.tSoft.value = rtE.texture; compM.uniforms.uTilt.value = tilt;
      pass2(compM, null); hud();
    } catch (e) { bloomOK = false; console.warn('[restaurant3d] post effects disabled', e); }
  };

  // ---- routes ---------------------------------------------------------------------------
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)));
  const inPath = curve([[-7.5, 12.4], [-4.6, 10.2], [-1.2, 8.9], [1.6, 6.6], [HALL_X + 0.2, 3.9], [6.4, 3.9], [7.8, 3.6]]);
  const hostPath = curve([[STAND.x, STAND.z - 0.75], [1.2, 6.0], [HALL_X + 0.2, 4.4], [6.6, 5.2], [9.3, 5.25]]);
  const samPath = curve([[12.8, PASS.z + 1.0], [10.6, -3.2], [8.6, -0.6], [9.0, 1.1], [9.5, 1.55]]);
  const runPath = new THREE.CatmullRomCurve3([[-2.0, -6.6], [-11, -6.6], [-15.6, -2], [-11, 3.2], [-1.2, 3.4], [2.2, -1.6]].map(([x, z]) => V(x, 0, z)), true);
  const heading = (tg) => Math.atan2(tg.x, tg.z);
  const along = (who, path, u, back) => { const uu = clamp(u, 0, 0.999); const pt = path.getPointAt(uu), tg = path.getTangentAt(uu); who.at(pt.x, pt.z, heading(tg) + (back ? Math.PI : 0)); return pt; };

  // ---- camera: keyed to the story, eased between keys ----------------------------------
  const SHOT = {
    wide: { t: V(1.5, 0.4, -0.6), d: 46, az: 16, el: 31, sh: 0.15 },
    patio: { t: V(9.0, 1.2, 2.6), d: 23, az: 22, el: 30, sh: -0.04 },
    seat: { t: V(P1.x + 0.5, 1.2, P1.z - 0.1), d: 13.5, az: 24, el: 27, sh: 0.02 },
    kitchen: { t: V(9.0, 2.35, PASS.z - 0.3), d: 10.5, az: 9, el: 8, sh: 0.1, tt: V(KDS.x, 2.7, PASS.z), tk: 1.16 },
    bill: { t: V(P1.x + 0.6, 1.2, P1.z), d: 12.5, az: -14, el: 30, sh: 0.02 },
    clean: { t: V(P1.x + 0.4, 1.1, P1.z + 0.2), d: 15, az: 30, el: 29, sh: 0.02 },
    night: { t: V(2.4, 0.9, 0.2), d: 40, az: 22, el: 25, sh: 0.12 },
  };
  const KEYS = [[0, 'wide'], [0.035, 'wide'], [0.085, 'patio'], [0.125, 'patio'], [0.2, 'seat'], [0.335, 'seat'], [0.405, 'kitchen'], [0.61, 'kitchen'], [0.67, 'bill'], [0.86, 'bill'], [0.895, 'clean'], [0.958, 'clean'], [0.99, 'night'], [1.0, 'night']];
  const shotAt = (p, tall) => {
    let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) { i++; }
    const [pa, a] = KEYS[i], [pb, b] = KEYS[i + 1]; const k = ss(pa, pb, p); const A = SHOT[a], B = SHOT[b];
    const ta = tall && A.tt ? A.tt : A.t, tb = tall && B.tt ? B.tt : B.t;
    return { t: ta.clone().lerp(tb, k), d: lerp(A.d * (tall && A.tk ? A.tk : 1), B.d * (tall && B.tk ? B.tk : 1), k), az: lerp(A.az, B.az, k), el: lerp(A.el, B.el, k), sh: lerp(A.sh, B.sh, k), close: lerp(A.d < 20 ? 1 : 0, B.d < 20 ? 1 : 0, k) };
  };
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0), up = V(0, 1, 0), right = V(0, 0, 0), upv = V(0, 1, 0), fwd = V(0, 0, -1);
  let mouseX = 0, mouseY = 0;
  const onMove = (e) => { mouseX = (e.clientX / window.innerWidth) * 2 - 1; mouseY = (e.clientY / window.innerHeight) * 2 - 1; };
  if (!opts.reduced) { window.addEventListener('pointermove', onMove, { passive: true }); }
  const proj = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, vis: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 }; };
  const resize = () => { W = el.clientWidth || W; H = el.clientHeight || H; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); sizeRTs(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  const STAGE = ['New', 'In Progress', 'In Progress', 'In Progress', 'Ready', 'Served'];
  let first = true, alive = true, active = true, lastP = -1, simT = 0, lastKst = -2, samPrev = 0, runU = 0;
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
    const still = opts.reduced ? 0 : 1;
    const aspect = W / H, tall = aspect < 0.9;

    // golden hour to night: the sun goes, the lamps take over
    const dusk = ss(0.08, 0.6, p), night = ss(0.5, 0.95, p);
    skyMat.uniforms.uT.value = ss(0.02, 0.92, p);
    starMat.opacity = night * 0.9;
    sun.position.set(lerp(-12, -26, dusk), lerp(22, 7, dusk), lerp(12, 6, dusk));
    sun.intensity = lerp(3.3, 0.08, ss(0.04, 0.6, p)); sun.color.set(dusk > 0.35 ? 0xe6edf2 : 0xf4f7f9);
    hemi.intensity = lerp(0.85, 0.2, dusk);
    rim.intensity = lerp(0.35, 0.55, night);
    scene.fog.color.setRGB(lerp(0.89, 0.80, dusk), lerp(0.93, 0.85, dusk), lerp(0.96, 0.90, dusk)); // #e4edf5 to #cdd8e6
    const lampK = lerp(0.35, 1, ss(0.04, 0.5, p));
    roomLights.forEach((l) => { l.intensity = lerp(6, 48, ss(0.03, 0.5, p)) * l.userData.k; });
    lampGlow.color.set(0xf6f8fa).multiplyScalar(lerp(1.0, 3.2, lampK)); heatMat.color.set(0xf6f8fa).multiplyScalar(lerp(1.2, 2.4, lampK));
    bulbMat.color.set(0xf6f8fa).multiplyScalar(lerp(0.9, 2.6, lampK) * (1 + Math.sin(t * 1.3) * 0.04 * still));
    poolMat.opacity = lampK * 0.4; backlit.color.set(P.plum2).multiplyScalar(lerp(0.7, 1.7, lampK)); barLed.color.set(P.plum2).multiplyScalar(lerp(0.9, 2.2, lampK));
    winMat.color.set(0xedf2f5).multiplyScalar(lerp(1.5, 0.22, dusk)); shaftMat.uniforms.uOn.value = 1 - ss(0.05, 0.4, p);
    rimMat.color.set(P.plum2).multiplyScalar(lerp(1.3, 2.4, night)); capM.emissiveIntensity = lerp(0.15, 0.55, night);
    flameMat.color.set(0xf6f8fa).multiplyScalar(2.2 + Math.sin(t * 9) * 0.5 * still);
    scene.environmentIntensity = lerp(0.5, 0.2, dusk);

    // the kitchen is always cooking, the room is always busy
    flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 11 + i) * 0.15 * still, 1 + Math.sin(t * 13 + i * 2) * 0.28 * still, 1); });
    mouthMat.color.set(0xedf2f5).multiplyScalar(2.0 + Math.sin(t * 6) * 0.35 * still); ovenLight.intensity = 9 + Math.sin(t * 6) * 2 * still;
    cook.armR.rotation.x = -1.0 + Math.sin(t * 5) * 0.3 * still; cook.armL.rotation.x = -0.7;
    pizzaiolo.armR.rotation.x = -1.2 + Math.sin(t * 1.6) * 0.3 * still; pizzaiolo.armL.rotation.x = -1.2 + Math.sin(t * 1.6) * 0.3 * still;
    bartender.armR.rotation.x = -1.3 + Math.sin(t * 7) * 0.2 * still; bartender.g.position.x = -12.6 + Math.sin(t * 0.3) * 1.6 * still;
    ambient.forEach((a, i) => { a.up.rotation.x = 0.06 + Math.sin(t * 0.7 + i * 1.7) * 0.035 * still; a.head.rotation.y = Math.sin(t * 0.45 + i * 2.3) * 0.4 * still; });
    runU = (runU + dt * 0.035 * still) % 1; along(runner, runPath, runU); runner.pose(0, runU * 150, 1); runner.armR.rotation.x = -1.3;

    // 1. the booking, then the table is held
    const P1S = p < 0.09 ? 'free' : p < 0.215 ? 'reserved' : p < 0.7 ? 'occupied' : p < 0.8 ? 'awaiting_payment' : p < 0.96 ? 'cleaning' : 'free';
    setRing(P1, P1S);
    P1.ringMat.opacity = 0.78 + 0.22 * Math.sin(t * 3.2) * still;
    redraw(bookHolo, p < 0.06 ? 0 : p < 0.09 ? 1 : 2, drawBook);
    const bookK = ss(0.02, 0.045, p) * (1 - ss(0.13, 0.16, p));
    tent.visible = P1S === 'reserved';

    // 2. the host seats the party; Sam takes the order and fires it
    const hostLead = ss(0.125, 0.205, p) - ss(0.215, 0.27, p), hostClean = ss(0.875, 0.9, p) * (1 - ss(0.965, 0.99, p));
    const hu = Math.max(hostLead * 0.8, hostClean);
    along(host, hostPath, hu, (hostLead > 0.01 && p > 0.21 && p < 0.28) || p > 0.965);
    const wipe = ss(0.9, 0.906, p) * (1 - ss(0.955, 0.962, p));
    if (hu < 0.01) { host.at(STAND.x, STAND.z - 0.75, 0); }
    if (hostClean > 0.99) { host.at(P1.x - 0.1, P1.z + 1.85, Math.PI); }
    host.pose(0, hu * 60, hu > 0.01 && hu < 0.99 ? 1 : 0);
    host.up.rotation.x = wipe > 0.01 ? 0.3 : 0; if (wipe > 0.01) { host.armR.rotation.x = -1.25; }
    cloth.visible = wipe > 0.01; cloth.position.set(P1.x - 0.1 + Math.sin(t * 5) * 0.34 * still, 0.83, P1.z + 0.5 + Math.cos(t * 3.5) * 0.18 * still);
    party.forEach((g, i) => {
      const d = i * 0.011;
      const inK = ss(0.13 + d, 0.2 + d, p), sit = ss(0.2 + d, 0.222 + d, p) * (1 - ss(0.86, 0.875, p)), outK = ss(0.862 + d, 0.915 + d, p);
      const u = clamp(inK * (1 - outK), 0, 0.999);
      const pt = inPath.getPointAt(u), tg = inPath.getTangentAt(u);
      const s = P1.seats[i];
      g.at(lerp(pt.x, s.x, sit), lerp(pt.z, s.z, sit), sit > 0.5 ? s.ry : heading(tg) + (outK > 0.001 ? Math.PI : 0));
      g.pose(sit, u * 70 + i, u > 0.004 && u < 0.996 && sit < 0.5 ? 1 : 0);
      const vis = ss(0.13 + d, 0.14 + d, p) * (1 - ss(0.905 + d, 0.915 + d, p));
      g.g.visible = vis > 0.01; g.g.scale.setScalar(Math.max(0.001, vis));
      g.head.rotation.y = sit > 0.9 ? Math.sin(t * 0.6 + i * 2) * 0.35 * still : 0; g.up.rotation.x = sit > 0.9 ? 0.05 + Math.sin(t * 0.8 + i) * 0.03 * still : 0;
    });
    const samK = (ss(0.215, 0.245, p) - ss(0.345, 0.385, p)) + (ss(0.6, 0.652, p) - ss(0.66, 0.672, p)) + (ss(0.676, 0.7, p) - ss(0.85, 0.878, p));
    along(sam, samPath, samK, samK < samPrev - 1e-5);
    if (samK > 0.995) { sam.at(9.5, 1.55, Math.atan2(P1.x - 9.5, P1.z - 1.55)); } else if (samK < 0.005) { sam.at(12.8, PASS.z + 1.0, Math.PI); }
    sam.pose(0, samK * 46, samK > 0.005 && samK < 0.995 ? 1 : 0);
    samPrev = samK;
    const carrying = p > 0.6 && p < 0.655;
    tray.visible = carrying;
    if (carrying) { sam.armR.rotation.x = -1.35; sam.armL.rotation.x = -1.35; } else if (samK > 0.995 && p < 0.34) { sam.armR.rotation.x = -1.35; sam.armL.rotation.x = -0.9; }
    const ordN = p < 0.255 ? 0 : p < 0.275 ? 1 : p < 0.295 ? 2 : p < 0.315 ? 3 : p < 0.335 ? 4 : 5;
    redraw(orderHolo, ordN, drawOrder);
    const orderK = ss(0.235, 0.255, p) * (1 - ss(0.375, 0.4, p));
    const fly = ss(0.335, 0.385, p);
    ticketFly.visible = fly > 0.001 && fly < 0.999;
    if (ticketFly.visible) { ticketFly.position.copy(flyCurve.getPoint(fly)); ticketFly.quaternion.copy(camera.quaternion); ticketFly.scale.setScalar(lerp(1.1, 0.7, fly)); }

    // 3. the kitchen display: New, In Progress, blocked on the allergen, acknowledged, Ready, Served
    const kst = p < 0.385 ? -1 : p < 0.425 ? 0 : p < 0.455 ? 1 : p < 0.495 ? 2 : p < 0.565 ? 3 : p < 0.6 ? 4 : 5;
    if (kst !== lastKst) { lastKst = kst; drawKds(kst); }
    const reach = ss(0.492, 0.5, p) * (1 - ss(0.52, 0.535, p));
    chef.at(lerp(11.6, 10.5, ss(0.47, 0.495, p) * (1 - ss(0.535, 0.56, p))), PASS.z - 1.15, 0);
    chef.armR.rotation.x = lerp(-1.0 + Math.sin(t * 6) * 0.25 * still, -2.6, reach); chef.armL.rotation.x = -0.9 + Math.cos(t * 6) * 0.2 * still;
    passPlates.visible = kst === 4;
    p1Plates.visible = p >= 0.652 && p < 0.915;
    const steamOn = passPlates.visible ? 1 : p1Plates.visible && p < 0.8 ? 0.7 : 0;
    steamMat.opacity += ((steamOn * 0.22) - steamMat.opacity) * (opts.reduced ? 1 : Math.min(1, dt * 4));
    if (steamMat.opacity > 0.005) {
      const sx = passPlates.visible ? passPlates.position.x : P1.x, sy = passPlates.visible ? 1.2 : 0.95, sz = passPlates.visible ? PASS.z : P1.z;
      for (let i = 0; i < STEAM; i++) { const ph = (steamSeed[i * 3 + 1] + t * 0.22) % 1; steamPos[i * 3] = sx + steamSeed[i * 3] * (0.9 + ph * 0.6) + Math.sin(t + i) * 0.05; steamPos[i * 3 + 1] = sy + ph * 1.3; steamPos[i * 3 + 2] = sz + steamSeed[i * 3 + 2] * (0.9 + ph * 0.6); }
      steamGeo.attributes.position.needsUpdate = true;
    }

    // 4. the bill: requested, paid, invoiced, points, stock
    const billSt = p < 0.7 ? 0 : p < 0.8 ? 1 : p < 0.82 ? 2 : p < 0.835 ? 3 : p < 0.85 ? 4 : 5;
    redraw(billHolo, billSt, drawBill);
    const billK = ss(0.672, 0.69, p) * (1 - ss(0.868, 0.885, p));
    const pop = ss(0.8, 0.83, p) * (1 - ss(0.84, 0.87, p));
    spkMat.opacity = pop;
    if (pop > 0.01) { const k = ss(0.8, 0.87, p); for (let i = 0; i < SPK; i++) { spkPos[i * 3] = P1.x + spkSeed[i * 3] * (0.4 + k * 1.5); spkPos[i * 3 + 1] = 1.0 + spkSeed[i * 3 + 1] * k * 1.6; spkPos[i * 3 + 2] = P1.z + spkSeed[i * 3 + 2] * (0.4 + k * 1.5); } spkGeo.attributes.position.needsUpdate = true; }

    // 5. the cleaning task, then the table is free again
    const cn = p < 0.915 ? 0 : p < 0.928 ? 1 : p < 0.94 ? 2 : p < 0.952 ? 3 : 4;
    redraw(cleanHolo, cn, drawClean);
    const cleanK = ss(0.885, 0.905, p) * (1 - ss(0.972, 0.985, p));

    // camera
    const k = shotAt(p, tall);
    const dk = Math.min(1.9, Math.max(1, Math.pow(1.35 / aspect, 0.78)));
    const d = k.d * lerp(dk, Math.min(dk, tall ? 1.75 : 1.3), k.close);
    const az = (k.az + mouseX * 2.5 + (opts.reduced ? 0 : Math.sin(t * 0.08) * 1.6)) * Math.PI / 180;
    const elv = (k.el - mouseY * 1.2) * Math.PI / 180;
    const look = k.t.clone();
    const want = look.clone().add(V(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d));
    if (aspect > 1.15) { right.subVectors(want, look).cross(up).normalize(); const sh = d * k.sh * Math.min(1, (aspect - 1.15) * 2); want.addScaledVector(right, sh); look.addScaledVector(right, sh); }
    if (tall) { const lift = d * 0.085; want.y -= lift; look.y -= lift; }
    const snap = first; if (first) { camPos.copy(want); camLook.copy(look); first = false; }
    const ease = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    camPos.lerp(want, ease); camLook.lerp(look, ease);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();
    sun.target.position.set(0, 0, 0);

    // the glass cards are pinned to the screen: right of the table on wide screens, above it on a tall phone
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); upv.set(0, 1, 0).applyQuaternion(camera.quaternion); camera.getWorldDirection(fwd);
    const HD = 9, halfH = Math.tan(camera.fov * Math.PI / 360) * HD, halfW = halfH * aspect;
    const cardAt = (m, frac, o, rise = 1) => {
      m.material.opacity = o; m.visible = o > 0.005; if (!m.visible) { return; }
      const gw = m.geometry.parameters.width, gh = m.geometry.parameters.height;
      const s = Math.min((tall ? frac * 0.5 : frac) * 2 * halfH / gh, 0.84 * 2 * halfW / gw);
      const nx = tall ? 0 : 1 - (gw * s / 2) / halfW - 0.045, ny = tall ? 0.78 - (gh * s / 2) / halfH : 0.1;
      m.scale.setScalar(s); m.quaternion.copy(camera.quaternion);
      m.position.copy(camera.position).addScaledVector(fwd, HD).addScaledVector(right, nx * halfW).addScaledVector(upv, ny * halfH - (1 - rise) * 0.5 + Math.sin(t * 1.1 + frac * 9) * 0.025 * still);
    };
    cardAt(bookHolo, 0.6, bookK, ss(0.02, 0.05, p));
    cardAt(orderHolo, 0.52, orderK, ss(0.235, 0.26, p));
    cardAt(billHolo, 0.6, billK, ss(0.672, 0.695, p));
    cardAt(cleanHolo, 0.42, cleanK, ss(0.885, 0.91, p));

    // miniature focus: sharp around what the camera is looking at
    const fy = clamp(1 - proj(camLook).y / H, 0.3, 0.7);
    compM.uniforms.uFocus.value += (fy - compM.uniforms.uFocus.value) * (snap || opts.reduced ? 1 : 0.2);
    renderFrame(soft || opts.reduced ? 0 : lerp(0.7, 0.35, k.close));

    if (opts.onFrame) {
      opts.onFrame({
        booking: proj(tall ? V(P1.x, 0.1, P1.z + 1.6) : V(P1.x, 1.25, P1.z)),
        fire: proj(ticketFly.visible ? ticketFly.position : flyCurve.getPoint(1)),
        kds: proj(V(KDS.x + KDS.w / 2 + 0.5, KDS.y - 0.5, KDS.z)),
        bill: proj(tall ? V(P1.x, 0.1, P1.z + 1.6) : V(P1.x - 0.4, 1.2, P1.z + 0.5)),
        clean: proj(tall ? V(P1.x, 0.1, P1.z + 1.6) : V(P1.x, 1.2, P1.z)),
        p1: P1S, stage: STAGE[Math.max(0, kst)], ack: kst >= 3, blocked: kst === 2, steps: cn, kst,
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
      [rtMain, rtA, rtB, rtC, rtD, rtE, rtF].forEach((r) => r && r.dispose());
      renderer.dispose(); el.innerHTML = '';
    },
  };
}
