import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/sistema/nucleo.js';
import { demo } from '../src/sistema/demo.js';
import * as A from '../src/sistema/asistencia.js';
import { PAISES } from '../src/sistema/pais.js';
import { plata, plataR, usaPais } from '../src/sistema/util.js';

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

// ---------- asistencia ----------
const T = (h, dia = -1) => `${d(dia)}T${h}:00`;
function conGente() {
  const x = campo();
  const p = N.guardarPersona(x.db, { nombre: 'Rosa', valorDia: 30000, pulsera: '04a1b2' }), q = N.guardarPersona(x.db, { nombre: 'Luis', valorDia: 30000 });
  return { ...x, p, q };
}
test('la primera lectura entra, la segunda sale y la doble pasada no cuenta', () => {
  const { db, c, p, q } = conGente();
  assert.equal(A.marcar(db, { codigo: ` ${p.codigo.toLowerCase()} `, cuartel: c }, T('07:30')).tipo, 'entrada');
  falla(() => A.marcar(db, { codigo: p.codigo, cuartel: c }, `${d(-1)}T07:30:04`), /hace un momento/);
  assert.equal(A.dentro(db, T('08:00')).length, 1);
  const s = A.marcar(db, { codigo: '04A1B2', cuartel: c }, T('17:00'));
  assert.equal(s.tipo, 'salida'); assert.equal(s.marca.medio, 'QR'); assert.equal(s.marca.medioSale, 'Pulsera'); assert.equal(A.horas(s.marca), 9.5);
  falla(() => A.marcar(db, { codigo: 'NADIE', cuartel: c }, T('17:00')), /no registrado/); falla(() => A.marcar(db, { codigo: '', cuartel: c }, T('17:00')), /no registrado/);
  falla(() => A.marcar(db, { codigo: q.codigo }, T('07:30')), /parcela/); assert.equal(db.marcas.length, 1);
});
test('una salida olvidada no se come la entrada del día siguiente, y se corrige con motivo', () => {
  const { db, c, p } = conGente();
  const m = A.marcar(db, { codigo: p.codigo, cuartel: c }, T('07:30', -2)).marca, r = A.marcar(db, { codigo: p.codigo, cuartel: c }, T('07:30'));
  assert.equal(r.tipo, 'entrada'); assert.equal(r.pendiente, true); assert.equal(A.sinSalida(db, T('08:00')).length, 1); assert.equal(A.dentro(db, T('08:00')).length, 1);
  assert.equal(A.marcar(db, { codigo: p.codigo, cuartel: c }, T('17:00')).marca.id, r.marca.id);
  falla(() => A.corregirSalida(db, { marca: m.id, sale: `${d(-2)}T07:00`, motivo: 'x' }), /después/); falla(() => A.corregirSalida(db, { marca: m.id, sale: `${d(-2)}T17:00` }), /por qué/);
  A.corregirSalida(db, { marca: m.id, sale: `${d(-2)}T17:00`, motivo: 'Olvidó marcar' }); assert.equal(m.medioSale, 'Corregida'); assert.equal(A.sinSalida(db).length, 0);
});
test('un turno de noche sale al día siguiente', () => {
  const { db, c, p } = conGente();
  A.marcar(db, { codigo: p.codigo, cuartel: c }, T('22:00', -2)); const s = A.marcar(db, { codigo: p.codigo, cuartel: c }, T('06:00'));
  assert.equal(s.tipo, 'salida'); assert.equal(A.horas(s.marca), 8);
});
test('el día pasa a jornadas una sola vez y se reparte por horas', () => {
  const { db, c, c2, p, q } = conGente(), F = d(-1);
  A.marcar(db, { codigo: p.codigo, cuartel: c }, T('08:00')); A.marcar(db, { codigo: p.codigo, cuartel: c }, T('14:00')); A.marcar(db, { codigo: p.codigo, cuartel: c2 }, T('14:10')); A.marcar(db, { codigo: p.codigo, cuartel: c2 }, T('16:10'));
  A.marcar(db, { codigo: q.codigo, cuartel: c }, T('08:00'));
  assert.equal(A.previaDia(db, F).abiertas.length, 1); assert.equal(A.pasarAJornadas(db, F), 1);
  assert.deepEqual(db.jornadas.map(j => [j.cuartel, j.cant, j.total]), [[c, 0.75, 22500], [c2, 0.25, 7500]]);
  falla(() => A.pasarAJornadas(db, F), /No hay/);
  const m = db.marcas[0]; falla(() => N.anular(db, 'marcas', m.id), /jornadas/);
  db.jornadas.map(j => j.id).forEach(id => N.anular(db, 'jornadas', id)); assert.equal(A.previaDia(db, F).listas.length, 1);
  N.anotarJornada(db, { persona: p.id, cuartel: c, fecha: F, cant: 80, valor: 420, modo: 'trato' }); assert.equal(A.previaDia(db, F).yaAnotadas.length, 1);
});
test('una base anterior se completa y las pulseras no se repiten', () => {
  const db = conGente().db; delete db.marcas; db.personas.forEach(p => { delete p.codigo; delete p.pulsera; });
  N.alDia(db); assert.deepEqual(db.marcas, []); assert.equal(new Set(db.personas.map(p => p.codigo)).size, 2); assert.match(db.personas[0].codigo, /^[2-9A-Z]{8}$/);
  N.guardarPersona(db, { id: db.personas[0].id, nombre: 'Rosa', pulsera: 'ff1' }); falla(() => N.guardarPersona(db, { nombre: 'Otra', pulsera: 'FF1' }), /ya es de Rosa/);
  assert.deepEqual(A.leerLista('Ana; Cosecha; $32.000\n\nJuan'), [{ nombre: 'Ana', rol: 'Cosecha', valorDia: 32000 }, { nombre: 'Juan', rol: '', valorDia: 0 }]);
});
test('un cultivo nuevo recorre todo: cosecha, venta y resultado', () => {
  const { db, cli } = campo(), u = N.guardarCuartel(db, { nombre: 'Parrón', cultivo: 'Uva de mesa', variedad: 'Thompson', ha: 1 });
  const h = N.cosechar(db, { cuartel: u.id, fecha: H, kg: 500 }); N.vender(db, { cliente: cli, cultivo: 'Uva de mesa', kg: 200, precio: 1000 });
  assert.equal(h.disp, 300); assert.equal(N.stockCultivos(db)[0].cultivo, 'Uva de mesa'); assert.equal(N.resultado(db).filas.find(f => f.cuartel.id === u.id).ingresos, 200000);
});

// ---------- país y moneda ----------
test('las cuentas respetan los centavos y no dejan saldos fantasma', () => {
  const { db, c, cli } = campo();
  N.cosechar(db, { cuartel: c, fecha: H, kg: 1000 });
  const v = N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 33, precio: 0.37, pago: 0 }); assert.equal(v.total, 12.21);
  for (const x of [0.1, 0.2, 11.91]) N.abonar(db, cli, x);
  assert.equal(N.saldo(v), 0); assert.deepEqual(N.deudas(db), []);
  falla(() => N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 0.1, precio: 0.01 }), /da cero/);
  db.ajustes.moneda = 'CLP'; assert.equal(N.vender(db, { cliente: cli, cultivo: 'Tomate', kg: 33, precio: 0.37 }).total, 12);
});
test('una base anterior conserva sus pesos chilenos', () => {
  const db = N.vacia(); delete db.ajustes.pais; delete db.ajustes.moneda; N.alDia(db); assert.equal(db.ajustes.pais, 'CL'); assert.equal(db.ajustes.moneda, 'CLP');
});
test('cada país escribe sus montos y el ejemplo se arma en todos', () => {
  const sep = s => s.replace(/\s/g, ' ');
  for (const [pais, a, b] of [['XX', 'US$1.234,50', 'US$0,32'], ['MX', '$1,234.50', '$0.32'], ['CO', '$1.235', '$0'], ['PE', 'S/ 1,234.50', 'S/ 0.32'], ['CL', '$1.235', '$0']]) {
    usaPais({ pais, moneda: PAISES[pais].moneda }); assert.equal(sep(plata(1234.5)), a, pais); assert.equal(sep(plata(0.32)), b, pais);
  }
  usaPais({ pais: 'XX', moneda: 'USD' }); assert.equal(plataR(1234.5), 'US$1.235'); assert.equal(plataR(-1234.5), '-US$1.235'); assert.equal(plata(-0.001), 'US$0');
  for (const p of Object.keys(PAISES)) {
    const db = demo(p), { total, filas } = N.resultado(db);
    assert.ok(total.margen > 0 && total.margen < total.ingresos * 0.75, `${p} ${total.margen / total.ingresos}`); assert.ok(db.ventas.every(v => v.total > 0 && v.precio > 0), p); assert.equal(filas.length, 6);
    assert.ok(db.ventas.every(v => v.total === N.monto(db, v.total)), p);
  }
});
