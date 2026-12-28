// País y moneda. El país define cómo se escriben los números y el prefijo telefónico; la moneda se elige aparte,
// porque en varios países se vende en dólares. Para sumar un país basta con agregar una línea.
// `ref`: unidades de esa moneda por dólar, redondeadas. SOLO sirve para que los datos de ejemplo tengan montos creíbles; no es un tipo de cambio.
export const MONEDAS = {
  USD: { nombre: 'Dólar', simbolo: 'US$', dec: 2, ref: 1 },
  ARS: { nombre: 'Peso argentino', simbolo: '$', dec: 0, ref: 1400 }, BOB: { nombre: 'Boliviano', simbolo: 'Bs ', dec: 2, ref: 7 },
  CLP: { nombre: 'Peso chileno', simbolo: '$', dec: 0, ref: 950 }, COP: { nombre: 'Peso colombiano', simbolo: '$', dec: 0, ref: 4000 },
  CRC: { nombre: 'Colón costarricense', simbolo: '₡', dec: 0, ref: 500 }, DOP: { nombre: 'Peso dominicano', simbolo: 'RD$', dec: 2, ref: 60 },
  GTQ: { nombre: 'Quetzal', simbolo: 'Q', dec: 2, ref: 7.7 }, HNL: { nombre: 'Lempira', simbolo: 'L ', dec: 2, ref: 26 },
  MXN: { nombre: 'Peso mexicano', simbolo: '$', dec: 2, ref: 18 }, NIO: { nombre: 'Córdoba', simbolo: 'C$', dec: 2, ref: 37 },
  PEN: { nombre: 'Sol', simbolo: 'S/ ', dec: 2, ref: 3.6 }, PYG: { nombre: 'Guaraní', simbolo: '₲ ', dec: 0, ref: 7300 },
  UYU: { nombre: 'Peso uruguayo', simbolo: '$', dec: 2, ref: 40 }, VES: { nombre: 'Bolívar', simbolo: 'Bs. ', dec: 2, ref: 300 },
};
export const PAISES = {
  XX: { nombre: 'Latinoamérica (general)', formato: 'es-CO', moneda: 'USD', tel: '' },
  AR: { nombre: 'Argentina', formato: 'es-AR', moneda: 'ARS', tel: '54' }, BO: { nombre: 'Bolivia', formato: 'es-BO', moneda: 'BOB', tel: '591' },
  CL: { nombre: 'Chile', formato: 'es-CL', moneda: 'CLP', tel: '56' }, CO: { nombre: 'Colombia', formato: 'es-CO', moneda: 'COP', tel: '57' },
  CR: { nombre: 'Costa Rica', formato: 'es-CR', moneda: 'CRC', tel: '506' }, EC: { nombre: 'Ecuador', formato: 'es-EC', moneda: 'USD', tel: '593' },
  SV: { nombre: 'El Salvador', formato: 'es-SV', moneda: 'USD', tel: '503' }, GT: { nombre: 'Guatemala', formato: 'es-GT', moneda: 'GTQ', tel: '502' },
  HN: { nombre: 'Honduras', formato: 'es-HN', moneda: 'HNL', tel: '504' }, MX: { nombre: 'México', formato: 'es-MX', moneda: 'MXN', tel: '52' },
  NI: { nombre: 'Nicaragua', formato: 'es-NI', moneda: 'NIO', tel: '505' }, PA: { nombre: 'Panamá', formato: 'es-PA', moneda: 'USD', tel: '507' },
  PY: { nombre: 'Paraguay', formato: 'es-PY', moneda: 'PYG', tel: '595' }, PE: { nombre: 'Perú', formato: 'es-PE', moneda: 'PEN', tel: '51' },
  DO: { nombre: 'República Dominicana', formato: 'es-DO', moneda: 'DOP', tel: '1' }, UY: { nombre: 'Uruguay', formato: 'es-UY', moneda: 'UYU', tel: '598' },
  VE: { nombre: 'Venezuela', formato: 'es-VE', moneda: 'USD', tel: '58' },
};
export const paisDe = a => PAISES[a?.pais] || PAISES.XX;
export const monedaDe = a => MONEDAS[a?.moneda] || MONEDAS[paisDe(a).moneda];
