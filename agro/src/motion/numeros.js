// Números de la landing (punto de miles) con tabular-nums; el conteo anda con la curva de la marca y termina en el valor exacto.
import { reduzido } from './movimiento.js';

const nf = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0, useGrouping: 'always' });
export const ent = n => nf.format(Math.round(n));
export const kg = n => `${ent(n)} kg`;
export const usd = n => `US$${ent(n)}`;

export function conta(el, de, para, fmt = kg, dur = 1100) {
  if (!el) return;
  if (reduzido()) { el.textContent = fmt(para); return; }
  const t0 = performance.now();
  const passo = t => {
    const u = Math.min(1, Math.max(0, (t - t0) / dur));
    el.textContent = fmt(de + (para - de) * (1 - Math.pow(1 - u, 3)));
    if (u < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
  el.classList.remove('is-mudou');
  void el.offsetWidth;
  el.classList.add('is-mudou');
}
