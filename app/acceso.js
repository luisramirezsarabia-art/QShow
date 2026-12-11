/*
 * QShow · Etapa A · Acceso: alta del talento musical (autor, compositor, intérprete, productor o titular derivado).
 * Motor de reglas explicables, sin conexión externa ni IA. Cada hallazgo cita su fundamento.
 * ⚖️ VALIDAR: fundamentos de orientación; se verifican antes de usarse en un escrito.
 * Textos legales cotejados en diputados.gob.mx/LeyesBiblio: LFPDPPP (DOF 20-03-2025, últ. ref. 14-11-2025),
 * CCF (últ. ref. 14-11-2025), LGP (últ. ref. 16-07-2025), CFF (últ. ref. 09-04-2026), LFDA (últ. ref. 14-05-2026),
 * LFT (últ. ref. 14-05-2026), LGDNNA (últ. ref. 15-01-2026) y CNPCyF (últ. ref. 15-01-2026);
 * jurisprudencia 1a./J. 142/2022 (11a.) cotejada en el Semanario Judicial de la Federación.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowAcceso = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Versión vigente del aviso de privacidad (la interfaz la usa para fechar la constancia).
  const AVISO_VERSION = 'A-0.4';
  // Mientras el aviso tenga datos del responsable pendientes, la constancia es de demostración.
  const AVISO_DEMO = true;

  const LFPDPPP = 'LFPDPPP (DOF 20-03-2025; últ. ref. DOF 14-11-2025)';
  const F = {
    aviso: { cita: `${LFPDPPP}, arts. 14 y 15`, texto: 'El responsable debe informar a la persona titular, mediante el aviso de privacidad, la existencia y características principales del tratamiento; el aviso contiene al menos identidad y domicilio del responsable, los datos tratados, identificando aquéllos que son sensibles, las finalidades, distinguiendo aquéllas que requieren el consentimiento de la persona titular, las opciones para limitar su uso, los medios para ejercer los derechos ARCO y cómo se comunicarán los cambios.' },
    avisoDigital: { cita: `${LFPDPPP}, art. 16, fracc. II`, texto: 'Si los datos se obtienen por medios electrónicos, el aviso se da en su modalidad simplificada (al menos las fracciones I a IV del art. 15) y señala dónde consultar el aviso integral.' },
    consentimiento: { cita: `${LFPDPPP}, arts. 7 y 9, fracc. IV`, texto: 'Todo tratamiento está sujeto al consentimiento, que puede ser expreso o tácito y es revocable sin efectos retroactivos; los datos financieros o patrimoniales requieren consentimiento expreso, salvo las excepciones de los arts. 9 y 36. No se requiere consentimiento para los datos que se necesiten para ejercer un derecho o cumplir obligaciones derivadas de una relación jurídica entre la persona titular y el responsable.' },
    seguridad: { cita: `${LFPDPPP}, art. 18`, texto: 'El responsable debe mantener medidas de seguridad administrativas, técnicas y físicas que protejan los datos personales contra daño, pérdida, alteración o uso no autorizado.' },
    arco: { cita: `${LFPDPPP}, arts. 2, fracc. VII, y 21`, texto: 'La persona titular o su representante legal pueden ejercer los derechos de acceso, rectificación, cancelación y oposición (ARCO).' },
    curp: { cita: 'Ley General de Población, arts. 91 y 91 Sexies', texto: 'La CURP es la fuente única de identidad de las personas de nacionalidad mexicana, o extranjeras en condición de estancia regular en el país: una secuencia alfanumérica de 18 caracteres que incluye nombres y apellidos, fecha de nacimiento (año, mes y día), sexo o género, lugar de nacimiento y nacionalidad. Se emplea para validar y autenticar la identidad en medios digitales, en los términos del Reglamento, y todo ente público o particular está obligado a solicitarla para la prestación de sus trámites y servicios.' },
    rfc: { cita: 'Código Fiscal de la Federación, art. 27, apartado A', texto: 'Las personas físicas y morales que deban presentar declaraciones periódicas o expedir comprobantes fiscales digitales por Internet por los ingresos que perciban se inscriben en el Registro Federal de Contribuyentes; las personas físicas mayores de edad deben solicitar su inscripción.' },
    rfcExtranjero: { cita: 'Código Fiscal de la Federación, art. 27, apartado D, fracc. I', texto: 'Las personas físicas y morales residentes en el extranjero sin establecimiento permanente en el país que no estén obligadas pueden solicitar su inscripción en el RFC; para ello proporcionan su número de identificación fiscal, cuando tengan obligación de contar con él en su país.' },
    mayoria: { cita: 'Código Civil Federal, arts. 23, 450, fracc. I, y 646', texto: 'La mayor edad comienza a los dieciocho años cumplidos. Los menores de edad tienen incapacidad natural y legal; pueden ejercitar sus derechos o contraer obligaciones por medio de sus representantes. Desde los quince años pueden abrir cuentas de depósito bancario sin intervención de sus representantes y administrar esos fondos.' },
    patria: { cita: 'Código Civil Federal, arts. 414, 424, 425, 428 y 429', texto: 'La patria potestad se ejerce por los padres; si uno deja de ejercerla, corresponde al otro, y a falta de ambos, a los ascendientes en segundo grado en el orden que determine el juez de lo familiar. Quien está bajo patria potestad no puede contraer obligación alguna sin expreso consentimiento de quien la ejerce; quienes la ejercen son sus legítimos representantes y tienen la administración legal de sus bienes. Los bienes que el hijo adquiere por su trabajo (primera clase) le pertenecen en propiedad, administración y usufructo.' },
    finPatria: { cita: 'Código Civil Federal, art. 443, fracc. III', texto: 'La patria potestad se acaba por la mayor edad del hijo.' },
    supletorio: { cita: 'LFDA, art. 10 (ref. DOF 14-05-2026)', texto: 'En lo no previsto en la LFDA se aplican el Código Civil Federal, la Ley Federal de Procedimiento Administrativo, el Código Nacional de Procedimientos Civiles y Familiares, el Código de Comercio y la Ley General de Mecanismos Alternativos de Solución de Controversias.' },
    tutela: { cita: 'Código Civil Federal, art. 449', texto: 'La tutela tiene por objeto la guarda de la persona y bienes de quienes, no estando sujetos a patria potestad, tienen incapacidad natural y legal, o solamente la segunda.' },
    tutelaPrueba: { cita: 'Código Civil Federal, arts. 89 y 462', texto: 'Ninguna tutela se confiere sin la declaración previa del estado de incapacidad; el auto de discernimiento se inscribe en el Registro Civil.' },
    apoyos: { cita: 'SCJN, 1a./J. 142/2022 (11a.), reg. 2025583; CNPCyF, arts. 445 a 451', texto: 'La Primera Sala declaró que el régimen de interdicción y tutela sustitutiva de la voluntad (en el caso, del Código Civil de la Ciudad de México) contraviene la igualdad y el reconocimiento de la capacidad jurídica plena de las personas mayores de edad con discapacidad. Todas las personas mayores de edad tienen capacidad jurídica plena y pueden recibir apoyos para ejercerla; sólo en casos excepcionales el juez designa apoyos extraordinarios.' },
    mandato: { cita: 'Código Civil Federal, arts. 2546, 2555 y 2556', texto: 'Por el mandato, el mandatario se obliga a ejecutar por cuenta del mandante los actos jurídicos que éste le encarga. Debe otorgarse en escritura pública o en carta poder firmada ante dos testigos, con las firmas del otorgante y de los testigos ratificadas ante notario, juez o autoridad administrativa, cuando es general, cuando el interés del negocio excede mil veces el salario mínimo (hoy, la UMA; decreto DOF 27-01-2016, transitorio tercero; ⚖️ VALIDAR) o cuando el acto debe constar en instrumento público; en los demás casos basta escrito privado firmado ante dos testigos.' },
    moral: { cita: 'Código Civil Federal, art. 27', texto: 'Las personas morales obran y se obligan por medio de los órganos que las representan, por disposición de la ley o conforme a su escritura constitutiva y estatutos.' },
    nna: { cita: 'Ley General de los Derechos de Niñas, Niños y Adolescentes, art. 76', texto: 'Niñas, niños y adolescentes tienen derecho a la protección de sus datos personales; quienes ejercen la patria potestad, tutela o guarda y custodia deben orientar y supervisar sus conductas atendiendo al interés superior de la niñez.' },
    lft175: { cita: 'Ley Federal del Trabajo, art. 175 Bis', texto: 'No se considera trabajo la ejecución musical o interpretación artística de menores de quince años bajo la supervisión de los padres, tutores o quienes ejerzan la patria potestad cuando la relación consta por escrito con el consentimiento expreso de éstos y el compromiso del solicitante de respetar los derechos de la niñez, las actividades no interfieren con su educación, esparcimiento y recreación ni implican riesgo para su integridad o salud, y la contraprestación nunca es menor a la que recibiría un mayor de quince y menor de dieciocho años.' },
    autorFisico: { cita: 'LFDA, art. 12', texto: 'Autor es la persona física que ha creado una obra literaria y artística.' },
    interprete: { cita: 'LFDA, art. 116 (ref. DOF 14-05-2026)', texto: 'Artista intérprete o ejecutante es el cantante, músico o cualquiera otra persona que interprete o ejecute una obra literaria o artística o una expresión del folclor. Los extras y las participaciones eventuales no quedan incluidos.' },
    productor: { cita: 'LFDA, art. 130', texto: 'Productor de fonogramas es la persona física o moral que fija por primera vez los sonidos y es responsable de la edición, reproducción y publicación de fonogramas.' },
    derivado: { cita: 'LFDA, arts. 25, 26 y 83', texto: 'El autor es el titular originario del derecho patrimonial; sus herederos o causahabientes por cualquier título son titulares derivados. Quien comisiona una obra por encargo goza de la titularidad de los derechos patrimoniales, salvo pacto en contrario.' }
  };

  const TIPOS = {
    autor: 'Autor (letra)', compositor: 'Compositor (música)', interprete: 'Intérprete o ejecutante', productor: 'Productor de fonogramas', derivado: 'Titular derivado (editora, cesionario o heredero)'
  };
  const CARACTER = { patria: 'Patria potestad (padres o abuelos)', tutela: 'Tutela', apoderado: 'Apoderado (poder o mandato)' };
  const IDENTIF = { ine: 'Credencial para votar', pasaporte: 'Pasaporte', cedula: 'Cédula profesional', residente: 'Tarjeta de residente', acta: 'Acta constitutiva y poder', otra: 'Otra' };
  const ESTADOS = 'AS BC BS CC CL CM CS CH DF DG GT GR HG JC MC MN MS NT NL OC PL QT QR SP SL SR TC TS TL VZ YN ZS NE'.split(' ');
  const DIC = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
  // Abreviaturas de sociedades y asociaciones al final del nombre: S.A., S.A.B., S.A.P.I.(B.) de C.V., S. de R.L., S.A.S.,
  // S.N.C., S.C.L., S. de S.S., I.A.P., A.C., S.C., o la forma larga (sociedad anónima, asociación civil...).
  const RE_SOCIEDAD = /(^|[\s,])(S\.?\s*A\.?(\s*P\.?\s*I\.?)?(\s*B\.?)?(\s*DE\s*C\.?\s*V\.?)?|S\.?\s*DE\s*R\.?\s*L\.?(\s*DE\s*C\.?\s*V\.?)?|S\.?\s*A\.?\s*S\.?|S\.?\s*N\.?\s*C\.?|S\.?\s*C\.?\s*L\.?|S\.?\s*DE\s*S\.?\s*S\.?|I\.?\s*A\.?\s*P\.?|A\.?\s*C\.?|S\.?\s*C\.?|SOCIEDAD\s+(AN[OÓ]NIMA|CIVIL|COOPERATIVA)[\s\S]*|ASOCIACI[OÓ]N\s+CIVIL)$/;
  // Una sigla de dos letras sin puntos ni coma previa (Sa, Sc, Ac) suele ser parte de un nombre de persona.
  function pareceSociedad(nombre) {
    const n = nombre.toUpperCase().replace(/[\s.,]+$/, '');
    const m = RE_SOCIEDAD.exec(n);
    if (!m) return false;
    const sigla = m[2];
    return !(/^(SA|SC|AC)$/.test(sigla) && !/,\s*$/.test(n.slice(0, m.index + m[1].length)));
  }
  const tiene = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  /* ---------- utilidades ---------- */
  const txt = s => String(s == null ? '' : s).trim();
  const clave = s => txt(s).normalize('NFC').toUpperCase().replace(/[\s\-.]/g, '');
  function fechaReal(a, m, d) {
    const f = new Date(Date.UTC(a, m - 1, d));
    return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f : null;
  }
  // Edad en años cumplidos a la fecha `hoy` (calendario local del navegador).
  function edadA(nac, hoy) {
    let e = hoy.getFullYear() - nac.getUTCFullYear();
    const m = hoy.getMonth() + 1 - (nac.getUTCMonth() + 1);
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getUTCDate())) e--;
    return e;
  }

  // ¿La fecha (medianoche UTC del calendario) es posterior al día local de `hoy`? Compara días, no instantes.
  function posterior(nac, hoy) {
    const y = nac.getUTCFullYear(), m = nac.getUTCMonth(), d = nac.getUTCDate();
    return y > hoy.getFullYear() || (y === hoy.getFullYear() && (m > hoy.getMonth() || (m === hoy.getMonth() && d > hoy.getDate())));
  }

  /* ---------- CURP (18) ---------- */
  // 4 letras + AAMMDD + sexo/género (H, M o X) + entidad (2) + 3 consonantes + diferenciador de siglo + verificador.
  const RE_CURP = /^[A-Z][AEIOUX][A-Z]{2}(\d{2})(\d{2})(\d{2})[HMX]([A-Z]{2})[B-DF-HJ-NP-TV-Z]{3}([A-Z\d])(\d)$/;
  function validarCURP(curp, hoy) {
    hoy = hoy || new Date();
    const v = clave(curp);
    if (!v) return { ok: false, vacio: true };
    if (v.length !== 18) return { ok: false, valor: v, motivo: 'longitud' };
    const m = RE_CURP.exec(v);
    if (!m) return { ok: false, valor: v, motivo: 'formato' };
    if (!ESTADOS.includes(m[4])) return { ok: false, valor: v, motivo: 'entidad' };
    const siglo = /\d/.test(m[5]) ? 1900 : 2000;   // diferenciador: dígito antes de 2000, letra desde 2000
    const nac = fechaReal(siglo + +m[1], +m[2], +m[3]);
    if (!nac) return { ok: false, valor: v, motivo: 'fecha' };
    if (posterior(nac, hoy)) return { ok: false, valor: v, motivo: 'futura' };
    let suma = 0;
    for (let i = 0; i < 17; i++) suma += DIC.indexOf(v[i]) * (18 - i);
    const esperado = (10 - (suma % 10)) % 10;
    const edad = edadA(nac, hoy);
    return { ok: true, valor: v, nacimiento: nac.toISOString().slice(0, 10), edad, menor: edad < 18, verificadorOk: esperado === +m[6], esperado };
  }

  /* ---------- RFC: física (13) o moral (12) ---------- */
  function validarRFC(rfc) {
    const v = clave(rfc);
    if (!v) return { ok: false, vacio: true };
    if (v === 'XAXX010101000' || v === 'XEXX010101000') return { ok: false, valor: v, motivo: 'generico' };
    const m = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2}[A\d])$/.exec(v);
    if (!m) return { ok: false, valor: v, motivo: v.length === 12 || v.length === 13 ? 'formato' : 'longitud' };
    // El año de dos dígitos no dice el siglo; se valida mes y día con un año bisiesto de referencia.
    if (!fechaReal(2000, +m[3], +m[4])) return { ok: false, valor: v, motivo: 'fecha' };
    return { ok: true, valor: v, persona: m[1].length === 4 ? 'fisica' : 'moral' };
  }
  // Edad aproximada desde el RFC de persona física (el siglo se infiere: aa ≤ año en curso → 2000).
  function edadRFC(v, hoy) {
    const aa = +v.slice(4, 6), a = aa <= hoy.getFullYear() % 100 ? 2000 + aa : 1900 + aa;
    const nac = fechaReal(a, +v.slice(6, 8), +v.slice(8, 10));
    return nac && !posterior(nac, hoy) ? edadA(nac, hoy) : null;
  }

  /* ---------- contacto ---------- */
  function validarCorreo(c) {
    const v = txt(c).toLowerCase();
    if (!v) return { ok: false, vacio: true };
    return { ok: v.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(v) && !/\.\.|^\.|\.@/.test(v), valor: v };
  }
  // 10 dígitos nacionales (con o sin +52); o formato internacional (+código de país, 8 a 15 dígitos) si no es +52.
  function validarTelefono(t) {
    const crudo = txt(t);
    if (!crudo) return { ok: false, vacio: true };
    const limpio = crudo.replace(/^[\s(]+/, '');   // admite (+52) o (+1) al inicio
    if (/[^\d\s()+\-.]/.test(crudo) || limpio.indexOf('+', 1) !== -1) return { ok: false, valor: crudo, motivo: 'caracteres' };
    let d = crudo.replace(/\D/g, '');
    if (limpio.startsWith('+') && !d.startsWith('52')) {
      const v = '+' + d;
      return /^\+[1-9]\d{7,14}$/.test(v) ? { ok: true, valor: v, internacional: true } : { ok: false, valor: v, motivo: 'internacional' };
    }
    if (d.length === 13 && d.startsWith('521')) d = d.slice(3);   // formato móvil anterior +52 1
    else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
    return { ok: /^\d{10}$/.test(d), valor: d, motivo: d.length === 10 ? null : 'longitud' };
  }

  function normTipos(t) {
    const arr = Array.isArray(t.tipos) ? t.tipos : (t.tipo ? [t.tipo] : []);
    return [...new Set(arr.map(x => txt(x).toLowerCase()).filter(x => tiene(TIPOS, x)))];
  }

  // Folio estable para la misma persona (CURP o RFC y nombre); no es un identificador oficial.
  function folioDe(t) {
    const base = `${clave(t.curp) || clave(t.rfc)}|${txt(t.nombreLegal).toUpperCase()}`;
    let h = 0;
    for (let i = 0; i < base.length; i++) h = (h * 31 + base.charCodeAt(i)) >>> 0;
    return `QS-A-${h.toString(36).toUpperCase().padStart(7, '0')}`;
  }

  /* ---------- diagnóstico de alta ---------- */
  function validarAlta(talento, hoy) {
    const t = talento || {};
    hoy = hoy || new Date();
    const H = [];
    const add = (nivel, titulo, detalle, fund, accion) => H.push({ nivel, titulo, detalle, fund: fund ? [].concat(fund) : [], accion: accion || null });

    const nombre = txt(t.nombreLegal);
    const tipos = normTipos(t);
    const curp = validarCURP(t.curp, hoy);
    const rfc = validarRFC(t.rfc);
    const correo = validarCorreo(t.correo);
    const tel = validarTelefono(t.telefono);
    const priv = t.privacidad || {};
    const calidad = txt(t.calidad).toLowerCase();
    const rep = t.representante || {};
    const repNombre = txt(rep.nombre), repCar = txt(rep.caracter).toLowerCase(), repDoc = txt(rep.documento);
    const ident = t.identificacion || {};
    const identArchivo = txt(ident.archivo).replace(/^.*[\\/]/, '');
    const tipoPer = ['fisica', 'moral'].includes(txt(t.tipoPersona).toLowerCase()) ? txt(t.tipoPersona).toLowerCase() : '';
    const extranjero = txt(t.residencia).toLowerCase() === 'extranjero';
    // Una persona extranjera puede capturar su número de identificación fiscal en lugar del RFC. No cuenta como NIF
    // lo que tiene forma de RFC mexicano mal capturado (fecha o formato) ni una cadena sin dígitos.
    const formaRFC = rfc.valor && /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/.test(rfc.valor);
    const nif = extranjero && !rfc.ok && !rfc.vacio && rfc.motivo !== 'generico' && !formaRFC && /^[A-Z\d/]{5,20}$/.test(rfc.valor) && /\d/.test(rfc.valor) ? rfc.valor : '';

    const moral = tipoPer === 'moral' || (tipoPer !== 'fisica' && rfc.ok && rfc.persona === 'moral');
    const persona = moral ? 'moral' : 'fisica';
    // Nombre con sigla de sociedad y sin tipo ni RFC de moral: no se le piden CURP ni edad hasta aclarar.
    const posibleMoral = !moral && tipoPer !== 'fisica' && pareceSociedad(nombre);

    // Edad: por CURP; si no hay, por el RFC de persona física.
    let edad = null, fuenteEdad = null;
    if (!moral) {
      if (curp.ok) { edad = curp.edad; fuenteEdad = 'CURP'; }
      else if (rfc.ok && rfc.persona === 'fisica') { edad = edadRFC(rfc.valor, hoy); fuenteEdad = edad == null ? null : 'RFC'; }
    }
    const menor = edad != null && edad < 18;
    const segun = fuenteEdad === 'RFC' ? 'el RFC (edad aproximada: el RFC no indica el siglo; confírmala con la CURP)' : 'la CURP';
    const REGALIAS = 'Las regalías que obtenga por su trabajo le pertenecen en propiedad, administración y usufructo (art. 429); mientras sea menor, para contratar o comparecer necesita el consentimiento expreso de quien ejerce la patria potestad (arts. 23 y 424), salvo la cuenta de depósito que puede abrir desde los 15 años (art. 23, párr. 2). ⚖️ VALIDAR';
    const DATOS_MENOR = 'El consentimiento para el tratamiento de sus datos lo otorga su representante (CCF, arts. 23 y 425), atendiendo a su derecho a la protección de sus datos personales (LGDNNA, art. 76).';
    const FIRMA_MENOR = 'Firman el menor y quienes ejerzan la patria potestad (ambos padres, salvo que sólo uno la ejerza; CCF, arts. 414 y 424); si la ejercen los abuelos, se acredita con la resolución del juez de lo familiar.';

    /* Identidad */
    if (!nombre) add('rojo', 'Falta el nombre legal', 'El expediente se abre a nombre de la persona titular de los derechos, tal como aparece en su identificación.', null, 'Captura el nombre legal completo (o la denominación o razón social).');
    if (!tipos.length) add('rojo', 'Falta el tipo de talento', 'Sin saber si es autor, compositor, intérprete, productor o titular derivado no se puede saber qué derechos se van a administrar.', [F.autorFisico, F.interprete, F.productor, F.derivado], 'Marca al menos un tipo de talento.');
    if (!txt(t.nombreArtistico) && nombre) add('verde', 'Sin nombre artístico', 'Se usará el nombre legal en el repertorio y en los reportes.', null, null);

    /* Tipo de persona */
    if (rfc.ok && tipoPer && tipoPer !== rfc.persona) add('rojo', 'Tipo de persona y RFC no coinciden', `Se marcó persona ${tipoPer === 'moral' ? 'moral' : 'física'}, pero el RFC capturado es de persona ${rfc.persona === 'moral' ? 'moral (12 caracteres)' : 'física (13 caracteres)'}.`, F.rfc, 'Corrige el tipo de persona o el RFC.');
    if (posibleMoral) add('ambar', 'Parece persona moral sin RFC', 'El nombre parece de una sociedad o asociación (S.A., S. de R.L., S.A.S., A.C. o S.C.), pero no se marcó persona moral ni se capturó un RFC de 12 caracteres. Se está tratando como persona física.', F.moral, 'Marca "persona moral" y captura su RFC.');

    /* Persona moral */
    if (moral) {
      const fisicos = tipos.filter(x => x !== 'productor' && x !== 'derivado');
      if (fisicos.length) add('rojo', 'Una persona moral no puede ser autora ni intérprete', `Se registra una persona moral y se marcó como ${fisicos.map(x => TIPOS[x].toLowerCase()).join(' y ')}. Autor es siempre una persona física y el intérprete realiza una actuación personal. Una empresa puede darse de alta como productor de fonogramas o como titular derivado de derechos patrimoniales (cesión, obra por encargo o cualquier otro título).`, [F.autorFisico, F.interprete, F.productor, F.derivado], 'Da de alta a la persona física autora o intérprete, o marca "productor" o "titular derivado".');
      if (txt(t.curp)) add('ambar', 'CURP en un alta de persona moral', 'Las personas morales no tienen CURP; la que se capturó probablemente es del representante.', F.curp, 'Deja la CURP vacía o captúrala en los datos del representante.');
    }

    /* Contacto */
    if (correo.vacio) add('rojo', 'Falta el correo electrónico', 'Es el medio para enviar el aviso de privacidad integral, los reportes y las liquidaciones.', null, 'Captura un correo electrónico de contacto.');
    else if (!correo.ok) add('rojo', 'Correo electrónico inválido', `"${txt(t.correo)}" no tiene la forma usuario@dominio.mx.`, null, 'Corrige el correo.');
    else add('verde', 'Correo electrónico válido', correo.valor, null, null);

    if (tel.vacio) add('rojo', 'Falta el teléfono', 'Se necesita un teléfono para contacto y aclaraciones: 10 dígitos en México o con código de país (+1, +34…) en el extranjero.', null, 'Captura un teléfono.');
    else if (!tel.ok) add('rojo', 'Teléfono inválido', tel.motivo === 'caracteres' ? 'El teléfono sólo admite dígitos, espacios, guiones, paréntesis y el signo + al inicio.' : tel.motivo === 'internacional' ? 'Un número internacional lleva + y el código de país, y tiene de 8 a 15 dígitos en total.' : `Tiene ${tel.valor.length} dígito(s); en México el número nacional es de 10 dígitos (sin contar +52).`, null, 'Corrige el teléfono: 10 dígitos o +código de país.');
    else add('verde', tel.internacional ? 'Teléfono internacional válido' : 'Teléfono válido', tel.internacional ? tel.valor : `${tel.valor.slice(0, 2)} ${tel.valor.slice(2, 6)} ${tel.valor.slice(6)}`, null, null);

    /* CURP (sólo persona física) */
    if (!moral) {
      if (curp.vacio) {
        if (extranjero) add('verde', 'Sin CURP (persona extranjera)', 'Sólo tiene CURP la persona extranjera con estancia regular en México (LGP, art. 91); si no, se identifica con pasaporte.', F.curp, null);
        else if (!posibleMoral) add('ambar', 'Sin CURP', 'Se solicitará antes del contrato: la ley obliga a los particulares a solicitarla para prestar sus servicios, y sirve para validar la identidad y la edad del talento.', F.curp, 'Captura la CURP antes de firmar el contrato.');
      } else if (!curp.ok) {
        const m = { longitud: `Tiene ${curp.valor.length} caracteres; la CURP tiene 18.`, formato: 'No sigue la estructura de la CURP (4 letras, fecha AAMMDD, H/M/X, entidad, 3 consonantes, diferenciador y verificador).', entidad: 'La clave de entidad federativa (posiciones 12 y 13) no existe.', fecha: 'La fecha de nacimiento (posiciones 5 a 10) no es una fecha real.', futura: 'La fecha de nacimiento es posterior a hoy.' }[curp.motivo];
        add('rojo', 'CURP inválida', m, F.curp, 'Corrige la CURP con la constancia de RENAPO.');
      } else {
        if (!curp.verificadorOk) add('ambar', 'CURP: el dígito verificador no cuadra', `Con el cálculo publicado se esperaba ${curp.esperado} en la posición 18. Puede ser un error de captura.`, F.curp, 'Compara contra la constancia de CURP o consúltala en gob.mx/curp.');
        else add('verde', 'CURP con formato válido', `${curp.valor} · nacimiento ${curp.nacimiento} · ${curp.edad} años. Formato y verificador revisados; no se consultó RENAPO.`, F.curp, null);
      }
    }

    /* RFC o identificador fiscal extranjero */
    if (rfc.vacio) {
      if (extranjero) add('ambar', 'Sin RFC ni identificador fiscal', 'Para liquidar regalías se necesitará el RFC o el número de identificación fiscal extranjero. Los residentes en el extranjero sin establecimiento permanente pueden inscribirse en el RFC de forma optativa.', [F.rfcExtranjero, F.rfc], 'Captura el RFC o el número de identificación fiscal extranjero antes de la primera liquidación (Etapa E).');
      else if (menor) add('ambar', 'Sin RFC (menor de edad)', 'La inscripción general obliga a los mayores de edad, pero si el menor percibe regalías por las que deba declarar o expedir comprobantes fiscales, también debe inscribirse, por medio de su representante.', F.rfc, 'Captura el RFC del menor antes de la primera liquidación (Etapa E).');
      else add('ambar', 'Sin RFC', 'Para pagar regalías y emitir o recibir comprobantes fiscales se necesitará el RFC.', F.rfc, 'Captura el RFC antes de la primera liquidación (Etapa E).');
    } else if (nif) {
      add('ambar', 'Identificador fiscal extranjero no verificado', `${nif}. No es un RFC mexicano; no se valida su formato ni su existencia.`, F.rfcExtranjero, 'Coteja el número con el documento fiscal de su país antes de la primera liquidación.');
    } else if (!rfc.ok) {
      const m = { generico: 'RFC genérico del SAT; no identifica al talento.', longitud: `Tiene ${rfc.valor.length} caracteres: el RFC de persona física tiene 13 y el de persona moral 12.`, fecha: 'La fecha del RFC (AAMMDD) no es una fecha real.', formato: 'No sigue la estructura del RFC (letras, fecha AAMMDD y homoclave de 3 caracteres).' }[rfc.motivo];
      add('rojo', 'RFC inválido', m, F.rfc, rfc.motivo === 'generico' ? 'Captura el RFC propio del talento o déjalo vacío por ahora.' : 'Corrige el RFC con la constancia de situación fiscal.');
    } else {
      add('verde', `RFC de persona ${rfc.persona === 'moral' ? 'moral' : 'física'} con formato válido`, `${rfc.valor}. No se consultó al SAT.`, F.rfc, null);
      if (rfc.persona === 'fisica' && curp.ok && rfc.valor.slice(0, 10) !== curp.valor.slice(0, 10)) add('ambar', 'RFC y CURP no coinciden', `Las primeras 10 posiciones suelen ser iguales (iniciales y fecha de nacimiento): RFC ${rfc.valor.slice(0, 10)} y CURP ${curp.valor.slice(0, 10)}. Puede tratarse de personas distintas o de un error de captura.`, [F.rfc, F.curp], 'Revisa ambas claves con sus constancias.');
      if (fuenteEdad === 'RFC') add('verde', 'Edad tomada del RFC', `${edad} años según la fecha del RFC. El RFC no indica el siglo; se confirma con la CURP o la identificación.`, F.mayoria, null);
    }

    /* Aviso de privacidad */
    const fechaPriv = priv.fecha ? new Date(priv.fecha) : null;
    const fechaOk = fechaPriv && !isNaN(fechaPriv) && fechaPriv <= new Date(hoy.getTime() + 5 * 60 * 1000);
    const versionPriv = txt(priv.version);
    if (!priv.aceptado) add('rojo', 'Falta aceptar el aviso de privacidad', 'No se puede abrir el expediente sin que la persona titular haya tenido a la vista el aviso de privacidad y quede constancia de ello.', [F.aviso, F.avisoDigital, F.consentimiento], 'Lee el aviso y marca la casilla de aceptación.');
    else if (!fechaOk) add('rojo', 'Constancia del aviso sin fecha válida', 'La aceptación debe quedar fechada (fecha y hora) para poder probarla.', F.aviso, 'Vuelve a marcar la aceptación del aviso.');
    else if (versionPriv !== AVISO_VERSION) add('rojo', 'Aceptación de otra versión del aviso', `La constancia es de la versión ${versionPriv || 'sin versión'}; la vigente es ${AVISO_VERSION}.`, [F.aviso, F.avisoDigital], 'Lee el aviso vigente y vuelve a aceptarlo.');
    else if (AVISO_DEMO) add('ambar', 'Aviso en versión de demostración', `Constancia: ${fechaPriv.toISOString()} (versión ${AVISO_VERSION}). Falta identificar al responsable (LFPDPPP, arts. 15, fracc. I, y 16, fracc. II); la constancia no sirve en producción.`, [F.aviso, F.avisoDigital], 'Completa los datos del responsable en el aviso antes de usar QShow con talento real.');
    else add('verde', 'Aviso de privacidad aceptado', `Constancia: ${fechaPriv.toISOString()} (versión ${AVISO_VERSION}). El consentimiento es revocable sin efectos retroactivos; una vez firmado el contrato, los datos necesarios para cumplirlo se tratan sin requerir consentimiento (art. 9, fracc. IV).`, [F.aviso, F.consentimiento], null);

    /* Calidad: titular o representante */
    if (!['titular', 'representante'].includes(calidad)) add('rojo', 'Falta declarar en qué calidad se registra', 'Quien llena el alta debe declarar si es la persona titular de los derechos o su representante.', [F.mayoria, F.mandato, F.supletorio], 'Marca si eres titular o representante.');
    else if (calidad === 'titular') {
      if (menor) add('rojo', 'Persona menor de edad sin representante', `Según ${segun} tiene ${edad} años${t.mayorEdad ? ', aunque se declaró mayor de edad' : ''}. Un menor puede ser titular de derechos, pero para obligarse (por ejemplo, en el contrato de administración) necesita el consentimiento expreso de quien ejerce la patria potestad o, en su caso, la tutela. ${REGALIAS} ${DATOS_MENOR}`, [F.mayoria, F.patria, F.nna, F.supletorio], `Cambia a "representante" y captura a quien ejerce la patria potestad o la tutela. ${FIRMA_MENOR}`);
      else if (!moral && edad == null) {
        if (t.mayorEdad) add('ambar', 'Mayoría de edad declarada, sin acreditar', 'Se declaró mayor de edad, pero sin CURP ni RFC de persona física no se puede confirmar; se coteja con la identificación antes de firmar (CCF, arts. 646 y 450, fracc. I).', F.mayoria, 'Captura la CURP o el RFC, o coteja la fecha de nacimiento en la identificación.');
        else add('rojo', 'Mayoría de edad no acreditada', 'Sin CURP (ni RFC de persona física) no se puede confirmar que la persona titular sea mayor de edad (CCF, arts. 646 y 450, fracc. I).', F.mayoria, 'Captura la CURP, marca "Declaro ser mayor de edad" o, si eres menor, cambia a "representante".');
      }
      if (moral) add('rojo', 'Una persona moral se registra por medio de su representante', 'La empresa obra y se obliga por medio de sus órganos o apoderados.', F.moral, 'Cambia a "representante" y captura al apoderado o administrador.');
    } else {
      if (!repNombre) add('rojo', 'Falta el nombre del representante', 'Si quien llena el alta actúa por otra persona, el expediente debe decir quién es.', F.mandato, 'Captura el nombre legal del representante.');
      if (!tiene(CARACTER, repCar)) add('rojo', 'Falta el carácter del representante', 'Hay que saber de dónde viene la representación: patria potestad, tutela o poder.', [F.patria, F.tutela, F.mandato], 'Elige el carácter con que actúa el representante.');
      else if (repCar === 'patria') {
        if (moral) add('rojo', 'La patria potestad no aplica a una persona moral', 'Una empresa se representa por sus órganos o apoderados.', F.moral, 'Elige "apoderado".');
        else if (edad == null) add('ambar', 'Patria potestad sin edad acreditada', 'Sin CURP (ni RFC de persona física) no se puede confirmar que la persona titular sea menor de edad.', [F.mayoria, F.patria], 'Captura la CURP del titular.');
        else if (!menor) add('rojo', 'Patria potestad sobre una persona mayor de edad', `Según ${segun} tiene ${edad} años; la patria potestad se acaba con la mayor edad.`, F.finPatria, 'Si actúa por un adulto, elige "apoderado" y acredita el poder.');
        else add('ambar', 'Persona menor de edad representada', `Tiene ${edad} años. ${REGALIAS} Para obligarse necesita el consentimiento expreso de quien ejerce la patria potestad (art. 424). ${FIRMA_MENOR} ${DATOS_MENOR}`, [F.mayoria, F.patria, F.nna, F.supletorio], 'Adjunta el acta de nacimiento que acredite la patria potestad (o la resolución del juez de lo familiar, si la ejercen los abuelos).');
      } else if (repCar === 'tutela') {
        if (moral) add('rojo', 'La tutela no aplica a una persona moral', 'Una empresa se representa por sus órganos o apoderados.', F.moral, 'Elige "apoderado".');
        else if (edad == null) add('ambar', 'Tutela sin edad acreditada', 'La tutela procede para menores de edad no sujetos a patria potestad; sin CURP no se puede confirmar la edad del titular.', [F.tutela, F.mayoria], 'Captura la CURP del titular.');
        else if (!menor) add('ambar', 'Tutela de una persona mayor de edad', 'Para personas mayores de edad con discapacidad la SCJN declaró inconstitucional el régimen de interdicción y tutela sustitutiva (1a./J. 142/2022 (11a.), reg. 2025583, sobre el Código Civil de la Ciudad de México); la persona firma por sí y puede designar los apoyos que necesite (CNPCyF, art. 445); sólo excepcionalmente el juez designa apoyos y fija salvaguardias (arts. 446 a 451). Si existe una resolución de interdicción anterior, revisa su estado (transitorio Décimo Noveno del decreto que expide el CNPCyF, DOF 07-06-2023). ⚖️ VALIDAR', [F.apoyos, F.tutela], 'Que la persona titular firme por sí, con los apoyos que designe; si sólo necesita quien la represente, usa "apoderado".');
        else add('ambar', 'Persona menor de edad bajo tutela', `Tiene ${edad} años. La tutela es para menores no sujetos a patria potestad; requiere la declaración previa y se acredita con el auto de discernimiento, que se inscribe en el Registro Civil. ${REGALIAS}`, [F.tutela, F.tutelaPrueba], 'Adjunta el auto de discernimiento de la tutela o el acta de tutela del Registro Civil.');
      } else {
        if (menor) add('ambar', 'Apoderado de una persona menor de edad', 'El poder de un menor lo otorga quien ejerce la patria potestad o la tutela; hay que revisar quién lo firmó y con qué facultades.', [F.patria, F.mandato], 'Adjunta el poder y la constancia de quien lo otorgó.');
        else if (edad == null && !moral && !posibleMoral) add('ambar', 'Representación por apoderado sin edad acreditada', 'Sin CURP (ni RFC de persona física) no se puede confirmar si la persona titular es mayor de edad.', [F.mayoria, F.mandato], 'Captura la CURP del titular.');
      }
      if (!repDoc) add('ambar', 'Falta el documento que acredita la representación', 'Acta de nacimiento (patria potestad), auto de discernimiento de tutela, poder notarial o carta poder, o acta constitutiva y poder (persona moral). La carta poder firmada ante dos testigos, sin ratificar, sólo basta para un mandato especial cuyo interés no exceda de mil veces el salario mínimo (hoy, la UMA; ⚖️ VALIDAR) (art. 2556 CCF); un poder general requiere escritura pública o carta poder con firmas ratificadas (art. 2555).', [F.mandato, F.moral], 'Indica el documento que acredita la representación.');
      else add('verde', 'Representación documentada', `${repNombre || 'Representante'} · ${tiene(CARACTER, repCar) ? CARACTER[repCar] : 'carácter sin definir'} · ${repDoc}. Se revisa el original antes de firmar.`, null, null);
    }

    /* Intérprete menor de 15 años */
    if (menor && edad < 15 && tipos.includes('interprete')) add('ambar', 'Intérprete menor de 15 años', `Tiene ${edad} años. Su interpretación artística no se considera trabajo sólo si se cumplen las reglas del art. 175 Bis de la Ley Federal del Trabajo.`, F.lft175, 'El contrato debe constar por escrito con el consentimiento expreso de los padres, tutores o quienes ejerzan la patria potestad y el compromiso del art. 175 Bis LFT.');

    if (!t.declara) add('rojo', 'Falta la declaración de veracidad', 'Quien llena el alta declara, bajo su responsabilidad, que los datos son ciertos y que tiene la calidad que marcó (titular o representante).', null, 'Marca la casilla de declaración.');

    /* Identificación: sólo referencia */
    if (!identArchivo) add('ambar', 'Falta la referencia de identificación', 'QShow sólo guarda el nombre del archivo; el documento se coteja después con el original. El archivo no se lee ni se envía a ningún servidor.', F.seguridad, `Selecciona el archivo de identificación${calidad === 'representante' ? ' del representante' : ''}${extranjero ? ' (pasaporte, si no tiene estancia regular en México)' : ''}.`);
    else if (!/\.(pdf|jpe?g|png|heic|webp)$/i.test(identArchivo)) add('ambar', 'Formato de identificación poco común', `"${identArchivo}" no es PDF ni imagen.`, null, 'Usa un PDF o una foto legible.');
    else add('verde', 'Identificación referida', `${tiene(IDENTIF, txt(ident.tipo)) ? IDENTIF[txt(ident.tipo)] : 'Documento'}: ${identArchivo} (sólo el nombre del archivo; no se sube).`, F.seguridad, null);

    /* Semáforo */
    const rojos = H.filter(h => h.nivel === 'rojo').length, ambar = H.filter(h => h.nivel === 'ambar').length;
    const semaforo = rojos ? 'bloqueado' : ambar ? 'pendiente' : 'completo';
    const color = { bloqueado: 'rojo', pendiente: 'ambar', completo: 'verde' }[semaforo];
    const orden = { rojo: 0, ambar: 1, verde: 2 };
    H.sort((a, b) => orden[a.nivel] - orden[b.nivel]);

    const expediente = {
      folio: folioDe(t),
      fechaAlta: hoy.toISOString(),
      persona,
      residencia: extranjero ? 'extranjero' : 'mx',
      nombreLegal: nombre,
      nombreArtistico: txt(t.nombreArtistico) || nombre,
      tipos,
      tiposTexto: tipos.map(x => TIPOS[x]),
      correo: correo.ok ? correo.valor : txt(t.correo),
      telefono: tel.ok ? tel.valor : txt(t.telefono),
      curp: curp.valor || '',
      rfc: rfc.valor || '',
      nifExtranjero: nif || null,
      edad,
      fuenteEdad,
      menor,
      mayorEdadDeclarada: !!t.mayorEdad,
      calidad: calidad || null,
      declara: !!t.declara,
      representante: calidad === 'representante' ? { nombre: repNombre, caracter: tiene(CARACTER, repCar) ? repCar : null, documento: repDoc } : null,
      identificacion: { tipo: tiene(IDENTIF, txt(ident.tipo)) ? txt(ident.tipo) : null, archivo: identArchivo || null },
      privacidad: { aceptado: !!priv.aceptado, fecha: fechaOk ? fechaPriv.toISOString() : null, version: versionPriv || null, vigente: versionPriv === AVISO_VERSION, demo: AVISO_DEMO },
      semaforo
    };

    const resumen = rojos ? `${rojos} dato(s) impiden abrir el expediente.` : ambar ? `Expediente abierto con ${ambar} pendiente(s) por completar antes del contrato.` : 'Expediente completo. Listo para el repertorio (Etapa B).';
    const pasos = H.filter(h => h.accion).map(h => ({ nivel: h.nivel, accion: h.accion }));
    return { semaforo, color, resumen, hallazgos: H, pasos, expediente, rojos, ambar, version: '0.2', advertencia: 'Validación orientativa generada por reglas, no por IA. Revisa formato, no consulta RENAPO, SAT ni otra autoridad. No sustituye la revisión de un abogado. ⚖️ VALIDAR fundamentos.' };
  }

  return { validarAlta, validarCURP, validarRFC, validarCorreo, validarTelefono, FUNDAMENTOS: F, TIPOS, CARACTER, IDENTIF, AVISO_VERSION, AVISO_DEMO };
});
