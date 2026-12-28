'use strict';
document.documentElement.classList.add('js');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (id) => document.getElementById(id);


$('year').textContent = new Date().getFullYear();

// ── Formulario → WhatsApp: el visitante ve el mensaje mientras lo escribe ──
const form = $('quote-form');
const preview = $('wa-text');
const buildMessage = () => {
  const val = (n) => form.elements[n].value.trim();
  const name = val('name'), service = val('service'), phone = val('phone'), msg = val('message');
  return `Hola! Mi nombre es ${name || '…'}. Estoy interesado/a en: *${service || '…'}*.${phone ? ' Mi número es: ' + phone + '.' : ''}${msg ? ' Mensaje: ' + msg : ''}`;
};
// Siempre textContent: lo que escribe el visitante nunca se interpreta como HTML
const refreshPreview = () => { preview.textContent = buildMessage().replace(/\*/g, ''); };

const setInvalid = (el, bad) => {
  el.closest('.field').toggleAttribute('data-invalid', bad);
  if (bad) {
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', el.id + '-err');
  } else {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  }
};
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const required = [form.elements.name, form.elements.service];
  required.forEach((el) => setInvalid(el, !el.value.trim()));
  const first = required.find((el) => !el.value.trim());
  if (first) { first.focus(); return; }
  window.open('https://wa.me/18296481698?text=' + encodeURIComponent(buildMessage()), '_blank', 'noopener');
});
form.addEventListener('input', (e) => {
  if (e.target.required && e.target.value.trim()) setInvalid(e.target, false);
  refreshPreview();
});

const chooseService = (value) => {
  const select = form.elements.service;
  if (![...select.options].some((o) => o.value === value)) return;
  select.value = value;
  setInvalid(select, false);
  refreshPreview();
};
document.querySelectorAll('[data-quote]').forEach((a) => {
  a.addEventListener('click', () => chooseService(a.dataset.quote));
});
// Enlaces desde el portafolio: index.html?servicio=bodas#contacto (solo valores conocidos)
const fromPortfolio = new Map([
  ['video', 'Reels & Video para Redes'],
  ['bodas', 'Videos de Bodas'],
  ['web', 'Diseño de Páginas Web'],
  ['menu', 'Fotografía de Menú']
]).get(new URLSearchParams(location.search).get('servicio'));
if (fromPortfolio) chooseService(fromPortfolio);
// Si se llega desde otra página, ir directo al formulario sin recorrer toda la portada
if (location.hash === '#contacto') $('contacto').scrollIntoView({ behavior: 'instant' });
refreshPreview();

// ── Menú móvil ──
const toggle = $('menu-toggle');
const menu = $('mobile-menu');
const setMenu = (open) => {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  menu.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', String(!open));
  document.body.style.overflow = open ? 'hidden' : '';
};
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

// ── Servicios: cada fila se abre y enseña trabajo real ──
const rows = [...document.querySelectorAll('.srv')];
const loadImages = (root) => root.querySelectorAll('img[data-src]').forEach((img) => {
  img.src = img.dataset.src;
  img.removeAttribute('data-src');
});
const setRow = (row, open) => {
  row.classList.toggle('open', open);
  row.querySelector('.srv-btn').setAttribute('aria-expanded', String(open));
  if (open) loadImages(row);
};
rows.forEach((row) => {
  row.querySelector('.srv-btn').addEventListener('click', () => {
    const open = !row.classList.contains('open');
    rows.forEach((r) => { if (r !== row) setRow(r, false); });
    setRow(row, open);
    hidePeek();
  });
});

// Foto que acompaña al cursor sobre la lista (solo con ratón)
const peek = $('peek');
const peekImg = peek.querySelector('img');
let peekRow = null;
const hidePeek = () => { peekRow = null; peek.classList.remove('on'); };
if (finePointer && !reducedMotion) {
  let px = 0, py = 0, tx = 0, ty = 0, raf = 0;
  const follow = () => {
    px += (tx - px) * 0.16; py += (ty - py) * 0.16;
    peek.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${((tx - px) * 0.03).toFixed(2)}deg)`;
    raf = peekRow || Math.abs(tx - px) > 0.5 ? requestAnimationFrame(follow) : 0;
  };
  rows.forEach((row) => {
    const src = row.dataset.peek;
    if (!src) return;
    const head = row.querySelector('.service');
    head.addEventListener('pointermove', (e) => {
      if (row.classList.contains('open')) { hidePeek(); return; }
      tx = Math.min(e.clientX + 28, innerWidth - 280);
      ty = Math.min(Math.max(e.clientY - 150, 90), innerHeight - 320);
      if (peekRow !== row) {
        if (!peekRow) { px = tx; py = ty; }
        peekRow = row;
        peekImg.src = src;
        peek.classList.add('on');
        if (!raf) raf = requestAnimationFrame(follow);
      }
    });
    head.addEventListener('pointerleave', hidePeek);
  });
  addEventListener('scroll', hidePeek, { passive: true });

  // Luz del proyector que sigue al cursor en la portada
  const hero = $('hero');
  hero.addEventListener('pointermove', (e) => {
    hero.style.setProperty('--lx', e.clientX + 'px');
    hero.style.setProperty('--ly', (e.clientY + scrollY) + 'px');
    hero.classList.add('lit');
  });
  hero.addEventListener('pointerleave', () => hero.classList.remove('lit'));
}

// ── Tira de fotos: se arrastra con el ratón o el dedo ──
const strip = $('strip');
const bar = $('strip-bar');
const stripProgress = () => {
  const max = strip.scrollWidth - strip.clientWidth;
  bar.style.transform = `scaleX(${max > 0 ? Math.max(0.06, strip.scrollLeft / max) : 1})`;
  $('strip-prev').disabled = strip.scrollLeft < 8;
  $('strip-next').disabled = strip.scrollLeft > max - 8;
};
strip.addEventListener('scroll', () => requestAnimationFrame(stripProgress), { passive: true });
addEventListener('resize', stripProgress);
const stepStrip = (dir) => strip.scrollBy({ left: dir * strip.clientWidth * 0.7, behavior: reducedMotion ? 'auto' : 'smooth' });
$('strip-prev').addEventListener('click', () => stepStrip(-1));
$('strip-next').addEventListener('click', () => stepStrip(1));
let drag = null;
strip.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: strip.scrollLeft, moved: false };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 5) { drag.moved = true; strip.classList.add('dragging'); }
  if (drag.moved) strip.scrollLeft = drag.left - dx;
});
let swallowClick = false;
const endDrag = () => {
  if (!drag) return;
  swallowClick = drag.moved;
  drag = null;
  strip.classList.remove('dragging');
  setTimeout(() => { swallowClick = false; }, 0);
};
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);
strip.addEventListener('click', (e) => { if (swallowClick) e.preventDefault(); }, true);
strip.addEventListener('dragstart', (e) => e.preventDefault());
stripProgress();

// ── Revelado por scroll ──
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ── Sección actual en el menú + barra de WhatsApp en el celular ──
const navLinks = new Map([...document.querySelectorAll('.nav-links a[href^="#"]')].map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    const link = navLinks.get(e.target.id);
    if (!link) return;
    if (e.isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -54% 0px' });
document.querySelectorAll('main > section').forEach((s) => spy.observe(s));

const quickbar = $('quickbar');
const covering = new Set();
const quickWatch = new IntersectionObserver((entries) => {
  entries.forEach((e) => { covering[e.isIntersecting ? 'add' : 'delete'](e.target.id); });
  quickbar.classList.toggle('on', covering.size === 0);
}, { threshold: 0.05 });
['hero', 'paquetes', 'contacto'].forEach((id) => quickWatch.observe($(id)));

// ── Nav sólida + video de fondo controlado por el scroll, con inercia ──
const nav = $('nav');
const overlay = $('page-bg-overlay');
const timecode = $('timecode');
const video = $('page-bg-video');
const FPS = 24;
const pad = (n) => String(n).padStart(2, '0');
let shown = 0, frame = 0;

const targetTime = () => {
  const total = document.documentElement.scrollHeight - innerHeight;
  return total > 0 ? Math.min(Math.max(scrollY / total, 0), 1) * (video.duration - 0.05) : 0;
};
const tick = () => {
  const y = scrollY;
  nav.classList.toggle('is-solid', y > 40);
  overlay.style.setProperty('--overlay', (0.35 + Math.min(y / (innerHeight * 0.8), 1) * 0.43).toFixed(3));
  let again = false;
  if (video.duration && !reducedMotion) {
    const goal = targetTime();
    const gap = goal - shown;
    again = Math.abs(gap) > 0.02;
    shown = again ? shown + gap * 0.14 : goal;
    if (!video.seeking) video.currentTime = shown;
    timecode.textContent = `TC 00:${pad(Math.floor(shown / 60))}:${pad(Math.floor(shown) % 60)}:${pad(Math.floor(shown * FPS) % FPS)}`;
  }
  frame = again ? requestAnimationFrame(tick) : 0;
};
const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
const videoReady = () => {
  if (reducedMotion) video.currentTime = video.duration * 0.3;
  wake();
};
if (video.readyState >= 1) videoReady();
else video.addEventListener('loadedmetadata', videoReady, { once: true });
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake);
wake();
