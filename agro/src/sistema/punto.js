// Punto de marcación: la pantalla que queda en el portón. Un lector USB o Bluetooth escribe el código y Enter, igual que un teclado;
// la cámara lee el QR de la credencial. jsQR se descarga solo al encender la cámara.
import * as A from './asistencia.js';
import * as N from './nucleo.js';
import { ent, esc, ico } from './util.js';
import qrcode from 'qrcode-generator';

export function qr(texto) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg class="qr" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="Código QR ${esc(texto)}"><path fill="#fff" d="M-4-4h${n + 8}v${n + 8}h-${n + 8}z"/><path fill="#000" d="${d}"/></svg>`;
}

export function credenciales(db) {
  return `<div class="cab"><div><h1>Credenciales</h1><p>Imprime, recorta y entrega una a cada persona. También sirven dentro de una pulsera plástica</p></div><div class="cab__ac"><a class="b" href="#/asistencia">Volver</a><button type="button" class="b" data-ac="form" data-v="personas">Agregar varias</button><button type="button" class="b b--negro" data-ac="imprime">Imprimir</button></div></div>` +
    (db.personas.length ? `<ul class="creds">${[...db.personas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(p => `<li class="caja">${qr(p.codigo)}<div><b>${esc(p.nombre)}</b><small>${esc(p.rol || 'Sin función')}</small><code class="mono">${esc(p.codigo)}</code>${p.pulsera ? '<small>Tiene pulsera</small>' : ''}<button type="button" class="b" data-ac="form" data-v="persona" data-id="${p.id}">Editar</button></div></li>`).join('')}</ul>` : '<div class="caja vacio"><p>Agrega a las personas y sus credenciales se crean solas.</p><button type="button" class="b b--negro" data-ac="form" data-v="personas">Agregar varias</button></div>');
}

export function marcar(db, ui) {
  if (!db.personas.length || !db.cuarteles.length) return `<div class="cab"><div><h1>Punto de marcación</h1><p>Entrada y salida del personal</p></div></div><div class="caja vacio"><p>${db.cuarteles.length ? 'Primero agrega a las personas.' : 'Primero agrega una parcela.'}</p><button type="button" class="b b--negro" data-ac="form" data-v="${db.cuarteles.length ? 'personas' : 'cuartel'}">Agregar</button></div>`;
  const u = ui.ultima, id = db.cuarteles.some(c => c.id === ui.cuartel) ? ui.cuartel : db.cuarteles[0].id;
  const ult = db.marcas.flatMap(m => [{ t: m.entra, m, q: 'Entrada' }, ...(m.sale ? [{ t: m.sale, m, q: 'Salida' }] : [])]).filter(x => x.t.slice(0, 10) === N.hoy()).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 6);
  return `<div class="cab"><div><h1>Punto de marcación</h1><p>La primera pasada marca la entrada y la siguiente, la salida</p></div><div class="cab__ac"><a class="b" href="#/asistencia">Ver asistencia</a><button type="button" class="b" data-ac="form" data-v="marca" data-pre="${id}">Marcar a mano</button></div></div>
<div class="punto"><section class="caja punto__lee"><div class="campo"><label for="p-cuartel">Quienes entran van a</label><select id="p-cuartel" data-destino>${db.cuarteles.map(c => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${esc(c.nombre)}${c.cultivo ? `, ${esc(c.cultivo)}` : ''}</option>`).join('')}</select></div>
<form data-lector><label for="p-codigo">Pasa la pulsera o escribe el código</label><div class="punto__cod"><input id="p-codigo" name="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60" /><button class="b b--negro">Marcar</button></div></form>
<div class="punto__cam" data-cam hidden><video muted playsinline></video></div><button type="button" class="b punto__on" data-ac="camara">${ico('qr')}<span>Leer QR con la cámara</span></button><p class="punto__nota" data-cam-nota role="status"></p></section>
<section class="punto__res ${u ? `punto__res--${u.tono}` : ''}" aria-live="assertive"><span class="punto__que">${u ? esc(u.que) : 'Listo'}</span><b>${u ? esc(u.quien) : 'Esperando una credencial'}</b><small>${u ? esc(u.detalle) : 'El resultado de cada marca aparece aquí'}</small></section>
<section class="caja punto__ult"><header><h2>Últimas marcas</h2><span class="num">${ent(A.dentro(db).length)} dentro</span></header>${ult.length ? `<ul class="mini">${ult.map(x => `<li><span>${esc(N.busca(db, 'personas', x.m.persona)?.nombre || 'Persona borrada')}<small>${esc(N.busca(db, 'cuarteles', x.m.cuartel)?.nombre || '')}</small></span><span class="num">${x.q} ${A.hora(x.t)}</span></li>`).join('')}</ul>` : '<p class="nada">Todavía no hay marcas hoy.</p>'}</section></div>`;
}

// ---------- cámara ----------
let flujo = null, turno = 0;
export const camaraLista = () => !!flujo;
export function apagaCamara() { turno++; flujo?.getTracks().forEach(t => t.stop()); flujo = null; }
/** Enciende la cámara y llama a lee(codigo) por cada QR. El mismo código se ignora mientras siga frente a la cámara */
export async function prendeCamara(lee) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin camara');
  apagaCamara();
  const mio = turno;
  const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
  const { default: jsQR } = await import('jsqr');
  if (mio !== turno) { s.getTracks().forEach(t => t.stop()); return false; }
  flujo = s;
  const v = document.createElement('video'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  v.muted = true; v.playsInline = true; v.srcObject = s; await v.play();
  let ultimo = '', visto = 0;
  const mira = () => {
    if (mio !== turno) return;
    if (v.videoWidth) {
      const k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
      x.drawImage(v, 0, 0, c.width, c.height);
      const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }), t = Date.now();
      if (r?.data) { if (r.data !== ultimo || t - visto > 2500) { ultimo = r.data; visto = t; lee(r.data); } else visto = t; }
    }
    setTimeout(mira, 120);
  };
  mira();
  return true;
}
/** Tras redibujar la pantalla, vuelve a mostrar la imagen que ya estaba corriendo */
export function muestraCamara() {
  const caja = document.querySelector('[data-cam]'); if (!caja) return;
  caja.hidden = !flujo;
  document.querySelector('[data-ac="camara"] span').textContent = flujo ? 'Apagar la cámara' : 'Leer QR con la cámara';
  if (flujo) { const v = caja.querySelector('video'); v.srcObject = flujo; v.play().catch(() => {}); }
}
let audio = null;
export function suena(bien) {
  try {
    audio ??= new AudioContext(); const t = audio.currentTime;
    for (const [i, f] of (bien ? [880] : [260, 200]).entries()) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.12, t + i * 0.16); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.14); o.connect(g).connect(audio.destination); o.start(t + i * 0.16); o.stop(t + i * 0.16 + 0.15); }
  } catch { /* sin sonido */ }
}
