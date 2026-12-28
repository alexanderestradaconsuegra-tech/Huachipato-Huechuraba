// Junta lo anotado en este equipo con lo que llegó del servidor. Sin red ni interfaz: se prueba en pruebas/fusion.test.js.
// Una fila es { c: colección, i: id, d: datos } y d null significa borrada. "base" es lo último que el servidor y este equipo tenían igual.
import { monto, vacia } from './nucleo.js';

export const COLECCIONES = ['cuarteles', 'insumos', 'labores', 'cosechas', 'clientes', 'ventas', 'gastos', 'personas', 'jornadas', 'marcas'];
// lo mismo que decide el servidor en servidor/001-base.sql (_puede)
const ESCRIBE_CAPATAZ = ['insumos', 'labores', 'cosechas', 'jornadas', 'marcas'];
export const puedeEscribir = (rol, c) => rol !== 'capataz' || ESCRIBE_CAPATAZ.includes(c);

/** texto igual para datos iguales, aunque el servidor devuelva los campos en otro orden */
export const canon = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
const llave = (c, i) => `${c}:${i}`;
const r2 = n => Math.round(n * 100) / 100;

export function aFilas(db) {
  const m = new Map([[llave('ajustes', 1), { c: 'ajustes', i: 1, d: db.ajustes }]]);
  for (const c of COLECCIONES) for (const d of db[c]) m.set(llave(c, d.id), { c, i: d.id, d });
  return m;
}
export const aBase = filas => new Map(filas.map(f => [llave(f.c, f.i), f]));
export function aplica(base, filas) {
  const m = new Map(base);
  for (const f of filas) if (f.d === null) m.delete(llave(f.c, f.i)); else m.set(llave(f.c, f.i), f);
  return m;
}
/** Filas que este equipo cambió desde la base */
export function cambios(base, db) {
  const mias = aFilas(db), l = [];
  for (const [k, f] of mias) { const b = base.get(k); if (!b || canon(b.d) !== canon(f.d)) l.push(structuredClone(f)); }
  for (const [k, b] of base) if (!mias.has(k) && b.c !== 'ajustes') l.push({ c: b.c, i: b.i, d: null });
  return l;
}
/** Arma la base de trabajo. sec, panel y demás cosas de este equipo salen de `de` */
export function aDb(filas, de) {
  const v = vacia(), db = { ...v, ...de, ajustes: v.ajustes };
  for (const c of COLECCIONES) db[c] = [];
  for (const f of filas.values()) if (f.c === 'ajustes') db.ajustes = { ...v.ajustes, ...structuredClone(f.d) }; else if (db[f.c]) db[f.c].push(structuredClone(f.d));
  for (const c of COLECCIONES) db[c].sort((a, b) => a.id - b.id);
  return db;
}

function mezcla(b, m, r) { // el mismo registro cambió en los dos lados: campo por campo, lo que yo toqué es mío y lo demás del servidor
  const s = {};
  for (const k of new Set([...Object.keys(r), ...Object.keys(m)])) s[k] = k in m && (!b || canon(m[k]) !== canon(b[k])) ? m[k] : r[k];
  if (Array.isArray(r.pagos) && Array.isArray(m.pagos)) { // los pagos se suman, no se pisan
    const ya = new Set([...(b?.pagos || []), ...r.pagos].map(canon));
    s.pagos = [...r.pagos, ...m.pagos.filter(p => !ya.has(canon(p)))];
  }
  return s;
}
const suma = (l, de, cuanto) => { const m = new Map(); for (const x of l) { const k = de(x); if (k) m.set(k, (m.get(k) || 0) + cuanto(x)); } return m; };
const usado = db => suma(db.labores.filter(l => l.estado === 'hecha'), l => l.insumo, l => l.cantidad);
const comprado = db => suma(db.gastos, g => g.insumo, g => g.cantidad);
const vendido = db => suma(db.ventas.flatMap(v => v.items), t => t.lote, t => t.kg);
const nuevoNumero = (lista, x, campo, siguiente) => { const usados = new Set(lista.filter(y => y !== x).map(y => y[campo])); if (!usados.has(x[campo])) return false; while (usados.has(x[campo])) x[campo] = siguiente(x[campo]); return true; };

/** Devuelve { db, base, avisos }. Si no llegó nada, db es el mismo. */
export function junta(base, mio, llegaron) {
  if (!llegaron.length) return { db: mio, base, avisos: [] };
  const propios = new Map(cambios(base, mio).map(f => [llave(f.c, f.i), f])), servidor = aplica(base, llegaron), vino = aBase(llegaron), avisos = [];
  if (!propios.size) return { db: aDb(servidor, mio), base: servidor, avisos };

  const todo = new Map(servidor);
  for (const [k, f] of propios) {
    const otro = vino.get(k);
    if (f.d === null || otro?.d === null) todo.delete(k); // borrar gana
    else if (!otro || canon(otro.d) === canon(f.d)) todo.set(k, f);
    else todo.set(k, { ...f, d: mezcla(base.get(k)?.d, f.d, otro.d) });
  }
  // dos personas pasaron el mismo día a jornadas: queda una sola vez
  const firma = j => canon([j.persona, j.fecha, j.cuartel, j.modo, j.cant, j.valor]), suyas = new Set(llegaron.filter(f => f.c === 'jornadas' && f.d && !base.has(llave(f.c, f.i))).map(f => firma(f.d)));
  for (const [k, f] of propios) if (f.c === 'jornadas' && f.d && !base.has(k) && !vino.has(k) && suyas.has(firma(f.d))) todo.delete(k);

  const db = aDb(todo, mio), antes = aDb(servidor, mio);
  // las existencias se recalculan desde los movimientos, así un mismo uso nunca se descuenta dos veces
  const uso = usado(db), usoS = usado(antes), compra = comprado(db), compraS = comprado(antes), venta = vendido(db), ventaS = vendido(antes);
  for (const i of db.insumos) {
    const s = antes.insumos.find(x => x.id === i.id), fijo = s ? s.stock + (usoS.get(s.id) || 0) - (compraS.get(s.id) || 0) : 0;
    i.stock = r2(fijo + (compra.get(i.id) || 0) - (uso.get(i.id) || 0));
    if (i.stock < 0) avisos.push(`Falta stock de ${i.nombre}: se usó en dos equipos a la vez. Revisa la bodega.`);
  }
  for (const h of db.cosechas) {
    const s = antes.cosechas.find(x => x.id === h.id), fijo = s ? s.disp + (ventaS.get(s.id) || 0) : h.kg;
    h.disp = r2(fijo - (venta.get(h.id) || 0));
    if (h.disp < 0) avisos.push(`El lote ${h.codigo} se vendió de más en dos equipos a la vez. Revisa esas ventas.`);
  }
  // números correlativos que se repitieron por anotar sin conexión: cambia el que todavía no estaba en el servidor
  const mias = c => db[c].filter(x => !servidor.has(llave(c, x.id)));
  for (const v of mias('ventas')) if (nuevoNumero(db.ventas, v, 'folio', n => n + 1)) avisos.push(`Una venta quedó con el folio ${v.folio}: el anterior ya estaba usado.`);
  for (const h of mias('cosechas')) if (nuevoNumero(db.cosechas, h, 'codigo', c => c.replace(/\d+$/, n => String(Number(n) + 1).padStart(2, '0')))) avisos.push(`Un lote quedó con el código ${h.codigo}: el anterior ya estaba usado. Revisa su etiqueta.`);
  for (const c of mias('cuarteles')) nuevoNumero(db.cuarteles, c, 'cod', x => `C${Number(x.slice(1)) + 1}`);
  for (const v of db.ventas) { const p = monto(db, v.pagos.reduce((s, x) => s + x.monto, 0)); if (p > v.total && propios.has(llave('ventas', v.id))) avisos.push(`La venta ${v.folio} tiene más pagos que su total. Revisa si se anotó dos veces.`); }
  return { db, base: servidor, avisos };
}
