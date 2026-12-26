import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MARCA } from './marca.config.js';

// Una sección por archivo: <!-- @secao hero --> se vuelve el contenido de src/sections/hero.html (vale dentro de las secciones).
// {{nombre}}, {{lema}}... salen de marca.config.js.
const SECCION = /<!--\s*@secao\s+([\w-]+)\s*-->/g;
const incluye = html =>
  html.replace(SECCION, (_, n) => incluye(readFileSync(resolve(import.meta.dirname, `src/sections/${n}.html`), 'utf8')));
const marca = html => html.replace(/\{\{(\w+)\}\}/g, (t, k) => {
  if (!(k in MARCA)) throw new Error(`marca.config.js no define "${k}"`);
  return MARCA[k];
});
const secciones = () => ({
  name: 'secciones',
  transformIndexHtml: { order: 'pre', handler: html => marca(incluye(html)) },
  handleHotUpdate({ file, server }) {
    if (file.includes('/src/sections/') && file.endsWith('.html')) server.ws.send({ type: 'full-reload' });
  },
});

export default defineConfig({
  base: './', // funciona en la raíz de un dominio o en una subcarpeta
  plugins: [secciones()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: { input: { landing: resolve(import.meta.dirname, 'index.html'), sistema: resolve(import.meta.dirname, 'sistema.html') } },
  },
});
