// El panel del hero: monta el gráfico (barras en HTML), la burbuja en hover/toque, el selector de período y el estado
// vivo (la cosecha que entra y el cuartel que cumple su carencia). Datos de demostración: Fundo Los Aromos, diciembre,
// hoy = día 22. Los números cierran: "Cosecha del mes" = suma de ENT hasta hoy; "En bodega" = 1.500 kg de saldo
// inicial + cosechado - despachado.
import { reduzido } from './movimiento.js';
import { ent, kg, conta } from './numeros.js';

const HOJE = 22;
const DIAS = ['mar', 'mié', 'jue', 'vie', 'sáb', 'dom', 'lun']; // el 1 de diciembre de 2026 es martes
const ENT = [2860, 3120, 2940, 3380, 4380, 980, 2710, 2930, 3050, 3180, 3420, 4520, 1040, 2780, 2990, 3160, 3280, 3510, 4610, 1120, 3010, 3480,
  3350, 3900, 420, 3600, 1050, 2950, 3150, 3400, 2600];
const SAI = [2400, 2950, 2800, 3100, 3900, 1500, 2650, 2800, 2900, 3050, 3300, 4100, 1650, 2700, 2850, 3050, 3100, 3350, 4200, 1700, 2800, 2950,
  3200, 3800, 900, 3300, 1500, 2800, 3000, 3200, 2500];
const SEMANAS = { rot: ['oct', 'nov', 'dic'], e: [11800, 12600, 13900, 14700, 15200, 16800, 17500, 18100, 19400, 20300, 21200, 21800, 20600], s: [11200, 12100, 13300, 14300, 14900, 16100, 17000, 17800, 18700, 19900, 20600, 21300, 20100], hoje: 11 };
const MESES = { rot: ['ene', 'abr', 'jul', 'oct', 'dic'], nomes: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], e: [88200, 91400, 84300, 62600, 38100, 21300, 17400, 22800, 35100, 53700, 73600, 90950], s: [86800, 89900, 83100, 63800, 38900, 21100, 17600, 22100, 34400, 52600, 72100, 88050], hoje: 11 };

export function painel() {
  const app = document.querySelector('[data-app]');
  if (!app) return {};
  const grafico = app.querySelector('[data-grafico]');
  const area = app.querySelector('[data-barras]');
  const eixo = app.querySelector('[data-eixo]');
  const dica = app.querySelector('[data-dica]');
  const seg = app.querySelector('[data-seg]');
  const val = k => app.querySelector(`[data-valor="${k}"]`);
  const nota = k => app.querySelector(`[data-nota="${k}"]`);
  const pixLinha = app.querySelector('[data-pix-linha]');
  const recebido = app.querySelector('[data-recebido]');
  const contaHoje = app.querySelector('[data-conta-hoje]');
  const estado = contaHoje.querySelector('[data-estado]');
  const estadoTxt = contaHoje.querySelector('[data-estado-txt]');
  const aviso = app.querySelector('[data-aviso]');
  const sino = app.querySelector('[data-sino]');
  const movimento = !reduzido();

  // ---------- gráfico ----------
  let serie = null;
  let pixEntrou = !movimento;
  let pagou = !movimento;

  function dados(periodo) {
    if (periodo === '90') return { ...SEMANAS, n: 13, max: [24000, 24000], nome: i => `Semana ${i + 1}`, prev: i => i > SEMANAS.hoje };
    if (periodo === '12') return { ...MESES, n: 12, max: [100000, 100000], nome: i => MESES.nomes[i], prev: () => false };
    const e = ENT.slice(), s = SAI.slice();
    if (!pixEntrou) e[HOJE - 1] -= 1250;
    return { e, s, n: 31, hoje: HOJE - 1, max: [5000, 5000], rot: null, nome: i => `${DIAS[i % 7]}, ${i + 1} dic`, prev: i => i > HOJE - 1 };
  }

  function monta(periodo, crescer) {
    serie = dados(periodo);
    area.style.setProperty('--vao', serie.n > 20 ? (area.clientWidth < 420 ? '3px' : '5px') : '10px');
    area.innerHTML = '';
    for (let i = 0; i < serie.n; i++) {
      const d = document.createElement('div');
      d.className = 'dia' + (serie.prev(i) ? ' is-prev' : '') + (i === serie.hoje ? ' is-hoje' : '');
      if (i === serie.hoje && periodo === '30' && !pagou) d.classList.add('is-saida-prevista');
      d.innerHTML = '<i class="dia__e"></i><i class="dia__s"></i>';
      d.style.setProperty('--d', `${crescer ? i * 16 : 0}ms`);
      area.append(d);
    }
    // eixo
    eixo.innerHTML = '';
    const marcas = periodo === '30' ? [[0, '1 dic'], [7, '8'], [14, '15'], [21, '22'], [30, '31 dic']]
      : serie.rot.map((r, k) => [Math.round((k * (serie.n - 1)) / (serie.rot.length - 1)), r]);
    for (const [i, r] of marcas) {
      const s = document.createElement('span');
      s.textContent = r;
      s.style.left = `${((i + 0.5) / serie.n) * 100}%`;
      eixo.append(s);
    }
    eixo.firstChild.style.left = '0%';
    eixo.lastChild.style.left = '100%';
    const aplica = () => alturas();
    if (crescer && movimento) requestAnimationFrame(() => requestAnimationFrame(aplica));
    else aplica();
  }

  function alturas() {
    const h = area.clientHeight;
    [...area.children].forEach((d, i) => {
      const e = Math.min(1, serie.e[i] / serie.max[0]);
      const s = Math.min(1, serie.s[i] / serie.max[1]);
      d.style.setProperty('--e', `${(e * 100).toFixed(1)}%`);
      d.style.setProperty('--s', `${(s * 100).toFixed(1)}%`);
      if (i === serie.hoje) d.style.setProperty('--e-px', `${(e * h * 0.66).toFixed(1)}px`);
    });
  }

  // selector de período: el fondo blanco se desliza hasta la pestaña
  function moveFundo() {
    const b = seg.querySelector('[aria-selected="true"]');
    seg.style.setProperty('--x', `${b.offsetLeft}px`);
    seg.style.setProperty('--w', `${b.offsetWidth}px`);
  }
  seg.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('aria-selected') === 'true') return;
    seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    moveFundo();
    escondeDica();
    monta(b.dataset.periodo, true);
  });

  // burbuja: sigue la barra bajo el puntero (mouse) o la tocada (dedo)
  let foco = -1;
  function mostraDica(i) {
    if (i === foco) return;
    foco = i;
    const cols = [...area.children];
    cols.forEach((c, k) => c.classList.toggle('is-foco', k === i));
    grafico.classList.add('is-foco');
    const prev = serie.prev(i);
    dica.innerHTML = `<b>${serie.nome(i)}${prev ? ' · previsto' : ''}</b><span>Cosecha <i>${kg(serie.e[i])}</i></span><span>Despacho <i>${kg(serie.s[i])}</i></span>`;
    const c = cols[i];
    const gx = c.offsetLeft + c.offsetWidth / 2;
    const w = dica.offsetWidth || 150;
    const x = Math.max(0, Math.min(grafico.clientWidth - w, gx - w / 2));
    const topoBarra = area.offsetTop + area.clientHeight * 0.66 * (1 - Math.min(1, serie.e[i] / serie.max[0]));
    const y = Math.max(-8, topoBarra - (dica.offsetHeight || 70) - 10);
    dica.style.setProperty('--dx', `${x}px`);
    dica.style.setProperty('--dy', `${y}px`);
    dica.classList.add('is-on');
  }
  function escondeDica() {
    foco = -1;
    dica.classList.remove('is-on');
    grafico.classList.remove('is-foco');
    area.querySelectorAll('.is-foco').forEach(c => c.classList.remove('is-foco'));
  }
  const indice = x => {
    const r = area.getBoundingClientRect();
    return Math.max(0, Math.min(serie.n - 1, Math.floor(((x - r.left) / r.width) * serie.n)));
  };
  area.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || document.documentElement.classList.contains('is-scrolling')) return;
    mostraDica(indice(e.clientX));
  });
  area.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') escondeDica(); });
  area.addEventListener('click', e => {
    const i = indice(e.clientX);
    if (i === foco) escondeDica(); else mostraDica(i);
  });
  addEventListener('scroll', () => { if (foco >= 0 && matchMedia('(hover: none)').matches) escondeDica(); }, { passive: true });

  // ---------- estado de antes (el HTML trae el estado final) ----------
  if (movimento) {
    val('saldo').textContent = kg(65200);
    val('receber').textContent = kg(2900);
    val('pagar').textContent = '3';
    nota('saldo').innerHTML = '<em>+ 2.230</em> hoy';
    nota('receber').textContent = '5 lotes';
        pixLinha.classList.add('is-recolhida');
    recebido.textContent = kg(2230);
    estado.className = 'estado estado--hoje';
    estadoTxt.textContent = 'Libera hoy';
  } else {
    sino.classList.add('is-on');
  }
  monta('30', movimento);
  moveFundo();
  addEventListener('resize', () => { moveFundo(); alturas(); }, { passive: true });
  document.fonts?.ready.then(moveFundo);

  // la tarjeta de labores programa el riego: el panel del hero muestra el mismo estado
  const aluguel = app.querySelector('[data-estado-aluguel]');
  if (movimento) aluguel.textContent = 'Por hacer';
  document.addEventListener('campo:agendo', () => { aluguel.textContent = 'Programado'; aluguel.classList.add('estado--agendado'); });
  if (!movimento) aluguel.classList.add('estado--agendado');

  // ---------- estado vivo ----------
  function pix() {
    if (pixEntrou) return;
    pixEntrou = true;
    aviso.classList.add('is-on');
    sino.classList.add('is-on');
    conta(val('saldo'), 65200, 66450);
    conta(val('receber'), 2900, 4150);
    conta(recebido, 2230, 3480);
    nota('saldo').innerHTML = '<em>+ 3.480</em> hoy';
    nota('receber').textContent = '6 lotes';
    pixLinha.classList.add('is-abrindo');
    requestAnimationFrame(() => {
      pixLinha.classList.remove('is-recolhida');
      pixLinha.classList.add('is-acesa');
    });
    // la barra de hoy crece con la cosecha
    if (serie && serie.n === 31) {
      serie = dados('30');
      alturas();
    }
    setTimeout(() => aviso.classList.remove('is-on'), 4200);
    setTimeout(() => pixLinha.classList.remove('is-acesa'), 2600);
  }

  function paga() {
    if (movimento) app.classList.add('is-revelado'); // sin movimiento las colinas no bajan: el "Hoy" queda escondido
    if (pagou) return;
    pagou = true;
    estado.className = 'estado estado--pago is-virando';
    estadoTxt.textContent = 'Liberado';
    contaHoje.classList.add('is-paga');
    conta(val('pagar'), 3, 2, ent);
    area.querySelector('.is-saida-prevista')?.classList.remove('is-saida-prevista');
  }

  return { pix, paga };
}
