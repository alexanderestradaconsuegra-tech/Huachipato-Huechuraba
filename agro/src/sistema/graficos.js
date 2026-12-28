// Gráficos propios en SVG y HTML. Una serie = sin leyenda; la comparación va en gris y punteada; la burbuja trae el detalle.
import { suma } from './nucleo.js';
import { corto, esc, fecha } from './util.js';

const guardados = new Map();
let n = 0;
const techo = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 8, 10].find(m => m * p >= v) * p; };

/** s = nucleo.serie(); fmt = formato del valor; nombre = para lectores de pantalla */
export function linea(s, fmt, nombre) {
  const id = `g${++n}`, N = s.act.length, max = techo(Math.max(...s.act, ...(s.ant || [0]))), x = i => (N === 1 ? 50 : (i / (N - 1)) * 100), y = v => 100 - (v / max) * 100;
  const traza = a => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join('');
  guardados.set(id, { s, fmt, x, y });
  const marcas = [...new Set([0, Math.round((N - 1) / 2), N - 1])];
  return `<div class="linea" data-linea="${id}" tabindex="0" role="img" aria-label="${esc(nombre)}: ${esc(fmt(s.total))} en el período${s.ant ? `, ${esc(fmt(s.antes))} en el anterior` : ''}. Usa las flechas para recorrerlo.">
    <div class="linea__ejeY" aria-hidden="true"><span>${corto(max)}</span><span>${corto(max / 2)}</span><span>0</span></div>
    <div class="linea__area"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="grilla" d="M0 0H100M0 50H100M0 100H100" />${s.ant ? `<path class="antes" d="${traza(s.ant)}" />` : ''}
      <path class="relleno" d="${traza(s.act)}L100 100L0 100Z" /><path class="ahora" d="${traza(s.act)}" /></svg>
      <i class="linea__punto" style="left:100%;top:${y(s.act[N - 1])}%"></i><i class="linea__cruz"></i></div>
    <div class="linea__ejeX" aria-hidden="true">${marcas.map(i => `<span>${fecha(i === N - 1 ? suma(s.fechas[i], s.paso - 1) : s.fechas[i])}</span>`).join('')}</div>
  </div>${s.ant ? '<p class="leyenda"><i class="l-ahora"></i>Este período<i class="l-antes"></i>Anterior</p>' : ''}`;
}

/** filas: [{ nombre, valor, txt }] */
export function barras(filas) {
  const max = Math.max(...filas.map(f => f.valor)) || 1;
  return `<ul class="barras">${filas.map(f => `<li><span>${esc(f.nombre)}</span><b class="num">${esc(f.txt)}</b><i><u style="width:${Math.max(0.6, (f.valor / max) * 100)}%"></u></i></li>`).join('')}</ul>`;
}

export const COSTOS = [['insumos', 'Insumos'], ['gente', 'Cuadrilla'], ['maquinaria', 'Maquinaria'], ['gastos', 'Gastos']];
/** costo apilado por parcela: una barra por fila, 4 partes en orden fijo */
export function apiladas(filas, fmt) {
  const max = Math.max(1, ...filas.map(f => f.costo));
  return `<p class="leyenda leyenda--arriba">${COSTOS.map(([k, t]) => `<i class="c-${k}"></i>${t}`).join('')}</p><ul class="barras barras--pila">${filas.map(f => `<li tabindex="0" data-burbuja="${esc(`<b>${esc(f.cuartel.nombre)}</b>${COSTOS.map(([k, t]) => `<span><em class="c-${k}"></em>${t}<i>${fmt(f[k])}</i></span>`).join('')}`)}"><span>${esc(f.cuartel.nombre)}</span><b class="num">${fmt(f.costo)}</b><i style="--w:${(f.costo / max) * 100}%">${COSTOS.map(([k]) => (f[k] > 0 ? `<u class="c-${k}" style="flex:${f[k]}"></u>` : '')).join('')}</i></li>`).join('')}</ul>`;
}

// una sola burbuja para toda la aplicación
export function activaGraficos() {
  const b = Object.assign(document.createElement('div'), { className: 'burbuja num' });
  b.setAttribute('role', 'status');
  document.body.append(b);
  let ultima = null;
  const pon = (html, x, y) => {
    b.innerHTML = html; b.classList.add('is-on');
    b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, x - b.offsetWidth / 2))}px, ${Math.max(8, y - b.offsetHeight - 12)}px)`;
  };
  const saca = () => { b.classList.remove('is-on'); ultima?.classList.remove('is-foco'); ultima = null; };
  const marca = (el, i) => {
    const g = guardados.get(el.dataset.linea); if (!g) return;
    const { s, fmt, x, y } = g, area = el.querySelector('.linea__area'), r = area.getBoundingClientRect();
    i = Math.max(0, Math.min(s.act.length - 1, i)); el.dataset.i = i;
    if (ultima !== el) { ultima?.classList.remove('is-foco'); ultima = el; el.classList.add('is-foco'); }
    el.querySelector('.linea__cruz').style.left = `${x(i)}%`;
    const p = el.querySelector('.linea__punto'); p.style.left = `${x(i)}%`; p.style.top = `${y(s.act[i])}%`;
    const t = f => (s.paso > 1 ? `${fecha(f)} al ${fecha(suma(f, s.paso - 1))}` : fecha(f));
    pon(`<span><em class="l-ahora"></em>${t(s.fechas[i])}<i>${fmt(s.act[i])}</i></span>${s.ant ? `<span><em class="l-antes"></em>${t(s.fechasAnt[i])}<i>${fmt(s.ant[i])}</i></span>` : ''}`, r.left + (x(i) / 100) * r.width, r.top + (y(s.act[i]) / 100) * r.height);
  };
  document.addEventListener('pointermove', e => {
    if (document.querySelector('.panel.is-editando')) return;
    const l = e.target.closest?.('[data-linea]'), h = e.target.closest?.('[data-burbuja]');
    if (l) { const r = l.querySelector('.linea__area').getBoundingClientRect(); marca(l, Math.round(((e.clientX - r.left) / r.width) * ((guardados.get(l.dataset.linea)?.s.act.length || 1) - 1))); }
    else if (h) { if (ultima !== h) { saca(); ultima = h; h.classList.add('is-foco'); } pon(h.dataset.burbuja, e.clientX, e.clientY - 4); }
    else if (ultima && !ultima.contains(document.activeElement)) saca();
  });
  document.addEventListener('keydown', e => {
    const l = document.activeElement?.closest?.('[data-linea]');
    if (!l || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const fin = guardados.get(l.dataset.linea).s.act.length - 1;
    marca(l, (l.dataset.i === undefined ? fin + (e.key === 'ArrowLeft' ? 1 : 0) : Number(l.dataset.i)) + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  document.addEventListener('focusin', e => { const h = e.target.closest?.('[data-burbuja]'); if (h && h.matches(':focus-visible')) { saca(); ultima = h; const r = h.getBoundingClientRect(); pon(h.dataset.burbuja, r.left + r.width / 2, r.top); } });
  document.addEventListener('focusout', saca);
  addEventListener('scroll', saca, { passive: true, capture: true });
  return () => { saca(); guardados.clear(); };
}
