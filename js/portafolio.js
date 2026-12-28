'use strict';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
$('year').textContent = new Date().getFullYear();

// ── YouTube: miniatura primero, el reproductor se carga solo al pedirlo ──
document.querySelectorAll('[data-yt]').forEach((wrap) => {
  const id = wrap.dataset.yt;
  const size = wrap.classList.contains('vyt-wrap') ? 'hqdefault' : 'maxresdefault';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'yt-facade';
  btn.setAttribute('aria-label', 'Reproducir video: ' + wrap.dataset.title);
  const img = document.createElement('img');
  img.src = `https://img.youtube.com/vi/${id}/${size}.jpg`;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  btn.append(img, $('tpl-play').content.cloneNode(true));
  btn.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
    iframe.title = wrap.dataset.title;
    iframe.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    wrap.replaceChildren(iframe);
  });
  wrap.appendChild(btn);
});

// ── Fotos: lista propia en fotos.json, imágenes en Bunny ──
// fotos.json → { grupo: [[id, ancho, alto], ...] }; cada foto existe en 700 y 1800
const FOTOS_CDN = 'https://oneaction-fotos.b-cdn.net/portafolio';
const GROUPS = { menu: 'Menú', eventos: 'Eventos', deportes: 'Deporte' };
const PAGE = 24;
const fotoUrl = (p, ancho) => `${FOTOS_CDN}/${p.grupo}/${ancho}/${encodeURIComponent(p.id)}.webp`;

const grid = $('gallery');
const more = $('more');
const status = $('photo-status');
let all = [], view = [], shown = 0, cols = [], heights = [];

// Reparte por columnas: cada foto nueva va a la más corta y las anteriores no se mueven
const columnCount = () => (innerWidth <= 768 ? 2 : innerWidth <= 1024 ? 3 : 4);
const resetColumns = () => {
  cols = Array.from({ length: columnCount() }, () => {
    const c = document.createElement('div');
    c.className = 'g-col';
    return c;
  });
  heights = cols.map(() => 0);
  grid.replaceChildren(...cols);
};
const addPhoto = (index) => {
  const p = view[index];
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'm-item';
  item.style.aspectRatio = `${p.w} / ${p.h}`;
  item.style.setProperty('--i', index % PAGE);
  item.setAttribute('aria-label', `Ampliar foto ${index + 1} de ${view.length}, ${GROUPS[p.grupo]}`);
  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.onload = () => img.classList.add('loaded');
  img.onerror = () => { item.disabled = true; };
  img.src = fotoUrl(p, 700);
  item.append(img);
  item.addEventListener('click', () => openLb(index, item));
  const k = heights.indexOf(Math.min(...heights));
  heights[k] += p.h / p.w;
  cols[k].append(item);
};
const renderUpTo = (n) => {
  for (; shown < Math.min(n, view.length); shown++) addPhoto(shown);
  more.hidden = shown >= view.length;
  status.textContent = `${shown} de ${view.length} fotos`;
};
const setGroup = (group) => {
  document.querySelectorAll('[data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === group)));
  // En «Todas» se intercalan los grupos para que se vea la variedad desde el principio
  if (group === 'todas') {
    const lists = Object.keys(GROUPS).map((g) => all.filter((p) => p.grupo === g));
    view = [];
    for (let i = 0; view.length < all.length; i++) lists.forEach((l) => { if (l[i]) view.push(l[i]); });
  } else {
    view = all.filter((p) => p.grupo === group);
  }
  shown = 0;
  resetColumns();
  renderUpTo(PAGE);
};
document.querySelectorAll('[data-group]').forEach((b) => b.addEventListener('click', () => setGroup(b.dataset.group)));
more.addEventListener('click', () => {
  const first = shown;
  renderUpTo(shown + PAGE);
  grid.querySelector(`[aria-label^="Ampliar foto ${first + 1} "]`)?.focus({ preventScroll: true });
});
let lastCols = columnCount();
addEventListener('resize', () => {
  if (!all.length || columnCount() === lastCols) return;
  lastCols = columnCount();
  const n = shown;
  shown = 0;
  resetColumns();
  renderUpTo(n);
});

(async () => {
  try {
    const res = await fetch('fotos.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    all = Object.keys(GROUPS).flatMap((grupo) => (data[grupo] || []).map(([id, w, h]) => ({ grupo, id, w, h })));
    document.querySelectorAll('[data-group]').forEach((b) => {
      const n = b.dataset.group === 'todas' ? all.length : all.filter((p) => p.grupo === b.dataset.group).length;
      b.querySelector('span').textContent = n;
    });
    const wanted = params.get('grupo');
    setGroup(Object.hasOwn(GROUPS, wanted || '') ? wanted : 'todas');
  } catch (err) {
    grid.replaceChildren($('tpl-error').content.cloneNode(true));
    more.hidden = true;
    console.warn('Fotos: no se pudo cargar la lista (' + err.message + ').');
  } finally {
    grid.removeAttribute('aria-busy');
  }
})();

// ── Visor ──
const lb = $('photo-lb');
const lbImg = $('lb-img');
let lbIdx = 0, lbReturn = null;
const isOpen = () => lb.classList.contains('open');
const updateLb = () => {
  const p = view[lbIdx];
  lbImg.style.transform = '';
  lbImg.width = p.w;
  lbImg.height = p.h;
  lbImg.src = fotoUrl(p, 700);
  const full = new Image();
  full.onload = () => { if (view[lbIdx] === p) lbImg.src = full.src; };
  full.src = fotoUrl(p, 1800);
  [1, -1].forEach((d) => { new Image().src = fotoUrl(view[(lbIdx + d + view.length) % view.length], 700); });
  $('lb-cur').textContent = lbIdx + 1;
  $('lb-tot').textContent = view.length;
  $('lb-group').textContent = GROUPS[p.grupo];
  lbImg.alt = `Foto ${lbIdx + 1}, ${GROUPS[p.grupo]}`;
};
function openLb(i, from) {
  lbIdx = i;
  lbReturn = from;
  updateLb();
  lb.classList.add('open');
  lb.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  $('lb-close').focus();
}
const closeLb = () => {
  if (!isOpen()) return;
  lb.classList.remove('open');
  lb.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (lbReturn) lbReturn.focus({ preventScroll: true });
};
const moveLb = (d) => { lbIdx = (lbIdx + d + view.length) % view.length; updateLb(); };
$('lb-close').addEventListener('click', closeLb);
$('lb-prev').addEventListener('click', () => moveLb(-1));
$('lb-next').addEventListener('click', () => moveLb(1));

// Deslizar: a los lados cambia de foto, hacia abajo cierra
let start = null, swiped = false;
lb.addEventListener('pointerdown', (e) => {
  swiped = false;
  start = e.isPrimary && !e.target.closest('button') ? { x: e.clientX, y: e.clientY } : null;
});
lb.addEventListener('pointermove', (e) => {
  if (!start) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  lbImg.style.transform = Math.abs(dx) > Math.abs(dy) ? `translateX(${dx}px)` : `translateY(${Math.max(0, dy)}px)`;
});
const release = (e) => {
  if (!start) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  start = null;
  swiped = Math.hypot(dx, dy) > 8;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) moveLb(dx < 0 ? 1 : -1);
  else if (dy > 90) { closeLb(); lbImg.style.transform = ''; }
  else lbImg.style.transform = '';
};
lb.addEventListener('pointerup', release);
lb.addEventListener('pointercancel', () => { start = null; lbImg.style.transform = ''; });
lb.addEventListener('dragstart', (e) => e.preventDefault());
lb.addEventListener('click', (e) => { if (e.target === lb && !swiped) closeLb(); });
document.addEventListener('keydown', (e) => {
  if (!isOpen()) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') moveLb(-1);
  if (e.key === 'ArrowRight') moveLb(1);
  if (e.key === 'Tab') {
    const f = [...lb.querySelectorAll('button')];
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
});

// ── Categorías ──
const TABS = ['videos', 'fotos', 'bodas', 'web'];
const switchTab = (tab, scroll, instant = false) => {
  TABS.forEach((t) => {
    const on = t === tab;
    $('sec-' + t).classList.toggle('active', on);
    const b = $('tb-' + t);
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  const tabs = document.querySelector('.tabs');
  const b = $('tb-' + tab);
  tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2 });
  history.replaceState(null, '', '?cat=' + tab);
  if (scroll) {
    const top = document.querySelector('.tabs-bar').offsetTop - document.querySelector('.nav').offsetHeight;
    scrollTo({ top, behavior: instant || reducedMotion ? 'instant' : 'smooth' });
  }
};
TABS.forEach((t, i) => {
  $('tb-' + t).addEventListener('click', () => switchTab(t, true));
  $('tb-' + t).addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = TABS[(i + d + TABS.length) % TABS.length];
    switchTab(next, false);
    $('tb-' + next).focus();
  });
});
const cat = params.get('cat');
switchTab(TABS.includes(cat) ? cat : 'videos', TABS.includes(cat), true);
