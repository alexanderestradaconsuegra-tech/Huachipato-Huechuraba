// Panel de inicio: tarjetas que cada persona ordena, ensancha, quita o agrega desde la biblioteca.
// Mientras se edita se trabaja sobre un borrador; nada queda guardado hasta apretar Guardar.
import * as N from './nucleo.js';
import * as A from './asistencia.js';
import { apiladas, barras, linea } from './graficos.js';
import { plata, plataR, dec, esc, estado, fecha, ico, kg, plural } from './util.js';

const cambio = (s, buenoSube = true) => {
  if (s.antes === null || !s.antes) return '';
  const p = Math.round(((s.total - s.antes) / s.antes) * 100);
  return `<span class="delta ${p === 0 ? '' : (p > 0) === buenoSube ? 'delta--bien' : 'delta--mal'}">${p > 0 ? '↑' : p < 0 ? '↓' : ''} ${Math.abs(p)}%<span class="oculto"> respecto del período anterior</span></span>`;
};
const nada = t => `<p class="nada">${t}</p>`;
const lista = (filas, vacio) => (filas.length ? `<ul class="mini">${filas.slice(0, 4).join('')}</ul>${filas.length > 4 ? `<p class="mini__mas">y ${filas.length - 4} más</p>` : ''}` : nada(vacio));
const fila = (a, b, c) => `<li><span>${esc(a)}<small>${esc(b)}</small></span>${c}</li>`;
const deSerie = (que, fmt, nombre, sube) => (db, dias) => { const s = N.serie(db, que, dias); return { valor: fmt(s.total) + cambio(s, sube), cuerpo: s.total || s.antes ? linea(s, fmt, nombre) : nada('Sin registros en este período.') }; };

export const TARJETAS = {
  cosecha: { t: 'Kilos cosechados', d: 'Comparados con el período anterior', g: 'Campo', ruta: 'cosecha', ancho: 1, periodo: 1, ver: deSerie('cosecha', kg, 'Kilos cosechados') },
  ventas: { t: 'Ventas', d: 'Total vendido, comparado con el período anterior', g: 'Ventas', ruta: 'ventas', ancho: 1, periodo: 1, ver: deSerie('ventas', plataR, 'Ventas') },
  jornadas: { t: 'Costo de cuadrilla', d: 'Jornadas y destajos anotados', g: 'Campo', ruta: 'cuadrilla', ancho: 1, periodo: 1, ver: deSerie('jornadas', plataR, 'Costo de cuadrilla', false) },
  asistencia: { t: 'Personal en el campo', d: 'Quién está dentro ahora, por parcela', g: 'Campo', ruta: 'asistencia', ancho: 1, ver: db => { const f = A.dentro(db); return { valor: String(f.length), cuerpo: f.length ? barras(db.cuarteles.map(c => ({ nombre: c.nombre, valor: f.filter(m => m.cuartel === c.id).length })).filter(x => x.valor).sort((a, b) => b.valor - a.valor).slice(0, 5).map(x => ({ ...x, txt: String(x.valor) }))) : nada('No hay nadie marcado dentro.') }; } },
  margen: { t: 'Margen de la temporada', d: 'Ventas menos todo lo gastado, por parcela', g: 'Cuentas', ruta: 'resultados', ancho: 1, ver: db => {
    const { filas, total } = N.resultado(db), max = Math.max(1, ...filas.map(f => Math.abs(f.margen)));
    return { valor: plataR(total.margen), cuerpo: filas.length ? `<ul class="diver">${[...filas].sort((a, b) => b.margen - a.margen).map(f => `<li><span>${esc(f.cuartel.nombre)}</span><i class="${f.margen < 0 ? 'neg' : ''}"><u style="width:${(Math.abs(f.margen) / max) * 50}%"></u></i><b class="num">${plataR(f.margen)}</b></li>`).join('')}</ul>` : nada('Agrega una parcela para ver su margen.') };
  } },
  costo: { t: 'Costo por parcela', d: 'Insumos, cuadrilla, maquinaria y gastos', g: 'Cuentas', ruta: 'resultados', ancho: 2, ver: db => { const { filas, total } = N.resultado(db); return { valor: plataR(total.costo), cuerpo: total.costo ? apiladas([...filas].sort((a, b) => b.costo - a.costo).slice(0, 6), plataR) : nada('Todavía no hay costos anotados.') }; } },
  costoKg: { t: 'Costo por kilo', d: 'Costo de la parcela dividido por sus kilos', g: 'Cuentas', ruta: 'resultados', ancho: 1, ver: db => { const { filas } = N.resultado(db), f = filas.filter(x => x.kg).sort((a, b) => b.costoKg - a.costoKg), k = f.reduce((s, x) => s + x.kg, 0); return { valor: k ? `${plataR(f.reduce((s, x) => s + x.costo, 0) / k)}<small>/kg</small>` : '', cuerpo: k ? barras(f.slice(0, 5).map(x => ({ nombre: x.cuartel.cultivo || x.cuartel.nombre, valor: x.costoKg, txt: plataR(x.costoKg) }))) : nada('Aparece con la primera cosecha.') }; } },
  carencias: { t: 'Parcelas en carencia', d: 'Cuándo se puede volver a cosechar', g: 'Campo', ruta: 'carencias', ancho: 1, ver: db => { const f = db.cuarteles.map(c => ({ c, k: N.carencia(db, c.id) })).filter(x => x.k?.activa).sort((a, b) => a.k.libre.localeCompare(b.k.libre)); return { valor: String(f.length), cuerpo: lista(f.map(({ c, k }) => fila(c.nombre, `${c.cultivo} · ${k.insumo}`, estado(`Libera ${fecha(k.libre)}`, 'ojo'))), 'Todas las parcelas se pueden cosechar.') }; } },
  labores: { t: 'Labores por hacer', d: 'Lo programado, en orden de fecha', g: 'Campo', ruta: 'labores', ancho: 1, ver: db => { const f = db.labores.filter(l => l.estado === 'programada').sort((a, b) => a.fecha.localeCompare(b.fecha)); return { valor: String(f.length), cuerpo: lista(f.map(l => fila(l.tipo, N.busca(db, 'cuarteles', l.cuartel)?.nombre, estado(l.fecha < N.hoy() ? 'Atrasada' : fecha(l.fecha), l.fecha < N.hoy() ? 'mal' : 'azul'))), 'No hay labores programadas.') }; } },
  bodega: { t: 'Cosecha en bodega', d: 'Kilos disponibles para vender', g: 'Ventas', ruta: 'cosecha', ancho: 1, ver: db => { const f = N.stockCultivos(db); return { valor: kg(f.reduce((s, x) => s + x.kg, 0)), cuerpo: f.length ? barras(f.slice(0, 5).map(x => ({ nombre: x.cultivo, valor: x.kg, txt: kg(x.kg) }))) : nada('No hay cosecha disponible.') }; } },
  cobrar: { t: 'Por cobrar', d: 'Quién debe y desde cuándo', g: 'Ventas', ruta: 'cobranza', ancho: 1, ver: db => { const f = N.deudas(db); return { valor: plataR(f.reduce((s, x) => s + x.monto, 0)), cuerpo: lista(f.map(x => fila(x.cliente.nombre, `Hace ${plural(x.dias, 'día', 'días')}`, `<b class="num">${plata(x.monto)}</b>`)), 'Nadie te debe.') }; } },
  pagar: { t: 'Por pagar', d: 'Cuentas con su vencimiento', g: 'Cuentas', ruta: 'gastos', ancho: 1, ver: db => { const f = db.gastos.filter(g => g.estado === 'por pagar').sort((a, b) => a.vence.localeCompare(b.vence)); return { valor: plataR(f.reduce((s, g) => s + g.monto, 0)), cuerpo: lista(f.map(g => fila(g.detalle, `Vence ${fecha(g.vence)}`, `<b class="num">${plata(g.monto)}</b>`)), 'No hay cuentas pendientes.') }; } },
  insumos: { t: 'Insumos por reponer', d: 'Lo que está bajo su mínimo', g: 'Campo', ruta: 'bodega', ancho: 1, ver: db => { const f = db.insumos.filter(i => i.stock < i.min); return { valor: String(f.length), cuerpo: lista(f.map(i => fila(i.nombre, `Mínimo ${dec(i.min)} ${i.unidad}`, estado(`${dec(i.stock)} ${i.unidad}`, 'ojo'))), 'La bodega está completa.') }; } },
  clientes: { t: 'Mejores clientes', d: 'Los que más compraron en el período', g: 'Ventas', ruta: 'cobranza', ancho: 1, periodo: 1, ver: (db, dias) => { const m = new Map(), d = N.suma(N.hoy(), -dias + 1); db.ventas.filter(v => v.fecha >= d).forEach(v => m.set(v.cliente, (m.get(v.cliente) || 0) + v.total)); const f = [...m].sort((a, b) => b[1] - a[1]); return { valor: plural(f.length, 'cliente', 'clientes'), cuerpo: f.length ? barras(f.slice(0, 5).map(([id, v]) => ({ nombre: N.busca(db, 'clientes', id)?.nombre, valor: v, txt: plataR(v) }))) : nada('Sin ventas en este período.') }; } },
};
export const ORDEN = [['cosecha', 1], ['ventas', 1], ['margen', 1], ['costo', 2], ['carencias', 1], ['labores', 1], ['cobrar', 1], ['bodega', 1]];

export const orden = db => (db.panel || ORDEN).filter(([k]) => TARJETAS[k]);

function tarjeta(db, [k, ancho], ui) {
  const w = TARJETAS[k], { valor, cuerpo } = w.ver(db, ui.dias), e = ui.borrador;
  return `<article class="tj ${ui.nueva === k ? 'is-nueva' : ''}" data-tj="${k}" style="--a:${ancho}" ${e ? 'draggable="true"' : ''} aria-label="${w.t}">
    <header><h2>${e ? w.t : `<a href="#/${w.ruta}">${w.t}</a>`}</h2>${w.periodo ? `<span class="tj__per">${ui.dias} días</span>` : ''}</header>
    <p class="tj__valor num">${valor}</p><div class="tj__cuerpo" ${e ? 'inert' : ''}>${cuerpo}</div>
    ${e ? `<div class="tj__edit">${ico('arrastre', 'tj__asa')}<button type="button" data-ac="tj-mueve" data-k="${k}" data-v="-1" aria-label="Mover ${w.t} antes">${ico('esq')}</button><button type="button" data-ac="tj-mueve" data-k="${k}" data-v="1" aria-label="Mover ${w.t} después">${ico('dir')}</button><button type="button" data-ac="tj-ancho" data-k="${k}" aria-label="Cambiar ancho de ${w.t}">${ico('ancho')}</button><button type="button" data-ac="tj-quita" data-k="${k}" aria-label="Quitar ${w.t}">${ico('x')}</button></div>` : ''}</article>`;
}
function biblioteca(ui) {
  const puestas = new Set(ui.borrador.map(([k]) => k)), libres = Object.entries(TARJETAS).filter(([k]) => !puestas.has(k));
  const grupos = [...new Set(libres.map(([, w]) => w.g))];
  return `<aside class="biblio" aria-label="Biblioteca de tarjetas"><header><h2>Biblioteca</h2><p>Toca una tarjeta para sumarla al panel.</p></header>
    ${grupos.map(g => `<h3>${g}</h3>${libres.filter(([, w]) => w.g === g).map(([k, w]) => `<button type="button" class="biblio__it" data-ac="tj-agrega" data-k="${k}"><span><b>${w.t}</b><small>${w.d}</small></span>${ico('mas')}</button>`).join('')}`).join('') || '<p class="nada">Ya están todas en tu panel.</p>'}
    <button type="button" class="b b--texto" data-ac="tj-original">Volver al orden original</button></aside>`;
}
// lo que un capataz no recibe del servidor no puede salir en su panel
const CAPATAZ = ['cosecha', 'asistencia', 'carencias', 'labores', 'bodega', 'insumos'];
export function inicio(db, ui, id, rol) {
  const l = rol === 'capataz' ? CAPATAZ.map(k => [k, 1]) : ui.borrador || orden(db);
  return `<div class="cab"><div><h1>Inicio</h1><p>${esc(db.ajustes.fundo)} · ${plural(db.cuarteles.length, 'parcela', 'parcelas')}, ${dec(db.cuarteles.reduce((s, c) => s + c.ha, 0))} ha</p></div>
      <div class="cab__ac"><div class="segm" role="group" aria-label="Período">${[7, 30, 90].map(d => `<button type="button" data-ac="periodo" data-v="${d}" aria-pressed="${ui.dias === d}">${d} días</button>`).join('')}</div>
      ${ui.borrador || rol === 'capataz' ? '' : `<button type="button" class="b" data-ac="tj-edita">${ico('ajustes')}Personalizar</button>`}</div></div>
    <div class="panel ${ui.borrador ? 'is-editando' : ''}"><div class="panel__grilla" data-grilla>${l.map(x => tarjeta(db, x, ui)).join('') || '<p class="nada nada--grande">Tu panel está vacío. Agrega una tarjeta desde la biblioteca.</p>'}</div>${ui.borrador ? biblioteca(ui) : ''}</div>`;
}
