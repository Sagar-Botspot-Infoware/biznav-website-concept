// BizNav School Management: procedural 3D student residence (dijaški dom) for the /school-management hero.
// Loaded as a native ES module (NOT part of an Odoo asset bundle). three.js is bundled locally in ../three/.
// mountHostel(el, opts) → { setProgress(p), setMode('Dusk'|'Day'), setAmbient(b), setOffsets(hero, stage), setActive(b), dispose() }
// Scroll progress p (0..1) drives: campus → Wing A → lift floors → cut-away floor 3 → room 304 → bed B allocated.
// opts.onFrame(anchors) gets screen-space {x,y,vis} for 'wing','floor','room','bed' every frame.
export async function mountHostel(el, opts = {}) {
  const THREE = await import(new URL('../three/three.module.min.js', import.meta.url).href);
  let W = el.clientWidth || 800, H = el.clientHeight || 600;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 300);
  const pmrem = new THREE.PMREMGenerator(renderer);

  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const rep = (t, x, y) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const makeSky = (stops, stars) => canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (stars) for (let i = 0; i < 280; i++) {
      g.fillStyle = `rgba(255,255,255,${(Math.random() * .55 + .12).toFixed(2)})`;
      const s = Math.random() < .08 ? 1.8 : 1; g.fillRect(Math.random() * w, Math.random() * h * .45, s, s);
    }
  });
  const makeEnv = (sky, panel, k) => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(panel).multiplyScalar(k), side: THREE.DoubleSide }));
    p.position.set(-25, 14, 22); p.lookAt(0, 0, 0); s.add(p);
    return pmrem.fromScene(s, 0.03).texture;
  };

  const skyDusk = makeSky([[0, '#0b0e1c'], [.42, '#1a1a2d'], [.7, '#28343D'], [.88, '#465B6A'], [1, '#93626a']], true);
  const skyDay = makeSky([[0, '#6f9cc6'], [.55, '#b3cde2'], [1, '#f1e8de']], false);
  const MODES = {
    Dusk: { sky: skyDusk, env: makeEnv(skyDusk, 0xffb28a, 3), envI: .55, fog: 0x222c33, fogN: 34, fogF: 80,
      hemi: [0x8a8cc0, 0x20262b, .5], sun: [0xffae86, 1.35, [-13, 7.5, 11]], fill: [0x7f95ff, .45], glow: 1, lamps: 1, lobby: 0xffd3a0, exposure: 1.05 },
    Day: { sky: skyDay, env: makeEnv(skyDay, 0xffffff, 4), envI: 1.0, fog: 0xe4edf5, fogN: 55, fogF: 135,
      hemi: [0xe2ecf6, 0x6b6250, 1.0], sun: [0xfff0da, 3.0, [11, 17, 9]], fill: [0xbfd4ff, .4], glow: .2, lamps: 0, lobby: 0xcdc3b3, exposure: 1.07 },
  };

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  sun.target.position.set(-1, 0, -2); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xffffff, .4); fill.position.set(9, 5, -8); scene.add(fill);

  // ---------- materials ----------
  const noise = canvasTex(256, 256, (g, w, h) => {
    const id = g.createImageData(w, h);
    for (let i = 0; i < id.data.length; i += 4) { const n = 226 + Math.random() * 29; id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0);
  });
  const grassT = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4b6341'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const l = Math.random(); g.fillStyle = l < .5 ? 'rgba(30,45,25,.35)' : 'rgba(120,150,90,.25)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  const paverT = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#bcb3a7'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9d948a'; g.lineWidth = 2;
    for (let r = 0; r < 8; r++) {
      g.beginPath(); g.moveTo(0, r * 32); g.lineTo(w, r * 32); g.stroke();
      for (let c = 0; c <= 4; c++) { const x = c * 64 + (r % 2) * 32; g.beginPath(); g.moveTo(x, r * 32); g.lineTo(x, r * 32 + 32); g.stroke(); }
    }
  });
  const roadT = canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = '#2b2c30'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d2bf';
    for (let x = 0; x < w; x += 128) g.fillRect(x + 20, 30, 70, 4);
  });
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const mPlaster = M({ color: 0xebe4da, roughness: .92, map: noise });
  const mPlasterB = M({ color: 0xded5c8, roughness: .92, map: noise });
  const mSlab = M({ color: 0xf4efe8, roughness: .7 });
  const mConcrete = M({ color: 0x9c978f, roughness: .95, map: noise });
  const mClad = M({ color: 0x4a5e6d, roughness: .45, metalness: .3 });
  const mFrame = M({ color: 0x2a2d33, roughness: .35, metalness: .75 });
  const mRailGlass = M({ color: 0xa9c1d2, roughness: .05, metalness: .6, transparent: true, opacity: .26, depthWrite: false });
  const mLobbyGlass = M({ color: 0x1b2230, roughness: .04, metalness: .85, transparent: true, opacity: .42 });
  const mLobbyLight = new THREE.MeshBasicMaterial({ color: 0xffd3a0 });
  const mSolar = M({ color: 0x1a2842, roughness: .18, metalness: .85 });
  const mMetal = M({ color: 0xb9bdc3, roughness: .4, metalness: .8 });
  const mWood = M({ color: 0x8b6a4f, roughness: .7 });
  const mTile = M({ color: 0xd8d2c8, roughness: .55 });
  const mWallIn = M({ color: 0xf3eee8, roughness: .9 });
  const mPillow = M({ color: 0xf8f6f2, roughness: .9 });
  const mGrass = M({ color: 0xffffff, roughness: 1, map: rep(grassT, 40, 40) });
  const mRoad = M({ color: 0xffffff, roughness: .9, map: rep(roadT, 14, 1) });
  const mHedge = M({ color: 0x3e5a36, roughness: .95, map: noise });
  const mTrunk = M({ color: 0x5a4636, roughness: .9 });
  const leafMats = [0x1f3a1c, 0x27451f, 0x1a3219].map((c) => { const m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }); m.userData.noEnv = true; return m; });
  const glowT = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const labelTex = (txt, bg, fg) => canvasTex(256, 112, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 40); g.fill();
    g.font = '700 54px "Work Sans", system-ui, sans-serif'; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, w / 2, h / 2 + 3);
  });

  const gcache = new Map();
  const box = (w, h, d) => { const k = `${w}|${h}|${d}`; if (!gcache.has(k)) gcache.set(k, new THREE.BoxGeometry(w, h, d)); return gcache.get(k); };
  const B = (w, h, d, mat, x, y, z, parent, cast = false, recv = false) => {
    const m = new THREE.Mesh(box(w, h, d), mat); m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
  };

  const WST = [
    { e: new THREE.Color(0x34445e), i: .25, s: 0 },
    { e: new THREE.Color(0xe39a52), i: 1.25, s: .36 },
    { e: new THREE.Color(0xffc274), i: 2.2, s: .72 },
  ];
  const BEDC = [new THREE.Color(0xb8c4d3), new THREE.Color(0xe0a860), new THREE.Color(0x7f9aae)];

  // ---------- building ----------
  const RW = 1.1, FH = 1.0, GH = 1.3, D = 2.4, PL = .15;
  const root = new THREE.Group(); scene.add(root);
  const rooms = [];

  function wing({ cols, levels, balconies, plaster, wingId }) {
    const g = new THREE.Group(); root.add(g);
    const Wd = cols * RW + .4;
    const info = { g, Wd, floors: [], top: PL + GH + levels * FH };
    const rx = (c) => -Wd / 2 + .2 + RW * (c + .5);
    B(Wd + .5, PL, D + .5, mConcrete, 0, PL / 2, 0, g, true, true);
    // ground floor: set-back glass lobby behind a colonnade
    B(Wd, GH, D - .6, plaster, 0, PL + GH / 2, -.3, g, true, true);
    B(Wd - .4, GH - .3, .02, mLobbyLight, 0, PL + GH / 2 - .05, D / 2 - .64, g);
    B(Wd - .3, GH - .1, .04, mLobbyGlass, 0, PL + GH / 2, D / 2 - .58, g);
    for (let x = -Wd / 2 + .15; x <= Wd / 2 - .14; x += .55) B(.035, GH - .1, .06, mFrame, x, PL + GH / 2, D / 2 - .55, g);
    B(Wd - .3, .05, .07, mFrame, 0, PL + GH - .12, D / 2 - .55, g);
    for (let c = 0; c <= cols; c++) B(.15, GH, .15, mSlab, -Wd / 2 + .2 + RW * c, PL + GH / 2, D / 2 - .1, g, true);

    for (let f = 1; f <= levels; f++) {
      const fg = new THREE.Group(); const base = PL + GH + (f - 1) * FH;
      fg.position.y = base; fg.userData = { base, f }; g.add(fg);
      B(Wd + .12, .12, D + .12, mSlab, 0, .06, 0, fg, true, true);
      const body = B(Wd, FH - .12, D, plaster, 0, .12 + (FH - .12) / 2, 0, fg, true, true);
      fg.userData.body = body;
      const wy = .56;
      for (let c = 0; c < cols; c++) {
        const x = rx(c);
        const st = Math.random() < .38 ? 0 : Math.random() < .5 ? 1 : 2;
        const gm = M({ color: 0x0d1119, roughness: .1, metalness: .35, emissive: WST[st].e.clone(), emissiveIntensity: WST[st].i });
        B(.62, .5, .03, gm, x, wy, D / 2 + .01, fg);
        B(.7, .045, .07, mFrame, x, wy + .27, D / 2 + .03, fg);
        B(.7, .045, .07, mFrame, x, wy - .27, D / 2 + .03, fg);
        B(.045, .58, .07, mFrame, x - .33, wy, D / 2 + .03, fg);
        B(.045, .58, .07, mFrame, x + .33, wy, D / 2 + .03, fg);
        B(.03, .5, .05, mFrame, x + .1, wy, D / 2 + .03, fg);
        B(.78, .035, .13, mSlab, x, wy - .31, D / 2 + .06, fg, true);
        if (balconies) {
          B(.94, .05, .44, mSlab, x, .1, D / 2 + .22, fg, true, true);
          B(.92, .28, .015, mRailGlass, x, .28, D / 2 + .43, fg);
          B(.94, .025, .035, mFrame, x, .43, D / 2 + .43, fg);
        }
        B(.52, .46, .02, mFrame, x, wy, -D / 2 - .004, fg);
        B(.44, .38, .03, gm, x, wy, -D / 2 - .015, fg);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffb36b, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
        spr.scale.set(1.35, 1.1, 1); spr.position.set(x, wy, D / 2 + .3); fg.add(spr);
        rooms.push({ mat: gm, spr, st, target: st, wingId, f, c, x, fg });
      }
      for (let c = 0; c <= cols; c++) B(.07, FH, .32, mClad, -Wd / 2 + .2 + RW * c, FH / 2, D / 2 + .16, fg, true);
      info.floors.push(fg);
    }
    const rg = new THREE.Group(); rg.position.y = info.top; rg.userData = { base: info.top, f: levels + 1 }; g.add(rg);
    B(Wd + .12, .12, D + .12, mSlab, 0, .06, 0, rg, true, true);
    B(Wd + .12, .24, .06, mSlab, 0, .24, D / 2 + .03, rg, true);
    B(Wd + .12, .24, .06, mSlab, 0, .24, -D / 2 - .03, rg, true);
    B(.06, .24, D + .12, mSlab, -Wd / 2 - .03, .24, 0, rg, true);
    B(.06, .24, D + .12, mSlab, Wd / 2 + .03, .24, 0, rg, true);
    info.floors.push(rg); info.roof = rg; info.rx = rx;
    return info;
  }

  const A = wing({ cols: 6, levels: 4, balconies: true, plaster: mPlaster, wingId: 'A' });
  A.g.position.set(-1, 0, 0);
  const Bw = wing({ cols: 5, levels: 3, balconies: false, plaster: mPlasterB, wingId: 'B' });
  Bw.g.rotation.y = Math.PI / 2;
  Bw.g.position.set(-1 + A.Wd / 2 - D / 2, 0, -D / 2 - Bw.Wd / 2);

  // roof kit on wing A: solar array, water tank, AC units
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const p = B(.95, .03, .52, mSolar, -A.Wd / 2 + 1.1 + i * 1.12, .4, -.55 + j * .72, A.roof, true);
    p.rotation.x = -.38;
    B(.04, .22, .04, mMetal, p.position.x, .22, p.position.z - .12, A.roof);
  }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .55, 24), M({ color: 0x3c3f45, roughness: .6, metalness: .2 }));
  tank.position.set(A.Wd / 2 - .9, .72, -.3); tank.castShadow = true; A.roof.add(tank);
  B(.8, .32, .8, mMetal, A.Wd / 2 - .9, .28, -.3, A.roof, true);
  for (let i = 0; i < 3; i++) B(.32, .22, .26, mMetal, A.Wd / 2 - .5 - i * .45, .23, .75, A.roof, true);

  // entrance canopy + sign
  const cz = D / 2;
  B(2.4, .08, 1.3, mSlab, 0, PL + GH - .06, cz + .5, A.g, true);
  B(2.4, .2, .05, mClad, 0, PL + GH - .06, cz + 1.15, A.g, true);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .17), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 84, (g, w, h) => {
    g.fillStyle = '#54768E'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 56px "Work Sans", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BizNav DIJAŠKI DOM · BLOCK A', w / 2, h / 2 + 3);
  }) }));
  sign.position.set(0, PL + GH - .06, cz + 1.18); A.g.add(sign);
  B(.06, GH - .06, .06, mFrame, -1.1, PL + (GH - .06) / 2, cz + 1.1, A.g, true);
  B(.06, GH - .06, .06, mFrame, 1.1, PL + (GH - .06) / 2, cz + 1.1, A.g, true);
  B(.9, GH - .25, .03, mFrame, 0, PL + (GH - .25) / 2, D / 2 - .56, A.g);

  // stair core tower at the west end
  const coreH = A.top + 1.0;
  const core = new THREE.Group(); core.position.set(-1 - A.Wd / 2 - .5, 0, -.2); root.add(core);
  B(1.0, coreH, 1.3, mClad, 0, coreH / 2, 0, core, true, true);
  B(.34, coreH - 1.2, .02, mLobbyLight, 0, coreH / 2 + .1, .651, core);
  B(.4, coreH - 1.1, .03, mLobbyGlass, 0, coreH / 2 + .1, .665, core);
  for (let y = PL + GH; y < coreH - .6; y += FH) B(.44, .04, .06, mFrame, 0, y, .68, core);
  B(1.08, .1, 1.38, mSlab, 0, coreH + .05, 0, core, true);

  // ---------- site ----------
  const grass = new THREE.Mesh(new THREE.CircleGeometry(70, 64), mGrass);
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const pav = (w, d, x, z) => { const m = new THREE.Mesh(box(w, .03, d), M({ color: 0xffffff, roughness: .85, map: rep(paverT, w / 1.2, d / 1.2) })); m.position.set(x, .015, z); m.receiveShadow = true; scene.add(m); };
  pav(11.5, 5.2, -1.2, 3.7);
  pav(3.2, 9.5, 4.1, -3.2);
  pav(2.2, 3.2, -1, 7.8);
  const road = new THREE.Mesh(box(80, .02, 2.6), mRoad); road.position.set(0, .012, 10.6); road.receiveShadow = true; scene.add(road);
  B(80, .06, .5, mConcrete, 0, .03, 9.05, scene, false, true);
  [[-6.8, 3.7, .35, 5], [4.6, 3.7, .35, 5], [5.9, -3.4, .35, 9.5]].forEach(([x, z, w, d]) => B(w, .32, d, mHedge, x, .16, z, scene, true, true));

  const trunkG = new THREE.CylinderGeometry(.05, .08, .7, 8), leafG = new THREE.IcosahedronGeometry(.5, 1);
  const tree = (x, z, s) => {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); scene.add(t);
    const tr = new THREE.Mesh(trunkG, mTrunk); tr.position.y = .35; tr.castShadow = true; t.add(tr);
    [[0, 1.0, 0, 1], [.25, .8, .15, .75], [-.22, .85, -.12, .7], [.05, 1.35, -.05, .62]].forEach(([lx, ly, lz, ls], i) => {
      const l = new THREE.Mesh(leafG, leafMats[(i + Math.round(x)) % 3]); l.position.set(lx, ly, lz); l.scale.setScalar(ls);
      l.rotation.set(Math.random() * 3, Math.random() * 3, 0); l.castShadow = true; t.add(l);
    });
  };
  [[-3.8, -5.4, 1.4], [6.6, 1.8, 1.25], [7.2, -6.2, 1.1], [5.8, -9.6, 1.35],
    [1.4, -9.2, 1.0], [3.6, 7.2, 1.0], [10, -2, 1.3], [-1.5, -8.8, 1.2]].forEach(([x, z, s]) => tree(x, z, s));

  const lampSprites = [];
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xffd29a), emissiveIntensity: 2 });
  [-6, -3, 0.6, 3.6].forEach((x) => {
    const g = new THREE.Group(); g.position.set(x, 0, 6.5); scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, 1.3, 8), mFrame); pole.position.y = .65; pole.castShadow = true; g.add(pole);
    B(.16, .05, .16, lampHeadMat, 0, 1.32, 0, g);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffc98a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    s.scale.set(1.1, 1.1, 1); s.position.y = 1.3; g.add(s); lampSprites.push(s);
  });
  const car = (x, z, color, rot) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const bm = M({ color, roughness: .3, metalness: .6 });
    B(1.0, .22, .46, bm, 0, .2, 0, g, true); B(.56, .18, .42, M({ color: 0x1a1f28, roughness: .1, metalness: .8 }), -.05, .39, 0, g, true);
    const wg = new THREE.CylinderGeometry(.09, .09, .06, 12);
    [[-.32, .23], [.32, .23], [-.32, -.23], [.32, -.23]].forEach(([wx, wz]) => { const w = new THREE.Mesh(wg, mFrame); w.rotation.x = Math.PI / 2; w.position.set(wx, .09, wz); g.add(w); });
  };
  car(-4.6, 10.1, 0x7f9aae, 0); car(2.8, 11.1, 0xd8d8d8, Math.PI); car(6.6, 3.4, 0x33415a, Math.PI / 2);

  // ---------- target floor (A, 3rd) cut-away interior ----------
  const TF = 3, FOCUS_C = 3;
  const tf = A.floors[TF - 1];
  const tBodyMat = mPlaster.clone(); tf.userData.body.material = tBodyMat;
  const tRooms = rooms.filter((r) => r.wingId === 'A' && r.f === TF);
  tRooms.forEach((r) => { r.mat.transparent = true; });
  const intr = new THREE.Group(); intr.visible = false; tf.add(intr);
  const zc = -D / 2 + .7;
  B(A.Wd - .08, .02, D - .08, mTile, 0, .13, 0, intr, false, true);
  B(A.Wd - .4, .62, .04, mWallIn, 0, .44, zc, intr, true, true);
  for (let c = 0; c <= 6; c++) B(.045, .62, D / 2 - zc, mWallIn, -A.Wd / 2 + .2 + RW * c, .44, (D / 2 + zc) / 2, intr, true, true);
  B(A.Wd, .2, .05, mPlaster, 0, .22, D / 2 - .025, intr, true);
  B(A.Wd, .2, .05, mPlaster, 0, .22, -D / 2 + .025, intr, true);
  B(.05, .2, D, mPlaster, -A.Wd / 2 + .025, .22, 0, intr, true);
  B(.05, .2, D, mPlaster, A.Wd / 2 - .025, .22, 0, intr, true);
  const beds = [];
  const roomLabels = [];
  for (let c = 0; c < 6; c++) {
    const x = A.rx(c);
    const sts = c === FOCUS_C ? [2, 0, 1] : [0, 1, 2].map(() => (Math.random() < .35 ? 0 : Math.random() < .3 ? 1 : 2));
    sts.forEach((st, b) => {
      const bx = x + (b - 1) * .34;
      B(.28, .08, .62, mWood, bx, .18, -.12, intr, true);
      const mm = M({ color: BEDC[st].clone(), roughness: .8 });
      B(.26, .06, .56, mm, bx, .25, -.1, intr, true);
      B(.2, .04, .1, mPillow, bx, .3, -.34, intr);
      beds.push({ c, b, st, target: st, mat: mm, x: bx });
    });
    B(.9, .04, .2, mWood, x, .42, D / 2 - .2, intr, true);
    B(.26, .5, .05, mWood, x + .36, .38, zc + .001, intr);
    const occ = sts.filter((s) => s === 2).length;
    const room = tRooms[c]; room.st = room.target = occ === 0 ? 0 : occ === 3 ? 2 : 1;
    room.mat.emissive.copy(WST[room.st].e);
    const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(String(TF * 100 + c + 1), c === FOCUS_C ? '#7F9AAE' : 'rgba(20,18,28,.78)', '#ffffff'), transparent: true, depthTest: false, opacity: 0 }));
    lab.scale.set(.46, .2, 1); lab.position.set(x, .98, .45); lab.renderOrder = 20; intr.add(lab); roomLabels.push(lab);
  }
  const bedB = beds.find((b) => b.c === FOCUS_C && b.b === 1);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.22, .26, 48), new THREE.MeshBasicMaterial({ color: 0xc9d5de, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(bedB.x, .32, -.1); intr.add(ring);

  const sel = (w, h, d, color) => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false }));
    l.renderOrder = 15; return l;
  };
  const selWing = sel(A.Wd + .4, A.top + .5, D + 1.1, 0xc9d5de); selWing.position.set(0, (A.top + .5) / 2, .3); A.g.add(selWing);
  const selFloor = sel(A.Wd + .3, FH + .1, D + .3, 0xc9d5de); selFloor.position.set(0, FH / 2, 0); tf.add(selFloor);
  const selRoom = sel(RW - .04, .72, D / 2 - zc, 0xe3ecf2); selRoom.position.set(A.rx(FOCUS_C), .48, (D / 2 + zc) / 2); intr.add(selRoom);

  // ---------- camera keyframes (target, distance, azimuth, elevation) ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const roomWX = -1 + A.rx(FOCUS_C), baseY = tf.userData.base;
  const K = [
    { t: V(-.8, 2.2, -2.2), d: 24, a: .62, e: .3 },
    { t: V(-1, 2.6, .2), d: 16.5, a: .28, e: .2 },
    { t: V(-1, baseY + .8, 0), d: 14.5, a: .18, e: .55 },
    { t: V(-1, baseY + .2, .25), d: 11, a: .06, e: 1.0 },
    { t: V(roomWX, baseY + .25, .3), d: 5.8, a: .32, e: .92 },
    { t: V(-1 + bedB.x, baseY + .28, -.1), d: 4.3, a: .42, e: .86 },
  ];
  const cur = { t: V(0, 0, 0), d: 0, a: 0, e: 0 };
  const camPos = V(0, 0, 0), camLook = V(0, 0, 0), wantPos = V(0, 0, 0), wantLook = V(0, 0, 0);

  let mode = null;
  const glowState = { k: 1, lamps: 1 };
  function setMode(m) {
    const P = MODES[m] || MODES.Dusk; mode = P;
    scene.background = P.sky; scene.environment = P.env; scene.fog = new THREE.Fog(P.fog, P.fogN, P.fogF);
    hemi.color.set(P.hemi[0]); hemi.groundColor.set(P.hemi[1]); hemi.intensity = P.hemi[2];
    sun.color.set(P.sun[0]); sun.intensity = P.sun[1]; sun.position.set(...P.sun[2]);
    fill.color.set(P.fill[0]); fill.intensity = P.fill[1];
    mLobbyLight.color.set(P.lobby); renderer.toneMappingExposure = P.exposure;
    lampHeadMat.emissiveIntensity = P.lamps * 2.2;
    scene.traverse((o) => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = o.material.userData.noEnv ? .12 : P.envI; });
  }
  setMode(opts.mode || 'Dusk');

  let active = true;
  let tp = 0, p = 0, ambient = opts.ambient !== false, hOff = opts.heroOffset ?? 0, sOff = opts.stageOffset ?? 0, alive = true;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  const onMove = (e) => { tmx = (e.clientX / window.innerWidth) * 2 - 1; tmy = (e.clientY / window.innerHeight) * 2 - 1; };
  window.addEventListener('pointermove', onMove);
  const tick = setInterval(() => {
    if (!ambient || p > .08) return;
    const r = rooms[(Math.random() * rooms.length) | 0];
    if (r.wingId === 'A' && r.f === TF) return;
    r.target = (r.target + 1) % 3;
  }, 800);
  const ro = new ResizeObserver(() => {
    W = el.clientWidth; H = el.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
  });
  ro.observe(el);

  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const v3 = V(0, 0, 0);
  const proj = (obj, x, y, z) => { v3.set(x, y, z); obj.localToWorld(v3); v3.project(camera); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, vis: v3.z > -1 && v3.z < 1 }; };
  const lerpK = (k, s) => { cur.t.lerp(k.t, s); cur.d += (k.d - cur.d) * s; cur.a += (k.a - cur.a) * s; cur.e += (k.e - cur.e) * s; };
  const clock = new THREE.Clock();
  let first = true;

  (function loop() {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (!active) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), .05), T = clock.elapsedTime;
    p += (tp - p) * (first ? 1 : .09);
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;
    const s1 = ss(.1, .28, p), s2 = ss(.3, .48, p), s3 = ss(.5, .66, p), s4 = ss(.7, .86, p), s5 = ss(.88, .97, p);

    A.floors.forEach((fg) => {
      const k = fg.userData.f - TF;
      if (k > 0) { fg.position.y = fg.userData.base + s2 * (3.3 + k * .7); fg.position.z = -s3 * .6 * k; }
    });
    tBodyMat.transparent = s3 > .001; tBodyMat.opacity = 1 - s3; tBodyMat.depthWrite = s3 < .5;
    tf.userData.body.visible = s3 < .995;
    intr.visible = s2 > .2;
    selWing.material.opacity = s1 * (1 - s2) * .9;
    selFloor.material.opacity = s2 * (1 - s3 * .7) * (1 - s4) * .9;
    selRoom.material.opacity = s4 * (.65 + .35 * Math.sin(T * 3));
    roomLabels.forEach((l, i) => { l.material.opacity = s3 * (i === FOCUS_C ? 1 : 1 - s4 * .75); });
    ring.material.opacity = s4 * (.5 + .5 * Math.sin(T * 4));
    const rs = 1 + (T * .9 % 1) * .6 * s4; ring.scale.set(rs, rs, rs);

    bedB.target = s5 > .45 ? 2 : 0;
    beds.forEach((b) => { b.mat.color.lerp(BEDC[b.target], .12); });
    const fr = tRooms[FOCUS_C]; fr.target = bedB.target === 2 ? 2 : 1;

    const gk = mode.glow;
    rooms.forEach((r) => {
      const S = WST[r.target];
      r.mat.emissive.lerp(S.e, .07);
      let dim = 1;
      if (r.wingId === 'B') dim = 1 - s1 * .55;
      else if (r.f !== TF) dim = 1 - s2 * .45;
      const want = S.i * (gk * .85 + .15) * dim;
      r.mat.emissiveIntensity += (want - r.mat.emissiveIntensity) * .08;
      let so = S.s * gk * dim;
      if (r.wingId === 'A' && r.f === TF) { r.mat.opacity = 1 - s3; so *= 1 - s3; }
      r.spr.material.opacity += (so - r.spr.material.opacity) * .08;
    });
    lampSprites.forEach((s) => { s.material.opacity = mode.lamps * .85; });

    cur.t.copy(K[0].t); cur.d = K[0].d; cur.a = K[0].a; cur.e = K[0].e;
    lerpK(K[1], s1); lerpK(K[2], s2); lerpK(K[3], s3); lerpK(K[4], s4); lerpK(K[5], s5);
    const amb = ambient ? Math.sin(T * .11) * .32 * (1 - s1) : 0;
    const par = 1 - s4 * .6;
    const a = cur.a + amb + mx * .12 * par, e = Math.max(.08, cur.e - my * .05 * par);
    wantLook.copy(cur.t);
    wantPos.set(cur.t.x + cur.d * Math.sin(a) * Math.cos(e), cur.t.y + cur.d * Math.sin(e), cur.t.z + cur.d * Math.cos(a) * Math.cos(e));
    if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
    camPos.lerp(wantPos, .085); camLook.lerp(wantLook, .085);
    camera.position.copy(camPos); camera.lookAt(camLook);
    camera.filmOffset = (hOff + (sOff - hOff) * s1) * (1 - s4 * .35);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    if (opts.onFrame) opts.onFrame({
      wing: proj(A.g, 0, A.top + .7, D / 2),
      floor: proj(tf, A.Wd / 2 + .15, FH * .55, D / 2 + .15),
      room: proj(intr, A.rx(FOCUS_C), 1.15, .45),
      bed: proj(intr, bedB.x, .36, -.1),
    });
  })();
  opts.onReady && opts.onReady();

  return {
    scene,
    setProgress(v) { tp = Math.min(1, Math.max(0, v)); },
    setMode,
    setAmbient(b) { ambient = b; },
    setOffsets(h, s) { hOff = h; sOff = s; },
    setActive(b) { active = !!b; },
    dispose() {
      alive = false; clearInterval(tick); ro.disconnect(); window.removeEventListener('pointermove', onMove);
      renderer.dispose(); pmrem.dispose(); el.innerHTML = '';
    },
  };
}
