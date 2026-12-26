// Preferencia de movimiento reducido. Vive aparte para que el sistema la use sin cargar Lenis.
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reduzido = () => mq.matches;
