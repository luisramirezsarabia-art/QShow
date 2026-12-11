/* QShow · Etapa E · Liquidación y pago. Motor de reglas, sin dependencias ni IA.
   Del cobro reportado al estado de cuenta del talento. Borrador orientativo: ⚖️ VALIDAR.

   ============================ FORMATO DE ENTRADA (cruce de la etapa D) ============================
   localStorage 'qshow.etapaD.cruce' guarda un objeto JSON (también se acepta el arreglo de filas solo):
   {
     "moneda": "MXN",                       // moneda por omisión de las filas (ISO 4217, 3 letras)
     "filas": [{
       "isrc": "MX-A12-24-00001",           // grabación (fonograma). Vacío si la fila es de la obra.
       "iswc": "T-034.524.680-1",           // obra (composición). Puede venir junto con el ISRC.
       "titulo": "Flor de mi corazón",
       "plataforma": "Plataforma Demo",     // quién reporta y paga
       "periodo": "2026-10",                // texto libre: mes, trimestre, etc.
       "monto": "1234.5678",                // texto (o número) con punto decimal, sin signo ni separador de miles, hasta 10 decimales
       "moneda": "USD",                     // opcional: sustituye a la moneda por omisión
       "derecho": "fonograma",              // opcional: "obra" (autores) o "fonograma" (intérprete y productor).
                                            //   Si falta: con ISRC es fonograma; sin ISRC, obra.
       "uso": "comunicacion_publica",       // "comunicacion_publica" | "reproduccion" | "puesta_a_disposicion" (streaming)
       "cobrado": true                      // true sólo si el dinero ya se recibió (cobro confirmado)
     }]
   }
   La obra viene de la etapa B (localStorage 'qshow.etapaB.obra', esquema de app/motor.js).
   El mandato viene de la etapa C: QShowContrato.preparar(...).facultadesPorObra + la comisión de sus parámetros
   (ver desdeContratoC). Montos: se trabaja en enteros (BigInt). Las fracciones de centavo de los reportes se
   conservan exactas; cada reparto se trunca al centavo y lo que sobra va al renglón de fracciones. Nunca se redondea.
   ================================================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowLiquidacion = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '0.1';
  const DEC = 10;                  // decimales exactos que se aceptan en un monto reportado
  const ESC = 10n ** 10n;          // unidades internas por unidad de moneda
  const CENT = 10n ** 8n;          // unidades internas por centavo
  const PPM = 1000000n;            // porcentajes en millonésimas: 100 % = 1 000 000 (hasta 4 decimales de %)
  const MAX_CENT = BigInt(Number.MAX_SAFE_INTEGER);

  const F = {
    coautoria: { cita: 'LFDA, art. 80', texto: 'En coautoría, los derechos corresponden a todos los autores por partes iguales, salvo pacto en contrario o que se demuestre la autoría de cada uno.' },
    letraMusica: { cita: 'LFDA, art. 81', texto: 'Salvo pacto en contrario, el derecho de autor sobre una obra con música y letra pertenece por partes iguales al autor de la parte literaria y al de la parte musical.' },
    encargo: { cita: 'LFDA, arts. 83 y 83 bis', texto: 'Salvo pacto en contrario, quien encarga la obra tiene los derechos patrimoniales; quien participe de forma remunerada en la realización de una obra musical conserva la regalía por comunicación o transmisión pública (arts. 26 bis y 117 bis).' },
    art133: { cita: 'LFDA, art. 133', texto: 'Una vez que un fonograma haya sido introducido legalmente a cualquier circuito comercial, ni los artistas intérpretes o ejecutantes ni los productores pueden oponerse a su comunicación directa al público, siempre que los usuarios que lo utilicen con fines de lucro paguen lo correspondiente. A falta de acuerdo entre las partes, el pago se hace por partes iguales.' },
    irrenunciable: { cita: 'LFDA, art. 117 bis', texto: 'El artista intérprete o ejecutante tiene el derecho irrenunciable a percibir una remuneración por el uso o explotación de sus interpretaciones o ejecuciones que se hagan con fines de lucro directo o indirecto, por cualquier medio, comunicación pública o puesta a disposición.' },
    cuentas: { cita: 'Código Civil Federal, art. 2569', texto: 'El mandatario está obligado a dar al mandante cuentas exactas de su administración, conforme al convenio, si lo hubiere; no habiéndolo, cuando el mandante lo pida, y en todo caso al fin del contrato.' },
    entrega: { cita: 'Código Civil Federal, art. 2570', texto: 'El mandatario tiene obligación de entregar al mandante todo lo que haya recibido en virtud del poder.' },
    gestion: { cita: 'Código Civil Federal, arts. 1896 y siguientes', texto: 'El que sin mandato y sin estar obligado a ello se encarga de un asunto de otro, debe obrar conforme a los intereses del dueño del negocio (gestión de negocios).' },
    comPublica: { cita: 'LFDA, art. 27, fr. II', texto: 'La comunicación pública comprende la puesta a disposición de la obra de modo que el público pueda acceder a ella desde el lugar y en el momento que elija.' },
    edicion: { cita: 'LFDA, arts. 58 y siguientes', texto: 'La parte cedida a una editora se rige por el contrato de edición de obra musical.' },
    iva: { cita: 'Ley del IVA, arts. 1, fr. II, 14, fr. IV, y 18', texto: 'El mandato es prestación de servicios (art. 14, fr. IV); quien presta servicios independientes en territorio nacional paga IVA (art. 1, fr. II) sobre el total de la contraprestación, es decir, la comisión (art. 18).' }
  };

  const USOS = {
    comunicacion_publica: 'Comunicación pública',
    reproduccion: 'Reproducción',
    puesta_a_disposicion: 'Puesta a disposición en línea (streaming)',
    sin_especificar: 'Uso sin especificar'
  };
  const TIPOS = { autor: 'Autor', interprete: 'Intérprete', productor: 'Productor del fonograma' };
  const ESTADOS = {
    pendiente: 'Pendiente', por_revisar: 'Por revisar', en_revision: 'En revisión (1 de 2)',
    autorizado: 'Autorizado para pago', pagado: 'Pagado'
  };

  // Renglones de retención: tasas en blanco a propósito. No se inventan: las define el contador. ⚖️ VALIDAR
  // Criterio de la contadora (dictamen gabyr, 11-dic-2026): retiene el pagador original (persona moral mexicana), no QShow,
  // si el mandato es real y el CFDI de retención sale a nombre del talento. Activar un renglón sólo si el contador lo instruye.
  const RETENCIONES_BASE = [
    { id: 'isr', nombre: 'Retención de ISR', tasa: '', base: 'bruto', activa: false, nota: '⚖️ VALIDAR con contador. La hace el pagador mexicano persona moral; la tasa depende del régimen del talento (LISR arts. 106, 113-J, 142 y 145). Pagador extranjero: no hay retención mexicana. Exención de derechos de autor: art. 93 fr. XXIX, no aplica al intérprete.' },
    { id: 'iva_ret', nombre: 'Retención de IVA', tasa: '', base: 'bruto', activa: false, nota: '⚖️ VALIDAR con contador. Su base es el IVA trasladado sobre la regalía, que este MVP no modela; no se calcula sobre el bruto (LIVA art. 1-A fr. II a; RLIVA art. 3). El autor puede estar exento (LIVA art. 15 fr. XVI, con los límites de su inciso c, numeral 2; y de LISR art. 93 fr. XXIX); el intérprete no.' },
    { id: 'extranjero', nombre: 'Impuesto retenido en el extranjero (informativo)', tasa: '', base: 'bruto', activa: false, nota: '⚖️ VALIDAR. Lo retiene el pagador extranjero antes de enviar el dinero; si el monto reportado ya es neto, no se descuenta otra vez. Acreditamiento: LISR art. 5; constancia a nombre del talento.' }
  ];
  const AVISOS_FISCALES = [
    'QShow cobra por cuenta del talento: si el mandato es real y está documentado, no vuelve a retener lo que ya retuvo el pagador.',
    'Facilidad opcional: el mandatario puede expedir el CFDI de lo cobrado a nombre y por cuenta del talento si cumple los requisitos de la RMF 2026, regla 2.7.1.3; si no se cumplen, el talento expide su propio CFDI. La comisión va en un CFDI propio de QShow. ⚖️ VALIDAR',
    'Sin constancia de retención a nombre del talento (nacional o extranjera), el talento no puede acreditar el impuesto.',
    'Las fracciones de centavo no son ingreso de QShow: son saldo pendiente a favor de los titulares del renglón, que el mandatario debe entregar (CCF art. 2570). En este MVP no tienen fecha de pago.',
    'Talento residente en el extranjero: la comisión podría causar IVA a tasa 0 % (LIVA art. 29). ⚖️ VALIDAR'
  ];

  /* ---------------- utilidades ---------------- */
  const INVISIBLES = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;
  const norm = s => String(s == null ? '' : s).replace(INVISIBLES, '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  const limpiar = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const txt = s => String(s == null ? '' : s).trim();

  // Monto reportado → unidades internas exactas (BigInt). null si no es válido.
  function aUnidades(v) {
    if (typeof v === 'number') { if (!isFinite(v)) return null; v = String(v); if (/e/i.test(v)) return null; }
    if (typeof v !== 'string') return null;
    const m = /^(\d{1,12})(?:\.(\d{1,10}))?$/.exec(v.trim());
    if (!m) return null;
    return BigInt(m[1]) * ESC + BigInt((m[2] || '').padEnd(DEC, '0'));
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
  const parte = (cent, r) => (cent * r.n) / r.d;              // truncado: todo es positivo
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
    const e = u / ESC, f = (u % ESC).toString().padStart(DEC, '0').replace(/0+$/, '').padEnd(2, '0');
    return sep(e.toString()) + '.' + f;
  }
  const num = b => { if (b > MAX_CENT || b < -MAX_CENT) throw new Error('Monto fuera de rango'); return Number(b); };

  function uso(v) {
    const x = norm(v);
    if (!x) return 'sin_especificar';
    if (/comunicaci/.test(x)) return 'comunicacion_publica';
    if (/reproduc|mecanic/.test(x)) return 'reproduccion';
    if (/puesta|disposici|streaming/.test(x)) return 'puesta_a_disposicion';
    return 'sin_especificar';
  }

  /* ---------------- cruce de la etapa D ---------------- */
  function normalizarCruce(c) {
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return { moneda: '', filas: [], error: 'El cruce de la etapa D no es JSON válido.' }; } }
    if (Array.isArray(c)) c = { filas: c };
    if (!c || typeof c !== 'object' || !Array.isArray(c.filas)) return { moneda: '', filas: [], error: 'No hay cruce de la etapa D con filas.' };
    return { moneda: txt(c.moneda).toUpperCase(), filas: c.filas.filter(f => f && typeof f === 'object'), error: null };
  }

  /* ---------------- repartos ---------------- */
  function rolDe(rol) {
    const x = norm(rol || 'letra y musica');
    if (/arreglo/.test(x)) return 'arreglo';
    const l = /letra/.test(x), m = /musica/.test(x);
    return l && m ? 'ambos' : l ? 'letra' : m ? 'musica' : 'ambos';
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
  // texto o número = pacto general (reproducción y puesta a disposición); { general, comunicacion_publica } para pactar
  // también la comunicación pública. Sin pacto específico, la comunicación pública va por partes iguales (art. 133).
  function repartoFonograma(g, u, pacto) {
    let ri, fuente, fund = [];
    const pk = pacto && typeof pacto === 'object' ? pacto : { general: pacto };
    const pp = aPpm(u === 'comunicacion_publica' ? pk.comunicacion_publica : pk.general);
    if (pp === 0n) return { P: [], motivo: 'Pacto de 0 % para el intérprete: contraría su remuneración irrenunciable (LFDA, art. 117 bis). No se reparte hasta revisar el pacto.', fund: [F.irrenunciable] };
    if (pp !== null) { ri = R(pp, PPM); fuente = 'pacto'; }
    else if (u === 'comunicacion_publica') { ri = R(1n, 2n); fuente = 'LFDA, art. 133'; fund = [F.art133]; }
    else return { P: [], motivo: `Sin pacto de reparto entre intérprete y productor para ${USOS[u].toLowerCase()}: captura el porcentaje del intérprete.`, fund: [F.irrenunciable] };
    const aviso = pp !== null && pp < 10000n ? 'Pacto del intérprete inferior al 1 %: verifica que no implique renuncia de hecho a su remuneración irrenunciable (LFDA, art. 117 bis). ⚖️ VALIDAR' : null;
    const rp = rsub(R(1n, 1n), ri), P = [], faltan = [];
    if (ri.n > 0n) { if (norm(g.interprete)) P.push({ nombre: txt(g.interprete), tipo: 'interprete', rol: 'Intérprete', r: ri, fuente }); else faltan.push('intérprete'); }
    if (rp.n > 0n) { if (norm(g.productor)) P.push({ nombre: txt(g.productor), tipo: 'productor', rol: 'Productor del fonograma', r: rp, fuente }); else faltan.push('productor'); }
    return { P, motivo: faltan.length ? `Falta capturar al ${faltan.join(' y al ')}: su parte no se reparte.` : null, fund, aviso };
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
  function desdeContratoC(prep, params, extra) {
    const f = prep && prep.puede && prep.facultadesPorObra && prep.facultadesPorObra[0];
    const p = params || {};
    const cobra = !!(f && (f.facultades || []).some(x => /cobrar y recibir/.test(norm(x)) || norm(x) === 'cobrar'));
    return Object.assign({
      nombre: (f && f.titular) || txt(p.talento),
      mandato: cobra,
      comision: p.comision == null ? '' : String(p.comision),
      derechos: (p.derechos || []).slice(),
      cuentaValidada: false
    }, extra || {});
  }

  /* ---------------- liquidación ---------------- */
  function liquidar(e) {
    try { return liquidarSinControl(e); } catch (err) {
      return { version: VERSION, obra: '', resumen: [], pagos: [], sinRepartir: [], rechazadas: [], retenciones: [], ivaComision: null,
        alertas: [{ nivel: 'rojo', titulo: 'No se pudo liquidar', detalle: `${err && err.message ? err.message : 'Error inesperado'}. Revisa el cruce: un total por moneda no puede pasar de 90 billones de centavos.`, fund: [] }],
        advertencia: 'Sin liquidación.' };
    }
  }
  function liquidarSinControl(e) {
    e = e || {};
    const obra = e.obra && typeof e.obra === 'object' ? e.obra : null;
    const cruce = normalizarCruce(e.cruce);
    const talentos = configTalentos(e.talentos);
    const pactos = Object.create(null);
    if (e.pactos && typeof e.pactos === 'object') Object.keys(e.pactos).forEach(k => { pactos[limpiar(k)] = e.pactos[k]; });
    const ivaPpm = aPpm(e.ivaComision == null ? '16' : e.ivaComision);
    const retenciones = (Array.isArray(e.retenciones) ? e.retenciones : RETENCIONES_BASE).filter(r => r && typeof r === 'object').map(r => Object.assign({}, r));
    // La retención de IVA se calcula sobre el IVA de la regalía, que este MVP no modela: no se aplica aunque venga activa.
    const ivaRet = retenciones.find(r => r.id === 'iva_ret' && r.activa);
    if (ivaRet) ivaRet.activa = false;
    const A = [];
    const alerta = (nivel, titulo, detalle, fund) => { if (!A.some(x => x.titulo === titulo && x.detalle === detalle)) A.push({ nivel, titulo, detalle, fund: fund ? [].concat(fund) : [] }); };

    if (ivaRet) alerta('rojo', 'Retención de IVA no aplicada', 'Su base es el IVA trasladado sobre la regalía, no el bruto; este MVP no la calcula. Que el contador la determine aparte. ⚖️ VALIDAR');
    if (cruce.error) alerta('rojo', 'Sin cruce de reportes', cruce.error);
    if (!obra) alerta('rojo', 'Sin obra de la etapa B', 'Sin la obra no se sabe a quién repartir: todo queda sin repartir.');
    if (ivaPpm === null) alerta('rojo', 'Tasa de IVA no válida', 'La tasa de IVA de la comisión debe ser un porcentaje entre 0 y 100.');

    const grabs = ((obra && obra.grabaciones) || []).filter(g => g && limpiar(g.isrc));
    const iswcObra = limpiar(obra && obra.iswc), tituloObra = norm(obra && obra.titulo);

    /* 1. Filas → cubetas (mismo derecho, identificador, uso, plataforma, periodo y estado de cobro) */
    const rechazadas = [], porTitulo = [];
    const cubetas = new Map();
    cruce.filas.forEach((f, i) => {
      const moneda = (txt(f.moneda) || cruce.moneda).toUpperCase();
      const u = aUnidades(f.monto);
      const base = { fila: i + 1, titulo: txt(f.titulo), plataforma: txt(f.plataforma), periodo: txt(f.periodo), monto: txt(f.monto) };
      if (!/^[A-Z]{3}$/.test(moneda)) return rechazadas.push(Object.assign(base, { motivo: 'Falta la moneda o no es un código de 3 letras (MXN, USD…)' }));
      if (u === null) return rechazadas.push(Object.assign(base, { motivo: motivoMonto(f.monto) }));
      const isrc = limpiar(f.isrc), iswc = limpiar(f.iswc);
      const d = norm(f.derecho);
      const derecho = d === 'obra' || d === 'fonograma' ? d : (isrc ? 'fonograma' : 'obra');
      let ref = null, etiqueta = '';
      if (derecho === 'fonograma') {
        const gi = grabs.findIndex(g => limpiar(g.isrc) === isrc);
        if (gi >= 0) { ref = 'g' + gi; etiqueta = `${txt(grabs[gi].version) || 'Grabación'} (ISRC ${txt(grabs[gi].isrc)})`; }
      } else if (obra && ((iswc && iswc === iswcObra) || (!iswc && tituloObra && norm(f.titulo) === tituloObra))) {
        ref = 'obra'; etiqueta = `Obra "${txt(obra.titulo)}"`;
        if (!iswc) porTitulo.push(i + 1);
      }
      const un = uso(f.uso);
      const cobrado = f.cobrado === true;
      const clave = [moneda, derecho, ref || ('x' + i), un, norm(f.plataforma), norm(f.periodo), cobrado].join('|');
      if (!cubetas.has(clave)) cubetas.set(clave, { moneda, derecho, ref, etiqueta: etiqueta || `Sin identificar: ${txt(f.titulo) || txt(f.isrc) || txt(f.iswc) || 'fila ' + (i + 1)}`, uso: un, plataforma: base.plataforma, periodo: base.periodo, cobrado, unidades: 0n, filas: [] });
      const c = cubetas.get(clave); c.unidades += u; c.filas.push(i + 1);
    });
    if (rechazadas.length) alerta('rojo', `${rechazadas.length} fila(s) del cruce rechazadas`, 'No entran a la liquidación hasta corregirlas: ' + rechazadas.map(r => `fila ${r.fila} (${r.motivo})`).join('; ') + '.');
    if (porTitulo.length) alerta('ambar', 'Filas identificadas sólo por título', `Filas ${porTitulo.join(', ')}: no traen ISWC; se asignaron a la obra por coincidencia de título. Confírmalo con el reporte.`);

    /* 2. Reparto de cada cubeta, truncado al centavo */
    const monedas = {}, lineas = [], sinRepartir = [];
    const M = m => (monedas[m] = monedas[m] || { moneda: m, unidades: 0n, cobradoU: 0n, porCobrarU: 0n, repartido: 0n, sinRepartir: 0n, fraccionU: 0n, cubetas: 0n });
    const totalFilas = {};
    cubetas.forEach(c => { totalFilas[c.moneda] = (totalFilas[c.moneda] || 0n) + c.unidades; });
    cubetas.forEach(c => {
      const mo = M(c.moneda);
      mo.unidades += c.unidades; mo.cubetas += 1n;
      if (c.cobrado) mo.cobradoU += c.unidades; else mo.porCobrarU += c.unidades;
      let rep;
      if (!c.ref) rep = { P: [], motivo: 'La fila no corresponde a esta obra ni a sus grabaciones (ISRC o ISWC distinto).' };
      else if (c.ref === 'obra') rep = repartoObra(obra, c.uso);
      else { const g = grabs[+c.ref.slice(1)]; rep = repartoFonograma(g, c.uso, pactos[limpiar(g.isrc)]); }
      const cent = c.unidades / CENT;
      let asignado = R(0n, 1n), suma = 0n;
      rep.P.forEach(p => {
        const monto = parte(cent, p.r);
        asignado = radd(asignado, p.r); suma += monto;
        lineas.push({ moneda: c.moneda, nombre: p.nombre, clave: norm(p.nombre), tipo: p.tipo, rol: p.rol, r: p.r, pct: rTexto(p.r), fuente: p.fuente, legal: !!p.legal, editora: p.editora || '',
          concepto: c.etiqueta, plataforma: c.plataforma, periodo: c.periodo, uso: c.uso, cobrado: c.cobrado, centavos: monto, filas: c.filas.slice() });
      });
      const resto = rsub(R(1n, 1n), asignado);
      const sr = resto.n > 0n ? parte(cent, resto) : 0n;
      if (sr > 0n || (rep.motivo && !rep.P.length)) sinRepartir.push({ moneda: c.moneda, concepto: c.etiqueta, plataforma: c.plataforma, periodo: c.periodo, uso: c.uso, cobrado: c.cobrado, centavos: sr, motivo: rep.motivo || 'Parte sin titular capturado.', fund: rep.fund || [], filas: c.filas.slice() });
      else if (rep.motivo) alerta('ambar', `${c.etiqueta}: reparto incompleto`, rep.motivo, rep.fund);
      mo.repartido += suma; mo.sinRepartir += sr;
      mo.fraccionU += c.unidades - (suma + sr) * CENT;
      if (c.ref === 'obra' && obra.encargo && c.uso === 'puesta_a_disposicion' && rep.P.length) alerta('ambar', 'Obra por encargo: streaming tratado como comunicación pública', 'La puesta a disposición en línea se trata como comunicación pública (LFDA, art. 27, fr. II), por lo que el autor conserva su regalía. Es un criterio debatible: confírmalo con el contrato de encargo. ⚖️ VALIDAR', [F.comPublica, F.encargo]);
      if (c.ref && c.ref !== 'obra' && c.uso === 'puesta_a_disposicion') alerta('ambar', 'Streaming de la grabación: sin reparto legal supletorio', 'El reparto por partes iguales del art. 133 se aplica aquí sólo a la comunicación pública directa; aplicarlo al streaming bajo demanda es debatible. Para el streaming se usa el pacto entre intérprete y productor. ⚖️ VALIDAR', [F.art133, F.irrenunciable]);
      if (rep.aviso) alerta('ambar', `${c.etiqueta}: pacto simbólico del intérprete`, rep.aviso, [F.irrenunciable]);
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
    const lista = Object.values(pagos).map(p => calcularPago(p, talentos[p.clave], ivaPpm, retenciones));
    lista.filter(p => p.cobradoSinMandato > 0).forEach(p => alerta('rojo', `Dinero cobrado sin mandato: ${p.nombre} (${p.moneda})`,
      `Se recibieron ${fmt(p.cobradoSinMandato)} ${p.moneda} que corresponden a ${p.nombre} sin mandato que faculte a QShow a cobrarlos. No es ingreso de QShow ni se descuenta comisión: hay que entregarlo o devolverlo y rendir cuentas como gestor de negocios. ⚖️ VALIDAR`, [F.gestion, F.entrega]));

    /* 4. Resumen por moneda con cuadre exacto */
    const resumen = Object.values(monedas).sort((a, b) => a.moneda.localeCompare(b.moneda)).map(m => {
      const ps = lista.filter(p => p.moneda === m.moneda);
      const s = k => ps.reduce((t, p) => t + BigInt(p[k]), 0n);
      // Cuadre con fuentes independientes: renglones de los talentos, total de filas aceptadas y tope de fracciones.
      const enRenglones = lineas.filter(l => l.moneda === m.moneda).reduce((t, l) => t + l.centavos, 0n);
      const cuadra = enRenglones === m.repartido && totalFilas[m.moneda] === m.unidades &&
        (enRenglones + m.sinRepartir) * CENT + m.fraccionU === totalFilas[m.moneda] && m.fraccionU >= 0n && m.fraccionU < m.cubetas * 2n * CENT;
      if (!cuadra) alerta('rojo', `${m.moneda}: no cuadra`, 'La suma de lo repartido, lo sin repartir y las fracciones no es igual al total reportado.');
      return {
        moneda: m.moneda, totalExacto: fmtExacto(m.unidades), totalCentavos: num(m.unidades / CENT),
        cobradoExacto: fmtExacto(m.cobradoU), porCobrarExacto: fmtExacto(m.porCobrarU),
        repartido: num(m.repartido), sinRepartir: num(m.sinRepartir),
        fraccionesExacto: fmtExacto(m.fraccionU), fraccionesCentavos: num(m.fraccionU / CENT), cuadra,
        bruto: num(s('bruto')), comision: num(s('comision')), iva: num(s('iva')), retenciones: num(s('retencionTotal')), neto: num(s('neto')),
        porPagar: num(ps.filter(p => p.estado !== 'pendiente' && p.estado !== 'pagado').reduce((t, p) => t + BigInt(p.neto), 0n))
      };
    });

    const activasSinTasa = retenciones.filter(r => r.activa && aPpm(r.tasa) === null);
    if (activasSinTasa.length) alerta('rojo', 'Retención activa sin tasa', `${activasSinTasa.map(r => r.nombre).join(', ')}: los pagos quedan pendientes hasta que el contador capture la tasa. ⚖️ VALIDAR`);

    const orden = { rojo: 0, ambar: 1, verde: 2 };
    A.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
    return {
      version: VERSION, obra: obra ? txt(obra.titulo) : '', resumen, pagos: lista.sort((a, b) => a.moneda.localeCompare(b.moneda) || a.nombre.localeCompare(b.nombre)),
      sinRepartir: sinRepartir.map(s => Object.assign({}, s, { centavos: num(s.centavos) })), rechazadas, alertas: A,
      ivaComision: ivaPpm === null ? null : rTexto(R(ivaPpm, PPM)), retenciones,
      advertencia: 'Liquidación orientativa generada por reglas. No sustituye la revisión del abogado ni del contador. Las tasas de retención las define el contador. ⚖️ VALIDAR fundamentos y tratamiento fiscal.'
    };
  }

  function calcularPago(p, t, ivaPpm, retenciones) {
    t = t || null;
    const motivos = [];
    const derechos = t && Array.isArray(t.derechos) && t.derechos.length ? t.derechos : null;
    const cubre = l => !derechos || derechos.indexOf(l.tipo) >= 0;
    const admin = p.lineas.filter(l => t && t.mandato && cubre(l));
    const fuera = p.lineas.filter(l => !(t && t.mandato && cubre(l)));
    const cobradas = admin.filter(l => l.cobrado), porCobrar = admin.filter(l => !l.cobrado);
    const sum = arr => arr.reduce((s, l) => s + l.centavos, 0n);
    const bruto = sum(cobradas);

    if (!t || !t.mandato) motivos.push('Sin mandato firmado y validado (etapa C) que faculte a QShow a cobrar por este titular.');
    else if (fuera.length) motivos.push(`El mandato no cubre ${[...new Set(fuera.map(l => TIPOS[l.tipo].toLowerCase()))].join(' ni ')}: esa parte no se administra.`);
    if (t && t.mandato && !t.cuentaValidada) motivos.push('La cuenta bancaria del talento no está validada.');
    if (t && t.mandato && bruto === 0n) motivos.push('Sin cobro confirmado: no hay dinero recibido que pagar todavía.');
    const comPpm = t && t.mandato ? aPpm(t.comision) : null;
    if (t && t.mandato && (comPpm === null || comPpm === 0n || comPpm >= PPM)) motivos.push('La comisión pactada falta o está fuera de rango: debe ser mayor a 0 % y menor a 100 %, como en el contrato de la etapa C.');
    if (ivaPpm === null) motivos.push('La tasa de IVA de la comisión no es válida.');
    const ed = [...new Set(cobradas.filter(l => l.editora).map(l => l.editora))];
    if (ed.length) motivos.push(`Parte posiblemente cedida a ${ed.join(', ')}: revisar el contrato de edición antes de pagar.`);

    const okCom = comPpm !== null && comPpm > 0n && comPpm < PPM;
    const comision = okCom ? (bruto * comPpm) / PPM : 0n;
    const iva = okCom && ivaPpm !== null ? (comision * ivaPpm) / PPM : 0n;
    const ret = retenciones.filter(r => r.activa && !(t && t.retenciones && t.retenciones[r.id] === false)).map(r => {
      const tasa = aPpm(r.tasa);
      const base = r.base === 'bruto_menos_comision' ? bruto - comision : bruto;
      if (tasa === null) motivos.push(`${r.nombre}: activa sin tasa validada.`);
      return { id: r.id, nombre: r.nombre, tasa: tasa === null ? null : rTexto(R(tasa, PPM)), base: r.base, centavos: tasa === null ? 0n : (base * tasa) / PPM, nota: r.nota || '' };
    });
    const retencionTotal = ret.reduce((s, r) => s + r.centavos, 0n);
    const neto = bruto - comision - iva - retencionTotal;
    if (neto < 0n) motivos.push('Las deducciones superan lo cobrado.');

    const out = {
      id: p.id, nombre: p.nombre, clave: p.clave, moneda: p.moneda,
      mandato: !!(t && t.mandato), cuentaValidada: !!(t && t.cuentaValidada),
      comisionPct: okCom ? rTexto(R(comPpm, PPM)) : null, ivaPct: ivaPpm === null ? null : rTexto(R(ivaPpm, PPM)),
      lineas: p.lineas.map(l => Object.assign({}, l, { centavos: num(l.centavos), r: undefined, administrada: admin.indexOf(l) >= 0 })),
      bruto: num(bruto), porCobrar: num(sum(porCobrar)), noAdministrado: num(sum(fuera)), cobradoSinMandato: num(sum(fuera.filter(l => l.cobrado))),
      comision: num(comision), iva: num(iva),
      retenciones: ret.map(r => Object.assign(r, { centavos: num(r.centavos) })), retencionTotal: num(retencionTotal), neto: num(neto),
      motivos, revisores: [], comprobante: ''
    };
    out.huella = [out.id, out.bruto, out.comision, out.iva, out.retencionTotal, out.neto, out.mandato, out.cuentaValidada, out.comisionPct, out.ivaPct,
      ret.map(r => r.id + ':' + r.tasa).join(','), out.lineas.filter(l => l.administrada && l.cobrado).map(l => l.filas.join('.') + ':' + l.centavos).join(',')].join('|');
    out.estado = estadoDe(out);
    return out;
  }

  /* ---------------- flujo de pago: doble revisión y comprobante ---------------- */
  function estadoDe(p) {
    if (p.motivos.length) return 'pendiente';
    if (p.comprobante) return 'pagado';
    const n = new Set(p.revisores.map(norm)).size;
    return n >= 2 ? 'autorizado' : n === 1 ? 'en_revision' : 'por_revisar';
  }

  function revisar(pago, revisor) {
    const r = txt(String(revisor == null ? '' : revisor).replace(INVISIBLES, '')).replace(/\s+/g, ' ');
    if (!pago) return { ok: false, error: 'No existe el pago.' };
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
    const p = Object.assign({}, pago, { comprobante: c });
    p.estado = estadoDe(p);
    return { ok: true, pago: p };
  }

  // Aplica revisiones guardadas. Si cambió algún monto (huella distinta), la revisión anterior no vale.
  function aplicarRegistro(res, registro) {
    registro = registro || {};
    res.pagos = res.pagos.map(p => {
      const g = registro[p.id];
      if (g && g.comprobante && g.huella !== p.huella) {
        // Ya hubo un pago con otros montos o condiciones: no se vuelve a pagar sin conciliar (evita doble pago).
        const q = Object.assign({}, p, { motivos: p.motivos.concat(`Ya se marcó un pago anterior (comprobante ${g.comprobante}) con otros montos o condiciones: concilia y paga sólo la diferencia.`), pagoPrevio: g.comprobante });
        q.estado = estadoDe(q);
        return q;
      }
      if (!g || g.huella !== p.huella || p.estado === 'pendiente') return p;
      let q = p;
      (Array.isArray(g.revisores) ? g.revisores : []).forEach(r => { const x = revisar(q, r); if (x.ok) q = x.pago; });
      if (g.comprobante) { const x = pagar(q, g.comprobante); if (x.ok) q = x.pago; }
      return q;
    });
    return res;
  }
  const registroDe = res => {
    const o = {};
    res.pagos.forEach(p => { if (p.revisores.length || p.comprobante) o[p.id] = { huella: p.huella, revisores: p.revisores.slice(), comprobante: p.comprobante }; });
    return o;
  };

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
        p.retenciones.forEach(r => ded.push({ concepto: ocultar || !r.tasa ? r.nombre + (r.tasa ? '' : ' (tasa por validar)') : `${r.nombre} (${r.tasa})`, monto: fmt(r.centavos) }));
        return {
          moneda: p.moneda, estado: ESTADOS[p.estado], estadoClave: p.estado, motivos: p.motivos.slice(),
          renglones: p.lineas.filter(l => l.administrada && l.cobrado).map(l => {
            const x = { concepto: l.concepto, detalle: `${l.rol} · ${USOS[l.uso]} · ${l.plataforma || 'sin plataforma'} · ${l.periodo || 'sin periodo'}`, monto: fmt(l.centavos) };
            if (!ocultar) x.participacion = l.pct + (l.fuente === 'pacto' ? '' : ` (${l.fuente})`);
            return x;
          }),
          bruto: fmt(p.bruto), deducciones: ded, neto: fmt(p.neto),
          porCobrar: p.porCobrar ? fmt(p.porCobrar) : null, noAdministrado: p.noAdministrado ? fmt(p.noAdministrado) : null,
          comprobante: p.comprobante || null
        };
      }),
      nota: 'Montos truncados al centavo, sin redondeo. Cada moneda se liquida por separado. Lo reportado que aún no se cobra no se paga ni genera comisión.',
      rendicion: ocultar
        ? 'Versión resumida: no es la rendición de cuentas. El detalle completo (participaciones, comisión e IVA desglosados) está a disposición del talento cuando lo pida y se entrega en todo caso al terminar el mandato (Código Civil Federal, art. 2569).'
        : 'Rendición de cuentas del mandatario (Código Civil Federal, art. 2569).'
    };
  }

  return { VERSION, liquidar, revisar, pagar, aplicarRegistro, registroDe, estadoDeCuenta, desdeContratoC, normalizarCruce,
    aUnidades, aPpm, fmt, fmtExacto, USOS, TIPOS, ESTADOS, RETENCIONES_BASE, AVISOS_FISCALES, FUNDAMENTOS: F };
});
