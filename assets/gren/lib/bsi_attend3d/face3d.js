// BizNav Smart Attendance: "a face becomes numbers" scene.
//
// mountFace(el, opts) -> { setProgress(p), setActive(b), dispose() }
//
// A point-cloud face forms out of drifting dots, blinks once (liveness),
// streams into a 32 x 16 grid of 512 values (the FaceNet-512 template), is
// compared with the stored template, and the face itself then dissolves:
// only the numbers are kept. Progress 0..1 is driven by the page's scroll.
//
// Stages (p):  .00-.20 form   .20-.38 landmarks + blink   .38-.62 stream
//              .62-.82 compare   .82-1 photo dissolves
export async function mountFace(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);

  const C = { ink: 0x0f1115, plum6: 0x3e5a6e, plum: 0x54768e, plum4: 0x7f9aae, plum2: 0xc9d5de, soft: 0xe9eef2, ok: 0x15803d };

  let W = el.clientWidth || 800, H = el.clientHeight || 600;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const PR = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(PR);
  renderer.setSize(W, H);
  renderer.setClearColor(0x000000, 0);
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };

  // deterministic noise so every visitor sees the same face and template
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gauss = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) ** 2) / (2 * sx * sx) + ((y - cy) ** 2) / (2 * sy * sy)));
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- the face surface: a frontal relief, like a pin-art mask ----------
  const halfW = (y) => {
    const k = 1 - ((y - 0.1) / 1.25) ** 2;
    if (k <= 0) { return 0; }
    let w = 0.8 * Math.sqrt(k);
    if (y < -0.35) { w *= 1 - 0.4 * Math.pow((-0.35 - y) / 0.95, 1.25); }
    return w;
  };
  const depth = (x, y) => {
    const w = halfW(y);
    if (w <= 0) { return 0; }
    let z = 0.62 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
    z += 0.3 * Math.exp(-(x * x) / (2 * 0.075 * 0.075)) * sstep(0.32, -0.05, y) * sstep(-0.42, -0.16, y);
    z += 0.08 * gauss(x, y, 0, -0.22, 0.09, 0.07);
    z -= 0.1 * (gauss(x, y, 0.32, 0.12, 0.13, 0.08) + gauss(x, y, -0.32, 0.12, 0.13, 0.08));
    z += 0.05 * (gauss(x, y, 0.3, 0.3, 0.2, 0.05) + gauss(x, y, -0.3, 0.3, 0.2, 0.05));
    z += 0.05 * (gauss(x, y, 0.46, -0.12, 0.15, 0.12) + gauss(x, y, -0.46, -0.12, 0.15, 0.12));
    z += 0.06 * gauss(x, y, 0, -0.55, 0.2, 0.05) - 0.03 * gauss(x, y, 0, -0.58, 0.18, 0.012);
    z += 0.05 * gauss(x, y, 0, -0.95, 0.18, 0.12);
    return z;
  };
  const EYES = [[0.32, 0.12], [-0.32, 0.12]];

  const N = 3600;
  const head = new Float32Array(N * 3);
  const eye = new Float32Array(N);
  let n = 0;
  while (n < N) {
    // a fifth of the dots cluster on the features so they read clearly
    let x, y;
    if (rnd() < 0.2) {
      const f = [[0.32, 0.12], [-0.32, 0.12], [0, -0.2], [0, -0.56]][Math.floor(rnd() * 4)];
      x = f[0] + (rnd() - 0.5) * 0.36; y = f[1] + (rnd() - 0.5) * 0.22;
    } else {
      x = (rnd() * 2 - 1) * 0.82; y = -1.25 + rnd() * 2.6;
    }
    if (Math.abs(x) > halfW(y)) { continue; }
    head[n * 3] = x; head[n * 3 + 1] = y; head[n * 3 + 2] = depth(x, y);
    eye[n] = EYES.some(([ex, ey]) => ((x - ex) / 0.15) ** 2 + ((y - ey) / 0.07) ** 2 < 1) ? 1 : 0;
    n++;
  }

  // ---- the template grid: 32 x 16 = 512 values ---------------------------
  const COLS = 32, ROWS = 16, GAP = 0.085;
  const vals = new Float32Array(512);
  for (let i = 0; i < 512; i++) { vals[i] = Math.max(-1, Math.min(1, (rnd() + rnd() + rnd() - 1.5) * 1.3)); }
  const cellLocal = (i) => [((i % COLS) - (COLS - 1) / 2) * GAP, ((ROWS - 1) / 2 - Math.floor(i / COLS)) * GAP];

  // ---- one shader for every dot cloud ------------------------------------
  const vert = `
    attribute vec3 aHead; attribute vec3 aCloud; attribute vec3 aCell; attribute float aRnd;
    attribute float aEye; attribute float aVal;
    uniform float uForm, uBlink, uStream, uGhost, uDrift, uSpin, uScale, uSize, uPix, uTime, uScan, uMode;
    uniform vec3 uHeadPos, uStripPos;
    varying float vAlpha; varying vec3 vCol; varying float vLit;
    vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
    void main(){
      vec3 hp = aHead;
      hp.y = mix(hp.y, 0.12, uBlink * aEye * 0.85);
      vec3 headW = rotY(hp, uSpin) * uScale + uHeadPos;
      float f = smoothstep(aRnd * 0.45, aRnd * 0.45 + 0.55, uForm);
      vec3 p = mix(aCloud, headW, f);
      p.x += sin(uTime * 0.6 + aRnd * 30.0) * 0.02 * (1.0 - f);
      vec3 cell = vec3(aCell.xy, 0.0) + uStripPos;
      float t = 0.0;
      if (uMode > 0.5) {
        // the stream: columns leave the face left to right, each dot arcs into its cell
        t = smoothstep(0.0, 1.0, clamp(uStream * 1.7 - aRnd * 0.7, 0.0, 1.0));
        p = mix(p, cell, t);
        p.z += sin(t * 3.14159) * (0.9 + aRnd * 0.6);
        p.y += sin(t * 3.14159) * (aRnd - 0.5) * 0.8;
      }
      // the photo dissolving: dots lift and scatter
      p += vec3((aRnd - 0.5) * 2.4, 1.4 + aRnd * 1.2, (fract(aRnd * 7.3) - 0.5) * 2.0) * uDrift * (1.0 - step(0.5, uMode));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float size = mix(1.0, 2.6, t);
      gl_PointSize = uSize * size * uPix * (12.0 / -mv.z);
      vec3 headCol = mix(vec3(0.61, 0.42, 0.56), vec3(1.0, 0.95, 0.98), clamp(aHead.z * 1.25, 0.0, 1.0));
      vec3 lo = vec3(0.35, 0.23, 0.32), hi = vec3(0.9, 0.76, 0.86);
      vec3 cellCol = mix(lo, hi, aVal * 0.5 + 0.5);
      vCol = mix(headCol, cellCol, t);
      vLit = (uMode > 0.5) ? step(cell.x, uScan) * t : 0.0;
      // several dots land in each cell, so each one is dim and together they show the cell's value
      float a = (uMode > 0.5) ? mix(0.75, 0.26, t) * f : uGhost;
      a *= 1.0 - uDrift;
      vAlpha = a;
    }`;
  const frag = `
    varying float vAlpha; varying vec3 vCol; varying float vLit;
    void main(){
      vec2 d = gl_PointCoord - 0.5; float r = length(d);
      float m = smoothstep(0.5, 0.12, r);
      vec3 col = mix(vCol, vec3(1.0), vLit * 0.45);
      gl_FragColor = vec4(col, m * vAlpha);
    }`;

  const shared = {
    uForm: { value: 0 }, uBlink: { value: 0 }, uStream: { value: 0 }, uSpin: { value: 0 }, uScale: { value: 1.25 },
    uPix: { value: PR }, uTime: { value: 0 }, uScan: { value: -9 },
    uHeadPos: { value: new THREE.Vector3() }, uStripPos: { value: new THREE.Vector3() },
  };
  const makeCloud = (mode, size) => {
    const g = keep(new THREE.BufferGeometry());
    const cloud = new Float32Array(N * 3), cell = new Float32Array(N * 3), rr = new Float32Array(N), vv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      cloud[i * 3] = (rnd() - 0.5) * 9; cloud[i * 3 + 1] = (rnd() - 0.5) * 6; cloud[i * 3 + 2] = (rnd() - 0.5) * 4 - 1;
      const k = i % 512; const [cx, cy] = cellLocal(k);
      cell[i * 3] = cx + (rnd() - 0.5) * 0.012; cell[i * 3 + 1] = cy + (rnd() - 0.5) * 0.012; cell[i * 3 + 2] = 0;
      // stagger the stream by column so it reads as numbers being written left to right
      rr[i] = Math.min(0.999, (k % COLS) / COLS * 0.85 + rnd() * 0.15);
      vv[i] = vals[k];
    }
    g.setAttribute('position', new THREE.BufferAttribute(head, 3));
    g.setAttribute('aHead', new THREE.BufferAttribute(head, 3));
    g.setAttribute('aCloud', new THREE.BufferAttribute(cloud, 3));
    g.setAttribute('aCell', new THREE.BufferAttribute(cell, 3));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rr, 1));
    g.setAttribute('aEye', new THREE.BufferAttribute(eye, 1));
    g.setAttribute('aVal', new THREE.BufferAttribute(vv, 1));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { ...shared, uMode: { value: mode }, uGhost: { value: 0 }, uDrift: { value: 0 }, uSize: { value: size } },
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    return { pts, mat };
  };
  const flow = makeCloud(1, 2.3);     // the dots that form the face and then become the template
  const ghost = makeCloud(0, 2.0);    // the face left behind while the numbers stream out

  // ---- landmark mesh that locks on before the blink -----------------------
  const LM = {
    eRo: [0.47, 0.12], eRi: [0.18, 0.12], eLo: [-0.47, 0.12], eLi: [-0.18, 0.12], bR: [0.3, 0.32], bL: [-0.3, 0.32],
    nb: [0, 0.16], nt: [0, -0.22], nR: [0.11, -0.3], nL: [-0.11, -0.3], mR: [0.21, -0.57], mL: [-0.21, -0.57],
    ul: [0, -0.51], ch: [0, -1.05], jR: [0.58, -0.62], jL: [-0.58, -0.62], tR: [0.72, 0.28], tL: [-0.72, 0.28],
  };
  const P = (k) => { const [x, y] = LM[k]; return new THREE.Vector3(x, y, depth(x, y) + 0.02); };
  const LINKS = [['eRo', 'eRi'], ['eLo', 'eLi'], ['eRi', 'nb'], ['eLi', 'nb'], ['nb', 'nt'], ['nt', 'nR'], ['nt', 'nL'],
    ['nR', 'mR'], ['nL', 'mL'], ['mR', 'ul'], ['mL', 'ul'], ['mR', 'jR'], ['mL', 'jL'], ['jR', 'ch'], ['jL', 'ch'],
    ['mR', 'ch'], ['mL', 'ch'], ['eRo', 'tR'], ['eLo', 'tL'], ['tR', 'jR'], ['tL', 'jL'], ['bR', 'eRo'], ['bR', 'eRi'],
    ['bL', 'eLo'], ['bL', 'eLi'], ['bR', 'bL'], ['eRo', 'nR'], ['eLo', 'nL']];
  const lmGeo = keep(new THREE.BufferGeometry().setFromPoints(LINKS.flatMap(([a, b]) => [P(a), P(b)])));
  const lmMat = keep(new THREE.LineBasicMaterial({ color: C.plum2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const lines = new THREE.LineSegments(lmGeo, lmMat);
  scene.add(lines);
  const nodeGeo = keep(new THREE.BufferGeometry().setFromPoints(Object.keys(LM).map(P)));
  const nodeMat = keep(new THREE.PointsMaterial({ color: 0xffffff, size: 0.055, transparent: true, opacity: 0, depthWrite: false }));
  const nodes = new THREE.Points(nodeGeo, nodeMat);
  lines.add(nodes);

  // ---- template frames: the live one and the stored one ------------------
  const frameGeo = (w, h) => keep(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-w, -h, 0), new THREE.Vector3(w, -h, 0), new THREE.Vector3(w, h, 0), new THREE.Vector3(-w, h, 0), new THREE.Vector3(-w, -h, 0)]));
  const FW = (COLS * GAP) / 2 + 0.06, FH = (ROWS * GAP) / 2 + 0.06;
  const liveMat = keep(new THREE.LineBasicMaterial({ color: C.plum4, transparent: true, opacity: 0 }));
  const liveFrame = new THREE.Line(frameGeo(FW, FH), liveMat);
  scene.add(liveFrame);
  const storedMat = keep(new THREE.LineBasicMaterial({ color: C.plum2, transparent: true, opacity: 0 }));
  const storedFrame = new THREE.Line(frameGeo(FW, FH), storedMat);
  scene.add(storedFrame);
  // the stored template: the same face, enrolled earlier, so the values sit close
  const sg = keep(new THREE.BufferGeometry());
  const sp = new Float32Array(512 * 3), sc = new Float32Array(512 * 3);
  const lo = new THREE.Color(0x54768e), hi = new THREE.Color(0xe9eef2), tmp = new THREE.Color();
  for (let i = 0; i < 512; i++) {
    const [x, y] = cellLocal(i); sp[i * 3] = x; sp[i * 3 + 1] = y;
    const v = Math.max(-1, Math.min(1, vals[i] + (rnd() - 0.5) * 0.35));
    tmp.copy(lo).lerp(hi, v * 0.5 + 0.5); sc[i * 3] = tmp.r; sc[i * 3 + 1] = tmp.g; sc[i * 3 + 2] = tmp.b;
  }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sMat = keep(new THREE.PointsMaterial({ size: 0.105, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
  const stored = new THREE.Points(sg, sMat);
  storedFrame.add(stored);
  // the comparison scan line
  const scanMat = keep(new THREE.MeshBasicMaterial({ color: C.plum2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const scan = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.03, 1)), scanMat);
  scene.add(scan);

  // ---- layout: side by side when wide, stacked when tall -----------------
  let layout;
  const doLayout = () => {
    const aspect = W / H;
    camera.aspect = aspect;
    if (aspect > 0.9) {
      layout = { head: new THREE.Vector3(-1.5, 0.08, 0), scale: 1.2, live: new THREE.Vector3(1.62, 0.78, 0), stored: new THREE.Vector3(1.62, -0.78, 0), dist: 8.7 / Math.min(1, aspect / 1.4) };
    } else {
      layout = { head: new THREE.Vector3(0, 1.15, 0), scale: 1.0, live: new THREE.Vector3(0, -0.95, 0), stored: new THREE.Vector3(0, -2.35, 0), dist: 10.5 / Math.min(1, aspect / 0.62) * 0.98 };
    }
    camera.position.set(0, 0, layout.dist);
    camera.lookAt(0, aspect > 0.9 ? 0 : -0.35, 0);
    camera.updateProjectionMatrix();
    shared.uHeadPos.value.copy(layout.head);
    shared.uScale.value = layout.scale;
    shared.uStripPos.value.copy(layout.live);
    liveFrame.position.copy(layout.live);
    storedFrame.position.copy(layout.stored);
    lines.position.copy(layout.head);
    lines.scale.setScalar(layout.scale);
  };
  doLayout();

  const ro = new ResizeObserver(() => {
    W = el.clientWidth || W; H = el.clientHeight || H;
    renderer.setSize(W, H); doLayout();
  });
  ro.observe(el);

  // ---- loop ---------------------------------------------------------------
  let tp = 0, cp = 0, alive = true, active = true;
  const clock = new THREE.Clock();
  const still = !!opts.still;
  const blinkAt = (p) => {
    // two quick blinks in the liveness beat
    const b = (c) => Math.max(0, 1 - Math.abs(p - c) / 0.018);
    return Math.max(b(0.28), b(0.33));
  };
  const frame = () => {
    if (!alive) { return; }
    requestAnimationFrame(frame);
    if (!active) { return; }
    const t = clock.getElapsedTime();
    cp += (tp - cp) * (still ? 1 : 0.09);
    const p = cp;
    shared.uTime.value = t;
    shared.uForm.value = sstep(0.0, 0.17, p);
    shared.uBlink.value = blinkAt(p);
    shared.uStream.value = sstep(0.4, 0.6, p);
    // a slow turn shows the relief is real depth, not a flat picture
    const spin = (still ? 0.35 : Math.sin(t * 0.45) * 0.42) * (1 - sstep(0.36, 0.46, p) * 0.6);
    shared.uSpin.value = spin;
    lines.rotation.y = spin;
    const lm = sstep(0.18, 0.24, p) * (1 - sstep(0.36, 0.42, p));
    lmMat.opacity = lm * 0.55; nodeMat.opacity = lm;
    ghost.mat.uniforms.uGhost.value = sstep(0.38, 0.46, p) * 0.32;
    ghost.mat.uniforms.uDrift.value = sstep(0.82, 0.98, p);
    flow.mat.uniforms.uForm.value = shared.uForm.value;
    liveMat.opacity = sstep(0.5, 0.6, p) * 0.7;
    const sIn = sstep(0.62, 0.68, p);
    storedMat.opacity = sIn * 0.7; sMat.opacity = sIn * 0.95;
    // the scan sweeps both grids left to right while the score climbs
    const sw = sstep(0.66, 0.8, p);
    const x0 = layout.live.x - FW, x1 = layout.live.x + FW;
    shared.uScan.value = sw > 0 ? x0 + (x1 - x0) * sw : -9;
    scan.position.set(x0 + (x1 - x0) * sw, (layout.live.y + layout.stored.y) / 2, 0.05);
    scan.scale.y = Math.abs(layout.live.y - layout.stored.y) + FH * 2 + 0.2;
    scanMat.opacity = sw > 0 && sw < 1 ? 0.8 : 0;
    renderer.render(scene, camera);
  };
  frame();
  opts.onReady && opts.onReady();

  return {
    setProgress(v) { tp = Math.min(1, Math.max(0, v)); },
    setActive(b) { active = !!b; },
    dispose() {
      alive = false; ro.disconnect();
      disposables.forEach((d) => d.dispose && d.dispose());
      renderer.dispose(); el.innerHTML = '';
    },
  };
}
