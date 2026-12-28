// Reglas del campo, sin interfaz: todo recibe `db` (un objeto plano) y lo modifica o lo lee. Se prueba en pruebas/nucleo.test.js.
// Cuando algo no se puede hacer lanza ErrorCampo con un mensaje listo para mostrar.
import { MONEDAS, PAISES, monedaDe } from './pais.js';
export class ErrorCampo extends Error {}
const exige = (ok, msg) => { if (!ok) throw new ErrorCampo(msg); };
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const redondea = n => Math.round(n * 100) / 100;
/** redondea a lo que admite la moneda: centavos en dólares, enteros en pesos chilenos */
export const monto = (db, n) => { const k = 10 ** monedaDe(db.ajustes).dec; return Math.round(n * k + 1e-7) / k; };

// ---------- fechas: siempre 'AAAA-MM-DD' en hora local, así se comparan como texto ----------
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoy = () => iso(new Date());
export const suma = (f, dias) => { const [a, m, d] = f.split('-').map(Number); return iso(new Date(a, m - 1, d + dias, 12)); };
export const entre = (a, b) => { const t = f => { const [y, m, d] = f.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 864e5); };
export const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && suma(f, 0) === f;

// Con cuenta anotan varios equipos a la vez, a veces sin conexión: el id junta el segundo en que se anota y un azar de 4 millones,
// para que dos equipos no lo repitan (un id repetido pisaría un registro). Dentro de un equipo siempre crece. Alcanza hasta el año 2093 sin perder precisión.
const DESDE = Date.UTC(2025, 0, 1), AZAR = 2 ** 22;
export const nuevoId = db => (db.sec = db.nube ? Math.max(db.sec + 1, Math.floor((Date.now() - DESDE) / 1000) * AZAR + Math.floor(Math.random() * AZAR)) : db.sec + 1);
const pago = (db, p) => (db.nube ? { ...p, id: nuevoId(db) } : p);
export const busca = (db, tabla, id) => db[tabla].find(x => x.id === Number(id));
const pide = (db, tabla, id, msg) => { const x = busca(db, tabla, id); exige(x, msg); return x; };

export const TIPOS_LABOR = ['Riego', 'Fertilización', 'Aplicación', 'Siembra', 'Desmalezado', 'Poda', 'Maquinaria', 'Otra'];
export const TIPOS_INSUMO = ['Fertilizante', 'Fitosanitario', 'Semilla', 'Combustible', 'Envase', 'Otro'];
export const CATEGORIAS = ['Arriendo', 'Energía y riego', 'Combustible', 'Mantención', 'Fletes', 'Servicios', 'Otros'];
export const METODOS = ['Transferencia', 'Efectivo', 'Tarjeta', 'Cheque'];

export const vacia = () => ({
  v: 1, sec: 0, demo: false,
  ajustes: { pais: 'XX', moneda: 'USD', fundo: 'Mi campo', responsable: '', inicio: suma(hoy(), -30), avisoDias: 3 },
  cuarteles: [], insumos: [], labores: [], cosechas: [], clientes: [], ventas: [], gastos: [], personas: [], jornadas: [], marcas: [], panel: null,
});
/** Completa lo que le falta a una base guardada con una versión anterior */
export function alDia(db) {
  if (!db || db.v !== 1) return db;
  db.marcas ??= [];
  if (db.ajustes) { // antes todo era Chile y pesos chilenos: los montos guardados siguen significando lo mismo
    if (!PAISES[db.ajustes.pais]) db.ajustes.pais = 'CL';
    if (!MONEDAS[db.ajustes.moneda]) db.ajustes.moneda = PAISES[db.ajustes.pais].moneda;
  }
  if (Array.isArray(db.personas)) for (const p of db.personas) { p.codigo ||= nuevoCodigo(db); p.pulsera ??= ''; }
  return db;
}
// sin 0/O, 1/I/L: se puede dictar o escribir a mano. Al azar, para que nadie adivine el código de otra persona
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function nuevoCodigo(db) {
  for (;;) {
    const c = [...crypto.getRandomValues(new Uint8Array(8))].map(b => LETRAS[b % LETRAS.length]).join('');
    if (!db.personas.some(p => p.codigo === c || p.pulsera === c)) return c;
  }
}

// ---------- cuarteles ----------
export function guardarCuartel(db, d) {
  const ha = num(d.ha);
  exige(d.nombre?.trim(), 'Ponle un nombre a la parcela.');
  exige(ha > 0, 'La superficie tiene que ser mayor que cero.');
  exige(!d.siembra || fechaValida(d.siembra), 'Revisa la fecha de siembra.');
  const datos = { nombre: d.nombre.trim(), cultivo: d.cultivo?.trim() || '', variedad: d.variedad?.trim() || '', ha, siembra: d.siembra || '' };
  if (d.id) return Object.assign(pide(db, 'cuarteles', d.id, 'Esa parcela ya no existe.'), datos);
  const n = db.cuarteles.reduce((m, c) => Math.max(m, Number(c.cod.slice(1))), 0) + 1;
  const c = { id: nuevoId(db), cod: `C${n}`, ...datos };
  db.cuarteles.push(c);
  return c;
}

// ---------- carencia ----------
// Una parcela queda libre el día aplicación + días de carencia. Manda la aplicación que libera más tarde.
export function carencia(db, cuartelId, fecha = hoy()) {
  let peor = null;
  for (const l of db.labores) {
    if (l.cuartel !== Number(cuartelId) || l.estado !== 'hecha' || !l.carencia || l.fecha > fecha) continue;
    const libre = suma(l.fecha, l.carencia);
    if (!peor || libre > peor.libre) peor = { libre, desde: l.fecha, dias: l.carencia, insumo: busca(db, 'insumos', l.insumo)?.nombre || 'Aplicación', labor: l.id };
  }
  if (!peor) return null;
  return { ...peor, activa: peor.libre > fecha, faltan: Math.max(0, entre(fecha, peor.libre)) };
}

// ---------- labores ----------
function gastaInsumo(db, l) {
  if (!l.insumo) return;
  const i = pide(db, 'insumos', l.insumo, 'Ese insumo ya no existe.');
  exige(i.stock + 1e-9 >= l.cantidad, `No alcanza el stock de ${i.nombre}: quedan ${i.stock} ${i.unidad}.`);
  i.stock = redondea(i.stock - l.cantidad);
  l.costoInsumo = monto(db, l.cantidad * i.costo);
  l.carencia = l.tipo === 'Aplicación' ? i.carencia || 0 : 0;
  l.reingreso = l.tipo === 'Aplicación' ? i.reingreso || 0 : 0;
}
export function crearLabor(db, d) {
  pide(db, 'cuarteles', d.cuartel, 'Elige la parcela.');
  exige(TIPOS_LABOR.includes(d.tipo), 'Elige el tipo de labor.');
  exige(fechaValida(d.fecha), 'Revisa la fecha.');
  const estado = d.estado === 'programada' ? 'programada' : 'hecha';
  exige(estado === 'programada' || d.fecha <= hoy(), 'Una labor hecha no puede tener fecha futura. Déjala programada.');
  const insumo = d.insumo ? Number(d.insumo) : null, cantidad = insumo ? num(d.cantidad) : 0;
  exige(!insumo || cantidad > 0, 'Indica cuánto insumo se usa.');
  exige(d.tipo !== 'Aplicación' || insumo, 'Una aplicación necesita el producto, para calcular la carencia.');
  const costoMaq = d.costoMaq ? num(d.costoMaq) : 0;
  exige(costoMaq >= 0, 'Revisa el costo de maquinaria.');
  const l = { id: 0, fecha: d.fecha, cuartel: Number(d.cuartel), tipo: d.tipo, insumo, cantidad, costoInsumo: 0, costoMaq, carencia: 0, reingreso: 0, estado, resp: d.resp?.trim() || '', nota: d.nota?.trim() || '' };
  if (insumo) pide(db, 'insumos', insumo, 'Ese insumo ya no existe.');
  if (estado === 'hecha') gastaInsumo(db, l);
  l.id = nuevoId(db);
  db.labores.push(l);
  return l;
}
export function completarLabor(db, id, fecha = hoy()) {
  const l = pide(db, 'labores', id, 'Esa labor ya no existe.');
  exige(l.estado === 'programada', 'Esa labor ya está hecha.');
  gastaInsumo(db, l);
  l.estado = 'hecha';
  l.fecha = fecha;
  return l;
}

// ---------- cosecha ----------
export function cosechar(db, d) {
  const c = pide(db, 'cuarteles', d.cuartel, 'Elige la parcela.');
  const kg = num(d.kg);
  exige(c.cultivo, `${c.nombre} no tiene un cultivo asignado.`);
  exige(fechaValida(d.fecha) && d.fecha <= hoy(), 'La fecha de cosecha no puede ser futura.');
  exige(kg > 0, 'Indica los kilos cosechados.');
  const k = carencia(db, c.id, d.fecha);
  exige(!k?.activa, `${c.nombre} está en carencia por ${k?.insumo}. Se libera el ${k ? k.libre.split('-').reverse().join('-') : ''}.`);
  const base = `${c.cod}-${d.fecha.slice(5).replace('-', '')}`;
  const n = db.cosechas.filter(x => x.cuartel === c.id && x.fecha === d.fecha).reduce((m, x) => Math.max(m, Number(x.codigo.split('-').pop())), 0) + 1;
  const h = { id: nuevoId(db), codigo: `${base}-${String(n).padStart(2, '0')}`, fecha: d.fecha, cuartel: c.id, cultivo: c.cultivo, kg, disp: kg };
  db.cosechas.push(h);
  return h;
}
export function stockCultivos(db) {
  const m = new Map();
  for (const h of db.cosechas) if (h.disp > 0) { const s = m.get(h.cultivo) || { cultivo: h.cultivo, kg: 0, lotes: 0 }; s.kg = redondea(s.kg + h.disp); s.lotes++; m.set(h.cultivo, s); }
  return [...m.values()].sort((a, b) => b.kg - a.kg);
}

// ---------- ventas y cobranza ----------
export const pagado = v => redondea(v.pagos.reduce((s, p) => s + p.monto, 0));
export const saldo = v => redondea(v.total - pagado(v));
export function vender(db, d) {
  const cli = pide(db, 'clientes', d.cliente, 'Elige el cliente.');
  const kg = num(d.kg), precio = num(d.precio), fecha = d.fecha || hoy();
  exige(d.cultivo, 'Elige qué se vende.');
  exige(kg > 0, 'Indica los kilos.');
  exige(precio > 0, 'Indica el precio por kilo.');
  exige(monto(db, kg * precio) > 0, 'El total da cero. Revisa los kilos y el precio.');
  exige(fechaValida(fecha) && fecha <= hoy(), 'La fecha de venta no puede ser futura.');
  const lotes = db.cosechas.filter(h => h.cultivo === d.cultivo && h.disp > 0 && h.fecha <= fecha).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  const hay = redondea(lotes.reduce((s, h) => s + h.disp, 0));
  exige(hay + 1e-9 >= kg, `No alcanza: hay ${hay} kg de ${d.cultivo} en bodega.`);
  const total = monto(db, kg * precio), abono = d.pago === undefined || d.pago === '' ? total : monto(db, num(d.pago));
  exige(abono >= 0 && abono <= total, 'El pago no puede ser mayor que el total de la venta.');
  let falta = kg;
  const items = [];
  for (const h of lotes) {
    if (falta <= 1e-9) break;
    const saca = Math.min(h.disp, falta);
    h.disp = redondea(h.disp - saca);
    falta = redondea(falta - saca);
    items.push({ lote: h.id, kg: saca });
  }
  const folio = db.ventas.reduce((m, v) => Math.max(m, v.folio), 1000) + 1;
  const v = { id: nuevoId(db), folio, fecha, cliente: cli.id, cultivo: d.cultivo, kg, precio, total, items, entrega: d.entrega || 'pendiente', pagos: abono > 0 ? [pago(db, { fecha, monto: abono, metodo: d.metodo || METODOS[0] })] : [] };
  db.ventas.push(v);
  return v;
}
export function deudas(db, fecha = hoy()) {
  const m = new Map();
  for (const v of db.ventas) {
    const s = saldo(v);
    if (s <= 0) continue;
    const e = m.get(v.cliente) || { cliente: busca(db, 'clientes', v.cliente), monto: 0, ventas: 0, desde: v.fecha };
    e.monto = redondea(e.monto + s); e.ventas++; if (v.fecha < e.desde) e.desde = v.fecha;
    m.set(v.cliente, e);
  }
  return [...m.values()].map(e => ({ ...e, dias: entre(e.desde, fecha) })).sort((a, b) => b.monto - a.monto);
}
export function abonar(db, clienteId, cuanto, metodo = METODOS[0], fecha = hoy()) {
  const id = Number(clienteId), abiertas = db.ventas.filter(v => v.cliente === id && saldo(v) > 0).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  const debe = redondea(abiertas.reduce((s, v) => s + saldo(v), 0));
  let queda = monto(db, num(cuanto));
  exige(queda > 0, 'Indica el monto del abono.');
  exige(queda <= debe, 'El abono es mayor que la deuda del cliente.');
  for (const v of abiertas) {
    if (!queda) break;
    const p = Math.min(queda, saldo(v));
    v.pagos.push(pago(db, { fecha, monto: p, metodo }));
    queda = redondea(queda - p);
  }
}

// ---------- bodega ----------
export function guardarInsumo(db, d) {
  const datos = { nombre: d.nombre?.trim(), tipo: d.tipo, unidad: d.unidad?.trim() || 'kg', min: num(d.min || 0), carencia: Math.round(num(d.carencia || 0)), reingreso: Math.round(num(d.reingreso || 0)) };
  exige(datos.nombre, 'Ponle nombre al insumo.');
  exige(datos.min >= 0 && datos.carencia >= 0 && datos.reingreso >= 0, 'Los valores no pueden ser negativos.');
  if (d.id) return Object.assign(pide(db, 'insumos', d.id, 'Ese insumo ya no existe.'), datos);
  const i = { id: nuevoId(db), ...datos, stock: 0, costo: 0 };
  db.insumos.push(i);
  return i;
}
export function comprarInsumo(db, d) {
  const i = pide(db, 'insumos', d.insumo, 'Elige el insumo.');
  const cantidad = num(d.cantidad), total = num(d.total), fecha = d.fecha || hoy();
  exige(cantidad > 0, 'Indica la cantidad comprada.');
  exige(total > 0, 'Indica el total de la compra.');
  exige(fechaValida(fecha), 'Revisa la fecha.');
  i.costo = (i.stock * i.costo + total) / (i.stock + cantidad); // costo promedio ponderado
  i.stock = redondea(i.stock + cantidad);
  return guardarGasto(db, { fecha, categoria: 'Insumos', detalle: `${i.nombre}, ${cantidad} ${i.unidad}`, monto: total, vence: d.vence, estado: d.estado, insumo: i.id, cantidad });
}
/** Dosis: producto por hectárea, agua por hectárea (mojamiento) y capacidad del estanque */
export function dosis({ ha, dosisHa, mojamiento, estanque }) {
  [ha, dosisHa, mojamiento, estanque] = [ha, dosisHa, mojamiento, estanque].map(num);
  if (!(ha > 0 && dosisHa > 0 && mojamiento > 0 && estanque > 0)) return null;
  const agua = ha * mojamiento;
  return { producto: redondea(ha * dosisHa), agua: Math.round(agua), estanques: Math.ceil(agua / estanque - 1e-9), porEstanque: redondea((dosisHa * Math.min(estanque, agua)) / mojamiento) };
}

// ---------- gastos ----------
export function guardarGasto(db, d) {
  const valor = monto(db, num(d.monto));
  exige(fechaValida(d.fecha), 'Revisa la fecha.');
  exige(valor > 0, 'Indica el monto.');
  exige(d.detalle?.trim(), 'Escribe en qué se gastó.');
  const estado = d.estado === 'por pagar' ? 'por pagar' : 'pagado';
  exige(estado === 'pagado' || fechaValida(d.vence), 'Indica cuándo vence.');
  const g = { id: nuevoId(db), fecha: d.fecha, categoria: d.categoria || 'Otros', detalle: d.detalle.trim(), monto: valor, cuartel: d.cuartel ? Number(d.cuartel) : null, estado, vence: estado === 'por pagar' ? d.vence : '', insumo: d.insumo || null, cantidad: d.cantidad || 0 };
  db.gastos.push(g);
  return g;
}
export function pagarGasto(db, id) { const g = pide(db, 'gastos', id, 'Ese gasto ya no existe.'); g.estado = 'pagado'; return g; }

// ---------- cuadrilla ----------
export function anotarJornada(db, d) {
  const p = pide(db, 'personas', d.persona, 'Elige a la persona.');
  pide(db, 'cuarteles', d.cuartel, 'Elige la parcela.');
  const cant = num(d.cant), valor = num(d.valor);
  exige(fechaValida(d.fecha) && d.fecha <= hoy(), 'La jornada no puede tener fecha futura.');
  exige(cant > 0 && valor > 0, 'Indica la cantidad y el valor.');
  const j = { id: nuevoId(db), fecha: d.fecha, persona: p.id, cuartel: Number(d.cuartel), modo: d.modo === 'trato' ? 'trato' : 'día', cant, valor, total: monto(db, cant * valor), pagada: !!d.pagada };
  db.jornadas.push(j);
  return j;
}
export const debeA = (db, persona) => db.jornadas.filter(j => j.persona === persona && !j.pagada).reduce((s, j) => redondea(s + j.total), 0);
export function pagarPersona(db, id) { const n = debeA(db, Number(id)); exige(n > 0, 'No hay jornadas por pagar.'); db.jornadas.forEach(j => { if (j.persona === Number(id)) j.pagada = true; }); return n; }
export function guardarPersona(db, d) {
  exige(d.nombre?.trim(), 'Escribe el nombre.');
  const datos = { nombre: d.nombre.trim(), rol: d.rol?.trim() || '', valorDia: num(d.valorDia || 0) || 0, tel: (d.tel || '').replace(/\D/g, ''), pulsera: (d.pulsera || '').trim().toUpperCase() };
  const otra = datos.pulsera && db.personas.find(p => p.id !== Number(d.id) && (p.pulsera === datos.pulsera || p.codigo === datos.pulsera));
  exige(!otra, `Esa pulsera ya es de ${otra?.nombre}.`);
  if (d.id) return Object.assign(pide(db, 'personas', d.id, 'Esa persona ya no existe.'), datos);
  const p = { id: nuevoId(db), codigo: nuevoCodigo(db), ...datos }; db.personas.push(p); return p;
}
export function guardarCliente(db, d) {
  exige(d.nombre?.trim(), 'Escribe el nombre del cliente.');
  const datos = { nombre: d.nombre.trim(), tipo: d.tipo?.trim() || '', tel: (d.tel || '').replace(/\D/g, '') };
  if (d.id) return Object.assign(pide(db, 'clientes', d.id, 'Ese cliente ya no existe.'), datos);
  const c = { id: nuevoId(db), ...datos }; db.clientes.push(c); return c;
}

// ---------- anular: deshace el registro y devuelve lo que movió ----------
export function anular(db, tabla, id) {
  const x = pide(db, tabla, id, 'Ese registro ya no existe.');
  if (tabla === 'labores' && x.estado === 'hecha' && x.insumo) { const i = busca(db, 'insumos', x.insumo); if (i) i.stock = redondea(i.stock + x.cantidad); }
  if (tabla === 'jornadas') db.marcas.forEach(m => { if (m.persona === x.persona && m.entra.slice(0, 10) === x.fecha) m.jornada = false; });
  if (tabla === 'marcas') exige(!x.jornada, 'Ese día ya pasó a jornadas. Anula primero la jornada.');
  if (tabla === 'cosechas') exige(x.disp === x.kg, 'Este lote ya tiene ventas. Anula primero esas ventas.');
  if (tabla === 'ventas') x.items.forEach(t => { const h = busca(db, 'cosechas', t.lote); if (h) h.disp = redondea(h.disp + t.kg); });
  if (tabla === 'gastos' && x.insumo) {
    const i = busca(db, 'insumos', x.insumo);
    exige(i && i.stock >= x.cantidad, 'Parte de esa compra ya se usó. No se puede anular.');
    const queda = redondea(i.stock - x.cantidad);
    if (queda > 0) i.costo = Math.max(0, (i.stock * i.costo - x.monto) / queda);
    i.stock = queda;
  }
  db[tabla] = db[tabla].filter(y => y !== x);
}

// ---------- resultado ----------
// Las compras de insumos no son costo hasta que se usan: el costo entra por la labor, para no contarlo dos veces.
// Los gastos generales (sin parcela) se reparten por superficie.
export function resultado(db) {
  const haTotal = db.cuarteles.reduce((s, c) => s + c.ha, 0) || 1;
  const generales = db.gastos.filter(g => g.categoria !== 'Insumos' && !g.cuartel).reduce((s, g) => s + g.monto, 0);
  const lotes = new Map(db.cosechas.map(h => [h.id, h]));
  const filas = db.cuarteles.map(c => ({
    cuartel: c, ingresos: 0, vendidos: 0,
    kg: db.cosechas.filter(h => h.cuartel === c.id).reduce((s, h) => s + h.kg, 0),
    insumos: db.labores.filter(l => l.cuartel === c.id && l.estado === 'hecha').reduce((s, l) => s + l.costoInsumo, 0),
    maquinaria: db.labores.filter(l => l.cuartel === c.id && l.estado === 'hecha').reduce((s, l) => s + l.costoMaq, 0),
    gente: db.jornadas.filter(j => j.cuartel === c.id).reduce((s, j) => s + j.total, 0),
    gastos: db.gastos.filter(g => g.categoria !== 'Insumos' && g.cuartel === c.id).reduce((s, g) => s + g.monto, 0) + (generales * c.ha) / haTotal,
  }));
  const por = new Map(filas.map(f => [f.cuartel.id, f]));
  for (const v of db.ventas) for (const t of v.items) { const f = por.get(lotes.get(t.lote)?.cuartel); if (f) { f.ingresos += t.kg * v.precio; f.vendidos += t.kg; } }
  for (const f of filas) {
    f.costo = f.insumos + f.maquinaria + f.gente + f.gastos;
    f.margen = f.ingresos - f.costo;
    f.costoKg = f.kg ? f.costo / f.kg : null;
    f.margenHa = f.margen / f.cuartel.ha;
  }
  const t = k => filas.reduce((s, f) => s + f[k], 0);
  const total = Object.fromEntries(['ingresos', 'vendidos', 'kg', 'insumos', 'maquinaria', 'gente', 'gastos', 'costo', 'margen'].map(k => [k, t(k)]));
  total.costoKg = total.kg ? total.costo / total.kg : null;
  return { filas, total };
}

// ---------- trazabilidad ----------
export function trazar(db, codigo) {
  const h = db.cosechas.find(x => x.codigo.toLowerCase() === String(codigo).trim().toLowerCase());
  if (!h) return null;
  const c = busca(db, 'cuarteles', h.cuartel);
  const labores = db.labores.filter(l => l.cuartel === h.cuartel && l.estado === 'hecha' && l.fecha <= h.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const aplicaciones = labores.filter(l => l.tipo === 'Aplicación');
  return {
    lote: h, cuartel: c, labores, aplicaciones, cumple: !carencia(db, h.cuartel, h.fecha)?.activa,
    ventas: db.ventas.filter(v => v.items.some(t => t.lote === h.id)).map(v => ({ venta: v, kg: v.items.filter(t => t.lote === h.id).reduce((s, t) => s + t.kg, 0), cliente: busca(db, 'clientes', v.cliente) })),
  };
}

// ---------- series del panel ----------
/** valores por tramo del período y del anterior; tramos de 1, 3 o 7 días según el largo del período */
export function serie(db, que, dias, fin = hoy()) {
  const paso = dias > 45 ? 7 : dias > 14 ? 3 : 1, n = Math.ceil(dias / paso), largo = n * paso;
  const filas = que === 'cosecha' ? db.cosechas.map(h => [h.fecha, h.kg]) : que === 'ventas' ? db.ventas.map(v => [v.fecha, v.total]) : db.jornadas.map(j => [j.fecha, j.total]);
  const ini = suma(fin, -largo + 1), iniAntes = suma(ini, -largo);
  const act = Array(n).fill(0), ant = Array(n).fill(0);
  for (const [f, v] of filas) {
    if (f > fin || f < iniAntes) continue;
    if (f >= ini) act[Math.floor(entre(ini, f) / paso)] += v; else ant[Math.floor(entre(iniAntes, f) / paso)] += v;
  }
  const t = a => a.reduce((s, x) => s + x, 0);
  // solo se compara si hay registros desde el comienzo del período anterior; si no, el cambio sería engañoso
  const primera = filas.reduce((m, [f]) => (!m || f < m ? f : m), '');
  const compara = !!primera && primera <= suma(iniAntes, Math.max(1, Math.round(largo * 0.1)));
  return { act, ant: compara ? ant : null, total: t(act), antes: compara ? t(ant) : null, paso, fechas: act.map((_, i) => suma(ini, i * paso)), fechasAnt: act.map((_, i) => suma(iniAntes, i * paso)) };
}

// ---------- avisos ----------
export function avisos(db, fecha = hoy()) {
  const tope = suma(fecha, db.ajustes.avisoDias), a = [];
  for (const l of db.labores) if (l.estado === 'programada' && l.fecha <= tope) a.push({ ruta: 'labores', nivel: l.fecha < fecha ? 'mal' : 'ojo', txt: `${l.tipo}, ${busca(db, 'cuarteles', l.cuartel)?.nombre}`, cuando: l.fecha });
  for (const g of db.gastos) if (g.estado === 'por pagar' && g.vence <= tope) a.push({ ruta: 'gastos', nivel: g.vence < fecha ? 'mal' : 'ojo', txt: `Vence ${g.detalle}`, cuando: g.vence });
  for (const c of db.cuarteles) { const k = carencia(db, c.id, fecha); if (k && k.libre === fecha) a.push({ ruta: 'carencias', nivel: 'bien', txt: `${c.nombre} ya se puede cosechar`, cuando: fecha }); }
  const sin = db.marcas.filter(m => !m.sale && Date.now() - new Date(m.entra) > 16 * 36e5).length;
  if (sin) a.push({ ruta: 'asistencia', nivel: 'ojo', txt: sin === 1 ? 'Una persona no marcó su salida' : `${sin} personas no marcaron su salida`, cuando: '' });
  for (const i of db.insumos) if (i.stock < i.min) a.push({ ruta: 'bodega', nivel: 'ojo', txt: `Queda poco ${i.nombre}`, cuando: '' });
  return a.sort((x, y) => (x.cuando || '9').localeCompare(y.cuando || '9'));
}
