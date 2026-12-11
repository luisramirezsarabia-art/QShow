/*
 * QShow · Etapa A · Acceso: alta del talento musical (autor, compositor, intérprete o productor).
 * Motor de reglas explicables, sin conexión externa ni IA. Cada hallazgo cita su fundamento.
 * ⚖️ VALIDAR: fundamentos de orientación; se verifican antes de usarse en un escrito.
 * Textos legales cotejados en diputados.gob.mx/LeyesBiblio: LFPDPPP (DOF 20-03-2025, últ. ref. 14-11-2025),
 * CCF (últ. ref. 14-11-2025), LGP (últ. ref. 16-07-2025), CFF (últ. ref. 09-04-2026) y LFDA (últ. ref. 14-05-2026).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowAcceso = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LFPDPPP = 'LFPDPPP (DOF 20-03-2025; últ. ref. DOF 14-11-2025)';
  const F = {
    aviso: { cita: `${LFPDPPP}, arts. 14 y 15`, texto: 'El responsable debe informar a la persona titular, mediante el aviso de privacidad, la existencia y características principales del tratamiento; el aviso contiene al menos identidad y domicilio del responsable, datos tratados, finalidades, opciones para limitar su uso, medios para ejercer los derechos ARCO y cómo se comunicarán los cambios.' },
    avisoDigital: { cita: `${LFPDPPP}, art. 16, fracc. II`, texto: 'Si los datos se obtienen por medios electrónicos, el aviso se da en su modalidad simplificada (al menos las fracciones I a IV del art. 15) y señala dónde consultar el aviso integral.' },
    consentimiento: { cita: `${LFPDPPP}, arts. 7 y 9, fracc. IV`, texto: 'Todo tratamiento está sujeto al consentimiento, que puede ser expreso o tácito y es revocable sin efectos retroactivos; los datos financieros o patrimoniales requieren consentimiento expreso, salvo las excepciones de los arts. 9 y 36. No se requiere consentimiento para los datos que se necesiten para ejercer un derecho o cumplir obligaciones derivadas de una relación jurídica entre la persona titular y el responsable.' },
    seguridad: { cita: `${LFPDPPP}, art. 18`, texto: 'El responsable debe mantener medidas de seguridad administrativas, técnicas y físicas que protejan los datos personales contra daño, pérdida, alteración o uso no autorizado.' },
    arco: { cita: `${LFPDPPP}, arts. 2, fracc. VII, y 21`, texto: 'La persona titular o su representante legal pueden ejercer los derechos de acceso, rectificación, cancelación y oposición (ARCO).' },
    curp: { cita: 'Ley General de Población, arts. 91 y 91 Sexies', texto: 'La CURP es una secuencia alfanumérica de 18 caracteres que incluye nombres y apellidos, fecha de nacimiento (año, mes y día), sexo o género, lugar de nacimiento y nacionalidad. Se emplea para validar y autenticar la identidad en medios digitales, en los términos del Reglamento, y todo ente público o particular está obligado a solicitarla para la prestación de sus trámites y servicios.' },
    rfc: { cita: 'Código Fiscal de la Federación, art. 27, apartado A', texto: 'Las personas físicas y morales que deban presentar declaraciones periódicas o expedir comprobantes fiscales digitales por Internet por los ingresos que perciban se inscriben en el Registro Federal de Contribuyentes; las personas físicas mayores de edad deben solicitar su inscripción.' },
    mayoria: { cita: 'Código Civil Federal, arts. 23, 450, fracc. I, y 646', texto: 'La mayor edad comienza a los dieciocho años cumplidos. Los menores de edad tienen incapacidad natural y legal; pueden ejercitar sus derechos o contraer obligaciones por medio de sus representantes.' },
    patria: { cita: 'Código Civil Federal, arts. 424, 425, 428 y 429', texto: 'Quien está bajo patria potestad no puede contraer obligación alguna sin expreso consentimiento de quien la ejerce; quienes la ejercen son sus legítimos representantes. Los bienes que el hijo adquiere por su trabajo (primera clase) le pertenecen en propiedad, administración y usufructo.' },
    finPatria: { cita: 'Código Civil Federal, art. 443, fracc. III', texto: 'La patria potestad se acaba por la mayor edad del hijo.' },
    supletorio: { cita: 'LFDA, art. 10 (ref. DOF 14-05-2026)', texto: 'En lo no previsto en la LFDA se aplican el Código Civil Federal, la Ley Federal de Procedimiento Administrativo, el Código Nacional de Procedimientos Civiles y Familiares, el Código de Comercio y la Ley General de Mecanismos Alternativos de Solución de Controversias.' },
    tutela: { cita: 'Código Civil Federal, art. 449', texto: 'La tutela tiene por objeto la guarda de la persona y bienes de quienes, no estando sujetos a patria potestad, tienen incapacidad natural y legal, o solamente la segunda.' },
    tutelaPrueba: { cita: 'Código Civil Federal, arts. 89 y 462', texto: 'Ninguna tutela se confiere sin la declaración previa del estado de incapacidad; el auto de discernimiento se inscribe en el Registro Civil.' },
    mandato: { cita: 'Código Civil Federal, arts. 2546, 2555 y 2556', texto: 'Por el mandato, el mandatario se obliga a ejecutar por cuenta del mandante los actos jurídicos que éste le encarga. Debe otorgarse en escritura pública o en carta poder firmada ante dos testigos, con las firmas del otorgante y de los testigos ratificadas ante notario, juez o autoridad administrativa, cuando es general, cuando el interés del negocio excede mil veces el salario mínimo o cuando el acto debe constar en instrumento público; en los demás casos basta escrito privado firmado ante dos testigos.' },
    moral: { cita: 'Código Civil Federal, art. 27', texto: 'Las personas morales obran y se obligan por medio de los órganos que las representan, por disposición de la ley o conforme a su escritura constitutiva y estatutos.' },
    autorFisico: { cita: 'LFDA, art. 12', texto: 'Autor es la persona física que ha creado una obra literaria y artística.' },
    interprete: { cita: 'LFDA, art. 116 (ref. DOF 14-05-2026)', texto: 'Artista intérprete o ejecutante es el cantante, músico o cualquiera otra persona que interprete o ejecute una obra literaria o artística o una expresión del folclor. Los extras y las participaciones eventuales no quedan incluidos.' },
    productor: { cita: 'LFDA, art. 130', texto: 'Productor de fonogramas es la persona física o moral que fija por primera vez los sonidos y es responsable de la edición, reproducción y publicación de fonogramas.' },
    derivado: { cita: 'LFDA, arts. 25, 26 y 83', texto: 'El autor es el titular originario del derecho patrimonial; sus herederos o causahabientes por cualquier título son titulares derivados. Quien comisiona una obra por encargo goza de la titularidad de los derechos patrimoniales, salvo pacto en contrario.' }
  };

  const TIPOS = {
    autor: 'Autor (letra)', compositor: 'Compositor (música)', interprete: 'Intérprete o ejecutante', productor: 'Productor de fonogramas', derivado: 'Titular derivado (editora, cesionario o heredero)'
  };
  const CARACTER = { patria: 'Patria potestad', tutela: 'Tutela', apoderado: 'Apoderado (poder o mandato)' };
  const IDENTIF = { ine: 'Credencial para votar', pasaporte: 'Pasaporte', cedula: 'Cédula profesional', residente: 'Tarjeta de residente', acta: 'Acta constitutiva y poder', otra: 'Otra' };
  const ESTADOS = 'AS BC BS CC CL CM CS CH DF DG GT GR HG JC MC MN MS NT NL OC PL QT QR SP SL SR TC TS TL VZ YN ZS NE'.split(' ');
  const DIC = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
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
    const m = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2}[A\d])$/.exec(v);
    if (!m) return { ok: false, valor: v, motivo: v.length === 12 || v.length === 13 ? 'formato' : 'longitud' };
    // El año de dos dígitos no dice el siglo; se valida mes y día con un año bisiesto de referencia.
    if (!fechaReal(2000, +m[3], +m[4])) return { ok: false, valor: v, motivo: 'fecha' };
    return { ok: true, valor: v, persona: m[1].length === 4 ? 'fisica' : 'moral' };
  }

  /* ---------- contacto ---------- */
  function validarCorreo(c) {
    const v = txt(c).toLowerCase();
    if (!v) return { ok: false, vacio: true };
    return { ok: v.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(v) && !/\.\.|^\.|\.@/.test(v), valor: v };
  }
  // 10 dígitos nacionales; se acepta el prefijo +52 y separadores comunes.
  function validarTelefono(t) {
    const crudo = txt(t);
    if (!crudo) return { ok: false, vacio: true };
    if (/[^\d\s()+\-.]/.test(crudo)) return { ok: false, valor: crudo, motivo: 'caracteres' };
    let d = crudo.replace(/\D/g, '');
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

    const moral = rfc.ok && rfc.persona === 'moral';
    const persona = moral ? 'moral' : 'fisica';

    /* Identidad */
    if (!nombre) add('rojo', 'Falta el nombre legal', 'El expediente se abre a nombre de la persona titular de los derechos, tal como aparece en su identificación.', null, 'Captura el nombre legal completo (o la denominación o razón social).');
    if (!tipos.length) add('rojo', 'Falta el tipo de talento', 'Sin saber si es autor, compositor, intérprete o productor no se puede saber qué derechos se van a administrar.', [F.autorFisico, F.interprete, F.productor, F.derivado], 'Marca al menos un tipo de talento.');
    if (!txt(t.nombreArtistico) && nombre) add('verde', 'Sin nombre artístico', 'Se usará el nombre legal en el repertorio y en los reportes.', null, null);

    /* Persona moral */
    if (moral) {
      const fisicos = tipos.filter(x => x !== 'productor' && x !== 'derivado');
      if (fisicos.length) add('rojo', 'Una persona moral no puede ser autora ni intérprete', `El RFC capturado es de persona moral (12 caracteres) y se marcó como ${fisicos.map(x => TIPOS[x].toLowerCase()).join(' y ')}. Autor es siempre una persona física y el intérprete realiza una actuación personal. Una empresa puede darse de alta como productor de fonogramas o como titular derivado de derechos patrimoniales (cesión, obra por encargo o cualquier otro título).`, [F.autorFisico, F.interprete, F.productor, F.derivado], 'Da de alta a la persona física autora o intérprete, o marca "productor" o "titular derivado".');
      if (txt(t.curp)) add('ambar', 'CURP en un alta de persona moral', 'Las personas morales no tienen CURP; la que se capturó probablemente es del representante.', F.curp, 'Deja la CURP vacía o captúrala en los datos del representante.');
    }

    /* Contacto */
    if (correo.vacio) add('rojo', 'Falta el correo electrónico', 'Es el medio para enviar el aviso de privacidad integral, los reportes y las liquidaciones.', null, 'Captura un correo electrónico de contacto.');
    else if (!correo.ok) add('rojo', 'Correo electrónico inválido', `"${txt(t.correo)}" no tiene la forma usuario@dominio.mx.`, null, 'Corrige el correo.');
    else add('verde', 'Correo electrónico válido', correo.valor, null, null);

    if (tel.vacio) add('rojo', 'Falta el teléfono', 'Se necesita un teléfono de 10 dígitos para contacto y aclaraciones.', null, 'Captura un teléfono a 10 dígitos.');
    else if (!tel.ok) add('rojo', 'Teléfono inválido', tel.motivo === 'caracteres' ? 'El teléfono sólo admite dígitos, espacios, guiones, paréntesis y el prefijo +52.' : `Tiene ${tel.valor.length} dígito(s); en México el número nacional es de 10 dígitos (sin contar +52).`, null, 'Corrige el teléfono a 10 dígitos.');
    else add('verde', 'Teléfono válido', `${tel.valor.slice(0, 2)} ${tel.valor.slice(2, 6)} ${tel.valor.slice(6)}`, null, null);

    /* CURP (sólo persona física) */
    if (!moral) {
      if (curp.vacio) add('ambar', 'Sin CURP', 'Se solicitará antes del contrato: la ley obliga a los particulares a solicitarla para prestar sus servicios, y sirve para validar la identidad y la edad del talento.', F.curp, 'Captura la CURP antes de firmar el contrato.');
      else if (!curp.ok) {
        const m = { longitud: `Tiene ${curp.valor.length} caracteres; la CURP tiene 18.`, formato: 'No sigue la estructura de la CURP (4 letras, fecha AAMMDD, H/M/X, entidad, 3 consonantes, diferenciador y verificador).', entidad: 'La clave de entidad federativa (posiciones 12 y 13) no existe.', fecha: 'La fecha de nacimiento (posiciones 5 a 10) no es una fecha real.', futura: 'La fecha de nacimiento es posterior a hoy.' }[curp.motivo];
        add('rojo', 'CURP inválida', m, F.curp, 'Corrige la CURP con la constancia de RENAPO.');
      } else {
        if (!curp.verificadorOk) add('ambar', 'CURP: el dígito verificador no cuadra', `Con el cálculo publicado se esperaba ${curp.esperado} en la posición 18. Puede ser un error de captura.`, F.curp, 'Compara contra la constancia de CURP o consúltala en gob.mx/curp.');
        else add('verde', 'CURP con formato válido', `${curp.valor} · nacimiento ${curp.nacimiento} · ${curp.edad} años. Formato y verificador revisados; no se consultó RENAPO.`, F.curp, null);
      }
    }

    /* RFC */
    if (rfc.vacio) {
      if (curp.ok && curp.menor) add('ambar', 'Sin RFC (menor de edad)', 'La inscripción general obliga a los mayores de edad, pero si el menor percibe regalías por las que deba declarar o expedir comprobantes fiscales, también debe inscribirse, por medio de su representante.', F.rfc, 'Captura el RFC del menor antes de la primera liquidación (Etapa E).');
      else add('ambar', 'Sin RFC', 'Para pagar regalías y emitir o recibir comprobantes fiscales se necesitará el RFC.', F.rfc, 'Captura el RFC antes de la primera liquidación (Etapa E).');
    } else if (!rfc.ok) {
      add('rojo', 'RFC inválido', rfc.motivo === 'longitud' ? `Tiene ${rfc.valor.length} caracteres: el RFC de persona física tiene 13 y el de persona moral 12.` : rfc.motivo === 'fecha' ? 'La fecha del RFC (AAMMDD) no es una fecha real.' : 'No sigue la estructura del RFC (letras, fecha AAMMDD y homoclave de 3 caracteres).', F.rfc, 'Corrige el RFC con la constancia de situación fiscal.');
    } else {
      add('verde', `RFC de persona ${rfc.persona === 'moral' ? 'moral' : 'física'} con formato válido`, `${rfc.valor}. No se consultó al SAT.`, F.rfc, null);
      if (rfc.persona === 'fisica' && curp.ok && rfc.valor.slice(0, 10) !== curp.valor.slice(0, 10)) add('ambar', 'RFC y CURP no coinciden', `Las primeras 10 posiciones suelen ser iguales (iniciales y fecha de nacimiento): RFC ${rfc.valor.slice(0, 10)} y CURP ${curp.valor.slice(0, 10)}. Puede tratarse de personas distintas o de un error de captura.`, [F.rfc, F.curp], 'Revisa ambas claves con sus constancias.');
    }

    /* Aviso de privacidad */
    const fechaPriv = priv.fecha ? new Date(priv.fecha) : null;
    const fechaOk = fechaPriv && !isNaN(fechaPriv) && fechaPriv <= new Date(hoy.getTime() + 5 * 60 * 1000);
    if (!priv.aceptado) add('rojo', 'Falta aceptar el aviso de privacidad', 'No se puede abrir el expediente sin que la persona titular haya tenido a la vista el aviso de privacidad y quede constancia de ello.', [F.aviso, F.avisoDigital, F.consentimiento], 'Lee el aviso y marca la casilla de aceptación.');
    else if (!fechaOk) add('rojo', 'Constancia del aviso sin fecha válida', 'La aceptación debe quedar fechada (fecha y hora) para poder probarla.', F.aviso, 'Vuelve a marcar la aceptación del aviso.');
    else add('verde', 'Aviso de privacidad aceptado', `Constancia: ${fechaPriv.toISOString()} (versión ${txt(priv.version) || 's/v'}). El consentimiento es revocable sin efectos retroactivos; una vez firmado el contrato, los datos necesarios para cumplirlo se tratan sin requerir consentimiento (art. 9, fracc. IV).`, [F.aviso, F.consentimiento], null);

    /* Calidad: titular o representante */
    const menor = !moral && curp.ok && curp.menor;
    if (!['titular', 'representante'].includes(calidad)) add('rojo', 'Falta declarar en qué calidad se registra', 'Quien llena el alta debe declarar si es la persona titular de los derechos o su representante.', [F.mayoria, F.mandato, F.supletorio], 'Marca si eres titular o representante.');
    else if (calidad === 'titular') {
      if (menor) add('rojo', 'Persona menor de edad sin representante', `Según la CURP tiene ${curp.edad} años. Un menor puede ser titular de derechos, y las regalías que obtenga por su trabajo son bienes propios que él administra; pero para obligarse (por ejemplo, en el contrato de administración) necesita el consentimiento expreso de quien ejerce la patria potestad o, en su caso, la tutela. El consentimiento para el tratamiento de sus datos lo otorga su representante (CCF, art. 23; LFPDPPP, art. 21, por analogía). ⚖️ VALIDAR`, [F.mayoria, F.patria, F.arco, F.supletorio], 'Cambia a "representante" y captura a quien ejerce la patria potestad o la tutela; el contrato lo firman el menor y su representante.');
      if (moral) add('rojo', 'Una persona moral se registra por medio de su representante', 'La empresa obra y se obliga por medio de sus órganos o apoderados.', F.moral, 'Cambia a "representante" y captura al apoderado o administrador.');
    } else {
      if (!repNombre) add('rojo', 'Falta el nombre del representante', 'Si quien llena el alta actúa por otra persona, el expediente debe decir quién es.', F.mandato, 'Captura el nombre legal del representante.');
      if (!tiene(CARACTER, repCar)) add('rojo', 'Falta el carácter del representante', 'Hay que saber de dónde viene la representación: patria potestad, tutela o poder.', [F.patria, F.tutela, F.mandato], 'Elige el carácter con que actúa el representante.');
      else {
        if (repCar === 'tutela' && moral) add('rojo', 'La tutela no aplica a una persona moral', 'Una empresa se representa por sus órganos o apoderados.', F.moral, 'Elige "apoderado".');
        else if (repCar === 'patria' && moral) add('rojo', 'La patria potestad no aplica a una persona moral', 'Una empresa se representa por sus órganos o apoderados.', F.moral, 'Elige "apoderado".');
        else if (repCar === 'patria' && curp.ok && !curp.menor) add('rojo', 'Patria potestad sobre una persona mayor de edad', `Según la CURP tiene ${curp.edad} años; la patria potestad se acaba con la mayor edad.`, F.finPatria, 'Si actúa por un adulto, elige "apoderado" y acredita el poder; si es tutela, elige "tutela".');
        else if (repCar === 'apoderado' && menor) add('ambar', 'Apoderado de una persona menor de edad', 'El poder de un menor lo otorga quien ejerce la patria potestad o la tutela; hay que revisar quién lo firmó y con qué facultades.', [F.patria, F.mandato], 'Adjunta el poder y la constancia de quien lo otorgó.');
        else if (repCar === 'apoderado' && !curp.ok && !moral) add('ambar', 'Representación por apoderado sin CURP del titular', 'Sin CURP no se puede confirmar si la persona titular es mayor de edad.', [F.mayoria, F.mandato], 'Captura la CURP del titular.');
        if (repCar === 'tutela' && !moral) add('ambar', 'Representación por tutela', 'La tutela requiere la declaración previa del estado de incapacidad y se acredita con el auto de discernimiento, que se inscribe en el Registro Civil.', [F.tutela, F.tutelaPrueba], 'Adjunta el auto de discernimiento de la tutela o el acta de tutela del Registro Civil.');
        if (repCar === 'patria' && menor) add('ambar', 'Persona menor de edad representada', `Tiene ${curp.edad} años. Las regalías que obtenga por su trabajo son bienes propios de él y los administra él (arts. 428 y 429); para obligarse necesita el consentimiento expreso de quien ejerce la patria potestad (art. 424). Firman el menor y ${repNombre || 'quien ejerce la patria potestad'}. El consentimiento para el tratamiento de los datos del menor lo otorga su representante (CCF, art. 23; LFPDPPP, art. 21, por analogía). ⚖️ VALIDAR`, [F.mayoria, F.patria, F.arco, F.supletorio], 'Adjunta el acta de nacimiento que acredite la patria potestad.');
        if (repCar === 'patria' && !curp.ok && !moral) add('ambar', 'Patria potestad sin CURP del titular', 'Sin CURP no se puede confirmar que la persona titular sea menor de edad.', [F.mayoria, F.patria], 'Captura la CURP del titular.');
      }
      if (!repDoc) add('ambar', 'Falta el documento que acredita la representación', 'Acta de nacimiento (patria potestad), auto de discernimiento de tutela, poder notarial o carta poder, o acta constitutiva y poder (persona moral). La carta poder firmada ante dos testigos, sin ratificar, sólo basta para un mandato especial cuyo interés no exceda de mil veces el salario mínimo (art. 2556 CCF); un poder general requiere escritura pública o carta poder con firmas ratificadas (art. 2555).', [F.mandato, F.moral], 'Indica el documento que acredita la representación.');
      else add('verde', 'Representación documentada', `${repNombre || 'Representante'} · ${tiene(CARACTER, repCar) ? CARACTER[repCar] : 'carácter sin definir'} · ${repDoc}. Se revisa el original antes de firmar.`, null, null);
    }

    if (!t.declara) add('rojo', 'Falta la declaración de veracidad', 'Quien llena el alta declara, bajo su responsabilidad, que los datos son ciertos y que tiene la calidad que marcó (titular o representante).', null, 'Marca la casilla de declaración.');

    /* Identificación: sólo referencia */
    if (!identArchivo) add('ambar', 'Falta la referencia de identificación', 'QShow sólo guarda el nombre del archivo; el documento se coteja después con el original. El archivo no se lee ni se envía a ningún servidor.', F.seguridad, `Selecciona el archivo de identificación${calidad === 'representante' ? ' del representante' : ''}.`);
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
      nombreLegal: nombre,
      nombreArtistico: txt(t.nombreArtistico) || nombre,
      tipos,
      tiposTexto: tipos.map(x => TIPOS[x]),
      correo: correo.ok ? correo.valor : txt(t.correo),
      telefono: tel.ok ? tel.valor : txt(t.telefono),
      curp: curp.valor || '',
      rfc: rfc.valor || '',
      edad: curp.ok ? curp.edad : null,
      menor: !!menor,
      calidad: calidad || null,
      declara: !!t.declara,
      representante: calidad === 'representante' ? { nombre: repNombre, caracter: tiene(CARACTER, repCar) ? repCar : null, documento: repDoc } : null,
      identificacion: { tipo: tiene(IDENTIF, txt(ident.tipo)) ? txt(ident.tipo) : null, archivo: identArchivo || null },
      privacidad: { aceptado: !!priv.aceptado, fecha: fechaOk ? fechaPriv.toISOString() : null, version: txt(priv.version) || null },
      semaforo
    };

    const resumen = rojos ? `${rojos} dato(s) impiden abrir el expediente.` : ambar ? `Expediente abierto con ${ambar} pendiente(s) por completar antes del contrato.` : 'Expediente completo. Listo para el repertorio (Etapa B).';
    const pasos = H.filter(h => h.accion).map(h => ({ nivel: h.nivel, accion: h.accion }));
    return { semaforo, color, resumen, hallazgos: H, pasos, expediente, rojos, ambar, version: '0.1', advertencia: 'Validación orientativa generada por reglas, no por IA. Revisa formato, no consulta RENAPO, SAT ni otra autoridad. No sustituye la revisión de un abogado. ⚖️ VALIDAR fundamentos.' };
  }

  return { validarAlta, validarCURP, validarRFC, validarCorreo, validarTelefono, FUNDAMENTOS: F, TIPOS, CARACTER, IDENTIF };
});
