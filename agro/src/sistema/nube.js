// Cuenta y sincronización. Se trabaja siempre sobre la copia de este equipo; los cambios suben cuando hay conexión.
// La biblioteca de Supabase se descarga solo si hay sesión o se va a entrar: el ejemplo no la necesita.
import { NUBE } from '../../marca.config.js';
import { aBase, aDb, aplica, cambios, junta, puedeEscribir } from './fusion.js';
import { alDia, vacia } from './nucleo.js';

const CLAVE = 'campo:nube', SESION = 'campo:sesion', TANDA = 2000;
export const hayNube = () => !!(NUBE.url && NUBE.clave);
const conSesion = () => { try { return !!localStorage.getItem(SESION); } catch { return false; } };
const vuelve = () => /[?&](code|error)=/.test(location.search);

const FALLAS = {
  sin_acceso: 'Ya no tienes acceso a esta finca.', solo_dueno: 'Solo el dueño puede cambiar el equipo.', correo_invalido: 'Revisa el correo.', es_dueno: 'Ese correo es el del dueño.',
  ya_tiene_finca: 'Esta cuenta ya tiene su finca.', sin_invitacion: 'Esa invitación ya no está disponible.', demasiadas_invitaciones: 'Hay demasiadas invitaciones pendientes.', nombre_invalido: 'Escribe el nombre de la finca, hasta 60 letras.',
  registro_muy_grande: 'Un registro es demasiado grande para guardarlo.', sin_permiso: 'Tu rol no permite ese cambio.',
};
class ErrorNube extends Error { constructor(tipo, msg) { super(msg); this.tipo = tipo; } }

/** app: { lee, pon, dibuja, avisa } conecta con main.js */
export function creaNube(app) {
  let sb = null, cargando = null, copia = null, reloj = 0, ocupado = null, otraVez = false;
  const n = {
    estado: 'local', // local | entrando | sinFinca | aldia | guardando | sinred | sesion | falla
    usuario: null, fincas: [], invitaciones: [], equipo: null, detalle: '',
    get activa() { return !!copia; }, get rol() { return copia?.rol || null; }, get finca() { return copia?.finca || null; },
    get pendientes() { return copia ? cambios(copia.base, app.lee()).length : 0; },
  };
  const pon = (estado, detalle = '') => { if (n.estado === estado && n.detalle === detalle) return; n.estado = estado; n.detalle = detalle; app.dibuja(); };

  // ---------- copia de este equipo ----------
  const escribe = () => { localStorage.setItem(CLAVE, JSON.stringify({ ...copia, base: [...copia.base.values()], db: app.lee() })); };
  function leeCopia() {
    try { const c = JSON.parse(localStorage.getItem(CLAVE)); if (!c?.finca || !alDia(c.db)?.nube) return null; const { db, ...x } = c; return { x: { ...x, base: aBase(c.base) }, db }; } catch { return null; }
  }
  /** la base guardada en este equipo si había una cuenta abierta, o null */
  n.abreCopia = () => { const c = hayNube() && leeCopia(); if (!c) return null; copia = c.x; return c.db; };
  n.guarda = () => { escribe(); clearTimeout(reloj); reloj = setTimeout(n.sincroniza, 700); };
  const olvida = () => { copia = null; n.equipo = null; localStorage.removeItem(CLAVE); app.pon(null); };

  // ---------- servidor ----------
  function cliente() {
    cargando ||= import('@supabase/supabase-js').then(({ createClient }) => {
      sb = createClient(NUBE.url, NUBE.clave, { auth: { storageKey: SESION, flowType: 'pkce', detectSessionInUrl: true } });
      sb.auth.onAuthStateChange((ev, s) => { n.usuario = s?.user ? { id: s.user.id, correo: s.user.email } : null; });
      return sb;
    }).catch(e => { cargando = null; throw new ErrorNube('red', 'No se pudo conectar. Revisa la conexión.', e); });
    return cargando;
  }
  async function llama(fn, args) {
    await cliente();
    const { data: { session } } = await sb.auth.getSession();
    if (session) n.usuario = { id: session.user.id, correo: session.user.email };
    if (!session) throw conSesion() ? new ErrorNube('red', 'No se pudo conectar. Revisa la conexión.') : new ErrorNube('sesion', 'Tu sesión se cerró. Vuelve a entrar.');
    const { data, error, status } = await sb.rpc(fn, args);
    if (!error) return data;
    if (FALLAS[error.message]) throw new ErrorNube(error.message, FALLAS[error.message]);
    if (status === 401 || error.message === 'sin_sesion') throw new ErrorNube('sesion', 'Tu sesión se cerró. Vuelve a entrar.');
    if (!status || status >= 500) throw new ErrorNube('red', 'No se pudo conectar. Revisa la conexión.');
    console.error(error);
    throw new ErrorNube('falla', status === 404 ? 'Falta preparar el servidor: corre servidor/001-base.sql en Supabase.' : 'El servidor no aceptó el pedido.');
  }

  // ---------- sincronizar ----------
  async function vuelta() {
    for (let i = 0; i < 40; i++) {
      const t = await llama('traer', { p_finca: copia.finca, p_desde: copia.version });
      if (t.rol !== copia.rol) { // cambió el rol: cambia lo que puede ver, se baja todo de nuevo
        const todo = await llama('traer', { p_finca: copia.finca, p_desde: 0 });
        Object.assign(copia, { rol: todo.rol, version: todo.version, base: aplica(new Map(), todo.filas) });
        app.pon(aDb(copia.base, { sec: app.lee().sec, panel: app.lee().panel, nube: true })); escribe();
        app.avisa('Cambió tu rol en la finca.'); continue;
      }
      const antes = app.lee(), r = junta(copia.base, antes, t.filas);
      copia.base = r.base; copia.version = t.version;
      if (r.db !== antes) { app.pon(r.db); escribe(); app.dibuja(); }
      if (r.avisos.length) app.avisa(r.avisos.join(' '), true);
      const l = cambios(copia.base, app.lee()).filter(f => puedeEscribir(copia.rol, f.c)).slice(0, TANDA);
      if (!l.length) { escribe(); return; }
      pon('guardando');
      const g = await llama('guardar', { p_finca: copia.finca, p_base: copia.version, p_cambios: l });
      if (g.conflicto) continue; // otro equipo guardó primero: se trae y se junta
      copia.version = g.version; copia.base = aplica(copia.base, l); escribe();
    }
    throw new ErrorNube('red', 'Hay mucho movimiento en la finca. Se intenta de nuevo en un momento.');
  }
  n.sincroniza = () => {
    if (!copia) return Promise.resolve();
    if (ocupado) { otraVez = true; return ocupado; }
    const cual = copia;
    ocupado = vuelta().then(() => { n.alSubir?.(); n.alSubir = null; pon('aldia'); }, e => {
      if (cual !== copia) return;
      if (e.tipo === 'sin_acceso') { olvida(); app.avisa(e.message, true); return n.cuenta(); }
      if (!e.tipo) console.error(e);
      pon({ red: 'sinred', sesion: 'sesion' }[e.tipo] || 'falla', e.tipo ? e.message : 'Algo no salió bien al sincronizar.');
    }).finally(() => { ocupado = null; if (otraVez) { otraVez = false; clearTimeout(reloj); reloj = setTimeout(n.sincroniza, 300); } });
    return ocupado;
  };

  // ---------- cuenta ----------
  /** Después de entrar: qué fincas e invitaciones tiene. Con una sola finca, la abre */
  n.cuenta = async () => {
    try {
      const c = await llama('mi_cuenta');
      n.fincas = c.fincas; n.invitaciones = c.invitaciones;
      if (copia && copia.uid !== n.usuario.id) olvida(); // quedó la copia de otra persona
      if (copia) { await n.sincroniza(); n.estado === 'aldia' && app.dibuja(); } else if (c.fincas.length === 1 && !c.invitaciones.length) await n.abre(c.fincas[0].id);
      else { n.estado = ''; pon('sinFinca'); }
    } catch (e) { pon(copia ? { red: 'sinred', sesion: 'sesion' }[e.tipo] || 'falla' : 'local', e.tipo ? e.message : 'Algo no salió bien.'); if (!e.tipo) console.error(e); }
  };
  /** Abre una finca en este equipo. `semilla`: lo que ya estaba anotado aquí y sube si la finca está vacía */
  n.abre = async (id, semilla, sube = !semilla) => {
    const t = await llama('traer', { p_finca: id, p_desde: 0 }), base = aplica(new Map(), t.filas);
    copia = { uid: n.usuario.id, finca: id, rol: t.rol, version: t.version, base };
    const nueva = t.version === 0 && t.rol === 'dueno', propio = nueva && (semilla || app.local());
    const db = propio ? { ...structuredClone(propio), nube: true, demo: false } : aDb(base, { sec: 0, nube: true });
    if (nueva) db.ajustes = { ...db.ajustes, fundo: t.nombre };
    if (propio && sube) n.alSubir = app.sueltaLocal;
    app.pon(db); escribe();
    await n.sincroniza(); app.dibuja();
  };
  n.creaFinca = async ({ nombre, pais, moneda, sube }) => {
    const id = await llama('crear_finca', { p_nombre: nombre }), v = vacia();
    Object.assign(v.ajustes, { fundo: nombre.trim(), pais, moneda });
    const l = sube && app.local();
    await n.abre(id, l ? { ...l, ajustes: { ...l.ajustes, pais, moneda } } : v, !!l);
  };
  n.responde = async (id, si) => { await llama('responder_invitacion', { p_finca: id, p_acepta: si }); n.invitaciones = n.invitaciones.filter(i => i.id !== id); if (si && !copia) await n.abre(id); else await n.cuenta(); };
  n.cambiaFinca = async id => { await n.sincroniza(); if (n.pendientes) throw new ErrorNube('red', 'Hay cambios sin subir. Conéctate antes de cambiar de finca.'); olvida(); await n.abre(id); };
  n.traeEquipo = async () => { n.equipo = await llama('equipo', { p_finca: copia.finca }); app.dibuja(); };
  n.invita = async (correo, rol) => { await llama('invitar', { p_finca: copia.finca, p_correo: correo, p_rol: rol }); await n.traeEquipo(); };
  n.quita = async correo => { await llama('quitar_del_equipo', { p_finca: copia.finca, p_correo: correo }); await n.traeEquipo(); };

  n.entra = async () => {
    let activo;
    try { const r = await fetch(`${NUBE.url}/auth/v1/settings`, { headers: { apikey: NUBE.clave } }); if (!r.ok) throw 0; activo = (await r.json()).external?.google; } catch { throw new ErrorNube('red', 'No se pudo conectar con el servidor de cuentas.'); }
    if (!activo) throw new ErrorNube('falla', 'El ingreso con Google todavía no está activado en el servidor.');
    await cliente();
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
    if (error) throw new ErrorNube('falla', 'No se pudo abrir el ingreso con Google.');
  };
  n.sale = async () => {
    try { await cliente(); await sb.auth.signOut({ scope: 'local' }); } catch { /* sin conexión igual se cierra aquí */ }
    localStorage.removeItem(SESION); n.usuario = null; n.fincas = []; n.invitaciones = []; olvida(); n.estado = ''; pon('local');
  };

  // otra pestaña de este equipo guardó: se toma su copia completa
  addEventListener('storage', e => { if (e.key !== CLAVE) return; const c = e.newValue && leeCopia(); if (c) { copia = c.x; app.pon(c.db); app.dibuja(); } else if (copia && !e.newValue) location.reload(); });
  addEventListener('online', () => n.sincroniza());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) n.sincroniza(); });
  setInterval(() => { if (!document.hidden && copia && n.estado !== 'sesion') n.sincroniza(); }, 30000);

  n.arranca = async () => {
    if (!hayNube() || !(conSesion() || vuelve())) { if (copia) pon('sesion', 'Tu sesión se cerró. Vuelve a entrar.'); return; }
    const error = new URLSearchParams(location.search).get('error'), volvia = vuelve();
    n.estado = ''; pon(copia ? 'guardando' : 'entrando');
    try { await cliente(); await sb.auth.getSession(); } catch (e) { return pon(copia ? 'sinred' : 'local', e.message); }
    if (volvia) { history.replaceState(null, '', location.pathname + (location.hash || '#/cuenta')); if (location.hash !== '#/cuenta') location.hash = '#/cuenta'; }
    if (!n.usuario && !conSesion()) { return pon(copia ? 'sesion' : 'local', error ? 'No se completó el ingreso con Google.' : 'No se pudo entrar. Inténtalo de nuevo.'); }
    await n.cuenta();
  };
  return n;
}
