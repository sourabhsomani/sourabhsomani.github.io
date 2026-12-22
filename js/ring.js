"use strict";
/* Photo page: a slowly turning 3D ring of pictures. Drag or scroll to turn it, click a picture to open it. */
{
  const holder = document.getElementById('ring'), still = matchMedia('(prefers-reduced-motion: reduce)'), links = [...document.querySelectorAll('#gallery a')];
  const PICKS = ['cutalk-01', 'blockchain-02', 'ndc-06', 'csc18-03', 'csc17-03', 'ndc-02', 'blockchain-08', 'cutalk-02', 'csc18-01', 'dav-01', 'ndc-09', 'blockchain-04', 'ms-01', 'csc18-05', 'ndc-13', 'gla-01'].map(n => links.find(a => a.href.includes(`/${n}.jpg`))).filter(Boolean);
  const VENDOR = new URL('../vendor/three.module.min.js', document.currentScript.src).href;
  const run = async () => {
    let T; try { T = await import(VENDOR); } catch { return; }
    let renderer; try { renderer = new T.WebGLRenderer({ antialias: true }); } catch { return; }
    document.documentElement.classList.add('has3d'); holder.append(renderer.domElement);
    const scene = new T.Scene(), INK = new T.Color('#123028'); scene.background = INK; scene.fog = new T.Fog(INK, 11, 27);
    const cam = new T.PerspectiveCamera(34, 1, .1, 80), ring = new T.Group(); scene.add(ring);
    const N = PICKS.length, R = 8.2, W = 2.86, H = W / 1.5;
    /* gently curved card, so the ring reads as one surface */
    const bend = (w, h, r) => { const g = new T.PlaneGeometry(w, h, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r; p.setXYZ(i, Math.sin(a) * r, p.getY(i), (Math.cos(a) - 1) * r); } return g; };
    const gPic = bend(W, H, R), gBack = bend(W + .12, H + .12, R - .015), edge = new T.MeshBasicMaterial({ color: '#F6F4EF', side: T.DoubleSide }), mirror = new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: .8, depthWrite: false });
    const cards = PICKS.map((a, i) => {
      const card = new T.Group(), mat = new T.MeshBasicMaterial({ color: '#2f5d50' }), pic = new T.Mesh(gPic, mat); pic.position.z = .02; pic.userData.i = i;
      card.add(new T.Mesh(gBack, edge), pic); const twin = pic.clone(); twin.scale.y = -1; twin.position.y = -H - .34; twin.material = new T.MeshBasicMaterial({ color: '#2f5d50', side: T.DoubleSide }); card.add(twin);
      const th = i / N * Math.PI * 2; card.position.set(Math.sin(th) * R, 0, Math.cos(th) * R); card.rotation.y = th; ring.add(card);
      const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 768; c.height = 512; const s = Math.max(768 / im.width, 512 / im.height); c.getContext('2d').drawImage(im, (768 - im.width * s) / 2, (512 - im.height * s) / 2, im.width * s, im.height * s); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; for (const m of [mat, twin.material]) { m.map = x; m.color.set('#ffffff'); m.needsUpdate = true; } kick(); }; im.src = a.href;
      return { card, pic, lift: 0 };
    });
    /* the floor dims the reflections */
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60), mirror); floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - .17; floor.renderOrder = 2; scene.add(floor);
    const ray = new T.Raycaster(), p2 = new T.Vector2(9, 9); let raf = 0, last = 0, seen = true, angle = 0, speed = 0, entry = 0, drag = null, moved = 0, hot = -1, px = 0, tilt = 0, sy = scrollY;
    const size = () => { const w = holder.clientWidth, h = holder.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    const draw = dt => {
      entry = Math.min(1, entry + dt / 2.2); const e = 1 - (1 - entry) ** 3;
      if (!drag) { angle += (still.matches ? 0 : dt * .11) + speed * dt; speed *= Math.exp(-dt * 2.2); }
      ring.rotation.y = angle + (1 - e) * -2.4; tilt += (px * .5 - tilt) * .05;
      const far = cam.aspect < 1.2 ? 17.2 : 15.2; cam.position.set(tilt * 2, 1.5 + (1 - e) * 5, far + (1 - e) * 9); cam.lookAt(0, cam.aspect < 1 ? -.7 : -.95, 0);
      hot = -1; if (!drag && p2.x < 2) { ray.setFromCamera(p2, cam); const hit = ray.intersectObjects(cards.map(c => c.pic))[0]; if (hit && hit.point.z > 0) hot = hit.object.userData.i; }
      renderer.domElement.style.cursor = drag ? 'grabbing' : hot >= 0 ? 'pointer' : 'grab';
      cards.forEach((c, i) => { c.lift += ((i === hot ? 1 : 0) - c.lift) * .14; const s = 1 + c.lift * .1; c.card.scale.setScalar(s); c.card.position.y = c.lift * .12; });
      renderer.render(scene, cam);
    };
    const loop = now => { raf = 0; if (!seen || document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; draw(dt); if (!still.matches || drag || Math.abs(speed) > .01) raf = requestAnimationFrame(loop); else last = 0; };
    function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    const el = renderer.domElement, at = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; };
    el.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: e.timeStamp }; moved = 0; speed = 0; el.setPointerCapture(e.pointerId); p2.set(...at(e)); kick(); });
    el.addEventListener('pointermove', e => { const [x, y] = at(e); px = x; if (e.pointerType === 'mouse' || drag) p2.set(x, y); if (drag) { const d = e.clientX - drag.x, dt = Math.max(8, e.timeStamp - drag.t) / 1000; angle += d * .0042; speed = Math.max(-3, Math.min(3, d * .0042 / dt)); moved += Math.abs(d); drag = { x: e.clientX, t: e.timeStamp }; } kick(); });
    const up = e => { if (!drag) return; drag = null; if (moved < 7 && e.type === 'pointerup') { ray.setFromCamera(p2.set(...at(e)), cam); const hit = ray.intersectObjects(cards.map(c => c.pic))[0]; if (hit && hit.point.z > 0) PICKS[hit.object.userData.i].click(); } if (e.pointerType !== 'mouse') p2.set(9, 9); kick(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { p2.set(9, 9); px = 0; });
    addEventListener('scroll', () => { if (!still.matches) speed += (scrollY - sy) * .0011; speed = Math.max(-2, Math.min(2, speed)); sy = scrollY; }, { passive: true });
    new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) kick(); }).observe(holder); document.addEventListener('visibilitychange', kick);
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { size(); kick(); }, 90); });
    if (still.matches) entry = 1; size(); kick(); window.__ring = { get angle() { return angle; }, get entry() { return entry; }, hit(x, y) { ray.setFromCamera(new T.Vector2(x, y), cam); return ray.intersectObjects(cards.map(c => c.pic)).map(h => [h.object.userData.i, h.point.z]); } };
  };
  run();

  /* grid pictures swing in with the scroll and tilt toward the pointer */
  const parts = [...document.querySelectorAll('#gallery section a')]; let tick = 0;
  const swing = () => { tick = 0; const h = innerHeight; parts.forEach(a => { const b = a.parentElement.getBoundingClientRect(), k = still.matches ? 0 : Math.min(1, Math.max(0, (b.top + a.offsetTop - a.parentElement.offsetTop - h * .7) / (h * .4))); a.style.transform = k ? `perspective(900px) translateY(${k * 60}px) rotateX(${k * 38}deg)` : ''; }); };
  addEventListener('scroll', () => { tick ||= requestAnimationFrame(swing); }, { passive: true }); swing();
}
