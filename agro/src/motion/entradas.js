// Entradas por hito: cuando el tope del elemento pasa de la línea (12% por encima del pie de la pantalla), recibe .is-in
// una sola vez y la transición (duración fija, en el CSS) termina en el estado final. La comprobación es por la posición, en cada
// cuadro de scroll: haciendo scroll muy rápido, un bloque puede cruzar la pantalla entera entre dos cuadros, y un
// IntersectionObserver nunca lo vería cruzar; aquí entra igual (y ya está listo cuando se vuelve).
const pendentes = new Set();      // elementos que esperan la línea
const avisos = new Map();         // elemento → { fracao, fn } para quandoVisivel
let agendado = false;

function confere() {
  agendado = false;
  const h = innerHeight;
  for (const el of pendentes) {
    if (el.getBoundingClientRect().top < h * 0.88) {
      pendentes.delete(el);
      el.classList.add('is-in');
    }
  }
  for (const [el, a] of avisos) {
    if (el.getBoundingClientRect().top < h * a.fracao) {
      avisos.delete(el);
      a.fn();
    }
  }
}
const pede = () => {
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(confere);
};
addEventListener('scroll', pede, { passive: true });
addEventListener('resize', pede, { passive: true });

export function entradas(raiz = document) {
  raiz.querySelectorAll('.entra, .entra-linhas, [data-entra], [data-cartao], .pessoa').forEach(el => {
    if (!el.closest('[data-hero]')) pendentes.add(el);
  });
  pede();
}

/** llama a fn una vez cuando el tope de el pasa de `fracao` de la altura de la pantalla (0.82 = 18% por encima del pie) */
export function quandoVisivel(el, fn, fracao = 0.82) {
  if (!el) return;
  avisos.set(el, { fracao, fn });
  pede();
}
