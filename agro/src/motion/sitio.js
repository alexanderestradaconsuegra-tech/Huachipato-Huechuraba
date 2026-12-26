// Piezas chicas de la página: nav, menú, sombra de hojas, cultivos, nombre gigante, barra de scroll y formulario.
import { MARCA } from '../../marca.config.js';
import { lenis, rolagem } from './rolagem.js';

export function nav() {
  const el = document.querySelector('[data-nav]');
  let antes = scrollY;
  rolagem(() => {
    const y = scrollY;
    el.classList.toggle('is-solta', y > 80);
    if (Math.abs(y - antes) > 4) {
      el.classList.toggle('is-fora', y > antes && y > 160 && !el.contains(document.activeElement?.matches(':focus-visible') ? document.activeElement : null));
      antes = y;
    }
  });
  el.addEventListener('focusin', () => el.classList.remove('is-fora'));
}

export function menu() {
  const m = document.querySelector('[data-menu]'), b = document.querySelector('[data-menu-abre]');
  const pone = abierto => {
    m.classList.toggle('is-aberto', abierto);
    m.inert = !abierto;
    b.setAttribute('aria-expanded', String(abierto));
    b.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    document.documentElement.style.overflow = abierto ? 'hidden' : '';
    if (abierto) lenis?.stop(); else lenis?.start();
  };
  b.addEventListener('click', () => pone(!m.classList.contains('is-aberto')));
  m.addEventListener('click', e => { if (e.target.closest('a')) pone(false); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && m.classList.contains('is-aberto')) { pone(false); b.focus(); } });
  matchMedia('(min-width: 1021px)').addEventListener('change', e => { if (e.matches) pone(false); });
}

export function sombra() {
  const s = document.querySelector('[data-sombra]'), luces = [...document.querySelectorAll('[data-luz]')];
  rolagem(() => {
    s.classList.toggle('is-on', luces.some(l => { const r = l.getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4; }));
  });
}

export function cultivos() {
  const fila = document.querySelector('[data-gente]');
  fila.addEventListener('click', e => {
    const p = e.target.closest('.pessoa');
    if (!p || matchMedia('(hover: hover)').matches) return;
    fila.querySelectorAll('.is-aberta').forEach(x => x !== p && x.classList.remove('is-aberta'));
    p.classList.toggle('is-aberta');
  });
}

export function nombreGigante() {
  const caja = document.querySelector('[data-nome]'), txt = caja.firstElementChild;
  const mide = () => {
    caja.style.setProperty('--nome', '100px');
    const ancho = txt.getBoundingClientRect().width;
    if (ancho) caja.style.setProperty('--nome', `${((caja.clientWidth / ancho) * 100 * 1.01).toFixed(1)}px`);
  };
  mide();
  document.fonts?.ready.then(mide);
  addEventListener('resize', mide, { passive: true });
}

export function barra() {
  const b = document.querySelector('[data-barra]'), i = b.firstElementChild;
  let t, pega = null;
  const alto = () => Math.max(44, (innerHeight / document.documentElement.scrollHeight) * innerHeight);
  const maximo = () => document.documentElement.scrollHeight - innerHeight;
  const muestra = () => { b.classList.add('is-on'); clearTimeout(t); t = setTimeout(() => pega === null && b.classList.remove('is-on'), 1100); };
  const pinta = () => { i.style.height = `${alto()}px`; i.style.transform = `translateY(${(scrollY / Math.max(1, maximo())) * (innerHeight - alto())}px)`; };
  rolagem(pinta);
  addEventListener('scroll', muestra, { passive: true });
  addEventListener('resize', pinta, { passive: true });
  b.addEventListener('pointerenter', muestra);
  b.addEventListener('pointerdown', e => { pega = e.clientY - i.getBoundingClientRect().top; if (pega < 0 || pega > alto()) pega = alto() / 2; b.setPointerCapture(e.pointerId); b.classList.add('is-pega'); e.preventDefault(); });
  b.addEventListener('pointermove', e => {
    if (pega === null) return;
    const y = ((e.clientY - pega) / (innerHeight - alto())) * maximo();
    if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
  });
  const suelta = () => { pega = null; b.classList.remove('is-pega'); muestra(); };
  b.addEventListener('pointerup', suelta);
  b.addEventListener('pointercancel', suelta);
}

export function formulario() {
  const f = document.querySelector('[data-form]'), msg = document.querySelector('[data-form-msg]'), txt = document.querySelector('[data-form-txt]');
  const campo = f.elements.correo, valido = () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(campo.value.trim());
  campo.addEventListener('input', () => {
    f.classList.toggle('is-valido', valido());
    if (f.classList.contains('is-erro')) { f.classList.remove('is-erro'); campo.removeAttribute('aria-invalid'); msg.textContent = ''; }
  });
  const falla = t => { f.classList.remove('is-erro'); void f.offsetWidth; f.classList.add('is-erro'); campo.setAttribute('aria-invalid', 'true'); msg.textContent = t; campo.focus(); };
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (f.classList.contains('is-ok') || f.dataset.enviando) return;
    if (!valido()) return falla('Revisa el correo: falta la @ o el dominio.');
    if (!MARCA.webhookDemo) { msg.textContent = 'Formulario en modo demostración: tu correo no se envió. Puedes abrir la demo ahora.'; return; }
    f.dataset.enviando = '1'; txt.textContent = 'Enviando';
    try {
      const r = await fetch(MARCA.webhookDemo, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ correo: campo.value.trim(), origen: 'landing' }) });
      if (!r.ok) throw new Error(String(r.status));
      f.classList.add('is-ok'); campo.readOnly = true; txt.textContent = 'Enviado'; msg.textContent = 'Listo. Te escribimos para coordinar la demo.';
    } catch { txt.textContent = 'Agendar demo'; falla('No se pudo enviar. Revisa tu conexión e intenta de nuevo.'); }
    delete f.dataset.enviando;
  });
}
