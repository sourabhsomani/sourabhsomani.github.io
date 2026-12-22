"use strict";
/* Photo viewer: photo links open the full picture in place. Used by index.html and gallery.html */
{
  const box = document.getElementById('viewer'), pics = [...document.querySelectorAll('a[data-cap]')], big = box.querySelector('img'), cap = box.querySelector('b'), sub = box.querySelector('span');
  let at = 0, x0 = 0;
  const show = i => { at = (i + pics.length) % pics.length; const a = pics[at]; big.src = a.href; big.alt = cap.textContent = a.querySelector('img').alt; sub.textContent = `${a.dataset.cap ? a.dataset.cap + ' · ' : ''}${at + 1} of ${pics.length}`; new Image().src = pics[(at + 1) % pics.length].href; };
  pics.forEach((a, i) => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); show(i); box.showModal(); }));
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) +b.dataset.go ? show(at + +b.dataset.go) : box.close(); else if (e.target.tagName === 'FIGURE') box.close(); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  box.addEventListener('pointerdown', e => { x0 = e.clientX; });
  box.addEventListener('pointerup', e => { const d = e.clientX - x0; if (Math.abs(d) > 60) show(at + (d < 0 ? 1 : -1)); });
  box.addEventListener('close', () => pics[at].focus());
  big.draggable = false; big.style.touchAction = 'pan-y';
}
