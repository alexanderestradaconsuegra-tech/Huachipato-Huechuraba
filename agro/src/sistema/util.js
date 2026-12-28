// Formato y marcado. Todo texto que escribe una persona pasa por esc() antes de entrar al HTML.
import { monedaDe, paisDe } from './pais.js';
let formato = 'es-CO', moneda = monedaDe(), cache = {};
/** main.js la llama cada vez que cambia la base: todo lo que se muestra usa el país y la moneda de Ajustes */
export function usaPais(ajustes) { formato = paisDe(ajustes).formato; moneda = monedaDe(ajustes); cache = {}; }
const nf = (min, max) => (cache[`${min}${max}`] ??= new Intl.NumberFormat(formato, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' }));
export const separador = () => nf(1, 1).format(1.5)[1];
export const ent = n => nf(0, 0).format(Math.round(n) || 0);
export const kg = n => `${ent(n)} kg`;
const monto = (n, dec) => { const a = Math.abs(n), con = dec && Math.abs(a - Math.round(a)) > 0.004; return `${n < 0 && a > 0.004 ? '-' : ''}${moneda.simbolo.replace(' ', '\u00a0')}${nf(con ? dec : 0, con ? dec : 0).format(a)}`; };
/** exacto, con centavos si los hay: ventas, deudas, gastos y pagos */
export const plata = n => monto(n, moneda.dec);
/** para totales y comparaciones: sin centavos desde 100 */
export const plataR = n => monto(n, Math.abs(n) >= 100 ? 0 : moneda.dec);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ico = (n, c = '') => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}" /></svg>`;
export const dec = n => nf(0, 2).format(n);
/** corto para los ejes: 1.200 → 1.200, 25.000 → 25 mil, 3.400.000 → 3,4 M */
export const corto = n => Math.abs(n) >= 1e6 ? `${dec(Math.round(n / 1e5) / 10)} M` : Math.abs(n) >= 1e4 ? `${ent(n / 1e3)} mil` : Math.abs(n) < 10 ? dec(n) : ent(n);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fecha = f => f ? `${Number(f.slice(8))} ${MES[Number(f.slice(5, 7)) - 1]}` : '';
export const fechaLarga = f => f ? `${fecha(f)} ${f.slice(0, 4)}` : '';
export const plural = (n, uno, varios) => `${ent(n)} ${n === 1 ? uno : varios}`;
export const estado = (txt, tono = '') => `<span class="est ${tono && `est--${tono}`}">${esc(txt)}</span>`;
