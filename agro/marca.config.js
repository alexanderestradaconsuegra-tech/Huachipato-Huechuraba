// Todo lo que depende del nombre vive aquí. Cambia este archivo y se actualizan la landing y el sistema.
export const MARCA = {
  nombre: 'Hectiva',
  lema: 'Inteligencia en cada hectárea.',
  descripcion: 'Gestiona tus parcelas, cultivos, trabajadores, costos y cosechas desde una sola plataforma.',
  razon: 'Un sistema de Autix',
  // Lo que se lee en la fila Precio de cada plan
  precioLinea: 'Mensual o anual, según hectáreas',
  precioMedida: 'Se cotiza después de conocer tu operación',
  // Webhook (n8n u otro) que recibe { correo, origen } por POST. Vacío = el formulario no envía nada y lo dice.
  webhookDemo: '',
};

// Servidor de las cuentas. Son datos públicos: van en la página y no abren nada por sí solos, los permisos los pone servidor/001-base.sql.
// Nunca pongas aquí una clave sb_secret_ ni service_role. Vacío = el sistema funciona sin cuentas, solo en el navegador.
export const NUBE = {
  url: 'https://mmlrjsegcltcgwpttecp.supabase.co',
  clave: 'sb_publishable_rXbe9DTgoTWqxHnSzrn2SA_d9anz8_D',
};
