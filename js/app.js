"use strict";
/* =====================================================================
   EDIT HERE. Anything left as '' or [] stays hidden on the page.
   ===================================================================== */
const SITE = {
  storeUrl: '',            // Kitty Housie store page
  email: '',               // you@example.com
  linkedin: '',            // full URL
  resume: '',              // full URL
  talks: [],               // [{title:'Talk name', url:'https://…'}]
  bookCover: document.getElementById('cover-art').src   // your cover, stored near the end of this page
};

/* Camera: one row per moment. t = chapter + progress (3.2 is where Hisaab starts reading).
   target x,y,z | azimuth, pitch (deg) | width, height that must fit | text shift 0–1 | fog near, far (× distance) | 0 dark – 1 light */
const CAMERA = [
  [0.00,   3.9, 1.5, -1.7, -14, 24, 14.8, 11, 1, 1.5, 4.6, 0],
  [0.45,   1.0,  .4, -1.8,   0, 35, 10,  9.8, .8, 1.3, 3.8, 0],
  [0.80,   3.6,  .7, -6.2,  10, 32,  8.5, 7,  .4,  1.3, 3.6, .25],
  [1.20,   8.7, 1.2,-10.2,   6, 36,  8.4, 6.4, 1,  1.3, 3.2, 1],
  [1.75,   9.0, 1.3,-10.5,  -5, 33,  8.0, 6.2, 1,  1.3, 3.2, 1],
  [2.00,   9.0, 4.0,-26.0,  -2,  7,  9.0, 5.6, .1, 1.5, 4,   0],
  [2.22,   9.0, 4.1,-24.6, -24, 11, 10.8, 7.8, 1,  1.5, 4,   0],
  [2.75,   8.8, 4.0,-24.4, -33, 13, 10.8, 7.8, 1,  1.5, 4,   0],
  [2.97,   2.0, 1.6,-25.6, -10, 48, 11,   8,  .3,  1.5, 4,  .7],
  [3.20,  -7.0,  .1,-26.0,   0, 74, 10.8, 9.4, 1,  2,   5,   1],
  [3.75,  -8.2,  .1,-26.0,   0, 77, 11.2, 9.6, 1,  2,   5,   1],
  [4.00, -17.5,  .2,-26.0,   0, 66, 11,   9,  .3,  2,   5,   1],
  [4.20, -22.0,  .4,-26.0,   0, 58,  9.6, 9.0, 1,  2,   5,   1],
  [4.75, -22.0, 2.2,-26.0,  35, 34,  9.4, 9.0, 1,  1.6, 3.6, 1],
  [4.97, -23.5, 3.2,-13.0,  16, 16, 11,   9,  .3,  1.2, 2.6,.35],
  [5.20, -26.0, 3.0,  2.0,   3,  7,  9.4, 7.0, 1,  1.1, 2.1, 0],
  [5.75, -26.0, 3.0,  2.0,  -7,  8,  9.2, 7.0, 1,  1.1, 2.1, 0],
  [5.98, -21.4, 2.6, -0.6, -34, 11,  8.5, 6,  .3,  1.1, 2.3, 0],
  [6.22, -15.2, 2.6, -3.6, -30, 15, 12.6, 8.0, 1,  1.1, 2.3, 0],
  [6.75, -12.6, 2.7, -4.7, -20, 12, 12.4, 7.6, 1,  1.1, 2.3, 0],
  [7.00,  -2.0, 2.4, -1.0,   0, 26, 12,   8,  .3,  1.2, 3.2, 0],
  [7.20,   7.4, 2.1,  1.1,  10, 27,  8.6, 6.4, 1,  1.3, 3.6, 0],
  [7.75,   7.5, 2.2,  1.1,  19, 23,  8.2, 6.2, 1,  1.3, 3.6, 0],
  [8.00,  -8.2, 0.0,-11.5,   7, 36, 46,  25,   0,  1.4, 3.2, 0]
];
const CHAPTERS = [...document.querySelectorAll('.scene')];
const TITLES = [...document.querySelectorAll('#indexList a')].map(a => ({ href: a.getAttribute('href'), name: a.lastChild.textContent }));

/* ---------- small maths ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = (t, a, b) => { const k = seg(t, a, b); return k * k * k * (k * (k * 6 - 15) + 10); };
/* monotone cubic through the camera rows: no overshoot, no stop at each row */
const camTrack = (() => {
  const T = CAMERA.map(r => r[0]), n = T.length, C = CAMERA[0].length, M = [];
  for (let c = 1; c < C; c++) {
    const v = CAMERA.map(r => r[c]), d = [], m = Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d[i] = (v[i + 1] - v[i]) / (T[i + 1] - T[i]);
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) {
      const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    M[c] = { v, m };
  }
  return t => {
    t = clamp(t, T[0], T[n - 1]); let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], k = (t - T[i]) / h, k2 = k * k, k3 = k2 * k;
    return CAMERA[0].map((_, c) => c === 0 ? t : (2 * k3 - 3 * k2 + 1) * M[c].v[i] + (k3 - 2 * k2 + k) * h * M[c].m[i] + (3 * k2 - 2 * k3) * M[c].v[i + 1] + (k3 - k2) * h * M[c].m[i + 1]);
  };
})();

/* =====================================================================
   THE MODEL. Everything lives on one drafting table. world.pose(t)
   places every object from t alone, so scrolling back rebuilds it.
   ===================================================================== */
function createWorld(THREE, coverImg) {
  const INK = '#123028', PAPER = '#F6F4EF', SAFFRON = '#F2B278', BRASS = '#BC9058', MINT = '#7EF0C8';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.background = new THREE.Color(INK); scene.fog = new THREE.Fog(INK, 10, 60);
  const cam = new THREE.PerspectiveCamera(32, 1, .3, 400);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);

  /* studio reflections: three softboxes in a dark room */
  { const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), tmp = [];
    const panel = (c, i, w, h, x, y, z) => { const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.lookAt(0, 0, 0); env.add(o); tmp.push(g, m); };
    env.background = new THREE.Color('#6d6a62');
    panel('#fff3df', 9, 5, 4, -7, 7, 4); panel('#ffe3bd', 3.5, 9, 1.2, 6, 5, 3); panel('#d6f5ea', 2.5, 10, 2, 0, 4, -9); panel('#123028', 1, 30, 30, 0, -6, 0);
    scene.environment = pm.fromScene(env, .03).texture; pm.dispose(); tmp.forEach(x => x.dispose()); }
  const sun = new THREE.DirectionalLight('#fff6ea', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
  scene.add(sun, sun.target); const SUN = V(-.62, 1, .42).normalize();

  /* ---------- materials, geometry, textures ---------- */
  const std = (color, roughness = .6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: .72, ...o });
  const M = {
    brass: std('#efb37c', .3, { metalness: 1, envMapIntensity: 1.6 }), ink: std('#16382e', .45), blue: std('#2f5d50', .55), navy: std('#1c483c', .5),
    paper: std(PAPER, .85), white: std('#fffdf8', .8), saffron: std(SAFFRON, .5), mint: std(MINT, .5), mintDark: std('#43b397', .55), dark: std('#081611', .9), tick: std('#3a2a14', .7)
  };
  const box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 28), cone = new THREE.ConeGeometry(1, 1, 6), ballG = new THREE.SphereGeometry(1, 48, 32);
  const mesh = (g, m, parent = scene, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; };
  const at = (o, x, y, z, sx, sy, sz) => { o.position.set(x, y, z); if (sx !== undefined) o.scale.set(sx, sy, sz); return o; };
  const group = (parent = scene) => { const g = new THREE.Group(); parent.add(g); return g; };
  const F = (w, s, f = 'Inter') => `${w} ${s}px ${f}, Arial, sans-serif`;
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  const text = (x, s, X, Y, font, fill = INK, align = 'left') => { x.font = font; x.fillStyle = fill; x.textAlign = align; x.fillText(s, X, Y); };
  const rr = (x, X, Y, w, h, r, fill, stroke, lw = 2) => { x.beginPath(); x.roundRect(X, Y, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
  const roundedShape = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
  const slab = (w, h, d, r, bevel = .03) => { const g = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -(d - bevel * 2) / 2); return g; };
  /* rounded slab with a printed face on +z */
  const card = (w, h, d, r, mat, map, parent, o = {}) => { const g = group(parent); mesh(slab(w, h, d, r), mat, g); const f = mesh(plane, o.lit ? std('#fff', .8, { map }) : new THREE.MeshBasicMaterial({ map, transparent: !!o.alpha }), g, false); at(f, 0, 0, d / 2 + .006, w - .02 - (o.inset || 0), h - .02 - (o.inset || 0), 1); g.face = f; return g; };

  /* ---------- drafting table ---------- */
  const deskTex = tex(1024, 1024, (x, w) => {
    x.fillStyle = '#1c4a3d'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { x.fillStyle = Math.random() > .5 ? '#ffffff05' : '#00000012'; x.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
    for (let i = 0; i <= 10; i++) { const p = i * w / 10; x.fillStyle = i % 5 ? '#2d6151' : '#3c7664'; x.fillRect(p - 1, 0, 2, w); x.fillRect(0, p - 1, w, 2); }
  });
  deskTex.wrapS = deskTex.wrapT = THREE.RepeatWrapping; deskTex.repeat.set(24, 24);
  const desk = mesh(new THREE.PlaneGeometry(240, 240), std('#ffffff', .72, { map: deskTex, envMapIntensity: .35 }), scene, false); desk.rotation.x = -Math.PI / 2; desk.position.set(-6, 0, -10);

  /* ---------- brass S track ---------- */
  const TRACK = new THREE.CatmullRomCurve3([[-2.55, 1.7, 2.5], [-1.9, 1.66, 4], [0, 1.58, 4.75], [1.95, 1.5, 4], [2.6, 1.42, 2.3], [1.7, 1.34, .75], [0, 1.26, -.05], [-1.75, 1.18, -.9], [-2.6, 1.12, -2.5], [-1.9, 1.06, -4.1], [0, 1.02, -4.8], [1.9, .98, -4.7], [3.6, .95, -5.7], [4.7, .92, -7.0]].map(p => V(...p)), false, 'centripetal');
  const LEN = TRACK.getLength(), R = .62, SEAT = .07 + R, N = 260, frames = [];
  for (let i = 0; i <= N; i++) { const p = TRACK.getPointAt(i / N), T = TRACK.getTangentAt(i / N), side = V().crossVectors(T, UP).normalize(); frames.push({ p, T, side, up: V().crossVectors(side, T).normalize() }); }
  { const prof = [[-.64, -.07], [-.64, .36], [-.55, .36], [-.36, .07], [.36, .07], [.55, .36], [.64, .36], [.64, -.07]], pos = [], idx = []; let b = 0;
    for (let e = 0; e < prof.length; e++) { const A = prof[e], B = prof[(e + 1) % prof.length];
      for (let i = 0; i <= N; i++) { const f = frames[i]; for (const [s, u] of [A, B]) pos.push(f.p.x + f.side.x * s + f.up.x * u, f.p.y + f.side.y * s + f.up.y * u, f.p.z + f.side.z * s + f.up.z * u);
        if (i < N) { const q = b + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } b += (N + 1) * 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = M.brass.clone(); m.side = THREE.DoubleSide; mesh(g, m);
    const ticks = new THREE.InstancedMesh(box, M.tick, 180), dm = new THREE.Object3D(), bas = new THREE.Matrix4();
    for (let i = 0; i < 180; i++) { const f = frames[Math.round((i + .5) / 180 * N)], long = i % 5 === 0; bas.makeBasis(f.side, f.up, f.T.clone().negate()); dm.quaternion.setFromRotationMatrix(bas); dm.position.copy(f.p).addScaledVector(f.side, long ? -.24 : -.29).addScaledVector(f.up, .073); dm.scale.set(long ? .22 : .11, .006, .016); dm.updateMatrix(); ticks.setMatrixAt(i, dm.matrix); }
    ticks.receiveShadow = true; scene.add(ticks);
    const posts = new THREE.InstancedMesh(cyl, M.brass, 24); posts.castShadow = true; let n = 0;
    for (let i = 0; i < 12; i++) { const f = frames[Math.round((i + .3) / 12 * N)], h = f.p.y - .05; dm.quaternion.identity(); dm.position.set(f.p.x, h / 2, f.p.z); dm.scale.set(.075, h, .075); dm.updateMatrix(); posts.setMatrixAt(n++, dm.matrix); dm.position.y = .04; dm.scale.set(.3, .08, .3); dm.updateMatrix(); posts.setMatrixAt(n++, dm.matrix); }
    scene.add(posts); }
  const gate = at(mesh(cyl, M.ink), 0, 0, 0, .07, .9, .07);

  /* ---------- the ball. Its turn is distance ÷ radius, summed along the track ---------- */
  const ballTex = tex(2048, 1024, (x, w, h) => { x.fillStyle = '#f59a48'; x.fillRect(0, 0, w, h);
    for (const u of [.25, .75]) { const X = u * w, Y = h / 2; x.fillStyle = '#c96a18'; x.beginPath(); x.arc(X, Y, 206, 0, 7); x.fill(); x.fillStyle = PAPER; x.beginPath(); x.arc(X, Y, 192, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 7; x.beginPath(); x.arc(X, Y, 168, 0, 7); x.stroke(); text(x, '42', X, Y + 74, F(800, 212), INK, 'center'); x.fillRect(X - 62, Y + 98, 124, 9); } });
  const ball = mesh(ballG, new THREE.MeshPhysicalMaterial({ map: ballTex, roughness: .32, clearcoat: .7, clearcoatRoughness: .08, envMapIntensity: .55 })); ball.scale.setScalar(R);
  const RECESS = V(5.7, .72, -8.75), face = (yaw, pitch) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'));
  const q0 = face(-5, 26), qEnd = face(4, 44), spins = [q0.clone()];
  for (let i = 1; i <= N; i++) { const a = frames[i - 1], ax = V().crossVectors(a.up, a.T).normalize(); spins.push(new THREE.Quaternion().setFromAxisAngle(ax, LEN / N / R).multiply(spins[i - 1])); }
  { const corr = qEnd.clone().multiply(spins[N].clone().invert()), id = new THREE.Quaternion(); spins.forEach((q, i) => q.premultiply(id.clone().slerp(corr, i / N))); }
  const onTrack = s => { const f = clamp(s) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i, A = frames[i], B = frames[i + 1]; ball.position.lerpVectors(A.p, B.p, k).addScaledVector(A.up, SEAT); ball.quaternion.slerpQuaternions(spins[i], spins[i + 1], k); };
  const endPos = frames[N].p.clone().addScaledVector(frames[N].up, SEAT);
  const drop = k => { /* fall, two small bounces, rest */ if (k < .5) return 1 - (k / .5) ** 2; if (k < .8) { const b = (k - .65) / .15; return .2 * (1 - b * b); } const b = (k - .9) / .1; return .05 * (1 - b * b); };

  /* ---------- 01 phone on maple ---------- */
  const wood = tex(1024, 1024, (x, w) => { x.fillStyle = '#e3b67e'; x.fillRect(0, 0, w, w); for (let b = 0; b < 4; b++) { x.fillStyle = ['#e6bb85', '#dcae75', '#e9c08b', '#e0b37b'][b]; x.fillRect(0, b * 256, w, 256); for (let i = 0; i < 46; i++) { const y = b * 256 + Math.random() * 256; x.strokeStyle = `rgba(140,88,40,${.05 + Math.random() * .13})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(300, y + Math.random() * 14 - 7, 700, y + Math.random() * 14 - 7, w, y); x.stroke(); } x.fillStyle = '#8a5a2c66'; x.fillRect(0, b * 256, w, 3); } });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(.1, .1);
  { const s = roundedShape(15.5, 11.6, .5), hole = new THREE.Path(); hole.absarc(RECESS.x - 9.4, -(RECESS.z + 10.8), .74, 0, Math.PI * 2, true); s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: .44, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 40 }), b = mesh(g, std('#fff', .55, { map: wood })); b.rotation.x = -Math.PI / 2; b.position.set(9.4, .05, -10.8);
    const ring = mesh(new THREE.TorusGeometry(.76, .055, 12, 60), M.brass); ring.rotation.x = Math.PI / 2; ring.position.set(RECESS.x, .56, RECESS.z); at(mesh(cyl, M.dark), RECESS.x, .06, RECESS.z, .78, .04, .78); }
  const TICKET = [[4, 0, 23, 0, 42, 0, 61, 0, 82], [0, 12, 0, 31, 46, 54, 0, 72, 0], [8, 19, 0, 36, 0, 0, 68, 0, 90]];
  const ticketTex = tex(1536, 768, (x, w, h) => { x.fillStyle = '#1c483c'; x.fillRect(0, 0, w, h); text(x, 'Sample ticket', 70, 118, F(700, 64), PAPER); text(x, '3 × 9', w - 70, 118, F(600, 48), '#bfe0d5', 'right'); rr(x, 48, 172, 1440, 540, 18, PAPER); x.strokeStyle = '#12302888'; x.lineWidth = 3; for (let c = 1; c < 9; c++) { x.beginPath(); x.moveTo(48 + c * 160, 172); x.lineTo(48 + c * 160, 712); x.stroke(); } for (let r = 1; r < 3; r++) { x.beginPath(); x.moveTo(48, 172 + r * 180); x.lineTo(1488, 172 + r * 180); x.stroke(); } TICKET.forEach((row, r) => row.forEach((n, c) => n && text(x, n, 128 + c * 160, 294 + r * 180, F(700, 88), INK, 'center'))); });
  const phone = card(6.1, 3.2, .3, .38, std('#0d211a', .3, { metalness: .3 }), ticketTex, scene, { inset: .2 }); phone.position.set(10.1, 2.12, -11.5); phone.rotation.x = -.5;
  { const st = mesh(box, M.brass); at(st, 10.1, 1.25, -12.25, 2.2, 1.9, .12); st.rotation.x = .5; at(mesh(box, M.brass), 10.1, .68, -10.62, 3, .22, .22); }
  const cellTex = tex(256, 288, (x, w, h) => { x.fillStyle = SAFFRON; x.fillRect(0, 0, w, h); text(x, '42', w / 2, 186, F(800, 142), INK, 'center'); });
  const cell = at(mesh(plane, new THREE.MeshBasicMaterial({ map: cellTex, transparent: true }), phone, false), 0, 0, .17, 1, 1, 1);
  const CELLW = 5.88 * 160 / 1536, CELLH = 2.98 * 180 / 768, CELLP = V(0, 2.98 * (384 - 262) / 768, .172);
  cell.position.copy(CELLP);
  /* glowing frame that leaves cell 42 and becomes the monitor bezel */
  const frame = group(), frameMat = new THREE.MeshBasicMaterial({ color: SAFFRON, fog: false }), bars = [0, 1, 2, 3].map(() => mesh(box, frameMat, frame, false));
  const setFrame = (w, h, b) => { at(bars[0], 0, h / 2, 0, w + b, b, b); at(bars[1], 0, -h / 2, 0, w + b, b, b); at(bars[2], -w / 2, 0, 0, b, h, b); at(bars[3], w / 2, 0, 0, b, h, b); };

  /* ---------- 02 monitor in three layers ---------- */
  const MON = V(9, 4.1, -27), mon = group(); mon.position.copy(MON);
  const wall = tex(1024, 640, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#33695a'); g.addColorStop(1, '#173d33'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#123028'; x.fillRect(0, h - 58, w, 58); for (let i = 0; i < 4; i++) rr(x, 400 + i * 60, h - 46, 36, 34, 8, [SAFFRON, PAPER, BRASS, '#5b9583'][i]); x.fillStyle = '#12302866'; x.fillRect(0, 0, w, 40); text(x, 'Sourabh OS', 24, 29, F(700, 24), PAPER); });
  { const b = card(9.4, 5.9, .35, .22, std('#0d211a', .35, { metalness: .4 }), wall, mon, { inset: .36 }); b.position.z = -.2; at(mesh(box, M.brass, mon), 0, -3.3, -.45, 1.1, 1.4, .2); const base = mesh(slab(4, 2.2, .16, .4), M.brass, mon); base.rotation.x = -Math.PI / 2; base.position.set(0, -4, -.4); }
  const panelTex = (fn, w = 1024, h = 620) => tex(w, h, fn);
  const vmTex = panelTex((x, w, h) => { x.fillStyle = '#33695a'; x.fillRect(0, 0, w, h); text(x, 'TinyVM', 48, 88, F(700, 60), PAPER); [['CPU', 48, 270], ['Memory', 356, 300], ['Boot', 694, 270]].forEach(([n, X, W], i) => { rr(x, X, 140, W, 200, 18, i === 1 ? '#9fd6c5' : '#1b463a'); text(x, n, X + W / 2, 258, F(700, 48), i === 1 ? INK : PAPER, 'center'); }); for (let i = 0; i < 16; i++) x.fillStyle = i % 5 ? '#1b463a' : '#f2b278', x.fillRect(48 + i * 58, 400, 44, 60); });
  const modelTex = panelTex((x, w, h) => { x.fillStyle = '#10261f'; x.fillRect(0, 0, w, h); text(x, 'Model', 48, 88, F(700, 60), PAPER); text(x, 'local or cloud', w - 48, 84, F(500, 34), '#bfe0d5', 'right'); const m = (s, X, Y, c) => text(x, s, X, Y, '500 46px "JetBrains Mono", monospace', c); m('40', 48, 220, '#7fa99b'); m('files: 3 open', 150, 220, '#bfe0d5'); m('41', 48, 310, '#7fa99b'); m('run on each:', 150, 310, '#bfe0d5'); x.fillStyle = '#f2b2782e'; x.fillRect(0, 348, w, 84); m('42', 48, 406, SAFFRON); m('Summarise these notes', 150, 406, PAPER); x.fillStyle = SAFFRON; x.fillRect(742, 366, 24, 50); });
  const layers = [[vmTex, V(1.9, 1.35, .6)], [modelTex, V(.1, .1, 2.9)]].map(([t, to]) => { const g = card(5.7, 3.45, .14, .16, std('#5b9583', .5), t, mon, { inset: .06 }); g.to = to; return g; });
  const fileTex = i => tex(300, 380, (x, w, h) => { x.fillStyle = '#fffdf7'; x.fillRect(0, 0, w, h); x.fillStyle = [BRASS, '#5b9583', SAFFRON][i]; x.fillRect(0, 0, w, 62); text(x, ['notes-a', 'notes-b', 'notes-c'][i], 20, 44, F(700, 36), i === 1 ? '#fff' : INK); x.fillStyle = '#c9c2b2'; for (let r = 0; r < 6; r++) x.fillRect(22, 98 + r * 40, [240, 200, 250, 180, 230, 120][(r + i) % 6], 12); });
  const files = [0, 1, 2].map(i => { const g = card(1.55, 1.95, .08, .08, M.white, fileTex(i), mon); g.to = V(-2.5 + i * 1.95, -2.1 - i * .1, 4.9); return g; });
  const wires = files.map(f => { const c = new THREE.QuadraticBezierCurve3(V(1.35, -.1, 3.0), V((1.35 + f.to.x) / 2, .1, 4.8), V(f.to.x, f.to.y + 1, 4.9)); const w = mesh(new THREE.TubeGeometry(c, 30, .018, 6), new THREE.MeshBasicMaterial({ color: '#f2b278' }), mon, false); const p = mesh(ballG, new THREE.MeshBasicMaterial({ color: SAFFRON }), mon, false); p.scale.setScalar(.1); return { c, w, p }; });

  /* ---------- 03 paper sheet, bill, three slips ---------- */
  const sheet = group(), SHX = 1.5, SHW = 37; sheet.position.set(SHX, .02, -26);
  const sheetTop = mesh(plane, std('#f3ead6', .9), sheet, false); sheetTop.rotation.x = -Math.PI / 2;
  const roll = mesh(cyl, std('#f7ead0', .85), sheet); roll.rotation.x = Math.PI / 2;
  const bandR = mesh(cyl, M.saffron, sheet); bandR.rotation.x = Math.PI / 2;
  const BILL = V(-4.7, .06, -26);
  const billTex = tex(600, 1200, (x, w, h) => { x.fillStyle = '#fffdf7'; x.fillRect(0, 0, w, h); text(x, 'Sample bill', 48, 108, F(800, 66)); text(x, 'Table for three', 48, 168, F(500, 38), '#4c6158'); x.fillStyle = INK; x.fillRect(48, 208, w - 96, 5); [['Samosas', 48], ['Chai', 30], ['Jalebi', 48]].forEach(([n, p], i) => { text(x, n, 48, 480 + i * 92, F(500, 48)); text(x, '₹' + p, w - 48, 480 + i * 92, F(700, 48), INK, 'right'); }); x.fillStyle = INK; x.fillRect(48, 872, w - 96, 5); text(x, 'Total', 48, 960, F(600, 48)); text(x, '₹126', 48, 1104, F(800, 136)); });
  const thirds = [0, 1, 2].map(i => { const g = new THREE.PlaneGeometry(3.7, 2.46), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, (uv.getY(k) + 2 - i) / 3); const m = mesh(g, std('#fff', .85, { map: billTex, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; });
  const slipTex = tex(740, 492, (x, w, h) => { x.fillStyle = '#fffdf7'; x.fillRect(0, 0, w, h); text(x, 'One of three', 44, 82, F(600, 42), '#4c6158'); text(x, '₹42', 38, 282, F(800, 198)); text(x, 'UPI link', 44, 410, F(600, 44)); x.fillStyle = '#4c6158'; x.fillRect(44, 424, 158, 4);
    x.save(); x.translate(566, 246); for (let i = 0; i < 4; i++) { const s = 230 - i * 58; x.lineWidth = 15; x.strokeStyle = i % 2 ? BRASS : INK; x.strokeRect(-s / 2, -s / 2, s, s); } x.restore(); });
  const graphTex = tex(1024, 1024, (x, w) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, w); for (let i = 0; i <= 28; i++) { x.fillStyle = i % 7 ? '#a9d8cd88' : '#5cb8a2aa'; const p = i * w / 28; x.fillRect(p - 1, 0, i % 7 ? 2 : 3, w); x.fillRect(0, p - 1, w, i % 7 ? 2 : 3); } text(x, 'Draw a square with', 54, 926, F(650, 42)); text(x, 'sides 42 steps long', 54, 976, F(650, 42)); });
  const slipFront = std('#fff', .85, { map: slipTex }), graphMat = std('#fff', .9, { map: graphTex });
  const slips = [0, 1, 2].map(i => { const g = group(); const f = mesh(plane, slipFront, g); at(f, 0, 0, .008, 1, 1, 1); if (i === 1) { const b = mesh(plane, graphMat, g); b.rotation.x = Math.PI; b.position.z = -.008; } g.rotation.x = -Math.PI / 2; g.home = V(-10.7 - (i === 1 ? .55 : 0), .1, -26 + (i - 1) * 2.95); g.clip = group(); const pl = mesh(slab(1, .62, .07, .1), M.brass, g.clip); pl.rotation.x = -Math.PI / 2; at(pl, 0, .06, .02); const cy = mesh(cyl, M.brass, g.clip); at(cy, 0, .12, -.3, .1, 1.05, .1); cy.rotation.z = Math.PI / 2; return g; });
  const receipt = mesh(plane, std('#fff', .85, { map: billTex, side: THREE.DoubleSide }));

  /* ---------- Tiny, the robot from the book cover. 100 cover units = 1 ---------- */
  const TM = { shell: std('#f3efe6', .42), joint: std('#d6d0c1', .5), warm: std('#f2b278', .45), visor: std('#10261f', .22), glow: new THREE.MeshBasicMaterial({ color: '#ffd3a0' }),
    face: tex(424, 304, (x, w, h) => { x.fillStyle = '#10261f'; x.fillRect(0, 0, w, h); x.lineCap = 'round'; x.strokeStyle = '#7ef0c8'; x.lineWidth = 25; for (const X of [120, 304]) { x.beginPath(); x.arc(X, 166, 46, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); } x.lineWidth = 19; x.beginPath(); x.moveTo(176, 226); x.quadraticCurveTo(212, 266, 248, 226); x.stroke(); x.fillStyle = '#f28c8c8c'; for (const X of [52, 372]) { x.beginPath(); x.ellipse(X, 232, 28, 16, 0, 0, 7); x.fill(); } }),
    chest: tex(232, 124, (x, w, h) => { x.fillStyle = '#10261f'; x.fillRect(0, 0, w, h); text(x, 'GPT', w / 2, 88, F(900, 70), '#f2b278', 'center'); }) };
  TM.faceM = new THREE.MeshBasicMaterial({ map: TM.face }); TM.chestM = new THREE.MeshBasicMaterial({ map: TM.chest });
  const pillow = (w, h, d, r, b) => { const g = new THREE.ExtrudeGeometry(roundedShape(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 8, curveSegments: 12 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; };
  const TG = { head: pillow(2.64, 2.04, 1.9, .34, .32), body: pillow(2.24, 1.72, 1.6, .24, .26), visor: pillow(2.16, 1.56, .3, .34, .1), chest: pillow(1.2, .66, .14, .12, .04), limb: new THREE.CapsuleGeometry(1, 1, 6, 16), foot: pillow(.72, .34, 1.0, .06, .1), ear: pillow(.34, .7, .6, .06, .1) };
  function tiny(parent, s) {
    const g = group(parent), b = group(g); g.scale.setScalar(s); b.position.y = 2.6;
    mesh(TG.head, TM.shell, b).position.y = 1.0; mesh(TG.body, TM.shell, b).position.y = -1.04; at(mesh(cyl, TM.joint, b), 0, -.1, 0, .36, .3, .36);
    at(mesh(TG.visor, TM.visor, b), 0, .98, .88); at(mesh(plane, TM.faceM, b, false), 0, .98, 1.036, 1.86, 1.3, 1); at(mesh(TG.chest, TM.visor, b), 0, -.9, .8); at(mesh(plane, TM.chestM, b, false), 0, -.9, .875, 1.04, .54, 1);
    at(mesh(cyl, TM.joint, b), 0, 2.2, 0, .05, .5, .05); at(mesh(ballG, TM.glow, b), 0, 2.5, 0, .18, .18, .18);
    for (const q of [-1, 1]) { at(mesh(TG.ear, TM.warm, b), q * 1.4, 1, 0); at(mesh(cyl, TM.joint, b), q * .44, -2.08, 0, .19, .7, .19); at(mesh(TG.foot, TM.warm, b), q * .46, -2.42, .14); }
    const arm = (q, up) => { const a = group(b); a.position.set(q * 1.1, -.62, 0); const l = mesh(cyl, TM.joint, a); at(l, 0, .46, 0, .125, .95, .125); at(mesh(ballG, TM.joint, a), 0, 0, 0, .15, .15, .15); at(mesh(ballG, TM.warm, a), 0, 1, 0, .24, .24, .24); a.rotation.z = up; return a; };
    arm(-1, 2.68); g.wave = arm(1, -.8); return g;
  }
  const tinyBook = tiny(scene, .72); tinyBook.position.set(9.9, 0, .1); tinyBook.rotation.y = .12;
  const tinyChat = tiny(scene, .5); tinyChat.position.set(-6.2, 0, -5.4); tinyChat.rotation.y = -.35;

  /* ---------- 04 graph paper, pencil, cube, tiny game ---------- */
  const G = V(-22, .07, -26), SQ = 4.2, kid = group(); kid.position.copy(G);
  const lines = [0, 1, 2, 3].map(() => mesh(box, M.ink, kid, false));
  const cube = mesh(box, M.mint, kid);
  const pencil = group(kid); { const b = at(mesh(new THREE.CylinderGeometry(1, 1, 1, 6), M.saffron, pencil), 0, 2.3, 0, .17, 3.2, .17); void b; at(mesh(new THREE.CylinderGeometry(1, .12, 1, 6), std('#f0d3a4', .8), pencil), 0, .42, 0, .17, .56, .17); at(mesh(ballG, M.ink, pencil), 0, .1, 0, .035, .1, .035); at(mesh(cyl, M.brass, pencil), 0, 4, 0, .175, .28, .175); at(mesh(cyl, M.mintDark, pencil), 0, 4.28, 0, .16, .34, .16); pencil.rotation.set(-.32, 0, -.5); }
  const land = group(kid); { const add = (g, m, x, y, z, a, b, c, ry = 0) => { const o = at(mesh(g, m, land), x, y, z, a, b, c); o.rotation.y = ry; return o; };
    add(box, M.mintDark, 0, .06, 0, 4, .12, 4); add(box, std('#f3dfb2', .8), .2, .14, .55, .7, .06, 2.9); add(box, std('#f3dfb2', .8), -.6, .14, -.6, 2.3, .06, .7);
    add(cone, M.navy, -1.15, .95, -1.25, .95, 1.8, .95, .3); add(cone, M.white, -1.15, 1.6, -1.25, .37, .7, .37, .3); add(cone, M.blue, -.1, .7, -1.5, .7, 1.25, .7, .8);
    [[1.4, -1.2], [1.65, -.4], [-1.6, .5], [-1.45, 1.4], [1.5, 1.5]].forEach(([x, z], i) => { add(cyl, M.tick, x, .28, z, .07, .35, .07); add(cone, i % 2 ? M.mint : M.blue, x, .75, z, .34, .75, .34, i); });
    add(box, M.white, .95, .42, .3, .62, .62, .62); add(box, M.saffron, .95, 1.02, -.35, .62, .16, .62); add(box, M.saffron, .25, 1.5, -.75, .62, .16, .62); add(cyl, M.brass, .25, 2.2, -.75, .035, 1.3, .035); add(box, M.saffron, .52, 2.62, -.75, .5, .34, .04);
    const m = tiny(land, .26); m.position.set(.2, .17, .95); }

  /* ---------- 05 cards ---------- */
  const C = V(-26, 3.1, 2), CW = 3.3, CH = 4.3;
  const cardTex = (title, bg, draw) => tex(660, 860, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); text(x, title, 44, 88, F(700, 52)); x.fillStyle = INK; x.fillRect(44, 112, w - 88, 4); draw(x, w, h); });
  const notesT = cardTex('Your notes', '#fffdf7', x => { x.fillStyle = '#c9c2b2'; for (let i = 0; i < 13; i++) x.fillRect(44, 170 + i * 50, [560, 520, 570, 430][i % 4], 12); });
  const lessonT = cardTex('Lesson', '#f0d9ae', x => { [['Six rows', 200], ['Seven in each', 256]].forEach(([s, y]) => text(x, s, 44, y, F(600, 44))); for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { x.fillStyle = r < 3 ? SAFFRON : '#a8703a'; x.beginPath(); x.arc(74 + c * 72, 350 + r * 72, 25, 0, 7); x.fill(); } });
  const quizT = cardTex('Quiz', '#c9ebe2', x => { ['36', '42', '48'].forEach((s, i) => { rr(x, 230, 170 + i * 200, 386, 160, 20, '#ffffffb0', INK, 5); text(x, s, 423, 278 + i * 200, F(700, 84), INK, 'center'); }); });
  const qT = cardTex('Flashcard', PAPER, (x, w) => { text(x, 'What is', w / 2, 440, F(700, 104), INK, 'center'); text(x, '6 × 7?', w / 2, 570, F(800, 150), INK, 'center'); });
  const aT = cardTex('Answer', '#bff1e3', (x, w) => { text(x, '42', w / 2, 600, F(800, 330), INK, 'center'); });
  const deck = group(); deck.position.copy(C);
  const side = [[notesT, V(0, .25, -.7), 0], [lessonT, V(-2.55, -.05, -.35), .16], [quizT, V(2.55, -.05, -.5), -.16]].map(([t, p, r]) => { const g = card(CW, CH, .09, .18, M.white, t, deck); g.to = p; g.r = r; return g; });
  const flash = group(deck), flashBody = mesh(slab(1, 1, .1, .045, .004), M.white, flash), qF = at(mesh(plane, new THREE.MeshBasicMaterial({ map: qT, transparent: true }), flash, false), 0, 0, .058, .985, .985, 1), aF = at(mesh(plane, new THREE.MeshBasicMaterial({ map: aT }), flash, false), 0, 0, -.058, .985, .985, 1); aF.rotation.y = Math.PI;
  const blankF = at(mesh(plane, new THREE.MeshBasicMaterial({ color: '#8fe6d0', transparent: true }), flash, false), 0, 0, .06, .985, .985, 1);
  const tab = card(.85, .6, .1, .08, M.saffron, tex(256, 180, (x, w, h) => { x.fillStyle = SAFFRON; x.fillRect(0, 0, w, h); text(x, '42', w / 2, 128, F(800, 110), INK, 'center'); }), deck, { inset: .1 });
  const stand = mesh(slab(8.4, 1.3, .22, .2), M.brass); stand.rotation.x = -Math.PI / 2; stand.position.set(C.x, .13, C.z - .3);

  /* ---------- 06 tokens, attention planes, chat ---------- */
  const W = V(-12, 3.1, -6), D = V(W.x - C.x, 0, W.z - C.z), DL = D.length(); D.normalize(); const YAW = Math.atan2(-D.x, -D.z);
  const WORDS = ['I', 'can', 'count', '42', 'little', 'steps', 'at', 'once'];
  const tokT = WORDS.map(s => tex(320, 200, (x, w, h) => { x.fillStyle = s === '42' ? SAFFRON : PAPER; x.fillRect(0, 0, w, h); text(x, s, w / 2, 126, F(700, s.length > 4 ? 78 : 96), INK, 'center'); }));
  const tokens = WORDS.map((s, i) => card(1.3, .82, .2, .1, s === '42' ? M.saffron : M.white, tokT[i], scene, { inset: .1 }));
  const attT = tex(512, 400, (x, w, h) => { x.fillStyle = '#8fd0bc2c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d5f2e8'; x.lineWidth = 7; x.strokeRect(4, 4, w - 8, h - 8); for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { const v = Math.abs(Math.sin(r * 3.1 + c * 1.7)); x.fillStyle = `rgba(213,242,232,${.1 + v * .5})`; x.beginPath(); x.arc(46 + c * 60, 46 + r * 62, 6 + v * 9, 0, 7); x.fill(); } });
  const planes = [0, 1, 2, 3].map(i => { const g = group(), m = new THREE.MeshBasicMaterial({ map: attT, transparent: true, side: THREE.DoubleSide, depthWrite: false }), p = new THREE.MeshBasicMaterial({ color: '#fdf1d8', transparent: true, side: THREE.DoubleSide, depthWrite: false }); mesh(plane, m, g, false); const pg = mesh(plane, p, g, false); pg.position.z = .004; g.m = m; g.p = p; g.at = V(0, 0, 0).copy(C).addScaledVector(D, 5.6 + i * 1.6).setY(2.75); return g; });
  const links = []; { const rt = V(Math.cos(YAW), 0, -Math.sin(YAW)); const pt = (i, a, b) => planes[i].at.clone().addScaledVector(rt, a).add(V(0, b, 0)); [[0, 0, 0, 1, .9, .6, 1], [0, 0, 0, 1, -1.1, -.5, 0], [1, .9, .6, 2, .2, .9, 1], [1, -1.1, -.5, 2, -.8, .3, 0], [2, .2, .9, 3, 1.1, -.2, 1], [2, -.8, .3, 3, 1.1, -.2, 0]].forEach(([a, x, y, b, u, v, hot]) => { const p = pt(a, x, y), q = pt(b, u, v), m = mesh(cyl, new THREE.MeshBasicMaterial({ color: hot ? MINT : '#8fc2b2' }), scene, false); links.push({ m, p, q, k: a, r: hot ? .035 : .018 }); }); }
  const chatT = tex(1024, 760, (x, w, h) => { x.fillStyle = PAPER; x.fillRect(0, 0, w, h); x.fillStyle = '#d6b283'; x.fillRect(0, 0, w, 84); [0, 1, 2].forEach(i => { x.fillStyle = '#12302899'; x.beginPath(); x.arc(46 + i * 38, 42, 11, 0, 7); x.fill(); }); text(x, 'TinyGPT', w / 2, 58, F(700, 44), INK, 'center'); rr(x, 420, 130, 556, 112, 30, SAFFRON); text(x, 'Once there was a', 460, 202, F(600, 52)); rr(x, 48, 290, 720, 236, 30, '#dcefe8'); ['small robot who', 'liked to count', 'its steps.'].forEach((s, i) => text(x, s, 90, 362 + i * 66, F(500, 52))); rr(x, 48, 612, 928, 96, 26, '#fff', '#12302855', 4); text(x, 'Illustrative example', 84, 676, F(500, 42), '#4c6158'); });
  const chat = card(5.6, 4.15, .2, .16, M.ink, chatT, scene, { inset: .16 }); const CHAT = V(-9.9, 3.2, -6.2); chat.position.copy(CHAT); chat.rotation.y = -.34;
  const chatFoot = at(mesh(box, M.brass, chat), 0, -2.5, -.1, 2.2, 1.0, .14);

  /* ---------- 07 the book ---------- */
  const K = V(6.2, 0, 1.2), BW = 3.4, BH = 4.86, BT = .52, book = group();
  const linen = tex(512, 512, (x, w) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 3) { x.fillStyle = `rgba(255,255,255,${.08 + Math.random() * .28})`; x.fillRect(i, 0, 1.4, w); x.fillStyle = `rgba(0,0,0,${.05 + Math.random() * .25})`; x.fillRect(0, i, w, 1.4); } });
  linen.colorSpace = THREE.NoColorSpace; linen.wrapS = linen.wrapT = THREE.RepeatWrapping; linen.repeat.set(2, 2.6);
  const cloth = c => std(c, .82, { bumpMap: linen, bumpScale: 1.2 });
  const edge = tex(64, 256, (x, w, h) => { x.fillStyle = '#fbeed2'; x.fillRect(0, 0, w, h); for (let i = 0; i < h; i += 5) { x.fillStyle = i % 3 ? '#c9b48c88' : '#a98f6288'; x.fillRect(0, i, w, 1.6); } });
  const coverMap = new THREE.Texture(coverImg); coverMap.colorSpace = THREE.SRGBColorSpace; coverMap.anisotropy = maxAniso; coverMap.needsUpdate = true;
  const pageT = tex(680, 940, (x, w, h) => { x.fillStyle = '#fff8e8'; x.fillRect(0, 0, w, h); text(x, '42', w - 56, 84, F(700, 46), INK, 'right'); text(x, 'A small model', 62, 176, F(700, 56)); x.fillStyle = '#cfc3a8'; for (let i = 0; i < 6; i++) x.fillRect(62, 230 + i * 38, [540, 556, 520, 550, 536, 320][i], 9); rr(x, 62, 490, 556, 230, 12, '#dcefe8'); [0, 1, 2, 3].forEach(i => rr(x, 100 + i * 125, 590 - i * 26, 86, 90 + i * 26, 6, i === 3 ? SAFFRON : '#2f5d50')); x.fillStyle = '#cfc3a8'; for (let i = 0; i < 3; i++) x.fillRect(62, 772 + i * 38, [540, 520, 400][i], 9); });
  const backCover = at(mesh(box, cloth('#2f5d50'), book), 0, .04, 0, BW, .08, BH);
  const block = mesh(box, [0, 1, 2, 3, 4, 5].map(i => i === 2 || i === 3 ? M.paper : std('#fff', .9, { map: edge })), book); at(block, -.05, .08 + BT / 2, 0, BW - .22, BT, BH - .2);
  const pageTop = mesh(plane, std('#fff', .9, { map: pageT }), book, false); pageTop.rotation.x = -Math.PI / 2; at(pageTop, -.05, .084 + BT, 0, BW - .22, BH - .2, 1);
  at(mesh(box, cloth('#173d33'), book), -BW / 2 - .03, .06 + BT / 2, 0, .09, BT + .16, BH);
  const hinge = group(book); hinge.position.set(-BW / 2, .13 + BT, 0); at(mesh(box, cloth('#2f5d50'), hinge), BW / 2, 0, 0, BW, .08, BH);
  const coverMat = std('#fff', .62, { map: coverMap }), cover = mesh(plane, coverMat, hinge, false); cover.rotation.x = -Math.PI / 2; at(cover, BW / 2, .043, 0, BW, BH, 1);
  const curlG = new THREE.PlaneGeometry(1, 1, 24, 1), curl = group(book); mesh(curlG, std('#fff', .9, { map: pageT }), curl); mesh(curlG, std('#fff6e2', .9, { side: THREE.BackSide }), curl);
  const bendPage = (theta, bend) => { const p = curlG.attributes.position, n = 24, w = BW - .22; let x = -BW / 2 + .06, y = .1 + BT; for (let i = 0; i <= n; i++) { for (const r of [0, 1]) p.setXYZ(r * (n + 1) + i, x, y, (r ? 1 : -1) * (BH - .2) / 2); const a = theta + bend * (i / n - .35); x += Math.cos(a) * w / n; y += Math.sin(a) * w / n; } p.needsUpdate = true; curlG.computeVertexNormals(); };

  /* =================================================================
     pose(t): every object, from scroll position alone
     ================================================================= */
  const live = { flip: 0, call: 1, px: 0, py: 0 };            // time-based extras: card flip, replayed call, pointer
  const A = V(), B = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
  const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(E.set(x, y, z, 'YXZ'));
  const flat = quat(-Math.PI / 2, 0, 0);
  phone.updateMatrixWorld(); const cellW = phone.localToWorld(CELLP.clone().setZ(.22)), cellQ = phone.quaternion.clone(), screenC = MON.clone().add(V(0, 0, .06));

  function pose(t) {
    /* ball */
    const roll01 = Math.pow(ease(t, 0, 1.12), .92), hop = seg(t, 1.05, 1.27);
    if (hop <= 0) onTrack(seg(t, 0, 1.05) ** 1.6 * .999); else { const h = drop(hop), k = Math.min(1, hop / .62); ball.position.set(mix(endPos.x, RECESS.x, k), RECESS.y + (endPos.y - RECESS.y) * h, mix(endPos.z, RECESS.z, k)); Q.setFromAxisAngle(A.set(1, 0, .4).normalize(), 2 * Math.PI * ease(hop, 0, .95)); ball.quaternion.copy(Q).multiply(qEnd); }
    void roll01;
    if (live.call < 1) { const c = live.call; ball.position.y = RECESS.y + (c < .3 ? 1.5 * (1 - (1 - c / .3) ** 2) : 1.5 * drop((c - .3) / .7)); ball.quaternion.copy(Q.setFromAxisAngle(A.set(1, 0, 0), 2 * Math.PI * ease(c, 0, .65))).multiply(qEnd); }
    const g0 = frames[12]; gate.position.copy(g0.p).addScaledVector(g0.up, mix(.4, -.55, ease(t, 0, .03))); gate.visible = t < .2;
    /* cell 42 and the glowing frame */
    const lit = live.call < 1 ? seg(live.call, .62, .72) : seg(t, 1.24, 1.3), pop = 1 + .28 * Math.sin(Math.PI * (live.call < 1 ? seg(live.call, .62, 1) : seg(t, 1.24, 1.42)));
    cell.visible = lit > 0; cell.material.opacity = lit; cell.scale.set(CELLW * pop, CELLH * pop, 1); cell.position.z = .172 + (pop - 1) * .5;
    const fk = ease(t, 1.72, 2.02); frame.visible = t > 1.66 && t < 2.5;
    if (frame.visible) { frame.position.lerpVectors(cellW, screenC, fk); frame.position.y += Math.sin(fk * Math.PI) * 1.6; frame.quaternion.slerpQuaternions(cellQ, Q2.identity(), fk); const a = ease(t, 1.66, 1.72), out = 1 - ease(t, 2.2, 2.5); setFrame(mix(CELLW, 9.12, fk), mix(CELLH, 5.62, fk), mix(.05, .16, fk) * a * Math.max(.01, out)); }
    /* monitor layers */
    const ex = ease(t, 2.04, 2.34) * (1 - ease(t, 3.0, 3.18));
    layers.forEach((g, i) => { const k = clamp(ex * 1.15 - i * .07); g.visible = k > .002; g.position.set(g.to.x * k, g.to.y * k, .06 + g.to.z * k); g.scale.setScalar(mix(.5, 1, k)); });
    files.forEach((g, i) => { const k = ease(t, 2.14 + i * .03, 2.36 + i * .03) * (1 - ease(t, 3.0, 3.16)); g.visible = k > .002 && !(i === 2 && t > 2.76); g.position.set(mix(.5, g.to.x, k), mix(-.6, g.to.y, k), mix(.1, g.to.z, k)); g.scale.setScalar(Math.max(.01, k)); const s = ease(t, 2.4 + i * .05, 2.6 + i * .05), w = wires[i]; w.w.visible = s > 0 && t < 2.95; w.w.geometry.setDrawRange(0, Math.floor(30 * s) * 36); w.p.visible = s > 0 && s < 1; w.c.getPoint(s, w.p.position); });
    /* file c slides out as the bill */
    const rk = ease(t, 2.76, 3.06), rs = ease(t, 2.6, 2.76); receipt.visible = t > 2.6 && t < 3.1;
    if (receipt.visible) { A.copy(MON).add(files[2].to).add(B.set(0, -1.4 * rs, -.06)); receipt.position.lerpVectors(A, BILL, rk); receipt.position.y += Math.sin(rk * Math.PI) * 3; receipt.quaternion.slerpQuaternions(Q2.identity(), flat, rk); receipt.rotateZ(Math.sin(rk * Math.PI) * -.5); const s = mix(1.5, 3.7, rk); receipt.scale.set(s, mix(mix(.6, 3, rs), 7.38, rk), 1); }
    /* paper sheet unrolls right to left */
    const un = ease(t, 2.76, 3.1) * (1 - ease(t, 5.2, 5.5)) + ease(t, 7.76, 7.97), sw = Math.max(.02, SHW * un), rr0 = mix(.95, .3, un); sheetTop.scale.set(sw, 23, 1); sheetTop.position.set(-sw / 2, 0, 0); roll.scale.set(rr0, 23.2, rr0); roll.position.set(-sw, rr0, 0); bandR.scale.set(rr0 + .03, 1.4, rr0 + .03); bandR.position.set(-sw, rr0, 0); bandR.visible = un < .01; sheet.visible = t > 2.62; sheet.position.y = mix(-2.4, .02, ease(t, 2.62, 2.78));
    /* bill in thirds, slips out from under */
    const sp = ease(t, 3.2, 3.5); thirds.forEach((m, i) => { m.visible = t >= 3.06; m.position.set(BILL.x, BILL.y + (2 - i) * .002, BILL.z + (i - 1) * mix(2.46, 2.95, sp)); });
    slips.forEach((g, i) => {
      const k = ease(t, 3.24 + i * .05, 3.52 + i * .05), hold = ease(t, 3.5 + i * .03, 3.6 + i * .03), go = i === 1 ? ease(t, 3.74, 4.12) : 0; g.visible = t > 3.2;
      A.set(mix(BILL.x, g.home.x, k), mix(.03, g.home.y, k), g.home.z); g.position.lerpVectors(A, G, go); g.position.y += Math.sin(go * Math.PI) * 4.5 + Math.sin(k * Math.PI) * .25;
      g.quaternion.copy(flat); g.rotateZ((i - 1) * .035 * k * (1 - go)); g.rotateX(Math.PI * go); g.scale.set(mix(3.7, 9.6, go), mix(2.46, 9.6, go), 1);
      g.clip.visible = t > 3.48 && go < .02; g.clip.position.set(g.home.x + .2, g.home.y + mix(3, 0, hold), g.home.z - 1.08);
    });
    /* square, pencil, cube, landscape */
    kid.visible = t > 3.9; const dr = seg(t, 4.1, 4.36) * 4, h = SQ / 2, up = ease(t, 4.36, 4.58), late = t > 5.6 ? 1 : 0;
    const cs = [[-h, h], [h, h], [h, -h], [-h, -h], [-h, h]]; let px = -h, pz = h;
    lines.forEach((l, i) => { const k = clamp(dr - i), a = cs[i], b = cs[i + 1]; l.visible = k > 0; const ex2 = mix(a[0], b[0], k), ez = mix(a[1], b[1], k); if (k > 0) { px = ex2; pz = ez; } at(l, (a[0] + ex2) / 2, .02, (a[1] + ez) / 2, Math.abs(ex2 - a[0]) + .08, .03, Math.abs(ez - a[1]) + .08); });
    const pa = ease(t, 4.36, 4.52), pin = 1 - ease(t, 4.02, 4.12); pencil.position.set(px + pa * 5.4, .03 + pa * .2 + pin * 5, pz + pa * 1.5); pencil.rotation.z = mix(-.5, -1.46, pa);
    const ch = 3.4 * up; cube.visible = up > 0; at(cube, 0, ch / 2, 0, SQ, Math.max(.01, ch), SQ);
    const gr = late ? 1 : ease(t, 4.46, 4.66) * (1 - ease(t, 4.74, 4.84)); land.visible = gr > .001; land.position.y = ch; land.scale.set(1, Math.max(.001, gr), 1);
    /* cards */
    deck.visible = stand.visible = t > 4.78; const fl = ease(t, 4.8, 5.1), fan = ease(t, 5.06, 5.3);
    if (deck.visible) {
      A.copy(G).add(B.set(0, 3.47, 0)).sub(C); flash.position.set(mix(A.x, 0, fl), mix(A.y, 0, fl) + Math.sin(fl * Math.PI) * 2.2, mix(A.z, .35, fl)); Q.slerpQuaternions(flat, Q2.identity(), fl); flash.quaternion.copy(Q); flash.rotateY(Math.PI * live.flip); flash.position.z += Math.sin(live.flip * Math.PI) * 1.4; flash.scale.set(mix(SQ, CW, fl), mix(SQ, CH, fl), 1);
      blankF.material.opacity = 1 - ease(t, 4.86, 5.02); blankF.visible = blankF.material.opacity > .01; qF.visible = !blankF.visible || fl > 0; stand.scale.setScalar(Math.max(.01, ease(t, 4.8, 5.02)));
      side.forEach((g, i) => { const k = i ? fan : ease(t, 4.9, 5.08); g.scale.setScalar(Math.max(.01, k)); g.position.set(g.to.x * fan, mix(-.4, g.to.y * (i ? 1 : fan * 3), k), g.to.z); g.rotation.z = g.r * fan; });
      const lie = ease(t, 5.9, 6.12) * (1 - ease(t, 6.98, 7.2)); deck.rotation.x = -Math.PI / 2 * lie; deck.position.set(C.x - lie * 5, mix(C.y, .5, lie), C.z + lie * 10); stand.position.set(C.x - lie * 5, .13, C.z - .3 + lie * 10); tab.scale.setScalar(Math.max(.01, fan)); tab.position.set(1, CH / 2 + .24 * fan, .2);
    }
    /* tokens leave the card's edge */
    tokens.forEach((g, i) => {
      const k = ease(t, 5.7 + i * .012, 6.02 + i * .022), show = ease(t, 5.62, 5.72); g.visible = t > 5.62; if (!g.visible) return; const hero = i === 3;
      A.set(C.x + CW / 2 + .1, C.y + 1.8 - i * .5, C.z + .4); const run = hero ? ease(t, 6.0, 6.52) : 0;
      B.copy(C).addScaledVector(D, hero ? mix(3.4, 11.4, run) : 7.6 + (i > 3 ? i - 1 : i) * 1.35).setY(hero ? 2.75 : .46); if (!hero) B.addScaledVector(A.set(Math.cos(YAW), 0, -Math.sin(YAW)), 3 + (i % 2) * .5); if (!hero) A.set(C.x + CW / 2 + .1, C.y + 1.8 - i * .5, C.z + .4);
      const rest = hero ? ease(t, 6.72, 6.95) : 0; B.y = mix(B.y, .5, rest); g.position.lerpVectors(A, B, k); g.position.y += Math.sin(k * Math.PI) * .9; g.rotation.set(0, mix(0, YAW + .35, k), 0); g.scale.set(mix(.2, 1, k) * show || .01, mix(.6, 1, k) * show || .01, 1);
    });
    /* attention planes, then pages */
    planes.forEach((g, i) => {
      const inn = ease(t, 5.82 + i * .04, 6.06 + i * .04), turn = ease(t, 6.74, 6.88), fly = ease(t, 6.82 + i * .015, 7.1 + i * .015); g.visible = inn > 0 && t < 7.16; if (!g.visible) return;
      A.copy(K).add(B.set(-.05, .72 + i * .02, 0)); g.position.lerpVectors(g.at, A, fly); g.position.y += Math.sin(fly * Math.PI) * 2.4 + (1 - inn) * -1.4;
      Q.copy(quat(0, YAW + turn * 1.25, 0)); g.quaternion.slerpQuaternions(Q, flat, fly); g.scale.set(mix(4.3, BW - .22, fly), mix(3.35, BH - .2, fly) * inn, 1); g.m.opacity = inn * (1 - fly * .9); g.p.opacity = fly;
    });
    links.forEach(l => { const k = ease(t, 6.12 + l.k * .09, 6.24 + l.k * .09), o = 1 - ease(t, 6.7, 6.76); l.m.visible = k > 0 && o > 0; if (!l.m.visible) return; A.lerpVectors(l.p, l.q, k); B.subVectors(A, l.p); const L = B.length(); l.m.position.addVectors(l.p, A).multiplyScalar(.5); l.m.quaternion.setFromUnitVectors(UP, B.normalize()); l.m.scale.set(l.r * o, L, l.r * o); });
    const ci = ease(t, 5.96, 6.2); chat.visible = ci > 0; chat.scale.setScalar(Math.max(.01, ci)); chat.position.set(CHAT.x, mix(1, CHAT.y, ci), CHAT.z); chatFoot.visible = ci > .5;
    tinyChat.visible = t > 5.9; tinyBook.wave.rotation.z = tinyChat.wave.rotation.z = -.72 + Math.sin(t * 34) * .3;
    /* book */
    const open = ease(t, 6.7, 6.95) * (1 - ease(t, 7.18, 7.36)), lift = ease(t, 7.12, 7.4) * (1 - ease(t, 7.76, 7.95)); hinge.rotation.z = open * 2.86;
    curl.visible = open > .3 && t > 7.02; if (curl.visible) { const c = ease(t, 7.05, 7.24); bendPage(mix(2.75, .02, c), Math.sin(c * Math.PI) * 1.5); } pageTop.visible = open > .001;
    book.position.set(K.x, mix(0, 1.75, lift), K.z); book.rotation.set(lift * .98, mix(-.12, .1, lift), 0, 'YXZ');
  }

  /* ---------- camera ---------- */
  const dark = new THREE.Color(INK), light = new THREE.Color('#f3ead6'), tan = Math.tan(16 * Math.PI / 180);
  function aim(t, w, h, f) { /* f: free area for the model {w,h,x,y} as fractions of the frame */
    const [, tx, ty, tz, az, pi, fw, fh, shift, fn, ff, tone] = camTrack(t), a = (az + live.px * 1.6) * Math.PI / 180, p = clamp(pi + live.py * 1.1, 2, 88) * Math.PI / 180, asp = w / h;
    const dist = Math.max(fw / (2 * tan * asp * mix(f.w, .94, seg(t, 7.75, 8))), fh / (2 * tan * f.h)); cam.aspect = asp;
    cam.position.set(tx + dist * Math.sin(a) * Math.cos(p), ty + dist * Math.sin(p), tz + dist * Math.cos(a) * Math.cos(p)); cam.lookAt(tx, ty, tz);
    cam.setViewOffset(w, h, (.5 - f.x) * w * shift, (.5 - f.y) * h * mix(.3, 1, shift), w, h); cam.near = Math.max(.2, dist * .03); cam.far = dist * 8 + 60; cam.updateProjectionMatrix();
    scene.background.copy(dark).lerp(light, tone); scene.fog.color.copy(scene.background); scene.fog.near = dist * fn; scene.fog.far = dist * ff;
    const s = clamp(dist * .62, 9, 40); sun.target.position.set(tx, 0, tz); sun.position.copy(sun.target.position).addScaledVector(SUN, 60); const c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 5; c.far = 130; c.updateProjectionMatrix();
    return tone;
  }
  let vw = 0, vh = 0;

  /* ---------- social links as tambola balls on brass shelves. Positions come from the HTML links ---------- */
  const social = (() => {
    let sc, balls, shelves, scam, light2, U = 60, W = 1, H = 1; const G = new THREE.Color('#F2B278');
    const build = items => {
      sc = new THREE.Scene(); sc.background = G; sc.environment = scene.environment; scam = new THREE.PerspectiveCamera(9, 1, 1, 400);
      light2 = new THREE.DirectionalLight('#fff6ea', 2.5); light2.castShadow = true; light2.shadow.mapSize.set(2048, 1024); light2.shadow.radius = 7; light2.shadow.bias = -.0005; light2.shadow.normalBias = .03; sc.add(light2, light2.target);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 100), new THREE.ShadowMaterial({ color: '#6b3a12', opacity: .26 })); wall.position.z = -1.5; wall.receiveShadow = true; sc.add(wall);
      shelves = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(box, std('#2c5b4d', .4)); o.castShadow = o.receiveShadow = true; sc.add(o); return o; });
      balls = items.map(({ mark, color }) => {
        const map = tex(1024, 512, (x, w, h) => { x.fillStyle = color; x.fillRect(0, 0, w, h); for (const u of [.25, .75]) { const X = u * w; x.fillStyle = '#00000038'; x.beginPath(); x.arc(X, h / 2, 101, 0, 7); x.fill(); x.fillStyle = '#FFF9EC'; x.beginPath(); x.arc(X, h / 2, 94, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 3.5; x.beginPath(); x.arc(X, h / 2, 83, 0, 7); x.stroke(); text(x, mark, X, h / 2 + (mark === 'in' || mark === 'f' ? 33 : 31), F(900, mark.length > 1 ? 84 : 98), INK, 'center'); } });
        const o = new THREE.Mesh(ballG, new THREE.MeshPhysicalMaterial({ map, roughness: .34, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: .75 })); o.castShadow = o.receiveShadow = true; o.hop = 0; sc.add(o); return o; });
    };
    return {
      layout(items, w, h, dpr) {
        if (!sc) build(items); W = w; H = h; U = items[0].r; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
        const D = h / U / 2 / Math.tan(4.5 * Math.PI / 180); scam.aspect = w / h; scam.position.set(0, 0, D); scam.far = D + 30; scam.updateProjectionMatrix();
        const rows = new Map(); items.forEach((it, i) => { const b = balls[i]; b.tx = (it.x - w / 2) / U; b.ty = (h / 2 - it.y) / U; const k = Math.round(it.y); rows.set(k, [...(rows.get(k) || []), b]); });
        [...rows.values()].forEach(row => row.forEach((b, n) => { b.order = row.length - 1 - n; }));
        shelves.forEach((o, i) => { const row = [...rows.values()][i]; o.visible = !!row; if (row) { o.position.set(0, row[0].ty - 1.12, 0); o.scale.set(w / U + 4, .22, 1.7); } });
        light2.position.set(-7, 11, 13); const c = light2.shadow.camera, sw = w / U / 2 + 3, sh = h / U / 2 + 3; c.left = -sw; c.right = sw; c.top = sh; c.bottom = -sh; c.near = 1; c.far = 50; c.updateProjectionMatrix();
      },
      /* secs since entry, pointer in px or null, index under the pointer or focus */
      render(secs, ptr, hot) {
        balls.forEach((b, i) => {
          const k = clamp((secs - b.order * .13) / 1.9), e = 1 - (1 - k) ** 3, from = -W / U / 2 - 3, x = mix(from, b.tx, e);
          b.hop = hot === i && !b.was ? secs : b.hop; b.was = hot === i; const j = b.hop ? clamp((secs - b.hop) / .85) : 1, up = j < 1 ? (j < .72 ? 1.15 * (1 - ((j - .36) / .36) ** 2) : .16 * (1 - ((j - .86) / .14) ** 2)) : 0;
          b.position.set(x, b.ty + up, 0);
          const calm = ease(secs, 1.9, 2.8), lx = ptr ? clamp((ptr[0] - W / 2) / U - x, -9, 9) * .062 : Math.sin(secs * 1.1 + i * .8) * .26, ly = ptr ? clamp(b.ty - (H / 2 - ptr[1]) / U, -4, 4) * .07 : Math.sin(secs * .9 + i * 1.3) * .09;
          b.ry = mix(b.ry || 0, lx * calm, .12); b.rx = mix(b.rx || 0, ly * calm, .12);
          b.rotation.set(b.rx, b.ry + (j < 1 ? 2 * Math.PI * ease(j, 0, .8) : 0), (b.tx - x), 'ZYX');
        });
        renderer.render(sc, scam);
      },
      reset() { balls?.forEach(b => { b.hop = 0; b.was = false; b.rx = b.ry = 0; }); },
      dispose() { sc?.traverse(o => { if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); light2?.shadow.map?.dispose(); }
    };
  })();
  const world = {
    live, social, canvas: renderer.domElement, dirty() {},
    size(w, h, dpr) { vw = w; vh = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    render(t, free) { pose(t); const tone = aim(t, vw, vh, free); renderer.render(scene, cam); return tone; },
    still(t, w, h) { const o = [vw, vh, renderer.getPixelRatio()]; this.size(w, h, 1); live.px = live.py = 0;
      pose(t); aim(t, w, h, { w: .94, h: .9, x: .5, y: .5 });
      renderer.render(scene, cam); const u = renderer.domElement.toDataURL('image/jpeg', .88); if (o[0]) this.size(...o); return u; },
    info: () => renderer.info.render,
    dispose() { social.dispose(); scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); }); }); scene.environment?.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); }
  };
  return world;
}

/* =====================================================================
   PAGE: scroll → t, chapter copy, index, motion switch, two demos
   ===================================================================== */
{
  const $ = s => document.querySelector(s), root = document.documentElement, ac = new AbortController(), on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { signal: ac.signal, ...o });
  const stage = $('#stage'), journey = $('#journey'), rail = $('#rail'), copies = CHAPTERS.map(s => s.querySelector('.copy')), scrimD = $('.scrim.d'), scrimL = $('.scrim.l'), peek = $('.peek'), topD = $('.top.d'), topL = $('.top.l');
  let world = null, motion = false, marks = [], tNow = 0, raf = 0, last = 0, tweens = new Set(), active = -1, free = { w: .55, h: .84, x: .715, y: .52 }, stills = false, lastW = 0, pointer = [0, 0];

  /* optional entries */
  document.querySelectorAll('[data-opt]').forEach(a => { const v = SITE[a.dataset.opt]; if (!v) return a.remove(); a.href = a.dataset.opt === 'email' ? 'mailto:' + v : v; if (a.dataset.opt === 'email') a.textContent = v; a.hidden = false; });
  if (SITE.talks.length) { const u = $('#talkLinks'); SITE.talks.forEach(k => { const li = document.createElement('li'), a = document.createElement('a'); a.href = k.url; a.textContent = k.title; li.append(a); u.append(li); }); u.hidden = false; }
  
  /* progress rail */
  rail.innerHTML = '<p aria-hidden="true"></p>' + TITLES.map((c, i) => `<a href="${c.href}" aria-label="${i + 1} of 7, ${c.name}"><span>${i === 6 ? 'The book' : c.name}</span></a>`).join('');
  const railLinks = [...rail.querySelectorAll('a')], idxLinks = [...document.querySelectorAll('#indexList a')];
  const setActive = i => { if (i === active) return; active = i; [railLinks, idxLinks].forEach(l => l.forEach((a, k) => k === i - 1 ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); const s = i > 0 && i < 8 ? `0${i} / 07` : ''; rail.firstChild.textContent = s; $('#count').textContent = s; rail.classList.toggle('off', !s); };

  /* index panel */
  const work = $('#work'), panel = $('#index'), openMenu = (o, back) => { panel.hidden = !o; work.setAttribute('aria-expanded', o); root.classList.toggle('menu-open', o); if (o) panel.querySelector('a').focus(); else if (back) work.focus(); };
  on(work, 'click', () => openMenu(panel.hidden));
  on(document, 'keydown', e => { if (e.key === 'Escape' && !panel.hidden) openMenu(false, true); });
  on(document, 'pointerdown', e => { if (!panel.hidden && !panel.contains(e.target) && !work.contains(e.target)) openMenu(false); });
  on(panel, 'click', e => { if (e.target.closest('a')) openMenu(false); });
  on(panel, 'focusout', e => { if (e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== work) openMenu(false); });

  /* where each chapter's copy is pinned, turned into t */
  function layout() {
    if (!motion) return; const h = stage.clientHeight, w = stage.clientWidth, narrow = w <= 900; let topMin = h;
    copies.forEach((c, i) => { const ch = c.offsetHeight, bar = 68; const top = narrow ? h - ch - (i ? 22 : 78) : Math.max(bar + 6, (h - ch) / 2 + (i ? 14 : 4)); const y = ch > h - bar - 8 ? h - ch - 12 : narrow && i ? Math.min(top, h * .57) : top; c.style.setProperty('--top', y + 'px'); topMin = Math.min(topMin, y); });
    const base = journey.getBoundingClientRect().top + scrollY; marks = [];
    CHAPTERS.forEach((s, i) => { const run = s.querySelector('.run') || s, a = run.offsetTop + (run === s ? 0 : s.offsetTop * (run.offsetParent === s)), top = parseFloat(copies[i].style.getPropertyValue('--top')), pin0 = base + a - top, pin1 = base + a + run.offsetHeight - top - copies[i].offsetHeight; if (i) marks.push([pin0, i + .2], [Math.max(pin0 + 40, pin1), i + .75]); else marks.push([0, 0], [Math.max(60, pin1), .5]); });
    marks.push([base + journey.offsetHeight - h, 8]);
    const vis = clamp((topMin - 60) / h, .22, .5);
    free = narrow ? { w: .92, h: vis * .92, x: .5, y: (62 + (topMin - 62) / 2) / h } : { w: .52, h: .8, x: .712, y: .53 };
    world.size(w, h, Math.min(devicePixelRatio || 1, narrow ? 1.25 : 1.5)); lastW = w;
  }
  const targetT = () => { const y = scrollY; for (let i = 1; i < marks.length; i++) if (y <= marks[i][0]) { const [a, p] = marks[i - 1], [b, q] = marks[i]; return mix(p, q, clamp((y - a) / Math.max(1, b - a))); } return 8; };

  /* the one renderer moves down to the social shelf when that is on screen, and back again */
  const dock = $('#dock'), marks3d = [...document.querySelectorAll('.soc i')]; let docked = false, dockAt = 0, dockRaf = 0, dockPtr = null, dockHot = -1;
  const nearDock = () => { const b = dock.getBoundingClientRect(); return b.top < innerHeight + 40 && b.bottom > -40; };
  const dockLayout = () => { const b = dock.getBoundingClientRect(); world.social.layout(marks3d.map(m => { const q = m.getBoundingClientRect(); return { mark: m.dataset.mark, color: m.closest('a').style.getPropertyValue('--c').trim(), x: q.left - b.left + q.width / 2, y: q.top - b.top + q.height / 2, r: q.width / 2 }; }), b.width, b.height, Math.min(devicePixelRatio || 1, innerWidth <= 900 ? 1.5 : 2)); };
  const dockFrame = now => { dockRaf = 0; if (!docked || document.hidden) return; dockAt ||= now; world.social.render((now - dockAt) / 1000, dockPtr, dockHot); dockRaf = requestAnimationFrame(dockFrame); };
  function checkDock() {
    const want = motion && !!world && nearDock(); if (want === docked) return; docked = want; root.classList.toggle('docked', docked); cancelAnimationFrame(dockRaf); dockRaf = 0;
    if (docked) { dock.append(world.canvas); dockAt = 0; world.social.reset(); dockLayout(); dockRaf = requestAnimationFrame(dockFrame); }
    else if (world) { stage.prepend(world.canvas); if (motion) layout(); }
  }
  marks3d.forEach((m, i) => { const a = m.closest('a'); on(a, 'pointerenter', () => { dockHot = i; }); on(a, 'pointerleave', () => { dockHot = -1; }); on(a, 'focus', () => { dockHot = i; }); on(a, 'blur', () => { dockHot = -1; }); });
  on($('.connect'), 'pointermove', e => { if (e.pointerType !== 'mouse') return; const b = dock.getBoundingClientRect(); dockPtr = [e.clientX - b.left, e.clientY - b.top]; });
  on($('.connect'), 'pointerleave', () => { dockPtr = null; });

  /* draw only when something changed */
  const kick = () => { if (!raf && motion && !document.hidden) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0; if (!motion) return; checkDock(); const goal = targetT(), d = goal - tNow;
    if (Math.abs(d) > 1.3) { tNow = goal; world.canvas.animate?.([{ opacity: .25 }, { opacity: 1 }], 380); } else tNow = Math.abs(d) < .0006 ? goal : tNow + d * (1 - Math.exp(-Math.min(120, now - (last || now - 16)) / 95)); last = tNow === goal ? 0 : now;
    for (const w of [...tweens]) if (w(now)) tweens.delete(w);
    const L = world.live, gx = pointer[0] * (1 - seg(tNow, .2, .8)), gy = pointer[1] * (1 - seg(tNow, .2, .8)); L.px += (gx - L.px) * .08; L.py += (gy - L.py) * .08;
    const off = scrollY > journey.offsetTop + journey.offsetHeight; if (off) afterTone(); else paint();
    if (tNow !== goal || tweens.size || Math.abs(gx - L.px) + Math.abs(gy - L.py) > .004) kick();
  }
  function paint() {
    const tone = world.render(tNow, free); let read = 0;
    copies.forEach((c, i) => { const a = i ? seg(tNow, i + .03, i + .18) : 1, b = 1 - seg(tNow, i ? i + .77 : .5, i ? i + .92 : .72), o = Math.min(a, b); c.style.opacity = o; c.classList.toggle('off', o < .35); read = Math.max(read, o); });
    scrimD.style.opacity = read * (1 - seg(tone, .3, .7)); scrimL.style.opacity = read * seg(tone, .3, .7); rail.style.color = tone > .5 && !(tNow < 2 && read < .5) ? '#123028' : '#F6F4EF'; topD.style.opacity = tone > .5 ? 0 : 1; topL.style.opacity = tone > .5 ? 1 : 0; peek.style.opacity = 1 - seg(tNow, .04, .22);
    if (!afterTone()) pageTone(tone > .5 ? 'light' : 'dark');
    setActive(scrollY > journey.offsetHeight - stage.clientHeight * .5 ? 8 : Math.floor(tNow + .02));
  }
  const AFTER = [...document.querySelectorAll('main > section[data-tone]')];
  /* below the journey the header takes the colour of the section behind it */
  const afterTone = () => { let s = null; AFTER.forEach(x => { if (x.getBoundingClientRect().top <= 60) s = x; }); root.classList.toggle('past', !!s); if (!s) root.style.removeProperty('--logo'); if (s) { pageTone(s.dataset.tone); setActive(8); root.style.setProperty('--hb', getComputedStyle(s).backgroundColor); root.style.setProperty('--logo', s.id === 'connect' ? '#F6F4EF' : ''); } return !!s; };
  const pageTone = v => { if (root.dataset.tone !== v) root.dataset.tone = v; };

  /* motion off: plain page, one still of the model per chapter */
  const stillT = i => +CHAPTERS[i].dataset.t;
  function putStill(i) { if (!world) return; const svg = CHAPTERS[i].querySelector('figure svg'), f = CHAPTERS[i].querySelector('figure'); let img = f.querySelector('img'); if (!img) { img = new Image(); img.alt = svg.getAttribute('aria-label'); f.append(img); } const narrow = innerWidth <= 900; img.src = world.still(stillT(i), narrow ? 900 : 1100, narrow ? 860 : 1200); svg.style.display = 'none'; }
  function drawStills() { if (stills || !world) return; stills = true; const start = Math.max(0, active === 8 ? 7 : active), order = CHAPTERS.map((_, i) => i).sort((a, b) => Math.abs(a - start) - Math.abs(b - start)); const next = () => { if (motion || !world || !order.length) return; putStill(order.shift()); setTimeout(next, 16); }; next(); }
  const flowSpy = () => { if (motion) return; const y = scrollY + 40; let i = 0; CHAPTERS.forEach((s, k) => { if (s.offsetTop + journey.offsetTop <= y + innerHeight * .35) i = k; }); const past = scrollY + 60 > journey.offsetTop + journey.offsetHeight; let head = 0; CHAPTERS.forEach((s, k) => { if (s.offsetTop <= scrollY + 34) head = k; }); setActive(past ? 8 : i); if (!afterTone()) pageTone((innerWidth > 900 ? CHAPTERS[head].classList.contains('light') : [1, 3, 4].includes(head)) ? 'light' : 'dark'); };

  const where = () => { const list = [...CHAPTERS, ...AFTER], y = innerHeight * .45; let c = list[0]; list.forEach(s => { if (s.getBoundingClientRect().top <= y) c = s; }); return c; };
  function setMotion(v, el) {
    const keep = el || where(); motion = v && !!world; root.classList.toggle('live', motion);
    copies.forEach(c => { c.style.opacity = ''; c.classList.remove('off'); });
    if (motion) { layout(); if (keep.id !== 'home' || el) keep.scrollIntoView({ behavior: 'instant' }); else if (scrollY > 0) scrollTo({ top: 0, behavior: 'instant' }); layout(); tNow = targetT(); paint(); kick(); }
    else { cancelAnimationFrame(raf); raf = 0; checkDock(); if (keep.id !== 'home') keep.scrollIntoView({ behavior: 'instant' }); flowSpy(); drawStills(); }
  }

  /* demos */
  const tween = (ms, fn, done) => { let s = 0; const f = now => { s ||= now; const k = clamp((now - s) / ms); fn(k); if (k >= 1) { done?.(); return true; } }; tweens.add(f); kick(); return f; };
  let callTw, flipTw, open = false;
  on($('#call'), 'click', () => { const out = $('#callOut'); out.textContent = ''; const say = () => { out.textContent = '42 marked'; }; if (motion) { tweens.delete(callTw); callTw = tween(1500, k => { world.live.call = k; }); } setTimeout(say, 60); });
  on($('#reveal'), 'click', e => { open = !open; e.currentTarget.setAttribute('aria-pressed', open); e.currentTarget.textContent = open ? 'Show question' : 'Reveal answer'; $('#revealOut').textContent = open ? '6 × 7 = 42' : ''; root.classList.toggle('open', open); if (!world) return; const a = world.live.flip, b = open ? 1 : 0; if (motion) { tweens.delete(flipTw); flipTw = tween(620, k => { world.live.flip = mix(a, b, k * k * (3 - 2 * k)); }); } else { world.live.flip = b; putStill(5); } });

  /* photo viewer: links open the full picture in place */
  { const box = $('#viewer'), pics = [...document.querySelectorAll('#gallery a')], big = box.querySelector('img'), cap = box.querySelector('b'), sub = box.querySelector('span'); let at = 0, x0 = 0;
    const show = i => { at = (i + pics.length) % pics.length; const a = pics[at]; big.src = a.href; big.alt = cap.textContent = a.firstElementChild.alt; sub.textContent = `${a.dataset.cap} · ${at + 1} of ${pics.length}`; new Image().src = pics[(at + 1) % pics.length].href; };
    pics.forEach((a, i) => on(a, 'click', e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); show(i); box.showModal(); }));
    on(box, 'click', e => { const b = e.target.closest('button'); if (b) +b.dataset.go ? show(at + +b.dataset.go) : box.close(); else if (e.target.tagName === 'FIGURE') box.close(); });
    on(box, 'keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
    on(box, 'pointerdown', e => { x0 = e.clientX; }); on(box, 'pointerup', e => { const d = e.clientX - x0; if (Math.abs(d) > 60) show(at + (d < 0 ? 1 : -1)); });
    on(box, 'close', () => pics[at].focus()); big.draggable = false; big.style.touchAction = 'pan-y'; }

  /* events */
  on(window, 'scroll', () => motion ? kick() : flowSpy(), { passive: true });
  let rz; on(window, 'resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (motion) { if (Math.abs(stage.clientWidth - lastW) > 1 || true) { const k = tNow > .3 && active < 8 ? CHAPTERS[Math.min(7, Math.floor(tNow))] : null, wide = Math.abs(stage.clientWidth - lastW) > 80; layout(); if (docked) dockLayout(); if (k && wide) k.scrollIntoView({ behavior: 'instant' }); } paint(); kick(); } else flowSpy(); }, 90); });
  on(document, 'visibilitychange', () => { kick(); if (docked && !dockRaf && !document.hidden) dockRaf = requestAnimationFrame(dockFrame); });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) on(window, 'pointermove', e => { pointer = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; if (motion && tNow < .8) kick(); }, { passive: true });
  const mq = matchMedia('(prefers-reduced-motion: reduce)'); on(mq, 'change', () => setMotion(!mq.matches));
  /* keyboard focus never lands on faded copy */
  on(journey, 'focusin', e => { if (!motion) return; const s = e.target.closest('.scene'), i = CHAPTERS.indexOf(s); const go = targetT(); if (i >= 0 && e.target.matches(':focus-visible') && (go < i + (i ? .16 : 0) || go > i + (i ? .8 : .55))) { s.scrollIntoView({ behavior: 'instant' }); kick(); } });
  const destroy = () => { ac.abort(); cancelAnimationFrame(raf); cancelAnimationFrame(dockRaf); docked = false; raf = 0; tweens.clear(); motion = false; world?.dispose(); world = null; };
  on(window, 'pagehide', e => { if (!e.persisted) destroy(); });

  /* start: the SVG page is already usable; the model replaces it when ready */
  const boot = async () => {
    flowSpy(); if (!window.THREE) return;
    try { await Promise.race([Promise.all(['800 40px Inter', '600 40px Inter', '900 40px Inter', '500 40px "JetBrains Mono"'].map(f => document.fonts.load(f, '42₹'))), new Promise(r => setTimeout(r, 1500))]); } catch { /* fallback faces */ }
    const coverImg = new Image(); coverImg.src = SITE.bookCover; try { await coverImg.decode(); } catch { /* cover file missing: plain cloth */ }
    try { world = createWorld(window.THREE, coverImg); } catch (err) { console.warn('3D unavailable, showing the drawn version.', err); world = null; return; }
    world.dirty = kick; stage.prepend(world.canvas);
    world.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!world) return; const k = where(); motion = false; world = null; cancelAnimationFrame(raf); raf = 0; root.classList.remove('live', 'docked'); docked = false; copies.forEach(c => { c.style.opacity = ''; c.classList.remove('off'); }); CHAPTERS.forEach(s => { s.querySelector('figure img')?.remove(); s.querySelector('figure svg').style.display = ''; }); k.scrollIntoView(); }, { signal: ac.signal });
    const hash = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    setMotion(!mq.matches, hash || undefined);
  };
  window.__site = { get t() { return tNow; }, get goal() { return targetT(); }, get world() { return world; }, get marks() { return marks; }, destroy };
  boot();
}
