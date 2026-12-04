// BizNav Salon Management: lightweight 2D (SVG) scenes for the /salon-management page.
// Loaded as a native ES module (NOT part of an Odoo asset bundle). No WebGL, no libraries:
// flat vector illustrations animated by moving a handful of SVG groups.
//
// mountStudio(el, opts)    → { setActive(b), dispose() }
//   A 15 s hero loop: a client walks in, sits under a cape, the stylist cuts, the client walks out
//   restyled. opts.onPhase('walkin' | 'chair' | 'out') fires on each change.
//
// mountLook(el, opts)      → { setLook({ length, shade: { hair, light, deep }, finish }), setActive(b), dispose() }
//   An illustrated portrait whose hair length, shade and finish follow the client's choices.
//
// mountTransform(el, opts) → { setActive(b), dispose() }
//   One before / after card for opts.case ('bronde' | 'glass' | 'bridal') with a drag-to-compare split.
//
// mountFloor(el, opts)     → { units, setBooked(ids), setDisabled(ids), setSelected(id), setActive(b), dispose() }
//   A top-down salon floor plan; opts.onPick(id) fires when a chair is clicked,
//   opts.onFrame({ x, y, vis }) gives the selected chair's position for the page's pin.

const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;

function svgEl(markup) {
    const t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstElementChild;
}

// rAF loop that pauses while the scene is off screen or the tab is hidden.
function runLoop(frame) {
    const st = { alive: true, active: true };
    let last = performance.now(), t = 0;
    (function tick() {
        if (!st.alive) return;
        requestAnimationFrame(tick);
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!st.active || document.hidden) return;
        t += dt;
        frame(t, dt);
    })();
    return st;
}

// ---------------------------------------------------------------------------
// Illustrated portrait (look studio and transformations)
// ---------------------------------------------------------------------------
const SKIN = '#e8b896';
const LEN_END = { short: 250, mid: 318, long: 405 };

// Side outline of the hair from the temple down to the ends, with optional waves and frizz.
function hairSide(side, yEnd, wave, frizz, seed) {
    const pts = [];
    const x0 = side < 0 ? 116 : 284;
    const n = 14;
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        const y = lerp(150, yEnd, f);
        const flare = side * (6 + 26 * Math.pow(f, 1.3)) * (yEnd > 300 ? 1 : 0.55);
        const w = side * Math.sin(f * 9 + seed) * 9 * wave * f;
        const fz = side * (Math.sin(i * 12.9898 + seed * 3) * 0.5 + 0.5) * 12 * frizz * f;
        pts.push([x0 + flare + w + fz, y]);
    }
    return pts;
}
function hairBackPath(len, wave, frizz) {
    const yEnd = LEN_END[len] || LEN_END.mid;
    const L = hairSide(-1, yEnd, wave, frizz, 1.3);
    const R = hairSide(1, yEnd, wave, frizz, 2.1);
    let d = `M${L[0][0]} ${L[0][1]} Q112 58 200 52 Q288 58 ${R[0][0]} ${R[0][1]}`;
    R.slice(1).forEach(([x, y]) => { d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; });
    // Ends: a soft curve (or a ragged edge when frizzy)
    const last = R[R.length - 1], first = L[L.length - 1];
    if (frizz > 0.3) {
        for (let i = 1; i < 12; i++) {
            const x = lerp(last[0], first[0], i / 12);
            d += ` L${x.toFixed(1)} ${(yEnd + (i % 2 ? 14 : -4) * frizz).toFixed(1)}`;
        }
    } else {
        d += ` Q200 ${yEnd + (len === 'short' ? 6 : 18)} ${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
    }
    L.slice(0, -1).reverse().forEach(([x, y]) => { d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; });
    return d + ' Z';
}
// Strand lines inside the hair mass for texture.
function strandLines(len, wave, side) {
    const yEnd = LEN_END[len] || LEN_END.mid;
    let d = '';
    for (let k = 0; k < 5; k++) {
        const x0 = side < 0 ? 128 + k * 5 : 272 - k * 5;
        d += `M${x0} ${120 + k * 6}`;
        for (let i = 1; i <= 8; i++) {
            const f = i / 8;
            const x = x0 + side * (4 + 22 * f) + Math.sin(f * 9 + k) * 7 * wave;
            d += ` L${x.toFixed(1)} ${lerp(120 + k * 6, yEnd - 14, f).toFixed(1)}`;
        }
    }
    return d;
}

// look: { length, finish, shade: { hair, light, deep, patch? }, frizz?, patch?, updo?, smile?, wave? }
function portraitSVG(look, id) {
    const sh = look.shade || {};
    const hair = sh.hair || '#4a2e20', light = sh.light || '#7a4a2e', deep = sh.deep || '#241611';
    const fin = look.finish || 'gloss';
    const wave = look.wave ?? (fin === 'wave' ? 1 : 0);
    const frizz = look.frizz || 0;
    const len = look.length || 'mid';
    const updo = !!look.updo;
    const smile = look.smile ?? 1;
    const g = `bsl2-hg-${id}`;
    const back = updo ? '' : `<path d="${hairBackPath(len, wave, frizz)}" fill="url(#${g})"/>
        <path d="${strandLines(len, wave, -1)} ${strandLines(len, wave, 1)}" fill="none" stroke="${deep}" stroke-opacity=".35" stroke-width="2.2" stroke-linecap="round"/>`;
    const patch = look.patch ? `<path d="M128 170 Q118 240 126 ${LEN_END[len] - 30} L150 ${LEN_END[len] - 26} Q140 230 146 172 Z M262 190 Q276 250 270 ${LEN_END[len] - 40} L250 ${LEN_END[len] - 34} Q258 250 252 196 Z" fill="${sh.patch || '#8a4a22'}" opacity=".85"/>` : '';
    const frizzStrands = frizz > 0.3 ? Array.from({ length: 18 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const y = 100 + (i * 37) % (LEN_END[len] - 110);
        const x = side < 0 ? 104 - (i % 5) * 3 : 296 + (i % 5) * 3;
        return `M${x} ${y} q${side * 14} ${-8 + (i % 3) * 6} ${side * 22} ${4 + (i % 4) * 4}`;
    }).join(' ') : '';
    const gloss = fin === 'gloss' ? .55 : fin === 'wave' ? .3 : .08;
    const bun = updo ? `<circle cx="200" cy="50" r="44" fill="url(#${g})"/><path d="M168 40 Q200 16 232 40" fill="none" stroke="${light}" stroke-width="4" stroke-opacity=".5"/>
        ${[[-34, 30], [-20, 6], [0, -2], [20, 6], [34, 30]].map(([dx, dy], i) => `<circle cx="${200 + dx}" cy="${50 + dy}" r="${i % 2 ? 5 : 7}" fill="${i % 2 ? '#C9D5DE' : '#ffffff'}"/>`).join('')}` : '';
    const fringe = updo
        ? `<path d="M122 150 Q118 76 200 70 Q282 76 278 150 Q262 104 200 96 Q138 104 122 150 Z" fill="url(#${g})"/>`
        : `<path d="M122 158 Q116 74 200 70 Q284 74 280 156 Q264 108 218 100 Q178 106 156 150 Q150 120 122 158 Z" fill="url(#${g})"/>`;
    return `<svg viewBox="0 0 400 420" xmlns="${NS}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${deep}"/><stop offset=".35" stop-color="${hair}"/><stop offset="1" stop-color="${light}"/></linearGradient>
      </defs>
      ${bun}
      ${back}
      ${patch}
      <path d="${frizzStrands}" fill="none" stroke="${hair}" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      <path d="M78 420 Q86 332 200 318 Q314 332 322 420 Z" fill="#1C2633"/>
      <path d="M150 330 Q200 350 250 330" fill="none" stroke="#B5C3CE" stroke-width="5" stroke-linecap="round"/>
      <rect x="178" y="236" width="44" height="92" rx="18" fill="${SKIN}"/>
      <path d="M178 270 Q200 288 222 270 L222 250 L178 250 Z" fill="#c98e6b" opacity=".45"/>
      <ellipse cx="124" cy="176" rx="11" ry="17" fill="${SKIN}"/><ellipse cx="276" cy="176" rx="11" ry="17" fill="${SKIN}"/>
      <path d="M124 160 Q124 82 200 80 Q276 82 276 160 Q276 228 238 260 Q200 286 162 260 Q124 228 124 160 Z" fill="${SKIN}"/>
      <ellipse cx="160" cy="200" rx="16" ry="9" fill="#e8889a" opacity=".35"/><ellipse cx="240" cy="200" rx="16" ry="9" fill="#e8889a" opacity=".35"/>
      <path d="M148 146 Q166 136 184 144 M216 144 Q234 136 252 146" fill="none" stroke="${deep}" stroke-width="5" stroke-linecap="round"/>
      <g class="bsl2-eyes">
        <ellipse cx="166" cy="170" rx="13" ry="9" fill="#fff"/><ellipse cx="234" cy="170" rx="13" ry="9" fill="#fff"/>
        <circle cx="167" cy="170" r="6.5" fill="#3a2418"/><circle cx="233" cy="170" r="6.5" fill="#3a2418"/>
        <circle cx="169" cy="168" r="2" fill="#fff"/><circle cx="235" cy="168" r="2" fill="#fff"/>
        <path d="M152 166 Q166 156 180 166 M220 166 Q234 156 248 166" fill="none" stroke="#1a1210" stroke-width="3" stroke-linecap="round"/>
      </g>
      <path d="M200 176 L194 206 Q200 211 208 206" fill="none" stroke="#c98e6b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M180 226 Q200 ${226 + 10 * smile} 220 226 Q200 ${236 + 6 * smile} 180 226 Z" fill="#5786A8"/>
      ${fringe}
      <path d="M150 96 Q190 80 236 92" fill="none" stroke="#fff" stroke-opacity="${gloss}" stroke-width="7" stroke-linecap="round"/>
      ${updo ? '' : `<path d="M132 180 Q128 ${LEN_END[len] - 60} 136 ${LEN_END[len] - 20}" fill="none" stroke="#fff" stroke-opacity="${gloss * 0.3}" stroke-width="10" stroke-linecap="round"/>`}
    </svg>`;
}

const LOOK_CSS_ID = 'bsl2-style';
function injectCSS() {
    if (document.getElementById(LOOK_CSS_ID)) return;
    const s = document.createElement('style');
    s.id = LOOK_CSS_ID;
    s.textContent = `
    .bsl2-portrait { position: absolute; inset: 0; display: flex; align-items: flex-end; justify-content: center; }
    .bsl2-portrait svg { width: 100%; height: 100%; display: block; }
    .bsl2-portrait .bsl2-eyes { transform-box: fill-box; transform-origin: center; animation: bsl2-blink 4.6s infinite; }
    .bsl2-swap { animation: bsl2-pop .45s ease-out; }
    @keyframes bsl2-blink { 0%, 94%, 100% { transform: scaleY(1); } 96% { transform: scaleY(.08); } }
    @keyframes bsl2-pop { from { opacity: .3; transform: scale(.97); } to { opacity: 1; transform: none; } }
    .bsl2-tf { position: absolute; inset: 0; overflow: hidden; touch-action: pan-y; cursor: ew-resize; user-select: none; }
    .bsl2-tf__layer { position: absolute; inset: 0; }
    .bsl2-tf__layer--b { background: linear-gradient(160deg, #23262e, #0f1115); }
    .bsl2-tf__layer--a { background: linear-gradient(160deg, #1C2633, #13191E); }
    .bsl2-tf__line { position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,.9); transform: translateX(-1px); pointer-events: none; }
    .bsl2-tf__knob { position: absolute; top: 50%; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; background: #fff; box-shadow: 0 6px 18px rgba(0,0,0,.35); display: flex; align-items: center; justify-content: center; color: #54768E; font: 700 16px/1 system-ui, sans-serif; pointer-events: none; }
    .bsl2-tf__tag { position: absolute; top: 12px; padding: 4px 10px; border-radius: 999px; font: 700 10px/1.4 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; }
    .bsl2-tf__tag--b { left: 12px; background: rgba(0,0,0,.55); color: #fff; }
    .bsl2-tf__tag--a { right: 12px; background: #54768E; color: #fff; }
    .bsl2-tf__hint { position: absolute; left: 0; right: 0; bottom: 12px; text-align: center; font: 700 10px/1 system-ui, sans-serif; letter-spacing: .18em; color: rgba(255,255,255,.65); pointer-events: none; }
    .bsl2-floor { position: absolute; inset: 0; }
    .bsl2-floor svg { width: 100%; height: 100%; display: block; }
    .bsl2-unit { cursor: pointer; }
    .bsl2-unit .bsl2-body { transition: transform .25s ease-out; transform-box: fill-box; transform-origin: center; }
    .bsl2-unit:hover .bsl2-body, .bsl2-unit:focus-visible .bsl2-body { transform: scale(1.08); }
    .bsl2-unit .bsl2-ring { transition: fill .3s, stroke .3s; }
    .bsl2-unit.is-selected .bsl2-pulse { animation: bsl2-pulse 1.6s ease-out infinite; transform-box: fill-box; transform-origin: center; }
    .bsl2-unit.is-clash .bsl2-body { animation: bsl2-shake .5s ease-in-out; }
    .bsl2-unit .bsl2-sitter { opacity: 0; transition: opacity .35s; }
    .bsl2-unit.is-booked .bsl2-sitter { opacity: 1; }
    .bsl2-unit:focus { outline: none; }
    .bsl2-unit.is-off { opacity: .28; cursor: not-allowed; }
    .bsl2-unit.is-off:hover .bsl2-body { transform: none; }
    @keyframes bsl2-pulse { from { opacity: .7; transform: scale(1); } to { opacity: 0; transform: scale(1.8); } }
    @keyframes bsl2-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
    @media (prefers-reduced-motion: reduce) { .bsl2-portrait .bsl2-eyes, .bsl2-unit.is-selected .bsl2-pulse { animation: none; } }
    `;
    document.head.appendChild(s);
}

export async function mountLook(el, opts = {}) {
    injectCSS();
    const id = ++uid;
    const box = document.createElement('div');
    box.className = 'bsl2-portrait';
    el.appendChild(box);
    const setLook = (look) => {
        box.innerHTML = portraitSVG(look, id);
        box.classList.remove('bsl2-swap');
        void box.offsetWidth;
        box.classList.add('bsl2-swap');
    };
    setLook(opts.look || { length: 'long', finish: 'gloss', shade: { hair: '#345166', light: '#4A7391', deep: '#213340' } });
    if (opts.onReady) opts.onReady();
    return {
        setLook,
        setActive() {},
        dispose() { el.innerHTML = ''; },
    };
}

// ---------------------------------------------------------------------------
// Before / after card
// ---------------------------------------------------------------------------
const CASES = {
    bronde: {
        before: { length: 'mid', finish: 'matte', patch: 1, smile: 0.2, shade: { hair: '#3a2a22', light: '#5a3d2c', deep: '#1a110d', patch: '#9a5226' } },
        after: { length: 'mid', finish: 'gloss', wave: 0.6, shade: { hair: '#6a4a2c', light: '#d8b27a', deep: '#2a1d18' } },
    },
    glass: {
        before: { length: 'long', finish: 'matte', frizz: 1, smile: 0.2, shade: { hair: '#4a2e20', light: '#6a4430', deep: '#241611' } },
        after: { length: 'long', finish: 'gloss', shade: { hair: '#54301f', light: '#9a6a44', deep: '#2a170f' } },
    },
    bridal: {
        before: { length: 'mid', finish: 'matte', wave: 0.5, smile: 0.4, shade: { hair: '#2a1d18', light: '#453027', deep: '#170f0c' } },
        after: { length: 'mid', finish: 'gloss', updo: true, shade: { hair: '#2a1d18', light: '#6a4a3a', deep: '#170f0c' } },
    },
};

export async function mountTransform(el, opts = {}) {
    injectCSS();
    const c = CASES[opts.case] || CASES.bronde;
    const id = ++uid;
    const wrap = document.createElement('div');
    wrap.className = 'bsl2-tf';
    wrap.innerHTML = `
      <div class="bsl2-tf__layer bsl2-tf__layer--b"><div class="bsl2-portrait">${portraitSVG(c.before, `${id}b`)}</div></div>
      <div class="bsl2-tf__layer bsl2-tf__layer--a"><div class="bsl2-portrait">${portraitSVG(c.after, `${id}a`)}</div></div>
      <span class="bsl2-tf__tag bsl2-tf__tag--b">${opts.beforeLabel || 'Before'}</span>
      <span class="bsl2-tf__tag bsl2-tf__tag--a">${opts.afterLabel || 'After'}</span>
      <div class="bsl2-tf__line"></div><div class="bsl2-tf__knob">‹ ›</div>
      <div class="bsl2-tf__hint">DRAG TO COMPARE</div>`;
    el.appendChild(wrap);
    const after = wrap.querySelector('.bsl2-tf__layer--a');
    const line = wrap.querySelector('.bsl2-tf__line');
    const knob = wrap.querySelector('.bsl2-tf__knob');
    let split = 0.5, user = false, dragging = false;
    const place = (v) => {
        split = clamp(v, 0.04, 0.96);
        const pct = `${(split * 100).toFixed(2)}%`;
        after.style.clipPath = `inset(0 0 0 ${pct})`;
        line.style.left = pct; knob.style.left = pct;
        wrap.setAttribute('aria-valuenow', String(Math.round(split * 100)));
    };
    const fromEvent = (e) => {
        const r = wrap.getBoundingClientRect();
        place((e.clientX - r.left) / r.width);
    };
    const down = (e) => { dragging = true; user = true; wrap.setPointerCapture?.(e.pointerId); fromEvent(e); };
    const move = (e) => { if (dragging) fromEvent(e); };
    const up = () => { dragging = false; };
    const key = (e) => {
        const step = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0;
        if (step) { e.preventDefault(); user = true; place(split + step); }
    };
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'slider');
    wrap.setAttribute('aria-label', 'Compare before and after');
    wrap.setAttribute('aria-valuemin', '0'); wrap.setAttribute('aria-valuemax', '100');
    wrap.addEventListener('pointerdown', down);
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('keydown', key);
    place(0.5);
    // A gentle idle sweep until the visitor drags.
    const loop = runLoop((t) => { if (!user && !reduced()) place(0.5 + Math.sin(t * 0.8 + (opts.phase || 0)) * 0.16); });
    if (opts.onReady) opts.onReady();
    return {
        setActive(b) { loop.active = !!b; },
        dispose() { loop.alive = false; el.innerHTML = ''; },
    };
}

// ---------------------------------------------------------------------------
// Hero: the haircut story as a flat illustration
// ---------------------------------------------------------------------------
// A standing figure drawn with its feet at (0, 0). Returns the group plus its moving parts.
function figure({ top, legs, hair, skin = SKIN, bun = false, longHair = false, apron = false }) {
    const leg = (x) => `<g class="lg" transform="translate(${x} -150)"><rect x="-10" y="0" width="20" height="146" rx="10" fill="${legs}"/><ellipse cx="4" cy="146" rx="15" ry="7" fill="#101316"/></g>`;
    const arm = (x, side) => `<g class="ar${side > 0 ? 'R' : 'L'}" transform="translate(${x} -250)"><rect x="-9" y="0" width="18" height="62" rx="9" fill="${top}"/><rect x="-7" y="54" width="14" height="50" rx="7" fill="${skin}"/><circle cx="0" cy="106" r="9" fill="${skin}"/></g>`;
    const hairBack = longHair ? `<path d="M-34 -312 Q-38 -250 -30 -232 L30 -232 Q38 -250 34 -312 Z" fill="${hair}"/>` : '';
    const bunEl = bun ? `<circle cx="0" cy="-352" r="15" fill="${hair}"/>` : '';
    return `
      ${leg(-12)}${leg(12)}
      <rect x="-38" y="-262" width="76" height="118" rx="26" fill="${top}"/>
      ${apron ? `<rect x="-26" y="-226" width="52" height="96" rx="8" fill="#16141a"/><rect x="-14" y="-200" width="28" height="18" rx="3" fill="none" stroke="#B5C3CE" stroke-width="2"/>` : ''}
      ${arm(-44, -1)}${arm(44, 1)}
      ${hairBack}
      <rect x="-8" y="-280" width="16" height="22" rx="6" fill="${skin}"/>
      ${bunEl}
      <ellipse cx="0" cy="-308" rx="29" ry="34" fill="${skin}"/>
      <path d="M-31 -310 Q-30 -346 0 -346 Q30 -346 31 -310 Q20 -330 0 -330 Q-20 -330 -31 -310 Z" fill="${hair}"/>
      <circle cx="-10" cy="-308" r="3" fill="#2a1a14"/><circle cx="10" cy="-308" r="3" fill="#2a1a14"/>
      <path d="M-8 -292 Q0 -286 8 -292" stroke="#5786A8" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

export async function mountStudio(el, opts = {}) {
    const svg = svgEl(`
    <svg class="bsl2-studio" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" xmlns="${NS}" aria-hidden="true" style="width:100%;height:100%;display:block">
      <defs>
        <radialGradient id="bsl2-bg" cx="70%" cy="42%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#EEF3F6"/><stop offset="1" stop-color="#e9edf2"/></radialGradient>
        <pattern id="bsl2-flute" width="22" height="700" patternUnits="userSpaceOnUse"><rect width="22" height="700" fill="#eef1f5"/><rect width="11" height="700" fill="#f7f9fc"/></pattern>
        <radialGradient id="bsl2-spot" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#C9D5DE" stop-opacity=".4"/><stop offset="1" stop-color="#C9D5DE" stop-opacity="0"/></radialGradient>
        <radialGradient id="bsl2-bokeh" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7F9AAE" stop-opacity=".35"/><stop offset="1" stop-color="#7F9AAE" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1200" height="700" fill="url(#bsl2-bg)"/>
      <rect x="560" width="640" height="640" fill="url(#bsl2-flute)" opacity=".5"/>
      <g class="bk">${[[640, 140, 70], [1120, 220, 90], [700, 420, 50], [1060, 520, 60], [960, 90, 40]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#bsl2-bokeh)"/>`).join('')}</g>
      <rect y="636" width="1200" height="64" fill="#dbe0e7"/>
      <ellipse cx="880" cy="626" rx="260" ry="46" fill="url(#bsl2-spot)"/>
      <path d="M770 520V290a110 110 0 0 1 220 0v230z" fill="#eef2f7" fill-opacity=".9" stroke="#7F9AAE" stroke-opacity=".55" stroke-width="5"/>
      <g class="bulbs" fill="#f0b43a">${[[772, 300], [790, 236], [834, 192], [880, 178], [926, 192], [970, 236], [988, 300]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('')}</g>
      <g class="chair">
        <ellipse cx="880" cy="630" rx="70" ry="10" fill="#0f1115" opacity=".6"/>
        <rect x="872" y="560" width="16" height="70" fill="#8e9bac"/>
        <rect x="830" y="512" width="100" height="44" rx="18" fill="#1C2633"/>
        <path d="M842 520V410q0-26 26-26h24q26 0 26 26v110z" fill="#13191E"/>
      </g>
      <g class="seated" opacity="0">
        <g class="body">
          <rect x="842" y="396" width="76" height="120" rx="26" fill="#c9b8a8"/>
          <rect x="858" y="538" width="18" height="60" rx="9" fill="#2a3246"/><rect x="884" y="538" width="18" height="60" rx="9" fill="#2a3246"/>
          <rect x="836" y="506" width="88" height="40" rx="20" fill="#2a3246"/>
          <circle cx="862" cy="536" r="13" fill="#323b52"/><circle cx="898" cy="536" r="13" fill="#323b52"/>
        </g>
        <g class="capeG">
          <path d="M834 524 L846 404 Q880 384 914 404 L926 524 Q880 536 834 524 Z" fill="#414c5c"/>
          <path d="M858 410 L854 528 M880 404 L880 532 M902 410 L906 528" stroke="#29303b" stroke-width="2"/>
        </g>
        <rect x="872" y="360" width="16" height="30" rx="6" fill="${SKIN}"/>
        <g class="hairBefore"><path d="M846 330 Q842 280 880 276 Q918 280 914 330 L920 420 Q880 430 840 420 Z" fill="#4a2e20"/></g>
        <g class="hairAfter" opacity="0"><path d="M848 330 Q842 278 880 274 Q918 278 912 330 L914 372 Q896 378 880 370 Q864 378 846 372 Z" fill="#345166"/><path d="M856 300 Q878 286 902 296" stroke="#fff" stroke-opacity=".45" stroke-width="5" fill="none" stroke-linecap="round"/></g>
        <ellipse cx="880" cy="332" rx="28" ry="33" fill="${SKIN}"/>
        <path d="M852 326 Q852 294 880 292 Q908 294 908 326 Q896 308 880 308 Q864 308 852 326 Z" fill="#4a2e20" class="topBefore"/>
        <path d="M852 326 Q852 292 880 290 Q908 292 908 326 Q896 306 880 306 Q864 306 852 326 Z" fill="#345166" class="topAfter" opacity="0"/>
        <path class="eyesShut" d="M866 334 q5 4 10 0 M884 334 q5 4 10 0" stroke="#2a1a14" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M872 350 Q880 356 888 350" stroke="#5786A8" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>
      <g class="chairArms"><rect x="820" y="508" width="20" height="44" rx="8" fill="#1C2633"/><rect x="920" y="508" width="20" height="44" rx="8" fill="#1C2633"/><rect x="812" y="496" width="38" height="14" rx="7" fill="#7F9AAE"/><rect x="910" y="496" width="38" height="14" rx="7" fill="#7F9AAE"/><rect x="838" y="598" width="84" height="8" rx="4" fill="#b2bac6"/><g class="feet" opacity="0"><ellipse cx="864" cy="598" rx="15" ry="7" fill="#101316"/><ellipse cx="896" cy="598" rx="15" ry="7" fill="#101316"/></g></g>
      <g class="client">${figure({ top: '#c9b8a8', legs: '#2a3246', hair: '#4a2e20', longHair: true })}</g>
      <g class="clientAfter" opacity="0">${figure({ top: '#c9b8a8', legs: '#2a3246', hair: '#345166' })}</g>
      <g class="stylist">${figure({ top: '#16141a', legs: '#16141a', hair: '#1f1512', bun: true, skin: '#c98e6b', apron: true })}</g>
      <g class="scissors" opacity="0">
        <g class="bA"><path d="M0 0l40-5l-40 10z" fill="#EFECE4"/><circle cx="-12" cy="-8" r="7" fill="none" stroke="#7F9AAE" stroke-width="4"/></g>
        <g class="bB"><path d="M0 0l40 5l-40-10z" fill="#e8eaed"/><circle cx="-12" cy="8" r="7" fill="none" stroke="#7F9AAE" stroke-width="4"/></g>
      </g>
      <g class="clips" fill="#4a2e20">${Array.from({ length: 10 }, () => '<rect width="3" height="12" rx="1.5"/>').join('')}</g>
    </svg>`);
    el.appendChild(svg);
    const q = (s) => svg.querySelector(s);
    const client = q('.client'), clientAfter = q('.clientAfter'), stylist = q('.stylist'), seated = q('.seated'), feet = q('.feet');
    const sc = q('.scissors'), bA = q('.bA'), bB = q('.bB');
    const hb = q('.hairBefore'), ha = q('.hairAfter'), tb = q('.topBefore'), ta = q('.topAfter'), cape = q('.capeG');
    const clips = Array.from(q('.clips').children).map((n, i) => ({ n, seed: i * 1.7 }));
    const bulbs = Array.from(q('.bulbs').children);
    const parts = (g) => ({ lgL: g.querySelectorAll('.lg')[0], lgR: g.querySelectorAll('.lg')[1], arL: g.querySelector('.arL'), arR: g.querySelector('.arR') });
    const C = parts(client), CA = parts(clientAfter), S = parts(stylist);
    const pose = (p, x, walk, ph, wave = 0, armR = null) => {
        const sw = Math.sin(ph) * 22 * walk;
        p.lgL.setAttribute('transform', `translate(-12 -150) rotate(${sw})`);
        p.lgR.setAttribute('transform', `translate(12 -150) rotate(${-sw})`);
        p.arL.setAttribute('transform', `translate(-44 -250) rotate(${-sw * 0.8 + 6})`);
        const r = armR ?? (wave ? -150 + Math.sin(ph * 2.5) * 18 : sw * 0.8 - 6);
        p.arR.setAttribute('transform', `translate(44 -250) rotate(${r})`);
    };
    const place = (g, x, y = 636, s = 1, flip = false) => g.setAttribute('transform', `translate(${x} ${y + Math.abs(Math.sin(x * 0.09)) * 0})${flip ? ' scale(-1 1)' : ''}${s !== 1 ? ` scale(${s})` : ''}`);
    const LOOP = 15;
    let phase = '';
    const setPhase = (p) => { if (p !== phase) { phase = p; if (opts.onPhase) opts.onPhase(p); } };
    const still = opts.reduceMotion || reduced();
    const frame = (T) => {
        const t = still ? 7 : T % LOOP;
        // Client: walks in (0–3 s), sits (3–3.6), restyled walks out (11.2–15).
        const inX = lerp(-120, 880, smooth(0, 3, t));
        const sit = smooth(2.9, 3.5, t) * (1 - smooth(10.8, 11.3, t));
        client.setAttribute('opacity', String(t < 3.5 ? 1 - smooth(2.9, 3.5, t) : 0));
        pose(C, inX, t < 2.9 ? 1 : 0, t * 9, t > 1.4 && t < 2.6 ? 1 : 0);
        place(client, inX);
        seated.setAttribute('opacity', String(sit));
        feet.setAttribute('opacity', String(sit));
        const capeOn = smooth(3.4, 3.9, t) * (1 - smooth(10.2, 10.7, t));
        cape.setAttribute('opacity', String(capeOn));
        cape.setAttribute('transform', `translate(0 ${(1 - capeOn) * -30})`);
        const cut = smooth(6.5, 9.5, t);
        hb.setAttribute('opacity', String(1 - cut)); ha.setAttribute('opacity', String(cut));
        tb.setAttribute('opacity', String(1 - cut)); ta.setAttribute('opacity', String(cut));
        const outT = smooth(11.2, 14.6, t);
        const outX = lerp(880, 1360, outT);
        clientAfter.setAttribute('opacity', String(t > 10.8 ? smooth(10.8, 11.3, t) : 0));
        pose(CA, outX, t > 11.4 ? 1 : 0, t * 9, t > 11.3 && t < 12.6 ? 1 : 0);
        place(clientAfter, outX);
        // Stylist: waits at the left (0–3.6), steps to the chair, cuts (4.4–10.4), steps back.
        const stX = lerp(1150, 770, smooth(3.4, 4.4, t)) + lerp(0, 380, smooth(10.4, 11.2, t));
        const walking = (t > 3.4 && t < 4.4) || (t > 10.4 && t < 11.2);
        const cutting = t > 4.4 && t < 10.4;
        pose(S, stX, walking ? 1 : 0, t * 9, 0, cutting ? -112 + Math.sin(t * 3) * 8 : null);
        place(stylist, stX, 636, 1, stX > 900);
        // Scissors follow the stylist's raised hand while cutting.
        const snip = Math.sin(t * Math.PI * 2 * 1.6);
        sc.setAttribute('opacity', String(cutting ? 1 : 0));
        sc.setAttribute('transform', `translate(${stX + 44 + 92} ${636 - 250 - 40 + Math.sin(t * 3) * 10})`);
        bA.setAttribute('transform', `rotate(${-10 - snip * 10})`);
        bB.setAttribute('transform', `rotate(${10 + snip * 10})`);
        clips.forEach((c, i) => {
            const u = ((t * 0.9 + c.seed) % 1.6) / 1.6;
            const on = cutting ? 1 : 0;
            const x = 900 + Math.sin(c.seed * 3) * 26 + u * 20 * Math.sin(c.seed);
            c.n.setAttribute('opacity', String(on * (1 - u)));
            c.n.setAttribute('transform', `translate(${x} ${340 + u * 240}) rotate(${c.seed * 80 + u * 220})`);
        });
        bulbs.forEach((b, i) => b.setAttribute('opacity', String(0.65 + 0.35 * Math.sin(T * 2 + i))));
        // Gentle push-in on the cut, keeping the chair where it is on screen.
        const z = 1 - 0.18 * smooth(5, 6.5, t) * (1 - smooth(9.6, 10.8, t));
        svg.setAttribute('viewBox', `${880 * (1 - z)} ${450 * (1 - z)} ${1200 * z} ${700 * z}`);
        setPhase(t < 3.9 ? 'walkin' : t < 10.8 ? 'chair' : 'out');
    };
    const loop = runLoop(frame);
    frame(0);
    if (opts.onReady) opts.onReady();
    return {
        setActive(b) { loop.active = !!b; },
        setOffsets() {},
        dispose() { loop.alive = false; el.innerHTML = ''; },
    };
}

// ---------------------------------------------------------------------------
// Floor plan: pick the exact chair for a slot
// ---------------------------------------------------------------------------
const UNITS = [
    { id: 'H1', cat: 'Hair', x: 150, y: 150 }, { id: 'H2', cat: 'Hair', x: 270, y: 150 },
    { id: 'H3', cat: 'Hair', x: 390, y: 150 }, { id: 'H4', cat: 'Hair', x: 510, y: 150 },
    { id: 'C1', cat: 'Colour', x: 650, y: 150 }, { id: 'C2', cat: 'Colour', x: 770, y: 150 },
    { id: 'N1', cat: 'Nails', x: 820, y: 450 }, { id: 'S1', cat: 'Skin', x: 150, y: 470 },
];
const COL = { free: '#4fbf84', booked: '#7F9AAE', selected: '#9DB9CD', clash: '#f0a24a' };

function unitSVG(u) {
    let furn;
    if (u.cat === 'Nails') {
        furn = `<rect x="-60" y="-26" width="120" height="52" rx="10" fill="#f2eee9" stroke="#d8cfc6"/>
          <circle cx="-86" cy="0" r="18" fill="#22303A"/><circle cx="86" cy="0" r="18" fill="#22303A"/>
          <rect x="20" y="-18" width="22" height="10" rx="3" fill="#b58bff" opacity=".7"/>`;
    } else if (u.cat === 'Skin') {
        furn = `<rect x="-80" y="-30" width="160" height="60" rx="16" fill="#e7c9bd"/><rect x="-80" y="-30" width="44" height="60" rx="14" fill="#d9b4a6"/>`;
    } else {
        // Styling chair from above: base disc, seat, back and arm pads; the mirror is on the wall above.
        furn = `<circle r="30" fill="#c9ccd3"/><rect x="-24" y="-22" width="48" height="44" rx="14" fill="#22303A"/>
          <rect x="-26" y="-30" width="52" height="14" rx="7" fill="#111B22"/>
          <rect x="-32" y="-14" width="9" height="30" rx="4.5" fill="#d4a858"/><rect x="23" y="-14" width="9" height="30" rx="4.5" fill="#d4a858"/>
          ${u.cat === 'Colour' ? '<circle cx="0" cy="-48" r="20" fill="#f4efe9" stroke="#d4a08a" stroke-width="3"/>' : ''}`;
    }
    const sitter = u.cat === 'Skin'
        ? '<g class="bsl2-sitter"><circle cx="-56" cy="0" r="16" fill="#2a1d18"/><rect x="-36" y="-22" width="100" height="44" rx="18" fill="#fff" opacity=".95"/></g>'
        : u.cat === 'Nails'
            ? '<g class="bsl2-sitter"><circle cx="86" cy="0" r="15" fill="#345166"/><circle cx="-86" cy="0" r="14" fill="#1f1512"/></g>'
            : '<g class="bsl2-sitter"><circle cx="0" cy="2" r="16" fill="#54301f"/><circle cx="34" cy="34" r="14" fill="#1f1512"/></g>';
    const r = u.cat === 'Skin' ? 96 : u.cat === 'Nails' ? 112 : 46;
    return `<g class="bsl2-unit" data-id="${u.id}" transform="translate(${u.x} ${u.y})" tabindex="0" role="button" aria-label="Chair ${u.id}, ${u.cat}">
        <ellipse class="bsl2-pulse" rx="${r}" ry="${u.cat === 'Hair' || u.cat === 'Colour' ? r : r * 0.55}" fill="none" stroke="${COL.selected}" stroke-width="3" opacity="0"/>
        <ellipse class="bsl2-ring" rx="${r}" ry="${u.cat === 'Hair' || u.cat === 'Colour' ? r : r * 0.55}" fill="${COL.free}" fill-opacity=".14" stroke="${COL.free}" stroke-width="3"/>
        <g class="bsl2-body">${furn}${sitter}</g>
        <g transform="translate(0 ${u.cat === 'Hair' || u.cat === 'Colour' ? 66 : u.cat === 'Skin' ? 52 : 62})">
          <rect class="bsl2-tag" x="-34" y="-13" width="68" height="26" rx="13" fill="#15121a"/>
          <circle class="bsl2-dot" cx="-18" cy="0" r="5" fill="${COL.free}"/>
          <text x="6" y="5" text-anchor="middle" font-family="Work Sans, system-ui, sans-serif" font-size="13" font-weight="700" fill="#fff">${u.id}</text>
        </g>
      </g>`;
}

export async function mountFloor(el, opts = {}) {
    injectCSS();
    const wrap = document.createElement('div');
    wrap.className = 'bsl2-floor';
    const mirrors = UNITS.filter((u) => u.cat === 'Hair' || u.cat === 'Colour')
        .map((u) => `<rect x="${u.x - 36}" y="40" width="72" height="12" rx="6" fill="#d4a08a"/><rect x="${u.x - 40}" y="52" width="80" height="26" rx="6" fill="#f4f0eb" stroke="#e2d8cf"/>`).join('');
    wrap.innerHTML = `
    <svg viewBox="0 0 960 620" xmlns="${NS}" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="bsl2-oak" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="40" height="40" fill="#d9b48c"/><rect width="40" height="20" fill="#cfa77e"/><path d="M0 20H40M20 0V20M0 40V20" stroke="#b98e64" stroke-width="1"/>
        </pattern>
      </defs>
      <rect x="10" y="10" width="940" height="600" rx="22" fill="#17222A"/>
      <rect x="30" y="30" width="900" height="560" rx="12" fill="url(#bsl2-oak)"/>
      <rect x="30" y="30" width="900" height="10" fill="#3F586A"/><rect x="30" y="30" width="10" height="560" fill="#3F586A"/>
      ${mirrors}
      <text x="330" y="270" text-anchor="middle" font-family="'Work Sans', system-ui, sans-serif" font-size="20" font-weight="700" fill="#54768E" fill-opacity=".45" letter-spacing="4">HAIR</text>
      <text x="710" y="270" text-anchor="middle" font-family="'Work Sans', system-ui, sans-serif" font-size="20" font-weight="700" fill="#54768E" fill-opacity=".45" letter-spacing="4">COLOUR</text>
      <rect x="40" y="370" width="240" height="210" fill="#dfe9ee" fill-opacity=".35" stroke="#b9cdd6" stroke-width="3"/>
      <text x="150" y="398" text-anchor="middle" font-family="'Work Sans', system-ui, sans-serif" font-size="14" font-weight="700" fill="#54768E" fill-opacity=".55" letter-spacing="3">SKIN ROOM</text>
      <g><rect x="860" y="60" width="56" height="200" rx="10" fill="#e9e1d8"/>${[90, 150, 210].map((y) => `<ellipse cx="888" cy="${y}" rx="18" ry="20" fill="#f7f5f1" stroke="#cfc6bc"/>`).join('')}
        <text x="888" y="282" text-anchor="middle" font-family="Work Sans, system-ui, sans-serif" font-size="11" font-weight="700" fill="#54768E" fill-opacity=".6">WASH</text></g>
      <g transform="translate(470 520)"><rect x="-110" y="-30" width="220" height="60" rx="12" fill="#54768E"/><rect x="-100" y="-22" width="200" height="16" rx="6" fill="#f4f0eb"/>
        <text y="22" text-anchor="middle" font-family="Work Sans, system-ui, sans-serif" font-size="11" font-weight="700" fill="#fff" fill-opacity=".8" letter-spacing="2">RECEPTION</text></g>
      <g transform="translate(470 360)"><circle r="70" fill="#e9dcd0"/><rect x="-80" y="-74" width="160" height="40" rx="16" fill="#d8cabb"/><circle r="22" fill="#f4f0eb"/></g>
      ${[[60, 70], [900, 560], [620, 560]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="20" fill="#2f6b43"/><circle cx="-8" cy="-6" r="10" fill="#3d7d4f"/><circle cx="9" cy="5" r="9" fill="#285c3a"/></g>`).join('')}
      ${UNITS.map(unitSVG).join('')}
    </svg>`;
    el.appendChild(wrap);
    const svg = wrap.querySelector('svg');
    const nodes = new Map(UNITS.map((u) => [u.id, wrap.querySelector(`[data-id="${u.id}"]`)]));
    let booked = new Set(opts.booked || []), selected = null, off = new Set();
    const report = () => {
        if (!opts.onFrame) return;
        const n = selected && nodes.get(selected);
        if (!n) { opts.onFrame(null); return; }
        const r = n.querySelector('.bsl2-body').getBoundingClientRect(), b = el.getBoundingClientRect();
        opts.onFrame({ x: r.left + r.width / 2 - b.left, y: r.top - b.top - 6, vis: true });
    };
    const paint = () => {
        UNITS.forEach((u) => {
            const n = nodes.get(u.id);
            const isB = booked.has(u.id), isS = u.id === selected;
            const st = isS ? (isB ? 'clash' : 'selected') : isB ? 'booked' : 'free';
            n.classList.toggle('is-booked', isB);
            n.classList.toggle('is-selected', isS);
            n.classList.toggle('is-off', off.has(u.id));
            const ring = n.querySelector('.bsl2-ring');
            ring.setAttribute('fill', COL[st]); ring.setAttribute('stroke', COL[st]);
            ring.setAttribute('fill-opacity', isS ? '.3' : '.14');
            n.querySelector('.bsl2-dot').setAttribute('fill', COL[st]);
            n.querySelector('.bsl2-pulse').setAttribute('stroke', COL[st]);
        });
        report();
    };
    const pick = (e) => {
        const n = e.target.closest('.bsl2-unit');
        if (n && opts.onPick) opts.onPick(n.dataset.id);
    };
    const key = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.bsl2-unit')) { e.preventDefault(); pick(e); } };
    svg.addEventListener('click', pick);
    svg.addEventListener('keydown', key);
    const ro = new ResizeObserver(report); ro.observe(el);
    paint();
    if (opts.onReady) opts.onReady();
    return {
        units: UNITS.map((u) => ({ id: u.id, cat: u.cat })),
        setBooked(ids) { booked = new Set(ids); paint(); },
        // Units that cannot take the chosen service (shown faded, still clickable for a hint).
        setDisabled(ids) { off = new Set(ids); paint(); },
        setSelected(id) {
            const n = nodes.get(id);
            if (n && id !== selected && booked.has(id)) { n.classList.remove('is-clash'); void n.getBoundingClientRect(); n.classList.add('is-clash'); }
            selected = id; paint();
        },
        setActive() {},
        dispose() { ro.disconnect(); el.innerHTML = ''; },
    };
}
