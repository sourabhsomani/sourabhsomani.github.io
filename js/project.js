"use strict";
/* Project pages: the project's own chapter of the 3D model plays behind the title, then keeps moving gently.
   Screenshots and sections swing into place as they scroll in, and screenshots tilt toward the pointer. */
{
  const intro = document.querySelector('.intro'), holder = document.querySelector('.scene3d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const CH = +intro.dataset.chapter, FROM = CH === 1 ? 0 : CH - .3, HOLD = CH + .6, FLY = CH === 1 ? 5200 : 4200;
  let world = null, raf = 0, start = 0, seen = true, ptr = [0, 0], free;
  const size = () => { const w = holder.clientWidth, h = holder.clientHeight, narrow = innerWidth <= 900; free = narrow ? { w: .9, h: .8, x: .5, y: .54 } : { w: .47, h: .62, x: .73, y: .42 }; world.size(w, h, Math.min(devicePixelRatio || 1, narrow ? 1.25 : 1.5)); };
  const flip = ms => { const c = ms % 9000; return c < 3500 ? 0 : c < 4200 ? ease(c, 3500, 4200) : c < 8000 ? 1 : 1 - ease(c, 8000, 8700); };
  function draw(ms) {
    const idle = Math.max(0, ms - FLY), L = world.live, k = clamp(ms / FLY), e = k * k * (3 - 2 * k);
    const t = idle ? HOLD + Math.sin(idle / 2600) * .1 * Math.min(1, idle / 2000) : mix(FROM, HOLD, e);
    L.px += (ptr[0] * 2.2 - L.px) * .06; L.py += (ptr[1] * 1.6 - L.py) * .06;
    if (CH === 1 && idle) { const c = (idle % 6500) / 1500; L.call = idle > 2500 && c < 1 ? c : 1; }
    if (CH === 5 && idle) L.flip = flip(idle);
    world.render(t, free);
  }
  const loop = now => { raf = 0; if (!world || !seen || document.hidden || still.matches) return; start ||= now; draw(now - start); raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && world && !still.matches) raf = requestAnimationFrame(loop); };

  /* sections and screenshots swing in with the scroll. Nothing is hidden, so the page reads the same without this */
  const parts = [...document.querySelectorAll('.shots figure, .sub .body section')]; let tick = 0;
  const swing = () => { tick = 0; const h = innerHeight; parts.forEach((p, i) => { if (still.matches) { p.style.transform = ''; return; } const top = p.offsetTop + p.offsetParent.getBoundingClientRect().top, k = clamp((top - h * .62) / (h * .5)), shot = p.matches('figure'); p.style.transform = k ? `perspective(1300px) translateY(${k * 70}px) rotateX(${k * (shot ? 24 : 10)}deg) rotateY(${shot ? (i % 2 ? -1 : 1) * k * 9 : 0}deg)` : ''; }); };
  const onScroll = () => { tick ||= requestAnimationFrame(swing); };
  addEventListener('scroll', onScroll, { passive: true }); swing();
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    addEventListener('pointermove', e => { ptr = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
    document.querySelectorAll('.shots a').forEach(a => { a.addEventListener('pointermove', e => { if (still.matches) return; const b = a.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5, f = b.width > 700 ? 5 : 12; a.style.transform = `perspective(1100px) rotateY(${x * f}deg) rotateX(${-y * f}deg) translateZ(14px)`; }); a.addEventListener('pointerleave', () => { a.style.transform = ''; }); });
  }

  new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) kick(); }).observe(intro);
  document.addEventListener('visibilitychange', kick);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { swing(); if (world) { size(); if (still.matches) world.render(HOLD, free); } }, 90); });
  still.addEventListener('change', () => { swing(); if (world) still.matches ? world.render(HOLD, free) : kick(); });
  loadWorld().then(w => {
    if (!w) return; world = w; document.documentElement.classList.add('has3d'); holder.append(w.canvas); size();
    w.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); world = null; document.documentElement.classList.remove('has3d'); });
    addEventListener('pagehide', e => { if (!e.persisted) { world = null; w.dispose(); } });
    if (still.matches) w.render(HOLD, free); else kick();
  });
}
