/* QShow · Etapa C · Contrato de administración (mandato). Motor de reglas, sin dependencias.
   Toma la obra y el diagnóstico de la etapa B y arma: bloqueos, avisos, resumen claro,
   borrador de contrato y lista de validación del revisor. Borrador orientativo: ⚖️ VALIDAR. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowContrato = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const F = {
    mandato: { cita: 'Código Civil Federal, art. 2546', texto: 'El mandato es un contrato por el que el mandatario se obliga a ejecutar por cuenta del mandante los actos jurídicos que éste le encarga.' },
    apoderado: { cita: 'LFDA, art. 195', texto: 'Los titulares pueden ejercer sus derechos en forma individual, por conducto de apoderado o a través de una sociedad de gestión colectiva.' },
    cuentas: { cita: 'Código Civil Federal, art. 2569', texto: 'El mandatario debe dar al mandante cuentas exactas de su administración.' },
    revocacion: { cita: 'Código Civil Federal, arts. 2595 y 2596', texto: 'El mandato termina, entre otras causas, por revocación; el mandante puede revocarlo cuando y como le parezca, salvo los casos de excepción que señala la ley.' },
    transmision: { cita: 'LFDA, arts. 30 a 33', texto: 'Si en lugar de administrar se transmiten o licencian derechos patrimoniales, el acto debe ser oneroso, temporal y por escrito, y para surtir efectos contra terceros se inscribe en el Registro Público del Derecho de Autor.' },
    encargo: { cita: 'LFDA, arts. 83 y 83 bis', texto: 'En obra por encargo, lo patrimonial corresponde a quien la encargó, salvo pacto; el autor de obra musical conserva la regalía irrenunciable por comunicación o transmisión pública.' },
    edicion: { cita: 'LFDA, arts. 58 y siguientes', texto: 'La parte cedida a una editora se rige por el contrato de edición de obra musical.' },
    interprete: { cita: 'LFDA, arts. 117 bis y 133', texto: 'La remuneración del intérprete es irrenunciable; la comunicación pública del fonograma comercial se paga y, sin acuerdo, se divide por partes iguales entre intérpretes y productores.' },
    datos: { cita: 'Ley Federal de Protección de Datos Personales en Posesión de los Particulares', texto: 'El tratamiento de datos personales del talento requiere aviso de privacidad.' }
  };

  const TIPOS = { autor: 'Derechos de autor sobre la composición', interprete: 'Derechos de artista intérprete', productor: 'Derechos de productor del fonograma' };
  const FACULTADES = {
    cobrar: 'Cobrar y recibir las regalías y remuneraciones que se generen',
    reportes: 'Solicitar y revisar reportes de plataformas, distribuidoras y sociedades de gestión',
    registrar: 'Hacer trámites de registro ante INDAUTOR a nombre del talento',
    reclamar: 'Reclamar ante plataformas usos no autorizados o pagos omitidos',
    identificadores: 'Gestionar y corregir ISWC e ISRC y metadatos de las obras'
  };
  const LIMITES = [
    'No puede ceder, vender ni gravar los derechos del talento.',
    'No puede otorgar licencias exclusivas ni firmar contratos a nombre del talento sin su autorización por escrito para cada caso.',
    'No puede renunciar a remuneraciones que la ley declara irrenunciables.',
    'No puede aceptar anticipos ni descuentos a cargo del talento sin su autorización por escrito.'
  ];

  const norm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const num = x => { const n = parseFloat(String(x).replace(',', '.')); return isNaN(n) ? null : n; };
  const P = t => `[${t}]`; // dato pendiente: la interfaz lo pinta en rojo

  // Qué tipos de derecho tiene cada persona según el diagnóstico de la etapa B.
  function titularesPorPersona(diag) {
    const m = {};
    (diag.titulares || []).forEach(t => {
      const k = norm(t.nombre); if (!k) return;
      m[k] = m[k] || { nombre: t.nombre, tipos: {} };
      (m[k].tipos[t.tipo] = m[k].tipos[t.tipo] || []).push(t);
    });
    return Object.values(m);
  }

  function preparar(obra, diag, p, hoy) {
    hoy = hoy || new Date();
    p = p || {};
    const B = [], A = [];
    const bloq = (titulo, detalle, fund) => B.push({ nivel: 'rojo', titulo, detalle, fund: fund ? [].concat(fund) : [] });
    const aviso = (titulo, detalle, fund) => A.push({ nivel: 'ambar', titulo, detalle, fund: fund ? [].concat(fund) : [] });

    const talento = (p.talento || '').trim();
    const derechos = (p.derechos || []).filter(d => TIPOS[d]);
    const territorio = (p.territorio || '').trim();
    const vig = num(p.vigencia), com = num(p.comision);
    const facultades = (p.facultades || []).filter(f => FACULTADES[f]);

    if (!obra || !diag) { bloq('Falta el diagnóstico de la etapa B', 'Primero diagnostica la obra en la etapa B.'); return salida(); }
    if (diag.semaforo === 'rojo') bloq('La obra tiene problemas sin resolver', `El diagnóstico de la etapa B está en rojo (${diag.rojos} problema(s)). No se contrata la administración de una obra con titularidad en duda.`);

    const persona = titularesPorPersona(diag).find(x => norm(x.nombre) === norm(talento));
    if (!talento) bloq('Falta el talento', 'Elige a la persona que otorga el mandato.');
    else if (!persona) bloq('El talento no aparece como titular', `${talento} no figura como autor, intérprete ni productor en el diagnóstico de la obra.`);

    if (!derechos.length) bloq('No se eligió ningún derecho', 'Indica qué derechos administrará QShow.');
    if (persona) derechos.forEach(d => {
      if (!persona.tipos[d]) bloq(`${talento} no es titular de: ${TIPOS[d].toLowerCase()}`, 'Sólo se puede encargar la administración de derechos propios.', F.apoderado);
    });

    // Matices por tipo de titular
    const comoAutor = persona && persona.tipos.autor ? persona.tipos.autor : [];
    if (derechos.includes('autor') && comoAutor.length) {
      if (obra.encargo) aviso('Obra por encargo', `Lo patrimonial es de ${obra.comitente || 'quien encargó la obra'}, salvo pacto. El mandato de ${talento} sólo cubre su regalía por comunicación o transmisión pública y la mención de autoría.`, F.encargo);
      const ed = (obra.autores || []).find(a => norm(a.nombre) === norm(talento) && norm(a.editora));
      if (ed) aviso('Hay una editora', `La parte cedida a ${ed.editora} la administra la editora. El mandato sólo cubre lo que ${talento} conservó; se necesita el contrato de edición para saber cuánto.`, F.edicion);
      if (comoAutor.some(t => /arreglo/.test(norm(t.rol)))) aviso('Es arreglista', 'El mandato cubre sólo el arreglo, no la obra original.', null);
    }
    if (derechos.includes('interprete')) aviso('Remuneración irrenunciable del intérprete', 'QShow puede cobrarla por cuenta del talento, pero nunca renunciar a ella ni negociarla a la baja sin su autorización.', F.interprete);

    // Alcance
    if (!territorio) bloq('Falta el territorio', 'Indica dónde aplica el mandato (por ejemplo, todo el mundo o México y Estados Unidos).');
    if (vig === null || vig <= 0) bloq('Falta la vigencia', 'Indica cuántos años dura el mandato.');
    else if (vig > 5) aviso('Vigencia larga', `${vig} años. Conviene un plazo corto con renovación, y explicarlo en el resumen al talento.`, F.revocacion);
    if (com === null) bloq('Falta la comisión de QShow', 'Indica el porcentaje que cobra QShow sobre lo efectivamente cobrado.');
    else if (com <= 0 || com >= 100) bloq('Comisión fuera de rango', 'Debe ser mayor a 0 % y menor a 100 %.');
    if (!facultades.length) bloq('No se eligió ninguna facultad', 'Indica qué puede hacer QShow por el talento.');
    if (facultades.includes('registrar')) aviso('Trámites ante INDAUTOR', 'Además del contrato, el instituto pide acreditar la representación con el documento que exija para cada trámite (por ejemplo, carta poder).', null);
    if (p.exclusiva) aviso('Mandato exclusivo', 'El talento no podrá encargar la misma administración a otro mientras dure. Debe quedar claro en el resumen y con una salida pactada.', F.revocacion);
    if (diag.semaforo === 'ambar') aviso('El diagnóstico tiene pendientes', `La etapa B dejó ${diag.ambar} punto(s) por atender. Pueden firmar, pero los pendientes deben quedar en el expediente.`, null);

    return salida();

    function salida() {
      const puede = !B.length;
      const t = talento || P('NOMBRE DEL TALENTO');
      const titulo = (obra && obra.titulo) || P('TÍTULO DE LA OBRA');
      const ders = derechos.map(d => TIPOS[d].toLowerCase());
      const ders1 = ders.length ? ders.join('; ') : P('DERECHOS');
      const terr = territorio || P('TERRITORIO');
      const anios = vig && vig > 0 ? `${vig} año${vig === 1 ? '' : 's'}` : P('VIGENCIA');
      const pct = com !== null && com > 0 && com < 100 ? `${com} %` : P('COMISIÓN');
      const facs = facultades.map(f => FACULTADES[f]);
      const grabs = ((obra && obra.grabaciones) || []).filter(g => talento && (norm(g.interprete) === norm(talento) || norm(g.productor) === norm(talento)));
      const fecha = hoy.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

      const resumen = [
        'QShow cobra tus regalías por ti. Tus derechos siguen siendo tuyos: no los vendes ni los cedes.',
        `Cubre la obra "${titulo}"${grabs.length ? ` y ${grabs.length === 1 ? 'la grabación' : 'las ' + grabs.length + ' grabaciones'} en que participas` : ''}, sólo en: ${ders1}.`,
        `Aplica en ${terr} durante ${anios}.`,
        `QShow se queda con ${pct} de lo que efectivamente cobre. Si no cobra, no te cuesta nada.`,
        'Cada mes recibes un estado de cuenta con lo cobrado, de dónde vino y lo que te toca.',
        'QShow no puede firmar licencias exclusivas, pedir anticipos a tu nombre ni renunciar a lo que la ley dice que es irrenunciable sin tu permiso por escrito.',
        p.exclusiva ? 'Es exclusivo: mientras dure, nadie más puede administrar lo mismo. Puedes terminarlo avisando por escrito.' : 'No es exclusivo y puedes terminarlo avisando por escrito.'
      ];

      const clausulas = [
        { titulo: 'Partes', texto: `Mandante: ${t}, con RFC ${P('RFC')} y domicilio en ${P('DOMICILIO')}. Mandatario: ${P('RAZÓN SOCIAL DE QSHOW')}, representada por ${P('REPRESENTANTE')}.` },
        { titulo: 'Primera. Objeto', texto: 'El mandante encarga al mandatario, que acepta, administrar por cuenta y en nombre del mandante los derechos indicados en la cláusula segunda. Este contrato no transmite, cede ni licencia derechos patrimoniales; el mandante conserva su titularidad.', fund: [F.mandato, F.apoderado, F.transmision] },
        { titulo: 'Segunda. Obras y derechos', texto: `Obra: "${titulo}"${obra && obra.iswc ? `, ISWC ${obra.iswc}` : ''}${obra && obra.registro ? `, registro INDAUTOR ${obra.registro}` : ''}. Derechos: ${ders1}.${grabs.length ? ' Grabaciones: ' + grabs.map(g => `${g.version || 'sin nombre'}${g.isrc ? ' (ISRC ' + g.isrc + ')' : ''}`).join('; ') + '.' : ''}` },
        { titulo: 'Tercera. Facultades', texto: facs.length ? facs.map((f, i) => `${i + 1}. ${f}.`).join(' ') : P('FACULTADES') },
        { titulo: 'Cuarta. Límites', texto: LIMITES.join(' ') },
        { titulo: 'Quinta. Territorio y vigencia', texto: `Territorio: ${terr}. Vigencia: ${anios} a partir de la firma${p.exclusiva ? ', con carácter exclusivo' : ', sin exclusividad'}.` },
        { titulo: 'Sexta. Contraprestación', texto: `El mandatario cobrará ${pct} de las cantidades efectivamente recibidas por cuenta del mandante, más los impuestos aplicables. No habrá otros cargos sin autorización por escrito del mandante.` },
        { titulo: 'Séptima. Cuentas y pagos', texto: `El mandatario entregará cada mes un estado de cuenta con el origen y monto de lo cobrado y pagará al mandante su parte dentro de los ${P('DÍAS')} días hábiles siguientes a que el pago se acredite, a la cuenta que el mandante designe por escrito.`, fund: [F.cuentas] },
        { titulo: 'Octava. Terminación', texto: `El mandante puede revocar este mandato en cualquier momento, avisando por escrito con ${P('DÍAS DE AVISO')} días naturales de anticipación. Lo cobrado antes de la terminación se liquida conforme a la cláusula séptima.`, fund: [F.revocacion] },
        { titulo: 'Novena. Datos personales', texto: 'El mandatario tratará los datos del mandante conforme a su aviso de privacidad, que el mandante declara conocer.', fund: [F.datos] },
        { titulo: 'Décima. Ley y jurisdicción', texto: `Se aplican las leyes federales de México. Para cualquier controversia, las partes se someten a los tribunales de ${P('CIUDAD')}.` },
        { titulo: 'Firmas', texto: `Firmado en ${P('CIUDAD')} el ${P('FECHA DE FIRMA')} (borrador generado el ${fecha}). Mandante: ${t}. Mandatario: ${P('REPRESENTANTE')}.` }
      ];

      const checklist = [
        'La identificación oficial coincide con el nombre del titular en el diagnóstico.',
        'El talento leyó el resumen claro antes de firmar (queda constancia).',
        'Firma autógrafa o electrónica válida, con fecha.',
        'Las facultades y derechos firmados coinciden con el diagnóstico de la etapa B.',
        'Aviso de privacidad aceptado.',
        'Se llenaron todos los datos en rojo del contrato.'
      ];
      if (A.some(a => a.titulo === 'Hay una editora')) checklist.push('Contrato de edición revisado: porcentaje que conservó el autor.');
      if (A.some(a => a.titulo === 'Obra por encargo')) checklist.push('Contrato de encargo revisado.');
      if (facultades.includes('registrar')) checklist.push('Documento de representación ante INDAUTOR firmado.');

      const facultadesPorObra = puede ? [{ obra: titulo, titular: talento, derechos: ders, facultades: facs, territorio: terr, vigencia: anios, exclusiva: !!p.exclusiva }] : [];

      return { puede, bloqueos: B, avisos: A, resumen, clausulas, checklist, facultadesPorObra, version: '0.1',
        advertencia: 'Borrador generado por reglas. No sustituye la revisión de un abogado. ⚖️ VALIDAR fundamentos y redacción.' };
    }
  }

  return { preparar, titularesPorPersona, TIPOS, FACULTADES, LIMITES, FUNDAMENTOS: F };
});
