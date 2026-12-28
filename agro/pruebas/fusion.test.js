import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/sistema/nucleo.js';
import * as F from '../src/sistema/fusion.js';

const hoy = N.hoy();
// un servidor de mentira: guarda filas y su versión, como guardar() y traer()
function mundo() {
  const s = { v: 0, filas: new Map() };
  const equipo = () => ({ db: { ...N.vacia(), nube: true }, base: new Map(), v: 0 });
  const trae = e => { const l = [...s.filas.values()].filter(f => f.v > e.v).map(({ c, i, d }) => ({ c, i, d: structuredClone(d) })); const r = F.junta(e.base, e.db, l); Object.assign(e, { db: r.db, base: r.base, v: s.v }); return r.avisos; };
  const manda = (e, seCorta) => { const l = F.cambios(e.base, e.db); if (!l.length) return; s.v++; for (const f of l) s.filas.set(`${f.c}:${f.i}`, { ...structuredClone(f), v: s.v }); if (!seCorta) { e.base = F.aplica(e.base, l); e.v = s.v; } };
  const sinc = e => { const a = trae(e); manda(e); return a; };
  return { equipo, sinc, trae, manda };
}
function campo() {
  const w = mundo(), a = w.equipo(), b = w.equipo();
  N.guardarCuartel(a.db, { nombre: 'Norte', ha: 2, cultivo: 'Café' });
  N.guardarInsumo(a.db, { nombre: 'Urea', tipo: 'Fertilizante', unidad: 'kg' });
  N.comprarInsumo(a.db, { insumo: a.db.insumos[0].id, cantidad: 100, total: 200, fecha: hoy });
  N.cosechar(a.db, { cuartel: a.db.cuarteles[0].id, fecha: hoy, kg: 500 });
  N.guardarCliente(a.db, { nombre: 'Rosa' });
  N.guardarPersona(a.db, { nombre: 'Luis', valorDia: 20 });
  w.sinc(a); w.sinc(b);
  return { ...w, a, b, cu: a.db.cuarteles[0].id, ins: a.db.insumos[0].id, cli: a.db.clientes[0].id, per: a.db.personas[0].id };
}
const iguales = (a, b) => assert.equal(F.canon([...F.aFilas(a.db).values()].map(f => f.d)), F.canon([...F.aFilas(b.db).values()].map(f => f.d)));
const labor = (m, e, cantidad) => N.crearLabor(e.db, { fecha: hoy, cuartel: m.cu, tipo: 'Fertilización', insumo: m.ins, cantidad });
const venta = (m, e, kg, pago) => N.vender(e.db, { cliente: m.cli, cultivo: 'Café', kg, precio: 1, fecha: hoy, pago });

test('dos equipos sin conexión usan el mismo insumo: se descuentan los dos usos', () => {
  const m = campo(); labor(m, m.a, 30); labor(m, m.b, 20);
  m.sinc(m.a); m.sinc(m.b); m.sinc(m.a);
  assert.equal(m.a.db.insumos[0].stock, 50); assert.equal(m.a.db.labores.length, 2); iguales(m.a, m.b);
});
test('si se corta la respuesta, reintentar no duplica nada', () => {
  const m = campo(); labor(m, m.a, 30); N.comprarInsumo(m.a.db, { insumo: m.ins, cantidad: 10, total: 20, fecha: hoy }); venta(m, m.a, 100, 40);
  m.trae(m.a); m.manda(m.a, true); // llegó al servidor, pero este equipo no se enteró
  N.abonar(m.a.db, m.cli, 10);
  m.sinc(m.a); m.sinc(m.b);
  assert.equal(m.a.db.insumos[0].stock, 80); assert.equal(m.a.db.cosechas[0].disp, 400);
  assert.equal(m.a.db.ventas[0].pagos.length, 2); assert.equal(N.pagado(m.a.db.ventas[0]), 50); iguales(m.a, m.b);
});
test('los dos anulan la misma labor: el insumo vuelve una sola vez', () => {
  const m = campo(), l = labor(m, m.a, 30); m.sinc(m.a); m.sinc(m.b);
  N.anular(m.a.db, 'labores', l.id); N.anular(m.b.db, 'labores', l.id);
  m.sinc(m.a); m.sinc(m.b); m.sinc(m.a);
  assert.equal(m.b.db.insumos[0].stock, 100); iguales(m.a, m.b);
});
test('folios y códigos de lote repetidos: cambia el que llegó después', () => {
  const m = campo(); venta(m, m.a, 10); venta(m, m.b, 20);
  for (const e of [m.a, m.b]) N.cosechar(e.db, { cuartel: m.cu, fecha: hoy, kg: 5 });
  m.sinc(m.a); const avisos = m.sinc(m.b); m.sinc(m.a);
  assert.deepEqual(m.a.db.ventas.map(v => v.folio).sort(), [1001, 1002]);
  assert.equal(new Set(m.a.db.cosechas.map(h => h.codigo)).size, 3); assert.equal(avisos.length, 2);
  assert.equal(m.a.db.cosechas.find(h => h.kg === 500).disp, 470); iguales(m.a, m.b);
});
test('se vendió de más entre los dos: queda anotado y avisa', () => {
  const m = campo(); venta(m, m.a, 400); venta(m, m.b, 300); m.sinc(m.a);
  assert.match(m.sinc(m.b).join(), /vendió de más/); assert.equal(m.b.db.cosechas[0].disp, -200);
});
test('pagos de la misma venta en dos equipos: se suman', () => {
  const m = campo(); venta(m, m.a, 100, 0); m.sinc(m.a); m.sinc(m.b);
  N.abonar(m.a.db, m.cli, 30); N.abonar(m.b.db, m.cli, 30); m.sinc(m.a); m.sinc(m.b); m.sinc(m.a);
  assert.equal(N.saldo(m.a.db.ventas[0]), 40); iguales(m.a, m.b);
});
test('campos distintos del mismo registro: quedan los dos cambios', () => {
  const m = campo(), p = m.a.db.personas[0];
  N.guardarPersona(m.a.db, { ...p, tel: '555' }); N.guardarPersona(m.b.db, { ...p, valorDia: 25 }); m.sinc(m.a); m.sinc(m.b); m.sinc(m.a);
  assert.equal(m.a.db.personas[0].tel, '555'); assert.equal(m.a.db.personas[0].valorDia, 25); iguales(m.a, m.b);
});
test('los dos pasan el mismo día a jornadas: se paga una vez', () => {
  const m = campo(); for (const e of [m.a, m.b]) N.anotarJornada(e.db, { fecha: hoy, persona: m.per, cuartel: m.cu, modo: 'día', cant: 1, valor: 20 });
  m.sinc(m.a); m.sinc(m.b); m.sinc(m.a); assert.equal(N.debeA(m.a.db, m.per), 20); iguales(m.a, m.b);
});
test('el orden de los campos que devuelve el servidor no cuenta como cambio', () => {
  const m = campo(), dado = Object.fromEntries(Object.entries(m.a.db.ajustes).reverse());
  assert.equal(F.cambios(m.a.base, { ...m.a.db, ajustes: dado }).length, 0);
});
test('capataz: no ve ventas y aun así la existencia de los lotes no se mueve', () => {
  const m = campo(); venta(m, m.a, 100); m.sinc(m.a);
  const ve = f => !['ventas', 'clientes', 'gastos'].includes(f.c), filas = [...F.aFilas(m.a.db).values()].filter(ve);
  const c = F.junta(new Map(), { ...N.vacia(), nube: true }, filas);
  N.crearLabor(c.db, { fecha: hoy, cuartel: m.cu, tipo: 'Fertilización', insumo: m.ins, cantidad: 5 });
  venta(m, m.a, 50); labor(m, m.a, 10); const r = F.junta(c.base, c.db, F.cambios(F.aBase(filas), m.a.db).filter(f => ve(f) && f.d));
  assert.equal(r.db.cosechas[0].disp, 350); assert.equal(r.db.insumos[0].stock, 85);
  assert.deepEqual([...new Set(F.cambios(r.base, r.db).map(f => f.c))].sort(), ['insumos', 'labores']);
});
test('dos equipos anotando en el mismo instante no repiten ids', t => {
  t.mock.method(Date, 'now', () => 1.8e12);
  const vistos = new Set(); let total = 0;
  for (let e = 0; e < 40; e++) { const db = { sec: 0, nube: true }; let antes = 0; for (let i = 0; i < 5; i++) { const id = N.nuevoId(db); assert.ok(id > antes && Number.isSafeInteger(id)); antes = id; vistos.add(id); total++; } }
  assert.ok(vistos.size >= total - 5); // con el esquema de milisegundos se repetían muchos más
});
