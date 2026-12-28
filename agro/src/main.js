import '@fontsource-variable/newsreader/standard.css';
import '@fontsource-variable/newsreader/standard-italic.css';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/geist-mono/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './sections/nav.css';
import './sections/hero.css';
import './sections/app.css';
import './sections/manha.css';
import './sections/produto.css';
import './sections/modulos.css';
import './sections/para-quem.css';
import './sections/banco.css';
import './sections/seguranca.css';
import './sections/planes.css';
import './sections/fecho.css';
import './estilo.js';
import { reduzido } from './motion/rolagem.js';
import { entradas } from './motion/entradas.js';
import { hero } from './motion/hero.js';
import { painel } from './motion/painel.js';
import { widgets } from './motion/widgets.js';
import { barra, cultivos, formulario, menu, nav, nombreGigante, sombra } from './motion/sitio.js';

const vivo = painel();
let pronto = false, porRevelar = false;
hero({ aoRevelar: () => { if (pronto) vivo.paga?.(); else porRevelar = true; } });
nav(); menu(); sombra(); widgets(); cultivos(); nombreGigante(); barra(); formulario();
entradas();

// El hero entra cuando sus imágenes están decodificadas y las fuentes cargadas (con tope, por si algo falla).
const seccion = document.querySelector('[data-hero]');
const imgs = [...seccion.querySelectorAll('img')].map(i => i.decode().catch(() => {}));
Promise.race([Promise.all([...imgs, document.fonts.ready]), new Promise(r => setTimeout(r, 4000))]).then(() => {
  seccion.classList.add('is-pronto');
  document.querySelector('[data-hero-titulo]').classList.add('is-in');
  if (reduzido()) return;
  setTimeout(() => { vivo.pix?.(); pronto = true; if (porRevelar) setTimeout(() => vivo.paga?.(), 900); }, 1900);
});
