"use strict";
const CHAPTERS = [...document.querySelectorAll('.scene')];
const TITLES = [...document.querySelectorAll('#indexList a')].map(a => ({ href: a.getAttribute('href'), name: a.lastChild.textContent }));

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

  /* skills: tiles flip in when the board arrives, then light up one at a time like called numbers */
  { const box = $('#skills'), board = box.querySelector('dl'), tiles = [...board.querySelectorAll('dd span')], calm = matchMedia('(prefers-reduced-motion: reduce)');
    /* a fixed shuffle: every tile is called once before any repeats */
    const order = tiles.map((_, i) => i * 7 % tiles.length); const calls = new Set(order).size === tiles.length ? order : tiles.map((_, i) => i); let n = 0, timer = 0, lit = null;
    tiles.forEach((t, i) => t.style.setProperty('--i', i));
    const call = () => { lit?.classList.remove('on'); lit = tiles[calls[n++ % tiles.length]]; lit.classList.add('on'); };
    const stop = () => { clearInterval(timer); timer = 0; lit?.classList.remove('on'); };
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !calm.matches) { if (!timer) { box.classList.add('flip'); timer = setInterval(() => { if (!document.hidden) call(); }, 1150); } } else { stop(); if (!e.isIntersecting) box.classList.remove('flip'); } }, { threshold: .18 }).observe(board);
    on(calm, 'change', () => { if (calm.matches) stop(); });
    on(box, 'pointermove', e => { if (e.pointerType !== 'mouse' || calm.matches) return; const b = board.getBoundingClientRect(); board.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 7 + 'deg'); board.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * 7 + 'deg'); });
    on(box, 'pointerleave', () => { board.style.setProperty('--rx', '0deg'); board.style.setProperty('--ry', '0deg'); }); }

  const calmMq = matchMedia('(prefers-reduced-motion: reduce)');
  /* runs enter() each time an element scrolls into view, leave() when it goes */
  const watch = (el, enter, leave, threshold = .25) => new IntersectionObserver(([e]) => e.isIntersecting ? enter() : leave(), { threshold }).observe(el);
  const tilt = (area, el, x0, y0, k) => { on(area, 'pointermove', e => { if (e.pointerType !== 'mouse' || calmMq.matches) return; const b = el.getBoundingClientRect(); el.style.setProperty('--ry', x0 + ((e.clientX - b.left) / b.width - .5) * k + 'deg'); el.style.setProperty('--rx', y0 - ((e.clientY - b.top) / b.height - .5) * k + 'deg'); }); on(area, 'pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }); };

  /* articles: read counts climb and bars grow */
  { const sec = $('#articles'), nums = [...sec.querySelectorAll('[data-count]')]; let id = 0;
    watch(sec.querySelector('.rank'), () => { if (calmMq.matches) return; sec.classList.add('go-in'); const t0 = performance.now(); cancelAnimationFrame(id); const step = now => { let more = false; nums.forEach((n, i) => { const k = clamp((now - t0 - i * 160) / 1500), e = 1 - (1 - k) ** 4; n.textContent = Math.round(n.dataset.count * e); more ||= k < 1; }); if (more) id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); },
      () => { cancelAnimationFrame(id); sec.classList.remove('go-in'); nums.forEach(n => { n.textContent = n.dataset.count; }); }, .15); }

  /* tic-tac-toe: plays itself until somebody takes over */
  { const box = $('#ttt'), cells = [...box.querySelectorAll('.grid button')], say = $('#tttSay'), LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    let g = Array(9).fill(''), mine = false, busy = false, timer = 0, seen = false;
    const line = b => LINES.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]])), free = b => b.flatMap((v, i) => v ? [] : i);
    const put = (i, m) => { g[i] = m; cells[i].dataset.m = m; cells[i].setAttribute('aria-label', `Square ${i + 1}, ${m}`); };
    const score = (b, me, turn) => { const w = line(b); if (w) return b[w[0]] === me ? 1 : -1; const f = free(b); if (!f.length) return 0; const v = f.map(i => { const c = [...b]; c[i] = turn; return score(c, me, turn === 'X' ? 'O' : 'X'); }); return turn === me ? Math.max(...v) : Math.min(...v); };
    /* slips now and then, so it can be beaten */
    const pick = (me, slip) => { const f = free(g); if (f.length === 9 || Math.random() < slip) return f[Math.random() * f.length | 0]; const other = me === 'X' ? 'O' : 'X', v = f.map(i => { const c = [...g]; c[i] = me; return score(c, me, other); }), top = Math.max(...v), best = f.filter((_, n) => v[n] === top); return best[Math.random() * best.length | 0]; };
    const over = () => { const w = line(g); if (w) w.forEach(i => cells[i].classList.add('win')); return w ? g[w[0]] : free(g).length ? '' : 'draw'; };
    const clear = () => { g.fill(''); cells.forEach((c, i) => { delete c.dataset.m; c.classList.remove('win'); c.setAttribute('aria-label', `Square ${i + 1}, empty`); }); busy = false; };
    const demo = () => { clearTimeout(timer); if (mine || !seen || calmMq.matches) return; const n = 9 - free(g).length; if (over()) timer = setTimeout(() => { clear(); demo(); }, 2600); else timer = setTimeout(() => { if (mine || document.hidden) return demo(); put(pick(n % 2 ? 'O' : 'X', .35), n % 2 ? 'O' : 'X'); demo(); }, n ? 950 : 700); };
    const end = r => { say.textContent = r === 'X' ? 'You win. Well played.' : r === 'O' ? 'I win this one. Try again?' : 'A draw. Good game.'; };
    const take = () => { if (mine) return; mine = true; clearTimeout(timer); clear(); say.setAttribute('role', 'status'); };
    cells.forEach((c, i) => on(c, 'click', () => { take(); if (busy) return; if (over()) { clear(); say.textContent = 'New game. Your move.'; return; } if (g[i]) return; put(i, 'X'); let r = over(); if (r) return end(r); busy = true; say.textContent = 'My turn…'; setTimeout(() => { if (!busy) return; busy = false; put(pick('O', .22), 'O'); r = over(); if (r) end(r); else say.textContent = 'Your move.'; }, 620); }));
    on($('#tttNew'), 'click', () => { take(); clear(); say.textContent = 'New game. Your move.'; });
    watch(box, () => { seen = true; demo(); }, () => { seen = false; clearTimeout(timer); });
    tilt(box, box.querySelector('.grid'), -6, 12, 16); }

  /* connect: the picked topic writes the message */
  { const sec = $('#connect'), chips = [...sec.querySelectorAll('.chips button')], sub = $('#mailSub'), msg = $('#mailMsg'), send = $('#mailGo'), copy = $('#mailCopy'), addr = sec.querySelector('.addr').textContent; let at = 0, typer = 0, cycle = 0, mine = false;
    const choose = (n, type) => { at = n; const c = chips[n]; chips.forEach((x, i) => x.setAttribute('aria-pressed', i === n)); sub.textContent = c.dataset.s; send.href = `mailto:${addr}?subject=${encodeURIComponent(c.dataset.s)}&body=${encodeURIComponent('Hi Sourabh,\n\n' + c.dataset.b + '\n\n')}`; clearInterval(typer); msg.classList.remove('typing'); if (!type || calmMq.matches) { msg.textContent = c.dataset.b; return; } let k = 0; msg.classList.add('typing'); msg.textContent = ''; typer = setInterval(() => { msg.textContent = c.dataset.b.slice(0, ++k); if (k >= c.dataset.b.length) { clearInterval(typer); msg.classList.remove('typing'); } }, 24); };
    chips.forEach((c, i) => on(c, 'click', () => { mine = true; clearInterval(cycle); choose(i, true); }));
    on($('#mail'), 'pointerenter', () => { mine = true; clearInterval(cycle); }); on($('#mail'), 'focusin', () => { mine = true; clearInterval(cycle); });
    on(copy, 'click', async () => { try { await navigator.clipboard.writeText(addr); copy.textContent = 'Copied'; } catch { getSelection().selectAllChildren(sec.querySelector('.addr')); copy.textContent = 'Selected, press Ctrl+C'; } setTimeout(() => { copy.textContent = 'Copy address'; }, 2400); });
    choose(0, false);
    watch(sec.querySelector('.ask'), () => { if (calmMq.matches) return; sec.classList.add('go-in'); if (mine) return; choose(at, true); clearInterval(cycle); cycle = setInterval(() => { if (!document.hidden) choose((at + 1) % chips.length, true); }, 5200); }, () => { clearInterval(cycle); sec.classList.remove('go-in'); if (!mine) choose(at, false); }, .2);
    tilt(sec.querySelector('.ask'), $('#mail'), -4, 2, 9); }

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
    flowSpy(); world = await loadWorld(); if (!world) return;
    world.dirty = kick; stage.prepend(world.canvas);
    world.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!world) return; const k = where(); motion = false; world = null; cancelAnimationFrame(raf); raf = 0; root.classList.remove('live', 'docked'); docked = false; copies.forEach(c => { c.style.opacity = ''; c.classList.remove('off'); }); CHAPTERS.forEach(s => { s.querySelector('figure img')?.remove(); s.querySelector('figure svg').style.display = ''; }); k.scrollIntoView(); }, { signal: ac.signal });
    const hash = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    setMotion(!mq.matches, hash || undefined);
  };
  window.__site = { get t() { return tNow; }, get goal() { return targetT(); }, get world() { return world; }, get marks() { return marks; }, destroy };
  boot();
}
