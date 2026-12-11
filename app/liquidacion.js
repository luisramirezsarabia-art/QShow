/* QShow · Etapa E · Liquidación y pago. Motor de reglas, sin dependencias ni IA.
   Del cobro reportado al estado de cuenta del talento. Borrador orientativo: ⚖️ VALIDAR.

   ============================ FORMATO DE ENTRADA (cruce) ============================
   localStorage 'qshow.etapaD.cruce'. Se aceptan dos formatos:

   A) Formato de la etapa D, versión '1' (app/reportes.js de la etapa D): se reconoce por formato === '1' y se
      traduce con desdeCruceD(). Sólo se liquida si liquidable === true, y sólo las filas con cobrable === true
      (la etapa D pone a cada fila la fecha de cobro de su reporte). derecho 'autor' → obra; 'fonograma' → grabación. Si los titulares de una fila de
      fonograma son sólo el intérprete o sólo el productor, la fila paga únicamente esa parte (beneficiario). Si
      montoEsParteDelTitular === true con un solo titular, el monto entero es de ese titular; en filas de autor es
      obligatorio (si no, se rechaza). Sólo se da por cobrada la fila con fechaCobro (AAAA-MM-DD). Se usa montoTexto
      si viene; un monto numérico o con más de 10 decimales se trunca a 10 y se avisa del excedente. Los ajustes
      negativos se compensan dentro de su mismo renglón (cubeta).
      Limitación: la etapa D todavía no genera filas con receptor 'apoderado'; lo que cobra el apoderado de un socio
      de sociedad de gestión se captura en el formato propio (B).

   B) Formato propio, mínimo (también se acepta el arreglo de filas solo):
   {
     "moneda": "MXN",                       // moneda por omisión de las filas (ISO 4217, 3 letras)
     "filas": [{
       "isrc": "MX-A12-24-00001",           // grabación (fonograma). Vacío si la fila es de la obra.
       "iswc": "T-034.524.680-1",           // obra (composición). Puede venir junto con el ISRC.
       "titulo": "Flor de mi corazón",
       "plataforma": "Plataforma Demo",     // quién reporta y paga
       "periodo": "2026-10",                // AAAA, AAAA-MM, AAAA-MM-DD o AAAA-T1..T4 (otro texto: no se verifica la vigencia)
       "territorio": "MX",                  // opcional: se compara con el territorio del mandato
       "monto": "1234.5678",                // texto (o número) con punto decimal, sin signo ni separador de miles, hasta 10 decimales
       "moneda": "USD",                     // opcional: sustituye a la moneda por omisión
       "derecho": "fonograma",              // opcional: "obra" (autores) o "fonograma" (intérprete y productor).
                                            //   Si falta: con ISRC es fonograma; sin ISRC, obra.
       "uso": "comunicacion_publica",       // "comunicacion_publica" | "transmision_publica" (radiodifusión) |
                                            //   "reproduccion" | "puesta_a_disposicion" (streaming)
       "cobrado": true,                     // true sólo si el dinero ya se recibió (cobro confirmado)
       "fechaCobro": "2026-11-05",          // opcional, AAAA-MM-DD: día en que se acreditó; con él se vigila el plazo de pago
       "receptor": "qshow",                 // quién recibió el dinero: "qshow" (por omisión) | "apoderado" | "talento" | "sgc".
                                            //   Sólo lo que recibe QShow se paga desde aquí.
       "beneficiario": "ambos",             // fonograma: "ambos" (por omisión) | "interprete" | "productor": el reporte paga sólo esa parte
       "titular": ""                        // opcional: el monto ya es la parte de este titular (no se reaplican porcentajes)
     }]
   }
   La obra viene de la etapa B (localStorage 'qshow.etapaB.obra', esquema de app/motor.js).
   El mandato viene de la etapa C: QShowContrato.preparar(...).facultadesPorObra + sus parámetros (ver desdeContratoC).
   Si el talento es socio de una sociedad de gestión (socioSGC 'si'), cobra un apoderado persona física, no QShow:
   la comisión de QShow sobre lo que cobre el apoderado es una cuenta por cobrar al mandante (cláusula sexta).
   Montos: se trabaja en enteros (BigInt). Las fracciones de centavo de los reportes se conservan exactas; cada
   reparto se trunca al centavo y lo que sobra va al renglón de fracciones. Nunca se redondea.
   ================================================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowLiquidacion = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '0.2';
  const DEC = 10;                  // decimales exactos que se aceptan en un monto reportado
  const ESC = 10n ** 10n;          // unidades internas por unidad de moneda
  const CENT = 10n ** 8n;          // unidades internas por centavo
  const PPM = 1000000n;            // porcentajes en millonésimas: 100 % = 1 000 000 (hasta 4 decimales de %)
  const MAX_CENT = BigInt(Number.MAX_SAFE_INTEGER);
  const UMBRAL_PACTO = 10000n;     // 1 %: criterio interno de alerta, no es un mínimo legal

  const F = {
    coautoria: { cita: 'LFDA, art. 80', texto: 'Síntesis: en coautoría, los derechos corresponden a todos los autores por partes iguales, salvo pacto en contrario o que se demuestre la autoría de cada uno.' },
    letraMusica: { cita: 'LFDA, art. 81', texto: 'Síntesis: salvo pacto en contrario, el derecho de autor sobre una obra con música y letra pertenece por partes iguales al autor de la parte literaria y al de la parte musical.' },
    encargo: { cita: 'LFDA, arts. 26 bis, 83 y 83 bis', texto: 'Síntesis: salvo pacto en contrario, quien encarga la obra tiene los derechos patrimoniales (art. 83); quien participe de forma remunerada en la realización de una obra musical conserva el derecho a las regalías por su comunicación o transmisión pública (arts. 83 bis, 26 bis y 117 bis).' },
    art133: { cita: 'LFDA, art. 133', texto: 'Una vez que un fonograma haya sido introducido legalmente a cualquier circuito comercial, ni los artistas intérpretes o ejecutantes, ni los productores de fonogramas podrán oponerse a su comunicación directa al público, siempre y cuando los usuarios que lo utilicen con fines de lucro efectúen el pago correspondiente a aquéllos. A falta de acuerdo entre las partes, el pago de sus derechos se efectuará por partes iguales.' },
    irrenunciable: { cita: 'LFDA, art. 117 bis', texto: 'Tanto el artista intérprete o el ejecutante, tiene el derecho irrenunciable a percibir una remuneración por el uso o explotación de sus interpretaciones o ejecuciones que se hagan con fines de lucro directo o indirecto, por cualquier medio, comunicación pública o puesta a disposición.' },
    productor: { cita: 'LFDA, art. 131 bis', texto: 'Los productores de fonogramas tienen el derecho a percibir una remuneración por el uso o explotación de sus fonogramas que se hagan con fines de lucro directo o indirecto, por cualquier medio o comunicación pública o puesta a disposición.' },
    cuentas: { cita: 'Código de Comercio, arts. 273 y 298; supletoriamente, Código Civil Federal, arts. 2569 y 2570', texto: 'Síntesis: el mandato de la etapa C se reputa comisión mercantil (Código de Comercio, art. 273), y el comisionista rinde cuenta de su encargo conforme al Código de Comercio (⚖️ VALIDAR). Supletoriamente: el mandatario está obligado a dar al mandante cuentas exactas de su administración, conforme al convenio, si lo hubiere; no habiéndolo, cuando el mandante lo pida, y en todo caso al fin del contrato (CCF 2569); y tiene obligación de entregar al mandante todo lo que haya recibido en virtud del poder (CCF 2570).' },
    entrega: { cita: 'Código Civil Federal, art. 2570', texto: 'El mandatario tiene obligación de entregar al mandante todo lo que haya recibido en virtud del poder.' },
    plazo: { cita: 'Código de Comercio, art. 298; supletoriamente, Código Civil Federal, art. 2572', texto: 'Síntesis: el plazo de entrega es el pactado en la cláusula séptima; el atraso genera intereses por morosidad (Código de Comercio, art. 298; tasa legal, art. 362 ⚖️ VALIDAR). Supletoriamente: el mandatario debe pagar los intereses de las sumas que pertenezcan al mandante y que haya distraído de su objeto e invertido en provecho propio, desde la fecha de inversión; así como los de las cantidades en que resulte alcanzado, desde la fecha en que se constituyó en mora (CCF 2572).' },
    gestion: { cita: 'Código Civil Federal, arts. 1896, 1902, 1904 y 1906', texto: '(Fragmento) El que sin mandato y sin estar obligado a ello se encarga de un asunto de otro, debe obrar conforme a los intereses del dueño del negocio (1896). El gestor, tan pronto como sea posible, debe dar aviso de su gestión al dueño y esperar su decisión, a menos que haya peligro en la demora (1902). No tiene derecho de cobrar retribución por el desempeño de la gestión (1904). La ratificación pura y simple del dueño del negocio, produce todos los efectos de un mandato (1906).' },
    pagoTercero: { cita: 'Código Civil Federal, arts. 2073 y 2074', texto: 'El pago debe hacerse al mismo acreedor o a su representante legítimo (2073). El pago hecho a un tercero extinguirá la obligación, si así se hubiere estipulado o consentido por el acreedor, y en los casos en que la ley lo determine expresamente (2074).' },
    comPublica: { cita: 'LFDA, art. 27, fr. II, inciso d)', texto: 'Síntesis: la comunicación pública que el titular puede autorizar o prohibir incluye la puesta a disposición del público de sus obras, de tal forma que los miembros del público puedan acceder a estas obras desde el lugar y en el momento que cada uno de ellos elija.' },
    transmision: { cita: 'LFDA, art. 27, fr. III', texto: 'Síntesis: el titular puede autorizar o prohibir la transmisión pública o radiodifusión de sus obras, en cualquier modalidad, incluida la transmisión o retransmisión.' },
    edicion: { cita: 'LFDA, arts. 58 y siguientes', texto: 'Síntesis: la parte cedida a una editora se rige por el contrato de edición de obra musical.' },
    iva: { cita: 'Ley del IVA, arts. 1, fr. II, 14, fr. IV, y 18', texto: 'Síntesis: el mandato es prestación de servicios (art. 14, fr. IV); quien presta servicios independientes en territorio nacional paga IVA (art. 1, fr. II) sobre el total de la contraprestación, es decir, la comisión (art. 18).' }
  };

  const USOS = {
    comunicacion_publica: 'Comunicación pública',
    transmision_publica: 'Transmisión pública o radiodifusión',
    reproduccion: 'Reproducción',
    puesta_a_disposicion: 'Puesta a disposición en línea (streaming)',
    sin_especificar: 'Uso sin especificar'
  };
  const TIPOS = { autor: 'Autor', interprete: 'Intérprete', productor: 'Productor del fonograma' };
  const RECEPTORES = { qshow: 'QShow', apoderado: 'Apoderado', talento: 'El propio talento', sgc: 'Sociedad de gestión' };
  const ESTADOS = {
    pendiente: 'Pendiente', por_revisar: 'Por revisar', en_revision: 'En revisión (1 de 2)',
    autorizado: 'Autorizado para pago', pagado: 'Pagado', informativo: 'Sin pago de QShow (informativo)'
  };

  // Renglones de retención: tasas en blanco a propósito. No se inventan: las define el contador. ⚖️ VALIDAR
  // Criterio de la contadora (dictamen gabyr, 11-dic-2026): retiene el pagador original (persona moral mexicana), no QShow,
  // si el mandato es real y el CFDI de retención sale a nombre del talento. Activar un renglón sólo si el contador lo instruye.
  const RETENCIONES_BASE = [
    { id: 'isr', nombre: 'Retención de ISR', tasa: '', base: 'bruto', activa: false, nota: '⚖️ VALIDAR con contador. La hace el pagador mexicano persona moral; la tasa depende del régimen del talento (LISR arts. 106, 113-J, 142 y 145). Pagador extranjero: no hay retención mexicana. La exención de LISR art. 93 fr. XXIX llega sólo hasta veinte salarios mínimos generales del área geográfica que corresponda al contribuyente, elevados al año (referencia que hoy se lee en UMA, DOF 27-01-2016 ⚖️ VALIDAR), y sólo por permitir la publicación de obras escritas o la reproducción en serie de grabaciones de obras musicales del propio autor, cuyos ejemplares se enajenan al público, con el comprobante fiscal del autor; no cubre la prestación de servicios (streaming, comunicación pública) ni al intérprete.' },
    { id: 'iva_ret', nombre: 'Retención de IVA', tasa: '', base: 'bruto', activa: false, noModelada: true, nota: '⚖️ VALIDAR con contador. No se calcula en este MVP: su base es el IVA trasladado sobre la regalía, no el bruto (LIVA art. 1-A fr. II a; RLIVA art. 3). El autor puede estar exento (LIVA art. 15 fr. XVI, inciso b): sólo si la obra está inscrita en el Registro Público del Derecho de Autor; y el inciso c), numeral 2, excluye la explotación en actividades empresariales distintas a la enajenación al público o en la prestación de servicios). El intérprete no tiene esa exención.' },
    { id: 'extranjero', nombre: 'Impuesto retenido en el extranjero (informativo)', tasa: '', base: 'bruto', activa: false, informativo: true, nota: '⚖️ VALIDAR. Informativo: no se descuenta aquí. Lo retiene el pagador extranjero antes de enviar el dinero, así que el monto reportado ya llega neto. Acreditamiento: LISR art. 5, con constancia a nombre del talento.' }
  ];
  const AVISOS_FISCALES = [
    'QShow cobra por cuenta del talento: si el mandato es real y está documentado, no vuelve a retener lo que ya retuvo el pagador.',
    'Facilidad opcional: el mandatario puede expedir el CFDI de lo cobrado a nombre y por cuenta del talento si cumple los requisitos de la RMF 2026, regla 2.7.1.3; si no se cumplen, el talento expide su propio CFDI. La comisión va en un CFDI propio de QShow. ⚖️ VALIDAR',
    'Sin constancia de retención a nombre del talento (nacional o extranjera), el talento no puede acreditar el impuesto.',
    'Las fracciones de centavo no son ingreso de QShow: son saldo a favor de los titulares, que el mandatario debe entregar (CCF art. 2570). Se arrastran al siguiente periodo y se muestran en el estado de cuenta.',
    'Talento residente en el extranjero: la comisión podría causar IVA a tasa 0 % (LIVA, art. 29, fr. IV, inciso d). ⚖️ VALIDAR',
    'El IVA de la comisión se trunca al centavo en esta liquidación; el CFDI puede diferir por un centavo. Una comisión en moneda extranjera necesita el tipo de cambio aplicable para expresarse en el CFDI. ⚖️ VALIDAR'
  ];

  /* ---------------- utilidades ---------------- */
  const INVISIBLES = /[­​-‏‪-‮⁠-⁤﻿]/g;
  const norm = s => String(s == null ? '' : s).replace(INVISIBLES, '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  const limpiar = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const txt = s => String(s == null ? '' : s).trim();
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const propia = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // Monto reportado → unidades internas exactas (BigInt). null si no es válido. conSigno: admite negativos (ajustes de la etapa D).
  function aUnidades(v, conSigno) {
    if (typeof v === 'number') { if (!isFinite(v)) return null; v = String(v); if (/e/i.test(v)) return null; }
    if (typeof v !== 'string') return null;
    const m = /^(-)?(\d{1,12})(?:\.(\d{1,10}))?$/.exec(v.trim());
    if (!m || (m[1] && !conSigno)) return null;
    const u = BigInt(m[2]) * ESC + BigInt((m[3] || '').padEnd(DEC, '0'));
    return m[1] ? -u : u;
  }
  // Número de JavaScript → texto decimal sin notación exponencial (1e-7 → "0.0000001").
  function aDecimal(v) {
    if (typeof v !== 'number') return txt(v);
    if (!isFinite(v)) return '';
    const s = String(v), m = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/i.exec(s);
    if (!m) return s;
    const dig = m[2] + (m[3] || ''), pos = m[2].length + Number(m[4]);
    if (pos <= 0) return m[1] + '0.' + '0'.repeat(-pos) + dig;
    if (pos >= dig.length) return m[1] + dig + '0'.repeat(pos - dig.length);
    return m[1] + dig.slice(0, pos) + '.' + dig.slice(pos);
  }
  // Monto con más de 10 decimales: se trunca a 10 y se informa el excedente (no se rechaza la fila).
  function truncarMonto(v) {
    const s = aDecimal(v), m = /^(-?\d{1,12})\.(\d{11,})$/.exec(s);
    return m ? { texto: m[1] + '.' + m[2].slice(0, DEC), excedente: '0.' + '0'.repeat(DEC) + m[2].slice(DEC) } : { texto: s, excedente: '' };
  }
  function motivoMonto(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return 'Falta el monto';
    if (/^-/.test(s)) return 'Monto negativo: los ajustes o devoluciones se capturan aparte';
    if (/,/.test(s)) return 'Monto con coma: usa punto decimal y sin separador de miles';
    if (/\.\d{11,}$/.test(s)) return 'Monto con más de 10 decimales';
    return 'Monto no válido';
  }
  // Porcentaje (texto o número, hasta 4 decimales, 0 a 100) → millonésimas (BigInt). null si no es válido.
  function aPpm(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') { if (!isFinite(v)) return null; v = String(v); if (/e/i.test(v)) return null; }
    const m = /^(\d{1,3})(?:\.(\d{1,4}))?$/.exec(String(v).trim());
    if (!m) return null;
    const p = BigInt(m[1]) * 10000n + BigInt((m[2] || '').padEnd(4, '0'));
    return p <= PPM ? p : null;
  }
  // Fracciones racionales {n, d} con BigInt.
  const gcd = (a, b) => { while (b) { [a, b] = [b, a % b]; } return a < 0n ? -a : a; };
  const R = (n, d) => { const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
  const radd = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
  const rsub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
  const parte = (x, r) => (x * r.n) / r.d;                    // truncado: todo es positivo
  const rTexto = r => { const t = (r.n * 1000000n) / r.d; const e = t / 10000n, f = (t % 10000n).toString().padStart(4, '0').replace(/0+$/, ''); return e + (f ? '.' + f : '') + ' %'; };

  const sep = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // Centavos (entero) → "1,234.56"
  function fmt(c) {
    c = BigInt(c);
    const neg = c < 0n; if (neg) c = -c;
    return (neg ? '-' : '') + sep((c / 100n).toString()) + '.' + (c % 100n).toString().padStart(2, '0');
  }
  // Unidades exactas → decimal con al menos 2 decimales (sin redondear).
  function fmtExacto(u) {
    u = BigInt(u);
    const neg = u < 0n; if (neg) u = -u;
    const e = u / ESC, f = (u % ESC).toString().padStart(DEC, '0').replace(/0+$/, '').padEnd(2, '0');
    return (neg ? '-' : '') + sep(e.toString()) + '.' + f;
  }
  const num = b => { if (b > MAX_CENT || b < -MAX_CENT) throw new Error('Monto fuera de rango'); return Number(b); };

  /* ---------------- fechas ---------------- */
  const RX_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
  function aFecha(s) {
    const m = RX_FECHA.exec(txt(s)); if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
  }
  const iso = d => d.toISOString().slice(0, 10);
  // "Hoy" en la hora del centro de México (no UTC): después de las 18:00 en México, UTC ya es mañana.
  function enMexico(d) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch (e) { return iso(d); }
  }
  function hoyISO(h) {
    if (h instanceof Date && !isNaN(h)) return enMexico(h);
    if (aFecha(h)) return txt(h);
    return enMexico(new Date());
  }
  // Suma días hábiles (lunes a viernes). No descuenta días inhábiles oficiales: ⚖️ VALIDAR con el calendario aplicable.
  function sumarHabiles(fecha, n) {
    const d = new Date(fecha.getTime());
    let k = 0;
    while (k < n) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w !== 0 && w !== 6) k++; }
    return d;
  }
  // Periodo → { ini, fin } en AAAA-MM-DD, o null si no se entiende.
  function rangoPeriodo(p) {
    const s = txt(p).toUpperCase();
    let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)) && aFecha(s)) return { ini: s, fin: s };
    if ((m = /^(\d{4})-(\d{2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return { ini: `${m[1]}-${m[2]}-01`, fin: iso(new Date(Date.UTC(+m[1], +m[2], 0))) };
    if ((m = /^(\d{4})-?[TQ]([1-4])$/.exec(s))) { const q = +m[2]; return { ini: `${m[1]}-${String(q * 3 - 2).padStart(2, '0')}-01`, fin: iso(new Date(Date.UTC(+m[1], q * 3, 0))) }; }
    if ((m = /^(\d{4})$/.exec(s))) return { ini: `${m[1]}-01-01`, fin: `${m[1]}-12-31` };
    return null;
  }

  function uso(v) {
    const x = norm(v);
    if (!x) return 'sin_especificar';
    if (/comunicaci/.test(x)) return 'comunicacion_publica';
    if (/reproduc|mecanic/.test(x)) return 'reproduccion';
    if (/puesta|disposici|streaming/.test(x)) return 'puesta_a_disposicion';
    if (/transmisi|radiodifus|retransmis/.test(x)) return 'transmision_publica';
    return 'sin_especificar';
  }
  const esPublico = u => u === 'comunicacion_publica' || u === 'transmision_publica';

  /* ---------------- cruce de la etapa D ---------------- */
  // Uso según quién reporta en la etapa D. ⚖️ VALIDAR: una distribuidora puede mezclar reproducción y puesta a disposición.
  const USO_FUENTE = { mlc: 'reproduccion', sociedad: 'comunicacion_publica', sociedadConexos: 'comunicacion_publica', distribuidora: 'puesta_a_disposicion' };
  // Traduce el formato '1' de la etapa D al formato propio. null si no es ese formato.
  function desdeCruceD(c) {
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return null; } }
    if (!obj(c) || c.formato !== '1') return null;
    if (c.liquidable !== true) return { moneda: '', filas: [], formatoD: true, error: 'El cruce de la etapa D no es liquidable (facultades simuladas o de ejemplo): no se liquida.' };
    const filas = (Array.isArray(c.filas) ? c.filas : []).filter(f => obj(f) && f.cobrable === true).map(f => {
      const tit = (Array.isArray(f.titulares) ? f.titulares : []).filter(obj);
      const tipos = new Set(tit.map(t => t.tipo));
      const fon = f.derecho === 'fonograma';
      let beneficiario = 'ambos', titular = '', motivoRechazo = '';
      if (fon && tipos.has('interprete') && !tipos.has('productor')) beneficiario = 'interprete';
      else if (fon && tipos.has('productor') && !tipos.has('interprete')) beneficiario = 'productor';
      if (f.montoEsParteDelTitular === true) {
        if (tit.length === 1 && txt(tit[0].nombre)) titular = txt(tit[0].nombre);
        else motivoRechazo = 'La etapa D indica que el monto ya es la parte de un titular, pero no dice de cuál (uno solo)';
      }
      if (f.derecho !== 'autor' && f.derecho !== 'fonograma') motivoRechazo = motivoRechazo || 'La etapa D no indica si la fila es de la obra o de la grabación';
      if (f.derecho === 'autor' && f.montoEsParteDelTitular !== true) motivoRechazo = motivoRechazo || 'La etapa D no confirma si el monto es la parte del titular o el total de la obra: márcalo en el reporte (parteDelTitular) antes de liquidar';
      const texto = typeof f.montoTexto === 'string' && f.montoTexto.trim() ? f.montoTexto.trim() : '';
      return {
        isrc: txt(f.isrc), iswc: txt(f.iswc), titulo: txt(f.titulo), plataforma: txt(f.plataforma), periodo: txt(f.periodo), territorio: txt(f.territorio),
        monto: texto || aDecimal(f.monto), montoNumerico: !texto && typeof f.monto === 'number', moneda: txt(f.moneda), ajuste: true,
        derecho: fon ? 'fonograma' : 'obra', uso: USO_FUENTE[f.tipoFuente] || 'sin_especificar',
        cobrado: !!aFecha(f.fechaCobro), fechaCobro: txt(f.fechaCobro),
        receptor: 'qshow', beneficiario, titular, origen: txt(f.id), motivoRechazo
      };
    });
    return { moneda: '', filas, formatoD: true, error: null };
  }

  function normalizarCruce(c) {
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return { moneda: '', filas: [], error: 'El cruce de la etapa D no es JSON válido.' }; } }
    const d = desdeCruceD(c);
    if (d) return d;
    if (Array.isArray(c)) c = { filas: c };
    if (!c || typeof c !== 'object' || !Array.isArray(c.filas)) return { moneda: '', filas: [], error: 'No hay cruce de la etapa D con filas.' };
    return { moneda: txt(c.moneda).toUpperCase(), filas: c.filas.filter(f => f && typeof f === 'object').map(f => Object.assign({}, f, { ajuste: false })), error: null };
  }

  /* ---------------- repartos ---------------- */
  function rolDe(rol) {
    const x = norm(rol);
    if (!x) return 'ambos';
    if (/arreglo/.test(x) && !/sin arreglo/.test(x)) return 'arreglo';
    const l = /letr/.test(x), m = /compositor|musica|music/.test(x);
    if (l && m) return 'ambos';
    if (l) return 'letra';
    if (m) return 'musica';
    if (/^(co)?autor(a|es)?$|letra y musica/.test(x)) return 'ambos';
    return 'desconocido';
  }

  // Participantes de la obra para un uso. Devuelve { P: [{nombre, tipo, rol, r, fuente, editora}], motivo, fund }.
  function repartoObra(obra, u) {
    const autores = ((obra && obra.autores) || []).filter(a => norm(a && a.nombre));
    if (!autores.length) return { P: [], motivo: 'La obra no tiene autores capturados.' };
    if (obra.encargo && (u === 'reproduccion' || u === 'sin_especificar')) return { P: [], motivo: `Obra por encargo: lo patrimonial es de ${txt(obra.comitente) || 'quien la encargó'}, salvo pacto. Para este uso no hay reparto a autores sin revisar el contrato de encargo.`, fund: [F.encargo] };
    const crudos = autores.map(a => a.pct == null ? '' : String(a.pct).trim());
    const vacios = crudos.filter(x => x === '').length;
    const base = a => ({ nombre: txt(a.nombre), tipo: 'autor', rol: 'Autor' + (a.rol ? ` (${txt(a.rol)})` : ''), editora: txt(a.editora) });
    if (vacios === autores.length) {
      // Sin pacto: reparto legal (arts. 80 y 81). El arreglo no entra (obra derivada).
      const roles = autores.map(a => rolDe(a.rol));
      const raros = autores.filter((a, i) => roles[i] === 'desconocido').map(a => `${txt(a.nombre)}: "${txt(a.rol)}"`);
      if (raros.length) return { P: [], motivo: `Rol de autor no reconocido (${raros.join('; ')}): no se aplica el reparto legal hasta aclarar si aportó letra, música o ambas.`, fund: [F.coautoria, F.letraMusica] };
      const L = BigInt(roles.filter(x => x === 'letra' || x === 'ambos').length);
      const M = BigInt(roles.filter(x => x === 'musica' || x === 'ambos').length);
      const pL = L ? R(1n, 2n) : R(0n, 1n), pM = M ? (L ? R(1n, 2n) : R(1n, 1n)) : R(0n, 1n);
      const P = [];
      autores.forEach((a, i) => {
        const x = roles[i]; if (x === 'arreglo') return;
        let r = R(0n, 1n);
        if (x !== 'musica') r = radd(r, R(pL.n, pL.d * L));
        if (x !== 'letra') r = radd(r, R(pM.n, pM.d * M));
        if (r.n > 0n) P.push(Object.assign(base(a), { r, fuente: 'reparto legal', legal: true }));
      });
      const falta = L > 0n && M === 0n;
      return { P, motivo: falta ? 'Falta el autor de la música: la parte musical (50 %) no se reparte.' : (P.length ? null : 'Sólo hay arreglistas sin porcentaje pactado.'), fund: [F.coautoria, F.letraMusica], legal: true };
    }
    if (vacios) return { P: [], motivo: `${vacios} autor(es) sin porcentaje: no se reparte la obra hasta completarlos.`, fund: [F.coautoria] };
    const ppm = crudos.map(aPpm);
    if (ppm.some(p => p === null)) return { P: [], motivo: 'Hay porcentajes de autor no válidos (de 0 a 100, con máximo 4 decimales).' };
    const suma = ppm.reduce((s, p) => s + p, 0n);
    if (suma !== PPM) return { P: [], motivo: `Las participaciones de los autores suman ${rTexto(R(suma, PPM))}, no 100 %: conflicto de titularidad, no se reparte.`, fund: [F.coautoria] };
    return { P: autores.map((a, i) => Object.assign(base(a), { r: R(ppm[i], PPM), fuente: 'pacto' })).filter(x => x.r.n > 0n), motivo: null };
  }

  // Participantes de una grabación para un uso. pacto = % del intérprete pactado con el productor:
  // texto o número = pacto general (reproducción, puesta a disposición); { general, comunicacion_publica } para pactar
  // también la comunicación y la transmisión pública. Sin pacto, la comunicación pública va por partes iguales (art. 133).
  // beneficiario: 'interprete' o 'productor' cuando el reporte paga sólo esa parte.
  function repartoFonograma(g, u, pacto, beneficiario) {
    if (beneficiario === 'interprete' || beneficiario === 'productor') {
      const esI = beneficiario === 'interprete', n = esI ? g.interprete : g.productor;
      if (!norm(n)) return { P: [], motivo: `El reporte paga sólo la parte del ${esI ? 'intérprete' : 'productor'}, y no está capturado en la grabación.` };
      return { P: [{ nombre: txt(n), tipo: beneficiario, rol: esI ? 'Intérprete' : 'Productor del fonograma', r: R(1n, 1n), fuente: 'el reporte paga sólo su parte' }], motivo: null, fund: [esI ? F.irrenunciable : F.productor] };
    }
    let ri, fuente, fund = [], supletorio = false;
    const pk = pacto && typeof pacto === 'object' ? pacto : { general: pacto };
    const pp = aPpm(esPublico(u) ? pk.comunicacion_publica : pk.general);
    if (pp === 0n) return { P: [], motivo: 'Pacto de 0 % para el intérprete: contraría su remuneración irrenunciable (LFDA, art. 117 bis). No se reparte hasta revisar el pacto.', fund: [F.irrenunciable] };
    if (pp !== null) { ri = R(pp, PPM); fuente = 'pacto'; }
    else if (u === 'comunicacion_publica') { ri = R(1n, 2n); fuente = 'LFDA, art. 133'; fund = [F.art133]; supletorio = true; }
    else return { P: [], motivo: `Sin pacto de reparto entre intérprete y productor para ${USOS[u].toLowerCase()}: captura el porcentaje del intérprete.`, fund: u === 'transmision_publica' ? [F.transmision, F.irrenunciable] : [F.irrenunciable, F.productor] };
    const aviso = pp !== null && pp < UMBRAL_PACTO ? 'Pacto del intérprete inferior al 1 % (umbral fijado como criterio interno de alerta, no como mínimo legal): verifica que no implique renuncia de hecho a su remuneración irrenunciable (LFDA, art. 117 bis). ⚖️ VALIDAR' : null;
    const rp = rsub(R(1n, 1n), ri), P = [], faltan = [];
    if (ri.n > 0n) { if (norm(g.interprete)) P.push({ nombre: txt(g.interprete), tipo: 'interprete', rol: 'Intérprete', r: ri, fuente }); else faltan.push('intérprete'); }
    if (rp.n > 0n) { if (norm(g.productor)) P.push({ nombre: txt(g.productor), tipo: 'productor', rol: 'Productor del fonograma', r: rp, fuente }); else faltan.push('productor'); }
    if (rp.n > 0n) fund = fund.concat(F.productor);
    return { P, motivo: faltan.length ? `Falta capturar al ${faltan.join(' y al ')}: su parte no se reparte.` : null, fund, aviso, supletorio };
  }

  // El reporte ya trae la parte de un titular (no se reaplican porcentajes).
  function repartoTitular(obra, g, u, nombre) {
    const k = norm(nombre);
    if (!g) {
      if (obra.encargo && (u === 'reproduccion' || u === 'sin_especificar')) return repartoObra(obra, u);
      const a = ((obra && obra.autores) || []).find(x => x && norm(x.nombre) === k);
      if (!a) return { P: [], motivo: `El reporte paga la parte de ${txt(nombre)}, que no figura como autor de la obra.` };
      return { P: [{ nombre: txt(a.nombre), tipo: 'autor', rol: 'Autor' + (a.rol ? ` (${txt(a.rol)})` : ''), editora: txt(a.editora), r: R(1n, 1n), fuente: 'el reporte paga sólo su parte' }], motivo: null };
    }
    if (norm(g.interprete) === k) return repartoFonograma(g, u, null, 'interprete');
    if (norm(g.productor) === k) return repartoFonograma(g, u, null, 'productor');
    return { P: [], motivo: `El reporte paga la parte de ${txt(nombre)}, que no figura como intérprete ni productor de la grabación.` };
  }

  /* ---------------- configuración ---------------- */
  const CLAVE_MALA = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
  function configTalentos(t) {
    const m = Object.create(null);
    if (Array.isArray(t)) t.forEach(x => { if (x && typeof x === 'object' && norm(x.nombre) && !CLAVE_MALA(norm(x.nombre))) m[norm(x.nombre)] = x; });
    else if (t && typeof t === 'object') Object.keys(t).forEach(k => { if (!CLAVE_MALA(norm(k)) && t[k] && typeof t[k] === 'object') m[norm(k)] = Object.assign({ nombre: k }, t[k]); });
    return m;
  }

  // Convierte el resultado de QShowContrato.preparar y sus parámetros en la configuración de un talento.
  // Socio de sociedad de gestión (socioSGC 'si'): cobra el apoderado; QShow no tiene mandato de cobro.
  function desdeContratoC(prep, params, extra) {
    const f = prep && prep.puede && prep.facultadesPorObra && prep.facultadesPorObra[0];
    const p = params || {};
    const sgc = p.socioSGC === 'si';
    // Vigencia: fechaInicio (de la etapa C o de los parámetros) más los años pactados, salvo fechaFin expresa.
    const inicio = aFecha((f && f.fechaInicio) || p.fechaInicio);
    const anios = Number(p.vigencia);
    let fin = aFecha((f && f.fechaFin) || p.fechaFin);
    if (!fin && inicio && Number.isInteger(anios) && anios > 0) { fin = new Date(inicio.getTime()); fin.setUTCFullYear(fin.getUTCFullYear() + anios); fin.setUTCDate(fin.getUTCDate() - 1); }
    const cobra = !sgc && !!(f && (f.facultades || []).some(x => /cobrar y recibir/.test(norm(x)) || norm(x) === 'cobrar'));
    return Object.assign({
      nombre: (f && f.titular) || txt(p.talento),
      mandato: cobra,
      viaApoderado: sgc && !!f,
      apoderado: sgc ? txt(p.apoderado) : '',
      comision: p.comision == null ? '' : String(p.comision),
      derechos: Array.isArray(p.derechos) ? p.derechos.filter(d => propia(TIPOS, d)) : [],
      territorio: f ? txt(f.territorio) : txt(p.territorio),
      vigencia: f ? txt(f.vigencia) : '',
      vigenciaInicio: inicio ? iso(inicio) : '',
      vigenciaFin: fin ? iso(fin) : '',
      diasPago: '',
      cuentaValidada: false
    }, extra || {});
  }

  const MUNDIAL = /^(mundial|todo el mundo|mundo|universal|global)$/;
  const PAISES = { mx: 'mexico', mex: 'mexico', us: 'estados unidos', usa: 'estados unidos', eua: 'estados unidos', 'estados unidos de america': 'estados unidos', es: 'espana', esp: 'espana',
    ar: 'argentina', co: 'colombia', cl: 'chile', pe: 'peru', br: 'brasil', ca: 'canada', gb: 'reino unido', uk: 'reino unido', fr: 'francia', de: 'alemania', it: 'italia', 'estados unidos mexicanos': 'mexico' };
  const pais = s => { const x = norm(s).replace(/\./g, ''); return propia(PAISES, x) ? PAISES[x] : x; };
  const paisesDe = s => norm(s).split(/\s*(?:,|;|\/|\by\b|\be\b)\s*/).map(pais).filter(Boolean);

  /* ---------------- liquidación ---------------- */
  function liquidar(e) {
    try { return liquidarSinControl(e); } catch (err) {
      return { version: VERSION, obra: '', resumen: [], pagos: [], sinRepartir: [], rechazadas: [], retenciones: [], ivaComision: null, ajustes: [],
        alertas: [{ nivel: 'rojo', titulo: 'No se pudo liquidar', detalle: `${err && err.message ? err.message : 'Error inesperado'}. Revisa el cruce: un total por moneda no puede pasar de 90 billones de centavos.`, fund: [] }],
        advertencia: 'Sin liquidación.' };
    }
  }
  function liquidarSinControl(e) {
    e = e || {};
    const obra = e.obra && typeof e.obra === 'object' ? e.obra : null;
    const cruce = normalizarCruce(e.cruce);
    const talentos = configTalentos(e.talentos);
    const hoy = hoyISO(e.hoy);
    const pactos = Object.create(null);
    if (e.pactos && typeof e.pactos === 'object') Object.keys(e.pactos).forEach(k => { pactos[limpiar(k)] = e.pactos[k]; });
    const previas = obj(e.fraccionesPrevias) ? e.fraccionesPrevias : {};
    const ivaPpm = aPpm(e.ivaComision == null ? '16' : e.ivaComision);
    const retenciones = (Array.isArray(e.retenciones) ? e.retenciones : RETENCIONES_BASE).filter(obj).map(r => Object.assign({}, r));
    // La retención de IVA (base: IVA de la regalía) y la del extranjero (informativa) no se descuentan aquí.
    const ivaRet = retenciones.find(r => r.id === 'iva_ret' && r.activa);
    retenciones.forEach(r => { if (r.id === 'iva_ret' || r.id === 'extranjero' || r.informativo) r.activa = false; if (r.id === 'extranjero') r.informativo = true; });
    const A = [];
    const alerta = (nivel, titulo, detalle, fund, pago) => { if (!A.some(x => x.titulo === titulo && x.detalle === detalle)) A.push(Object.assign({ nivel, titulo, detalle, fund: fund ? [].concat(fund) : [] }, pago ? { pago } : {})); };

    if (ivaRet) alerta('rojo', 'Retención de IVA no aplicada', 'Su base es el IVA trasladado sobre la regalía, no el bruto; este MVP no la calcula. Que el contador la determine aparte. ⚖️ VALIDAR');
    if (cruce.error) alerta('rojo', cruce.formatoD ? 'Cruce de la etapa D no liquidable' : 'Sin cruce de reportes', cruce.error);
    if (!obra) alerta('rojo', 'Sin obra de la etapa B', 'Sin la obra no se sabe a quién repartir: todo queda sin repartir.');
    if (ivaPpm === null) alerta('rojo', 'Tasa de IVA no válida', 'La tasa de IVA de la comisión debe ser un porcentaje entre 0 y 100.');

    const grabs = ((obra && obra.grabaciones) || []).filter(g => g && limpiar(g.isrc));
    const iswcObra = limpiar(obra && obra.iswc), tituloObra = norm(obra && obra.titulo);

    /* 1. Filas → cubetas (mismo derecho, identificador, uso, plataforma, periodo, cobro, receptor, beneficiario y fecha) */
    const rechazadas = [], porTitulo = [], truncados = [], numericos = [];
    const cubetas = new Map();
    cruce.filas.forEach((f, i) => {
      const moneda = (txt(f.moneda) || cruce.moneda).toUpperCase();
      const mt = truncarMonto(f.monto);
      const u = aUnidades(mt.texto, f.ajuste === true);
      const fila = txt(f.origen) || String(i + 1);
      if (u !== null && mt.excedente) truncados.push(`fila ${fila}: excedente ${mt.excedente}`);
      if (u !== null && f.montoNumerico === true) numericos.push(fila);
      const base = { fila, titulo: txt(f.titulo), plataforma: txt(f.plataforma), periodo: txt(f.periodo), monto: txt(f.monto) };
      const receptor = propia(RECEPTORES, norm(f.receptor)) ? norm(f.receptor) : (txt(f.receptor) ? null : 'qshow');
      const fechaCobro = txt(f.fechaCobro);
      if (txt(f.motivoRechazo)) return rechazadas.push(Object.assign(base, { motivo: txt(f.motivoRechazo) }));
      if (!/^[A-Z]{3}$/.test(moneda)) return rechazadas.push(Object.assign(base, { motivo: 'Falta la moneda o no es un código de 3 letras (MXN, USD…)' }));
      if (u === null) return rechazadas.push(Object.assign(base, { motivo: motivoMonto(f.monto) }));
      if (!receptor) return rechazadas.push(Object.assign(base, { motivo: 'Receptor no válido: qshow, apoderado, talento o sgc' }));
      if (fechaCobro && !aFecha(fechaCobro)) return rechazadas.push(Object.assign(base, { motivo: 'Fecha de cobro no válida (AAAA-MM-DD)' }));
      const isrc = limpiar(f.isrc), iswc = limpiar(f.iswc);
      const d = norm(f.derecho);
      const derecho = d === 'obra' || d === 'fonograma' ? d : (isrc ? 'fonograma' : 'obra');
      let ref = null, etiqueta = '';
      if (derecho === 'fonograma') {
        const gi = grabs.findIndex(g => limpiar(g.isrc) === isrc);
        if (gi >= 0) { ref = 'g' + gi; etiqueta = `${txt(grabs[gi].version) || 'Grabación'} (ISRC ${txt(grabs[gi].isrc)})`; }
      } else if (obra && ((iswc && iswc === iswcObra) || (!iswc && tituloObra && norm(f.titulo) === tituloObra))) {
        ref = 'obra'; etiqueta = `Obra "${txt(obra.titulo)}"`;
        if (!iswc) porTitulo.push(fila);
      }
      const un = uso(f.uso);
      const cobrado = f.cobrado === true;
      const ben = derecho === 'fonograma' && (norm(f.beneficiario) === 'interprete' || norm(f.beneficiario) === 'productor') ? norm(f.beneficiario) : 'ambos';
      const titular = txt(f.titular);
      const clave = [moneda, derecho, ref || ('x' + i), un, norm(f.plataforma), norm(f.periodo), norm(f.territorio), cobrado, receptor, ben, norm(titular), fechaCobro].join('|');
      if (!cubetas.has(clave)) cubetas.set(clave, { moneda, derecho, ref, etiqueta: etiqueta || `Sin identificar: ${txt(f.titulo) || txt(f.isrc) || txt(f.iswc) || 'fila ' + fila}`, uso: un, plataforma: base.plataforma, periodo: base.periodo, territorio: txt(f.territorio), cobrado, receptor, beneficiario: ben, titular, fechaCobro, unidades: 0n, filas: [] });
      const c = cubetas.get(clave); c.unidades += u; c.filas.push(fila);
    });
    if (rechazadas.length) alerta('rojo', `${rechazadas.length} fila(s) del cruce rechazadas`, 'No entran a la liquidación hasta corregirlas: ' + rechazadas.map(r => `fila ${r.fila} (${r.motivo})`).join('; ') + '.');
    if (truncados.length) alerta('ambar', 'Montos truncados a 10 decimales', 'El motor trabaja con 10 decimales exactos; se descartó el excedente, que no llega a una diezmilmillonésima: ' + truncados.join('; ') + '.');
    if (numericos.length) alerta('ambar', 'Montos numéricos de la etapa D', `Filas ${numericos.join(', ')}: el monto llegó como número y no como texto (montoTexto), así que pudo perder precisión al exportarse. Confírmalo contra el reporte original.`);
    if (porTitulo.length) alerta('ambar', 'Filas identificadas sólo por título', `Filas ${porTitulo.join(', ')}: no traen ISWC; se asignaron a la obra por coincidencia de título. Confírmalo con el reporte.`);

    // Ajustes negativos sin cobro que compensar en su mismo renglón: no se liquidan.
    const ajustes = [];
    cubetas.forEach((c, k) => { if (c.unidades < 0n) { ajustes.push({ moneda: c.moneda, concepto: c.etiqueta, plataforma: c.plataforma, periodo: c.periodo, exacto: fmtExacto(c.unidades), filas: c.filas.slice() }); cubetas.delete(k); } else if (c.unidades === 0n) cubetas.delete(k); });
    if (ajustes.length) alerta('rojo', `${ajustes.length} ajuste(s) negativo(s) sin cobro que compensar`, 'Son devoluciones o anulaciones mayores que lo cobrado en su mismo renglón: no se descuentan a ningún talento hasta conciliarlas con la plataforma. ' + ajustes.map(a => `${a.concepto}, ${a.plataforma || 'sin plataforma'} ${a.periodo}: ${a.exacto} ${a.moneda}`).join('; ') + '.');

    /* 2. Reparto de cada cubeta, truncado al centavo */
    const monedas = {}, lineas = [], sinRepartir = [];
    const M = m => (monedas[m] = monedas[m] || { moneda: m, unidades: 0n, cobradoU: 0n, porCobrarU: 0n, repartido: 0n, sinRepartir: 0n, fraccionU: 0n, cubetas: 0n, limite: 0n });
    const totalFilas = {};
    cubetas.forEach(c => { totalFilas[c.moneda] = (totalFilas[c.moneda] || 0n) + c.unidades; });
    cubetas.forEach(c => {
      const mo = M(c.moneda);
      mo.unidades += c.unidades; mo.cubetas += 1n;
      if (c.cobrado) mo.cobradoU += c.unidades; else mo.porCobrarU += c.unidades;
      const g = c.ref && c.ref !== 'obra' ? grabs[+c.ref.slice(1)] : null;
      let rep;
      if (!c.ref) rep = { P: [], motivo: 'La fila no corresponde a esta obra ni a sus grabaciones (ISRC o ISWC distinto).' };
      else if (c.titular) rep = repartoTitular(obra, g, c.uso, c.titular);
      else if (c.ref === 'obra') rep = repartoObra(obra, c.uso);
      else rep = repartoFonograma(g, c.uso, pactos[limpiar(g.isrc)], c.beneficiario);
      const cent = c.unidades / CENT;
      let asignado = R(0n, 1n), suma = 0n;
      rep.P.forEach(p => {
        const exacto = parte(c.unidades, p.r);                   // parte exacta del titular, truncada a la unidad interna
        const monto = exacto / CENT;                               // truncada al centavo
        const fraccion = exacto - monto * CENT;                    // lo que se queda en fracciones de este titular
        asignado = radd(asignado, p.r); suma += monto;
        lineas.push({ moneda: c.moneda, nombre: p.nombre, clave: norm(p.nombre), tipo: p.tipo, rol: p.rol, r: p.r, pct: rTexto(p.r), fuente: p.fuente, legal: !!p.legal, editora: p.editora || '',
          concepto: c.etiqueta, plataforma: c.plataforma, periodo: c.periodo, territorio: c.territorio, uso: c.uso, cobrado: c.cobrado, receptor: c.receptor, fechaCobro: c.fechaCobro,
          centavos: monto, fraccionU: fraccion, cubetaCentavos: cent, filas: c.filas.slice() });
      });
      const resto = rsub(R(1n, 1n), asignado);
      const sr = resto.n > 0n ? parte(c.unidades, resto) / CENT : 0n;
      if (sr > 0n || (rep.motivo && !rep.P.length)) sinRepartir.push({ moneda: c.moneda, concepto: c.etiqueta, plataforma: c.plataforma, periodo: c.periodo, uso: c.uso, cobrado: c.cobrado, centavos: sr, motivo: rep.motivo || 'Parte sin titular capturado.', fund: rep.fund || [], filas: c.filas.slice() });
      else if (rep.motivo) alerta('ambar', `${c.etiqueta}: reparto incompleto`, rep.motivo, rep.fund);
      mo.repartido += suma; mo.sinRepartir += sr;
      mo.fraccionU += c.unidades - (suma + sr) * CENT;
      mo.limite += BigInt(rep.P.length + 1) * CENT;               // cada truncado pierde menos de un centavo
      if (rep.aviso) alerta('ambar', `${c.etiqueta}: pacto simbólico del intérprete`, rep.aviso, [F.irrenunciable]);
      if (rep.supletorio && rep.P.length) alerta('ambar', `${c.etiqueta}: reparto supletorio`, 'Se repartió por partes iguales entre intérprete y productor porque no hay pacto capturado para comunicación pública (LFDA, art. 133). Si lo hay, captúralo.', [F.art133]);
      if (c.ref === 'obra' && obra.encargo && c.uso === 'puesta_a_disposicion' && rep.P.length) alerta('ambar', 'Obra por encargo: streaming tratado como comunicación pública', 'La puesta a disposición en línea se trata como comunicación pública (LFDA, art. 27, fr. II, inciso d), por lo que el autor conserva su regalía. Es un criterio debatible: confírmalo con el contrato de encargo. ⚖️ VALIDAR', [F.comPublica, F.encargo]);
      if (c.ref && c.ref !== 'obra' && c.uso === 'puesta_a_disposicion' && c.beneficiario === 'ambos' && !c.titular) alerta('ambar', 'Streaming de la grabación: sin reparto legal supletorio', 'El reparto por partes iguales del art. 133 se aplica aquí sólo a la comunicación pública directa; aplicarlo al streaming bajo demanda es debatible. Para el streaming se usa el pacto entre intérprete y productor. ⚖️ VALIDAR', [F.art133, F.irrenunciable]);
      if (rep.legal && rep.P.length) alerta('ambar', 'Reparto legal de la obra', 'Los autores no pactaron porcentajes: se aplica el reparto de la ley (letra 50 %, música 50 %, y por partes iguales dentro de cada parte). Confirma con el acuerdo de coautoría.', rep.fund);
    });
    sinRepartir.forEach(s => alerta('rojo', `Sin repartir: ${s.concepto}`, s.motivo, s.fund));

    /* 3. Pagos por talento y moneda */
    const pagos = {};
    lineas.forEach(l => {
      const id = l.clave + '|' + l.moneda;
      const p = pagos[id] = pagos[id] || { id, nombre: l.nombre, clave: l.clave, moneda: l.moneda, lineas: [] };
      p.lineas.push(l);
    });
    const escrituras = {};
    lineas.forEach(l => { (escrituras[l.clave] = escrituras[l.clave] || new Set()).add(l.nombre); });
    Object.keys(escrituras).forEach(k => { if (escrituras[k].size > 1) alerta('ambar', 'Mismo titular con distinta escritura', `${[...escrituras[k]].join(' / ')} se tratan como una sola persona. Confirma que lo son antes de pagar.`); });
    const lista = Object.values(pagos).map(p => {
      let prev = 0n;
      if (propia(previas, p.id)) {
        const u = aUnidades(typeof previas[p.id] === 'string' ? previas[p.id].replace(/,/g, '') : previas[p.id]);
        if (u === null) alerta('ambar', `Saldo de fracciones previo no válido: ${p.nombre} (${p.moneda})`, `El saldo guardado "${txt(previas[p.id])}" no es un monto válido: no se suma. Revísalo contra el estado de cuenta anterior.`);
        else prev = u;
      }
      return calcularPago(p, talentos[p.clave], ivaPpm, retenciones, hoy, prev);
    });
    lista.forEach(p => {
      p.avisos.forEach(a => alerta('ambar', `${p.nombre} (${p.moneda}): ${a.titulo}`, a.detalle, a.fund));
      if (p.cobradoSinMandato > 0) alerta('rojo', `Dinero cobrado sin mandato: ${p.nombre} (${p.moneda})`,
        `QShow recibió ${fmt(p.cobradoSinMandato)} ${p.moneda} que corresponden a ${p.nombre} sin mandato que la faculte a cobrarlos. No es ingreso de QShow ni causa comisión (CCF 1904). Hay que avisar al titular y esperar su decisión (CCF 1902): si ratifica, surte efectos de mandato (CCF 1906); si no, se devuelve al pagador, porque el pago debe hacerse al acreedor o a su representante (CCF 2073 y 2074). ⚖️ VALIDAR`, [F.gestion, F.pagoTercero]);
      if (p.vencido) alerta('rojo', `Plazo de pago vencido: ${p.nombre} (${p.moneda})`, `El plazo de ${p.diasPago} días hábiles de la cláusula séptima venció el ${p.vence}. Paga y registra el comprobante: el atraso genera intereses por morosidad (Código de Comercio, art. 298; tasa legal, art. 362 ⚖️ VALIDAR; supletoriamente, CCF 2572).`, [F.plazo], p.id);
    });
    const sinPlazo = lista.filter(p => p.faltaPlazo).map(p => p.nombre);
    if (sinPlazo.length) alerta('ambar', 'Sin plazo de pago capturado', `${[...new Set(sinPlazo)].join(', ')}: captura los días hábiles de la cláusula séptima del contrato para vigilar el vencimiento.`, [F.plazo]);
    const sinFecha = lista.filter(p => p.faltaFecha).map(p => p.nombre);
    if (sinFecha.length) alerta('ambar', 'Cobros sin fecha', `${[...new Set(sinFecha)].join(', ')}: hay cobros confirmados sin fecha de cobro; sin ella no se puede vigilar el plazo de pago.`, [F.plazo]);

    /* 4. Resumen por moneda con cuadre exacto */
    const resumen = Object.values(monedas).sort((a, b) => a.moneda.localeCompare(b.moneda)).map(m => {
      const ps = lista.filter(p => p.moneda === m.moneda);
      const s = k => ps.reduce((t, p) => t + BigInt(p[k]), 0n);
      // Cuadre con fuentes independientes: renglones de los talentos, total de filas aceptadas y tope de fracciones.
      const enRenglones = lineas.filter(l => l.moneda === m.moneda).reduce((t, l) => t + l.centavos, 0n);
      const cuadra = enRenglones === m.repartido && totalFilas[m.moneda] === m.unidades &&
        (enRenglones + m.sinRepartir) * CENT + m.fraccionU === totalFilas[m.moneda] && m.fraccionU >= 0n && m.fraccionU < m.limite;
      if (!cuadra) alerta('rojo', `${m.moneda}: no cuadra`, 'La suma de lo repartido, lo sin repartir y las fracciones no es igual al total reportado.');
      return {
        moneda: m.moneda, totalExacto: fmtExacto(m.unidades), totalCentavos: num(m.unidades / CENT),
        cobradoExacto: fmtExacto(m.cobradoU), porCobrarExacto: fmtExacto(m.porCobrarU),
        repartido: num(m.repartido), sinRepartir: num(m.sinRepartir),
        fraccionesExacto: fmtExacto(m.fraccionU), fraccionesCentavos: num(m.fraccionU / CENT), cuadra,
        bruto: num(s('bruto')), comision: num(s('comision')), iva: num(s('iva')), retenciones: num(s('retencionTotal')), neto: num(s('neto')),
        porCobrarMandante: num(ps.reduce((t, p) => t + BigInt(p.porCobrarMandante ? p.porCobrarMandante.total : 0), 0n)),
        porPagar: num(ps.filter(p => ['por_revisar', 'en_revision', 'autorizado'].includes(p.estado)).reduce((t, p) => t + BigInt(p.neto), 0n))
      };
    });

    const activasSinTasa = retenciones.filter(r => r.activa && aPpm(r.tasa) === null);
    if (activasSinTasa.length) alerta('rojo', 'Retención activa sin tasa', `${activasSinTasa.map(r => r.nombre).join(', ')}: los pagos quedan pendientes hasta que el contador capture la tasa. ⚖️ VALIDAR`);

    const orden = { rojo: 0, ambar: 1, verde: 2 };
    A.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
    return {
      version: VERSION, obra: obra ? txt(obra.titulo) : '', hoy, resumen, pagos: lista.sort((a, b) => a.moneda.localeCompare(b.moneda) || a.nombre.localeCompare(b.nombre)),
      sinRepartir: sinRepartir.map(s => Object.assign({}, s, { centavos: num(s.centavos) })), rechazadas, ajustes, alertas: A,
      ivaComision: ivaPpm === null ? null : rTexto(R(ivaPpm, PPM)), retenciones,
      advertencia: 'Liquidación orientativa generada por reglas. No sustituye la revisión del abogado ni del contador. Las tasas de retención las define el contador. ⚖️ VALIDAR fundamentos y tratamiento fiscal.'
    };
  }

  // Revisa si un renglón cae fuera del territorio o de la vigencia del mandato.
  function fueraDelMandato(t, l) {
    const out = [];
    const terr = norm(t && t.territorio);
    if (terr && !MUNDIAL.test(terr) && norm(l.territorio)) {
      if (!paisesDe(t.territorio).includes(pais(l.territorio))) out.push(`territorio ${l.territorio} fuera del mandato (${txt(t.territorio)})`);
    }
    const ini = aFecha(t && t.vigenciaInicio), fin = aFecha(t && t.vigenciaFin);
    if (ini || fin) {
      const r = rangoPeriodo(l.periodo);
      if (!r) out.push(`periodo "${l.periodo || 'sin periodo'}" que no se puede comparar con la vigencia`);
      else if ((fin && r.ini > iso(fin)) || (ini && r.fin < iso(ini))) out.push(`periodo ${l.periodo} fuera de la vigencia del mandato`);
      else if ((fin && r.fin > iso(fin)) || (ini && r.ini < iso(ini))) out.push(`periodo ${l.periodo} sólo en parte dentro de la vigencia`);
    }
    return out;
  }

  function calcularPago(p, t, ivaPpm, retenciones, hoy, fraccionPrevia) {
    t = t || null;
    const motivos = [], avisos = [];
    const derechos = t && Array.isArray(t.derechos) ? t.derechos.filter(d => propia(TIPOS, d)) : [];
    const mand = !!(t && t.mandato), via = !!(t && t.viaApoderado);
    const cubre = l => derechos.indexOf(l.tipo) >= 0;
    const deQShow = p.lineas.filter(l => l.receptor === 'qshow');
    const admin = deQShow.filter(l => mand && cubre(l));
    const fuera = deQShow.filter(l => !(mand && cubre(l)));
    const delApoderado = p.lineas.filter(l => via && l.receptor === 'apoderado' && cubre(l));
    const cobradas = admin.filter(l => l.cobrado), porCobrar = admin.filter(l => !l.cobrado);
    const sum = arr => arr.reduce((s, l) => s + l.centavos, 0n);
    const brutoLineas = sum(cobradas);
    // Fracciones: las del periodo (sólo lo que QShow cobró y administra) más el saldo previo; los centavos completos
    // entran al bruto como renglón "Fracciones acumuladas" y sólo se arrastra el resto.
    const fracPeriodo = cobradas.reduce((s, l) => s + l.fraccionU, 0n);
    const fracTotal = fracPeriodo + fraccionPrevia;
    const fracCent = cobradas.length ? fracTotal / CENT : 0n;
    const bruto = brutoLineas + fracCent;
    const cobradoFuera = sum(fuera.filter(l => l.cobrado));
    const noCubre = () => [...new Set(fuera.map(l => TIPOS[l.tipo].toLowerCase()))].join(' ni ');

    if ((mand || via) && !derechos.length && (deQShow.length || p.lineas.some(l => l.receptor === 'apoderado'))) motivos.push('El mandato no indica qué derechos cubre (autor, intérprete o productor): no se administra nada hasta capturarlos.');
    else if (!admin.length && fuera.length) motivos.push(mand ? `El mandato no cubre ${noCubre()}: esa parte no se administra.` : via ? 'Cobra un apoderado: QShow no tiene mandato de cobro y no puede pagar lo que recibió.' : 'Sin mandato firmado y validado (etapa C) que faculte a QShow a cobrar por este titular.');
    else if (admin.length && fuera.length) avisos.push({ titulo: 'parte fuera del mandato', detalle: cobradoFuera > 0n
      ? `QShow recibió ${fmt(cobradoFuera)} ${p.moneda} que el mandato no cubre (${noCubre()}): se trata como gestión sin mandato (ver alerta roja); no detiene el pago de lo mandatado.`
      : `El mandato no cubre ${noCubre()} (${fmt(sum(fuera))} ${p.moneda}, aún sin cobrar): esa parte no se administra, pero no detiene el pago de lo mandatado.`, fund: [F.cuentas, F.gestion] });

    const comPpm = mand || via ? aPpm(t.comision) : null;
    const okCom = comPpm !== null && comPpm > 0n && comPpm < PPM;
    if (admin.length) {
      if (!t.cuentaValidada) motivos.push('La cuenta bancaria del talento no está validada.');
      if (brutoLineas === 0n) motivos.push('Sin cobro confirmado: no hay dinero recibido que pagar todavía.');
      if (!okCom) motivos.push('La comisión pactada falta o está fuera de rango: debe ser mayor a 0 % y menor a 100 %, como en el contrato de la etapa C.');
      if (ivaPpm === null) motivos.push('La tasa de IVA de la comisión no es válida.');
      const ed = [...new Set(cobradas.filter(l => l.editora).map(l => l.editora))];
      if (ed.length) motivos.push(`Parte posiblemente cedida a ${ed.join(', ')}: revisar el contrato de edición antes de pagar.`);
      cobradas.forEach(l => fueraDelMandato(t, l).forEach(x => avisos.push({ titulo: 'fuera del alcance del mandato', detalle: `${l.concepto} (${l.plataforma || 'sin plataforma'}): ${x}. Confírmalo antes de pagar.`, fund: [F.cuentas] })));
    }

    const comision = admin.length && okCom ? (bruto * comPpm) / PPM : 0n;
    const iva = admin.length && okCom && ivaPpm !== null ? (comision * ivaPpm) / PPM : 0n;
    const ret = retenciones.filter(r => r.activa && !(t && t.retenciones && t.retenciones[r.id] === false)).map(r => {
      const tasa = aPpm(r.tasa);
      const base = r.base === 'bruto_menos_comision' ? bruto - comision : bruto;
      if (tasa === null && admin.length) motivos.push(`${r.nombre}: activa sin tasa validada.`);
      return { id: r.id, nombre: r.nombre, tasa: tasa === null ? null : rTexto(R(tasa, PPM)), base: r.base, centavos: tasa === null ? 0n : (base * tasa) / PPM, nota: r.nota || '' };
    });
    const retencionTotal = ret.reduce((s, r) => s + r.centavos, 0n);
    const neto = bruto - comision - iva - retencionTotal;
    if (neto < 0n) motivos.push('Las deducciones superan lo cobrado.');

    // Vía apoderado: la comisión es una cuenta por cobrar al mandante (cláusula sexta), no se descuenta.
    let porCobrarMandante = null;
    const brutoApod = sum(delApoderado.filter(l => l.cobrado));
    if (via && brutoApod > 0n) {
      if (!okCom) avisos.push({ titulo: 'comisión vía apoderado sin tasa', detalle: 'Falta la comisión pactada (mayor a 0 % y menor a 100 %) para calcular lo que el mandante debe a QShow.', fund: [] });
      else {
        const c = (brutoApod * comPpm) / PPM, i = ivaPpm !== null ? (c * ivaPpm) / PPM : 0n;
        porCobrarMandante = { base: num(brutoApod), comision: num(c), iva: num(i), total: num(c + i), apoderado: txt(t.apoderado),
          nota: `Lo cobró ${txt(t.apoderado) || 'el apoderado'}: QShow no lo recibe ni lo descuenta. El mandante paga la comisión de QShow contra este estado de cuenta (cláusula sexta).` };
      }
    }

    // Plazo de pago: días hábiles de la cláusula séptima desde la fecha de cobro.
    const dias = t && /^\d{1,2}$/.test(txt(t.diasPago)) && +t.diasPago > 0 ? +t.diasPago : null;
    const fechas = cobradas.map(l => aFecha(l.fechaCobro)).filter(Boolean).sort((a, b) => a - b);
    const vence = dias && fechas.length ? iso(sumarHabiles(fechas[0], dias)) : null;

    const informativo = !deQShow.length;
    const out = {
      id: p.id, nombre: p.nombre, clave: p.clave, moneda: p.moneda,
      mandato: mand, viaApoderado: via, cuentaValidada: !!(t && t.cuentaValidada),
      comisionPct: okCom ? rTexto(R(comPpm, PPM)) : null, ivaPct: ivaPpm === null ? null : rTexto(R(ivaPpm, PPM)),
      lineas: p.lineas.map(l => Object.assign({}, l, { centavos: num(l.centavos), cubetaCentavos: num(l.cubetaCentavos), fraccionExacto: fmtExacto(l.fraccionU), fraccionU: undefined, r: undefined,
        administrada: admin.indexOf(l) >= 0, deApoderado: delApoderado.indexOf(l) >= 0, apoderado: delApoderado.indexOf(l) >= 0 ? txt(t.apoderado) : '' })),
      bruto: num(bruto), fraccionesAplicadas: num(fracCent), porCobrar: num(sum(porCobrar)), noAdministrado: num(sum(fuera)), cobradoSinMandato: num(cobradoFuera),
      comision: num(comision), iva: num(iva),
      retenciones: ret.map(r => Object.assign(r, { centavos: num(r.centavos) })), retencionTotal: num(retencionTotal), neto: num(neto),
      porCobrarMandante, informativo,
      fraccionPreviaExacto: fmtExacto(fraccionPrevia), fraccionesPeriodoExacto: fmtExacto(fracPeriodo),
      saldoFraccionesExacto: fmtExacto(fracTotal - fracCent * CENT),
      diasPago: dias, vence, faltaPlazo: !!(cobradas.length && !dias), faltaFecha: cobradas.some(l => !l.fechaCobro),
      motivos, avisos, revisores: [], comprobante: ''
    };
    out.vencido = !!(vence && hoy > vence);
    // Periodos que cubre este pago: distinguen "otro periodo" (se puede pagar) de "mismo periodo con otros montos" (se bloquea).
    out.periodos = [...new Set(cobradas.map(l => norm(l.periodo) || 'sin periodo'))].sort();
    out.huella = [out.id, out.bruto, out.comision, out.iva, out.retencionTotal, out.neto, out.mandato, out.cuentaValidada, out.comisionPct, out.ivaPct,
      ret.map(r => r.id + ':' + r.tasa).join(','), out.lineas.filter(l => l.administrada && l.cobrado).map(l => [l.periodo, l.plataforma, l.filas.join('.'), l.centavos].join(':')).join(','), out.fraccionPreviaExacto].join('|');
    out.estado = estadoDe(out);
    return out;
  }

  /* ---------------- flujo de pago: doble revisión y comprobante ---------------- */
  function estadoDe(p) {
    if (p.informativo && !p.motivos.length) return 'informativo';
    if (p.motivos.length) return 'pendiente';
    if (p.comprobante) return 'pagado';
    const n = new Set(p.revisores.map(norm)).size;
    return n >= 2 ? 'autorizado' : n === 1 ? 'en_revision' : 'por_revisar';
  }

  function revisar(pago, revisor) {
    const r = txt(String(revisor == null ? '' : revisor).replace(INVISIBLES, '')).replace(/\s+/g, ' ');
    if (!pago) return { ok: false, error: 'No existe el pago.' };
    if (pago.estado === 'informativo') return { ok: false, error: 'No hay pago de QShow que revisar: este dinero no lo recibió QShow.' };
    if (pago.estado === 'pendiente') return { ok: false, error: 'Un pago pendiente no se revisa: primero resuelve sus motivos.' };
    if (pago.estado === 'pagado') return { ok: false, error: 'El pago ya está pagado.' };
    if (!/^[\p{L}\p{M}\p{N} .'-]{2,80}$/u.test(r)) return { ok: false, error: 'Escribe el nombre del revisor: de 2 a 80 letras, números, espacios, punto, apóstrofo o guion.' };
    if (pago.revisores.some(x => norm(x) === norm(r))) return { ok: false, error: 'Ese revisor ya revisó este pago: se requieren dos revisores distintos.' };
    if (new Set(pago.revisores.map(norm)).size >= 2) return { ok: false, error: 'El pago ya tiene sus dos revisiones.' };
    const p = Object.assign({}, pago, { revisores: pago.revisores.concat(r) });
    p.estado = estadoDe(p);
    return { ok: true, pago: p };
  }

  const RX_COMPROBANTE = /^[\wÀ-ſ .()\[\]#,+-]{1,120}\.(pdf|png|jpe?g|xml)$/i;
  function pagar(pago, comprobante) {
    const c = txt(comprobante);
    if (!pago) return { ok: false, error: 'No existe el pago.' };
    if (pago.estado !== 'autorizado') return { ok: false, error: 'Sólo se marca como pagado un pago con dos revisiones distintas.' };
    if (!RX_COMPROBANTE.test(c) || /\.\./.test(c)) return { ok: false, error: 'El comprobante debe ser sólo un nombre de archivo PDF, PNG, JPG o XML, sin carpetas.' };
    const p = Object.assign({}, pago, { comprobante: c, vencido: false, pagadoTarde: !!pago.vencido });
    p.estado = estadoDe(p);
    return { ok: true, pago: p };
  }

  // Alertas que siguen vigentes: la de plazo vencido desaparece cuando el pago ya está pagado.
  function alertasVigentes(res) {
    const pagados = new Set(res.pagos.filter(p => p.estado === 'pagado').map(p => p.id));
    return res.alertas.filter(a => !(a.pago && pagados.has(a.pago)));
  }

  /* Historial por llave (titular|moneda): cada pago guardado conserva sus periodos, para no confundir un periodo
     ya pagado con uno nuevo. Registro: { id: { pagos: [{ periodos, huella, revisores, comprobante }] } }.
     Fracciones: { id: { pagos: [{ periodos, huella, entrada, salida }] } }. Se acepta la forma antigua (un solo pago). */
  const TOPE_HISTORIAL = 500;
  function historial(x) {
    if (!obj(x)) return [];
    if (Array.isArray(x.pagos)) return x.pagos.filter(obj);
    return typeof x.huella === 'string' ? [x] : [];
  }
  const periodosDe = x => Array.isArray(x && x.periodos) ? x.periodos.filter(y => typeof y === 'string') : [];
  // ¿Se solapan dos periodos? Por rango de fechas cuando ambos se entienden (2024-T1 y 2024-01 se solapan); si no, por texto.
  const solapan = (a, b) => { const ra = rangoPeriodo(a), rb = rangoPeriodo(b); return ra && rb ? ra.ini <= rb.fin && rb.ini <= ra.fin : a === b; };
  // ¿Comparten periodo? Sin periodos en alguno de los dos se asume que sí (lo más seguro: bloquea o reproduce).
  // Las entradas antiguas sin periodos cruzan con todo: reproducen su entrada y no arrastran su salida.
  const cruza = (x, p) => { const g = periodosDe(x); return !g.length || !p.periodos.length || p.periodos.some(y => g.some(z => solapan(y, z))); };
  const entradaQueCruza = (hist, p) => hist.find(x => cruza(x, p)) || null;
  // Motivo para no pagar sin conciliar: el pago abarca varios pagos guardados, o va antes de uno ya pagado, o su
  // periodo no se puede ordenar frente a los pagados. Evita contar dos veces (o perder) el saldo de fracciones.
  function conflictoDeOrden(hist, p) {
    const pagados = hist.filter(x => x.comprobante || typeof x.salida === 'string');
    const cruzan = pagados.filter(x => cruza(x, p));
    if (cruzan.length > 1) return `El pago abarca periodos que se pagaron por separado (${cruzan.map(x => periodosDe(x).join(', ')).join(' / ')}): concilia antes de pagar.`;
    if (cruzan.length) return null;
    const otros = pagados.filter(x => periodosDe(x).length);
    if (!otros.length) return null;
    const inicios = p.periodos.map(y => rangoPeriodo(y));
    if (!p.periodos.length || inicios.some(r => !r)) return 'El periodo de este pago no se puede ordenar frente a los ya pagados (usa AAAA, AAAA-MM, AAAA-MM-DD o AAAA-T1..T4): concilia el saldo de fracciones antes de pagar.';
    const desde = inicios.map(r => r.ini).sort()[0];
    const despues = otros.filter(x => periodosDe(x).some(y => { const r = rangoPeriodo(y); return !r || r.ini > desde; }));
    if (despues.length) return `Ya se pagaron periodos posteriores (${despues.map(x => periodosDe(x).join(', ')).join(' / ')}): pagar un periodo anterior fuera de orden requiere conciliar el saldo de fracciones.`;
    return null;
  }
  const bloquear = (p, m) => { const q = Object.assign({}, p, { motivos: p.motivos.concat(m) }); q.estado = estadoDe(q); return q; };
  // Agrega o reemplaza en el historial la entrada que comparte periodo con el pago.
  function anotar(prev, id, p, dato) {
    const hist = historial(prev && propia(prev, id) ? prev[id] : null).filter(x => !cruza(x, p));
    return { pagos: hist.concat(Object.assign({ periodos: p.periodos.slice(), huella: p.huella }, dato)).slice(-TOPE_HISTORIAL) };
  }
  // Copia segura del objeto guardado (sin claves peligrosas).
  const copia = prev => { const o = {}; if (obj(prev)) Object.keys(prev).forEach(k => { if (!CLAVE_MALA(k) && obj(prev[k])) o[k] = prev[k]; }); return o; };

  // Aplica revisiones guardadas. Busca en el historial el pago que comparte periodo con éste: si es idéntico (misma
  // huella) lo reproduce; si cambió y ya tenía comprobante, lo bloquea (evita doble pago). Sin cruce, es un pago nuevo.
  function aplicarRegistro(res, registro) {
    registro = registro || {};
    res.pagos = res.pagos.map(p => {
      const hist = historial(propia(registro, p.id) ? registro[p.id] : null);
      const conflicto = p.estado === 'informativo' ? null : conflictoDeOrden(hist, p);
      if (conflicto) return bloquear(p, conflicto);
      const g = entradaQueCruza(hist, p);
      if (g && g.comprobante && g.huella !== p.huella) {
        const q = Object.assign({}, p, { motivos: p.motivos.concat(`Ya se marcó un pago anterior (comprobante ${g.comprobante}) con otros montos o condiciones para este periodo: concilia y paga sólo la diferencia.`), pagoPrevio: g.comprobante });
        q.estado = estadoDe(q);
        return q;
      }
      if (!g || g.huella !== p.huella || p.estado === 'pendiente' || p.estado === 'informativo') return p;
      let q = p;
      (Array.isArray(g.revisores) ? g.revisores : []).forEach(r => { const x = revisar(q, r); if (x.ok) q = x.pago; });
      if (g.comprobante) { const x = pagar(q, g.comprobante); if (x.ok) q = x.pago; }
      return q;
    });
    res.alertas = alertasVigentes(res);
    return res;
  }
  // Registro actualizado: el anterior más las revisiones y comprobantes de esta liquidación.
  const registroDe = (res, prev) => {
    const o = copia(prev);
    res.pagos.forEach(p => { if (p.revisores.length || p.comprobante) o[p.id] = anotar(o, p.id, p, { revisores: p.revisores.slice(), comprobante: p.comprobante }); });
    return o;
  };
  // Saldos de fracciones actualizados con los pagos ya pagados. entrada: saldo previo que usó ese pago; salida: el
  // resto que pasa al periodo siguiente.
  const sinComas = s => String(s || '').replace(/,/g, '');
  const fraccionesDe = (res, prev) => {
    const o = copia(prev);
    res.pagos.forEach(p => { if (p.estado === 'pagado') o[p.id] = anotar(o, p.id, p, { entrada: sinComas(p.fraccionPreviaExacto), salida: sinComas(p.saldoFraccionesExacto) }); });
    return o;
  };
  // Orden de periodos: por fecha cuando se entienden; si no, por texto.
  const inicio = s => { const r = rangoPeriodo(s); return r ? r.ini : null; };
  const fin = s => { const r = rangoPeriodo(s); return r ? r.fin : null; };
  // Liquida con los saldos guardados. Periodo ya pagado: reproduce con la entrada de ese pago. Periodo nuevo: parte de
  // la salida del pago más reciente cuyos periodos sean todos anteriores al primero del pago. Así nunca se consumen
  // dos veces las fracciones de un periodo.
  function liquidarConSaldos(e, guardado) {
    const g = obj(guardado) ? guardado : {};
    const base = liquidar(Object.assign({}, e, { fraccionesPrevias: {} }));    // los periodos no dependen del saldo previo
    const mapa = {};
    base.pagos.forEach(p => {
      const hist = historial(propia(g, p.id) ? g[p.id] : null);
      if (!hist.length) return;
      const pagado = entradaQueCruza(hist, p);
      if (pagado) { if (typeof pagado.entrada === 'string') mapa[p.id] = pagado.entrada; return; }
      if (!p.periodos.length || p.periodos.some(y => !inicio(y))) return;   // sin orden posible: aplicarRegistro lo bloquea
      const desde = p.periodos.map(inicio).sort()[0];
      const previos = hist.filter(x => periodosDe(x).length && periodosDe(x).every(y => fin(y) && fin(y) < desde) && typeof x.salida === 'string')
        .sort((x, y) => (periodosDe(x).map(fin).sort().pop() < periodosDe(y).map(fin).sort().pop() ? -1 : 1));
      if (previos.length) mapa[p.id] = previos[previos.length - 1].salida;
    });
    return Object.keys(mapa).length ? liquidar(Object.assign({}, e, { fraccionesPrevias: mapa })) : base;
  }

  /* ---------------- estado de cuenta del talento ---------------- */
  function estadoDeCuenta(res, nombre, opts) {
    const ocultar = !!(opts && opts.ocultarPorcentajes);
    const k = norm(nombre);
    const ps = res.pagos.filter(p => p.clave === k);
    return {
      talento: ps.length ? ps[0].nombre : txt(nombre), obra: res.obra, ocultarPorcentajes: ocultar,
      monedas: ps.map(p => {
        const ded = [];
        if (ocultar) ded.push({ concepto: 'Administración de QShow (comisión e IVA)', monto: fmt(p.comision + p.iva) });
        else {
          ded.push({ concepto: `Comisión de QShow (${p.comisionPct || 'sin definir'})`, monto: fmt(p.comision) });
          ded.push({ concepto: `IVA de la comisión (${p.ivaPct || 'sin definir'})`, monto: fmt(p.iva) });
        }
        if (p.estado === 'informativo') ded.length = 0;
        p.retenciones.filter(r => !(p.estado === 'informativo' && !r.centavos)).forEach(r => ded.push({ concepto: ocultar || !r.tasa ? r.nombre + (r.tasa ? '' : ' (tasa por validar)') : `${r.nombre} (${r.tasa})`, monto: fmt(r.centavos) }));
        const pcm = p.porCobrarMandante;
        return {
          moneda: p.moneda, estado: ESTADOS[p.estado], estadoClave: p.estado, motivos: p.motivos.slice(),
          renglones: p.lineas.filter(l => (l.administrada || l.deApoderado) && l.cobrado).map(l => {
            const x = { concepto: l.concepto, detalle: `${l.rol} · ${USOS[l.uso]} · ${l.plataforma || 'sin plataforma'} · ${l.periodo || 'sin periodo'}`, monto: fmt(l.centavos),
              totalCubeta: fmt(l.cubetaCentavos), filas: l.filas.slice(), fechaCobro: l.fechaCobro || null, deApoderado: !!l.deApoderado };
            if (l.deApoderado) x.cobradoPor = `cobrado por ${l.apoderado || 'el apoderado'}`;
            if (!ocultar) x.participacion = l.pct + (l.fuente === 'pacto' ? '' : ` (${l.fuente})`);
            return x;
          }).concat(p.fraccionesAplicadas ? [{ concepto: 'Fracciones acumuladas', detalle: 'Centavos completos de fracciones de este periodo y de periodos anteriores', monto: fmt(p.fraccionesAplicadas), totalCubeta: null, filas: [], fechaCobro: null, deApoderado: false }] : []),
          bruto: fmt(p.bruto), deducciones: ded, neto: fmt(p.neto),
          porCobrar: p.porCobrar ? fmt(p.porCobrar) : null, noAdministrado: p.noAdministrado ? fmt(p.noAdministrado) : null,
          saldoFracciones: p.saldoFraccionesExacto, vence: p.vence,
          porCobrarMandante: pcm ? { base: fmt(pcm.base), monto: ocultar ? fmt(pcm.total) : null, comision: ocultar ? null : fmt(pcm.comision), iva: ocultar ? null : fmt(pcm.iva), total: fmt(pcm.total), nota: pcm.nota } : null,
          comprobante: p.comprobante || null
        };
      }),
      nota: 'Montos truncados al centavo, sin redondeo. Cada moneda se liquida por separado. Lo reportado que aún no se cobra no se paga ni genera comisión. Las fracciones de centavo son tuyas: se acumulan de un periodo a otro.',
      rendicion: ps.some(p => p.viaApoderado) && !ps.some(p => p.mandato)
        ? 'Estado de cuenta elaborado con la información del apoderado (cláusula séptima); la rendición de cuentas de lo cobrado corresponde al apoderado (cláusula tercera bis).'
        : ocultar
        ? 'Versión resumida: no es la rendición de cuentas. El detalle completo (participaciones, comisión e IVA desglosados) está a disposición del talento cuando lo pida y se entrega en todo caso al terminar el mandato (Código de Comercio, art. 298; supletoriamente, Código Civil Federal, arts. 2569 y 2570).'
        : 'Rendición de cuentas del mandatario (Código de Comercio, art. 298; supletoriamente, Código Civil Federal, arts. 2569 y 2570).'
    };
  }

  return { VERSION, liquidar, revisar, pagar, aplicarRegistro, alertasVigentes, registroDe, fraccionesDe, liquidarConSaldos, estadoDeCuenta, desdeContratoC, desdeCruceD, normalizarCruce,
    aUnidades, aPpm, fmt, fmtExacto, sumarHabiles, rangoPeriodo, USOS, TIPOS, RECEPTORES, ESTADOS, RETENCIONES_BASE, AVISOS_FISCALES, FUNDAMENTOS: F };
});
