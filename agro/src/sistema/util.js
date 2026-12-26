// Formato y marcado. Todo texto que escribe una persona pasa por esc() antes de entrar al HTML.
export { clp, ent, kg } from '../motion/numeros.js';
import { ent } from '../motion/numeros.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ico = (n, c = '') => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}" /></svg>`;
export const dec = n => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 }).format(n);
export const clpNeg = n => (n < 0 ? `-$${ent(-n)}` : `$${ent(n)}`);
/** corto para los ejes: 1.200 → 1.200, 25.000 → 25 mil, 3.400.000 → 3,4 M */
export const corto = n => Math.abs(n) >= 1e6 ? `${dec(Math.round(n / 1e5) / 10)} M` : Math.abs(n) >= 1e4 ? `${ent(n / 1e3)} mil` : ent(n);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fecha = f => f ? `${Number(f.slice(8))} ${MES[Number(f.slice(5, 7)) - 1]}` : '';
export const fechaLarga = f => f ? `${fecha(f)} ${f.slice(0, 4)}` : '';
export const plural = (n, uno, varios) => `${ent(n)} ${n === 1 ? uno : varios}`;
export const estado = (txt, tono = '') => `<span class="est ${tono && `est--${tono}`}">${esc(txt)}</span>`;
