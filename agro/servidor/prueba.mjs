// Prueba 001-base.sql en un Postgres local vacío: DATABASE_URL=postgres://... node servidor/prueba.mjs
import pg from 'pg';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = process.env.DATABASE_URL, lee = f => readFileSync(new URL(f, import.meta.url), 'utf8');
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url || '')) throw new Error('Solo se corre contra un Postgres local.');
const c = new pg.Client(url); await c.connect();
await c.query(lee('simula-supabase.sql')); await c.query(lee('001-base.sql')); await c.query(lee('001-base.sql')); // la segunda no debe romper nada
const alta = async (correo, ok = true) => (await c.query('insert into auth.users (email, email_confirmed_at) values ($1, $2) returning id', [correo, ok ? new Date() : null])).rows[0].id;
const como = async (quien, sql, p = [], cli = c) => {
  await cli.query('begin');
  try { await cli.query(`set local role ${quien ? 'authenticated' : 'anon'}`); await cli.query("select set_config('request.jwt.claim.sub', $1, true)", [quien || '']); const r = await cli.query(sql, p); await cli.query('commit'); return r.rows[0]?.r; }
  catch (e) { await cli.query('rollback'); throw e; }
};
const falla = (p, que) => assert.rejects(p, e => { assert.match(e.message, que); return true; });
const guarda = (u, f, base, l, cli) => como(u, 'select public.guardar($1,$2,$3::jsonb) r', [f, base, JSON.stringify(l)], cli), trae = (u, f, v = 0) => como(u, 'select public.traer($1,$2) r', [f, v]);
let n = 0; const ok = async (t, fn) => { await fn(); n++; console.log(`ok  ${t}`); };

const ana = await alta('Ana@finca.co'), beto = await alta('beto@finca.mx'), caro = await alta('caro@finca.co'), dani = await alta('dani@finca.co', false), adm = await alta('eli@finca.co');
const fa = await como(ana, "select public.crear_finca('Finca Ana') r"), fb = await como(beto, "select public.crear_finca('Finca Beto') r");
await guarda(ana, fa, 0, [{ c: 'ventas', i: 1, d: { total: 9 } }, { c: 'labores', i: 2, d: { tipo: 'Riego' } }, { c: 'gastos', i: 3, d: { monto: 5 } }]);
await guarda(beto, fb, 0, [{ c: 'ventas', i: 1, d: { total: 7 } }]);

await ok('cada dueño trae solo su finca', async () => { assert.equal((await trae(ana, fa)).filas.length, 3); assert.equal((await trae(beto, fb)).filas[0].d.total, 7); assert.equal((await como(ana, 'select public.mi_cuenta() r')).fincas.length, 1); });
await ok('un dueño no puede leer, escribir ni ver el equipo de otro', async () => { await falla(trae(beto, fa), /sin_acceso/); await falla(guarda(beto, fa, 1, [{ c: 'ventas', i: 1, d: null }]), /sin_acceso/); await falla(como(beto, 'select public.equipo($1) r', [fa]), /sin_acceso/); await falla(como(beto, "select public.invitar($1,'beto@finca.mx','admin') r", [fa]), /sin_acceso/); await falla(como(beto, "select public.quitar_del_equipo($1,'ana@finca.co') r", [fa]), /sin_acceso/); });
await ok('nadie toca las tablas directamente', async () => { for (const u of [ana, null]) for (const t of ['fincas', 'miembros', 'invitaciones', 'registros']) for (const q of [`select 1 r from public.${t}`, `delete from public.${t}`]) await falla(como(u, q), /permission denied/); });
await ok('sin sesión no se llama a ninguna función, y las internas nadie', async () => { for (const q of ['public.mi_cuenta()', "public.crear_finca('x')", `public.traer('${fa}',0)`]) await falla(como(null, `select ${q} r`), /permission denied/); for (const q of ['public._correo()', `public._rol('${fa}')`, "public._puede('dueno','ventas',true)"]) await falla(como(ana, `select ${q} r`), /permission denied/); });
await ok('invitación: solo la ve y la acepta ese correo, confirmado', async () => {
  await como(ana, "select public.invitar($1,' Caro@Finca.co ','capataz') r", [fa]); await como(ana, "select public.invitar($1,'dani@finca.co','admin') r", [fa]); await como(ana, "select public.invitar($1,'eli@finca.co','admin') r", [fa]);
  assert.equal((await como(caro, 'select public.mi_cuenta() r')).invitaciones[0].nombre, 'Finca Ana'); await falla(trae(caro, fa), /sin_acceso/);
  await falla(como(beto, 'select public.responder_invitacion($1,true) r', [fa]), /sin_invitacion/); await falla(como(dani, 'select public.responder_invitacion($1,true) r', [fa]), /sin_invitacion/);
  await como(caro, 'select public.responder_invitacion($1,true) r', [fa]); await como(adm, 'select public.responder_invitacion($1,true) r', [fa]);
});
await ok('el capataz no recibe ventas ni gastos, no los escribe y no invita', async () => { assert.deepEqual((await trae(caro, fa)).filas.map(f => f.c), ['labores']); for (const x of ['ventas', 'gastos', 'clientes', 'cuarteles', 'personas', 'ajustes']) await falla(guarda(caro, fa, 1, [{ c: 'labores', i: 9, d: {} }, { c: x, i: 9, d: {} }]), /sin_permiso/); assert.equal((await trae(ana, fa)).version, 1); assert.equal((await guarda(caro, fa, 1, [{ c: 'labores', i: 9, d: {} }])).version, 2); await falla(como(caro, "select public.invitar($1,'x@y.co','admin') r", [fa]), /solo_dueno/); });
await ok('el administrador ve todo y tampoco maneja el equipo', async () => { assert.equal((await trae(adm, fa)).filas.length, 4); await falla(como(adm, 'select public.equipo($1) r', [fa]), /solo_dueno/); });
await ok('quien guarda con una versión vieja no pisa nada', async () => { assert.deepEqual(await guarda(ana, fa, 1, [{ c: 'ventas', i: 1, d: null }]), { conflicto: true, version: 2 }); assert.equal((await trae(ana, fa)).filas.find(f => f.c === 'ventas').d.total, 9); });
await ok('dos guardados al mismo tiempo: entra uno solo', async () => { const c2 = new pg.Client(url); await c2.connect(); const r = await Promise.all([guarda(ana, fa, 2, [{ c: 'gastos', i: 50, d: {} }]), guarda(adm, fa, 2, [{ c: 'gastos', i: 51, d: {} }], c2)]); await c2.end(); assert.deepEqual(r.map(x => x.conflicto).sort(), [false, true]); });
await ok('los borrados llegan a los demás equipos', async () => { await guarda(ana, fa, 3, [{ c: 'labores', i: 9, d: null }]); assert.deepEqual((await trae(caro, fa, 3)).filas, [{ c: 'labores', i: 9, d: null }]); });
await ok('datos inválidos se rechazan enteros', async () => { for (const l of [[], [{ c: 'ventas', i: 1, d: 'x' }], [{ c: 'ventas', i: 1 }], [{ c: 'ventas', i: -1, d: {} }], [{ c: 'otra', i: 1, d: {} }], [{ i: 1, d: {} }]]) await falla(guarda(ana, fa, 4, l), /invalidos|sin_permiso|check/); await falla(guarda(ana, fa, 4, [{ c: 'ventas', i: 8, d: { x: Array.from({ length: 9000 }, () => Math.random().toString(36)).join('') } }]), /muy_grande/); assert.equal((await trae(ana, fa)).version, 4); });
await ok('quitar a alguien le corta el acceso; al dueño no se le puede quitar', async () => { await como(ana, "select public.quitar_del_equipo($1,'caro@finca.co') r", [fa]); await falla(trae(caro, fa), /sin_acceso/); await como(ana, "select public.quitar_del_equipo($1,'ana@finca.co') r", [fa]); assert.equal((await trae(ana, fa)).rol, 'dueno'); await falla(como(ana, "select public.invitar($1,'ana@finca.co','capataz') r", [fa]), /es_dueno/); });
await ok('una finca por dueño, y renombrar en ajustes cambia el nombre', async () => { await falla(como(ana, "select public.crear_finca('Otra') r"), /ya_tiene_finca/); await guarda(ana, fa, 4, [{ c: 'ajustes', i: 1, d: { fundo: 'La Nueva' } }]); assert.equal((await trae(ana, fa)).nombre, 'La Nueva'); });
await c.end(); console.log(`${n} pruebas del servidor, todas bien`);
