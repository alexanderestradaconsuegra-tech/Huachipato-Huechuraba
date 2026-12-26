import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/sistema/nucleo.js';
import { demo } from '../src/sistema/demo.js';

const H = N.hoy(), d = n => N.suma(H, n), falla = (f, re) => assert.throws(f, e => e instanceof N.ErrorCampo && re.test(e.message));
function campo() {
  const db = N.vacia();
  const c = N.guardarCuartel(db, { nombre: 'Uno', cultivo: 'Tomate', ha: 2 }).id, c2 = N.guardarCuartel(db, { nombre: 'Dos', cultivo: 'Papa', ha: 2 }).id;
  const f = N.guardarInsumo(db, { nombre: 'Cobre', tipo: 'Fitosanitario', unidad: 'kg', carencia: 7 }).id;
  N.comprarInsumo(db, { insumo: f, cantidad: 10, total: 100000 });
  return { db, c, c2, f, cli: N.guardarCliente(db, { nombre: 'Feria' }).id };
}
test('fechas cruzan mes, año y bisiesto', () => {
  assert.equal(N.suma('2026-12-31', 1), '2027-01-01'); assert.equal(N.suma('2028-02-28', 1), '2028-02-29');
  assert.equal(N.entre('2026-12-22', '2027-01-02'), 11); assert.equal(N.fechaValida('2026-02-30'), false);
});
test('la carencia bloquea la cosecha hasta el día en que se libera', () => {
  const { db, c, c2, f } = campo();
  N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: d(-7), insumo: f, cantidad: 2 });
  falla(() => N.cosechar(db, { cuartel: c, fecha: d(-1), kg: 10 }), /carencia/);
  assert.ok(N.cosechar(db, { cuartel: c, fecha: H, kg: 10 }).codigo.startsWith('C1-'));
  assert.ok(N.cosechar(db, { cuartel: c, fecha: d(-8), kg: 10 }));
  assert.ok(N.cosechar(db, { cuartel: c2, fecha: d(-1), kg: 10 }));
});
test('manda la aplicación que libera más tarde', () => {
  const { db, c, f } = campo(), corto = N.guardarInsumo(db, { nombre: 'Corto', carencia: 1 }).id;
  N.comprarInsumo(db, { insumo: corto, cantidad: 5, total: 5000 });
  N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: d(-3), insumo: f, cantidad: 1 });
  N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: d(-1), insumo: corto, cantidad: 1 });
  assert.equal(N.carencia(db, c).libre, d(4));
});
test('una labor programada no toca bodega hasta completarla', () => {
  const { db, c, f } = campo();
  const l = N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: d(3), insumo: f, cantidad: 4, estado: 'programada' });
  assert.equal(N.busca(db, 'insumos', f).stock, 10); assert.equal(N.carencia(db, c), null);
  N.completarLabor(db, l.id);
  assert.equal(N.busca(db, 'insumos', f).stock, 6); assert.equal(l.costoInsumo, 40000); assert.equal(N.carencia(db, c).activa, true);
  falla(() => N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: H, insumo: f, cantidad: 7 }), /No alcanza/);
  N.anular(db, 'labores', l.id); assert.equal(N.busca(db, 'insumos', f).stock, 10);
});
test('la venta sale del lote más antiguo y se puede anular', () => {
  const { db, c, cli } = campo();
  const nuevo = N.cosechar(db, { cuartel: c, fecha: H, kg: 100 }), viejo = N.cosechar(db, { cuartel: c, fecha: d(-5), kg: 60 });
  const v = N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 80, precio: 500, pago: 10000 });
  assert.deepEqual([viejo.disp, nuevo.disp, v.total, N.saldo(v)], [0, 80, 40000, 30000]);
  falla(() => N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 81, precio: 500 }), /No alcanza/); assert.equal(nuevo.disp, 80);
  falla(() => N.anular(db, 'cosechas', viejo.id), /ventas/);
  assert.equal(N.trazar(db, viejo.codigo).ventas[0].kg, 60);
  N.anular(db, 'ventas', v.id); assert.deepEqual([viejo.disp, nuevo.disp], [60, 100]);
});
test('el abono paga primero la venta más antigua y no supera la deuda', () => {
  const { db, c, cli } = campo();
  N.cosechar(db, { cuartel: c, fecha: d(-5), kg: 100 });
  const b = N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 10, precio: 100, pago: 0 }), a = N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 10, precio: 100, pago: 0, fecha: d(-4) });
  N.abonar(db, cli, 1500); assert.deepEqual([N.saldo(a), N.saldo(b)], [0, 500]);
  falla(() => N.abonar(db, cli, 501), /mayor/);
});
test('el insumo es costo al usarse, no al comprarse, y lo general se reparte por hectárea', () => {
  const { db, c, f } = campo();
  assert.equal(N.resultado(db).total.costo, 0);
  N.crearLabor(db, { cuartel: c, tipo: 'Aplicación', fecha: d(-9), insumo: f, cantidad: 1 });
  N.guardarGasto(db, { fecha: H, detalle: 'Luz', monto: 20000 });
  N.cosechar(db, { cuartel: c, fecha: H, kg: 100 });
  const [a, b] = N.resultado(db).filas;
  assert.deepEqual([a.costo, b.costo, a.costoKg], [20000, 10000, 200]);
});
test('costo promedio ponderado y anulación de compra', () => {
  const { db, f } = campo();
  const g = N.comprarInsumo(db, { insumo: f, cantidad: 10, total: 300000 }); assert.equal(N.busca(db, 'insumos', f).costo, 20000);
  N.anular(db, 'gastos', g.id); assert.deepEqual([N.busca(db, 'insumos', f).costo, N.busca(db, 'insumos', f).stock], [10000, 10]);
});
test('calculadora de dosis', () => {
  assert.deepEqual(N.dosis({ ha: 2, dosisHa: 1.5, mojamiento: 400, estanque: 600 }), { producto: 3, agua: 800, estanques: 2, porEstanque: 2.25 });
  assert.equal(N.dosis({ ha: 0, dosisHa: 1, mojamiento: 1, estanque: 1 }), null);
});
test('la demo cierra: kilos, carencias y márgenes', () => {
  const db = demo(), t = N.resultado(db).total, cos = db.cosechas.reduce((s, h) => s + h.kg, 0), ven = db.ventas.reduce((s, v) => s + v.kg, 0), disp = db.cosechas.reduce((s, h) => s + h.disp, 0);
  assert.ok(Math.abs(cos - ven - disp) < 0.01);
  for (const h of db.cosechas) assert.ok(N.trazar(db, h.codigo).cumple, h.codigo);
  assert.ok(Math.abs(t.ingresos - db.ventas.reduce((s, v) => s + v.total, 0)) < 1);
  assert.ok(db.ventas.every(v => N.saldo(v) >= 0)); assert.equal(new Set(db.cosechas.map(h => h.codigo)).size, db.cosechas.length);
  console.log(JSON.stringify({ cos, ven, disp, ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v)])), deuda: N.deudas(db).reduce((s, e) => s + e.monto, 0), kb: JSON.stringify(db).length / 1024 | 0, filas: N.resultado(db).filas.map(f => [f.cuartel.cod, f.kg, Math.round(f.costoKg || 0), Math.round(f.margen)]) }));
});
