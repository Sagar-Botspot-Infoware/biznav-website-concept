// BizNav Hotel Management (Malaysia): procedural 3D scenes for the /hotel-management page.
// Loaded as a native ES module (NOT part of an Odoo asset bundle). three.js lives locally in ../three/.
//
// mountHotel(el, opts) → { setProgress(p), setMode('Day'|'Dusk'|'Monsoon'), setOffsets(h, s), setActive(b), dispose() }
//   Scroll progress p (0..1) drives: resort + KL skyline → Tower A → Floor 9 lifts open → Room 904 → guest checked in.
//   opts.onFrame(anchors) receives screen-space {x, y, vis} for 'tower', 'floor', 'room', 'guest' every frame.
//
// mountRoom(el, opts) → { setType('deluxe'|'twin'|'suite'), setActive(b), dispose() }
//   A drag-to-orbit diorama of one room type; opts.onFrame(list) receives the room's hotspot positions.

let threePromise = null;
function loadThree() {
    if (!threePromise) {
        threePromise = import(new URL('../three/three.module.min.js', import.meta.url).href);
    }
    return threePromise;
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
function makeKit(THREE) {
    const canvasTex = (w, h, draw) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
    };
    const rep = (t, x, y) => {
        const c = t.clone();
        c.wrapS = c.wrapT = THREE.RepeatWrapping;
        c.repeat.set(x, y);
        c.needsUpdate = true;
        return c;
    };
    const glowT = canvasTex(128, 128, (g) => {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.35, 'rgba(255,255,255,.35)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    const labelTex = (txt, bg, fg, w = 256) => canvasTex(w, 112, (g, cw, ch) => {
        g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, cw - 16, ch - 16, 40); g.fill();
        g.font = '700 54px "Work Sans", system-ui, sans-serif';
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, cw / 2, ch / 2 + 3);
    });
    const noise = canvasTex(256, 256, (g, w, h) => {
        const id = g.createImageData(w, h);
        for (let i = 0; i < id.data.length; i += 4) {
            const n = 228 + Math.random() * 27;
            id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = 255;
        }
        g.putImageData(id, 0, 0);
    });
    const M = (o) => new THREE.MeshStandardMaterial(o);
    const gcache = new Map();
    const box = (w, h, d) => {
        const k = `${w}|${h}|${d}`;
        if (!gcache.has(k)) gcache.set(k, new THREE.BoxGeometry(w, h, d));
        return gcache.get(k);
    };
    const B = (w, h, d, mat, x, y, z, parent, cast = false, recv = false) => {
        const m = new THREE.Mesh(box(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = cast; m.receiveShadow = recv;
        parent.add(m);
        return m;
    };
    const makeSky = (stops, stars) => canvasTex(1024, 512, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        stops.forEach(([o, c]) => gr.addColorStop(o, c));
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        if (stars) {
            for (let i = 0; i < 300; i++) {
                g.fillStyle = `rgba(255,255,255,${(Math.random() * 0.55 + 0.12).toFixed(2)})`;
                const s = Math.random() < 0.08 ? 1.8 : 1;
                g.fillRect(Math.random() * w, Math.random() * h * 0.45, s, s);
            }
        }
    });
    // Songket-inspired diamond lattice in gold on plum, used for rugs and panels.
    const songketT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#3A4D5A'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#B5C3CE'; g.lineWidth = 3;
        for (let i = -4; i < 8; i++) {
            g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40 + h, h); g.stroke();
            g.beginPath(); g.moveTo(i * 40 + h, 0); g.lineTo(i * 40, h); g.stroke();
        }
        g.fillStyle = '#C9D5DE';
        for (let y = 20; y < h; y += 40) for (let x = 20; x < w; x += 40) {
            g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill();
        }
        g.strokeStyle = '#B5C3CE'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    });
    // Batik-inspired hibiscus art panel.
    const batikT = canvasTex(256, 320, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#2f4a6b'); gr.addColorStop(1, '#4A5E6D');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const flower = (cx, cy, r, c) => {
            g.fillStyle = c;
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2;
                g.beginPath();
                g.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.55, r * 0.32, a, 0, Math.PI * 2);
                g.fill();
            }
            g.fillStyle = '#D3DAE0'; g.beginPath(); g.arc(cx, cy, r * 0.16, 0, Math.PI * 2); g.fill();
        };
        flower(90, 110, 58, '#54768E'); flower(180, 220, 44, '#99A8B3'); flower(70, 250, 30, '#B5C3CE');
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
            g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 18, 0, Math.PI * 1.3); g.stroke();
        }
        g.strokeStyle = '#B5C3CE'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    });
    // Night-time Kuala Lumpur view for room windows (twin towers + tower silhouettes).
    const cityViewT = canvasTex(512, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#0d1224'); gr.addColorStop(0.7, '#2C3C48'); gr.addColorStop(1, '#54768E');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) {
            const bw = 16 + Math.random() * 34, bh = 30 + Math.random() * 110, bx = Math.random() * w;
            g.fillStyle = '#141827'; g.fillRect(bx, h - bh, bw, bh);
            g.fillStyle = 'rgba(207,215,220,.8)';
            for (let yy = h - bh + 6; yy < h - 4; yy += 8) for (let xx = bx + 3; xx < bx + bw - 3; xx += 6) {
                if (Math.random() < 0.35) g.fillRect(xx, yy, 2, 3);
            }
        }
        const twin = (cx) => {
            g.fillStyle = '#1b2033';
            g.beginPath();
            g.moveTo(cx - 14, h); g.lineTo(cx - 14, h - 150); g.lineTo(cx - 10, h - 170); g.lineTo(cx - 7, h - 190);
            g.lineTo(cx - 2, h - 205); g.lineTo(cx, h - 245); g.lineTo(cx + 2, h - 205); g.lineTo(cx + 7, h - 190);
            g.lineTo(cx + 10, h - 170); g.lineTo(cx + 14, h - 150); g.lineTo(cx + 14, h); g.fill();
            g.fillStyle = 'rgba(210,225,255,.7)';
            for (let yy = h - 190; yy < h - 4; yy += 6) g.fillRect(cx - 9, yy, 18, 1.4);
        };
        twin(300); twin(344);
        g.fillStyle = '#1b2033'; g.fillRect(310, h - 120, 30, 5);
        g.fillStyle = '#1b2033'; g.fillRect(118, h - 160, 6, 160);
        g.beginPath(); g.ellipse(121, h - 160, 16, 8, 0, 0, Math.PI * 2); g.fill();
        g.fillRect(120, h - 210, 2, 50);
        g.fillStyle = '#7F9AAE'; g.fillRect(119.5, h - 212, 3, 3);
    });
    return { canvasTex, rep, glowT, labelTex, noise, M, box, B, makeSky, songketT, batikT, cityViewT };
}

function createRenderer(THREE, el, { alpha = false, shadows = true } = {}) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(el.clientWidth || 800, el.clientHeight || 600);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    if (alpha) renderer.setClearColor(0x000000, 0);
    if (shadows) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
    el.appendChild(renderer.domElement);
    return renderer;
}

const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

// Low-poly coconut palm: a curved tube trunk and drooping, bent fronds.
function makePalmFactory(THREE, kit) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x54768e, roughness: 0.95, map: kit.noise });
    const frondMats = [0x2f6b34, 0x3b7d3a, 0x285c2d].map((c) => {
        const m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, flatShading: true });
        m.userData.noEnv = true;
        return m;
    });
    const nutMat = new THREE.MeshStandardMaterial({ color: 0x3e5a6e, roughness: 0.8 });
    const frondGeo = (() => {
        const g = new THREE.PlaneGeometry(1.25, 0.28, 8, 2);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i) + 0.625; // 0..1.25 along the frond
            const y = pos.getY(i);
            const taper = 1 - (x / 1.25) * 0.85;
            pos.setXYZ(i, x, -x * x * 0.42, y * taper);
        }
        g.computeVertexNormals();
        return g;
    })();
    const nutGeo = new THREE.SphereGeometry(0.06, 8, 6);
    return (parent, x, y, z, s = 1, lean = 0.25) => {
        const g = new THREE.Group();
        g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = Math.random() * Math.PI * 2;
        parent.add(g);
        const top = new THREE.Vector3(lean, 2.1, 0);
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.15, 0.7, 0),
            new THREE.Vector3(lean * 0.55, 1.45, 0), top,
        ]);
        const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 7), trunkMat);
        trunk.castShadow = true; g.add(trunk);
        for (let i = 0; i < 9; i++) {
            const f = new THREE.Mesh(frondGeo, frondMats[i % 3]);
            f.position.copy(top);
            f.rotation.set(0, (i / 9) * Math.PI * 2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.35 + 0.15);
            f.castShadow = true; g.add(f);
        }
        for (let i = 0; i < 3; i++) {
            const n = new THREE.Mesh(nutGeo, nutMat);
            const a = (i / 3) * Math.PI * 2;
            n.position.set(top.x + Math.cos(a) * 0.07, top.y - 0.06, Math.sin(a) * 0.07);
            g.add(n);
        }
        return g;
    };
}

// ---------------------------------------------------------------------------
// Hero scene: Malaysian city resort hotel
// ---------------------------------------------------------------------------
export async function mountHotel(el, opts = {}) {
    const THREE = await loadThree();
    const kit = makeKit(THREE);
    const { canvasTex, rep, glowT, labelTex, noise, M, B, makeSky, songketT } = kit;

    let W = el.clientWidth || 800, H = el.clientHeight || 600;
    const renderer = createRenderer(THREE, el);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 400);
    const pmrem = new THREE.PMREMGenerator(renderer);

    const makeEnv = (sky, panel, k) => {
        const s = new THREE.Scene();
        s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
        const p = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(panel).multiplyScalar(k), side: THREE.DoubleSide }));
        p.position.set(-25, 14, 22); p.lookAt(0, 0, 0); s.add(p);
        return pmrem.fromScene(s, 0.03).texture;
    };
    const skyDay = makeSky([[0, '#5f95c8'], [0.55, '#a9cbe6'], [1, '#f3ead9']], false);
    const skyDusk = makeSky([[0, '#0b0e1c'], [0.42, '#1b1a30'], [0.7, '#293640'], [0.88, '#54768E'], [1, '#7F9AAE']], true);
    const skyRain = makeSky([[0, '#1f2731'], [0.5, '#3a4550'], [1, '#626d77']], false);
    const MODES = {
        Day: {
            sky: skyDay, env: makeEnv(skyDay, 0xffffff, 4), envI: 0.9, fog: 0xd6e0e6, fogN: 55, fogF: 150,
            hemi: [0xe2ecf6, 0x6b6250, 0.95], sun: [0xfff0da, 2.7, [12, 18, 10]], fill: [0xbfd4ff, 0.35],
            glow: 0.2, lamps: 0, lobby: 0xd8cfc0, exposure: 1.0, rain: 0, city: 0.05, cityC: 0xa9b4c0, pool: 0.25, wet: 0,
        },
        Dusk: {
            sky: skyDusk, env: makeEnv(skyDusk, 0xb5c3ce, 3), envI: 0.55, fog: 0x222c33, fogN: 45, fogF: 120,
            hemi: [0x8a8cc0, 0x20262b, 0.5], sun: [0xb5c3ce, 1.3, [-14, 8, 12]], fill: [0x7f95ff, 0.45],
            glow: 1, lamps: 1, lobby: 0xd3dae0, exposure: 1.05, rain: 0, city: 0.7, cityC: 0x252b3a, pool: 1, wet: 0,
        },
        Monsoon: {
            sky: skyRain, env: makeEnv(skyRain, 0xb8c8d8, 2.4), envI: 0.6, fog: 0x3f4851, fogN: 26, fogF: 85,
            hemi: [0x9aa6b4, 0x2a2e33, 0.72], sun: [0xc9d4e0, 0.55, [8, 16, 6]], fill: [0x8fa3c0, 0.4],
            glow: 0.8, lamps: 1, lobby: 0xd3dae0, exposure: 1.12, rain: 1, city: 0.55, cityC: 0x4a525d, pool: 0.6, wet: 1,
        },
    };

    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
    sun.target.position.set(0, 2, 0); scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4); fill.position.set(9, 5, -8); scene.add(fill);

    // ---------- materials ----------
    const paverT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#c4bbae'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a49a8e'; g.lineWidth = 2;
        for (let r = 0; r < 8; r++) {
            g.beginPath(); g.moveTo(0, r * 32); g.lineTo(w, r * 32); g.stroke();
            for (let c = 0; c <= 4; c++) {
                const x = c * 64 + (r % 2) * 32;
                g.beginPath(); g.moveTo(x, r * 32); g.lineTo(x, r * 32 + 32); g.stroke();
            }
        }
    });
    const roadT = canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = '#2b2c30'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d2bf';
        for (let x = 0; x < w; x += 128) g.fillRect(x + 20, 30, 70, 4);
    });
    const grassT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#3f6a3a'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 5000; i++) {
            g.fillStyle = Math.random() < 0.5 ? 'rgba(25,50,22,.35)' : 'rgba(110,160,80,.22)';
            g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
    });
    const deckT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#7F9AAE'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 16) {
            g.fillStyle = `rgba(0,0,0,${(0.08 + Math.random() * 0.1).toFixed(2)})`; g.fillRect(0, y, w, 2);
            g.fillStyle = `rgba(233,238,242,${(Math.random() * 0.12).toFixed(2)})`; g.fillRect(0, y + 3, w, 10);
        }
    });
    const waterT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#2aa3c2'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(210,250,255,.55)'; g.lineWidth = 2;
        for (let i = 0; i < 60; i++) {
            g.beginPath();
            const x = Math.random() * w, y = Math.random() * h;
            g.moveTo(x, y); g.bezierCurveTo(x + 10, y - 8, x + 22, y + 8, x + 34, y);
            g.stroke();
        }
    });
    const cityWinT = canvasTex(64, 128, (g, w, h) => {
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        for (let y = 2; y < h; y += 5) for (let x = 2; x < w; x += 5) {
            if (Math.random() < 0.3) {
                g.fillStyle = Math.random() < 0.7 ? '#D3DAE0' : '#cfe3ff';
                g.fillRect(x, y, 2, 3);
            }
        }
    });

    const mPlaster = M({ color: 0xf1ece4, roughness: 0.9, map: noise });
    const mSlab = M({ color: 0xf7f3ee, roughness: 0.7 });
    const mConcrete = M({ color: 0x9c978f, roughness: 0.95, map: noise });
    const mClad = M({ color: 0x4a5e6d, roughness: 0.45, metalness: 0.3 });
    const mGold = M({ color: 0x99a8b3, roughness: 0.35, metalness: 0.8 });
    const mFrame = M({ color: 0x2a2d33, roughness: 0.35, metalness: 0.75 });
    const mRailGlass = M({ color: 0xa9c1d2, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.26, depthWrite: false });
    const mLobbyGlass = M({ color: 0x1b2230, roughness: 0.04, metalness: 0.85, transparent: true, opacity: 0.42 });
    const mLobbyLight = new THREE.MeshBasicMaterial({ color: 0xd3dae0 });
    const mMetal = M({ color: 0xb9bdc3, roughness: 0.4, metalness: 0.8 });
    const mWood = M({ color: 0x54768e, roughness: 0.7 });
    const mTile = M({ color: 0xe9e4dc, roughness: 0.4 });
    const mCarpet = M({ color: 0xd9cfc4, roughness: 1 });
    const mWallIn = M({ color: 0xf5f0ea, roughness: 0.9 });
    const mMarble = M({ color: 0xeeeae4, roughness: 0.25, metalness: 0.05 });
    const mSheet = M({ color: 0xfbfaf8, roughness: 0.9 });
    const mPillow = M({ color: 0xffffff, roughness: 0.9 });
    const mFabric = M({ color: 0x3e5f7a, roughness: 0.95 });
    const mRug = M({ color: 0xffffff, roughness: 1, map: songketT });
    const mGrass = M({ color: 0xffffff, roughness: 1, map: rep(grassT, 40, 40) });
    const mPaver = M({ color: 0xffffff, roughness: 0.85, map: rep(paverT, 8, 8) });
    const mRoad = M({ color: 0xffffff, roughness: 0.9, map: rep(roadT, 14, 1) });
    const mDeck = M({ color: 0xffffff, roughness: 0.75, map: rep(deckT, 5, 3) });
    const mHedge = M({ color: 0x35643a, roughness: 0.95, map: noise });
    const waterMap = rep(waterT, 3, 1.2);
    const mWater = M({ color: 0x5fd0e6, roughness: 0.08, metalness: 0.2, map: waterMap, emissive: new THREE.Color(0x0b6a86), emissiveIntensity: 0.6, transparent: true, opacity: 0.92 });
    const mCity = M({ color: 0x252b3a, roughness: 0.6, metalness: 0.3, emissive: new THREE.Color(0xffffff), emissiveMap: cityWinT, emissiveIntensity: 1 });
    const mCityDark = M({ color: 0x2c3242, roughness: 0.7 });
    const wetMats = [mPaver, mRoad, mDeck, mTile];

    const WST = [
        { e: new THREE.Color(0x2c3a55), i: 0.25, s: 0 },     // vacant
        { e: new THREE.Color(0xc9d5de), i: 2.1, s: 0.72 },    // occupied
        { e: new THREE.Color(0xcfe6ff), i: 1.25, s: 0.3 },    // being serviced
    ];
    // Bed runner colours on the open floor: vacant clean, occupied, dirty.
    const RUN = [new THREE.Color(0x6fbf8e), new THREE.Color(0x7f9aae), new THREE.Color(0xb5c3ce)];

    // ---------- building ----------
    const RW = 0.95, FH = 0.8, D = 2.2, PL = 0.12, PH = 1.7, COLS = 7, LEVELS = 10, FIRST_LABEL = 3;
    const Wd = COLS * RW + 0.4;
    const TB = PL + PH + 0.1;
    const rx = (c) => -Wd / 2 + 0.2 + RW * (c + 0.5);
    const root = new THREE.Group(); scene.add(root);
    const tower = new THREE.Group(); root.add(tower);
    const rooms = [];
    const floors = [];

    // Podium with glass lobby
    const PW = Wd + 5.2, PD = 5.2, PZ = 0.9;
    B(PW + 0.8, PL, PD + 0.8, mConcrete, 0, PL / 2, PZ, root, true, true);
    B(PW, PH, PD, mPlaster, 0, PL + PH / 2, PZ, root, true, true);
    const front = PZ + PD / 2;
    B(PW - 0.6, PH - 0.45, 0.02, mLobbyLight, 0, PL + (PH - 0.45) / 2 + 0.06, front + 0.005, root);
    B(PW - 0.5, PH - 0.35, 0.04, mLobbyGlass, 0, PL + (PH - 0.35) / 2 + 0.05, front + 0.03, root);
    for (let x = -PW / 2 + 0.3; x <= PW / 2 - 0.29; x += 0.62) B(0.035, PH - 0.35, 0.06, mFrame, x, PL + (PH - 0.35) / 2 + 0.05, front + 0.05, root);
    B(PW + 0.1, 0.28, 0.08, mClad, 0, PL + PH - 0.14, front + 0.06, root, true);
    B(PW + 0.1, 0.03, 0.09, mGold, 0, PL + PH - 0.3, front + 0.07, root);
    B(PW + 0.2, 0.1, PD + 0.2, mSlab, 0, PL + PH + 0.05, PZ, root, true, true);

    // Porte-cochère + sign
    const canopyY = PL + 1.15;
    B(4.4, 0.1, 2.2, mSlab, 0, canopyY, front + 1.1, root, true, true);
    B(3.9, 0.01, 1.9, mLobbyLight, 0, canopyY - 0.055, front + 1.1, root);
    B(4.5, 0.24, 0.07, mClad, 0, canopyY, front + 2.22, root, true);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 0.2), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 50, (g, w, h) => {
        g.fillStyle = '#4A5E6D'; g.fillRect(0, 0, w, h); g.fillStyle = '#E9EEF2';
        g.font = '700 34px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('BizNav  GRAND  ·  KUALA  LUMPUR', w / 2, h / 2 + 2);
    }) }));
    sign.position.set(0, canopyY, front + 2.26); root.add(sign);
    [-2, 2].forEach((x) => B(0.1, canopyY, 0.1, mFrame, x, canopyY / 2, front + 2.05, root, true));

    // Tower floors
    for (let f = 1; f <= LEVELS; f++) {
        const fg = new THREE.Group();
        const base = TB + (f - 1) * FH;
        fg.position.y = base;
        fg.userData = { base, f, label: FIRST_LABEL + f - 1 };
        tower.add(fg);
        B(Wd + 0.14, 0.08, D + 0.14, mSlab, 0, 0.04, 0, fg, true, true);
        const body = B(Wd, FH - 0.08, D, mPlaster, 0, 0.08 + (FH - 0.08) / 2, 0, fg, true, true);
        fg.userData.body = body;
        const wy = 0.44;
        for (let c = 0; c < COLS; c++) {
            const x = rx(c);
            const st = Math.random() < 0.34 ? 0 : Math.random() < 0.8 ? 1 : 2;
            const gm = M({ color: 0x0d1119, roughness: 0.1, metalness: 0.35, emissive: WST[st].e.clone(), emissiveIntensity: WST[st].i });
            B(0.74, 0.5, 0.03, gm, x, wy, D / 2 + 0.01, fg);
            B(0.8, 0.035, 0.06, mFrame, x, wy + 0.265, D / 2 + 0.03, fg);
            B(0.8, 0.035, 0.06, mFrame, x, wy - 0.265, D / 2 + 0.03, fg);
            B(0.03, 0.5, 0.05, mFrame, x + 0.12, wy, D / 2 + 0.03, fg);
            B(0.86, 0.04, 0.34, mSlab, x, 0.1, D / 2 + 0.17, fg, true, true);
            B(0.84, 0.22, 0.012, mRailGlass, x, 0.25, D / 2 + 0.335, fg);
            B(0.86, 0.02, 0.03, mFrame, x, 0.36, D / 2 + 0.335, fg);
            B(0.46, 0.38, 0.03, gm, x, wy, -D / 2 - 0.01, fg);
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xb5c3ce, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
            spr.scale.set(1.2, 1.0, 1); spr.position.set(x, wy, D / 2 + 0.3); fg.add(spr);
            rooms.push({ mat: gm, spr, st, target: st, f, c, x, fg });
        }
        for (let c = 0; c <= COLS; c++) B(0.06, FH, 0.4, mClad, -Wd / 2 + 0.2 + RW * c, FH / 2, D / 2 + 0.2, fg, true);
        B(0.02, FH - 0.1, 0.6, mLobbyGlass, Wd / 2 + 0.01, FH / 2, 0, fg);
        B(0.01, FH - 0.2, 0.3, mLobbyLight, Wd / 2 + 0.005, FH / 2, 0, fg);
        floors.push(fg);
    }

    // Roof: sky bar, crown fins and illuminated name
    const rg = new THREE.Group();
    rg.position.y = TB + LEVELS * FH;
    rg.userData = { base: rg.position.y, f: LEVELS + 1 };
    tower.add(rg);
    B(Wd + 0.14, 0.1, D + 0.14, mSlab, 0, 0.05, 0, rg, true, true);
    B(Wd + 0.14, 0.22, 0.05, mRailGlass, 0, 0.21, D / 2 + 0.05, rg);
    const barLight = new THREE.MeshBasicMaterial({ color: 0xd3dae0 });
    B(2.6, 0.55, 1.5, mLobbyGlass, -1.6, 0.38, -0.2, rg, true);
    B(2.5, 0.45, 1.4, barLight, -1.6, 0.36, -0.2, rg);
    B(2.9, 0.06, 1.8, mClad, -1.6, 0.68, -0.2, rg, true);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 20), M({ color: 0x3c3f45, roughness: 0.6 }));
    tank.position.set(Wd / 2 - 0.8, 0.35, -0.4); tank.castShadow = true; rg.add(tank);
    for (let i = 0; i < 3; i++) B(0.3, 0.2, 0.25, mMetal, 1 + i * 0.42, 0.2, -0.6, rg, true);
    for (let i = 0; i <= 8; i++) {
        const x = -Wd / 2 + (i / 8) * Wd;
        const h = 0.9 + Math.sin((i / 8) * Math.PI) * 0.8;
        B(0.06, h, 0.5, mClad, x, h / 2 + 0.1, D / 2 - 0.2, rg, true);
    }
    const crownSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.36), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 116, (g, w, h) => {
        g.clearRect(0, 0, w, h); g.fillStyle = '#E9EEF2';
        g.font = '700 86px "Work Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('PALM GRAND', w / 2, h / 2 + 4);
    }) }));
    crownSign.position.set(0, 0.62, D / 2 + 0.07); rg.add(crownSign);
    floors.push(rg);

    // Sky pool deck on the podium roof
    const deckY = PL + PH + 0.1;
    B(PW - 0.4, 0.02, PD - 0.4, mDeck, 0, deckY + 0.01, PZ, root, false, true);
    const poolX = 3.6, poolZ = front - 1.45, poolW = 3.8, poolD = 1.1;
    B(poolW + 0.24, 0.08, poolD + 0.24, mTile, poolX, deckY + 0.04, poolZ, root, false, true);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), mWater);
    water.rotation.x = -Math.PI / 2; water.position.set(poolX, deckY + 0.085, poolZ); root.add(water);
    const poolGlow = new THREE.PointLight(0x5fd8ff, 0, 5, 2); poolGlow.position.set(poolX, deckY + 0.5, poolZ); root.add(poolGlow);
    B(PW, 0.25, 0.015, mRailGlass, 0, deckY + 0.13, front - 0.02, root);
    const lounger = (x, z) => {
        B(0.2, 0.04, 0.5, mSlab, x, deckY + 0.08, z, root, true);
        const back = B(0.2, 0.03, 0.2, mSlab, x, deckY + 0.14, z - 0.28, root, true);
        back.rotation.x = 0.7;
    };
    const umbrellaMat = M({ color: 0xf2e6d0, roughness: 0.9, side: THREE.DoubleSide });
    const umbrella = (x, z) => {
        B(0.025, 0.55, 0.025, mFrame, x, deckY + 0.3, z, root, true);
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.14, 8, 1, true), umbrellaMat);
        top.position.set(x, deckY + 0.6, z); top.castShadow = true; root.add(top);
    };
    for (let i = 0; i < 5; i++) lounger(poolX - 1.6 + i * 0.8, front - 0.45);
    [poolX - 1.2, poolX + 0.4, poolX + 2].forEach((x) => umbrella(x, front - 0.5));
    // Pergola + sky garden on the west half of the deck
    for (let i = 0; i < 4; i++) B(0.05, 0.6, 0.05, mWood, -5 + i * 1.1, deckY + 0.3, front - 0.6, root, true);
    for (let i = 0; i < 9; i++) B(0.05, 0.05, 1.2, mWood, -5 + i * 0.42, deckY + 0.62, front - 1.0, root, true);
    B(3.4, 0.05, 0.05, mWood, -3.35, deckY + 0.62, front - 0.6, root, true);
    B(2.4, 0.2, 0.6, mHedge, -3.6, deckY + 0.1, front - 1.7, root, true);

    // ---------- target floor cut-away interior ----------
    const TFi = 7, FOCUS_C = 3;
    const tf = floors[TFi - 1];
    const tfLabel = tf.userData.label;
    const tBodyMat = mPlaster.clone(); tf.userData.body.material = tBodyMat;
    const tRooms = rooms.filter((r) => r.f === TFi);
    tRooms.forEach((r) => { r.mat.transparent = true; });
    const intr = new THREE.Group(); intr.visible = false; tf.add(intr);
    const zc = -D / 2 + 0.55;
    B(Wd - 0.08, 0.02, D - 0.08, mCarpet, 0, 0.09, 0, intr, false, true);
    B(Wd - 0.3, 0.5, 0.04, mWallIn, 0, 0.35, zc, intr, true, true);
    for (let c = 0; c <= COLS; c++) B(0.04, 0.5, D / 2 - zc, mWallIn, -Wd / 2 + 0.2 + RW * c, 0.35, (D / 2 + zc) / 2, intr, true, true);
    B(Wd, 0.16, 0.05, mPlaster, 0, 0.16, D / 2 - 0.025, intr, true);
    B(Wd, 0.16, 0.05, mPlaster, 0, 0.16, -D / 2 + 0.025, intr, true);
    B(0.05, 0.16, D, mPlaster, -Wd / 2 + 0.025, 0.16, 0, intr, true);
    B(0.05, 0.16, D, mPlaster, Wd / 2 - 0.025, 0.16, 0, intr, true);
    const runners = [];
    const roomLabels = [];
    const lampSpritesIn = [];
    let focus = null;
    for (let c = 0; c < COLS; c++) {
        const x = rx(c);
        const st = c === FOCUS_C ? 0 : Math.random() < 0.5 ? 1 : Math.random() < 0.55 ? 0 : 2;
        B(0.4, 0.46, 0.46, mMarble, x - 0.26, 0.32, zc + 0.25, intr, true);
        B(0.5, 0.004, 0.52, mRug, x - 0.12, 0.1, 0.45, intr, false, true);
        B(0.03, 0.2, 0.48, mClad, x - 0.455, 0.26, 0.45, intr, true);
        B(0.5, 0.07, 0.46, mWood, x - 0.2, 0.155, 0.45, intr, true);
        B(0.48, 0.05, 0.42, mSheet, x - 0.19, 0.215, 0.45, intr, true);
        const rm = M({ color: RUN[st].clone(), roughness: 0.8 });
        B(0.1, 0.012, 0.42, rm, x - 0.02, 0.245, 0.45, intr);
        [-0.1, 0.1].forEach((dz) => {
            const p = B(0.07, 0.035, 0.15, mPillow, x - 0.4, 0.255, 0.45 + dz, intr);
            if (st === 2) p.rotation.y = 0.5;
        });
        [-0.28, 0.28].forEach((dz) => {
            B(0.08, 0.1, 0.08, mWood, x - 0.42, 0.14, 0.45 + dz, intr, true);
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xd3dae0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
            s.scale.set(0.28, 0.28, 1); s.position.set(x - 0.42, 0.27, 0.45 + dz); intr.add(s);
            lampSpritesIn.push({ s, c });
        });
        B(0.12, 0.03, 0.36, mWood, x + 0.4, 0.3, 0.35, intr, true);
        B(0.015, 0.14, 0.24, mFrame, x + 0.465, 0.42, 0.35, intr);
        B(0.1, 0.1, 0.1, mClad, x + 0.3, 0.16, 0.35, intr, true);
        B(0.16, 0.1, 0.16, mFabric, x + 0.25, 0.16, 0.9, intr, true);
        B(0.16, 0.12, 0.03, mFabric, x + 0.25, 0.24, 0.99, intr, true);
        runners.push({ c, st, target: st, mat: rm });
        const room = tRooms[c];
        room.st = room.target = st === 1 ? 1 : st === 2 ? 2 : 0;
        room.mat.emissive.copy(WST[room.st].e);
        const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(String(tfLabel * 100 + c + 1), c === FOCUS_C ? '#7F9AAE' : 'rgba(20,18,28,.78)', '#ffffff'), transparent: true, depthTest: false, opacity: 0 }));
        lab.scale.set(0.44, 0.19, 1); lab.position.set(x, 0.95, 0.45); lab.renderOrder = 20; intr.add(lab); roomLabels.push(lab);
        if (c === FOCUS_C) focus = { x };
    }
    // Guest's luggage + key card appear on check-in
    const luggage = new THREE.Group(); luggage.position.set(focus.x + 0.14, 0.1, 0.05); luggage.scale.setScalar(0.001); intr.add(luggage);
    B(0.12, 0.16, 0.06, M({ color: 0x7f9aae, roughness: 0.5, metalness: 0.2 }), 0, 0.08, 0, luggage, true);
    B(0.04, 0.04, 0.01, mFrame, 0, 0.18, 0, luggage);
    const keyCard = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('Key card issued', '#15803d', '#ffffff', 420), transparent: true, depthTest: false, opacity: 0 }));
    keyCard.scale.set(0.42, 0.11, 1); keyCard.position.set(focus.x - 0.2, 0.42, 0.62); keyCard.renderOrder = 22; intr.add(keyCard);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 48), new THREE.MeshBasicMaterial({ color: 0xc9d5de, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(focus.x - 0.2, 0.26, 0.45); intr.add(ring);

    const sel = (w, h, d, color) => {
        const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false }));
        l.renderOrder = 15;
        return l;
    };
    const towerH = LEVELS * FH + 1.9;
    const selTower = sel(Wd + 0.5, towerH, D + 1.0, 0xc9d5de); selTower.position.set(0, TB + towerH / 2 - 0.1, 0.25); tower.add(selTower);
    const selFloor = sel(Wd + 0.3, FH + 0.1, D + 0.4, 0xc9d5de); selFloor.position.set(0, FH / 2, 0.05); tf.add(selFloor);
    const selRoom = sel(RW - 0.04, 0.6, D / 2 - zc, 0xe3ecf2); selRoom.position.set(focus.x, 0.38, (D / 2 + zc) / 2); intr.add(selRoom);

    // ---------- site ----------
    const grass = new THREE.Mesh(new THREE.CircleGeometry(90, 64), mGrass);
    grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(PW + 6, 0.03, 8.6), mPaver);
    plaza.position.set(0, 0.015, front + 3.4); plaza.receiveShadow = true; scene.add(plaza);
    const road = new THREE.Mesh(new THREE.BoxGeometry(120, 0.02, 2.6), mRoad); road.position.set(0, 0.012, front + 9.2); road.receiveShadow = true; scene.add(road);
    B(120, 0.06, 0.5, mConcrete, 0, 0.03, front + 7.65, scene, false, true);
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 32), mTile);
    planter.position.set(0, 0.13, front + 4.3); planter.castShadow = planter.receiveShadow = true; scene.add(planter);
    const planterSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.02, 32), mHedge);
    planterSoil.position.set(0, 0.26, front + 4.3); scene.add(planterSoil);
    [[-7.2, front + 1.5, 0.35, 3.5], [7.2, front + 1.5, 0.35, 3.5], [-PW / 2 - 1.2, PZ, 0.35, 5], [PW / 2 + 1.2, PZ, 0.35, 5]]
        .forEach(([x, z, w, d]) => B(w, 0.34, d, mHedge, x, 0.17, z, scene, true, true));

    const palm = makePalmFactory(THREE, kit);
    [[-8.2, front + 3.2, 1.25], [-9.4, front - 1.2, 1.4], [8.2, front + 3.4, 1.3], [9.3, front - 1.6, 1.2],
        [-4.6, front + 6.6, 1.05], [4.6, front + 6.6, 1.1], [-10.5, -4.5, 1.55], [10.6, -4.8, 1.45], [0, front + 4.3, 0.8],
        [-12, front + 3, 1.3], [12.4, front + 2.6, 1.25]].forEach(([x, z, s]) => palm(scene, x, 0, z, s));
    palm(root, -5.2, deckY, front - 1.7, 0.55, 0.15);
    palm(root, -2.1, deckY, front - 1.8, 0.5, 0.12);

    const lampSprites = [];
    const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xd3dae0), emissiveIntensity: 2 });
    [-6.2, -3.4, 3.4, 6.2].forEach((x) => {
        const g = new THREE.Group(); g.position.set(x, 0, front + 7.2); scene.add(g);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.3, 8), mFrame); pole.position.y = 0.65; pole.castShadow = true; g.add(pole);
        B(0.16, 0.05, 0.16, lampHeadMat, 0, 1.32, 0, g);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xd3dae0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        s.scale.set(1.1, 1.1, 1); s.position.y = 1.3; g.add(s); lampSprites.push(s);
    });
    const car = (x, z, color, rot, taxi = false) => {
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
        const bm = M({ color, roughness: 0.3, metalness: 0.6 });
        B(1.0, 0.22, 0.46, bm, 0, 0.2, 0, g, true);
        B(0.56, 0.18, 0.42, M({ color: 0x1a1f28, roughness: 0.1, metalness: 0.8 }), -0.05, 0.39, 0, g, true);
        if (taxi) B(0.18, 0.06, 0.1, new THREE.MeshBasicMaterial({ color: 0xe9eef2 }), -0.05, 0.51, 0, g);
        const wg = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12);
        [[-0.32, 0.23], [0.32, 0.23], [-0.32, -0.23], [0.32, -0.23]].forEach(([wx, wz]) => {
            const w = new THREE.Mesh(wg, mFrame); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.09, wz); g.add(w);
        });
    };
    car(-0.8, front + 1.4, 0x54768e, 0, true);
    car(3.2, front + 9.6, 0xd8d8d8, Math.PI);
    car(-5.6, front + 8.8, 0x7f9aae, 0);
    car(8.6, front + 8.8, 0x33415a, 0);

    // ---------- Kuala Lumpur skyline ----------
    const city = new THREE.Group(); scene.add(city);
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 34; i++) {
        const x = rnd(-60, 60);
        if (Math.abs(x + 18) < 5 || Math.abs(x - 22) < 3) continue;
        const h = rnd(4, 17), w = rnd(2, 4.5), d = rnd(2, 4);
        const mat = mCity.clone();
        mat.emissiveMap = rep(cityWinT, w / 3.5, h / 7);
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, h / 2, rnd(-70, -42));
        city.add(m);
    }
    const cityMats = city.children.map((m) => m.material);
    // Twin towers, inspired by the city's iconic skyline
    const twinMat = mCity.clone(); twinMat.emissiveMap = rep(cityWinT, 2, 8); cityMats.push(twinMat);
    const tiers = [[1.35, 9], [1.2, 3.2], [1.05, 2.4], [0.9, 1.8], [0.72, 1.3], [0.52, 0.9]];
    const twin = (tx) => {
        let y = 0;
        tiers.forEach(([r, h]) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 16), twinMat);
            m.position.set(tx, y + h / 2, -52); city.add(m); y += h;
        });
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 4.2, 8), mMetal);
        spire.position.set(tx, y + 2.1, -52); city.add(spire);
    };
    twin(-20); twin(-16);
    B(4, 0.35, 0.6, mCityDark, -18, 11.5, -52, city);
    // Telecom tower silhouette
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 15, 12), mCityDark); shaft.position.set(22, 7.5, -58); city.add(shaft);
    const podMat = mCity.clone(); podMat.emissiveMap = rep(cityWinT, 4, 1); cityMats.push(podMat);
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 10), podMat); pod.scale.y = 0.55; pod.position.set(22, 14.6, -58); city.add(pod);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 5, 8), mMetal); antenna.position.set(22, 17.8, -58); city.add(antenna);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0x7f9aae, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    beacon.scale.set(1.4, 1.4, 1); beacon.position.set(22, 20.4, -58); city.add(beacon);

    // ---------- monsoon rain ----------
    const DROPS = 2600;
    const rainPos = new Float32Array(DROPS * 6);
    const rainVel = new Float32Array(DROPS);
    const resetDrop = (i, top) => {
        const x = rnd(-22, 22), z = rnd(-14, 16), y = top ? rnd(14, 26) : rnd(0, 26);
        rainPos.set([x, y, z, x + 0.04, y - 0.38, z], i * 6);
        rainVel[i] = rnd(15, 22);
    };
    for (let i = 0; i < DROPS; i++) resetDrop(i, false);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xcfe0f0, transparent: true, opacity: 0, depthWrite: false });
    const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);

    // ---------- camera keyframes (target, distance, azimuth, elevation) ----------
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const baseY = tf.userData.base;
    const K = [
        { t: V(0, 4.4, -1.2), d: 34, a: 0.58, e: 0.2 },
        { t: V(0, 5.6, 0.4), d: 22, a: 0.3, e: 0.13 },
        { t: V(0, baseY + 0.6, 0), d: 15, a: 0.2, e: 0.42 },
        { t: V(0, baseY + 0.1, 0.25), d: 10.5, a: 0.04, e: 1.02 },
        { t: V(focus.x, baseY + 0.2, 0.35), d: 4.6, a: 0.38, e: 0.9 },
        { t: V(focus.x - 0.05, baseY + 0.22, 0.3), d: 4.3, a: 0.55, e: 0.82 },
    ];
    const cur = { t: V(0, 0, 0), d: 0, a: 0, e: 0 };
    const camPos = V(0, 0, 0), camLook = V(0, 0, 0), wantPos = V(0, 0, 0), wantLook = V(0, 0, 0);

    let mode = null;
    function setMode(m) {
        const P = MODES[m] || MODES.Day;
        mode = P;
        scene.background = P.sky; scene.environment = P.env; scene.fog = new THREE.Fog(P.fog, P.fogN, P.fogF);
        hemi.color.set(P.hemi[0]); hemi.groundColor.set(P.hemi[1]); hemi.intensity = P.hemi[2];
        sun.color.set(P.sun[0]); sun.intensity = P.sun[1]; sun.position.set(...P.sun[2]);
        fill.color.set(P.fill[0]); fill.intensity = P.fill[1];
        mLobbyLight.color.set(P.lobby); barLight.color.set(P.lobby);
        renderer.toneMappingExposure = P.exposure;
        lampHeadMat.emissiveIntensity = P.lamps * 2.2;
        cityMats.forEach((cm) => { cm.emissiveIntensity = P.city; cm.color.set(P.cityC); });
        mCityDark.color.set(P.cityC).multiplyScalar(1.1);
        mWater.emissiveIntensity = 0.3 + P.pool * 0.7;
        poolGlow.intensity = P.pool * 1.6;
        wetMats.forEach((wm) => { wm.roughness = P.wet ? 0.28 : wm === mTile ? 0.4 : 0.85; wm.metalness = P.wet ? 0.25 : 0; });
        scene.traverse((o) => {
            if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = o.material.userData.noEnv ? 0.12 : P.envI;
        });
    }
    setMode(opts.mode || 'Day');

    let active = true, alive = true;
    let tp = 0, p = 0, ambient = opts.ambient !== false;
    let hOff = opts.heroOffset ?? 0, sOff = opts.stageOffset ?? 0;
    let mx = 0, my = 0, tmx = 0, tmy = 0;
    let rainK = 0, flash = 0, nextFlash = 4;
    const onMove = (e) => { tmx = (e.clientX / window.innerWidth) * 2 - 1; tmy = (e.clientY / window.innerHeight) * 2 - 1; };
    window.addEventListener('pointermove', onMove, { passive: true });
    const tick = setInterval(() => {
        if (!ambient || p > 0.08) return;
        const r = rooms[(Math.random() * rooms.length) | 0];
        if (r.f === TFi) return;
        r.target = (r.target + 1) % 3;
    }, 700);
    const ro = new ResizeObserver(() => {
        W = el.clientWidth; H = el.clientHeight;
        if (!W || !H) return;
        renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const v3 = V(0, 0, 0);
    const proj = (obj, x, y, z) => {
        v3.set(x, y, z); obj.localToWorld(v3); v3.project(camera);
        return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, vis: v3.z > -1 && v3.z < 1 };
    };
    const lerpK = (k, s) => { cur.t.lerp(k.t, s); cur.d += (k.d - cur.d) * s; cur.a += (k.a - cur.a) * s; cur.e += (k.e - cur.e) * s; };
    const clock = new THREE.Clock();
    let first = true;

    (function loop() {
        if (!alive) return;
        requestAnimationFrame(loop);
        if (!active) { clock.getDelta(); return; }
        const dt = Math.min(clock.getDelta(), 0.05), T = clock.elapsedTime;
        p += (tp - p) * (first ? 1 : 0.09);
        mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
        const s1 = smooth(0.1, 0.28, p), s2 = smooth(0.3, 0.48, p), s3 = smooth(0.5, 0.66, p), s4 = smooth(0.7, 0.86, p), s5 = smooth(0.88, 0.97, p);

        floors.forEach((fg) => {
            const k = fg.userData.f - TFi;
            if (k > 0) { fg.position.y = fg.userData.base + s2 * (3.6 + k * 0.55); fg.position.z = -s3 * 0.6 * k; }
        });
        tBodyMat.transparent = s3 > 0.001; tBodyMat.opacity = 1 - s3; tBodyMat.depthWrite = s3 < 0.5;
        tf.userData.body.visible = s3 < 0.995;
        intr.visible = s2 > 0.2;
        selTower.material.opacity = s1 * (1 - s2) * 0.9;
        selFloor.material.opacity = s2 * (1 - s3 * 0.7) * (1 - s4) * 0.9;
        selRoom.material.opacity = s4 * (0.65 + 0.35 * Math.sin(T * 3)) * (1 - s5 * 0.6);
        roomLabels.forEach((l, i) => { l.material.opacity = s3 * (1 - s5) * (i === FOCUS_C ? 1 : 1 - s4 * 0.75); });

        // Guest check-in: runner turns plum, lamps on, luggage + key card appear
        const checkedIn = s5 > 0.45;
        runners[FOCUS_C].target = checkedIn ? 1 : 0;
        runners.forEach((r) => { r.mat.color.lerp(RUN[r.target], 0.12); });
        tRooms[FOCUS_C].target = checkedIn ? 1 : 0;
        const ls = luggage.scale.x + ((checkedIn ? 1 : 0.001) - luggage.scale.x) * 0.12;
        luggage.scale.setScalar(ls);
        keyCard.material.opacity += ((checkedIn ? 1 : 0) - keyCard.material.opacity) * 0.1;
        keyCard.position.y = 0.42 + Math.sin(T * 2) * 0.015;
        ring.material.opacity = s4 * (0.5 + 0.5 * Math.sin(T * 4)) * (1 - s5 * 0.5);
        const rs = 1 + ((T * 0.9) % 1) * 0.6 * s4; ring.scale.set(rs, rs, rs);
        lampSpritesIn.forEach(({ s, c }) => {
            const on = runners[c].target === 1 ? 0.9 : 0;
            s.material.opacity += (on * s3 - s.material.opacity) * 0.1;
        });

        const gk = mode.glow;
        rooms.forEach((r) => {
            const S = WST[r.target];
            r.mat.emissive.lerp(S.e, 0.07);
            const dim = r.f !== TFi ? 1 - s2 * 0.45 : 1;
            const want = S.i * (gk * 0.85 + 0.15) * dim;
            r.mat.emissiveIntensity += (want - r.mat.emissiveIntensity) * 0.08;
            let so = S.s * gk * dim;
            if (r.f === TFi) { r.mat.opacity = 1 - s3; so *= 1 - s3; }
            r.spr.material.opacity += (so - r.spr.material.opacity) * 0.08;
        });
        lampSprites.forEach((s) => { s.material.opacity = mode.lamps * 0.85; });
        beacon.material.opacity = (0.5 + 0.5 * Math.sin(T * 3)) * Math.max(0.25, mode.city);
        waterMap.offset.x = (T * 0.02) % 1; waterMap.offset.y = Math.sin(T * 0.4) * 0.03;

        // Rain + lightning
        rainK += (mode.rain - rainK) * 0.05;
        rain.visible = rainK > 0.01;
        if (rain.visible) {
            rainMat.opacity = rainK * 0.5;
            for (let i = 0; i < DROPS; i++) {
                const o = i * 6, dy = rainVel[i] * dt;
                rainPos[o + 1] -= dy; rainPos[o + 4] -= dy;
                if (rainPos[o + 4] < 0) resetDrop(i, true);
            }
            rainGeo.attributes.position.needsUpdate = true;
            if (T > nextFlash) { flash = 1; nextFlash = T + 5 + Math.random() * 8; }
        }
        flash *= 0.86;
        hemi.intensity = mode.hemi[2] + flash * rainK * 2.4;

        cur.t.copy(K[0].t); cur.d = K[0].d; cur.a = K[0].a; cur.e = K[0].e;
        lerpK(K[1], s1); lerpK(K[2], s2); lerpK(K[3], s3); lerpK(K[4], s4); lerpK(K[5], s5);
        const amb = ambient ? Math.sin(T * 0.11) * 0.3 * (1 - s1) : 0;
        const par = 1 - s4 * 0.6;
        const a = cur.a + amb + mx * 0.12 * par, e = Math.max(0.08, cur.e - my * 0.05 * par);
        wantLook.copy(cur.t);
        wantPos.set(cur.t.x + cur.d * Math.sin(a) * Math.cos(e), cur.t.y + cur.d * Math.sin(e), cur.t.z + cur.d * Math.cos(a) * Math.cos(e));
        if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
        camPos.lerp(wantPos, 0.085); camLook.lerp(wantLook, 0.085);
        camera.position.copy(camPos); camera.lookAt(camLook);
        camera.filmOffset = (hOff + (sOff - hOff) * s1) * (1 - s4 * 0.35);
        camera.updateProjectionMatrix();

        renderer.render(scene, camera);
        if (opts.onFrame) {
            opts.onFrame({
                tower: proj(tower, 0, TB + LEVELS * FH + 1.9, D / 2),
                floor: proj(tf, Wd / 2 + 0.15, FH * 0.55, D / 2 + 0.15),
                room: proj(intr, focus.x, 1.1, 0.45),
                guest: proj(intr, focus.x + 0.14, 0.3, 0.05),
            });
        }
    })();
    if (opts.onReady) opts.onReady();

    return {
        scene,
        setProgress(v) { tp = Math.min(1, Math.max(0, v)); },
        setMode,
        setAmbient(b) { ambient = b; },
        setOffsets(h, s) { hOff = h; sOff = s; },
        setActive(b) { active = !!b; },
        dispose() {
            alive = false; clearInterval(tick); ro.disconnect();
            window.removeEventListener('pointermove', onMove);
            renderer.dispose(); pmrem.dispose(); el.innerHTML = '';
        },
    };
}

// ---------------------------------------------------------------------------
// Room-type viewer: drag-to-orbit diorama
// ---------------------------------------------------------------------------
export async function mountRoom(el, opts = {}) {
    const THREE = await loadThree();
    const kit = makeKit(THREE);
    const { canvasTex, rep, glowT, noise, M, B, songketT, batikT, cityViewT } = kit;

    let W = el.clientWidth || 600, H = el.clientHeight || 400;
    const renderer = createRenderer(THREE, el, { alpha: true });
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: kit.makeSky([[0, '#2F3C45'], [0.6, '#A6B0B8'], [1, '#f4e6d6']], false) })));
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;

    scene.add(new THREE.HemisphereLight(0xfff4e8, 0x30283a, 0.85));
    const key = new THREE.DirectionalLight(0xfff1e0, 1.7);
    key.position.set(4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fb6ff, 0.5); rim.position.set(-5, 3, -4); scene.add(rim);

    const woodT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#7F9AAE'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 32) {
            g.fillStyle = `rgba(41,54,64,${(0.1 + Math.random() * 0.12).toFixed(2)})`; g.fillRect(0, y, w, 2);
            for (let i = 0; i < 20; i++) {
                g.fillStyle = `rgba(233,238,242,${(Math.random() * 0.08).toFixed(2)})`;
                g.fillRect(Math.random() * w, y + 4 + Math.random() * 24, 40 + Math.random() * 60, 1.5);
            }
        }
    });
    const mFloor = M({ color: 0xffffff, roughness: 0.6, map: rep(woodT, 2, 2) });
    const mWall = M({ color: 0xf2ebe2, roughness: 0.92, map: noise });
    const mAccent = M({ color: 0x4a5e6d, roughness: 0.55 });
    const mPlinth = M({ color: 0x1f252a, roughness: 0.5, metalness: 0.2 });
    const mTeak = M({ color: 0x54768e, roughness: 0.6 });
    const mSheet = M({ color: 0xfbfaf8, roughness: 0.9 });
    const mPillow = M({ color: 0xffffff, roughness: 0.9 });
    const mRunner = M({ color: 0x7f9aae, roughness: 0.7 });
    const mFabric = M({ color: 0x3e5f7a, roughness: 0.95 });
    const mSofa = M({ color: 0xcdbfae, roughness: 0.95 });
    const mMarble = M({ color: 0xf1ede8, roughness: 0.22 });
    const mMetal = M({ color: 0x8e939a, roughness: 0.3, metalness: 0.9 });
    const mBlack = M({ color: 0x15171c, roughness: 0.25, metalness: 0.4 });
    const mGlass = M({ color: 0xbcd4e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false });
    const mWater = M({ color: 0x8fd6e6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.8 });
    const mShade = new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: new THREE.Color(0xd3dae0), emissiveIntensity: 1.2, roughness: 0.8 });
    const mView = new THREE.MeshBasicMaterial({ map: cityViewT });
    const mBatik = new THREE.MeshStandardMaterial({ map: batikT, roughness: 0.7 });
    const mRug = new THREE.MeshStandardMaterial({ map: songketT, roughness: 1 });
    const mLeaf = new THREE.MeshLambertMaterial({ color: 0x2f6b34, side: THREE.DoubleSide, flatShading: true });
    const mPot = M({ color: 0xd8cfc2, roughness: 0.8 });

    const lamp = (parent, x, z, h = 0.5) => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 12), mMetal);
        base.position.set(x, h / 2, z); parent.add(base);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.2, 20, 1, true), mShade);
        shade.position.set(x, h + 0.1, z); parent.add(shade);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xd3dae0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
        glow.scale.set(0.9, 0.9, 1); glow.position.set(x, h + 0.1, z); parent.add(glow);
        const pl = new THREE.PointLight(0xc9d5de, 0.8, 3, 2); pl.position.set(x, h + 0.15, z); parent.add(pl);
    };
    const plant = (parent, x, z) => {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 16), mPot);
        pot.position.set(x, 0.15, z); pot.castShadow = true; parent.add(pot);
        for (let i = 0; i < 7; i++) {
            const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.6), mLeaf);
            leaf.position.set(x, 0.55, z);
            leaf.rotation.set(0.3 + Math.random() * 0.4, (i / 7) * Math.PI * 2, 0);
            leaf.translateY(0.1); parent.add(leaf);
        }
    };
    // Room shell: floor on a plinth, back wall with a city-view window, left wall with batik art.
    const shell = (g, w, d) => {
        B(w + 0.3, 0.16, d + 0.3, mPlinth, 0, -0.08, 0, g, false, true);
        const floor = B(w, 0.04, d, mFloor, 0, 0.02, 0, g, false, true);
        floor.material = mFloor.clone(); floor.material.map = rep(woodT, w / 2, d / 2);
        const wh = 2.2, wz = -d / 2 - 0.05, winW = Math.min(2.2, w * 0.45), winX = w * 0.12;
        const leftW = winX - winW / 2 + w / 2, rightW = w / 2 - (winX + winW / 2);
        B(leftW, wh, 0.1, mWall, -w / 2 + leftW / 2, wh / 2, wz, g, true, true);
        B(rightW, wh, 0.1, mWall, w / 2 - rightW / 2, wh / 2, wz, g, true, true);
        B(winW, 0.55, 0.1, mWall, winX, 0.275, wz, g, true, true);
        B(winW, 0.3, 0.1, mWall, winX, wh - 0.15, wz, g, true, true);
        const view = new THREE.Mesh(new THREE.PlaneGeometry(winW, wh - 0.85), mView);
        view.position.set(winX, 0.55 + (wh - 0.85) / 2, wz - 0.03); g.add(view);
        B(winW, 0.04, 0.14, mBlack, winX, 0.55, wz + 0.02, g);
        B(0.04, wh - 0.85, 0.12, mBlack, winX, 0.55 + (wh - 0.85) / 2, wz + 0.02, g);
        B(0.1, wh, d + 0.1, mWall, -w / 2 - 0.05, wh / 2, 0, g, true, true);
        B(0.02, 0.06, d, mAccent, -w / 2 + 0.01, 0.03, 0, g);
        return { wz, winX, wh };
    };
    const kingBed = (g, x, z, rot = 0) => {
        const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rot; g.add(b);
        B(0.08, 1.0, 1.9, mAccent, -0.8, 0.5, 0, b, true);
        B(1.5, 0.28, 1.7, mTeak, 0, 0.14, 0, b, true, true);
        B(1.46, 0.2, 1.64, mSheet, 0.02, 0.38, 0, b, true);
        B(0.5, 0.03, 1.64, mRunner, 0.45, 0.5, 0, b);
        [-0.45, -0.15, 0.15, 0.45].forEach((dz, i) => {
            const pl = B(0.26, 0.12, 0.34, mPillow, -0.58 + (i % 2) * 0.08, 0.54, dz, b, true);
            pl.rotation.z = 0.25;
        });
        return b;
    };
    const singleBed = (g, x, z) => {
        const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b);
        B(0.08, 0.9, 0.95, mAccent, -0.8, 0.45, 0, b, true);
        B(1.5, 0.28, 0.85, mTeak, 0, 0.14, 0, b, true, true);
        B(1.46, 0.2, 0.8, mSheet, 0.02, 0.38, 0, b, true);
        B(0.45, 0.03, 0.8, mRunner, 0.45, 0.5, 0, b);
        const pl = B(0.26, 0.12, 0.5, mPillow, -0.58, 0.54, 0, b, true); pl.rotation.z = 0.25;
        return b;
    };
    const nightstand = (g, x, z) => { B(0.4, 0.45, 0.4, mTeak, x, 0.225, z, g, true, true); lamp(g, x, z, 0.62); };
    const deskSet = (g, x, z) => {
        B(1.1, 0.05, 0.5, mTeak, x, 0.74, z, g, true);
        [[-0.5, -0.2], [0.5, -0.2], [-0.5, 0.2], [0.5, 0.2]].forEach(([dx, dz]) => B(0.04, 0.72, 0.04, mMetal, x + dx, 0.36, z + dz, g));
        B(0.45, 0.05, 0.45, mFabric, x, 0.46, z + 0.45, g, true);
        B(0.45, 0.45, 0.05, mFabric, x, 0.7, z + 0.67, g, true);
        B(0.04, 0.44, 0.04, mMetal, x, 0.22, z + 0.45, g);
        lamp(g, x + 0.38, z - 0.05, 0.78);
    };
    const tvConsole = (g, x, z, rot = 0) => {
        const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = rot; g.add(t);
        B(0.45, 0.5, 1.4, mTeak, 0, 0.25, 0, t, true, true);
        B(0.06, 0.62, 1.1, mBlack, -0.05, 0.9, 0, t, true);
    };
    const armchair = (g, x, z, rot = 0) => {
        const a = new THREE.Group(); a.position.set(x, 0, z); a.rotation.y = rot; g.add(a);
        B(0.7, 0.35, 0.7, mFabric, 0, 0.25, 0, a, true, true);
        B(0.7, 0.5, 0.15, mFabric, 0, 0.55, -0.3, a, true);
        B(0.12, 0.25, 0.7, mFabric, -0.32, 0.5, 0, a, true);
        B(0.12, 0.25, 0.7, mFabric, 0.32, 0.5, 0, a, true);
    };
    const coffeeTable = (g, x, z, r = 0.3) => {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 28), mMarble);
        top.position.set(x, 0.42, z); top.castShadow = true; g.add(top);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.4, 12), mMetal);
        leg.position.set(x, 0.2, z); g.add(leg);
    };
    const shower = (g, x, z) => {
        B(1.0, 0.06, 0.9, mMarble, x, 0.05, z, g, false, true);
        B(1.0, 2.0, 0.02, mGlass, x, 1.05, z + 0.45, g);
        B(0.02, 2.0, 0.9, mGlass, x + 0.5, 1.05, z, g);
        B(0.03, 0.03, 0.45, mMetal, x - 0.2, 1.95, z - 0.2, g);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), mMetal);
        head.position.set(x - 0.2, 1.93, z); g.add(head);
    };
    const tub = (g, x, z) => {
        const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.8, 6, 18), mMarble);
        outer.rotation.z = Math.PI / 2; outer.scale.set(1, 1, 0.95); outer.position.set(x, 0.3, z); outer.castShadow = true; g.add(outer);
        const water = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), mWater);
        water.rotation.x = -Math.PI / 2; water.position.set(x, 0.6, z); g.add(water);
        B(0.04, 0.3, 0.04, mMetal, x - 0.62, 0.75, z, g);
    };
    const art = (g, x, y, z, w = 0.9, h = 1.1) => {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mBatik);
        pane.rotation.y = Math.PI / 2; pane.position.set(x, y, z); g.add(pane);
    };
    const rug = (g, x, z, w, d) => {
        const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mRug);
        r.rotation.x = -Math.PI / 2; r.position.set(x, 0.045, z); r.receiveShadow = true; g.add(r);
    };
    const suitcase = (g, x, z) => {
        B(0.6, 0.35, 0.4, mTeak, x, 0.2, z, g, true);
        B(0.45, 0.55, 0.22, mAccent, x, 0.65, z, g, true);
        B(0.1, 0.12, 0.02, mBlack, x, 0.98, z, g);
    };

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const TYPES = {};
    {
        const g = new THREE.Group(); const w = 4.4, d = 3.4;
        const s = shell(g, w, d);
        rug(g, -0.9, 0.2, 2.2, 2.0);
        kingBed(g, -1.3, 0.25);
        nightstand(g, -1.95, -0.85); nightstand(g, -1.95, 1.35);
        art(g, -w / 2 + 0.01, 1.55, 0.25, 1.1, 0.9);
        deskSet(g, 1.55, s.wz + 0.4);
        armchair(g, 0.9, -0.55, -0.6); coffeeTable(g, 0.25, -0.3, 0.25);
        B(0.95, 0.54, 0.04, mBlack, 1.55, 1.5, s.wz + 0.08, g, true);
        shower(g, -1.65, s.wz + 0.55);
        suitcase(g, 1.2, 1.35);
        plant(g, 1.95, 1.4);
        TYPES.deluxe = { g, dist: 8.6, spots: [
            { k: 'bed', p: V(-1.2, 0.9, 0.25) }, { k: 'view', p: V(s.winX, 1.5, s.wz + 0.1) },
            { k: 'shower', p: V(-1.65, 1.6, s.wz + 0.55) }, { k: 'desk', p: V(1.55, 1.1, s.wz + 0.4) },
        ] };
    }
    {
        const g = new THREE.Group(); const w = 4.4, d = 3.4;
        const s = shell(g, w, d);
        rug(g, -0.9, 0.25, 2.2, 2.2);
        singleBed(g, -1.3, -0.35); singleBed(g, -1.3, 0.95);
        nightstand(g, -1.95, 0.3);
        art(g, -w / 2 + 0.01, 1.55, 0.3, 0.8, 0.9);
        deskSet(g, 1.55, s.wz + 0.4);
        armchair(g, 0.95, -0.4, -0.7);
        B(0.95, 0.54, 0.04, mBlack, 1.55, 1.5, s.wz + 0.08, g, true);
        shower(g, -1.65, s.wz + 0.55);
        plant(g, 1.95, 1.45);
        TYPES.twin = { g, dist: 8.6, spots: [
            { k: 'beds', p: V(-1.2, 0.9, 0.3) }, { k: 'view', p: V(s.winX, 1.5, s.wz + 0.1) },
            { k: 'desk', p: V(1.55, 1.1, s.wz + 0.4) }, { k: 'shower', p: V(-1.65, 1.6, s.wz + 0.55) },
        ] };
    }
    {
        const g = new THREE.Group(); const w = 6.2, d = 3.8;
        const s = shell(g, w, d);
        rug(g, -1.8, 0.3, 2.2, 2.2); rug(g, 1.5, 0.5, 2.2, 1.8);
        kingBed(g, -2.2, 0.35);
        nightstand(g, -2.85, -0.75); nightstand(g, -2.85, 1.45);
        art(g, -w / 2 + 0.01, 1.55, 0.35, 1.1, 0.9);
        B(0.12, 1.3, 1.8, mTeak, -0.5, 0.65, -0.95, g, true, true);
        B(0.12, 0.35, 1.8, mTeak, -0.5, 1.95, -0.95, g, true);
        // L-shaped sofa + coffee table
        B(1.9, 0.4, 0.75, mSofa, 1.6, 0.25, 1.25, g, true, true);
        B(1.9, 0.45, 0.18, mSofa, 1.6, 0.6, 1.55, g, true);
        B(0.75, 0.4, 1.1, mSofa, 2.75, 0.25, 0.7, g, true, true);
        B(0.18, 0.45, 1.1, mSofa, 3.05, 0.6, 0.7, g, true);
        coffeeTable(g, 1.5, 0.35, 0.35);
        tvConsole(g, -0.25, 0.8, 0);
        // Dining for four by the window
        const dt = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 32), mTeak);
        dt.position.set(1.4, 0.75, s.wz + 0.9); dt.castShadow = true; g.add(dt);
        B(0.06, 0.72, 0.06, mMetal, 1.4, 0.36, s.wz + 0.9, g);
        [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].forEach(([dx, dz]) => B(0.38, 0.45, 0.38, mFabric, 1.4 + dx, 0.23, s.wz + 0.9 + dz * 0.85, g, true));
        tub(g, 2.55, s.wz + 0.6);
        plant(g, 2.9, 1.6); plant(g, -0.2, s.wz + 0.3);
        TYPES.suite = { g, dist: 10.4, spots: [
            { k: 'bed', p: V(-2.1, 0.9, 0.35) }, { k: 'living', p: V(1.9, 1.0, 1.0) },
            { k: 'tub', p: V(2.55, 0.9, s.wz + 0.6) }, { k: 'dining', p: V(1.4, 1.1, s.wz + 0.9) },
        ] };
    }
    Object.values(TYPES).forEach((t) => {
        t.g.traverse((o) => { if (o.isMesh) { o.castShadow = o.castShadow || false; } });
        t.g.scale.setScalar(0.001); t.g.visible = false; scene.add(t.g);
    });

    let type = TYPES[opts.type] ? opts.type : 'deluxe';
    let dist = TYPES[type].dist, wantDist = dist;
    const setType = (t) => { if (TYPES[t]) { type = t; wantDist = TYPES[t].dist; } };

    // Orbit: drag to rotate, gentle auto-sway otherwise (no wheel zoom, so page scroll is never hijacked).
    // Azimuth is limited to the open front of the diorama so the camera never ends up behind a wall.
    const AZ_MIN = -0.15, AZ_MAX = 1.55, AZ_HOME = 0.72;
    let az = AZ_HOME, el2 = 0.55, taz = az, tel = el2, dragging = false, lastX = 0, lastY = 0, idleT = 0, swayT = 0;
    const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture?.(e.pointerId); };
    const onMoveDrag = (e) => {
        if (!dragging) return;
        taz = Math.min(AZ_MAX, Math.max(AZ_MIN, taz - (e.clientX - lastX) * 0.008));
        tel = Math.min(1.2, Math.max(0.18, tel + (e.clientY - lastY) * 0.005));
        lastX = e.clientX; lastY = e.clientY; idleT = 0; swayT = 0;
    };
    const onUp = () => { dragging = false; };
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMoveDrag, { passive: true });
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
        W = el.clientWidth; H = el.clientHeight;
        if (!W || !H) return;
        renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const v3 = V(0, 0, 0);
    const clock = new THREE.Clock();
    let active = true, alive = true;
    (function loop() {
        if (!alive) return;
        requestAnimationFrame(loop);
        if (!active) { clock.getDelta(); return; }
        const dt = Math.min(clock.getDelta(), 0.05), T = clock.elapsedTime;
        idleT += dt;
        if (!dragging && idleT > 2.5 && !opts.reduceMotion) {
            // Ease back toward home, then sway gently either side of it.
            swayT += dt;
            const sway = AZ_HOME + Math.sin(swayT * 0.35) * 0.45;
            taz += (sway - taz) * Math.min(1, dt * 0.8);
            tel += (0.55 - tel) * Math.min(1, dt * 0.5);
        }
        az += (taz - az) * 0.08; el2 += (tel - el2) * 0.08;
        dist += (wantDist - dist) * 0.06;
        Object.entries(TYPES).forEach(([k, t]) => {
            const want = k === type ? 1 : 0.001;
            const s = t.g.scale.x + (want - t.g.scale.x) * 0.14;
            t.g.scale.setScalar(s);
            t.g.visible = s > 0.01;
            t.g.position.y = (1 - s) * -0.6;
        });
        const target = V(0.1, 0.55, 0);
        camera.position.set(target.x + dist * Math.sin(az) * Math.cos(el2), target.y + dist * Math.sin(el2), target.z + dist * Math.cos(az) * Math.cos(el2));
        camera.lookAt(target);
        renderer.render(scene, camera);
        if (opts.onFrame) {
            const t = TYPES[type];
            opts.onFrame(t.spots.map((s) => {
                v3.copy(s.p); t.g.localToWorld(v3); v3.project(camera);
                return { k: s.k, x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, vis: v3.z < 1 && t.g.scale.x > 0.9 };
            }), T);
        }
    })();
    if (opts.onReady) opts.onReady();

    return {
        setType,
        setActive(b) { active = !!b; },
        dispose() {
            alive = false; ro.disconnect();
            renderer.domElement.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointermove', onMoveDrag);
            window.removeEventListener('pointerup', onUp);
            renderer.dispose(); pmrem.dispose(); el.innerHTML = '';
        },
    };
}
