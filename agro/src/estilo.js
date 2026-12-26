// Recargar sin HTML crudo: muestra la página con el estilo ya calculado y recién ahí permite transiciones.
const html = document.documentElement;
html.classList.add('com-estilo');
void document.body.offsetHeight;
html.classList.add('assentou');
