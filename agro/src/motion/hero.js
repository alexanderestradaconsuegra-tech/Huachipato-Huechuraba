// Hero: posiciona el paisaje para que la cresta pase justo debajo de las tarjetas de saldo y, al hacer scroll,
// hace bajar las colinas hasta que el app aparece entero. La página se desplaza normal (suave con Lenis): el app va
// junto con ella, solo las capas del paisaje tienen parallax (leídas del scrollY en un rAF).
import crista from './crista.json';
import { lenis, reduzido, rolagem } from './rolagem.js';

const DESCE = 0.3;      // cuánto bajan las colinas en la pantalla por px de scroll, en promedio, durante la revelación
const CEU = 0.34;       // el cielo baja despacio dentro de la tarjeta (queda más lejos)
const FAIXA = { desktop: 72, celular: 64 }; // pasto que sobra debajo del app cuando aparece entero

// las pantallas verticales (celular y tablet vertical) usan el paisaje vertical; la misma regla está en los <source> de hero.html
const RETRATO = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');

export function hero({ aoRevelar } = {}) {
  const card = document.querySelector('[data-hero-card]');
  if (!card) return;
  const app = card.querySelector('[data-hero-app]');
  const ceu = card.querySelector('[data-camada="ceu"]');
  const colinas = card.querySelector('[data-camada="colinas"]');
  const prova = card.querySelector('[data-prova]');

  // medidas de layout (offsetTop), no del rectángulo: la entrada del app usa transform
  const topoEm = (el, ate) => { let y = 0; while (el && el !== ate) { y += el.offsetTop; el = el.offsetParent; } return y; };
  let g = null;      // geometría medida
  let atual = 0;     // scroll suavizado
  let revelou = false;

  function medir() {
    const celular = RETRATO.matches;
    const L = crista[celular ? 'celular' : 'desktop'];
    // en desktop la cresta pasa justo debajo de la línea del gráfico (el tope de las barras aparece en el valle entre las colinas);
    // en el celular, justo debajo de las tarjetas de saldo
    const compacto = app.offsetWidth <= 620; // el app cambia de layout por su propio ancho (container query)
    const limite = app.querySelector(compacto ? '.app__metricas' : '.grafico__topo');
    const W = card.clientWidth;
    const appTop = topoEm(app, card);
    const appL = app.offsetLeft, appR = appL + app.offsetWidth;
    const alvo = topoEm(limite, card) + limite.offsetHeight + (compacto ? 10 : 6);
    const R = appTop + app.offsetHeight - alvo + 22;      // cuánto bajan las colinas en relación con el app
    const Sr = R / (1 + DESCE);                            // scroll hasta que el app aparece entero
    const cardH = Math.round(alvo + R + FAIXA[celular ? 'celular' : 'desktop']);

    // caja del paisaje: la cresta más alta en el ancho del app queda en "alvo"; el pasto cubre la tarjeta hasta el final
    let landW = W, caixa;
    for (let i = 0; i < 6; i++) {
      const landH = (landW * L.h) / L.w;
      const left = (W - landW) / 2;
      const x0 = (appL - left) / landW;
      const x1 = (appR - left) / landW;
      let topo = 1;
      L.crista.forEach((c, k) => { const x = k / 40; if (x >= x0 - 0.02 && x <= x1 + 0.02) topo = Math.min(topo, c); });
      const landTop = alvo - topo * landH;
      caixa = { landW, landH, left, landTop };
      const falta = cardH - (landTop + landH);
      if (falta <= 0.5) break;
      landW *= ((landH + falta) / landH) * 1.003;
    }
    g = { ...caixa, celular, Sr, R, cardH };
    const s = card.style;
    s.setProperty('--card-h', `${cardH}px`);
    s.setProperty('--land-w', `${caixa.landW.toFixed(1)}px`);
    s.setProperty('--land-h', `${caixa.landH.toFixed(1)}px`);
    s.setProperty('--land-left', `${caixa.left.toFixed(1)}px`);
    s.setProperty('--land-top', `${caixa.landTop.toFixed(1)}px`);
    s.setProperty('--ceu-ext', L.ext);
    s.setProperty('--ceu-cor', L.cor);
    s.setProperty('--col-top', L.colTop);
    s.setProperty('--col-h', L.colH);
    s.setProperty('--crista', `${alvo.toFixed(1)}px`);
    pinta(true);
  }

  // bajada: rápida al principio, se asienta (en relación con la tarjeta) cuando el app está entero
  const desce = s => {
    const u = Math.min(1, Math.max(0, s / g.Sr));
    return (1 - Math.pow(1 - u, 1.5)) * g.R;
  };

  function pinta(forca) {
    if (!g) return false;
    const alvo = Math.max(0, scrollY);
    // Lenis ya suaviza el scroll; sin él (movimiento reducido), se suaviza aquí
    atual = forca || lenis ? alvo : atual + (alvo - atual) * 0.16;
    if (Math.abs(alvo - atual) < 0.1) atual = alvo;
    const r = reduzido();
    const d = r ? 0 : desce(atual);
    const c = r ? 0 : Math.min(atual, g.cardH) * CEU;
    // sin la capa de las colinas (versión "solo cielo"), el resto sigue igual
    if (colinas) colinas.style.transform = `translate3d(0, ${d.toFixed(2)}px, 0)`;
    if (prova) {
      prova.style.transform = `translate3d(0, ${d.toFixed(2)}px, 0)`;
      prova.classList.toggle('is-longe', alvo > 36);
    }
    ceu.style.transform = `translate3d(0, ${c.toFixed(2)}px, 0)`;
    if (!revelou && atual > g.Sr * 0.72) { revelou = true; aoRevelar?.(); }
    return Math.abs(alvo - atual) > 0.1;
  }

  medir();
  addEventListener('resize', medir, { passive: true });
  document.fonts?.ready.then(medir);
  new ResizeObserver(medir).observe(app);
  rolagem(() => pinta(false));
  if (reduzido()) { revelou = true; aoRevelar?.(); }
}
