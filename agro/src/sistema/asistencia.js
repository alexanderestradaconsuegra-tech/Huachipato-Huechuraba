// Asistencia: quién entró, quién sigue dentro y cuántas horas estuvo. Reglas puras, igual que nucleo.js.
// Una marca es una estadía { persona, cuartel, entra, sale, medio }. entra y sale son 'AAAA-MM-DDTHH:MM:SS' en hora local.
import { ErrorCampo, anotarJornada, busca, hoy, iso, suma, nuevoId } from './nucleo.js';

const exige = (ok, msg) => { if (!ok) throw new ErrorCampo(msg); };
export const REPETIDA = 120;      // segundos: una segunda lectura antes de esto es la misma pasada por el lector
export const TURNO_MAX = 16;      // horas: una entrada más vieja que esto quedó sin salida, no es el mismo turno
export const MEDIOS = ['QR', 'Pulsera', 'A mano'];

export const ahora = (d = new Date()) => `${iso(d)}T${[d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')}`;
const seg = (a, b) => (new Date(b) - new Date(a)) / 1000;
export const horas = (m, fin = ahora()) => Math.max(0, seg(m.entra, m.sale || fin) / 3600);
export const hora = t => (t ? t.slice(11, 16) : '');
export const dia = m => m.entra.slice(0, 10);

const agrupa = (l, f) => l.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) || []), x]), new Map());
const limpio = c => String(c ?? '').trim().toUpperCase();
export function porCodigo(db, codigo) {
  const c = limpio(codigo);
  return c ? db.personas.find(p => limpio(p.codigo) === c || limpio(p.pulsera) === c) || null : null;
}
export const abierta = (db, persona) => db.marcas.findLast(m => m.persona === persona && !m.sale) || null;
/** Entró hace demasiado y nunca marcó la salida */
export const olvidada = (m, t = ahora()) => !m.sale && seg(m.entra, t) > TURNO_MAX * 3600;

/** Una pasada por el lector: si está fuera entra, si está dentro sale. Devuelve { tipo, persona, marca, pendiente } */
export function marcar(db, { codigo, persona, cuartel, medio }, t = ahora()) {
  const p = persona ? busca(db, 'personas', persona) : porCodigo(db, codigo);
  exige(p, persona ? 'Elige a la persona.' : 'Código no registrado. Revisa la credencial o marca a mano.');
  const via = medio || (limpio(p.pulsera) && limpio(p.pulsera) === limpio(codigo) ? 'Pulsera' : 'QR');
  const suyas = db.marcas.filter(m => m.persona === p.id), ultima = suyas.reduce((a, m) => { const x = m.sale || m.entra; return x > a ? x : a; }, '');
  exige(!ultima || ultima <= t, `La última marca de ${p.nombre} es posterior a esta hora. Revisa el reloj del equipo.`);
  exige(!ultima || seg(ultima, t) >= REPETIDA, `${p.nombre} ya marcó hace un momento.`);
  const m = abierta(db, p.id), pendiente = !!m && olvidada(m, t);
  if (m && !pendiente) { m.sale = t; m.medioSale = via; return { tipo: 'salida', persona: p, marca: m, pendiente: false }; }
  exige(busca(db, 'cuarteles', cuartel), 'Elige la parcela donde va a trabajar.');
  const n = { id: nuevoId(db), persona: p.id, cuartel: Number(cuartel), entra: t, sale: '', medio: via, medioSale: '', motivo: '', jornada: false };
  db.marcas.push(n);
  return { tipo: 'entrada', persona: p, marca: n, pendiente };
}

/** Salida puesta por una persona del campo: queda escrito el motivo */
export function corregirSalida(db, { marca, sale, motivo }, t = ahora()) {
  const m = busca(db, 'marcas', marca);
  exige(m, 'Esa marca ya no existe.');
  exige(!m.jornada, 'Ese día ya pasó a jornadas. Anula primero la jornada.');
  const s = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sale || '') ? `${sale}:00` : '';
  exige(s && !Number.isNaN(+new Date(s)), 'Indica la fecha y hora de salida.');
  exige(s > m.entra, 'La salida tiene que ser después de la entrada.');
  exige(s <= t, 'La salida no puede ser en el futuro.');
  exige(seg(m.entra, s) <= 24 * 3600, 'Son más de 24 horas. Revisa la fecha.');
  exige(!db.marcas.some(x => x !== m && x.persona === m.persona && x.entra > m.entra && x.entra < s), 'Se cruza con otra entrada de la misma persona.');
  exige(motivo?.trim(), 'Escribe por qué se corrige.');
  Object.assign(m, { sale: s, medioSale: 'Corregida', motivo: motivo.trim() });
  return m;
}

export const dentro = (db, t = ahora()) => db.marcas.filter(m => !m.sale && !olvidada(m, t));
export const sinSalida = (db, t = ahora()) => db.marcas.filter(m => olvidada(m, t));

/** Qué pasaría al convertir un día de marcas en jornadas. Se cuenta un día por persona, repartido por horas entre parcelas */
export function previaDia(db, fecha) {
  const r = { listas: [], abiertas: [], sinValor: [], yaAnotadas: [], total: 0 };
  const gente = agrupa(db.marcas.filter(m => dia(m) === fecha && !m.jornada), m => m.persona);
  for (const [id, marcas] of gente) {
    const p = busca(db, 'personas', id);
    if (!p) continue;
    if (marcas.some(m => !m.sale)) r.abiertas.push(p);
    else if (db.jornadas.some(j => j.persona === id && j.fecha === fecha)) r.yaAnotadas.push(p);
    else if (!(p.valorDia > 0)) r.sinValor.push(p);
    else { r.listas.push({ persona: p, marcas }); r.total += p.valorDia; }
  }
  return r;
}
export function pasarAJornadas(db, fecha) {
  const { listas } = previaDia(db, fecha);
  exige(listas.length, 'No hay marcas completas para pasar a jornadas.');
  for (const { persona, marcas } of listas) {
    const por = agrupa(marcas, m => m.cuartel), todo = marcas.reduce((s, m) => s + horas(m), 0);
    let queda = 100;                                    // centésimos de día, para que la suma dé exactamente uno
    [...por].forEach(([cuartel, l], i) => {
      const c = i === por.size - 1 ? queda : Math.min(queda, Math.round((l.reduce((s, m) => s + horas(m), 0) / todo) * 100));
      queda -= c;
      if (c > 0) anotarJornada(db, { fecha, persona: persona.id, cuartel, modo: 'día', cant: c / 100, valor: persona.valorDia });
    });
    marcas.forEach(m => { m.jornada = true; });
  }
  return listas.length;
}

/** Lista pegada: una persona por línea, "Nombre; función; valor del día" */
export function leerLista(texto) {
  return String(texto || '').split(/\r?\n/).map(l => l.split(/[;\t]/).map(x => x.trim())).filter(l => l[0])
    .map(([nombre, rol = '', valor = '']) => ({ nombre, rol, valorDia: Number(valor.replace(/[^\d]/g, '')) || 0 }));
}
export const rango = (db, desde, hasta = hoy()) => db.marcas.filter(m => dia(m) >= desde && dia(m) <= hasta).sort((a, b) => b.entra.localeCompare(a.entra) || b.id - a.id);
export const ayer = () => suma(hoy(), -1);
