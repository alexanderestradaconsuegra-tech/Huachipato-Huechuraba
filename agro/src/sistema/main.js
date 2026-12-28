import '@fontsource-variable/newsreader/standard.css';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/geist-mono/wght.css';
import '../styles/tokens.css';
import './sistema.css';
import { MARCA } from '../../marca.config.js';
import * as N from './nucleo.js';
import { demo } from './demo.js';
import * as V from './vistas.js';
import * as A from './asistencia.js';
import * as P from './punto.js';
import { inicio, orden, ORDEN, TARJETAS } from './panel.js';
import { FORMS, pinta } from './formularios.js';
import { activaGraficos } from './graficos.js';
import { MONEDAS, PAISES } from './pais.js';
import { creaNube, hayNube } from './nube.js';
import { ESTADO, ROL, cuenta } from './cuenta.js';
import { cambios, puedeEscribir, aFilas } from './fusion.js';
import { separador, usaPais, plata, esc, fecha, fechaLarga, ico, kg } from './util.js';

// ---------- datos: este navegador ----------
const CLAVE = 'campo:v1', raiz = document.getElementById('sistema');
const sirve = d => N.alDia(d) && d.v === 1 && Object.entries(N.vacia()).every(([k, v]) => k === 'panel' || (Array.isArray(v) ? Array.isArray(d[k]) : typeof d[k] === typeof v));
function lee() { try { const d = JSON.parse(localStorage.getItem(CLAVE)); return sirve(d) ? d : null; } catch { return null; } }
function guarda() { try { if (nube.activa) nube.guarda(); else localStorage.setItem(CLAVE, JSON.stringify(db)); return true; } catch { tostada('No se pudo guardar: este navegador bloquea el guardado o no tiene espacio.', true); return false; } }
let db = lee(), local = db; // local: lo de este navegador sin cuenta; con cuenta, db es la copia de la finca
const nube = creaNube({
  lee: () => db,
  pon: x => { if (x) db = x; else { local = lee() || ejemplo('XX'); db = local; guarda(); } ui.borrador = null; ui.filtro = {}; },
  dibuja: () => dibujaSiPuede(),
  avisa: (t, mal) => tostada(t, mal),
  local: () => (local && !local.demo ? local : null),
  sueltaLocal: () => { localStorage.removeItem(CLAVE); local = null; },
});
// los datos de ejemplo viven en fechas relativas a hoy: si nadie los tocó, se rehacen cada día
const ejemplo = (pais, moneda) => { const panel = db?.panel || null, n = demo(pais, moneda); n.panel = panel; n.hecha = N.hoy(); n.version = 2; return n; };
// sistema.html?pais=MX abre el ejemplo en la moneda de ese país (para mandar a un contacto); nunca pisa datos propios ni un ejemplo ya tocado
const pedido = new URLSearchParams(location.search).get('pais')?.toUpperCase(), paisUrl = Object.hasOwn(PAISES, pedido || '') ? pedido : null;
const deNube = nube.abreCopia();
if (deNube) db = deNube;
else if (!db || (db.demo && !db.tocada && (db.hecha !== N.hoy() || db.version !== 2 || (paisUrl && paisUrl !== db.ajustes.pais)))) db = ejemplo(paisUrl || (db?.version === 2 ? db.ajustes.pais : 'XX'), !paisUrl && db?.version === 2 ? db.ajustes.moneda : undefined);

if (!deNube) local = db;
const ui = { dias: 30, borrador: null, nueva: '', filtro: {}, ver: {} };
const MENU = [['', [['inicio', 'Inicio', 'inicio']]], ['Campo', [['cuarteles', 'Parcelas', 'cuartel'], ['labores', 'Labores', 'labor'], ['carencias', 'Carencias', 'hoja'], ['cosecha', 'Cosecha', 'cosecha']]], ['Recursos', [['bodega', 'Bodega', 'bodega'], ['cuadrilla', 'Cuadrilla', 'gente'], ['asistencia', 'Asistencia', 'reloj']]], ['Ventas', [['ventas', 'Ventas', 'camion'], ['cobranza', 'Cobranza', 'cartao'], ['trazabilidad', 'Trazabilidad', 'elo']]], ['Cuentas', [['gastos', 'Gastos', 'notas'], ['resultados', 'Resultados', 'relatorios']]]];
const RUTAS = { inicio, cuarteles: V.cuarteles, cuartel: V.cuartelUno, labores: V.labores, carencias: V.carencias, cosecha: V.cosecha, bodega: V.bodega, cuadrilla: V.cuadrilla, asistencia: V.asistencia, marcar: P.marcar, credenciales: P.credenciales, ventas: V.ventas, cobranza: V.cobranza, trazabilidad: V.trazabilidad, gastos: V.gastos, resultados: V.resultados, ajustes: V.ajustes, cuenta: () => cuenta(nube, local && !local.demo ? local : null) };
const NO_CAPATAZ = ['ventas', 'cobranza', 'trazabilidad', 'gastos', 'resultados', 'credenciales'];
const ruta = () => { const [r, p] = location.hash.replace(/^#\/?/, '').split('/'); let id = ''; try { id = decodeURIComponent(p || ''); } catch { /* dirección mal escrita */ } return { r: Object.hasOwn(RUTAS, r) && !(nube.rol === 'capataz' && NO_CAPATAZ.includes(r)) && (r !== 'cuenta' || hayNube()) ? r : 'inicio', id }; };

raiz.innerHTML = `<a class="salta" href="#contenido">Ir al contenido</a>
<header class="barra-s"><button type="button" class="barra-s__menu" data-ac="menu" aria-label="Abrir menú" aria-expanded="false">${ico('menu')}</button><a class="barra-s__marca" href="#/inicio"><svg class="marca" aria-hidden="true"><use href="#marca" /></svg><span>${esc(MARCA.nombre)}</span></a>
  <div class="barra-s__medio" data-medio></div>
  ${hayNube() ? '<a class="barra-s__cuenta" href="#/cuenta" data-cuenta-estado></a>' : ''}<button type="button" class="barra-s__av" data-ac="avisos" aria-label="Avisos" aria-expanded="false">${ico('sino')}<i data-cuenta></i></button><a class="barra-s__campo" href="#/ajustes" data-campo></a></header>
<div class="cuerpo"><nav class="lado" data-lado aria-label="Módulos">${MENU.map(([g, l]) => `${g ? `<h2>${g}</h2>` : ''}${l.map(([r, t, i]) => `<a href="#/${r}" data-r="${r}">${ico(i)}${t}</a>`).join('')}`).join('')}<div class="lado__pie">${hayNube() ? `<a href="#/cuenta" data-r="cuenta">${ico('gente')}Cuenta</a>` : ''}<a href="#/ajustes" data-r="ajustes">${ico('ajustes')}Ajustes</a></div></nav><div class="velo" data-ac="menu"></div>
  <main id="contenido" tabindex="-1"></main></div>
<nav class="abajo" aria-label="Accesos rápidos"><a href="#/inicio" data-r="inicio">${ico('inicio')}Inicio</a><a href="#/cuarteles" data-r="cuarteles">${ico('cuartel')}Parcelas</a><button type="button" data-ac="anota">${ico('mas')}<span>Anotar</span></button><a href="#/cosecha" data-r="cosecha">${ico('cosecha')}Cosecha</a><a href="#/ventas" data-r="ventas">${ico('camion')}Ventas</a></nav>
<dialog class="dlg" aria-labelledby="dlg-t"></dialog><div class="avisos" data-avisos hidden></div><div class="tostadas" role="status" aria-live="polite"></div>`;
const $ = s => document.querySelector(s), main = $('#contenido'), dlg = $('.dlg'), limpia = activaGraficos();

function tostada(txt, mal) {
  const t = document.createElement('div');
  t.className = `tostada ${mal ? 'tostada--mal' : ''}`;
  t.innerHTML = `${ico(mal ? 'x' : 'check')}<span>${esc(txt)}</span>`;
  const caja = $('.tostadas'); caja.replaceChildren(t);
  setTimeout(() => { t.classList.add('is-sale'); setTimeout(() => t.remove(), 400); }, mal ? 5200 : 2800);
}

const sucio = () => ui.borrador && JSON.stringify(ui.borrador) !== JSON.stringify(orden(db));
function pintaBarra() {
  const m = $('[data-medio]'), modo = ui.borrador ? 'edita' : 'busca';
  if (m.dataset.modo !== modo) {
    m.dataset.modo = modo;
    m.innerHTML = modo === 'edita' ? `<div class="guardar"><span data-sucio></span><button type="button" class="b b--osc" data-ac="tj-descarta">Descartar</button><button type="button" class="b b--claro" data-ac="tj-guarda">Guardar</button></div>`
      : `<div class="busca" role="search">${ico('busca')}<input type="search" placeholder="Buscar parcelas, lotes y clientes" aria-label="Buscar" autocomplete="off" data-busca /><kbd>Ctrl K</kbd><div class="busca__res" data-res hidden></div></div>`;
  }
  const s = m.querySelector('[data-sucio]'); if (s) s.textContent = sucio() ? 'Cambios sin guardar' : 'Editando el panel';
  const a = N.avisos(db); const c = $('[data-cuenta]'); c.textContent = a.length || ''; c.hidden = !a.length;
  $('.barra-s__av').setAttribute('aria-label', `Avisos: ${a.length}`);
  $('[data-campo]').innerHTML = `<span>${esc(db.ajustes.fundo)}</span><b aria-hidden="true">${esc(db.ajustes.fundo.split(/\s+/).map(w => w[0]).slice(-2).join('').toUpperCase())}</b>`;
}
/** Llegó algo del servidor: se redibuja sin cortarle la escritura a nadie */
let espera = 0;
function dibujaSiPuede() {
  clearTimeout(espera);
  const a = document.activeElement, escribe = main.contains(a) && a.matches('input, select, textarea') && (a.closest('[data-lector]') ? a.value : true);
  if (escribe || ui.borrador || arrastra) { pintaCuenta(); espera = setTimeout(dibujaSiPuede, 1500); return; }
  const y = scrollY, foco = main.contains(a) && a.dataset.ac ? `[data-ac="${a.dataset.ac}"]${a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}` : '';
  dibuja(); scrollTo(0, y); if (foco) main.querySelector(foco)?.focus({ preventScroll: true });
}
function pintaCuenta() {
  document.body.classList.toggle('es-capataz', nube.rol === 'capataz');
  const e = $('[data-cuenta-estado]'); if (!e) return;
  const [t, tono] = ESTADO[nube.estado] || (nube.activa ? ESTADO.guardando : nube.usuario ? ['Cuenta', ''] : ['Entrar', '']);
  e.className = `barra-s__cuenta ${tono ? `c-${tono}` : ''}`; e.innerHTML = `${tono ? '<i></i>' : ico('gente')}<span>${t}</span>`; e.setAttribute('aria-label', `Cuenta: ${t}`);
}
function dibuja() {
  usaPais(db.ajustes);
  const { r, id } = ruta();
  limpia();
  main.innerHTML = `${db.demo && r === 'inicio' && !ui.borrador ? `<p class="demo-nota">Estás viendo un campo de ejemplo en ${MONEDAS[db.ajustes.moneda].nombre.toLowerCase()} (${db.ajustes.moneda}). <a href="#/ajustes">Cambiar país o usar mis datos</a></p>` : ''}${RUTAS[r](db, ui, id, nube.rol)}`;
  main.dataset.ruta = r;
  document.querySelectorAll('[data-r]').forEach(a => { const si = a.dataset.r === r || (r === 'cuartel' && a.dataset.r === 'cuarteles') || ((r === 'marcar' || r === 'credenciales') && a.dataset.r === 'asistencia'); if (si) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${main.querySelector('h1')?.textContent || 'Sistema'} · ${MARCA.nombre}`;
  pintaBarra(); pintaCuenta();
  if (r === 'cuenta' && nube.rol === 'dueno' && !nube.equipo && !pidioEquipo) { pidioEquipo = true; nube.traeEquipo().catch(() => {}); } else if (r !== 'cuenta') { pidioEquipo = false; nube.equipo = null; }
  if (r === 'marcar') { P.muestraCamara(); if (matchMedia('(pointer: fine)').matches && !dlg.open) $('#p-codigo')?.focus({ preventScroll: true }); } else if (P.camaraLista()) P.apagaCamara();
}
let pidioEquipo = false;
const cambia = (txt) => { db.tocada = true; const ok = guarda(); dibuja(); if (ok && txt) tostada(txt); };
/** ejecuta una regla del núcleo; si falla, la base queda como estaba */
function intenta(fn, alFallar) {
  const copia = structuredClone(db);
  try {
    const r = fn();
    if (nube.rol === 'capataz' && cambios(aFilas(copia), db).some(f => !puedeEscribir('capataz', f.c))) throw new N.ErrorCampo('Eso lo hace el dueño o un administrador.');
    return { r };
  } catch (e) { db = copia; if (!(e instanceof N.ErrorCampo)) { console.error(e); alFallar('Algo no salió bien. No se guardó nada.'); } else alFallar(e.message); return null; }
}

let anterior = location.hash;
addEventListener('hashchange', () => {
  if (location.hash === '#contenido') { history.replaceState(null, '', anterior || '#/inicio'); main.focus(); return; }
  if (ui.borrador && ruta().r !== 'inicio') {
    if (sucio()) { history.replaceState(null, '', '#/inicio'); const g = $('.guardar'); g.classList.remove('is-ojo'); void g.offsetWidth; g.classList.add('is-ojo'); tostada('Guarda o descarta los cambios del panel antes de salir.', true); return; }
    ui.borrador = null;
  }
  const misma = anterior.split('/')[1] === location.hash.split('/')[1];
  anterior = location.hash;
  cierraMenu(); cierraAvisos(); ui.ver = {};
  dibuja();
  if (!misma || ruta().id) scrollTo(0, 0);
  if (ruta().r !== 'marcar') main.focus({ preventScroll: true });
});
addEventListener('beforeunload', e => { if (sucio()) e.preventDefault(); });
addEventListener('storage', e => { if (e.key === CLAVE && !nube.activa && !ui.borrador && !dlg.open) { db = lee() || db; dibuja(); } });

const cierraMenu = () => { document.body.classList.remove('con-menu'); $('.barra-s__menu').setAttribute('aria-expanded', 'false'); };
const cierraAvisos = () => { $('[data-avisos]').hidden = true; $('.barra-s__av').setAttribute('aria-expanded', 'false'); };
const abre = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
const datos = f => Object.fromEntries(new FormData(f));
function vivo() {
  const f = dlg.querySelector('[data-form]'), p = f && dlg.querySelector('[data-vivo]'), r = f && FORMS[f.dataset.form].vivo?.(db, datos(f));
  if (p) { p.className = `vivo ${r?.[0] ? `vivo--${r[0]}` : ''}`; p.innerHTML = r?.[1] || ''; }
}
function form(nombre, p = {}) {
  const x = FORMS[nombre].antes?.(db);
  if (x) { tostada(x.falta, true); nombre = x.form; p = {}; }
  if (FORMS[nombre].antes?.(db)) return form(nombre);
  abre(pinta(db, nombre, p)); vivo();
}
function confirma(txt, boton, fn) {
  abre(`<form method="dialog"><header><h2 id="dlg-t">${esc(txt)}</h2></header><footer><button type="button" class="b" data-ac="cierra">Cancelar</button><button type="button" class="b b--rojo" data-confirma>${esc(boton)}</button></footer></form>`);
  dlg.querySelector('[data-confirma]').addEventListener('click', () => { dlg.close(); fn(); });
}
function baja(nombre, contenido, tipo) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([contenido], { type: tipo })), download: nombre });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// BOM, y el separador que Excel espera en cada país: punto y coma donde el decimal es coma (Colombia, Chile), coma donde es punto (México, Perú). Un texto que parte con = + - @ se antepone con ' para que no se ejecute como fórmula.
const csv = filas => '\ufeff' + filas.map(f => f.map(v => (typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', separador()) : `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`)).join(separador() === ',' ? ';' : ',')).join('\r\n');
const EXPORTA = {
  labores: () => [['Fecha', 'Estado', 'Labor', 'Parcela', 'Cultivo', 'Insumo', 'Cantidad', 'Unidad', 'Carencia (días)', 'Reingreso (horas)', 'Responsable', 'Costo', 'Nota'], ...[...db.labores].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(l => { const i = N.busca(db, 'insumos', l.insumo), c = N.busca(db, 'cuarteles', l.cuartel); return [l.fecha, l.estado, l.tipo, c?.nombre, c?.cultivo, i?.nombre, l.cantidad, i?.unidad, l.carencia, l.reingreso, l.resp, l.costoInsumo + l.costoMaq, l.nota]; })],
  ventas: () => [['Folio', 'Fecha', 'Cliente', 'Producto', 'Kilos', 'Precio', 'Total', 'Pagado', 'Saldo', 'Entrega', 'Lotes'], ...db.ventas.map(v => [v.folio, v.fecha, N.busca(db, 'clientes', v.cliente)?.nombre, v.cultivo, v.kg, v.precio, v.total, N.pagado(v), N.saldo(v), v.entrega, v.items.map(t => N.busca(db, 'cosechas', t.lote)?.codigo).join(', ')])],
  resultados: () => [['Parcela', 'Cultivo', 'Hectáreas', 'Kilos', 'Ventas', 'Insumos', 'Cuadrilla', 'Maquinaria', 'Gastos', 'Costo', 'Margen', 'Margen por ha', 'Costo por kilo'], ...N.resultado(db).filas.map(f => [f.cuartel.nombre, f.cuartel.cultivo, f.cuartel.ha, f.kg, f.ingresos, f.insumos, f.gente, f.maquinaria, f.gastos, f.costo, f.margen, f.margenHa, f.costoKg ?? ''])],
};
EXPORTA.asistencia = () => [['Fecha', 'Persona', 'Función', 'Parcela', 'Entrada', 'Salida', 'Horas', 'Entró con', 'Salió con', 'Motivo de corrección', 'En jornadas'], ...[...db.marcas].sort((a, b) => a.entra.localeCompare(b.entra)).map(m => { const p = N.busca(db, 'personas', m.persona); return [A.dia(m), p?.nombre, p?.rol, N.busca(db, 'cuarteles', m.cuartel)?.nombre, A.hora(m.entra), m.sale ? (A.dia(m) === m.sale.slice(0, 10) ? '' : `${m.sale.slice(0, 10)} `) + A.hora(m.sale) : '', m.sale ? A.horas(m) : '', m.medio, m.medioSale, m.motivo, m.jornada ? 'Sí' : 'No']; })];
/** Una lectura del punto de marcación, venga del lector, del teclado o de la cámara */
function lectura(codigo) {
  if (!codigo.trim() || dlg.open) return;
  const cu = Number($('[data-destino]').value), x = intenta(() => A.marcar(db, { codigo, cuartel: cu }), m => { ui.ultima = { tono: 'mal', que: 'No se marcó', quien: A.porCodigo(db, codigo)?.nombre || 'Revisar', detalle: m }; });
  ui.cuartel = cu;
  if (!x) { P.suena(false); dibuja(); return; }
  const { tipo, persona, marca, pendiente } = x.r, donde = N.busca(db, 'cuarteles', marca.cuartel)?.nombre;
  db.tocada = true;
  const ok = guarda();
  ui.ultima = !ok ? { tono: 'mal', que: 'No quedó guardada', quien: persona.nombre, detalle: 'Este navegador no deja guardar datos.' } : tipo === 'entrada'
    ? { tono: pendiente ? 'ojo' : 'bien', que: `Entrada ${A.hora(marca.entra)}`, quien: persona.nombre, detalle: pendiente ? 'Quedó una salida anterior sin marcar. Avísale al capataz.' : `Va a ${donde}` }
    : { tono: 'sale', que: `Salida ${A.hora(marca.sale)}`, quien: persona.nombre, detalle: `Estuvo ${Math.floor(A.horas(marca))} h ${String(Math.floor((A.horas(marca) % 1) * 60)).padStart(2, '0')} min` };
  P.suena(ok); dibuja();
}
const whatsapp = (tel, txt) => open(`https://wa.me/${tel}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
const textoVenta = v => `*${db.ajustes.fundo}*\nVenta ${v.folio}, ${fechaLarga(v.fecha)}\n${v.cultivo}: ${kg(v.kg)} a ${plata(v.precio)}\nTotal: ${plata(v.total)}${N.saldo(v) ? `\nSaldo: ${plata(N.saldo(v))}` : '\nPagada'}\nLotes: ${v.items.map(t => N.busca(db, 'cosechas', t.lote)?.codigo).join(', ')}`;
function recibo(id) {
  const v = N.busca(db, 'ventas', id), c = N.busca(db, 'clientes', v.cliente);
  abre(`<div class="recibo"><header><h2 id="dlg-t">Venta ${v.folio}</h2><button type="button" class="b b--ico" data-ac="cierra" aria-label="Cerrar">✕</button></header><p>${esc(c?.nombre)}, ${fechaLarga(v.fecha)}</p><dl class="num"><div><dt>${esc(v.cultivo)}<small>${kg(v.kg)} a ${plata(v.precio)}</small></dt><dd>${plata(v.total)}</dd></div>${v.pagos.map(p => `<div><dt>${esc(p.metodo)}<small>${fecha(p.fecha)}</small></dt><dd>-${plata(p.monto)}</dd></div>`).join('')}<div class="recibo__t"><dt>Saldo</dt><dd>${plata(N.saldo(v))}</dd></div></dl><h3>Salió de</h3><ul>${v.items.map(t => { const h = N.busca(db, 'cosechas', t.lote); return `<li><a class="mono fuerte" href="#/trazabilidad/${h?.codigo}" data-ac="cierra">${h?.codigo}</a><span class="num">${kg(t.kg)}</span></li>`; }).join('')}</ul><footer><button type="button" class="b b--negro" data-ac="envia" data-id="${v.id}">Enviar por WhatsApp</button></footer></div>`);
}

// ---------- panel: mover con animación ----------
function mueveCon(fn) {
  const g = $('[data-grilla]'), antes = new Map([...g.children].map(e => [e.dataset.tj, e.getBoundingClientRect()]));
  fn(g);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const e of $('[data-grilla]').children) {
    const a = antes.get(e.dataset.tj), b = e.getBoundingClientRect();
    if (a && (a.left !== b.left || a.top !== b.top)) e.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
}
const redibujaPanel = foco => { mueveCon(dibuja); if (foco) document.querySelector(foco)?.focus({ preventScroll: true }); };

const AC = {
  menu: () => { const si = document.body.classList.toggle('con-menu'); $('.barra-s__menu').setAttribute('aria-expanded', String(si)); },
  avisos: () => {
    const p = $('[data-avisos]'), a = N.avisos(db);
    p.innerHTML = `<h2>Avisos</h2>${a.length ? `<ul>${a.map(x => `<li><a href="#/${x.ruta}"><i class="a-${x.nivel}"></i><span>${esc(x.txt)}</span><small>${x.cuando ? (x.cuando === N.hoy() ? 'Hoy' : fecha(x.cuando)) : ''}</small></a></li>`).join('')}</ul>` : '<p class="nada">Todo al día.</p>'}`;
    p.hidden = !p.hidden; $('.barra-s__av').setAttribute('aria-expanded', String(!p.hidden));
  },
  form: b => form(b.dataset.v, { id: b.dataset.id, pre: b.dataset.pre, tipo: b.dataset.tipo }),
  anota: () => abre(`<div class="anota"><header><h2 id="dlg-t">¿Qué quieres anotar?</h2><button type="button" class="b b--ico" data-ac="cierra" aria-label="Cerrar">✕</button></header>${[['labor', 'Labor', 'labor'], ['cosecha', 'Cosecha', 'cosecha'], ['venta', 'Venta', 'camion'], ['jornada', 'Jornada', 'gente'], ['marca', 'Entrada o salida', 'reloj'], ['gasto', 'Gasto', 'notas']].map(([f, t, i]) => `<button type="button" data-ac="form" data-v="${f}">${ico(i)}${t}</button>`).join('')}</div>`),
  cierra: () => dlg.close(),
  'form-salida': b => form('salida', { pre: b.dataset.id }),
  'cierra-dia': b => {
    const f = b.dataset.v, p = A.previaDia(db, f), l = (t, g) => (g.length ? `<li><b>${g.length}</b> ${t}: ${esc(g.slice(0, 4).map(x => x.nombre).join(', '))}${g.length > 4 ? ` y ${g.length - 4} más` : ''}</li>` : '');
    if (!p.listas.length) return tostada(p.abiertas.length ? 'Todavía falta la salida de quienes entraron.' : 'No hay marcas nuevas para pasar a jornadas.', true);
    abre(`<form method="dialog"><header><h2 id="dlg-t">Pasar el ${fecha(f)} a jornadas</h2></header><p>${p.listas.length === 1 ? 'Se anota un día a una persona' : `Se anota un día a ${p.listas.length} personas`}, por ${plata(p.total)} en total. El costo se reparte entre las parcelas según las horas de cada uno.</p><ul class="previa">${l('siguen sin salida y no pasan', p.abiertas)}${l('ya tienen una jornada ese día y no pasan', p.yaAnotadas)}${l('no tienen valor del día y no pasan', p.sinValor)}</ul><footer><button type="button" class="b" data-ac="cierra">Cancelar</button><button type="button" class="b b--negro" data-confirma>Pasar a jornadas</button></footer></form>`);
    dlg.querySelector('[data-confirma]').addEventListener('click', () => { dlg.close(); const x = intenta(() => A.pasarAJornadas(db, f), m => tostada(m, true)); if (x) cambia(x.r === 1 ? 'Una jornada anotada' : `Jornadas de ${x.r} personas anotadas`); });
  },
  camara: async () => {
    if (P.camaraLista()) { P.apagaCamara(); P.muestraCamara(); return; }
    const n = $('[data-cam-nota]'); n.textContent = 'Encendiendo la cámara';
    try { await P.prendeCamara(lectura); if (ruta().r !== 'marcar') P.apagaCamara(); else { P.muestraCamara(); $('[data-cam-nota]').textContent = ''; } }
    catch { P.apagaCamara(); const x = $('[data-cam-nota]'); if (x) x.textContent = 'No se pudo usar la cámara. Revisa el permiso del navegador o escribe el código.'; }
  },
  filtro: b => { ui.filtro[b.dataset.id] = b.dataset.v; ui.ver = {}; dibuja(); [...document.querySelectorAll('[data-ac="filtro"]')].find(x => x.dataset.v === b.dataset.v)?.focus(); },
  mas: b => { ui.ver[b.dataset.v] = (ui.ver[b.dataset.v] || 25) + 50; const y = scrollY; dibuja(); scrollTo(0, y); },
  periodo: b => { ui.dias = Number(b.dataset.v); dibuja(); document.querySelector(`[data-ac="periodo"][data-v="${ui.dias}"]`)?.focus(); },
  completa: b => { const x = intenta(() => N.completarLabor(db, b.dataset.id), m => tostada(m, true)); if (x) cambia('Labor hecha'); },
  anula: b => confirma('¿Anular este registro? Se devuelve lo que movió de bodega.', 'Anular', () => { const x = intenta(() => { N.anular(db, b.dataset.v, b.dataset.id); return true; }, m => tostada(m, true)); if (x) cambia('Registro anulado'); }),
  'paga-gasto': b => { N.pagarGasto(db, b.dataset.id); cambia('Gasto pagado'); },
  'paga-persona': b => { const p = N.busca(db, 'personas', b.dataset.id); confirma(`¿Marcar como pagado ${plata(N.debeA(db, p.id))} a ${p.nombre}?`, 'Marcar pagado', () => { const x = intenta(() => N.pagarPersona(db, p.id), m => tostada(m, true)); if (x) cambia('Jornadas pagadas'); }); },
  entrega: b => { const v = N.busca(db, 'ventas', b.dataset.id); v.entrega = v.entrega === 'pendiente' ? 'en ruta' : 'entregado'; cambia(v.entrega === 'en ruta' ? 'Venta en ruta' : 'Venta entregada'); },
  recibo: b => recibo(b.dataset.id),
  envia: b => { const v = N.busca(db, 'ventas', b.dataset.id); whatsapp(N.busca(db, 'clientes', v.cliente)?.tel || '', textoVenta(v)); },
  cobra: b => { const x = N.deudas(db).find(e => e.cliente.id === Number(b.dataset.id)); whatsapp(x.cliente.tel || '', `Hola ${x.cliente.nombre}, te escribimos de ${db.ajustes.fundo}. Tienes un saldo pendiente de ${plata(x.monto)} desde el ${fecha(x.desde)}. ¿Cuándo podemos coordinar el pago?`); },
  csv: b => baja(`${b.dataset.v}-${N.hoy()}.csv`, csv(EXPORTA[b.dataset.v]()), 'text/csv;charset=utf-8'),
  imprime: () => print(),
  entra: b => pideNube(b, () => nube.entra(), 'Abriendo Google'),
  sincroniza: b => pideNube(b, async () => { await nube.sincroniza(); if (nube.estado === 'aldia') tostada('Todo guardado'); }),
  acepta: b => pideNube(b, async () => { await nube.responde(b.dataset.id, true); tostada('Ya estás en el equipo'); }),
  rechaza: b => pideNube(b, () => nube.responde(b.dataset.id, false)),
  'abre-finca': b => pideNube(b, () => (nube.activa ? nube.cambiaFinca(b.dataset.id) : nube.abre(b.dataset.id))),
  'quita-equipo': b => confirma(b.dataset.v === 'invitado' ? `¿Retirar la invitación a ${b.dataset.id}?` : `¿Quitarle el acceso a ${b.dataset.id}?`, 'Quitar', () => pideNube(b, () => nube.quita(b.dataset.id))),
  sale: () => { const p = nube.pendientes, fn = async () => { await nube.sale(); location.hash = '#/cuenta'; dibuja(); }; if (p) confirma(`Hay ${p === 1 ? 'un cambio' : `${p} cambios`} sin subir. Si cierras la sesión se pierden.`, 'Cerrar y perderlos', fn); else fn(); },
  respaldo: () => baja(`respaldo-${N.hoy()}.json`, JSON.stringify(db), 'application/json'),
  vacia: () => confirma('¿Borrar todo y empezar con tu campo?', 'Vaciar', () => { { const { pais, moneda } = db.ajustes; db = N.vacia(); Object.assign(db.ajustes, { pais, moneda }); } cambia('Listo, empieza por una parcela'); location.hash = '#/cuarteles'; }),
  demo: () => confirma('¿Reemplazar todo por los datos de ejemplo?', 'Reemplazar', () => { db = ejemplo(db.ajustes.pais, db.ajustes.moneda); guarda(); dibuja(); tostada('Datos de ejemplo cargados'); }),
  'tj-edita': () => { ui.borrador = structuredClone(orden(db)); redibujaPanel(); },
  'tj-descarta': () => { ui.borrador = null; ui.nueva = ''; redibujaPanel('[data-ac="tj-edita"]'); },
  'tj-guarda': () => { db.panel = ui.borrador; ui.borrador = null; const ok = guarda(); redibujaPanel('[data-ac="tj-edita"]'); ui.nueva = ''; if (ok) tostada('Panel guardado'); },
  'tj-original': () => { ui.borrador = structuredClone(ORDEN); redibujaPanel(); },
  'tj-agrega': b => { ui.borrador.unshift([b.dataset.k, TARJETAS[b.dataset.k].ancho]); ui.nueva = b.dataset.k; redibujaPanel(`[data-tj="${b.dataset.k}"] [data-ac="tj-ancho"]`); scrollTo({ top: 0, behavior: 'smooth' }); },
  'tj-quita': b => { ui.borrador = ui.borrador.filter(([k]) => k !== b.dataset.k); redibujaPanel('[data-ac="tj-quita"]'); },
  'tj-ancho': b => { const x = ui.borrador.find(([k]) => k === b.dataset.k); x[1] = (x[1] % 3) + 1; redibujaPanel(`[data-ac="tj-ancho"][data-k="${b.dataset.k}"]`); },
  'tj-mueve': b => { const l = ui.borrador, i = l.findIndex(([k]) => k === b.dataset.k), j = i + Number(b.dataset.v); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; redibujaPanel(`[data-ac="tj-mueve"][data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`); },
};
/** pedido al servidor desde un botón: lo bloquea mientras tanto y muestra el error */
async function pideNube(b, fn, txt) {
  const antes = b.innerHTML; b.disabled = true; if (txt) b.textContent = txt;
  try { await fn(); } catch (e) { if (!e.tipo) console.error(e); tostada(e.tipo ? e.message : 'Algo no salió bien. Inténtalo de nuevo.', true); }
  if (b.isConnected) { b.disabled = false; b.innerHTML = antes; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ac]');
  if (b) { if (b.dataset.ac !== 'avisos') cierraAvisos(); AC[b.dataset.ac](b); return; }
  if (e.target === dlg) dlg.close();
  if (!e.target.closest('[data-avisos]')) cierraAvisos();
  if (!e.target.closest('.busca')) { const r = $('[data-res]'); if (r) r.hidden = true; }
});

// arrastrar tarjetas: el orden cambia mientras se pasa por encima de otra
let arrastra = null;
main.addEventListener('dragstart', e => { const t = e.target.closest?.('[data-tj]'); if (!t || !ui.borrador) return; arrastra = t.dataset.tj; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arrastra); requestAnimationFrame(() => t.classList.add('is-arrastrada')); });
main.addEventListener('dragover', e => {
  if (!arrastra) return;
  e.preventDefault();
  const s = e.target.closest('[data-tj]');
  if (!s || s.dataset.tj === arrastra || s.getAnimations().some(a => !a.animationName && !a.transitionProperty)) return; // solo espera al reacomodo, no al destello de "recién agregada"
  const l = ui.borrador, i = l.findIndex(([k]) => k === arrastra), j = l.findIndex(([k]) => k === s.dataset.tj);
  l.splice(j, 0, ...l.splice(i, 1));
  mueveCon(g => { const yo = g.querySelector(`[data-tj="${arrastra}"]`); if (i < j) s.after(yo); else s.before(yo); });
  pintaBarra();
});
main.addEventListener('drop', e => arrastra && e.preventDefault());
main.addEventListener('dragend', () => { arrastra = null; main.querySelector('.is-arrastrada')?.classList.remove('is-arrastrada'); });

// ---------- formularios ----------
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.dataset.form) {
    e.preventDefault();
    const def = FORMS[f.dataset.form], err = f.querySelector('[data-error]');
    f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    const malo = [...f.elements].find(x => x.willValidate && !x.checkValidity());
    if (malo) { malo.setAttribute('aria-invalid', 'true'); err.textContent = `Revisa "${f.querySelector(`label[for="${malo.id}"]`).firstChild.textContent.trim()}".`; malo.focus(); return; }
    const x = intenta(() => def.hace(db, datos(f)), m => { err.textContent = m; const v = f.querySelector('[data-vivo]'); if (v) v.hidden = true; });
    if (x) { dlg.close(); cambia(typeof def.ok === 'function' ? def.ok(x.r) : def.ok); }
  } else if (f.matches('[data-lote]')) { e.preventDefault(); const c = f.elements.lote.value.trim(); if (c) location.hash = `#/trazabilidad/${encodeURIComponent(c)}`; }
  else if (f.matches('[data-ajustes]')) {
    e.preventDefault(); const d = datos(f); if (!d.fundo.trim() || !N.fechaValida(d.inicio)) return tostada('Revisa el nombre y la fecha.', true);
    const antes = db.ajustes, pais = PAISES[d.pais] ? d.pais : antes.pais, moneda = MONEDAS[d.moneda] ? d.moneda : antes.moneda;
    const nuevos = { pais, moneda, fundo: d.fundo.trim(), responsable: d.responsable.trim(), inicio: d.inicio, avisoDias: Math.min(30, Math.max(0, Math.round(Number(d.avisoDias)) || 0)) };
    const aplica = () => { db.ajustes = nuevos; cambia('Ajustes guardados'); };
    if (moneda === antes.moneda) return aplica();
    if (db.demo && !db.tocada) { db = ejemplo(pais, moneda); Object.assign(db.ajustes, nuevos); guarda(); dibuja(); tostada(`Ejemplo en ${MONEDAS[moneda].nombre.toLowerCase()}`); return; }
    if (!['ventas', 'gastos', 'jornadas', 'labores', 'insumos', 'personas'].some(k => db[k].length)) return aplica();
    confirma('¿Cambiar la moneda? Los montos ya anotados no se convierten: quedan con el mismo número.', 'Cambiar moneda', aplica);
  }
  else if (f.matches('[data-finca]')) { e.preventDefault(); const d = datos(f); pideNube(f.querySelector('.b--negro'), async () => { await nube.creaFinca({ ...d, sube: !!d.sube }); location.hash = '#/inicio'; tostada('Finca creada'); }, 'Creando'); }
  else if (f.matches('[data-invita]')) { e.preventDefault(); const d = datos(f); pideNube(f.querySelector('.b'), async () => { document.activeElement?.blur(); await nube.invita(d.correo, d.rol); tostada(`${ROL[d.rol]} invitado. Avísale que entre con ese correo.`); }); }
  else if (f.matches('[data-lector]')) { e.preventDefault(); lectura(f.elements.codigo.value); }
  else if (f.matches('[data-dosis]')) e.preventDefault();
});
document.addEventListener('input', e => {
  const f = e.target.form;
  if (f?.dataset.form) { const x = FORMS[f.dataset.form].cambia?.(db, datos(f), e.target.name); if (x) for (const [k, v] of Object.entries(x)) f.elements[k].value = v; f.querySelector('[data-error]').textContent = ''; const v = f.querySelector('[data-vivo]'); if (v) v.hidden = false; vivo(); }
  if (f?.matches('[data-dosis]')) f.querySelector('output').innerHTML = V.resDosis(datos(f));
  if (e.target.matches('[data-busca]')) buscar(e.target.value);
});
document.addEventListener('change', async e => {
  if (e.target.matches('[data-ajustes] [name=pais], [data-finca] [name=pais]')) { e.target.form.elements.moneda.value = PAISES[e.target.value].moneda; return; }
  if (e.target.matches('[data-destino]')) { ui.cuartel = Number(e.target.value); return; }
  if (!e.target.matches('[data-carga]') || !e.target.files[0]) return;
  try { const d = JSON.parse(await e.target.files[0].text()); if (!sirve(d)) throw 0; confirma('¿Reemplazar los datos actuales por este respaldo?', 'Reemplazar', () => { db = d; cambia('Respaldo cargado'); }); } catch { tostada('Ese archivo no es un respaldo válido.', true); }
  e.target.value = '';
});

// ---------- búsqueda ----------
const plano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function buscar(q) {
  const r = $('[data-res]'), t = plano(q.trim());
  if (!t) { r.hidden = true; return; }
  const si = (...x) => x.some(v => plano(v).includes(t));
  const l = [...MENU.flatMap(([, m]) => m).filter(([h, n]) => si(n) && !(nube.rol === 'capataz' && NO_CAPATAZ.includes(h))).map(([h, n, i]) => [h, n, 'Módulo', i]), ...db.cuarteles.filter(c => si(c.nombre, c.cultivo, c.cod)).map(c => [`cuartel/${c.id}`, c.nombre, `${c.cultivo || 'Sin cultivo'}, parcela`, 'cuartel']), ...db.clientes.filter(c => si(c.nombre)).map(c => ['cobranza', c.nombre, 'Cliente', 'cartao']), ...db.personas.filter(p => si(p.nombre)).map(p => ['cuadrilla', p.nombre, p.rol || 'Persona', 'gente']), ...db.insumos.filter(i => si(i.nombre)).map(i => ['bodega', i.nombre, 'Insumo', 'bodega']), ...(nube.rol === 'capataz' ? [] : [...db.cosechas]).reverse().filter(h => si(h.codigo)).map(h => [`trazabilidad/${h.codigo}`, h.codigo, `${h.cultivo}, lote`, 'cosecha'])].slice(0, 8);
  r.innerHTML = l.length ? l.map(([h, n, s, i]) => `<a href="#/${h}">${ico(i)}<span>${esc(n)}</span><small>${esc(s)}</small></a>`).join('') : '<p>Sin resultados.</p>';
  r.hidden = false;
}
document.addEventListener('keydown', e => {
  const b = $('[data-busca]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && b) { e.preventDefault(); b.focus(); b.select(); }
  if (e.key === 'Escape') { cierraMenu(); cierraAvisos(); if ($('[data-res]')) $('[data-res]').hidden = true; }
  const enBusca = document.activeElement?.closest('.busca'); if (!enBusca) return;
  const a = [b, ...enBusca.querySelectorAll('.busca__res a')], i = a.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); a[(i + (e.key === 'ArrowDown' ? 1 : a.length - 1)) % a.length].focus(); }
  if (e.key === 'Enter' && i === 0 && a[1]) { a[1].click(); }
});
main.addEventListener('click', () => { const r = $('[data-res]'); if (r) r.hidden = true; });

if (!nube.activa) guarda();
dibuja();
nube.arranca();
