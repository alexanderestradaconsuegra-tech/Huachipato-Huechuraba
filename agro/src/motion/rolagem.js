// Scroll suave con Lenis (la posición sigue siendo el scrollY de la página, sin pin y sin bloqueo) y un bucle
// de rAF solo para todo lo que sigue al scroll (parallax, barra, galería). El bucle duerme cuando nada necesita
// un cuadro nuevo y despierta en el evento de scroll. Con movimiento reducido, el scroll es el nativo.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { reduzido } from './movimiento.js';
export { reduzido };

// los enlaces internos (#precos...) se deslizan con Lenis y respetan el scroll-padding-top del html
export const lenis = reduzido() ? null : new Lenis({ autoRaf: true, anchors: true, lerp: 0.1 });

const quem = new Set();
let vivo = false;

function laco() {
  let mais = false;
  for (const f of quem) mais = f() || mais;
  if (mais) requestAnimationFrame(laco);
  else vivo = false;
}
export function acorda() {
  if (vivo) return;
  vivo = true;
  requestAnimationFrame(laco);
}
/** fn corre en cada cuadro mientras la página se desplaza; devuelve true si todavía está suavizando */
export function rolagem(fn) {
  quem.add(fn);
  acorda();
}

// .is-scrolling: haciendo scroll con el cursor quieto, el hover no se enciende (así se graba la vista previa).
// Sale en el primer movimiento real del mouse (Safari pone movementX en cero, así que compara la posición).
const html = document.documentElement;
let px = -1, py = -1;
addEventListener('scroll', () => { html.classList.add('is-scrolling'); acorda(); }, { passive: true });
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 2 && px >= 0) html.classList.remove('is-scrolling');
  px = e.clientX; py = e.clientY;
}, { passive: true });

// en iOS el :active solo se enciende con un oyente de toque registrado
addEventListener('touchstart', () => {}, { passive: true });
