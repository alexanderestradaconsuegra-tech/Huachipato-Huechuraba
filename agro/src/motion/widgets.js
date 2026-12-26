// Las tres tarjetas y la trazabilidad. El HTML trae el estado final; aquí se vuelve al de antes y se anima una vez.
import { reduzido } from './movimiento.js';
import { quandoVisivel } from './entradas.js';
import { clp, conta } from './numeros.js';

const espera = (fn, ms) => setTimeout(fn, ms);

function cobrar(card) {
  const tabs = card.querySelector('[data-tabs]');
  const [detalle, dibujo, copiar, costo] = ['detalle', 'dibujo', 'copiar', 'costo'].map(k => card.querySelector(`[data-${k}]`));
  const botones = [...tabs.querySelectorAll('button')];
  const mueve = () => {
    const b = tabs.querySelector('[aria-selected="true"]');
    tabs.style.setProperty('--x', `${b.offsetLeft}px`);
    tabs.style.setProperty('--w', `${b.offsetWidth}px`);
  };
  const elige = b => {
    botones.forEach(x => { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
    card.querySelector('[role="tabpanel"]').setAttribute('aria-labelledby', b.id);
    dibujo.dataset.dibujo = b.dataset.tab;
    detalle.textContent = b.dataset.tab === 'qr' ? 'Copiar código del lote' : '125 cajas de 10 kg';
    mueve();
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) elige(b); });
  tabs.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const b = botones[(botones.indexOf(document.activeElement) + 1) % 2];
    elige(b); b.focus();
  });
  let t;
  copiar.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText('C3-1222-01'); } catch { ok = false; }
    copiar.textContent = ok ? 'Copiado' : 'C3-1222-01';
    copiar.classList.add('is-ok');
    clearTimeout(t);
    t = espera(() => { copiar.textContent = 'Copiar'; copiar.classList.remove('is-ok'); }, 1800);
  });
  mueve();
  addEventListener('resize', mueve, { passive: true });
  document.fonts?.ready.then(mueve);
  if (reduzido()) return;
  const txt = costo.querySelector('span'), final = txt.textContent;
  costo.classList.add('is-calculando');
  txt.textContent = 'Calculando el costo...';
  quandoVisivel(card, () => espera(() => { costo.classList.remove('is-calculando'); txt.textContent = final; }, 2600), 0.6);
}

function labores(card) {
  const b = card.querySelector('[data-programar]');
  const hecho = () => {
    if (b.classList.contains('is-ok')) return;
    b.classList.add('is-ok');
    b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-check" /></svg>Programado';
    document.dispatchEvent(new CustomEvent('campo:agendo'));
  };
  b.addEventListener('click', hecho);
  if (reduzido()) hecho();
  else quandoVisivel(card, () => espera(hecho, 3000), 0.5);
}

function prever(card) {
  if (reduzido()) return;
  const v = card.querySelector('[data-previsto]'), c = card.querySelector('.curva');
  v.textContent = clp(9600000);
  c.classList.add('curva-antes');
  quandoVisivel(card, () => espera(() => {
    c.classList.add('curva-anda');
    c.classList.remove('curva-antes');
    conta(v, 9600000, 18400000, clp, 2000);
  }, 500), 0.6);
}

export function widgets() {
  cobrar(document.querySelector('[data-cobrar]'));
  labores(document.querySelector('[data-pagar]'));
  prever(document.querySelector('[data-prever]'));
  const conc = document.querySelector('[data-conc]');
  if (!reduzido()) {
    conc.classList.add('conc-antes');
    quandoVisivel(conc, () => espera(() => conc.classList.remove('conc-antes'), 300), 0.8);
  }
}
