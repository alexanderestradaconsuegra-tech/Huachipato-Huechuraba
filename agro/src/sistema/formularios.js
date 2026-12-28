// Formularios del sistema: cada uno describe sus campos y qué regla del núcleo ejecuta. main.js los muestra en un <dialog>.
import * as N from './nucleo.js';
import * as A from './asistencia.js';
import { paisDe } from './pais.js';
import { plata, dec, esc, fecha, kg, plural } from './util.js';

const op = l => l.map(o => (Array.isArray(o) ? o : [o, o]));
const cuarteles = db => db.cuarteles.map(c => [c.id, `${c.nombre}${c.cultivo ? `, ${c.cultivo}` : ''}`]);
const hoyF = () => ({ n: 'fecha', t: 'Fecha', tipo: 'date', v: N.hoy() });
const falta = (que, form) => ({ falta: que, form });

// sugerencias: el campo acepta cualquier otro texto
const CULTIVOS = ['Aguacate', 'Ají', 'Ajo', 'Ajonjolí', 'Alfalfa', 'Algodón', 'Almendro', 'Arándano', 'Arroz', 'Arveja', 'Avena', 'Banano', 'Batata', 'Brócoli', 'Cacao', 'Café', 'Calabacín', 'Caña de azúcar', 'Caraota', 'Cebada', 'Cebolla', 'Cereza', 'Choclo', 'Ciruela', 'Durazno', 'Espinaca', 'Fresa', 'Frijol', 'Girasol', 'Guayaba', 'Kiwi', 'Lechuga', 'Lima', 'Limón', 'Maíz', 'Maíz blanco', 'Mandarina', 'Mango', 'Maní', 'Manzana', 'Maracuyá', 'Melón', 'Naranja', 'Nogal', 'Olivo', 'Palma aceitera', 'Palta', 'Papa', 'Papaya', 'Pepino', 'Pera', 'Pimentón', 'Piña', 'Plátano', 'Poroto', 'Quinua', 'Repollo', 'Sandía', 'Sorgo', 'Soya', 'Tabaco', 'Tomate', 'Trigo', 'Uva de mesa', 'Uva vinífera', 'Yuca', 'Zanahoria', 'Zapallo'];

export const FORMS = {
  cuartel: {
    t: d => (d.id ? 'Editar parcela' : 'Nueva parcela'), ok: 'Parcela guardada', tabla: 'cuarteles',
    campos: () => [{ n: 'nombre', t: 'Nombre' }, { n: 'ha', t: 'Hectáreas', tipo: 'num' }, { n: 'cultivo', t: 'Cultivo', lista: CULTIVOS, ay: 'Elige uno o escribe el tuyo. Vacío si está en descanso', op: 1 }, { n: 'variedad', t: 'Variedad', ay: 'Ejemplo: Thompson, Cabernet, Choclero', op: 1 }, { n: 'siembra', t: 'Siembra o plantación', tipo: 'date', op: 1 }],
    hace: N.guardarCuartel,
  },
  labor: {
    t: () => 'Anotar labor', ok: 'Labor anotada', antes: db => !db.cuarteles.length && falta('Primero agrega una parcela.', 'cuartel'),
    campos: (db, p) => [{ n: 'cuartel', t: 'Parcela', sel: cuarteles(db), v: p.pre }, { n: 'tipo', t: 'Labor', sel: op(N.TIPOS_LABOR), v: p.tipo }, { ...hoyF(), t: 'Fecha' }, { n: 'estado', t: '¿Ya se hizo?', sel: [['hecha', 'Sí, ya está hecha'], ['programada', 'No, dejarla programada']] },
      { n: 'insumo', t: 'Insumo', sel: [['', 'Ninguno'], ...db.insumos.map(i => [i.id, `${i.nombre}, quedan ${dec(i.stock)} ${i.unidad}`])], op: 1 }, { n: 'cantidad', t: 'Cantidad usada', tipo: 'num', op: 1 }, { n: 'costoMaq', t: 'Costo de maquinaria', tipo: 'num', op: 1 }, { n: 'resp', t: 'Responsable', lista: db.personas.map(x => x.nombre), op: 1 }, { n: 'nota', t: 'Nota', op: 1, ancho: 1 }],
    vivo: (db, d) => {
      const i = N.busca(db, 'insumos', d.insumo);
      if (d.tipo === 'Aplicación' && !i) return ['ojo', 'Elige el producto para calcular la carencia.'];
      if (d.tipo === 'Aplicación' && i && N.fechaValida(d.fecha)) return i.carencia ? ['ojo', `No se podrá cosechar hasta el ${fecha(N.suma(d.fecha, i.carencia))}. Reingreso en ${i.reingreso} horas.`] : ['ojo', `${esc(i.nombre)} no tiene días de carencia anotados. Revísalo en Bodega.`];
      if (i && Number(d.cantidad) > 0) return Number(d.cantidad) > i.stock && d.estado === 'hecha' ? ['mal', `Quedan solo ${dec(i.stock)} ${esc(i.unidad)}.`] : ['', `Costo del insumo: ${plata(d.cantidad * i.costo)}.`];
    },
    hace: N.crearLabor,
  },
  cosecha: {
    t: () => 'Registrar cosecha', ok: (r) => `Lote ${r.codigo} creado`, antes: db => !db.cuarteles.some(c => c.cultivo) && falta('Primero agrega una parcela con su cultivo.', 'cuartel'),
    campos: (db, p) => [{ n: 'cuartel', t: 'Parcela', sel: db.cuarteles.filter(c => c.cultivo).map(c => [c.id, `${c.nombre}, ${c.cultivo}`]), v: p.pre, ancho: 1 }, { n: 'kg', t: 'Kilos', tipo: 'num' }, hoyF()],
    vivo: (db, d) => { const k = N.fechaValida(d.fecha) && N.carencia(db, d.cuartel, d.fecha); return k?.activa ? ['mal', `En carencia por ${esc(k.insumo)}. Se puede cosechar desde el ${fecha(k.libre)}.`] : ['bien', 'Esta parcela se puede cosechar.']; },
    hace: N.cosechar,
  },
  venta: {
    t: () => 'Nueva venta', ok: r => `Venta ${r.folio} registrada`, antes: db => (!db.clientes.length ? falta('Primero agrega un cliente.', 'cliente') : !N.stockCultivos(db).length && falta('No hay cosecha en bodega para vender.', 'cosecha')),
    campos: db => [{ n: 'cliente', t: 'Cliente', sel: db.clientes.map(c => [c.id, c.nombre]) }, { n: 'cultivo', t: 'Producto', sel: N.stockCultivos(db).map(s => [s.cultivo, `${s.cultivo}, hay ${kg(s.kg)}`]) }, { n: 'kg', t: 'Kilos', tipo: 'num' }, { n: 'precio', t: 'Precio por kilo', tipo: 'num' }, { n: 'pago', t: 'Paga ahora', tipo: 'num', ay: 'Vacío: paga todo. 0: queda debiendo', op: 1 }, { n: 'metodo', t: 'Medio de pago', sel: op(N.METODOS) }, hoyF()],
    vivo: (db, d) => { const h = N.stockCultivos(db).find(s => s.cultivo === d.cultivo), t = d.kg * d.precio; if (d.kg > (h?.kg || 0)) return ['mal', `Hay solo ${kg(h?.kg || 0)} en bodega.`]; return t > 0 ? ['', `Total ${plata(t)}.${d.pago !== '' && d.pago < t ? ` Queda debiendo ${plata(t - d.pago)}.` : ''}`] : null; },
    hace: N.vender,
  },
  abono: {
    t: () => 'Registrar abono', ok: 'Abono registrado',
    campos: (db, p) => { const x = N.deudas(db).find(e => e.cliente.id === Number(p.pre)); return [{ n: 'cliente', tipo: 'hidden', v: p.pre }, { n: 'monto', t: `Monto, debe ${plata(x?.monto || 0)}`, tipo: 'num', v: x?.monto }, { n: 'metodo', t: 'Medio de pago', sel: op(N.METODOS) }]; },
    hace: (db, d) => N.abonar(db, d.cliente, d.monto, d.metodo),
  },
  cliente: { t: d => (d.id ? 'Editar cliente' : 'Nuevo cliente'), ok: 'Cliente guardado', tabla: 'clientes', campos: db => [{ n: 'nombre', t: 'Nombre' }, { n: 'tipo', t: 'Tipo', lista: ['Mayorista', 'Mercado', 'Cooperativa', 'Agroindustria', 'Exportadora', 'Supermercado', 'Restaurante', 'Tienda'], op: 1 }, { n: 'tel', t: 'WhatsApp', tipo: 'tel', ay: `Con código de país${paisDe(db.ajustes).tel ? `: ${paisDe(db.ajustes).tel} ...` : ''}`, op: 1 }], hace: N.guardarCliente },
  insumo: { t: d => (d.id ? 'Editar insumo' : 'Nuevo insumo'), ok: 'Insumo guardado', tabla: 'insumos', campos: () => [{ n: 'nombre', t: 'Nombre' }, { n: 'tipo', t: 'Tipo', sel: op(N.TIPOS_INSUMO) }, { n: 'unidad', t: 'Unidad', lista: ['kg', 'L', 'un', 'saco'] }, { n: 'min', t: 'Stock mínimo', tipo: 'num', op: 1 }, { n: 'carencia', t: 'Carencia (días)', tipo: 'num', ay: 'Según la etiqueta', op: 1 }, { n: 'reingreso', t: 'Reingreso (horas)', tipo: 'num', ay: 'Según la etiqueta', op: 1 }], hace: N.guardarInsumo },
  compra: {
    t: () => 'Compra de insumos', ok: 'Compra registrada', antes: db => !db.insumos.length && falta('Primero agrega el insumo.', 'insumo'),
    campos: db => [{ n: 'insumo', t: 'Insumo', sel: db.insumos.map(i => [i.id, `${i.nombre} (${i.unidad})`]), ancho: 1 }, { n: 'cantidad', t: 'Cantidad', tipo: 'num' }, { n: 'total', t: 'Total de la compra', tipo: 'num' }, hoyF(), { n: 'estado', t: 'Pago', sel: [['pagado', 'Pagada'], ['por pagar', 'Por pagar']] }, { n: 'vence', t: 'Vence', tipo: 'date', op: 1, ay: 'Solo si queda por pagar' }],
    vivo: (db, d) => { const i = N.busca(db, 'insumos', d.insumo); return d.cantidad > 0 && d.total > 0 ? ['', `Sale a ${plata(d.total / d.cantidad)} por ${esc(i.unidad)}.${i.costo ? ` Hoy está en ${plata(i.costo)}.` : ''}`] : null; },
    hace: N.comprarInsumo,
  },
  gasto: { t: () => 'Anotar gasto', ok: 'Gasto anotado', campos: db => [{ n: 'detalle', t: 'En qué se gastó', ancho: 1 }, { n: 'monto', t: 'Monto', tipo: 'num' }, { n: 'categoria', t: 'Categoría', sel: op(N.CATEGORIAS) }, { n: 'cuartel', t: 'Va a', sel: [['', 'Todo el campo, por hectárea'], ...cuarteles(db)], op: 1 }, hoyF(), { n: 'estado', t: 'Pago', sel: [['pagado', 'Pagado'], ['por pagar', 'Por pagar']] }, { n: 'vence', t: 'Vence', tipo: 'date', op: 1, ay: 'Solo si queda por pagar' }], hace: N.guardarGasto },
  persona: { t: d => (d.id ? 'Editar persona' : 'Agregar persona'), ok: 'Persona guardada', tabla: 'personas', campos: () => [{ n: 'nombre', t: 'Nombre' }, { n: 'rol', t: 'Función', lista: ['Capataz', 'Tractorista', 'Riego', 'Cosecha'], op: 1 }, { n: 'valorDia', t: 'Valor del día', tipo: 'num', op: 1 }, { n: 'tel', t: 'Teléfono', tipo: 'tel', op: 1 }, { n: 'pulsera', t: 'Pulsera o tarjeta', ay: 'Pon el cursor aquí y pásala por el lector. El QR se crea solo', op: 1, ancho: 1 }], hace: N.guardarPersona },
  personas: {
    t: () => 'Agregar varias personas', ok: r => `${plural(r, 'persona agregada', 'personas agregadas')}`,
    campos: () => [{ n: 'lista', t: 'Una persona por línea', tipo: 'texto', ancho: 1, ay: 'Nombre; función; valor del día. También puedes pegar tres columnas desde Excel' }],
    vivo: (db, d) => { const l = A.leerLista(d.lista); return l.length ? ['', `${plural(l.length, 'persona', 'personas')}. ${l.filter(x => !x.valorDia).length ? `${l.filter(x => !x.valorDia).length} sin valor del día.` : ''}`] : null; },
    hace: (db, d) => { const l = A.leerLista(d.lista); if (!l.length) throw new N.ErrorCampo('Escribe al menos un nombre.'); l.forEach(x => N.guardarPersona(db, x)); return l.length; },
  },
  marca: {
    t: () => 'Marcar a mano', ok: r => `${r.tipo === 'entrada' ? 'Entrada' : 'Salida'} de ${r.persona.nombre}`, antes: db => (!db.personas.length ? falta('Primero agrega a la persona.', 'persona') : !db.cuarteles.length && falta('Primero agrega una parcela.', 'cuartel')),
    campos: (db, p) => [{ n: 'persona', t: 'Persona', sel: [...db.personas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(x => [x.id, x.nombre]) }, { n: 'cuartel', t: 'Parcela', sel: cuarteles(db), v: p.pre }],
    vivo: (db, d) => { const m = A.abierta(db, Number(d.persona)); return m && !A.olvidada(m) ? ['', `Entró a las ${A.hora(m.entra)}. Se marcará su salida ahora.`] : ['', 'Se marcará su entrada ahora.']; },
    hace: (db, d) => A.marcar(db, { persona: Number(d.persona), cuartel: d.cuartel, medio: 'A mano' }),
  },
  salida: {
    t: () => 'Anotar la salida', ok: 'Salida corregida',
    campos: (db, p) => { const m = N.busca(db, 'marcas', p.pre); return [{ n: 'marca', tipo: 'hidden', v: p.pre }, { n: 'sale', t: 'Fecha y hora de salida', tipo: 'datetime-local', v: m ? m.entra.slice(0, 16) : '', ay: 'Parte en la hora de entrada: cámbiala', ancho: 1 }, { n: 'motivo', t: 'Motivo', lista: ['Olvidó marcar', 'Lector sin batería', 'Perdió la credencial'], ancho: 1 }]; },
    vivo: (db, d) => { const m = N.busca(db, 'marcas', d.marca); return m ? ['', `${esc(N.busca(db, 'personas', m.persona)?.nombre)} entró el ${fecha(A.dia(m))} a las ${A.hora(m.entra)}.`] : null; },
    hace: A.corregirSalida,
  },
  jornada: {
    t: () => 'Anotar jornada', ok: 'Jornada anotada', antes: db => (!db.personas.length ? falta('Primero agrega a la persona.', 'persona') : !db.cuarteles.length && falta('Primero agrega una parcela.', 'cuartel')),
    campos: db => [{ n: 'persona', t: 'Persona', sel: db.personas.map(p => [p.id, p.nombre]) }, { n: 'cuartel', t: 'Parcela', sel: cuarteles(db) }, { n: 'modo', t: 'Modo', sel: [['día', 'Por día'], ['trato', 'A destajo']] }, { n: 'cant', t: 'Días o unidades', tipo: 'num', v: 1 }, { n: 'valor', t: 'Valor de cada uno', tipo: 'num', v: db.personas[0]?.valorDia || '' }, hoyF()],
    cambia: (db, d, campo) => (campo === 'persona' || campo === 'modo') && d.modo === 'día' ? { valor: N.busca(db, 'personas', d.persona)?.valorDia || '' } : campo === 'modo' ? { valor: '' } : null,
    vivo: (db, d) => (d.cant * d.valor > 0 ? ['', `Total ${plata(d.cant * d.valor)}.`] : null), hace: N.anotarJornada,
  },
};

export function pinta(db, nombre, p = {}) {
  const f = FORMS[nombre], x = p.id && f.tabla ? N.busca(db, f.tabla, p.id) : null;
  const campos = f.campos(db, p).map(c => {
    const v = x ? x[c.n] ?? '' : c.v ?? '', id = `c-${c.n}`, req = c.op ? '' : 'required', ay = c.ay ? `aria-describedby="${id}-ay"` : '';
    if (c.tipo === 'hidden') return `<input type="hidden" name="${c.n}" value="${esc(v)}" />`;
    const ctl = c.tipo === 'texto' ? `<textarea id="${id}" name="${c.n}" rows="8" ${req} ${ay}>${esc(v)}</textarea>` : c.sel ? `<select id="${id}" name="${c.n}" ${ay}>${c.sel.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
      : `<input id="${id}" name="${c.n}" value="${esc(v)}" ${req} ${ay} autocomplete="off" ${c.tipo === 'num' ? 'type="number" inputmode="decimal" min="0" step="any"' : `type="${c.tipo || 'text'}" maxlength="120"`} ${c.lista ? `list="${id}-l"` : ''} />${c.lista ? `<datalist id="${id}-l">${c.lista.map(o => `<option value="${esc(o)}"></option>`).join('')}</datalist>` : ''}`;
    return `<div class="campo ${c.ancho ? 'campo--ancho' : ''}"><label for="${id}">${esc(c.t)}${c.op ? ' <span>opcional</span>' : ''}</label>${ctl}${c.ay ? `<small id="${id}-ay">${esc(c.ay)}</small>` : ''}</div>`;
  }).join('');
  return `<form method="dialog" data-form="${nombre}" novalidate><header><h2 id="dlg-t">${f.t(p)}</h2><button type="button" class="b b--ico" data-ac="cierra" aria-label="Cerrar">✕</button></header><div class="campos">${x ? `<input type="hidden" name="id" value="${x.id}" />` : ''}${campos}</div><p class="vivo" data-vivo aria-live="polite"></p><p class="error" data-error role="alert"></p><footer><button type="button" class="b" data-ac="cierra">Cancelar</button><button type="submit" class="b b--negro">Guardar</button></footer></form>`;
}
export { plural };
