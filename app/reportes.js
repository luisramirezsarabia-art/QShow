/*
 * QShow · Etapa D · Reportes de regalías: lectura de CSV y cruce contra el repertorio.
 * Reglas explicables, sin conexión externa y sin IA. No convierte monedas: agrupa por moneda.
 * ⚖️ VALIDAR: las referencias legales son de orientación y se verifican antes de usarse en un escrito.
 *
 * ───────────────────────── FORMATO DE SALIDA (contrato con la etapa E) ─────────────────────────
 * La interfaz guarda el resultado de cruzar() en localStorage con la clave 'qshow.etapaD.cruce'
 * (JSON). Versión del formato: '1'. Campos estables:
 *
 * {
 *   formato: '1',                     // cambia sólo si se rompe la compatibilidad
 *   generado: '2026-12-11T18:00:00.000Z',
 *   liquidable: true | false,         // false si las facultades fueron simuladas o de ejemplo: la etapa E NO liquida
 *   reportes: [{ id: 'R1', nombre, tipoFuente, parteDelTitular, fechaCobro, filas, avisos: [texto] }],
 *                                     // fechaCobro: 'AAAA-MM-DD' en que el pago de ese reporte se acreditó a QShow ('' si aún no)
 *                                     // parteDelTitular: true = el estado de cuenta ya viene a nombre del titular
 *   filas: [{                         // una por renglón de datos de cada CSV, en el orden de lectura
 *     id: 'R1-3',                     // reporte + número de renglón del archivo (encabezado = 1)
 *     reporte: 'R1', linea: 3,
 *     periodo, plataforma, territorio, titulo, isrc, iswc,   // texto normalizado ('' si falta)
 *     reproducciones: 1200 | null,
 *     monto: 12.345678 | null,        // en la moneda original, sin convertir ni redondear
 *     montoTexto: '1.480,50',         // el texto original de la celda del CSV ('' si la fila no vino de leerCSV)
 *     moneda: 'MXN' | '',
 *     tipoFuente: 'distribuidora' | 'mlc' | 'sociedad' | 'sociedadConexos' | null,
 *                                     // sociedad = autores; sociedadConexos = intérpretes o productores (paga fonograma)
 *     derecho: 'autor' | 'fonograma' | null,  // autor = composición; fonograma = intérprete o productor
 *     estado: 'cruzada'               // cruce firme (ISRC o ISWC) y con facultad de cobro activa
 *           | 'ajuste'                // monto negativo (anulación o devolución); ver 'cobrable'
 *           | 'porConfirmar'          // cruce sólo por título, identificadores contradictorios o territorio dudoso
 *           | 'sinFacultad'           // la obra existe, pero el mandato no cubre ese derecho, el cobro o el territorio
 *           | 'sinCruce'              // no corresponde a ninguna obra del repertorio: posible reclamo
 *           | 'duplicada'             // repite una fila ya leída (mismo derecho, periodo, plataforma, territorio, identificador, usos, monto y moneda)
 *           | 'invalida',             // sin tipo de reporte, sin monto legible o sin moneda
 *     motivo: 'texto para el equipo',
 *     cruce: null | { por: 'isrc' | 'iswc' | 'titulo', obra, iswc, grabacion, isrc },
 *     titulares: [{ nombre, tipo: 'autor' | 'interprete' | 'productor', pct: 60 | null }],
 *                                     // pct: participación capturada en la etapa B; null = no capturada (autor) o según contrato (fonograma)
 *     montoEsParteDelTitular: true | false,  // true: no volver a aplicar pct sobre el monto
 *     fechaCobro: '2026-11-05' | '',  // del reporte; la etapa E sólo da por cobrada (y cobra comisión sobre) la fila que la trae
 *     cobrable: true | false          // true = entra a la liquidación de la etapa E (cruzadas y ajustes cruzados con facultad)
 *   }],
 *   // Reglas de titular: distribuidora paga al titular de la cuenta (normalmente el productor); si sólo
 *   // hay mandato del intérprete, la fila queda porConfirmar. Autor con editora capturada: porConfirmar.
 *   // pct es el reparto entre autores de la etapa B; no se reaplica si montoEsParteDelTitular.
 *   resumen: { total, cruzada, ajuste, porConfirmar, sinFacultad, sinCruce, duplicada, invalida },
 *   totales: { MXN: { cobrable, ajustes, neto, porConfirmar, sinFacultad, sinCruce, duplicada, reproducciones } },
 *     // reproducciones = usos brutos de filas cobrables positivas (las anulaciones no restan usos);
 *     // cobrable = suma de montos positivos cobrables; ajustes = suma de negativos cobrables (≤ 0);
 *     // neto = cobrable + ajustes. Las demás cifras son informativas y NO se liquidan.
 *   porObra: [{ obra, moneda, monto, reproducciones, filas }],        // sólo filas cobrables (monto neto)
 *   porGrabacion: [{ obra, grabacion, isrc, moneda, monto, reproducciones, filas }],
 *   porPlataforma: [{ plataforma, moneda, monto, reproducciones, filas }],
 *   pendientes: [{ fila: 'R1-3', estado, texto, accion }],   // estado 'aviso' = advertencia de formato (ISRC o ISWC); no cambia la fila
 *   avisos: [texto],
 *   fundamentos: { clave: { cita, texto } },          // referencias legales usadas (⚖️ VALIDAR)
 *   origen: { repertorio, facultades, simulado },   // lo agrega la interfaz: de dónde salieron obras y facultades
 *   advertencia: texto
 * }
 *
 * Facultades de entrada (facultadesPorObra de la etapa C) aceptan además, opcionales: fechaInicio,
 * fechaFin y fechaRevocacion ('AAAA-MM-DD'), y revocado: true. Periodo posterior al fin o a la revocación:
 * sinFacultad; anterior al inicio, parcial, mandato ya terminado al cruzar, revocado sin fecha o periodo
 * ilegible: porConfirmar. Sin fechas, la
 * vigencia no se verifica y la fila queda porConfirmar (salvo facultades simuladas).
 * Reglas de emisor: una sociedad de conexos siempre paga fonograma y The MLC siempre composición, diga lo
 * que diga la columna de derecho. The MLC con territorio distinto de US: porConfirmar. Pago de sociedad de
 * gestión mexicana (SACM, SOMEXFON, ANDI, EJE o territorio MX): porConfirmar, cobrable false y
 * sociedadMx: true; lo cobra el socio (LFDA 195) y QShow sólo concilia, sin comisión. La sociedad se
 * identifica por heurística sobre el nombre del archivo y la columna de emisor: si aparece una sigla
 * mexicana gana sobre una extranjera (por ejemplo, "bmi_andi.csv" se clasifica como mexicana por "andi"). Sociedad de conexos: ANDI o EJE pagan al intérprete y SOMEXFON
 * al productor (se lee del nombre del archivo o de la columna de emisor); si no se sabe, porConfirmar.
 *
 * La etapa E liquida sólo si liquidable === true y sólo filas con cobrable === true, por moneda y por titular (titulares[].pct),
 * y aplica la comisión del mandato. Montos sin redondear: el redondeo se hace al mostrar o al pagar.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowReportes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CLAVE = 'qshow.etapaD.cruce';
  const FORMATO = '1';

  const CCOM = ' (o Código de Comercio, arts. 298, 307 y 308, si es comisión mercantil ⚖️ VALIDAR)';
  const F = {
    gestion: { cita: 'LFDA, arts. 192 y siguientes ⚖️ VALIDAR', texto: 'Las sociedades de gestión colectiva recaudan y entregan a autores y titulares de derechos conexos las cantidades que se generan a su favor.' },
    cuentas: { cita: 'Código Civil Federal, arts. 2569, 2570 y 2571 ⚖️ VALIDAR' + CCOM, texto: 'El mandatario está obligado a dar al mandante cuentas exactas de su administración, conforme al convenio, si lo hubiere; no habiéndolo, cuando el mandante lo pida, y en todo caso al fin del contrato (art. 2569); debe entregar al mandante todo lo que haya recibido en virtud del poder (art. 2570); y lo anterior se observa aunque lo recibido no fuere debido al mandante (art. 2571).' },
    apoderado: { cita: 'LFDA, arts. 195 y 196; RLFDA, arts. 109 a 113 ⚖️ VALIDAR', texto: 'Los legitimados eligen ejercer sus derechos en forma individual, por apoderado o a través de la sociedad; si dieron mandato a la sociedad, no cobran por sí mismos salvo que lo revoquen (art. 195). Si el socio opta por apoderado, éste debe ser persona física autorizada por el Instituto y el poder no es sustituible ni delegable (art. 196; RLFDA 109-113).' },
    apoderadoQShow: { cita: 'Conclusión de QShow ⚖️ VALIDAR', texto: 'Por lo anterior, QShow, persona moral, no puede ser el apoderado del socio ante una sociedad de gestión mexicana: lo que ésta paga lo cobra el socio o su apoderado persona física, y QShow sólo concilia. Las sociedades extranjeras (por ejemplo ASCAP, BMI o PRS) se rigen por su propia ley y contratos.' },
    mandato: { cita: 'Código Civil Federal, art. 2562 ⚖️ VALIDAR', texto: 'El mandatario, en el desempeño de su encargo, se sujeta a las instrucciones recibidas del mandante y en ningún caso puede proceder contra disposiciones expresas del mismo.' },
    modalidades: { cita: 'RLFDA, art. 108 ⚖️ VALIDAR', texto: 'Los apoderados o la sociedad, según el caso, únicamente podrán ejercitar aquellos derechos cuya administración o gestión se les hubiere expresamente conferido.' },
    interprete: { cita: 'LFDA, arts. 117 bis y 133 ⚖️ VALIDAR', texto: 'El intérprete tiene derecho irrenunciable a percibir una remuneración por el uso de sus interpretaciones, incluida su comunicación pública y su puesta a disposición (art. 117 bis). La comunicación pública del fonograma comercial se paga y, sin acuerdo, se divide por partes iguales entre intérpretes y productores (art. 133).' },
    productor: { cita: 'LFDA, arts. 131 y 131 bis ⚖️ VALIDAR', texto: 'El productor de fonogramas tiene el derecho de autorizar o prohibir su reproducción, distribución, puesta a disposición y otros usos, y a percibir una remuneración por su uso o explotación con fines de lucro.' },
    sociedades: { cita: 'Nota práctica ⚖️ VALIDAR', texto: 'En México, la parte de los intérpretes suelen recaudarla ANDI o EJE y la de los productores SOMEXFON; la de los autores, SACM. Cada sociedad paga sólo a sus representados.' },
    vigencia: { cita: 'Código Civil Federal, arts. 2595, 2604, 2569 y 2570 ⚖️ VALIDAR' + CCOM, texto: 'El mandato termina, entre otras causas, por la revocación (fr. I), la muerte del mandante o del mandatario (fr. III) y el vencimiento del plazo (fr. V). Terminado, lo que el mandatario, sabiendo que ha cesado el mandato, hiciere con un tercero que ignora el término de la procuración, no obliga al mandante, fuera del caso del art. 2597 (art. 2604); sólo rinde cuentas y entrega lo recibido (arts. 2569-2570).' },
    notificacion: { cita: 'Código Civil Federal, art. 2597 ⚖️ VALIDAR' + CCOM, texto: 'Cuando el mandato se dio para tratar con determinada persona, el mandante debe notificarle la revocación, so pena de quedar obligado por los actos del mandatario ejecutados después, si esa persona obró de buena fe (CCF 2597; regla general en contrario: art. 2604; en comisión mercantil, CCom 307).' }
  };

  /* ───────────── Utilidades ───────────── */
  const norm = s => String(s == null ? '' : s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const limpiarId = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Quita lo que va entre paréntesis o corchetes con un solo recorrido (sin expresiones con retroceso).
  function sinParentesis(s) {
    let out = '', nivel = 0;
    for (const c of s) { if (c === '(' || c === '[') nivel++; else if ((c === ')' || c === ']') && nivel) { nivel--; out += ' '; } else if (!nivel) out += c; }
    return nivel ? out + ' ' : out;
  }
  const titNorm = s => sinParentesis(norm(String(s == null ? '' : s).slice(0, 300))).replace(/[^a-z0-9ñ]+/g, ' ').trim();
  const MAX_CELDA = 500, MAX_FILAS = 50000, MAX_AVISOS = 20, MAX_MONTO = 1e12;

  function isrcValido(v) { return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(v); }
  function iswcValido(v) {
    if (!/^T\d{10}$/.test(v)) return false;
    const d = v.slice(1).split('').map(Number);
    let s = 1; for (let i = 0; i < 9; i++) s += (i + 1) * d[i];
    return (10 - (s % 10)) % 10 === d[9];
  }

  // Número tolerante: "1,234.56", "1.234,56", "$ 12.50", "(3.20)" = −3.20, "-0,0045".
  // Con separador ';' una coma suelta se lee como decimal; con ',' se usa la regla de miles.
  function numero(x, sepCampo) {
    let s = String(x == null ? '' : x).trim();
    if (!s) return null;
    let neg = false;
    s = s.replace(/[\u2212\u2012\u2013]/g, '-');
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[\s$€£]/g, '').replace(/^[A-Za-z]{3}|[A-Za-z]{3}$/g, '');
    if (/^-/.test(s)) { neg = true; s = s.slice(1); }
    else if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    if (/^\d+(\.\d+)?e[-+]?\d{1,3}$/i.test(s)) { const n = Number(s); return isFinite(n) && n <= MAX_MONTO ? (neg ? -n : n) : null; }
    if (!/^\d[\d.,]*$/.test(s) || /[.,]$/.test(s)) return null;
    const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (c > -1 && p > -1) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c > -1) {
      const miles = /^\d{1,3}(,\d{3})+$/.test(s);
      if (sepCampo !== ';' && miles) s = s.replace(/,/g, '');
      else if (s.split(',').length === 2) s = s.replace(',', '.');
      else return null;
    } else if (p > -1 && sepCampo === ';' && /^\d{1,3}\.\d{3}$/.test(s)) {
      s = s.replace('.', ''); // con ';' (Excel en español) el punto aislado con tres dígitos es de miles: 1.250 = 1250
    } else if (p > -1 && s.split('.').length > 2) {
      if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return null;
      s = s.replace(/\./g, '');
    }
    const n = Number(s);
    if (!isFinite(n) || n > MAX_MONTO) return null;
    return neg && n !== 0 ? -n : n;
  }
  const r6 = n => Math.round(n * 1e6) / 1e6;

  /* ───────────── Lector de CSV ───────────── */
  // RFC 4180 con tolerancias: BOM, separador ',' ';' o tabulador (se detecta en el encabezado),
  // comas y saltos de línea dentro de comillas, comillas dobles escapadas, CRLF.
  function partirCSV(texto) {
    let t = String(texto == null ? '' : texto);
    if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    const primera = (t.split(/\r\n|\r|\n/).find(l => l.trim()) || '');
    const cuenta = ch => { let n = 0, q = false; for (const c of primera) { if (c === '"') q = !q; else if (!q && c === ch) n++; } return n; };
    const cand = [',', ';', '\t'].map(ch => [ch, cuenta(ch)]).sort((a, b) => b[1] - a[1]);
    const sep = cand[0][1] > 0 ? cand[0][0] : ',';
    const filas = []; let fila = [], campo = '', q = false, i = 0, linea = 1, inicio = 1;
    const cerrarCampo = () => { fila.push(campo); campo = ''; };
    const cerrarFila = () => { cerrarCampo(); filas.push({ celdas: fila, linea: inicio }); fila = []; };
    while (i < t.length) {
      const c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i += 2; continue; } q = false; i++; continue; }
        if (c === '\n') linea++;
        campo += c; i++; continue;
      }
      if (c === '"' && campo.trim() === '') { campo = ''; q = true; i++; continue; }
      if (c === sep) { cerrarCampo(); i++; continue; }
      if (c === '\r') { if (t[i + 1] !== '\n') { cerrarFila(); linea++; inicio = linea; } i++; continue; }
      if (c === '\n') { cerrarFila(); linea++; inicio = linea; i++; continue; }
      campo += c; i++;
    }
    if (campo !== '' || fila.length) cerrarFila();
    return { sep, filas: filas.filter(f => f.celdas.some(x => String(x).trim() !== '')), comillaAbierta: q };
  }

  // Nombres de columna aceptados (normalizados, sin acentos). El primero que aparezca gana.
  const ALIAS = {
    periodo: ['periodo', 'period', 'reporting period', 'statement period', 'mes', 'month', 'sales period', 'fecha', 'date'],
    plataforma: ['plataforma', 'platform', 'store', 'dsp', 'servicio', 'service', 'tienda', 'usuario', 'licensee', 'retailer'],
    territorio: ['territorio', 'territory', 'country', 'pais', 'country code', 'codigo de pais', 'market'],
    titulo: ['titulo', 'title', 'track title', 'song title', 'work title', 'titulo de la obra', 'obra', 'track', 'cancion', 'release title'],
    isrc: ['isrc', 'codigo isrc', 'isrc code'],
    iswc: ['iswc', 'codigo iswc', 'iswc code'],
    reproducciones: ['reproducciones', 'streams', 'plays', 'quantity', 'units', 'usos', 'cantidad', 'qty', 'uses', 'ejecuciones'],
    monto: ['monto', 'amount', 'royalty', 'royalties', 'net revenue', 'net amount', 'importe', 'earnings', 'regalias', 'payable', 'total', 'monto neto', 'amount payable'],
    moneda: ['moneda', 'currency', 'divisa', 'currency code'],
    fuente: ['fuente', 'source', 'reportante', 'emisor', 'licensor'],
    derecho: ['derecho', 'tipo de derecho', 'right type', 'right', 'rights type'],
    tipo: ['tipo', 'transaction type', 'tipo de movimiento', 'movimiento', 'concepto', 'type']
  };

  function mapearColumnas(encabezado) {
    const h = encabezado.map(x => norm(x).replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' '));
    const m = {}, usadas = new Set();
    Object.keys(ALIAS).forEach(k => {
      for (const a of ALIAS[k]) { const i = h.indexOf(a); if (i > -1 && !usadas.has(i)) { m[k] = i; usadas.add(i); return; } }
    });
    return m;
  }

  function tipoFuenteDe(texto) {
    const x = norm(texto).replace(/[_.\-]+/g, ' ');
    if (!x) return null;
    if (/\bmlc\b|mechanical licensing/.test(x)) return 'mlc';
    if (/somexfon|\beje\b|\bandi\b|interpretes|ejecutantes|productores de fonogramas|conexos/.test(x)) return 'sociedadConexos';
    if (/sociedad|gestion|sacm|ascap|\bbmi\b|sesac|\bprs\b|sgae|collective|\bcmo\b/.test(x)) return 'sociedad';
    if (/distribu|digital|aggregat|\blabel\b|sello|tunecore|cd ?baby|distrokid|believe|orchard|onerpm/.test(x)) return 'distribuidora';
    return null;
  }
  const TIPOS_FUENTE = { distribuidora: 'Distribuidora digital', mlc: 'The MLC', sociedad: 'Sociedad de autores', sociedadConexos: 'Sociedad de intérpretes o productores' };
  // Subtipo de una sociedad de conexos por su nombre: 'interprete' | 'productor' | null.
  function conexosDe(nombre) {
    const x = norm(nombre).replace(/[_.\-]+/g, ' ');
    const i = /\beje\b|\bandi\b|interpretes|ejecutantes/.test(x), p = /somexfon|productores/.test(x);
    if (i && !p) return 'interprete';
    if (p && !i) return 'productor';
    return null;
  }
  // Territorio de la fila en código de dos letras cuando se reconoce ('mx', 'México', 'USA' → MX, US).
  function codigoTerritorio(t) {
    const s = String(t == null ? '' : t).trim().toUpperCase();
    const n = norm(s).replace(/[^a-z]+/g, ' ').trim();
    if (/^(mexico|mex|estados unidos mexicanos)$/.test(n)) return 'MX';
    if (/^(usa|eua|e u a|ee uu|eeuu|estados unidos( de america)?|united states( of america)?)$/.test(n)) return 'US';
    return s;
  }
  // Emisor mexicano o extranjero por el nombre del reporte o la columna de emisor.
  const SOC_MX = /\bsacm\b|somexfon|\bandi\b|\beje\b|sociedad de autores y compositores|asociacion nacional de interpretes|ejecutantes musicales/;
  const SOC_EXT = /\bascap\b|\bbmi\b|\bsesac\b|\bprs\b|\bgema\b|\bsgae\b|\bsacem\b|\bsocan\b|\bppl\b|soundexchange/;
  const esSociedad = t => t === 'sociedad' || t === 'sociedadConexos';

  // leerCSV(texto, opciones?) → { sep, columnas, faltan, filas, avisos }
  // opciones: { nombre: 'archivo.csv', tipoFuente: 'distribuidora'|'mlc'|'sociedad' }
  function leerCSV(texto, op) {
    op = op || {};
    const { sep, filas: crudas, comillaAbierta } = partirCSV(texto);
    const avisos = [];
    if (!crudas.length) return { sep, columnas: {}, faltan: ['titulo', 'monto', 'moneda'], filas: [], avisos: ['El archivo está vacío.'] };
    const enc = crudas[0].celdas;
    const col = mapearColumnas(enc);
    const faltan = ['titulo', 'monto', 'moneda'].filter(k => col[k] == null);
    if (col.isrc == null && col.iswc == null) avisos.push('El reporte no trae ISRC ni ISWC: sólo se podrá cruzar por título y todo quedará por confirmar.');
    if (faltan.length) avisos.push(`Faltan columnas esenciales: ${faltan.join(', ')}.`);
    if (comillaAbierta) avisos.push('Hay comillas sin cerrar: el final del archivo puede estar mal leído.');
    const fuenteInferida = TIPOS_FUENTE[op.tipoFuente] ? op.tipoFuente : tipoFuenteDe(op.nombre);
    const get = (c, k) => col[k] == null ? '' : String(c[col[k]] == null ? '' : c[col[k]]).trim().slice(0, MAX_CELDA);
    if (crudas.length - 1 > MAX_FILAS) avisos.push(`El archivo tiene ${crudas.length - 1} renglones; sólo se leen los primeros ${MAX_FILAS}. Divídelo en partes.`);
    let desiguales = 0;
    const filas = crudas.slice(1, MAX_FILAS + 1).map(f => {
      const c = f.celdas;
      if (c.length !== enc.length && ++desiguales <= MAX_AVISOS) avisos.push(`Renglón ${f.linea}: tiene ${c.length} columnas y el encabezado ${enc.length}.`);
      const fuente = get(c, 'fuente');
      return {
        linea: f.linea, columnasDesiguales: c.length !== enc.length,
        periodo: get(c, 'periodo'), plataforma: get(c, 'plataforma'), territorio: get(c, 'territorio').toUpperCase(),
        titulo: get(c, 'titulo'), isrc: limpiarId(get(c, 'isrc')), iswc: limpiarId(get(c, 'iswc')),
        reproducciones: numero(get(c, 'reproducciones'), sep),
        monto: numero(get(c, 'monto'), sep), montoTexto: get(c, 'monto'),
        moneda: get(c, 'moneda').toUpperCase().replace(/[^A-Z]/g, ''),
        fuente, tipoMov: get(c, 'tipo'), derechoTexto: get(c, 'derecho'),
        tipoFuente: fuenteInferida || tipoFuenteDe(fuente) || null
      };
    });
    if (desiguales > MAX_AVISOS) avisos.push(`… y ${desiguales - MAX_AVISOS} renglón(es) más con columnas de más o de menos.`);
    if (!fuenteInferida && filas.some(f => !f.tipoFuente)) avisos.push('No se reconoce el tipo de reporte (distribuidora, The MLC o sociedad de gestión): elígelo antes de cruzar.');
    return { sep, columnas: col, faltan, filas, avisos };
  }

  /* ───────────── Facultades del mandato ───────────── */
  // facultadesPorObra viene de QShowContrato.preparar (etapa C): derechos y facultades como texto.
  function tiposDe(fac) {
    const d = norm([].concat(fac.derechos || []).join(' | '));
    return { autor: /autor/.test(d), interprete: /interprete/.test(d), productor: /productor/.test(d) };
  }
  const puedeCobrar = fac => [].concat(fac.facultades || []).some(f => /^cobrar/.test(norm(f)));

  const PAISES = { MX: 'mexico', US: 'estados unidos', CA: 'canada', ES: 'espana', AR: 'argentina', CO: 'colombia', CL: 'chile', PE: 'peru', BR: 'brasil', GT: 'guatemala', GB: 'reino unido', UK: 'reino unido', FR: 'francia', DE: 'alemania', EC: 'ecuador', VE: 'venezuela', UY: 'uruguay', PY: 'paraguay', BO: 'bolivia', CR: 'costa rica', PA: 'panama', DO: 'republica dominicana', PR: 'puerto rico', SV: 'el salvador', HN: 'honduras', NI: 'nicaragua', CU: 'cuba', IT: 'italia', PT: 'portugal', JP: 'japon' };
  // true: cubierto; false: fuera; null: no se puede saber (queda por confirmar).
  function territorioCubierto(terrFac, terrFila) {
    const tf = norm(terrFac);
    if (!tf || /\[/.test(String(terrFac))) return null;
    if (/excepto|salvo|excluy|menos|except/.test(tf)) return null; // con exclusiones, lo confirma una persona
    if (/todo el mundo|mundial|worldwide|global|todos los paises/.test(tf)) return true;
    const t = String(terrFila || '').toUpperCase().trim();
    if (!t || t === 'WW' || t === 'ZZ') return null;
    const palabras = ' ' + tf.replace(/[^a-z]+/g, ' ').trim().replace(/\bestados unidos mexicanos\b/g, 'mexico') + ' ';
    const tiene = n => n.length >= 2 && palabras.includes(' ' + n + ' ');
    if (/^[A-Z]{2}$/.test(t)) {
      const nombres = [PAISES[t]].concat(t === 'US' ? ['eua', 'ee uu', 'eeuu', 'usa'] : []).filter(Boolean);
      if (nombres.some(tiene)) return true;
      if (new RegExp('(^|[^A-Za-z])' + t + '([^A-Za-z]|$)').test(String(terrFac))) return true; // código en mayúsculas: MX, US
      return PAISES[t] ? false : null;
    }
    const n = norm(terrFila).replace(/[^a-z]+/g, ' ').trim();
    if (n.length >= 3 && tiene(n)) return true;
    return null;
  }

  // Periodo del reporte como rango de fechas: 2026-10, 2026-10-31, 2026, 2026-T3 o 2026-Q3. null si no se entiende.
  function periodoDe(p) {
    const s = String(p || '').trim().toUpperCase();
    let m;
    const ultimo = (a, mes) => String(new Date(Date.UTC(a, mes, 0)).getUTCDate()).padStart(2, '0'); // mes 1-12
    if ((m = /^(\d{4})-(\d{2})(-\d{2})?$/.exec(s))) { if (+m[2] < 1 || +m[2] > 12) return null; return { ini: `${m[1]}-${m[2]}-01`, fin: `${m[1]}-${m[2]}-${ultimo(+m[1], +m[2])}` }; }
    if ((m = /^(\d{4})-?[TQ]([1-4])$/.exec(s))) { const a = (Number(m[2]) - 1) * 3 + 1, b = a + 2; return { ini: `${m[1]}-${String(a).padStart(2, '0')}-01`, fin: `${m[1]}-${String(b).padStart(2, '0')}-${ultimo(+m[1], b)}` }; }
    if ((m = /^(\d{4})$/.exec(s))) return { ini: `${m[1]}-01-01`, fin: `${m[1]}-12-31` };
    return null;
  }
  // Devuelve 'si' | 'sinFechas' | 'ilegible' | 'antes' | 'despues' | 'parcial' | 'terminado' | 'revocadoSinFecha'.
  // El fin es la fecha más temprana entre fechaFin y fechaRevocacion (CCF 2595). hoy: 'AAAA-MM-DD' del cruce.
  // 'terminado': el periodo cae en la vigencia, pero el mandato ya terminó al cruzar (cobrar exige cláusula expresa).
  function dentroDeVigencia(fac, per, hoy) {
    const f = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : null;
    const ini = f(fac.fechaInicio), rev = f(fac.fechaRevocacion);
    if (fac.revocado && !rev) return 'revocadoSinFecha';
    const fin = [f(fac.fechaFin), rev].filter(Boolean).sort()[0] || null;
    if (!ini && !fin) return 'sinFechas';
    if (!per) return 'ilegible';
    if (ini && per.fin < ini) return 'antes';
    if (fin && per.ini > fin) return 'despues';
    if ((ini && per.ini < ini) || (fin && per.fin > fin)) return 'parcial';
    if (fin && hoy && fin < hoy) return 'terminado';
    return 'si';
  }

  /* ───────────── Cruce ───────────── */
  // cruzar(entrada, obras, facultades, opciones?)
  //   entrada: arreglo de reportes { id, nombre, tipoFuente, filas, avisos } (filas de leerCSV),
  //            o directamente un arreglo de filas de leerCSV (se toman como reporte 'R1').
  //   obras: obra o arreglo de obras con el esquema de la etapa B (app/motor.js).
  //   facultades: arreglo facultadesPorObra de la etapa C (QShowContrato.preparar).
  //   opciones: { hoy: Date }
  // 'AAAA-MM-DD' de calendario real y no posterior a hoy; si no, ''.
  function fechaValida(v, hoyISO) {
    const s = typeof v === 'string' ? v.trim() : '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return '';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return '';
    return s <= hoyISO ? s : '';
  }

  function cruzar(entrada, obras, facultades, op) {
    op = op || {};
    const hoyISO = (op.hoy instanceof Date && !isNaN(op.hoy) ? op.hoy : new Date()).toISOString().slice(0, 10);
    // La fecha de cobro se compara con el día local del usuario (en UTC, por la tarde en México pasaría la de mañana).
    const h0 = op.hoy instanceof Date && !isNaN(op.hoy) ? op.hoy : new Date();
    const hoyLocalISO = h0.getFullYear() + '-' + String(h0.getMonth() + 1).padStart(2, '0') + '-' + String(h0.getDate()).padStart(2, '0');
    const arr = x => Array.isArray(x) ? x : [];
    const txt = x => typeof x === 'string' || typeof x === 'number' ? String(x) : '';
    obras = [].concat(obras || []).filter(o => o && typeof o === 'object' && txt(o.titulo).trim())
      .map(o => Object.assign({}, o, { titulo: txt(o.titulo), iswc: txt(o.iswc), autores: arr(o.autores).filter(a => a && typeof a === 'object'), grabaciones: arr(o.grabaciones).filter(g => g && typeof g === 'object') }));
    facultades = [].concat(facultades || []).filter(x => x && typeof x === 'object' && txt(x.obra) && txt(x.titular))
      .map(x => Object.assign({}, x, { obra: txt(x.obra), titular: txt(x.titular), territorio: txt(x.territorio), derechos: arr(x.derechos).map(txt), facultades: arr(x.facultades).map(txt) }));
    const simulado = !!op.simulado;
    const avisos0 = [];
    const reportes = [];
    let filasIn = [];
    entrada = entrada || [];
    if (entrada.length && entrada[0] && Array.isArray(entrada[0].filas)) {
      entrada.forEach((r, i) => {
        const id = r.id || 'R' + (i + 1);
        const fc = fechaValida(r.fechaCobro, hoyLocalISO);
        reportes.push({ id, nombre: r.nombre || id, tipoFuente: r.tipoFuente || null, parteDelTitular: r.parteDelTitular === true, fechaCobro: fc, filas: r.filas.length, avisos: r.avisos || [] });
        if (txt(r.fechaCobro).trim() && !fc) avisos0.push(`${id}: la fecha de cobro "${txt(r.fechaCobro)}" no es válida (AAAA-MM-DD, no futura); el reporte queda por cobrar.`);
        const cxr = conexosDe(r.nombre);
        r.filas.forEach(f => filasIn.push(Object.assign({}, f, { reporte: id, nombreReporte: r.nombre || '', conexos: conexosDe(f.fuente) || cxr, parteDelTitular: r.parteDelTitular === true, fechaCobro: fc, tipoFuente: TIPOS_FUENTE[r.tipoFuente] ? r.tipoFuente : (f.tipoFuente || null) })));
      });
    } else {
      filasIn = entrada.map((f, i) => Object.assign({ reporte: 'R1', linea: i + 2 }, f));
      reportes.push({ id: 'R1', nombre: 'R1', tipoFuente: null, parteDelTitular: false, filas: filasIn.length, avisos: [] });
    }

    // Índices del repertorio
    const dic = () => Object.create(null); // sin prototipo: un título como "constructor" no choca
    const porIsrc = dic(), porIswc = dic(), porTitulo = dic();
    const alTitulo = (k, v) => { if (k) (porTitulo[k] = porTitulo[k] || []).push(v); };
    const avisos = avisos0;
    obras.forEach(o => {
      const iw = limpiarId(o.iswc); if (iswcValido(iw)) porIswc[iw] = o;
      alTitulo(titNorm(o.titulo), { obra: o, grab: null });
      (o.grabaciones || []).forEach(g => {
        const ir = limpiarId(g.isrc);
        if (!isrcValido(ir)) return;
        if (porIsrc[ir] && porIsrc[ir].obra !== o) avisos.push(`El ISRC ${ir} está en dos obras del repertorio ("${porIsrc[ir].obra.titulo}" y "${o.titulo}"): se usa la última. Corrige la etapa B.`);
        porIsrc[ir] = { obra: o, grab: g };
      });
    });

    const vistos = dic();
    const pend = [];
    const salida = filasIn.map(f => {
      const fila = {
        id: `${f.reporte}-${f.linea}`, reporte: f.reporte, linea: f.linea,
        periodo: f.periodo || '', plataforma: f.plataforma || '', territorio: codigoTerritorio(f.territorio),
        titulo: f.titulo || '', isrc: f.isrc || '', iswc: f.iswc || '',
        reproducciones: typeof f.reproducciones === 'number' && isFinite(f.reproducciones) ? f.reproducciones : null,
        monto: typeof f.monto === 'number' && isFinite(f.monto) ? f.monto : null, montoTexto: typeof f.montoTexto === 'string' ? f.montoTexto : '', moneda: f.moneda || '',
        tipoFuente: TIPOS_FUENTE[f.tipoFuente] ? f.tipoFuente : null, derecho: null,
        estado: null, motivo: '', cruce: null, titulares: [], cobrable: false, montoEsParteDelTitular: f.parteDelTitular === true,
        fechaCobro: typeof f.fechaCobro === 'string' ? f.fechaCobro : ''
      };
      const marca = (estado, motivo, accion) => { fila.estado = estado; fila.motivo = motivo; if (accion) pend.push({ fila: fila.id, estado, texto: motivo, accion }); return fila; };

      // Derecho que paga el reporte: columna explícita o, si no, el tipo de reporte
      // El tipo de reporte manda: una sociedad de conexos paga fonograma y The MLC paga composición, diga lo que diga la columna.
      const dt = norm(f.derechoTexto);
      if (fila.tipoFuente === 'sociedadConexos') fila.derecho = 'fonograma';
      else if (fila.tipoFuente === 'mlc') fila.derecho = 'autor';
      else if (/fonograma|master|interpret|productor|grabacion|neighbou?ring|conexo/.test(dt)) fila.derecho = 'fonograma';
      else if (/autor|composic|publishing|mecanic|mechanical|ejecucion|performance/.test(dt)) fila.derecho = 'autor';
      else if (fila.tipoFuente === 'distribuidora') fila.derecho = 'fonograma';
      else if (fila.tipoFuente === 'sociedad') fila.derecho = 'autor';

      const emisor = norm((f.nombreReporte || '') + ' ' + (f.fuente || '')).replace(/[_.\-]+/g, ' ');
      const socExt = esSociedad(fila.tipoFuente) && SOC_EXT.test(emisor) && !SOC_MX.test(emisor);
      if (esSociedad(fila.tipoFuente) && !socExt && (SOC_MX.test(emisor) || fila.territorio === 'MX')) fila.sociedadMx = true;
      if (!fila.tipoFuente) return marca('invalida', 'No se sabe qué tipo de reporte es (distribuidora, The MLC o sociedad de gestión).', 'Elige el tipo de reporte y vuelve a cruzar.');
      if (f.columnasDesiguales) return marca('invalida', 'El renglón tiene más o menos columnas que el encabezado: el monto podría venir de otra celda.', 'Revisa el renglón en el reporte original (una coma sin comillas suele ser la causa).');
      if (fila.monto == null) return marca('invalida', `Monto ilegible: "${f.montoTexto || ''}".`, 'Revisa el renglón en el reporte original.');
      if (!/^[A-Z]{3}$/.test(fila.moneda)) return marca('invalida', 'Falta la moneda o no es un código de 3 letras (ej. MXN o USD). No se supone ninguna.', 'Confirma la moneda con quien emitió el reporte.');

      // Duplicados (entre reportes o dentro del mismo)
      // La composición se identifica primero por ISWC; el fonograma, por ISRC.
      const ident = (fila.derecho === 'autor' ? (fila.iswc || fila.isrc) : (fila.isrc || fila.iswc)) || titNorm(fila.titulo);
      const llave = JSON.stringify([fila.derecho, norm(fila.periodo), norm(fila.plataforma), fila.territorio, ident, fila.reproducciones, fila.monto, fila.moneda, norm(f.tipoMov)]);
      if (vistos[llave]) {
        const prev = vistos[llave];
        return marca('duplicada', `Posible duplicado: repite la fila ${prev}${prev.split('-')[0] !== fila.reporte ? ' de otro reporte' : ' del mismo reporte'}. No se suma hasta que el emisor confirme que es un pago distinto.`, 'Confirma con el emisor si es un error de envío o un pago distinto.');
      }
      vistos[llave] = fila.id;

      // Cruce: ISRC (grabación) → ISWC (obra) → título (respaldo, por confirmar)
      const mIsrc = isrcValido(fila.isrc) ? porIsrc[fila.isrc] : null;
      const mIswc = iswcValido(fila.iswc) ? porIswc[fila.iswc] : null;
      if (fila.isrc && !isrcValido(fila.isrc)) pend.push({ fila: fila.id, estado: 'aviso', texto: `ISRC con formato inválido: ${fila.isrc}.`, accion: 'Pide al emisor el ISRC correcto.' });
      if (fila.iswc && !iswcValido(fila.iswc)) pend.push({ fila: fila.id, estado: 'aviso', texto: `ISWC con formato o dígito verificador inválido: ${fila.iswc}.`, accion: 'Pide al emisor el ISWC correcto.' });
      if (mIsrc && mIswc && mIsrc.obra !== mIswc) {
        fila.cruce = { por: 'isrc', obra: mIsrc.obra.titulo, iswc: mIsrc.obra.iswc || '', grabacion: mIsrc.grab.version || '', isrc: fila.isrc };
        return marca('porConfirmar', `Identificadores contradictorios: el ISRC corresponde a "${mIsrc.obra.titulo}" y el ISWC a "${mIswc.titulo}".`, 'Corrige los metadatos con el emisor antes de cobrar.');
      }
      let m = null, por = null;
      if (mIsrc) { m = mIsrc; por = 'isrc'; }
      else if (mIswc) { m = { obra: mIswc, grab: null }; por = 'iswc'; }
      else {
        const obrasC = [...new Set((porTitulo[titNorm(fila.titulo)] || []).map(c => c.obra))];
        if (obrasC.length) { m = { obra: obrasC[0], grab: null, ambiguo: obrasC.length > 1 ? obrasC.length : 0 }; por = 'titulo'; }
      }

      if (!m) {
        if (fila.monto < 0) return marca('ajuste', 'Ajuste negativo de una obra que no está en el repertorio: no afecta la liquidación.', 'Pide al emisor el detalle del ajuste.');
        return marca('sinCruce', 'No corresponde a ninguna obra del repertorio por ISRC, ISWC ni título. Puede ser una obra que falta, un pago a favor de un tercero o un reclamo posible; reclamar sólo procede con mandato vigente y la facultad de reclamar.', 'Revisa si la obra falta en el repertorio antes de cualquier reclamo.');
      }
      const g = m.grab;
      fila.cruce = { por, obra: m.obra.titulo, iswc: m.obra.iswc || '', grabacion: g ? (g.version || '') : '', isrc: g ? limpiarId(g.isrc) : '' };
      if (fila.derecho === 'fonograma' && por !== 'isrc') return marca('porConfirmar', fila.isrc ? 'El ISRC del reporte no está en el repertorio aunque el ISWC sí: puede ser la grabación de otro artista (por ejemplo, un cover).' : 'Pago de fonograma sin ISRC: no se sabe de qué grabación es.', 'Confirma la grabación con el ISRC del emisor.');
      if (por === 'titulo') return marca('porConfirmar', m.ambiguo ? `El título coincide con ${m.ambiguo} obras del repertorio: no se puede saber cuál es.` : 'Cruce sólo por título: puede ser otra obra con el mismo nombre. Por confirmar.', 'Confirma con el ISRC o el ISWC del emisor antes de cobrar.');

      if (fila.tipoFuente === 'mlc' && fila.territorio && fila.territorio !== 'US') return marca('porConfirmar', `The MLC sólo paga usos en EE. UU.; el reporte dice territorio ${fila.territorio}.`, 'Confirma el territorio con The MLC.');

      // Facultades activas para esa obra y ese derecho
      const facs = facultades.filter(x => titNorm(x.obra) === titNorm(m.obra.titulo));
      const cubre = facs.filter(x => { const t = tiposDe(x); return fila.derecho === 'autor' ? t.autor : (t.interprete || t.productor); });
      if (!facs.length) return marca('sinFacultad', `"${m.obra.titulo}" no tiene un mandato con facultades activas: QShow no cobra esta fila.`, 'Firma y valida el mandato en la etapa C, o deja la fila fuera.');
      if (!cubre.length) return marca('sinFacultad', `El mandato de "${m.obra.titulo}" no incluye los derechos ${fila.derecho === 'autor' ? 'de autor sobre la composición' : 'del fonograma (intérprete o productor)'} que paga este reporte.`, 'Amplía el mandato en la etapa C sólo si el talento lo autoriza por escrito.');
      const conCobro = cubre.filter(puedeCobrar);
      if (!conCobro.length) return marca('sinFacultad', 'El mandato no incluye la facultad de cobrar: sólo permite revisar reportes.', 'Amplía las facultades en la etapa C sólo si el talento lo autoriza por escrito.');
      const terr = conCobro.map(x => territorioCubierto(x.territorio, fila.territorio));
      const enTerr = conCobro.filter((x, i) => terr[i] === true);
      if (!enTerr.length) {
        if (terr.every(v => v === false)) return marca('sinFacultad', `El territorio ${fila.territorio} queda fuera del mandato (${conCobro.map(x => x.territorio).join('; ')}).`, 'No se cobra: lo cobra el talento directamente o se amplía el mandato.');
        return marca('porConfirmar', `No se puede saber si el territorio "${fila.territorio || 'sin dato'}" está dentro del mandato (${conCobro.map(x => x.territorio).join('; ')}).`, 'Confirma el territorio con el emisor y el alcance del mandato.');
      }

      // Vigencia: sólo si la etapa C entrega fechas (fechaInicio, fechaFin, fechaRevocacion en AAAA-MM-DD)
      const per = periodoDe(fila.periodo);
      const vig = enTerr.map(x => dentroDeVigencia(x, per, hoyISO));
      // Sin fechas de vigencia sólo se acepta en una simulación; con datos reales, una persona lo confirma.
      const vigentes = enTerr.filter((x, i) => vig[i] === 'si' || (vig[i] === 'sinFechas' && simulado));
      if (!vigentes.length) {
        if (vig.every(v => v === 'despues')) return marca('sinFacultad', `El periodo ${fila.periodo} es posterior a la terminación o revocación del mandato: ya no está cubierto (${F.vigencia.cita}).`, 'No se cobra. Si QShow ya lo recibió y corresponde al talento, se le entrega íntegro sin comisión y se informa en el estado de cuenta (CCF 2570-2571); si corresponde a un tercero, se informa al emisor y al talento; entre QShow y el talento, lo recibido en virtud del mandato se entrega aunque no le fuera debido (CCF 2571 ⚖️ VALIDAR). Nunca se retiene. Notifica la revocación al emisor (CCF 2597; regla general: art. 2604 ⚖️ VALIDAR).');
        if (vig.includes('parcial')) return marca('porConfirmar', `El periodo ${fila.periodo} cae en parte dentro y en parte fuera de la vigencia del mandato: hay que prorratear.`, 'Pide al emisor el desglose por mes o prorratea con el equipo.');
        if (vig.includes('terminado')) return marca('porConfirmar', `El periodo cae en la vigencia, pero el mandato ya terminó o fue revocado: terminado, lo que QShow, sabiendo que cesó el mandato, hiciere con un tercero que lo ignora no obliga al talento, salvo el caso del art. 2597; sólo rinde cuentas y entrega lo recibido (CCF 2569, 2570, 2597 y 2604 ⚖️ VALIDAR).`, 'Revisa la cláusula de cobro posterior a la terminación antes de cobrar.');
        if (vig.includes('sinFechas')) return marca('porConfirmar', 'El mandato no trae fechas de vigencia: no se puede verificar que el periodo esté cubierto.', 'Captura en la etapa C la fecha de inicio y de fin del mandato.');
        if (vig.includes('revocadoSinFecha')) return marca('porConfirmar', 'El mandato está revocado y no se capturó la fecha de revocación: no se sabe si este periodo se devengó antes.', 'Captura la fecha de revocación en la etapa C.');
        if (vig.includes('ilegible')) return marca('porConfirmar', `No se entiende el periodo "${fila.periodo || 'sin dato'}": no se puede verificar la vigencia del mandato.`, 'Pide al emisor el periodo en formato AAAA-MM o AAAA-T#.');
        return marca('porConfirmar', 'El periodo del reporte es anterior al inicio de la vigencia del mandato. Confirma si el mandato cubre regalías devengadas antes de la firma.', 'Revisa la cláusula de vigencia del mandato.');
      }

      // Titulares que QShow representa en esa fila
      let editora = null, interpreteSolo = false, conexosDuda = false;
      const agregar = t => { if (!fila.titulares.some(y => norm(y.nombre) === norm(t.nombre) && y.tipo === t.tipo)) fila.titulares.push(t); };
      vigentes.forEach(x => {
        const t = tiposDe(x), n = norm(x.titular);
        if (fila.derecho === 'autor' && t.autor) {
          const a = m.obra.autores.find(y => norm(y.nombre) === n);
          if (a && norm(a.editora)) { editora = a.editora; return; }
          if (a) {
            const pct = a.pct !== '' && a.pct != null && isFinite(Number(String(a.pct).replace(',', '.'))) ? Number(String(a.pct).replace(',', '.')) : null;
            agregar({ nombre: x.titular, tipo: 'autor', pct });
          }
        }
        if (fila.derecho === 'fonograma') {
          // La distribuidora paga al titular de la cuenta (por lo general el productor), no al intérprete.
          // Sociedad de conexos: ANDI o EJE pagan a intérpretes; SOMEXFON, a productores (nota práctica ⚖️ VALIDAR).
          const cx = fila.tipoFuente === 'sociedadConexos' ? (f.conexos || null) : null;
          if (fila.tipoFuente === 'sociedadConexos' && !cx && ((t.interprete && norm(g.interprete) === n) || (t.productor && norm(g.productor) === n))) { conexosDuda = true; return; }
          if (t.interprete && norm(g.interprete) === n) { if (cx === 'interprete') agregar({ nombre: x.titular, tipo: 'interprete', pct: null }); else if (fila.tipoFuente !== 'sociedadConexos') interpreteSolo = true; }
          if (t.productor && norm(g.productor) === n && cx !== 'interprete') agregar({ nombre: x.titular, tipo: 'productor', pct: null });
        }
      });
      if (!fila.titulares.length && conexosDuda) return marca('porConfirmar', socExt ? 'No se sabe si la sociedad extranjera que paga lo hace a intérpretes o a productores: confirma con el emisor a quién corresponde el pago.' : 'No se sabe si la sociedad que paga es de intérpretes (ANDI o EJE) o de productores (SOMEXFON): cada una paga sólo a los suyos.', 'Pon el nombre de la sociedad en el nombre del archivo o en la columna de emisor.');
      if (!fila.titulares.length && editora) return marca('porConfirmar', `Hay editora (${editora}): la parte cedida la cobra la editora y el porcentaje de la etapa B es el reparto entre autores, no lo que paga este reporte. Por confirmar con el contrato de edición.`, 'Revisa el contrato de edición antes de cobrar.');
      if (!fila.titulares.length && interpreteSolo) return marca('porConfirmar', 'La distribuidora paga al titular de la cuenta (por lo general el productor). La regalía del intérprete sale de su contrato con el productor; su remuneración irrenunciable por comunicación pública o puesta a disposición (LFDA 117 bis) se cobra a los usuarios, normalmente por su sociedad, no por la distribuidora.', 'Adjunta el contrato artista-productor o confirma quién es el titular de la cuenta.');
      if (!fila.titulares.length) return marca('sinFacultad', `El talento con mandato no participa en ${g ? 'la grabación "' + (g.version || fila.isrc) + '"' : 'esta obra'} con el derecho que paga el reporte.`, 'Revisa quién es el autor, intérprete o productor de esa grabación.');

      if (socExt && fila.territorio === 'MX') return marca('porConfirmar', 'Una sociedad extranjera reporta usos en México: normalmente los recaudó una sociedad mexicana y se los remitió por reciprocidad, y la extranjera los paga a su miembro conforme a su propia ley y contrato. Confirma con el emisor el origen y con el contrato del talento si QShow puede cobrarlos.', 'Confirma con el emisor el origen del pago.');
      if (fila.sociedadMx) {
        return marca('porConfirmar', 'Pago de una sociedad de gestión mexicana: lo cobra el socio (LFDA 195, párr. 3º). QShow sólo concilia; no entra a la liquidación ni genera comisión.', 'Concilia con el estado de cuenta del socio; no se liquida.');
      }
      if (esSociedad(fila.tipoFuente) && !socExt) return marca('porConfirmar', 'No se identifica la sociedad que paga: si es mexicana (SACM, SOMEXFON, ANDI o EJE), lo cobra el socio y QShow sólo concilia; si es extranjera, se rige por su ley y su contrato.', 'Pon el nombre de la sociedad en el nombre del archivo o en la columna de emisor.');
      fila.cobrable = true;
      if (fila.monto < 0) return marca('ajuste', `Ajuste negativo (${f.tipoMov ? 'el reporte lo marca como: ' + f.tipoMov : 'anulación o devolución'}) de una fila cobrable: resta en la liquidación.`, null);
      fila.estado = 'cruzada';
      const nota = [];
      if (fila.monto === 0) nota.push('monto cero');
      if (fila.titulares.some(x => x.tipo === 'autor' && x.pct == null)) nota.push('el porcentaje del autor no está capturado en la etapa B');
      if (fila.titulares.some(x => x.tipo === 'autor') && !fila.montoEsParteDelTitular) nota.push('confirma si el monto ya es la parte del titular o el total de la obra antes de aplicar su porcentaje');
      fila.motivo = `Cruzada por ${por.toUpperCase()}${nota.length ? '; ' + nota.join('; ') : ''}.`;
      return fila;
    });

    /* Totales y tablas: sólo se suman montos de la misma moneda; nunca se convierten */
    const ESTADOS = ['cruzada', 'ajuste', 'porConfirmar', 'sinFacultad', 'sinCruce', 'duplicada', 'invalida'];
    const resumen = { total: salida.length };
    ESTADOS.forEach(e => { resumen[e] = salida.filter(x => x.estado === e).length; });
    const totales = {};
    salida.forEach(x => {
      if (x.estado === 'invalida') return;
      const t = totales[x.moneda] = totales[x.moneda] || { cobrable: 0, ajustes: 0, neto: 0, porConfirmar: 0, sinFacultad: 0, sinCruce: 0, duplicada: 0, reproducciones: 0 };
      if (x.cobrable) {
        if (x.monto < 0) t.ajustes += x.monto; else t.cobrable += x.monto;
        if (x.reproducciones && x.monto >= 0) t.reproducciones += x.reproducciones;
      } else if (t[x.estado] != null) t[x.estado] += x.monto;
    });
    Object.values(totales).forEach(t => { Object.keys(t).forEach(k => { t[k] = r6(t[k]); }); t.neto = r6(t.cobrable + t.ajustes); });

    const agrupar = (claveFn, base) => {
      const m = dic();
      salida.filter(x => x.cobrable).forEach(x => {
        const k = claveFn(x) + '|' + x.moneda;
        const gr = m[k] = m[k] || Object.assign(base(x), { moneda: x.moneda, monto: 0, reproducciones: 0, filas: 0 });
        gr.monto += x.monto; gr.filas++; if (x.reproducciones && x.monto >= 0) gr.reproducciones += x.reproducciones;
      });
      return Object.values(m).map(gr => Object.assign(gr, { monto: r6(gr.monto) })).sort((a, b) => a.moneda.localeCompare(b.moneda) || b.monto - a.monto);
    };
    const porObra = agrupar(x => titNorm(x.cruce.obra), x => ({ obra: x.cruce.obra }));
    const porGrabacion = agrupar(x => titNorm(x.cruce.obra) + '|' + (x.cruce.isrc || '-'), x => ({ obra: x.cruce.obra, grabacion: x.cruce.isrc ? (x.cruce.grabacion || '') : 'Sin grabación identificada (cruce por ISWC)', isrc: x.cruce.isrc || '' }));
    const porPlataforma = agrupar(x => norm(x.plataforma) || '-', x => ({ plataforma: x.plataforma || 'Sin plataforma' }));

    const monedas = Object.keys(totales);
    if (simulado) avisos.push('Facultades simuladas: este cruce es demostrativo y la etapa E no debe liquidarlo (liquidable: false).');
    if (monedas.length > 1) avisos.push(`Hay ${monedas.length} monedas (${monedas.join(', ')}). QShow no convierte: cada moneda se liquida por separado y el tipo de cambio, si se usa, se documenta en la etapa E.`);
    if (!facultades.length) avisos.push('No hay facultades activas de la etapa C: ninguna fila se puede cobrar.');
    if (resumen.sinCruce) avisos.push(`${resumen.sinCruce} fila(s) sin cruce: posibles reclamos u obras que faltan en el repertorio.`);
    if (resumen.duplicada) avisos.push(`${resumen.duplicada} posible(s) duplicado(s): no se suman hasta que el emisor confirme.`);
    if (resumen.sinFacultad) avisos.push('Lo que no tiene facultades no se cobra. Si QShow ya lo recibió y corresponde al talento, se le entrega íntegro sin comisión y se informa en el estado de cuenta (CCF 2570-2571); si corresponde a un tercero, se informa al emisor y al talento; entre QShow y el talento, lo recibido en virtud del mandato se entrega aunque no le fuera debido (CCF 2571 ⚖️ VALIDAR). Nunca se retiene.');
    if (salida.some(x => x.sociedadMx)) avisos.push('Hay pagos de sociedades de gestión mexicanas: los cobra el socio o su apoderado persona física autorizado (LFDA, arts. 195 y 196; ⚖️ VALIDAR). QShow sólo los concilia; no entran a la liquidación ni generan comisión.');
    if (salida.some(x => x.cobrable && esSociedad(x.tipoFuente))) avisos.push('Hay pagos de sociedades extranjeras cobrables: se rigen por su propia ley y por el contrato con el talento ⚖️ VALIDAR.');
    if (facultades.length && facultades.every(x => !x.fechaInicio && !x.fechaFin && !x.fechaRevocacion)) avisos.push(simulado ? 'Las facultades simuladas no traen fechas de vigencia: en un caso real esas filas quedarían por confirmar.' : 'La etapa C no entrega fechas de vigencia: las filas que cruzan quedan por confirmar hasta capturarlas.');
    reportes.forEach(r => r.avisos.forEach(a => avisos.push(`${r.nombre}: ${a}`)));

    return {
      formato: FORMATO, generado: (op.hoy || new Date()).toISOString(),
      liquidable: !simulado,
      reportes, filas: salida, resumen, totales, porObra, porGrabacion, porPlataforma,
      pendientes: pend, avisos, fundamentos: F,
      advertencia: 'Cruce orientativo generado por reglas, sin conversión de monedas. No sustituye la revisión del equipo ni la conciliación con el estado de cuenta del emisor. ⚖️ VALIDAR fundamentos.'
    };
  }

  return { leerCSV, cruzar, partirCSV, numero, tipoFuenteDe, territorioCubierto, TIPOS_FUENTE, CLAVE, FORMATO, FUNDAMENTOS: F };
});
