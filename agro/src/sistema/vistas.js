// Una función por módulo: recibe la base y devuelve el HTML. Las acciones van en data-ac y las atiende main.js.
import * as N from './nucleo.js';
import * as A from './asistencia.js';
import { MONEDAS, PAISES } from './pais.js';
import { apiladas, barras } from './graficos.js';
import { plata, plataR, dec, ent, esc, estado, fecha, fechaLarga, ico, kg, plural } from './util.js';

const cuartel = (db, id) => N.busca(db, 'cuarteles', id)?.nombre || 'Sin parcela';
const cab = (t, sub, ac = '') => `<div class="cab"><div><h1>${t}</h1><p>${sub}</p></div><div class="cab__ac">${ac}</div></div>`;
const bt = (ac, txt, x = {}) => `<button type="button" class="b ${x.c || ''}" data-ac="${ac}" ${x.id !== undefined ? `data-id="${x.id}"` : ''} ${x.v !== undefined ? `data-v="${esc(x.v)}"` : ''}>${x.i ? ico(x.i) : ''}${txt}</button>`;
const nuevo = (f, txt) => bt('form', txt, { v: f, c: 'b--negro', i: 'mas' });
const quita = (t, id, que) => `<button type="button" class="b b--ico" data-ac="anula" data-v="${t}" data-id="${id}" aria-label="Anular ${esc(que)}">${ico('x')}</button>`;
/** columnas: [título, clase]; en el celular cada fila se vuelve una ficha y usa el título como rótulo */
const tabla = (cols, filas, vacio, ac = '') => filas.length
  ? `<div class="caja caja--tabla"><table><thead><tr>${cols.map(([t, c = '']) => `<th scope="col" class="${c}">${t || '<span class="oculto">Acciones</span>'}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map((v, i) => `<td class="${cols[i][1] || ''}" data-t="${cols[i][0]}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : `<div class="caja vacio"><p>${vacio}</p>${ac}</div>`;
const cifras = l => `<div class="cifras">${l.map(([t, v, s = '']) => `<div><span>${t}</span><b class="num">${v}</b><small>${s}</small></div>`).join('')}</div>`;
const tope = (l, ui, clave) => { const n = ui.ver[clave] || 25; return { filas: l.slice(0, n), mas: l.length > n ? `<p class="mas">${bt('mas', `Ver más (quedan ${l.length - n})`, { v: clave })}</p>` : '' }; };
const filtros = (nombre, ops, v) => `<div class="segm segm--libre" role="group" aria-label="Filtrar">${ops.map(o => `<button type="button" data-ac="filtro" data-id="${nombre}" data-v="${esc(o)}" aria-pressed="${v === o}">${esc(o)}</button>`).join('')}</div>`;
const color = c => { const s = [...(c.cultivo || '')].reduce((a, x) => (a * 31 + x.charCodeAt(0)) % 997, 7); return c.cultivo ? `hsl(${78 + (s % 5) * 13} ${30 + (s % 3) * 5}% ${41 + (s % 4) * 4}%)` : 'hsl(38 22% 58%)'; };

function situacion(db, c) {
  const k = N.carencia(db, c.id);
  if (k?.activa) return estado(`Carencia hasta ${fecha(k.libre)}`, 'ojo');
  if (!c.cultivo) return estado('En descanso');
  return db.cosechas.some(h => h.cuartel === c.id) ? estado('En cosecha', 'bien') : estado('Creciendo', 'azul');
}
export function cuarteles(db, ui, id, rol) {
  const campo = rol === 'capataz'; // el capataz no recibe ventas ni gastos: mostrarle costos daría números falsos
  if (!db.cuarteles.length) return cab('Parcelas', 'Todo parte por aquí') + `<div class="caja vacio"><p>Agrega tu primera parcela: nombre, hectáreas y qué está sembrado.</p>${nuevo('cuartel', 'Agregar parcela')}</div>`;
  const r = new Map(N.resultado(db).filas.map(f => [f.cuartel.id, f])), filas = [];
  for (let i = 0; i < db.cuarteles.length; i += 3) filas.push(db.cuarteles.slice(i, i + 3));
  return cab('Parcelas', 'El ancho de cada paño sigue su superficie dentro de la fila', nuevo('cuartel', 'Agregar parcela')) +
    `<div class="plano">${filas.map(f => `<div class="plano__fila">${f.map((c, i) => `<a class="pano" href="#/cuartel/${c.id}" style="flex-grow:${c.ha};--c:${color(c)};--g:${[4, -8, 90, 12, 84, -5][(c.id + i) % 6]}deg"><span class="pano__cod">${c.cod}</span><b>${esc(c.nombre)}</b><span>${esc(c.cultivo || 'Sin cultivo')} · ${dec(c.ha)} ha</span>${situacion(db, c)}</a>`).join('')}</div>`).join('')}</div>` +
    tabla([['Parcela'], ['Cultivo'], ['Siembra'], ['Cosechado', 'der'], ['Kilos por ha', 'der'], ...(campo ? [] : [['Costo', 'der'], ['Costo por kilo', 'der']])], db.cuarteles.map(c => { const f = r.get(c.id); return [`<a class="fuerte" href="#/cuartel/${c.id}">${esc(c.nombre)}</a>`, esc([c.cultivo, c.variedad].filter(Boolean).join(', ') || 'Sin cultivo'), c.siembra ? `${fecha(c.siembra)} <small>${plural(N.entre(c.siembra, N.hoy()), 'día', 'días')}</small>` : '', f.kg ? kg(f.kg) : '', f.kg ? ent(f.kg / c.ha) : '', ...(campo ? [] : [plataR(f.costo), f.kg ? plataR(f.costoKg) : ''])]; }), '');
}
export function cuartelUno(db, ui, id, rol) {
  const campo = rol === 'capataz';
  const c = N.busca(db, 'cuarteles', id);
  if (!c) return cab('Parcela no encontrada', 'Puede que se haya borrado') + `<a class="b" href="#/cuarteles">Volver a parcelas</a>`;
  const f = N.resultado(db).filas.find(x => x.cuartel === c), k = N.carencia(db, c.id);
  const hechos = [...db.labores.filter(l => l.cuartel === c.id).map(l => ({ f: l.fecha, id: l.id, t: l.tipo, s: [N.busca(db, 'insumos', l.insumo) && `${N.busca(db, 'insumos', l.insumo).nombre}, ${dec(l.cantidad)} ${N.busca(db, 'insumos', l.insumo).unidad}`, l.resp, l.nota].filter(Boolean).join(' · '), v: l.estado === 'programada' ? estado('Programada', 'azul') : plataR(l.costoInsumo + l.costoMaq), i: l.tipo === 'Riego' ? 'gota' : l.tipo === 'Aplicación' ? 'hoja' : 'labor' })),
    ...db.cosechas.filter(h => h.cuartel === c.id).map(h => ({ f: h.fecha, id: h.id, t: `Cosecha ${h.codigo}`, s: '', v: `<a class="fuerte" href="#/trazabilidad/${h.codigo}">${kg(h.kg)}</a>`, i: 'cosecha' }))].sort((a, b) => b.f.localeCompare(a.f) || b.id - a.id);
  const { filas, mas } = tope(hechos, ui, 'cuartel');
  return `<a class="volver" href="#/cuarteles">${ico('esq')}Parcelas</a>` + cab(esc(c.nombre), `${c.cod} · ${esc([c.cultivo, c.variedad].filter(Boolean).join(', ') || 'Sin cultivo')} · ${dec(c.ha)} ha`, bt('form', 'Editar', { v: 'cuartel', id: c.id }) + `<button type="button" class="b b--negro" data-ac="form" data-v="labor" data-pre="${c.id}">${ico('mas')}Anotar labor</button>`) +
    (k?.activa ? `<p class="franja franja--ojo">${ico('hoja')}<span><b>No cosechar hasta el ${fecha(k.libre)}.</b> ${esc(k.insumo)} aplicado el ${fecha(k.desde)}, carencia de ${plural(k.dias, 'día', 'días')}.</span></p>` : '') +
    cifras([['Cosechado', kg(f.kg), `${ent(f.kg / c.ha)} kg por ha`], ...(campo ? [] : [['Ventas', plataR(f.ingresos), `${kg(f.vendidos)} vendidos`], ['Costo', plataR(f.costo), f.kg ? `${plataR(f.costoKg)} por kilo` : 'Sin cosecha aún'], ['Margen', plataR(f.margen), `${plataR(f.margenHa)} por ha`]])]) +
    `${campo ? '' : `<div class="caja"><h2>De qué se compone el costo</h2>${apiladas([f], plataR)}</div>`}
    <div class="caja"><h2>Historia de la parcela</h2>${filas.length ? `<ol class="historia">${filas.map(h => `<li><span class="historia__i">${ico(h.i)}</span><time datetime="${h.f}">${fecha(h.f)}</time><span><b>${esc(h.t)}</b><small>${esc(h.s)}</small></span><span class="num">${h.v}</span></li>`).join('')}</ol>${mas}` : '<p class="nada">Todavía no hay nada anotado.</p>'}</div>`;
}
export function labores(db, ui) {
  const v = ui.filtro.labores || 'Todas', l = db.labores.filter(x => v === 'Todas' || (v === 'Por hacer' ? x.estado === 'programada' : x.tipo === v)).sort((a, b) => (b.estado === 'programada') - (a.estado === 'programada') || (a.estado === 'programada' ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)) || b.id - a.id);
  const { filas, mas } = tope(l, ui, 'labores');
  return cab('Labores', 'Cuaderno de campo: qué se hizo, dónde, con qué y quién', bt('csv', 'Exportar', { v: 'labores' }) + nuevo('labor', 'Anotar labor')) + filtros('labores', ['Todas', 'Por hacer', 'Riego', 'Fertilización', 'Aplicación'], v) +
    tabla([['Fecha'], ['Labor'], ['Parcela'], ['Insumo'], ['Responsable'], ['Costo', 'der'], ['', 'ac']], filas.map(x => { const i = N.busca(db, 'insumos', x.insumo), p = x.estado === 'programada'; return [p ? estado(x.fecha < N.hoy() ? `Atrasada, ${fecha(x.fecha)}` : fecha(x.fecha), x.fecha < N.hoy() ? 'mal' : 'azul') : fecha(x.fecha), `<b>${x.tipo}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}`, esc(cuartel(db, x.cuartel)), i ? `${esc(i.nombre)}<small>${dec(x.cantidad)} ${esc(i.unidad)}</small>` : '', esc(x.resp), p ? '' : plata(x.costoInsumo + x.costoMaq), (p ? bt('completa', 'Hecha', { id: x.id, i: 'check' }) : '') + quita('labores', x.id, `${x.tipo} del ${fecha(x.fecha)}`)]; }), v === 'Todas' ? 'Anota la primera labor. Si usa un insumo, se descuenta solo de la bodega.' : 'No hay labores con este filtro.', nuevo('labor', 'Anotar labor')) + mas;
}
export function carencias(db) {
  const f = db.cuarteles.map(c => ({ c, k: N.carencia(db, c.id) })).sort((a, b) => (b.k?.activa || 0) - (a.k?.activa || 0) || (a.k?.libre || '').localeCompare(b.k?.libre || ''));
  const hist = db.labores.filter(l => l.tipo === 'Aplicación' && l.estado === 'hecha').sort((a, b) => b.fecha.localeCompare(a.fecha));
  return cab('Carencias', 'Cuándo se puede cosechar cada parcela después de una aplicación', `<button type="button" class="b b--negro" data-ac="form" data-v="labor" data-tipo="Aplicación">${ico('mas')}Anotar aplicación</button>`) +
    `<ul class="car">${f.map(({ c, k }) => { const pct = k ? Math.min(100, ((k.dias - k.faltan) / k.dias) * 100) : 100; return `<li class="caja ${k?.activa ? 'is-activa' : ''}"><header><b>${esc(c.nombre)}</b>${k?.activa ? estado('No cosechar', 'ojo') : estado(k?.libre === N.hoy() ? 'Liberada hoy' : 'Se puede cosechar', 'bien')}</header><p>${esc(c.cultivo || 'Sin cultivo')}</p><p class="car__num num">${k?.activa ? `${plural(k.faltan, 'día', 'días')}` : 'Libre'}</p><i role="progressbar" aria-label="Avance de la carencia" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><u style="width:${pct}%"></u></i><small>${k ? `${esc(k.insumo)}, aplicado el ${fecha(k.desde)}. ${k.activa ? 'Se libera' : 'Se liberó'} el ${fecha(k.libre)}.` : 'Sin aplicaciones con carencia.'}</small></li>`; }).join('')}</ul>
    <h2 class="sub">Aplicaciones</h2>` + tabla([['Fecha'], ['Parcela'], ['Producto'], ['Cantidad', 'der'], ['Reingreso', 'der'], ['Carencia', 'der'], ['Libera']], hist.map(l => { const i = N.busca(db, 'insumos', l.insumo); return [fecha(l.fecha), esc(cuartel(db, l.cuartel)), `<b>${esc(i?.nombre)}</b>`, `${dec(l.cantidad)} ${esc(i?.unidad)}`, `${l.reingreso} h`, plural(l.carencia, 'día', 'días'), fecha(N.suma(l.fecha, l.carencia))]; }), 'Todavía no hay aplicaciones.') +
    '<p class="pie-nota">Los plazos de los productos de ejemplo son inventados. Usa siempre los que indica la etiqueta autorizada del producto.</p>';
}
export function cosecha(db, ui) {
  const s = N.stockCultivos(db), v = ui.filtro.cosecha || 'En bodega', l = db.cosechas.filter(h => v === 'Todos' || h.disp > 0).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id), { filas, mas } = tope(l, ui, 'cosecha');
  return cab('Cosecha', 'Cada ingreso crea un lote con su código', nuevo('cosecha', 'Registrar cosecha')) + (s.length ? `<div class="caja"><h2>En bodega ahora</h2>${barras(s.map(x => ({ nombre: x.cultivo, valor: x.kg, txt: `${kg(x.kg)}` })))}</div>` : '') + filtros('cosecha', ['En bodega', 'Todos'], v) +
    tabla([['Lote'], ['Fecha'], ['Parcela'], ['Cultivo'], ['Cosechado', 'der'], ['Disponible', 'der'], ['', 'ac']], filas.map(h => [`<a class="fuerte mono" href="#/trazabilidad/${h.codigo}">${h.codigo}</a>`, fecha(h.fecha), esc(cuartel(db, h.cuartel)), esc(h.cultivo), kg(h.kg), h.disp ? kg(h.disp) : estado('Vendido'), quita('cosechas', h.id, `lote ${h.codigo}`)]), v === 'Todos' ? 'Registra la primera cosecha y el lote se crea solo.' : 'No queda cosecha en bodega.', nuevo('cosecha', 'Registrar cosecha')) + mas;
}
export function bodega(db) {
  return cab('Bodega', 'Insumos, mínimos y calculadora de dosis', bt('form', 'Nuevo insumo', { v: 'insumo' }) + nuevo('compra', 'Registrar compra')) +
    `<form class="caja dosis" data-dosis><h2>Calculadora de dosis</h2><div class="dosis__campos">${[['ha', 'Hectáreas', db.cuarteles[0]?.ha || 1], ['dosisHa', 'Dosis por hectárea', 2], ['mojamiento', 'Agua por hectárea (L)', 400], ['estanque', 'Tanque (L)', 600]].map(([n, t, v]) => `<label>${t}<input name="${n}" type="number" inputmode="decimal" min="0" step="any" value="${v}" /></label>`).join('')}</div><output class="dosis__res" aria-live="polite">${resDosis({ ha: db.cuarteles[0]?.ha || 1, dosisHa: 2, mojamiento: 400, estanque: 600 })}</output></form>` +
    tabla([['Insumo'], ['Tipo'], ['Stock', 'der'], ['Mínimo', 'der'], ['Costo', 'der'], ['Carencia', 'der'], ['', 'ac']], db.insumos.map(i => [`<b>${esc(i.nombre)}</b>`, esc(i.tipo), i.stock < i.min ? estado(`${dec(i.stock)} ${i.unidad}`, 'ojo') : `${dec(i.stock)} ${esc(i.unidad)}`, dec(i.min), i.costo ? `${plata(i.costo)}<small>por ${esc(i.unidad)}</small>` : '', i.carencia ? plural(i.carencia, 'día', 'días') : '', bt('form', 'Editar', { v: 'insumo', id: i.id })]), 'Agrega los insumos que usas. Los fitosanitarios llevan sus días de carencia.', bt('form', 'Nuevo insumo', { v: 'insumo', c: 'b--negro' }));
}
export function resDosis(d) {
  const r = N.dosis(d);
  return r ? `<span><b class="num">${dec(r.producto)}</b>de producto en total</span><span><b class="num">${ent(r.agua)} L</b>de agua</span><span><b class="num">${r.estanques}</b>${r.estanques === 1 ? 'tanque' : 'tanques'}</span><span><b class="num">${dec(r.porEstanque)}</b>de producto por tanque lleno</span>` : '<span>Completa los cuatro valores.</span>';
}
export function cuadrilla(db, ui) {
  const { filas, mas } = tope([...db.jornadas].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id), ui, 'jornadas');
  return cab('Cuadrilla', 'Jornadas, destajos y lo que falta pagar', bt('form', 'Agregar varias', { v: 'personas' }) + bt('form', 'Agregar persona', { v: 'persona' }) + nuevo('jornada', 'Anotar jornada')) +
    (db.personas.length ? `<ul class="gente">${db.personas.map(p => { const x = N.debeA(db, p.id); return `<li class="caja"><span class="gente__in" aria-hidden="true">${esc(p.nombre.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span><span><b><button type="button" class="enlace" data-ac="form" data-v="persona" data-id="${p.id}">${esc(p.nombre)}</button></b><small>${esc(p.rol)}</small></span><span class="gente__debe num">${x ? `<b>${plata(x)}</b>${bt('paga-persona', 'Pagar', { id: p.id })}` : estado('Al día', 'bien')}</span></li>`; }).join('')}</ul>` : '') +
    tabla([['Fecha'], ['Persona'], ['Parcela'], ['Modo'], ['Total', 'der'], ['Pago'], ['', 'ac']], filas.map(j => [fecha(j.fecha), esc(N.busca(db, 'personas', j.persona)?.nombre), esc(cuartel(db, j.cuartel)), j.modo === 'trato' ? `Destajo<small>${dec(j.cant)} por ${plata(j.valor)}</small>` : `Día${j.cant !== 1 ? `<small>${dec(j.cant)} días</small>` : ''}`, plata(j.total), j.pagada ? estado('Pagada') : estado('Por pagar', 'ojo'), quita('jornadas', j.id, 'jornada')]), db.personas.length ? 'Anota la primera jornada. Su costo va a la parcela donde se trabajó.' : 'Primero agrega a las personas que trabajan contigo.', db.personas.length ? nuevo('jornada', 'Anotar jornada') : bt('form', 'Agregar persona', { v: 'persona', c: 'b--negro' })) + mas;
}

const dura = h => `${Math.floor(h + 1e-9)} h ${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')} min`;
const DIAS = ['Hoy', 'Ayer', '7 días', 'Sin salida'];
export function asistencia(db, ui) {
  const f = ui.filtro.asistencia || 'Hoy', hoy = N.hoy(), t = A.ahora();
  const aqui = A.dentro(db, t), sin = A.sinSalida(db, t), deHoy = A.rango(db, hoy);
  const l = f === 'Sin salida' ? [...sin].reverse() : f === 'Ayer' ? A.rango(db, A.ayer(), A.ayer()) : f === '7 días' ? A.rango(db, N.suma(hoy, -6)) : deHoy;
  const { filas, mas } = tope(l, ui, 'marcas');
  const por = db.cuarteles.map(c => ({ nombre: c.nombre, valor: aqui.filter(m => m.cuartel === c.id).length })).filter(x => x.valor).sort((a, b) => b.valor - a.valor);
  const quien = m => N.busca(db, 'personas', m.persona)?.nombre || 'Persona borrada', fechaDia = f === 'Ayer' ? A.ayer() : hoy, previa = A.previaDia(db, fechaDia);
  return cab('Asistencia', 'Quién entró, quién sigue dentro y cuántas horas lleva', bt('csv', 'Exportar', { v: 'asistencia' }) + '<a class="b" href="#/credenciales">Credenciales</a>' + `<a class="b b--negro" href="#/marcar">${ico('qr')}Abrir punto de marcación</a>`) +
    cifras([['Dentro ahora', ent(aqui.length), 'personas en el campo'], ['Entraron hoy', ent(new Set(deHoy.map(m => m.persona)).size), `de ${plural(db.personas.length, 'registrada', 'registradas')}`], ['Horas de hoy', dec(Math.round(deHoy.filter(m => m.sale || !A.olvidada(m, t)).reduce((s, m) => s + A.horas(m, t), 0) * 10) / 10), 'sumando a todos'], ['Sin salida', ent(sin.length), 'de días anteriores']]) +
    (por.length ? `<section class="caja"><h2>Dónde está la gente ahora</h2>${barras(por.map(x => ({ ...x, txt: plural(x.valor, 'persona', 'personas') })))}</section>` : '') +
    `<div class="fila fila--sep">${filtros('asistencia', DIAS, f)}${f === 'Hoy' || f === 'Ayer' ? bt('cierra-dia', `Pasar a jornadas (${previa.listas.length})`, { v: fechaDia }) : ''}</div>` +
    tabla([['Persona'], ['Parcela'], ['Entrada'], ['Salida'], ['Horas', 'der'], ['Marcó con'], ['', 'ac']], filas.map(m => [`<b>${esc(quien(m))}</b>`, esc(cuartel(db, m.cuartel)), `${A.hora(m.entra)}<small>${fecha(A.dia(m))}</small>`, m.sale ? `${A.hora(m.sale)}${m.motivo ? `<small>Corregida: ${esc(m.motivo)}</small>` : ''}` : A.olvidada(m, t) ? estado('Sin salida', 'mal') : estado('Dentro', 'bien'), A.olvidada(m, t) ? '' : dura(A.horas(m, t)), esc(m.medio), (m.sale || m.jornada ? '' : bt('form-salida', 'Anotar salida', { id: m.id })) + (m.jornada ? estado('En jornadas') : quita('marcas', m.id, `marca de ${quien(m)}`))]), f === 'Sin salida' ? 'Todos marcaron su salida.' : 'No hay marcas en estas fechas.', `<a class="b b--negro" href="#/marcar">Abrir punto de marcación</a>`) + mas;
}
export const ENTREGA = { pendiente: ['Por despachar', 'ojo', 'Despachar'], 'en ruta': ['En ruta', 'azul', 'Entregada'], entregado: ['Entregada', 'bien', ''] };
export function ventas(db, ui) {
  const v = ui.filtro.ventas || 'Todas', l = db.ventas.filter(x => v === 'Todas' || (v === 'Por despachar' ? x.entrega !== 'entregado' : N.saldo(x) > 0)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id), { filas, mas } = tope(l, ui, 'ventas');
  return cab('Ventas', 'Se descuentan del lote más antiguo', bt('csv', 'Exportar', { v: 'ventas' }) + nuevo('venta', 'Nueva venta')) + filtros('ventas', ['Todas', 'Por despachar', 'Por cobrar'], v) +
    tabla([['Folio'], ['Fecha'], ['Cliente'], ['Producto'], ['Total', 'der'], ['Pago'], ['Entrega'], ['', 'ac']], filas.map(x => { const e = ENTREGA[x.entrega]; return [`<button type="button" class="enlace num" data-ac="recibo" data-id="${x.id}">${x.folio}</button>`, fecha(x.fecha), esc(N.busca(db, 'clientes', x.cliente)?.nombre), `${esc(x.cultivo)}<small>${kg(x.kg)} a ${plata(x.precio)}</small>`, plata(x.total), N.saldo(x) ? estado(`Debe ${plata(N.saldo(x))}`, 'ojo') : estado('Pagada', 'bien'), estado(e[0], e[1]), (e[2] ? bt('entrega', e[2], { id: x.id, i: 'camion' }) : '') + quita('ventas', x.id, `venta ${x.folio}`)]; }), 'No hay ventas para mostrar.', nuevo('venta', 'Nueva venta')) + mas;
}
export function cobranza(db) {
  const f = N.deudas(db), con = new Set(f.map(x => x.cliente.id));
  return cab('Clientes y cobranza', 'Quién debe, cuánto y desde cuándo', nuevo('cliente', 'Agregar cliente')) + cifras([['Por cobrar', plata(f.reduce((s, x) => s + x.monto, 0)), plural(f.length, 'cliente', 'clientes')], ['Hace más de 15 días', plata(f.filter(x => x.dias > 15).reduce((s, x) => s + x.monto, 0)), 'según la venta más antigua'], ['Clientes', ent(db.clientes.length), `${db.clientes.length - f.length} al día`]]) +
    tabla([['Cliente'], ['Debe', 'der'], ['Ventas', 'der'], ['Desde'], ['', 'ac']], [...f.map(x => [`<b>${esc(x.cliente.nombre)}</b><small>${esc(x.cliente.tipo)}</small>`, plata(x.monto), ent(x.ventas), estado(`Hace ${plural(x.dias, 'día', 'días')}`, x.dias > 15 ? 'mal' : 'ojo'), `<button type="button" class="b b--negro" data-ac="form" data-v="abono" data-pre="${x.cliente.id}">Abonar</button>${bt('cobra', 'Recordar', { id: x.cliente.id })}${bt('form', 'Editar', { v: 'cliente', id: x.cliente.id })}`]), ...db.clientes.filter(c => !con.has(c.id)).map(c => [`<b>${esc(c.nombre)}</b><small>${esc(c.tipo)}</small>`, plata(0), '', estado('Al día', 'bien'), bt('form', 'Editar', { v: 'cliente', id: c.id })])], 'Agrega a quién le vendes.', nuevo('cliente', 'Agregar cliente'));
}
export function gastos(db, ui) {
  const v = ui.filtro.gastos || 'Todos', l = db.gastos.filter(g => v === 'Todos' || g.estado === 'por pagar').sort((a, b) => (b.estado === 'por pagar') - (a.estado === 'por pagar') || (a.estado === 'por pagar' ? a.vence.localeCompare(b.vence) : b.fecha.localeCompare(a.fecha))), { filas, mas } = tope(l, ui, 'gastos');
  return cab('Gastos', 'Lo pagado y lo que está por vencer', nuevo('gasto', 'Anotar gasto')) + filtros('gastos', ['Todos', 'Por pagar'], v) + tabla([['Fecha'], ['Detalle'], ['Categoría'], ['Va a'], ['Monto', 'der'], ['Estado'], ['', 'ac']], filas.map(g => [fecha(g.fecha), `<b>${esc(g.detalle)}</b>`, esc(g.categoria), g.categoria === 'Insumos' ? 'Bodega' : g.cuartel ? esc(cuartel(db, g.cuartel)) : 'Todos, por hectárea', plata(g.monto), g.estado === 'pagado' ? estado('Pagado') : estado(`Vence ${fecha(g.vence)}`, g.vence < N.hoy() ? 'mal' : 'ojo'), (g.estado === 'pagado' ? '' : bt('paga-gasto', 'Pagar', { id: g.id })) + quita('gastos', g.id, g.detalle)]), 'No hay gastos para mostrar.', nuevo('gasto', 'Anotar gasto')) + mas;
}
export function resultados(db) {
  const { filas, total } = N.resultado(db);
  if (!filas.length) return cab('Resultados', 'Margen por parcela') + `<div class="caja vacio"><p>Agrega una parcela para ver su resultado.</p>${nuevo('cuartel', 'Agregar parcela')}</div>`;
  const f = [...filas].sort((a, b) => b.margen - a.margen);
  return cab('Resultados', `Desde que empezó la temporada, el ${fechaLarga(db.ajustes.inicio)}`, bt('csv', 'Exportar', { v: 'resultados' })) + cifras([['Ventas', plataR(total.ingresos), `${kg(total.vendidos)} vendidos`], ['Costo', plataR(total.costo), 'incluye cultivos sin cosechar'], ['Margen', plataR(total.margen), total.ingresos ? `${Math.round((total.margen / total.ingresos) * 100)}% de las ventas` : ''], ['Cosechado', kg(total.kg), '']]) +
    `<div class="caja"><h2>Costo por parcela</h2>${apiladas([...filas].sort((a, b) => b.costo - a.costo), plataR)}</div>` +
    tabla([['Parcela'], ['Ventas', 'der'], ['Insumos', 'der'], ['Cuadrilla', 'der'], ['Maquinaria', 'der'], ['Gastos', 'der'], ['Margen', 'der'], ['Por ha', 'der'], ['Costo por kilo', 'der']], f.map(x => [`<a class="fuerte" href="#/cuartel/${x.cuartel.id}">${esc(x.cuartel.nombre)}</a><small>${esc(x.cuartel.cultivo)}</small>`, plataR(x.ingresos), plataR(x.insumos), plataR(x.gente), plataR(x.maquinaria), plataR(x.gastos), `<b class="${x.margen < 0 ? 'rojo' : 'verde'}">${plataR(x.margen)}</b>`, plataR(x.margenHa), x.kg ? plataR(x.costoKg) : '']), '') +
    '<p class="pie-nota">El insumo cuenta como costo cuando se usa en una labor, no cuando se compra. Los gastos sin parcela se reparten por hectárea.</p>';
}
export function trazabilidad(db, ui, cod) {
  const ult = [...db.cosechas].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id), deEntrada = ult.find(h => h.disp < h.kg && db.labores.some(l => l.cuartel === h.cuartel && l.tipo === 'Aplicación' && l.estado === 'hecha')) || ult[0], t = cod ? N.trazar(db, cod) : deEntrada && N.trazar(db, deEntrada.codigo);
  const busca = `<form class="buscalote" data-lote><label class="oculto" for="lote">Código del lote</label><input id="lote" name="lote" list="lotes" placeholder="Código del lote" value="${esc(cod || t?.lote.codigo || '')}" autocomplete="off" /><datalist id="lotes">${ult.slice(0, 60).map(h => `<option value="${h.codigo}">${esc(h.cultivo)}</option>`).join('')}</datalist><button class="b b--negro">Buscar</button></form>`;
  if (!t) return cab('Trazabilidad', 'De la venta a la parcela', ult.length ? busca : '') + `<div class="caja vacio"><p>${cod ? `No hay un lote con el código ${esc(cod)}.` : 'Cuando registres una cosecha, aquí verás su recorrido completo.'}</p></div>`;
  const { lote: h, cuartel: c } = t;
  return cab('Trazabilidad', 'De la venta a la parcela', busca + bt('imprime', 'Imprimir ficha')) +
    `<div class="ficha caja"><header><div><p class="mono">${h.codigo}</p><h2>${esc(h.cultivo)}, ${kg(h.kg)}</h2></div>${t.cumple ? estado('Cosechado fuera de carencia', 'bien') : estado('Revisar carencia', 'mal')}</header>
    <ol class="cadena"><li><span class="cadena__i">${ico('camion')}</span><div><h3>Entregado a</h3>${t.ventas.length ? `<ul>${t.ventas.map(v => `<li><b>${esc(v.cliente?.nombre)}</b><span class="num">${kg(v.kg)}</span><small>Folio ${v.venta.folio}, ${fechaLarga(v.venta.fecha)}</small></li>`).join('')}</ul>` : '<p>Todavía está en bodega.</p>'}${h.disp ? `<p>Quedan ${kg(h.disp)} disponibles.</p>` : ''}</div></li>
    <li><span class="cadena__i">${ico('cosecha')}</span><div><h3>Cosechado</h3><p>${fechaLarga(h.fecha)}${c?.siembra ? `, a ${plural(N.entre(c.siembra, h.fecha), 'día', 'días')} de la siembra` : ''}</p></div></li>
    <li><span class="cadena__i">${ico('hoja')}</span><div><h3>Aplicaciones antes de cosechar</h3>${t.aplicaciones.length ? `<ul>${t.aplicaciones.map(l => `<li><b>${esc(N.busca(db, 'insumos', l.insumo)?.nombre)}</b><span>${fechaLarga(l.fecha)}</span><small>Carencia de ${plural(l.carencia, 'día', 'días')}, cumplida el ${fecha(N.suma(l.fecha, l.carencia))}</small></li>`).join('')}</ul>` : '<p>Ninguna registrada.</p>'}</div></li>
    <li><span class="cadena__i">${ico('cuartel')}</span><div><h3>Origen</h3><p><a class="fuerte" href="#/cuartel/${c?.id}">${esc(c?.nombre)}</a>, ${esc(db.ajustes.fundo)}. ${esc(c?.variedad || c?.cultivo)}, ${dec(c?.ha || 0)} ha.</p><p>${plural(t.labores.length, 'labor registrada', 'labores registradas')} hasta la cosecha.</p></div></li></ol></div>`;
}
export function ajustes(db, ui, id, rol) {
  const a = db.ajustes;
  if (rol === 'capataz') return cab('Ajustes', 'Los datos de la finca los cambia el dueño o un administrador') + `<div class="caja"><h2>${esc(a.fundo)}</h2><p class="texto">${PAISES[a.pais].nombre}, ${MONEDAS[a.moneda].nombre.toLowerCase()}. Responsable: ${esc(a.responsable) || 'sin indicar'}.</p></div>`;
  return cab('Ajustes', 'Datos del campo y respaldo') + `<form class="caja ajustes" data-ajustes><h2>Datos del campo</h2><label>Nombre<input name="fundo" value="${esc(a.fundo)}" required maxlength="60" /></label><label>País<select name="pais">${Object.entries(PAISES).map(([k, p]) => `<option value="${k}" ${k === a.pais ? 'selected' : ''}>${p.nombre}</option>`).join('')}</select></label><label>Moneda<select name="moneda">${Object.entries(MONEDAS).map(([k, m]) => `<option value="${k}" ${k === a.moneda ? 'selected' : ''}>${m.nombre} (${k})</option>`).join('')}</select></label><label>Responsable<input name="responsable" value="${esc(a.responsable)}" maxlength="60" /></label><label>Inicio de temporada<input name="inicio" type="date" value="${a.inicio}" required /></label><label>Avisar con cuántos días de anticipación<input name="avisoDias" type="number" min="0" max="30" value="${a.avisoDias}" required /></label><button class="b b--negro">Guardar</button></form>
    <div class="caja"><h2>Tus datos</h2><p class="texto">${rol ? 'Se guardan en el servidor y en este equipo. Puedes descargar una copia cuando quieras.' : 'Por ahora todo queda guardado en este navegador. Descarga un respaldo antes de cambiar de equipo o borrar el historial.'}</p><div class="fila">${bt('respaldo', 'Descargar respaldo')}${rol ? '' : '<label class="b">Cargar respaldo<input type="file" accept="application/json,.json" data-carga class="oculto" /></label>'}</div></div>
    ${rol ? '' : `<div class="caja"><h2>Empezar de nuevo</h2><p class="texto">Vacía el sistema para anotar tu propio campo, o vuelve a los datos de ejemplo.</p><div class="fila">${bt('vacia', 'Vaciar y usar mis datos')}${bt('demo', 'Cargar datos de ejemplo')}</div></div>`}`;
}
