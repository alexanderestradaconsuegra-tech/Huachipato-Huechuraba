// Datos de ejemplo: una temporada de 90 días, siempre relativa a hoy. Se arma con las mismas reglas del sistema,
// así que nunca hay una cosecha en carencia ni una venta sin lote. El azar tiene semilla fija: sale igual cada vez.
import * as N from './nucleo.js';
import * as A from './asistencia.js';
import { MONEDAS, PAISES } from './pais.js';

export function demo(pais = 'XX', moneda = PAISES[pais].moneda) {
  let s = 20261222;
  const r = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const azar = (a, b) => a + r() * (b - a), uno = l => l[Math.floor(r() * l.length)];
  const intenta = f => { try { return f(); } catch (e) { if (!(e instanceof N.ErrorCampo)) throw e; return null; } };
  const hoy = N.hoy(), d = n => N.suma(hoy, n), db = N.vacia();
  db.demo = true;
  // los montos están escritos en dólares y se llevan a la moneda elegida con dos o tres cifras, como los diría una persona
  const { ref } = MONEDAS[moneda], $ = usd => { const n = usd * ref, p = 10 ** (Math.floor(Math.log10(n)) - 1); return N.monto(db, ref === 1 ? n : Math.round(n / p) * p); };
  db.ajustes = { pais, moneda, fundo: 'Finca Los Aromos', responsable: 'Ana Muñoz', inicio: d(-95), avisoDias: 3 };

  // los permanentes (caña, café, aguacate) se plantaron hace tiempo; los demás son de esta temporada
  const [c1, c2, c3, c4, c5, c6] = [
    ['El Bajo', 'Caña de azúcar', '', 6, -430], ['La Noria', 'Tomate', 'Río Grande', 2.4, -120], ['Los Aromos', 'Café', 'Castillo', 3.2, -1600],
    ['Camino Real', 'Maíz blanco', 'Híbrido', 5.5, -150], ['La Acequia', 'Aguacate', 'Hass', 2, -1750], ['El Samán', 'Arroz', '', 4, -45],
  ].map(([nombre, cultivo, variedad, ha, x]) => N.guardarCuartel(db, { nombre, cultivo, variedad, ha, siembra: d(x) }).id);

  const ins = (nombre, tipo, unidad, costo, min, carencia = 0, reingreso = 0) => { const i = N.guardarInsumo(db, { nombre, tipo, unidad, min, carencia, reingreso }); i.costo = $(costo); i.stock = 1e5; return i.id; };
  // Productos con nombre genérico y plazos de ejemplo: los reales salen de la etiqueta de cada producto.
  const urea = ins('Urea granulada', 'Fertilizante', 'kg', 0.62, 400), npk = ins('Mezcla NPK', 'Fertilizante', 'kg', 0.85, 300), calcio = ins('Nitrato de calcio', 'Fertilizante', 'kg', 0.95, 150);
  const fung = ins('Fungicida cobre', 'Fitosanitario', 'kg', 12, 8, 7, 24), insec = ins('Insecticida orgánico', 'Fitosanitario', 'L', 24, 5, 3, 12), herb = ins('Herbicida selectivo', 'Fitosanitario', 'L', 16, 6, 14, 24);
  const diesel = ins('Diésel', 'Combustible', 'L', 1, 200), cajas = ins('Caja plástica 10 kg', 'Envase', 'un', 0.9, 150);

  const clientes = [['Mercado San Isidro', 'Mercado'], ['Distribuidora El Valle', 'Mayorista'], ['Restaurante La Higuera', 'Restaurante'], ['Cooperativa Tierra Alta', 'Cooperativa'], ['Ingenio La Ceiba', 'Agroindustria'], ['Exportadora Quillay', 'Exportadora']].map(([nombre, tipo]) => N.guardarCliente(db, { nombre, tipo }).id);
  const gente = [['Rosa Catalán', 'Capataz', 22], ['Luis Huenchul', 'Tractorista', 20], ['Marta Olivares', 'Cosecha', 16], ['Pedro Soto', 'Riego', 16], ['Yolanda Reyes', 'Cosecha', 16]].map(([nombre, rol, valorDia]) => N.guardarPersona(db, { nombre, rol, valorDia: $(valorDia) }).id);

  const labor = (dia, cuartel, tipo, x = {}) => intenta(() => N.crearLabor(db, { fecha: d(dia), cuartel, tipo, estado: dia > 0 ? 'programada' : 'hecha', resp: tipo === 'Riego' ? 'Pedro Soto' : 'Luis Huenchul', ...x }));
  const ha = Object.fromEntries(db.cuarteles.map(c => [c.id, c.ha]));
  const desde = { [c1]: -94, [c2]: -92, [c3]: -95, [c4]: -90, [c5]: -89, [c6]: -45 }; // desde cuándo hay registros
  for (const c of [c1, c2, c3, c4, c5, c6]) {
    if (c === c6) labor(desde[c], c, 'Siembra', { insumo: npk, cantidad: Math.round(ha[c] * 90), costoMaq: $(ha[c] * 45) });
    for (let k = desde[c] + 6 + (c % 4); k <= 0; k += 7) labor(k, c, 'Riego', { costoMaq: $(ha[c] * 7) });
    for (let k = desde[c] + 24; k <= -3; k += 30) labor(k, c, 'Fertilización', { insumo: c === c2 || c === c3 ? calcio : urea, cantidad: Math.round(ha[c] * 60), costoMaq: $(30) });
    labor(desde[c] + 16, c, 'Desmalezado', { costoMaq: $(ha[c] * 18), insumo: diesel, cantidad: Math.round(ha[c] * 9) });
  }
  labor(-52, c3, 'Aplicación', { insumo: fung, cantidad: 6.4 }); labor(-18, c3, 'Aplicación', { insumo: fung, cantidad: 6.4, nota: 'Preventivo, sin viento' });
  labor(-41, c2, 'Aplicación', { insumo: insec, cantidad: 2.4 }); labor(-4, c2, 'Aplicación', { insumo: fung, cantidad: 4.8, nota: 'Manchas en hoja, sector norte' });
  labor(-55, c1, 'Aplicación', { insumo: insec, cantidad: 1.8 }); labor(-7, c5, 'Aplicación', { insumo: fung, cantidad: 2.4 }); labor(-3, c6, 'Aplicación', { insumo: herb, cantidad: 6 });
  labor(1, c2, 'Riego', { nota: '4 horas' }); labor(2, c4, 'Fertilización', { insumo: urea, cantidad: 330, costoMaq: $(45), nota: 'Cobertura' });
  labor(4, c3, 'Aplicación', { insumo: insec, cantidad: 3.2 }); labor(6, c6, 'Maquinaria', { costoMaq: $(60), nota: 'Aporca' });

  const cosechas = [[c1, -88, 4, 9000, 15000], [c5, -84, 3, 190, 330], [c3, -64, 2, 70, 150], [c2, -56, 3, 340, 660], [c4, -30, 2, 900, 1700]];
  const precio = { 'Caña de azúcar': 0.035, Aguacate: 1.3, 'Café': 4.2, Tomate: 0.75, 'Maíz blanco': 0.36 };
  const [ingenio, cafe, resto] = [[4], [3, 5], [0, 1, 2]].map(l => l.map(i => clientes[i]));
  for (let k = -88; k <= 0; k++) {
    const dom = new Date(`${d(k)}T12:00`).getDay() === 0;
    if (!dom || k === 0) for (const [c, ini, cada, a, b] of cosechas) if (k >= ini && ((k - ini) % cada === 0 || (k === 0 && c !== c2))) {
      const h = intenta(() => N.cosechar(db, { cuartel: c, fecha: d(k), kg: Math.round(azar(a, b) * (0.75 + 0.35 * Math.min(1, (k - ini) / 35)) / 10) * 10 }));
      if (h) h.hora = 1;
    }
    if (!dom) for (const st of N.stockCultivos(db)) {
      if (st.kg < 60 || r() < 0.35) continue;
      const kg = Math.round((st.kg * azar(0.55, 0.95)) / 10) * 10, p = $(Math.round(precio[st.cultivo] * azar(0.9, 1.1) * 1000) / 1000), credito = r() < 0.38;
      N.vender(db, { cliente: uno(st.cultivo === 'Café' ? cafe : st.cultivo === 'Caña de azúcar' ? ingenio : resto), cultivo: st.cultivo, kg, precio: p, fecha: d(k), pago: credito ? 0 : '', metodo: uno(N.METODOS.slice(0, 3)), entrega: k < 0 ? 'entregado' : 'pendiente' });
    }
    if (k % 6 === 0) for (const e of N.deudas(db, d(k))) if (e.dias > 18 && r() < 0.8) N.abonar(db, e.cliente.id, e.ventas > 2 ? N.monto(db, e.monto * 0.7) : e.monto, 'Transferencia', d(k));
    if (!dom) for (const p of gente) {
      if (r() < 0.14) continue;
      const activos = [c1, c2, c3, c4, c5, c6].filter(c => desde[c] <= k), trato = r() < 0.18;
      N.anotarJornada(db, { fecha: d(k), persona: p, cuartel: uno(activos), modo: trato ? 'trato' : 'día', cant: trato ? Math.round(azar(60, 105)) : 1, valor: trato ? $(0.2) : N.busca(db, 'personas', p).valorDia, pagada: k < -6 });
    }
  }
  db.cosechas.forEach(h => delete h.hora);
  const g = (dia, categoria, detalle, monto, x = {}) => N.guardarGasto(db, { fecha: d(dia), categoria, detalle, monto, ...x });
  for (const k of [-80, -50, -20]) { g(k, 'Arriendo', 'Arriendo de tierra', $(950)); g(k + 6, 'Energía y riego', 'Electricidad del pozo', $(azar(380, 520))); g(k + 9, 'Fletes', 'Flete a mercado', $(azar(240, 390))); }
  g(-33, 'Mantención', 'Correa y filtros del tractor', $(290)); g(-61, 'Servicios', 'Análisis de suelo', $(150), { cuartel: c3 });
  g(-8, 'Mantención', 'Bomba de riego', $(420), { estado: 'por pagar', vence: d(2), cuartel: c2 }); g(-5, 'Energía y riego', 'Electricidad del pozo', $(460), { estado: 'por pagar', vence: d(5) }); g(-2, 'Arriendo', 'Arriendo de tierra', $(950), { estado: 'por pagar', vence: d(12) });
  const queda = { [urea]: 620, [npk]: 340, [calcio]: 90, [fung]: 14.5, [insec]: 3.6, [herb]: 9, [diesel]: 410, [cajas]: 260 };
  for (const i of db.insumos) i.stock = queda[i.id];

  // Asistencia: ayer completo (con un olvido) y hoy hasta la hora actual
  const nombres = ['Camila Rojas', 'Héctor Paredes', 'Nancy Quispe', 'Jorge Millán', 'Silvia Tapia', 'Óscar Huerta', 'Elena Cayupi', 'Raúl Sandoval', 'Patricia Lagos', 'Iván Mamani', 'Gloria Vera', 'Tomás Aravena', 'Ruth Colque', 'Manuel Osses', 'Irma Leiva', 'Claudio Neira', 'Beatriz Pinto', 'Sergio Ancán'];
  const todos = [...gente, ...nombres.map(nombre => N.guardarPersona(db, { nombre, rol: 'Cosecha', valorDia: $(16) }).id)];
  todos.forEach((id, i) => { if (i % 3 === 0) N.busca(db, 'personas', id).pulsera = `04A${(7340033 + i * 91813).toString(16).toUpperCase()}80`; });
  const t0 = A.ahora(), hm = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}:00`;
  for (const k of [-1, 0]) todos.forEach((id, i) => {
    if (r() < 0.1) return;
    const donde = i < 5 ? [c1, c4, c3, c2, c3][i] : [c3, c4, c5][i % 3], p = N.busca(db, 'personas', id), medio = p.pulsera ? 'Pulsera' : 'QR';
    const entra = `${d(k)}T${hm(azar(440, 485))}`, sale = `${d(k)}T${hm(azar(1010, 1075))}`;
    if (entra > t0) return;
    A.marcar(db, { persona: id, cuartel: donde, medio }, entra);
    if (sale <= t0 && !(k === -1 && i === 7)) A.marcar(db, { persona: id, cuartel: donde, medio }, sale);
  });
  return db;
}
