// Pantalla Cuenta: entrar, crear o abrir una finca, equipo y estado de la sincronización
import { MARCA } from '../../marca.config.js';
import { MONEDAS, PAISES } from './pais.js';
import { esc, estado, ico, plural } from './util.js';

export const ROL = { dueno: 'Dueño', admin: 'Administrador', capataz: 'Capataz' };
export const ESTADO = { aldia: ['Guardado', 'bien'], guardando: ['Guardando', 'azul'], sinred: ['Sin conexión', 'ojo'], sesion: ['Vuelve a entrar', 'ojo'], falla: ['Sin sincronizar', 'mal'], entrando: ['Entrando', 'azul'] };
const G = '<svg class="g" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>';
const cab = (t, s) => `<div class="cab"><div><h1>${t}</h1><p>${s}</p></div></div>`;
const google = txt => `<button type="button" class="b b--google" data-ac="entra">${G}${txt}</button>`;
const opciones = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${x.nombre}</option>`).join('');
const invitaciones = l => l.map(i => `<div class="caja"><h2>Invitación a ${esc(i.nombre)}</h2><p class="texto">${esc(i.de)} te invitó como ${ROL[i.rol].toLowerCase()}.</p><div class="fila"><button type="button" class="b b--negro" data-ac="acepta" data-id="${i.id}">Aceptar</button><button type="button" class="b" data-ac="rechaza" data-id="${i.id}">Rechazar</button></div></div>`).join('');
const eligeFinca = (l, actual) => l.length > (actual ? 1 : 0) ? `<div class="caja"><h2>Tus fincas</h2><ul class="equipo">${l.map(f => `<li><span><b>${esc(f.nombre)}</b><small>${ROL[f.rol]}</small></span>${f.id === actual ? estado('Abierta', 'bien') : `<button type="button" class="b" data-ac="abre-finca" data-id="${f.id}">Abrir</button>`}</li>`).join('')}</ul></div>` : '';

function crea(local) {
  const a = local?.ajustes || { fundo: '', pais: 'XX', moneda: 'USD' };
  return `<form class="caja ajustes" data-finca><h2>Crea tu finca</h2><label>Nombre<input name="nombre" value="${esc(local ? a.fundo : '')}" required maxlength="60" autocomplete="organization" /></label><label>País<select name="pais">${opciones(PAISES, a.pais)}</select></label><label>Moneda<select name="moneda">${opciones(MONEDAS, a.moneda)}</select></label>
    ${local ? '<label class="marca-si"><input type="checkbox" name="sube" checked /><span>Subir lo que ya anoté en este navegador</span></label>' : ''}<button class="b b--negro">Crear finca</button></form>`;
}
function equipo(nube) {
  if (nube.rol !== 'dueno') return '';
  const l = nube.equipo;
  return `<div class="caja"><h2>Tu equipo</h2><p class="texto">El administrador ve y anota todo. El capataz anota labores, cosechas, jornadas y asistencia, y no ve ventas, clientes, gastos ni resultados.</p>
    ${l ? `<ul class="equipo">${l.map(p => `<li><span><b>${esc(p.correo)}</b><small>${ROL[p.rol]}</small></span>${p.estado === 'invitado' ? estado('Invitado', 'azul') : ''}${p.rol === 'dueno' ? '' : `<button type="button" class="b" data-ac="quita-equipo" data-id="${esc(p.correo)}" data-v="${p.estado}">Quitar</button>`}</li>`).join('')}</ul>` : '<p class="nada">Cargando el equipo</p>'}
    <form class="invita" data-invita><label>Correo de Google<input name="correo" type="email" required autocomplete="off" /></label><label>Rol<select name="rol"><option value="capataz">Capataz</option><option value="admin">Administrador</option></select></label><button class="b b--negro">Invitar</button></form>
    <p class="pie-nota">No se envía ningún correo. Avísale a la persona que entre aquí con ese correo: la invitación le va a aparecer.</p></div>`;
}
export function cuenta(nube, local) {
  if (nube.estado === 'entrando') return cab('Cuenta', 'Entrando') + '<div class="caja vacio"><p>Buscando tu finca</p></div>';
  if (!nube.usuario && !nube.activa) return cab('Cuenta', `Entra para usar ${MARCA.nombre} con tu equipo`) + `<div class="caja"><h2>Tu finca en todos tus equipos</h2><p class="texto">Con una cuenta, lo que anotas se guarda en el servidor y lo ve tu equipo desde su teléfono. Sin conexión puedes seguir anotando: se sube cuando vuelve la señal.</p>${nube.detalle ? `<p class="franja franja--ojo">${ico('sino')}<span>${esc(nube.detalle)}</span></p>` : ''}<div class="fila">${google('Entrar con Google')}</div></div>`;
  if (!nube.activa) return cab('Cuenta', esc(nube.usuario.correo)) + invitaciones(nube.invitaciones) + eligeFinca(nube.fincas) + (nube.fincas.some(f => f.rol === 'dueno') ? '' : crea(local)) + `<div class="fila"><button type="button" class="b" data-ac="sale">Cerrar sesión</button></div>`;
  const [t, tono] = ESTADO[nube.estado] || ESTADO.guardando, p = nube.pendientes;
  return cab('Cuenta', `${esc(nube.usuario?.correo || 'Sin sesión')} · ${ROL[nube.rol]}`) +
    `<div class="caja"><h2>Sincronización</h2><p class="sinc">${estado(t, tono)}<span>${nube.detalle ? esc(nube.detalle) : p ? '' : 'Este equipo y el servidor tienen lo mismo.'} ${p ? `${plural(p, 'cambio', 'cambios')} por subir. Queda guardado en este equipo.` : ''}</span></p><div class="fila">${nube.estado === 'sesion' ? google('Volver a entrar') : '<button type="button" class="b" data-ac="sincroniza">Sincronizar ahora</button>'}<button type="button" class="b" data-ac="sale">Cerrar sesión</button></div></div>` +
    invitaciones(nube.invitaciones) + eligeFinca(nube.fincas, nube.finca) + equipo(nube);
}
